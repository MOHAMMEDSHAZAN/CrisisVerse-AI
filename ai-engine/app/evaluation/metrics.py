from dataclasses import asdict, dataclass

import numpy as np


@dataclass(frozen=True)
class AggregateEvaluationMetrics:
    agent_id: str
    sample_size: int
    mean_reward: float
    median_reward: float
    reward_std: float
    mission_success_rate: float
    rescue_rate: float
    evacuation_rate: float
    casualty_rate: float
    invalid_action_rate: float
    mean_episode_length: float
    steps_per_second: float

    def to_dict(self) -> dict[str, float | int | str]:
        return asdict(self)


def compute_aggregate_metrics(
    agent_id: str,
    episodes: list[dict[str, float | int | bool | str]],
) -> AggregateEvaluationMetrics:
    if not episodes:
        raise ValueError("Cannot compute metrics over empty episode list")

    rewards = np.array([float(e["cumulative_reward"]) for e in episodes], dtype=np.float64)
    lengths = np.array([int(e["steps"]) for e in episodes], dtype=np.float64)
    successes = np.array(
        [1.0 if e["termination_reason"] == "MISSION_COMPLETED" else 0.0 for e in episodes],
        dtype=np.float64,
    )
    rescue_rates = np.array(
        [float(e["rescued_count"]) / max(1, int(e["total_population"])) for e in episodes],
        dtype=np.float64,
    )
    evac_rates = np.array(
        [float(e["evacuated_count"]) / max(1, int(e["total_population"])) for e in episodes],
        dtype=np.float64,
    )
    cas_rates = np.array(
        [float(e["casualty_count"]) / max(1, int(e["total_population"])) for e in episodes],
        dtype=np.float64,
    )
    invalid_rates = np.array(
        [float(e["invalid_action_count"]) / max(1, int(e["steps"])) for e in episodes],
        dtype=np.float64,
    )
    total_steps = float(np.sum(lengths))
    total_sec = sum(float(e["duration_sec"]) for e in episodes)

    return AggregateEvaluationMetrics(
        agent_id=agent_id,
        sample_size=len(episodes),
        mean_reward=round(float(np.mean(rewards)), 3),
        median_reward=round(float(np.median(rewards)), 3),
        reward_std=round(float(np.std(rewards)), 3),
        mission_success_rate=round(float(np.mean(successes)), 4),
        rescue_rate=round(float(np.mean(rescue_rates)), 4),
        evacuation_rate=round(float(np.mean(evac_rates)), 4),
        casualty_rate=round(float(np.mean(cas_rates)), 4),
        invalid_action_rate=round(float(np.mean(invalid_rates)), 4),
        mean_episode_length=round(float(np.mean(lengths)), 2),
        steps_per_second=round(total_steps / max(1e-6, total_sec), 2),
    )
