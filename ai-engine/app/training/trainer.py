from dataclasses import dataclass
from pathlib import Path
from typing import Any

import gymnasium as gym
import numpy as np
from stable_baselines3.common.vec_env import DummyVecEnv

from app.environments.crisisverse_env import CrisisVerseEnv
from app.environments.environment_config import SUPPORTED_SCENARIOS, EnvironmentConfig
from app.environments.scenario_generator import VALIDATION_SEEDS
from app.training.curriculum_scheduler import CurriculumEnvWrapper, CurriculumScheduler


@dataclass(frozen=True)
class TrainingRunResult:
    algorithm: str
    model_id: str
    model_version: str
    mode: str
    timesteps: int
    seed: int
    trainable_parameters: int
    duration_sec: float
    final_checkpoint_path: Path
    best_checkpoint_path: Path | None
    checkpoint_sha256: str
    checkpoint_bytes: int
    validation_metrics: dict[str, float]
    curriculum_final_level: int


def make_curriculum_vec_env(
    n_envs: int,
    max_steps: int,
    scheduler: CurriculumScheduler,
    base_seed: int,
    use_action_masker: bool = False,
) -> DummyVecEnv:
    def _make_single(rank: int) -> Any:
        def _init() -> gym.Env:
            base = CrisisVerseEnv(config=EnvironmentConfig(max_steps=max_steps))
            wrapped: gym.Env = CurriculumEnvWrapper(
                base, scheduler=scheduler, sampler_seed=base_seed + rank * 17
            )
            if use_action_masker:
                from sb3_contrib.common.wrappers import ActionMasker

                wrapped = ActionMasker(wrapped, lambda e: e.action_masks())
            return wrapped

        return _init

    return DummyVecEnv([_make_single(i) for i in range(n_envs)])


def evaluate_policy_on_validation(
    model: Any,
    difficulty_level: int,
    max_steps: int = 100,
    use_action_masks: bool = False,
    episodes: int = 5,
) -> dict[str, float]:
    """Evaluate a policy on disjoint VALIDATION_SEEDS (never FINAL_HOLDOUT_SEEDS)."""
    env = CrisisVerseEnv(config=EnvironmentConfig(max_steps=max_steps))
    rewards: list[float] = []
    successes: list[float] = []
    rescues: list[float] = []
    casualties: list[float] = []
    invalid_rates: list[float] = []

    for i in range(episodes):
        scenario_id = SUPPORTED_SCENARIOS[i % len(SUPPORTED_SCENARIOS)]
        seed = VALIDATION_SEEDS[i % len(VALIDATION_SEEDS)]
        obs, info = env.reset(
            seed=seed,
            options={"scenario_id": scenario_id, "difficulty_level": difficulty_level},
        )
        done = False
        last_info = info
        while not done:
            if use_action_masks:
                masks = env.action_masks()
                action, _ = model.predict(obs, deterministic=True, action_masks=masks)
            else:
                action, _ = model.predict(obs, deterministic=True)
            obs, _, term, trunc, last_info = env.step(int(action))
            done = term or trunc

        total_pop = max(1, int(last_info["total_population"]))
        steps = max(1, int(last_info["step"]))
        rewards.append(float(last_info["cumulative_reward"]))
        successes.append(1.0 if last_info["termination_reason"] == "MISSION_COMPLETED" else 0.0)
        rescues.append(float(last_info["rescued_count"]) / total_pop)
        casualties.append(float(last_info["casualty_count"]) / total_pop)
        invalid_rates.append(float(last_info["invalid_action_count"]) / steps)

    return {
        "mean_reward": round(float(np.mean(rewards)), 3),
        "mission_success_rate": round(float(np.mean(successes)), 4),
        "rescue_rate": round(float(np.mean(rescues)), 4),
        "casualty_rate": round(float(np.mean(casualties)), 4),
        "invalid_action_rate": round(float(np.mean(invalid_rates)), 4),
    }
