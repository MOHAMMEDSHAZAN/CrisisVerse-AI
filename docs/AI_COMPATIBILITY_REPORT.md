# AI Domain Compatibility Report (Phase 7E)

## Dual-Domain Architecture
CrisisVerse AI intentionally separates two simulation domains:
1. **36-Node Bengaluru Digital Twin (Frontend / Java Optimization Engine)**:
   - Used for live 3D campaign gameplay, A*/Dijkstra/Dinic/Hungarian optimization, and player missions.
   - Supported by `heuristic-urgency-dispatch-v1` via `ObservationStateV1` (`COMPATIBLE_WITH_36_NODE_AND_12_NODE`).
2. **12-Node Gymnasium MDP (`CrisisVerse-DisasterResponse-v0`)**:
   - Used for reinforcement learning research, `MaskablePPO` training, counterfactual rollouts, and Training Arena benchmarks (`EXPERIMENTAL_12_NODE_ONLY`).

## Safety Enforcement
- `HybridRecommendationEngine` blocks any 12-node neural policy from being served for 36-node city observations.
- Every explanation response includes `compatibilityStatus` and explicit `limitations` strings.
- `CounterfactualAnalysisService` executes isolated rollouts strictly inside `CrisisVerse-DisasterResponse-v0`.
