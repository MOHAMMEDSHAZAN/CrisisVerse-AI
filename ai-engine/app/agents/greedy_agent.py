from typing import Any

import numpy as np

from app.environments.action_codec import (
    DISPATCH_COUNT,
    EVACUATE_COUNT,
    WAIT_ACTION_INDEX,
    decode_action,
)


class GreedyRescueAgent:
    """Greedy baseline (untrained): evacuates full units, else picks highest-people task."""

    agent_id = "greedy-rescue-v1"
    is_trained_rl = False

    def select_action(self, observation: dict[str, np.ndarray], info: dict[str, Any]) -> int:
        mask = info["action_mask"]
        valid_indices = np.flatnonzero(mask)
        vehicles = observation["vehicles"]
        tasks = observation["tasks"]

        best_evac: tuple[float, int] | None = None
        best_dispatch: tuple[float, int] | None = None

        for idx in valid_indices:
            act_id = int(idx)
            if act_id == WAIT_ACTION_INDEX or act_id >= DISPATCH_COUNT + EVACUATE_COUNT:
                continue
            decoded = decode_action(act_id)
            if decoded.command_type == "EVACUATE_TO_FACILITY":
                assert decoded.vehicle_index is not None
                v_status = float(vehicles[decoded.vehicle_index, 2])
                onboard = float(vehicles[decoded.vehicle_index, 4])
                if v_status not in (0.0, 0.75):  # IDLE or RETURNING
                    continue
                if best_evac is None or onboard > best_evac[0]:
                    best_evac = (onboard, act_id)
            elif decoded.command_type == "DISPATCH_TASK":
                assert decoded.vehicle_index is not None and decoded.target_index is not None
                if float(vehicles[decoded.vehicle_index, 2]) != 0.0:  # Only dispatch IDLE units
                    continue
                people = float(tasks[decoded.target_index, 1])
                if best_dispatch is None or people > best_dispatch[0]:
                    best_dispatch = (people, act_id)

        if best_evac is not None:
            return best_evac[1]
        if best_dispatch is not None:
            return best_dispatch[1]
        return WAIT_ACTION_INDEX
