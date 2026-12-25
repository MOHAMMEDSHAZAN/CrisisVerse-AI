from dataclasses import dataclass

import numpy as np

from app.environments.action_codec import DecodedAction
from app.environments.environment_config import MAX_NODES
from app.simulation.disaster_dynamics import advance_disasters
from app.simulation.rescue_dynamics import advance_rescue_operations
from app.simulation.resource_manager import allocate_supplies
from app.simulation.routing import shortest_path_distance
from app.simulation.state import SimulationState


@dataclass(frozen=True)
class StepTransitionResult:
    invalid_action: bool
    redundant_action: bool
    newly_rescued: int
    newly_evacuated: int
    tasks_completed: int
    new_casualties: int
    resources_consumed: float
    response_time_delta: int
    was_wait: bool
    consecutive_wait_steps: int


def execute_step(
    state: SimulationState,
    action: DecodedAction,
    is_action_permitted: bool,
    rng: np.random.Generator,
) -> StepTransitionResult:
    """Apply a decoded action (if valid) and advance simulation dynamics by one tick."""
    state.step_count += 1
    invalid_action = not is_action_permitted
    redundant_action = False
    resources_consumed = 0.0
    was_wait = action.command_type == "WAIT"

    if was_wait:
        state.consecutive_wait_steps += 1
    else:
        state.consecutive_wait_steps = 0

    sig = f"{action.command_type}:{action.vehicle_index}:{action.target_index}"
    if is_action_permitted and not was_wait:
        if sig == state.last_action_signature:
            redundant_action = True
        state.last_action_signature = sig

        if action.command_type == "DISPATCH_TASK":
            assert action.vehicle_index is not None and action.target_index is not None
            vehicle = state.vehicles[action.vehicle_index]
            task = state.tasks[action.target_index]
            # Release any previous assignment on redirect
            if vehicle.assigned_task_id is not None:
                for t in state.tasks:
                    if t.id == vehicle.assigned_task_id:
                        t.assigned_vehicle_id = None
            reachable, _, steps = shortest_path_distance(
                MAX_NODES, state.road_edges, state.blocked_edges, vehicle.node_id, task.node_id
            )
            if reachable:
                vehicle.assigned_task_id = task.id
                vehicle.target_facility_id = None
                vehicle.target_node_id = task.node_id
                vehicle.remaining_travel_steps = steps
                vehicle.status = "ON_TASK" if steps == 0 else "EN_ROUTE"
                task.assigned_vehicle_id = vehicle.id
            else:
                invalid_action = True

        elif action.command_type == "EVACUATE_TO_FACILITY":
            assert action.vehicle_index is not None and action.target_index is not None
            vehicle = state.vehicles[action.vehicle_index]
            fac = state.facilities[action.target_index]
            if vehicle.assigned_task_id is not None:
                for t in state.tasks:
                    if t.id == vehicle.assigned_task_id:
                        t.assigned_vehicle_id = None
                vehicle.assigned_task_id = None
            reachable, _, steps = shortest_path_distance(
                MAX_NODES, state.road_edges, state.blocked_edges, vehicle.node_id, fac.node_id
            )
            if reachable:
                vehicle.target_facility_id = fac.id
                vehicle.target_node_id = fac.node_id
                vehicle.remaining_travel_steps = steps
                vehicle.status = "RETURNING" if steps == 0 else "EN_ROUTE"
            else:
                invalid_action = True

        elif action.command_type == "ALLOCATE_SUPPLIES":
            assert action.vehicle_index is not None
            vehicle = state.vehicles[action.vehicle_index]
            resources_consumed += allocate_supplies(state.resources, vehicle)

    rescue_out = advance_rescue_operations(state)
    disaster_out = advance_disasters(state, rng)
    resources_consumed += float(rescue_out["fuel_cost"])

    return StepTransitionResult(
        invalid_action=invalid_action,
        redundant_action=redundant_action,
        newly_rescued=int(rescue_out["newly_rescued"]),
        newly_evacuated=int(rescue_out["newly_evacuated"]),
        tasks_completed=int(rescue_out["tasks_completed"]),
        new_casualties=int(disaster_out["new_casualties"]),
        resources_consumed=round(resources_consumed, 4),
        response_time_delta=int(rescue_out["response_time_delta"]),
        was_wait=was_wait,
        consecutive_wait_steps=state.consecutive_wait_steps,
    )
