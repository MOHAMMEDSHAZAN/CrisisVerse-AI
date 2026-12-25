from typing import Any

import numpy as np

from app.environments.action_codec import (
    DISPATCH_COUNT,
    EVACUATE_COUNT,
    WAIT_ACTION_INDEX,
    decode_action,
)


class StrategicHeuristicAgent:
    """Priority + distance + supply-aware heuristic baseline (untrained)."""

    agent_id = "strategic-heuristic-v1"
    is_trained_rl = False

    def select_action(self, observation: dict[str, np.ndarray], info: dict[str, Any]) -> int:
        mask = info["action_mask"]
        valid_indices = np.flatnonzero(mask)
        vehicles = observation["vehicles"]
        tasks = observation["tasks"]

        best_score = -1e9
        best_action = WAIT_ACTION_INDEX

        for idx in valid_indices:
            act_id = int(idx)
            if act_id == WAIT_ACTION_INDEX:
                continue
            decoded = decode_action(act_id)

            if decoded.command_type == "EVACUATE_TO_FACILITY":
                assert decoded.vehicle_index is not None
                v_status = float(vehicles[decoded.vehicle_index, 2])
                if v_status not in (0.0, 0.75):  # IDLE or RETURNING
                    continue
                onboard_norm = float(vehicles[decoded.vehicle_index, 4])
                # Strongly prioritize evacuating when vehicle is >= 65% full or no active tasks
                active_tasks = int(info.get("active_tasks", 0))
                urgency = 10.0 if (onboard_norm >= 0.65 or active_tasks == 0) else 4.5
                score = urgency + onboard_norm * 4.0
                if score > best_score:
                    best_score = score
                    best_action = act_id

            elif decoded.command_type == "DISPATCH_TASK":
                assert decoded.vehicle_index is not None and decoded.target_index is not None
                v_row = vehicles[decoded.vehicle_index]
                if float(v_row[2]) != 0.0:  # Avoid oscillating EN_ROUTE redirects
                    continue
                t_row = tasks[decoded.target_index]
                v_node = float(v_row[1])
                t_node = float(t_row[0])
                dist_proxy = abs(v_node - t_node)
                people_norm = float(t_row[1])
                priority = float(t_row[2])
                wait_norm = float(t_row[3])
                supplies = float(v_row[8])
                score = (
                    6.0
                    + priority * 4.0
                    + people_norm * 3.5
                    + wait_norm * 2.0
                    + supplies * 0.5
                    - dist_proxy * 1.5
                )
                if score > best_score:
                    best_score = score
                    best_action = act_id

            elif act_id >= DISPATCH_COUNT + EVACUATE_COUNT:
                # ALLOCATE_SUPPLIES when vehicle is idle & carries 0 supplies
                assert decoded.vehicle_index is not None
                v_row = vehicles[decoded.vehicle_index]
                if float(v_row[2]) == 0.0 and float(v_row[8]) == 0.0:
                    score = 3.2
                    if score > best_score:
                        best_score = score
                        best_action = act_id

        return best_action
