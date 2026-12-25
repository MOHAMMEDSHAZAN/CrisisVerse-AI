from dataclasses import asdict
from typing import Any

from app.environments.crisisverse_env import CrisisVerseEnv
from app.environments.environment_config import SUPPORTED_SCENARIOS, EnvironmentConfig
from app.environments.scenario_generator import FINAL_HOLDOUT_SEEDS
from app.evaluation.episode_runner import AgentProtocol, run_episode
from app.evaluation.metrics import compute_aggregate_metrics
from app.evaluation.statistical_analysis import bootstrap_mean_ci


def evaluate_generalization_holdout(
    agents: list[AgentProtocol],
    seeds: tuple[int, ...] = FINAL_HOLDOUT_SEEDS[:4],
    difficulty_level: int = 4,
    severity_multiplier: float = 1.4,
    max_steps: int = 120,
) -> dict[str, Any]:
    """Evaluate agents on unseen FINAL_HOLDOUT_SEEDS under elevated severity."""
    env = CrisisVerseEnv(config=EnvironmentConfig(max_steps=max_steps))
    results: list[dict[str, Any]] = []

    for agent in agents:
        ep_dicts: list[dict[str, Any]] = []
        for scenario_id in SUPPORTED_SCENARIOS:
            for seed in seeds:
                obs, info = env.reset(
                    seed=seed,
                    options={
                        "scenario_id": scenario_id,
                        "difficulty_level": difficulty_level,
                        "severity_multiplier": severity_multiplier,
                    },
                )
                del obs
                out = run_episode(env, agent, scenario_id, difficulty_level, seed)
                ep_dicts.append(asdict(out))
        agg = compute_aggregate_metrics(agent.agent_id, ep_dicts).to_dict()
        reward_ci = bootstrap_mean_ci([float(e["cumulative_reward"]) for e in ep_dicts])
        results.append({"metrics": agg, "rewardCi95": reward_ci})

    return {
        "split": "FINAL_HOLDOUT_SEEDS",
        "difficulty_level": difficulty_level,
        "severity_multiplier": severity_multiplier,
        "seed_count": len(seeds),
        "agents": results,
    }
