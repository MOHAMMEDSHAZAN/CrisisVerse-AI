from typing import Any

import numpy as np

from app.environments.action_codec import WAIT_ACTION_INDEX, decode_action
from app.models.compatibility import validate_arena_observation


class ActionRankingService:
    """Ranks valid discrete actions with heuristic priority, resource cost, and risk level."""

    def rank_valid_actions(
        self,
        obs_dict: dict[str, Any],
        action_mask: list[bool],
        model_id: str | None = None,
        top_k: int = 5,
    ) -> dict[str, Any]:
        obs_arrs, mask_arr = validate_arena_observation(obs_dict, action_mask)
        valid_indices = [int(i) for i in np.flatnonzero(mask_arr)]

        tasks = obs_arrs["tasks"]
        vehicles = obs_arrs["vehicles"]
        disaster_sev = float(obs_arrs["disaster"][1])

        ranked: list[dict[str, Any]] = []
        for idx in valid_indices:
            dec = decode_action(idx)
            priority_score = 0.2
            est_travel = 0.0
            resource_cost = 0.0

            if dec.command_type == "EVACUATE_TO_FACILITY":
                assert dec.vehicle_index is not None
                onboard = float(vehicles[dec.vehicle_index, 4])
                priority_score = 7.0 + onboard * 4.0
                est_travel = 1.5
            elif dec.command_type == "DISPATCH_TASK":
                assert dec.vehicle_index is not None and dec.target_index is not None
                v_node = float(vehicles[dec.vehicle_index, 1])
                t_node = float(tasks[dec.target_index, 0])
                est_travel = round(abs(v_node - t_node) * 11.0, 2)
                people = float(tasks[dec.target_index, 1])
                prio = float(tasks[dec.target_index, 2])
                priority_score = 5.0 + prio * 3.5 + people * 2.5 - abs(v_node - t_node)
            elif dec.command_type == "ALLOCATE_SUPPLIES":
                priority_score = 3.0
                resource_cost = 4.0
            elif idx == WAIT_ACTION_INDEX:
                priority_score = 0.1

            risk = (
                "HIGH"
                if disaster_sev >= 0.75
                else ("MODERATE" if disaster_sev >= 0.45 else "LOW")
            )
            ranked.append(
                {
                    "actionId": idx,
                    "commandType": dec.command_type,
                    "vehicleIndex": dec.vehicle_index,
                    "targetIndex": dec.target_index,
                    "heuristicPriorityScore": round(priority_score, 4),
                    "estimatedTravelCost": est_travel,
                    "resourceBudgetCost": resource_cost,
                    "simulatedRiskLevel": risk,
                }
            )

        ranked.sort(key=lambda r: (-float(r["heuristicPriorityScore"]), int(r["actionId"])))
        return {
            "modelId": model_id or "heuristic-ranking-v1",
            "selectedAction": ranked[0],
            "alternatives": ranked[:top_k],
            "totalPermittedActions": len(valid_indices),
            "note": "Heuristic priority scores are not calibrated mission-success probabilities.",
        }
