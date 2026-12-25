import math
from dataclasses import dataclass

from app.environments.environment_config import RewardWeights
from app.simulation.state import SimulationState
from app.simulation.transition_engine import StepTransitionResult


@dataclass(frozen=True)
class RewardBreakdown:
    rescue_reward: float
    evacuation_reward: float
    mission_reward: float
    efficiency_reward: float
    casualty_penalty: float
    delay_penalty: float
    resource_penalty: float
    invalid_action_penalty: float
    total_reward: float

    def to_dict(self) -> dict[str, float]:
        return {
            "rescue_reward": self.rescue_reward,
            "evacuation_reward": self.evacuation_reward,
            "mission_reward": self.mission_reward,
            "efficiency_reward": self.efficiency_reward,
            "casualty_penalty": self.casualty_penalty,
            "delay_penalty": self.delay_penalty,
            "resource_penalty": self.resource_penalty,
            "invalid_action_penalty": self.invalid_action_penalty,
            "total_reward": self.total_reward,
        }


def compute_reward(
    state: SimulationState,
    transition: StepTransitionResult,
    weights: RewardWeights,
    terminated: bool,
    termination_reason: str,
) -> RewardBreakdown:
    """Compute bounded, finite, anti-farming reward breakdown for one environment step."""
    rescue_reward = transition.newly_rescued * weights.rescue_per_person
    evacuation_reward = (
        transition.newly_evacuated * weights.evacuation_per_person
        + transition.tasks_completed * weights.task_completion_bonus
    )

    mission_reward = 0.0
    if terminated:
        if termination_reason == "MISSION_COMPLETED":
            mission_reward = weights.mission_win_bonus
        elif termination_reason in ("CASUALTY_THRESHOLD_EXCEEDED", "FACILITY_COLLAPSE"):
            mission_reward = -weights.mission_loss_penalty

    efficiency_reward = 0.0
    if transition.newly_evacuated > 0 and transition.response_time_delta <= 15:
        efficiency_reward = weights.efficiency_bonus

    casualty_penalty = transition.new_casualties * weights.casualty_penalty_per_person

    active_tasks = sum(1 for t in state.tasks if not t.completed and not t.failed)
    wait_multiplier = 1.0
    if transition.was_wait and active_tasks > 0:
        wait_multiplier += 0.15 * min(transition.consecutive_wait_steps, 10)
    delay_penalty = (weights.delay_penalty_per_step * active_tasks) * wait_multiplier

    resource_penalty = transition.resources_consumed * weights.resource_cost_weight
    invalid_action_penalty = 0.0
    if transition.invalid_action:
        invalid_action_penalty += weights.invalid_action_penalty
    if transition.redundant_action:
        invalid_action_penalty += weights.redundant_action_penalty

    total = (
        rescue_reward
        + evacuation_reward
        + mission_reward
        + efficiency_reward
        - casualty_penalty
        - delay_penalty
        - resource_penalty
        - invalid_action_penalty
    )
    if not math.isfinite(total):
        total = 0.0

    return RewardBreakdown(
        rescue_reward=round(rescue_reward, 4),
        evacuation_reward=round(evacuation_reward, 4),
        mission_reward=round(mission_reward, 4),
        efficiency_reward=round(efficiency_reward, 4),
        casualty_penalty=round(casualty_penalty, 4),
        delay_penalty=round(delay_penalty, 4),
        resource_penalty=round(resource_penalty, 4),
        invalid_action_penalty=round(invalid_action_penalty, 4),
        total_reward=round(total, 4),
    )
