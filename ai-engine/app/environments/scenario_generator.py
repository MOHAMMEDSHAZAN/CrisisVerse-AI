import numpy as np

from app.environments.environment_config import MAX_EPISODE_STEPS, SUPPORTED_SCENARIOS
from app.simulation.state import (
    FacilityState,
    HazardState,
    RescueTaskState,
    ResourcePool,
    SimulationState,
    VehicleState,
)

# Disjoint deterministic seed partitions to prevent evaluation leakage into training.
TRAIN_SEEDS = tuple(range(1000, 1200))
VALIDATION_SEEDS = tuple(range(2000, 2050))
EVAL_SEEDS = tuple(range(3000, 3050))
FINAL_HOLDOUT_SEEDS = tuple(range(4000, 4050))  # Phase 7C historical holdout
PHASE7D_HOLDOUT_SEEDS = tuple(range(5000, 5050))  # Phase 7D holdout partition
PHASE7E_HOLDOUT_SEEDS = tuple(range(6000, 6050))  # Untouched Phase 7E final evaluation partition

SCENARIO_METADATA = {
    "operation-rising-waters": {
        "disaster_type": "FLOOD",
        "title": "Operation Rising Waters (Synthetic)",
        "base_severity": 0.55,
        "spread_rate": 0.014,
    },
    "faultline-protocol": {
        "disaster_type": "EARTHQUAKE",
        "title": "Faultline Protocol (Synthetic)",
        "base_severity": 0.62,
        "spread_rate": 0.012,
    },
    "ember-cascade": {
        "disaster_type": "FIRE",
        "title": "Ember Cascade (Synthetic)",
        "base_severity": 0.58,
        "spread_rate": 0.018,
    },
    "blackout-protocol": {
        "disaster_type": "INFRASTRUCTURE_FAILURE",
        "title": "Blackout Protocol (Synthetic)",
        "base_severity": 0.50,
        "spread_rate": 0.011,
    },
    "chain-reaction": {
        "disaster_type": "MULTI_HAZARD",
        "title": "Chain Reaction (Synthetic)",
        "base_severity": 0.65,
        "spread_rate": 0.016,
    },
}

# Synthetic 12-node road graph (nodes 0..11) with weighted distances
SYNTHETIC_ROAD_EDGES: list[tuple[int, int, float]] = [
    (0, 1, 10.0),
    (1, 2, 12.0),
    (2, 3, 10.0),
    (0, 4, 14.0),
    (1, 5, 11.0),
    (2, 6, 13.0),
    (3, 7, 12.0),
    (4, 5, 10.0),
    (5, 6, 12.0),
    (6, 7, 10.0),
    (4, 8, 13.0),
    (5, 9, 11.0),
    (6, 10, 12.0),
    (7, 11, 14.0),
    (8, 9, 10.0),
    (9, 10, 11.0),
    (10, 11, 10.0),
    (0, 5, 16.0),
    (5, 10, 16.0),
]


def generate_scenario_state(
    scenario_id: str,
    difficulty_level: int,
    seed: int,
    rng: np.random.Generator,
    max_steps: int = MAX_EPISODE_STEPS,
    severity_override: float | None = None,
) -> SimulationState:
    """Create a deterministic, synthetic, self-contained SimulationState."""
    if scenario_id not in SUPPORTED_SCENARIOS:
        raise ValueError(f"Unsupported scenario_id: {scenario_id}")
    if difficulty_level < 1 or difficulty_level > 5:
        raise ValueError(f"difficulty_level must be in 1..5, got {difficulty_level}")

    meta = SCENARIO_METADATA[scenario_id]
    disaster_type = str(meta["disaster_type"])
    sev_mult = (
        severity_override
        if severity_override is not None
        else (0.75 + 0.15 * difficulty_level)
    )

    vehicle_count = min(6, max(3, 6 - (difficulty_level // 2)))
    task_count = min(7, 2 + difficulty_level)
    hazard_count = min(5, 1 + difficulty_level)

    v_types = ["RESCUE_VEHICLE", "AMBULANCE", "FIRE_ENGINE", "POLICE_VEHICLE"]
    vehicles = [
        VehicleState(
            id=f"veh-{i + 1}",
            vehicle_type=v_types[i % len(v_types)],
            node_id=int(i % 4),
            status="IDLE",
            capacity=4 if v_types[i % len(v_types)] == "RESCUE_VEHICLE" else 3,
            fuel=1.0,
        )
        for i in range(vehicle_count)
    ]

    facilities = [
        FacilityState(id="hosp-1", facility_type="HOSPITAL", node_id=0, max_capacity=35),
        FacilityState(id="hosp-2", facility_type="HOSPITAL", node_id=11, max_capacity=35),
        FacilityState(id="shel-1", facility_type="SHELTER", node_id=3, max_capacity=45),
        FacilityState(id="shel-2", facility_type="SHELTER", node_id=8, max_capacity=45),
    ]

    hazards: list[HazardState] = []
    for i in range(hazard_count):
        node_id = int(rng.integers(1, 11))
        h_type = disaster_type
        if disaster_type == "MULTI_HAZARD":
            h_type = "FLOOD" if i % 2 == 0 else "FIRE"
        base_sev = float(meta["base_severity"])
        intensity = min(0.9, base_sev * sev_mult * float(rng.uniform(0.85, 1.1)))
        hazards.append(
            HazardState(
                id=f"haz-{i + 1}",
                disaster_type=h_type,
                node_id=node_id,
                intensity=round(intensity, 4),
                spread_rate=float(meta["spread_rate"]),
                active=True,
            )
        )

    tasks: list[RescueTaskState] = []
    total_pop = 0
    for i in range(task_count):
        haz = hazards[i % len(hazards)]
        people = int(rng.integers(3, 6 + difficulty_level))
        total_pop += people
        tasks.append(
            RescueTaskState(
                id=f"task-{i + 1}",
                node_id=haz.node_id,
                hazard_id=haz.id,
                people_remaining=people,
                priority=round(float(rng.uniform(0.45, 0.98)), 3),
                created_step=0,
            )
        )

    # Initial road closures for higher difficulty levels
    blocked: set[tuple[int, int]] = set()
    if difficulty_level >= 3:
        edge_idx = int(rng.integers(0, len(SYNTHETIC_ROAD_EDGES)))
        u, v, _ = SYNTHETIC_ROAD_EDGES[edge_idx]
        blocked.add((u, v) if u <= v else (v, u))

    res_scale = max(0.55, 1.25 - 0.14 * difficulty_level)
    resources = ResourcePool(
        medical_kits=int(40 * res_scale),
        water_units=int(60 * res_scale),
        rescue_gear=int(30 * res_scale),
        fuel_reserves=round(100.0 * res_scale, 2),
        budget_remaining=round(100.0 * res_scale, 2),
    )

    return SimulationState(
        scenario_id=scenario_id,
        difficulty_level=difficulty_level,
        seed=seed,
        step_count=0,
        max_steps=max_steps,
        disaster_type=disaster_type,
        severity_multiplier=sev_mult,
        vehicles=vehicles,
        hazards=hazards,
        tasks=tasks,
        facilities=facilities,
        resources=resources,
        blocked_edges=blocked,
        road_edges=list(SYNTHETIC_ROAD_EDGES),
        total_population=total_pop,
        flood_intensity=float(np.mean([h.intensity for h in hazards if h.disaster_type == "FLOOD"]))
        if any(h.disaster_type == "FLOOD" for h in hazards)
        else 0.0,
        fire_intensity=float(np.mean([h.intensity for h in hazards if h.disaster_type == "FIRE"]))
        if any(h.disaster_type == "FIRE" for h in hazards)
        else 0.0,
    )
