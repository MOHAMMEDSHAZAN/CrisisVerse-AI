from dataclasses import dataclass, field


@dataclass
class VehicleState:
    id: str
    vehicle_type: str  # AMBULANCE, FIRE_ENGINE, RESCUE_VEHICLE, POLICE_VEHICLE
    node_id: int
    status: str  # IDLE, EN_ROUTE, ON_TASK, RETURNING, UNAVAILABLE
    capacity: int
    onboard_count: int = 0
    assigned_task_id: str | None = None
    target_node_id: int | None = None
    target_facility_id: str | None = None
    remaining_travel_steps: int = 0
    fuel: float = 1.0  # normalized 0.0 .. 1.0
    supplies_carried: int = 0


@dataclass
class HazardState:
    id: str
    disaster_type: str  # FLOOD, EARTHQUAKE, FIRE, INFRASTRUCTURE_FAILURE
    node_id: int
    intensity: float  # 0.0 .. 1.0
    spread_rate: float
    active: bool = True
    suppressed_ticks: int = 0


@dataclass
class RescueTaskState:
    id: str
    node_id: int
    hazard_id: str
    people_remaining: int
    priority: float  # 0.0 .. 1.0
    created_step: int
    assigned_vehicle_id: str | None = None
    completed: bool = False
    failed: bool = False
    wait_steps: int = 0


@dataclass
class FacilityState:
    id: str
    facility_type: str  # HOSPITAL, SHELTER
    node_id: int
    max_capacity: int
    occupied: int = 0
    operational: bool = True
    capacity_multiplier: float = 1.0

    @property
    def effective_capacity(self) -> int:
        if not self.operational:
            return 0
        return max(0, int(self.max_capacity * self.capacity_multiplier) - self.occupied)


@dataclass
class ResourcePool:
    medical_kits: int = 40
    water_units: int = 60
    rescue_gear: int = 30
    fuel_reserves: float = 100.0
    budget_remaining: float = 100.0


@dataclass
class SimulationState:
    scenario_id: str
    difficulty_level: int
    seed: int
    step_count: int
    max_steps: int
    disaster_type: str
    severity_multiplier: float
    vehicles: list[VehicleState] = field(default_factory=list)
    hazards: list[HazardState] = field(default_factory=list)
    tasks: list[RescueTaskState] = field(default_factory=list)
    facilities: list[FacilityState] = field(default_factory=list)
    resources: ResourcePool = field(default_factory=ResourcePool)
    blocked_edges: set[tuple[int, int]] = field(default_factory=set)
    road_edges: list[tuple[int, int, float]] = field(default_factory=list)
    total_population: int = 0
    rescued_count: int = 0
    evacuated_count: int = 0
    casualty_count: int = 0
    infrastructure_damage: float = 0.0
    flood_intensity: float = 0.0
    fire_intensity: float = 0.0
    total_response_time_steps: int = 0
    completed_tasks_count: int = 0
    failed_tasks_count: int = 0
    terminated: bool = False
    truncated: bool = False
    termination_reason: str = "IN_PROGRESS"
    cascading_triggered: bool = False
    last_action_signature: str | None = None
    consecutive_wait_steps: int = 0
