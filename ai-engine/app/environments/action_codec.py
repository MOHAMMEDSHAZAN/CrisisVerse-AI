from dataclasses import dataclass

from app.environments.environment_config import MAX_FACILITIES, MAX_TASKS, MAX_VEHICLES

DISPATCH_COUNT = MAX_VEHICLES * MAX_TASKS  # 48
EVACUATE_COUNT = MAX_VEHICLES * MAX_FACILITIES  # 24
ALLOCATE_COUNT = MAX_VEHICLES  # 6
WAIT_ACTION_INDEX = DISPATCH_COUNT + EVACUATE_COUNT + ALLOCATE_COUNT  # 78
ACTION_SPACE_SIZE = WAIT_ACTION_INDEX + 1  # 79


@dataclass(frozen=True)
class DecodedAction:
    action_id: int
    command_type: str  # DISPATCH_TASK, EVACUATE_TO_FACILITY, ALLOCATE_SUPPLIES, WAIT
    vehicle_index: int | None
    target_index: int | None


def decode_action(action_id: int) -> DecodedAction:
    """Deterministically decode a discrete action integer (0..78) into a structured command."""
    if not isinstance(action_id, int) or action_id < 0 or action_id >= ACTION_SPACE_SIZE:
        raise ValueError(f"Action id {action_id} out of range [0, {ACTION_SPACE_SIZE - 1}]")

    if action_id < DISPATCH_COUNT:
        v_idx = action_id // MAX_TASKS
        t_idx = action_id % MAX_TASKS
        return DecodedAction(action_id, "DISPATCH_TASK", v_idx, t_idx)

    offset = action_id - DISPATCH_COUNT
    if offset < EVACUATE_COUNT:
        v_idx = offset // MAX_FACILITIES
        f_idx = offset % MAX_FACILITIES
        return DecodedAction(action_id, "EVACUATE_TO_FACILITY", v_idx, f_idx)

    offset -= EVACUATE_COUNT
    if offset < ALLOCATE_COUNT:
        return DecodedAction(action_id, "ALLOCATE_SUPPLIES", offset, None)

    return DecodedAction(action_id, "WAIT", None, None)


def encode_action(
    command_type: str, vehicle_index: int | None = None, target_index: int | None = None
) -> int:
    """Deterministically encode a structured command back into its discrete action integer."""
    if command_type == "WAIT":
        return WAIT_ACTION_INDEX
    if command_type == "DISPATCH_TASK":
        assert vehicle_index is not None and target_index is not None
        return vehicle_index * MAX_TASKS + target_index
    if command_type == "EVACUATE_TO_FACILITY":
        assert vehicle_index is not None and target_index is not None
        return DISPATCH_COUNT + vehicle_index * MAX_FACILITIES + target_index
    if command_type == "ALLOCATE_SUPPLIES":
        assert vehicle_index is not None
        return DISPATCH_COUNT + EVACUATE_COUNT + vehicle_index
    raise ValueError(f"Unsupported command_type: {command_type}")
