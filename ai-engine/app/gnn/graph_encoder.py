from __future__ import annotations

import time
from typing import Any

import numpy as np

from app.gnn.contracts import GraphActionV2, GraphObservationV2

INTERSECTION_ENCODING = {"MAJOR_JUNCTION": 1.0, "SIGNALIZED": 0.5, "LOCAL": 0.1}
ROAD_CLASS_ENCODING = {"ARTERIAL": 1.0, "SECONDARY": 0.6, "RESIDENTIAL": 0.3}


class VariableGraphEncoder:
    """Encodes variable-size directed graphs into permutation-safe node/edge tensors."""

    @staticmethod
    def encode(obs: GraphObservationV2) -> dict[str, Any]:
        node_index = {n.nodeId: idx for idx, n in enumerate(obs.nodes)}
        num_nodes = len(obs.nodes)
        node_feats = np.zeros((num_nodes, 8), dtype=np.float32)

        for i, n in enumerate(obs.nodes):
            node_feats[i] = [
                n.normX,
                n.normY,
                INTERSECTION_ENCODING.get(n.intersectionType, 0.1),
                min(1.0, n.syntheticPopulation / 200.0),
                min(1.0, n.rescueTaskCount / 5.0),
                n.hazardExposure,
                1.0 if n.facilityAvailable else 0.0,
                1.0 if n.vehiclePresent else 0.0,
            ]

        adj_in: dict[int, list[tuple[int, float]]] = {i: [] for i in range(num_nodes)}
        for e in obs.edges:
            if e.closed:
                continue
            u = node_index.get(e.fromNodeId)
            v = node_index.get(e.toNodeId)
            if u is None or v is None:
                continue
            weight = (
                ROAD_CLASS_ENCODING.get(e.roadClass, 0.5)
                * (1.0 - 0.5 * e.hazardSeverity)
                / (1.0 + e.travelCost / 1000.0)
            )
            adj_in[v].append((u, weight))
            if e.bidirectional:
                adj_in[u].append((v, weight))

        return {
            "nodeIndex": node_index,
            "nodeFeatures": node_feats,
            "adjIn": adj_in,
        }


class LightweightMessagePassingGNN:
    """2-layer edge-aware GraphSAGE-style message passing with pointer action scoring.

    Uses pure NumPy so it runs deterministically on any CPU environment (including
    without PyTorch installed) and is strictly invariant to node array ordering.
    """

    MODEL_ID = "gnn-edge-sage-v1"
    MODEL_VERSION = "1.0.0-experimental"

    def __init__(self, seed: int = 9001) -> None:
        rng = np.random.default_rng(seed)
        self.w_self_1 = rng.normal(0.0, 0.25, size=(8, 16)).astype(np.float32)
        self.w_neigh_1 = rng.normal(0.0, 0.25, size=(8, 16)).astype(np.float32)
        self.w_self_2 = rng.normal(0.0, 0.2, size=(16, 16)).astype(np.float32)
        self.w_neigh_2 = rng.normal(0.0, 0.2, size=(16, 16)).astype(np.float32)

    def embed_nodes(self, obs: GraphObservationV2) -> tuple[dict[str, int], np.ndarray]:
        enc = VariableGraphEncoder.encode(obs)
        x = enc["nodeFeatures"]
        adj_in = enc["adjIn"]
        n = x.shape[0]

        # Layer 1 (order-invariant sum/mean aggregation by node index)
        agg1 = np.zeros_like(x)
        for v in range(n):
            neighbors = adj_in[v]
            if not neighbors:
                continue
            w_sum = sum(w for _, w in neighbors) or 1.0
            for u, w in neighbors:
                agg1[v] += (w / w_sum) * x[u]
        h1 = np.tanh(x @ self.w_self_1 + agg1 @ self.w_neigh_1)

        # Layer 2
        agg2 = np.zeros_like(h1)
        for v in range(n):
            neighbors = adj_in[v]
            if not neighbors:
                continue
            w_sum = sum(w for _, w in neighbors) or 1.0
            for u, w in neighbors:
                agg2[v] += (w / w_sum) * h1[u]
        h2 = np.tanh(h1 @ self.w_self_2 + agg2 @ self.w_neigh_2)
        return enc["nodeIndex"], h2

    def recommend(self, obs: GraphObservationV2) -> GraphActionV2:
        t0 = time.perf_counter()
        node_index, embeddings = self.embed_nodes(obs)

        permitted = [c for c in obs.candidateActions if c.permitted]
        if not permitted:
            permitted = [obs.candidateActions[0]]

        scored: list[dict[str, object]] = []
        for cand in permitted:
            v_idx = node_index.get(cand.vehicleNodeId, 0)
            t_idx = node_index.get(cand.targetNodeId, 0)
            v_emb = embeddings[v_idx]
            t_emb = embeddings[t_idx]
            # Order-invariant dot-product + domain urgency/match prior
            gnn_affinity = float(np.dot(v_emb, t_emb) / 16.0)
            prior = cand.urgency * 0.65 + (0.35 if cand.typeMatch else 0.0)
            score = round(prior + 0.2 * gnn_affinity, 4)
            scored.append(
                {
                    "actionId": cand.actionId,
                    "vehicleId": cand.vehicleId,
                    "taskId": cand.taskId,
                    "targetNodeId": cand.targetNodeId,
                    "actionType": cand.actionType,
                    "score": score,
                }
            )

        scored.sort(key=lambda item: (-float(item["score"]), str(item["actionId"])))
        top = scored[0]
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 3)

        return GraphActionV2(
            modelId=self.MODEL_ID,
            modelVersion=self.MODEL_VERSION,
            recommendationSource="GNN_EXPERIMENTAL_MESSAGE_PASSING",
            compatibilityStatus="VARIABLE_GRAPH_COMPATIBLE",
            selectedActionId=str(top["actionId"]),
            vehicleId=str(top["vehicleId"]),
            taskId=str(top["taskId"]),
            targetNodeId=str(top["targetNodeId"]),
            actionType=str(top["actionType"]),
            score=float(top["score"]),
            rankedCandidates=scored[:5],
            limitations=[
                (
                    "Experimental 2-layer GraphSAGE-style message passing; "
                    "heuristic-urgency-dispatch-v1 remains production default."
                ),
                "Operates only on validated synthetic/geospatial graph snapshots.",
            ],
            latencyMs=latency_ms,
        )
