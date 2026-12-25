import gymnasium as gym
import numpy as np

from app.environments.action_codec import (
    ACTION_SPACE_SIZE,
    ALLOCATE_COUNT,
    DISPATCH_COUNT,
    EVACUATE_COUNT,
    WAIT_ACTION_INDEX,
)
from app.environments.environment_config import MAX_FACILITIES, MAX_TASKS, MAX_VEHICLES
from app.simulation.resource_manager import can_allocate_supplies
from app.simulation.routing import shortest_path_distance
from app.simulation.state import SimulationState


def build_action_space() -> gym.spaces.Discrete:
    return gym.spaces.Discrete(ACTION_SPACE_SIZE)


def compute_action_mask(state: SimulationState) -> np.ndarray:
    """Return a boolean mask of length 79 aligned with Discrete(79).

    WAIT (index 78) is always True so at least one legal action exists in every state.
    """
    mask = np.zeros(ACTION_SPACE_SIZE, dtype=bool)
    num_nodes = 12

    # 1. DISPATCH_TASK (0..47)
    for v_idx in range(min(len(state.vehicles), MAX_VEHICLES)):
        vehicle = state.vehicles[v_idx]
        if vehicle.status not in ("IDLE", "EN_ROUTE"):
            continue
        if vehicle.fuel <= 0.05 or vehicle.onboard_count >= vehicle.capacity:
            continue

        for t_idx in range(min(len(state.tasks), MAX_TASKS)):
            task = state.tasks[t_idx]
            if task.completed or task.failed or task.people_remaining <= 0:
                continue
            # Prevent duplicate assignment to the same task
            if vehicle.assigned_task_id == task.id:
                continue
            if task.assigned_vehicle_id is not None and task.assigned_vehicle_id != vehicle.id:
                continue
            reachable, _, _ = shortest_path_distance(
                num_nodes, state.road_edges, state.blocked_edges, vehicle.node_id, task.node_id
            )
            if reachable:
                mask[v_idx * MAX_TASKS + t_idx] = True

    # 2. EVACUATE_TO_FACILITY (48..71)
    for v_idx in range(min(len(state.vehicles), MAX_VEHICLES)):
        vehicle = state.vehicles[v_idx]
        if vehicle.onboard_count <= 0:
            continue
        if vehicle.status not in ("IDLE", "RETURNING", "ON_TASK"):
            continue
        if vehicle.fuel <= 0.02:
            continue
        for f_idx in range(min(len(state.facilities), MAX_FACILITIES)):
            fac = state.facilities[f_idx]
            if not fac.operational or fac.effective_capacity <= 0:
                continue
            if vehicle.target_facility_id == fac.id and vehicle.status == "EN_ROUTE":
                continue
            reachable, _, _ = shortest_path_distance(
                num_nodes, state.road_edges, state.blocked_edges, vehicle.node_id, fac.node_id
            )
            if reachable:
                mask[DISPATCH_COUNT + v_idx * MAX_FACILITIES + f_idx] = True

    # 3. ALLOCATE_SUPPLIES (72..77)
    for v_idx in range(min(len(state.vehicles), MAX_VEHICLES)):
        vehicle = state.vehicles[v_idx]
        if can_allocate_supplies(state.resources, vehicle):
            mask[DISPATCH_COUNT + EVACUATE_COUNT + v_idx] = True

    # 4. WAIT (78) - always permitted
    assert ALLOCATE_COUNT == MAX_VEHICLES
    mask[WAIT_ACTION_INDEX] = True
    return mask
