import gymnasium as gym
import numpy as np

from app.environments.environment_config import (
    MAX_HAZARDS,
    MAX_NODES,
    MAX_TASKS,
    MAX_VEHICLES,
)
from app.simulation.routing import compute_road_connectivity
from app.simulation.state import SimulationState

DISASTER_TYPE_TO_ID = {
    "FLOOD": 0,
    "EARTHQUAKE": 1,
    "FIRE": 2,
    "INFRASTRUCTURE_FAILURE": 3,
    "MULTI_HAZARD": 4,
}
VEHICLE_TYPE_TO_ID = {
    "AMBULANCE": 0.0,
    "FIRE_ENGINE": 0.33,
    "RESCUE_VEHICLE": 0.66,
    "POLICE_VEHICLE": 1.0,
}
VEHICLE_STATUS_TO_ID = {
    "IDLE": 0.0,
    "EN_ROUTE": 0.25,
    "ON_TASK": 0.5,
    "RETURNING": 0.75,
    "UNAVAILABLE": 1.0,
}


def build_observation_space() -> gym.spaces.Dict:
    """Build a bounded, fixed-dimension Gymnasium Dict observation space."""
    return gym.spaces.Dict(
        {
            # [disaster_type_norm, severity, sim_time_norm, flood_intensity,
            #  fire_intensity, infra_damage, active_hazards_norm, remaining_time_norm]
            "disaster": gym.spaces.Box(low=0.0, high=1.0, shape=(8,), dtype=np.float32),
            # [requiring_rescue_norm, rescued_norm, evacuated_norm, casualties_norm,
            #  avg_priority]
            "population": gym.spaces.Box(low=0.0, high=1.0, shape=(5,), dtype=np.float32),
            # Per vehicle: [type, node_norm, status, capacity_norm, onboard_norm,
            #               assigned_flag, travel_norm, fuel, supplies_norm]
            "vehicles": gym.spaces.Box(
                low=0.0, high=1.0, shape=(MAX_VEHICLES, 9), dtype=np.float32
            ),
            "vehicle_mask": gym.spaces.Box(low=0, high=1, shape=(MAX_VEHICLES,), dtype=np.int8),
            # Per task: [node_norm, people_norm, priority, wait_norm, assigned_flag, completed_flag]
            "tasks": gym.spaces.Box(low=0.0, high=1.0, shape=(MAX_TASKS, 6), dtype=np.float32),
            "task_mask": gym.spaces.Box(low=0, high=1, shape=(MAX_TASKS,), dtype=np.int8),
            # Per hazard: [node_norm, intensity, active_flag, suppressed_norm]
            "hazards": gym.spaces.Box(low=0.0, high=1.0, shape=(MAX_HAZARDS, 4), dtype=np.float32),
            "hazard_mask": gym.spaces.Box(low=0, high=1, shape=(MAX_HAZARDS,), dtype=np.int8),
            # [road_connectivity, road_closures_norm, hospital_cap_norm,
            #  shelter_cap_norm, operational_facilities_norm]
            "infrastructure": gym.spaces.Box(low=0.0, high=1.0, shape=(5,), dtype=np.float32),
            # [medical_norm, water_norm, gear_norm, fuel_reserves_norm,
            #  budget_norm, active_tasks_norm, completed_tasks_norm]
            "operational": gym.spaces.Box(low=0.0, high=1.0, shape=(7,), dtype=np.float32),
        }
    )


def encode_observation(state: SimulationState) -> dict[str, np.ndarray]:
    """Encode SimulationState into a bounded, NaN-free Gymnasium Dict observation."""
    max_steps = max(1, state.max_steps)
    pop_denom = float(max(1, state.total_population))
    active_hazards = [h for h in state.hazards if h.active]
    mean_sev = float(np.mean([h.intensity for h in active_hazards])) if active_hazards else 0.0

    disaster_vec = np.clip(
        np.array(
            [
                DISASTER_TYPE_TO_ID.get(state.disaster_type, 0) / 4.0,
                mean_sev,
                state.step_count / max_steps,
                state.flood_intensity,
                state.fire_intensity,
                state.infrastructure_damage,
                len(active_hazards) / MAX_HAZARDS,
                max(0, state.max_steps - state.step_count) / max_steps,
            ],
            dtype=np.float32,
        ),
        0.0,
        1.0,
    )

    active_tasks = [t for t in state.tasks if not t.completed and not t.failed]
    people_waiting = sum(t.people_remaining for t in active_tasks)
    avg_priority = float(np.mean([t.priority for t in active_tasks])) if active_tasks else 0.0
    population_vec = np.clip(
        np.array(
            [
                people_waiting / pop_denom,
                state.rescued_count / pop_denom,
                state.evacuated_count / pop_denom,
                state.casualty_count / pop_denom,
                avg_priority,
            ],
            dtype=np.float32,
        ),
        0.0,
        1.0,
    )

    vehicles_mat = np.zeros((MAX_VEHICLES, 9), dtype=np.float32)
    vehicle_mask = np.zeros((MAX_VEHICLES,), dtype=np.int8)
    for i, v in enumerate(state.vehicles[:MAX_VEHICLES]):
        vehicle_mask[i] = 1
        vehicles_mat[i] = np.clip(
            np.array(
                [
                    VEHICLE_TYPE_TO_ID.get(v.vehicle_type, 0.0),
                    v.node_id / max(1, MAX_NODES - 1),
                    VEHICLE_STATUS_TO_ID.get(v.status, 0.0),
                    min(1.0, v.capacity / 10.0),
                    v.onboard_count / max(1, v.capacity),
                    1.0 if v.assigned_task_id is not None else 0.0,
                    min(1.0, v.remaining_travel_steps / 10.0),
                    v.fuel,
                    min(1.0, v.supplies_carried / 3.0),
                ],
                dtype=np.float32,
            ),
            0.0,
            1.0,
        )

    tasks_mat = np.zeros((MAX_TASKS, 6), dtype=np.float32)
    task_mask = np.zeros((MAX_TASKS,), dtype=np.int8)
    for i, t in enumerate(state.tasks[:MAX_TASKS]):
        task_mask[i] = 1
        tasks_mat[i] = np.clip(
            np.array(
                [
                    t.node_id / max(1, MAX_NODES - 1),
                    min(1.0, t.people_remaining / 30.0),
                    t.priority,
                    min(1.0, t.wait_steps / max_steps),
                    1.0 if t.assigned_vehicle_id is not None else 0.0,
                    1.0 if t.completed else 0.0,
                ],
                dtype=np.float32,
            ),
            0.0,
            1.0,
        )

    hazards_mat = np.zeros((MAX_HAZARDS, 4), dtype=np.float32)
    hazard_mask = np.zeros((MAX_HAZARDS,), dtype=np.int8)
    for i, h in enumerate(state.hazards[:MAX_HAZARDS]):
        hazard_mask[i] = 1
        hazards_mat[i] = np.clip(
            np.array(
                [
                    h.node_id / max(1, MAX_NODES - 1),
                    h.intensity,
                    1.0 if h.active else 0.0,
                    min(1.0, h.suppressed_ticks / 5.0),
                ],
                dtype=np.float32,
            ),
            0.0,
            1.0,
        )

    hospitals = [f for f in state.facilities if f.facility_type == "HOSPITAL"]
    shelters = [f for f in state.facilities if f.facility_type == "SHELTER"]
    hosp_cap = sum(f.effective_capacity for f in hospitals) / max(
        1, sum(f.max_capacity for f in hospitals)
    )
    shel_cap = sum(f.effective_capacity for f in shelters) / max(
        1, sum(f.max_capacity for f in shelters)
    )
    op_facs = sum(1 for f in state.facilities if f.operational) / max(1, len(state.facilities))
    road_conn = compute_road_connectivity(MAX_NODES, state.road_edges, state.blocked_edges)
    road_closures_norm = len(state.blocked_edges) / max(1, len(state.road_edges))

    infra_vec = np.clip(
        np.array(
            [road_conn, road_closures_norm, hosp_cap, shel_cap, op_facs],
            dtype=np.float32,
        ),
        0.0,
        1.0,
    )

    operational_vec = np.clip(
        np.array(
            [
                min(1.0, state.resources.medical_kits / 50.0),
                min(1.0, state.resources.water_units / 80.0),
                min(1.0, state.resources.rescue_gear / 40.0),
                min(1.0, state.resources.fuel_reserves / 100.0),
                min(1.0, state.resources.budget_remaining / 120.0),
                len(active_tasks) / MAX_TASKS,
                state.completed_tasks_count / max(1, len(state.tasks)),
            ],
            dtype=np.float32,
        ),
        0.0,
        1.0,
    )

    return {
        "disaster": np.nan_to_num(disaster_vec, nan=0.0, posinf=1.0, neginf=0.0),
        "population": np.nan_to_num(population_vec, nan=0.0, posinf=1.0, neginf=0.0),
        "vehicles": np.nan_to_num(vehicles_mat, nan=0.0, posinf=1.0, neginf=0.0),
        "vehicle_mask": vehicle_mask,
        "tasks": np.nan_to_num(tasks_mat, nan=0.0, posinf=1.0, neginf=0.0),
        "task_mask": task_mask,
        "hazards": np.nan_to_num(hazards_mat, nan=0.0, posinf=1.0, neginf=0.0),
        "hazard_mask": hazard_mask,
        "infrastructure": np.nan_to_num(infra_vec, nan=0.0, posinf=1.0, neginf=0.0),
        "operational": np.nan_to_num(operational_vec, nan=0.0, posinf=1.0, neginf=0.0),
    }
