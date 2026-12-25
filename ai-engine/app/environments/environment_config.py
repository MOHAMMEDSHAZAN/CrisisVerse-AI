from dataclasses import dataclass, field

ENV_ID = "CrisisVerse-DisasterResponse-v0"
ENV_VERSION = "1.0.0"
OBS_SCHEMA_VERSION = "1.0.0"
REWARD_CONFIG_VERSION = "1.0.0"

MAX_VEHICLES = 6
MAX_TASKS = 8
MAX_HAZARDS = 6
MAX_FACILITIES = 4
MAX_NODES = 12
MAX_EPISODE_STEPS = 120

SUPPORTED_SCENARIOS = (
    "operation-rising-waters",
    "faultline-protocol",
    "ember-cascade",
    "blackout-protocol",
    "chain-reaction",
)


@dataclass(frozen=True)
class RewardWeights:
    """Configurable weights for the Phase 7B reward breakdown.

    Note: These weights are engineering heuristics for synthetic educational
    simulations and do not represent a validated real-world policy.
    """

    rescue_per_person: float = 2.0
    evacuation_per_person: float = 3.0
    task_completion_bonus: float = 6.0
    mission_win_bonus: float = 40.0
    mission_loss_penalty: float = 40.0
    efficiency_bonus: float = 1.0
    casualty_penalty_per_person: float = 8.0
    delay_penalty_per_step: float = 0.08
    resource_cost_weight: float = 0.15
    invalid_action_penalty: float = 2.5
    redundant_action_penalty: float = 0.5


@dataclass(frozen=True)
class EnvironmentConfig:
    scenario_id: str = "operation-rising-waters"
    difficulty_level: int = 2
    max_steps: int = MAX_EPISODE_STEPS
    dt_seconds: float = 5.0
    reward_weights: RewardWeights = field(default_factory=RewardWeights)
    initial_budget: float = 100.0
    severity_multiplier: float = 1.0
