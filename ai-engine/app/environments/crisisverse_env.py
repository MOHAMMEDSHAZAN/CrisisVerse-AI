from typing import Any

import gymnasium as gym
import numpy as np

from app.environments.action_codec import decode_action
from app.environments.action_space import build_action_space, compute_action_mask
from app.environments.environment_config import (
    ENV_ID,
    ENV_VERSION,
    OBS_SCHEMA_VERSION,
    REWARD_CONFIG_VERSION,
    EnvironmentConfig,
)
from app.environments.observation_space import build_observation_space, encode_observation
from app.environments.reward_engine import compute_reward
from app.environments.scenario_generator import generate_scenario_state
from app.environments.termination import evaluate_episode_end
from app.simulation.state import SimulationState
from app.simulation.transition_engine import execute_step


class CrisisVerseEnv(gym.Env):
    """Headless, deterministic Gymnasium environment for synthetic disaster response training."""

    metadata = {"render_modes": ["ansi"], "render_fps": 4}

    def __init__(
        self,
        config: EnvironmentConfig | None = None,
        render_mode: str | None = None,
    ) -> None:
        super().__init__()
        self.config = config or EnvironmentConfig()
        self.render_mode = render_mode
        self.observation_space = build_observation_space()
        self.action_space = build_action_space()
        self._state: SimulationState | None = None
        self._cumulative_reward: float = 0.0
        self._invalid_action_count: int = 0

    def reset(
        self, *, seed: int | None = None, options: dict[str, Any] | None = None
    ) -> tuple[dict[str, np.ndarray], dict[str, Any]]:
        super().reset(seed=seed)
        effective_seed = int(seed if seed is not None else 4201)
        scenario_id = (
            str(options["scenario_id"])
            if options and "scenario_id" in options
            else self.config.scenario_id
        )
        difficulty_level = (
            int(options["difficulty_level"])
            if options and "difficulty_level" in options
            else self.config.difficulty_level
        )
        severity_override = (
            float(options["severity_multiplier"])
            if options and "severity_multiplier" in options
            else None
        )

        self._state = generate_scenario_state(
            scenario_id=scenario_id,
            difficulty_level=difficulty_level,
            seed=effective_seed,
            rng=self.np_random,
            max_steps=self.config.max_steps,
            severity_override=severity_override,
        )
        self._cumulative_reward = 0.0
        self._invalid_action_count = 0

        obs = encode_observation(self._state)
        mask = compute_action_mask(self._state)
        zero_breakdown = {
            "rescue_reward": 0.0,
            "evacuation_reward": 0.0,
            "mission_reward": 0.0,
            "efficiency_reward": 0.0,
            "casualty_penalty": 0.0,
            "delay_penalty": 0.0,
            "resource_penalty": 0.0,
            "invalid_action_penalty": 0.0,
            "total_reward": 0.0,
        }
        info = self._build_info(mask=mask, reward_breakdown=zero_breakdown)
        return obs, info

    def action_masks(self) -> np.ndarray:
        """Return boolean action mask aligned with Discrete(79)."""
        if self._state is None:
            raise RuntimeError("Environment must be reset() before calling action_masks()")
        return compute_action_mask(self._state)

    def step(
        self, action: int | np.integer
    ) -> tuple[dict[str, np.ndarray], float, bool, bool, dict[str, Any]]:
        if self._state is None:
            raise RuntimeError("Environment must be reset() before calling step()")
        if self._state.terminated or self._state.truncated:
            raise RuntimeError("Cannot call step() on a finished episode; call reset() first.")

        action_int = int(action)
        mask = compute_action_mask(self._state)
        in_range = 0 <= action_int < len(mask)
        permitted = bool(in_range and mask[action_int])
        decoded = decode_action(action_int) if in_range else decode_action(len(mask) - 1)

        if not permitted:
            self._invalid_action_count += 1

        transition = execute_step(self._state, decoded, permitted, self.np_random)
        terminated, truncated, reason = evaluate_episode_end(self._state)
        self._state.terminated = terminated
        self._state.truncated = truncated
        self._state.termination_reason = reason

        breakdown = compute_reward(
            self._state,
            transition,
            self.config.reward_weights,
            terminated=terminated,
            termination_reason=reason,
        )
        self._cumulative_reward = round(self._cumulative_reward + breakdown.total_reward, 4)

        obs = encode_observation(self._state)
        next_mask = compute_action_mask(self._state)
        info = self._build_info(
            mask=next_mask,
            reward_breakdown=breakdown.to_dict(),
            action_valid=permitted,
        )
        return obs, float(breakdown.total_reward), terminated, truncated, info

    def render(self) -> str | None:
        if self._state is None:
            return None
        s = self._state
        text = (
            f"[{s.scenario_id} | lvl={s.difficulty_level} | step={s.step_count}/{s.max_steps}] "
            f"rescued={s.rescued_count}/{s.total_population} evacuated={s.evacuated_count} "
            f"casualties={s.casualty_count} blocked_edges={len(s.blocked_edges)} "
            f"status={s.termination_reason}"
        )
        if self.render_mode == "ansi":
            return text
        return None

    def close(self) -> None:
        self._state = None

    def _build_info(
        self,
        mask: np.ndarray,
        reward_breakdown: dict[str, float],
        action_valid: bool = True,
    ) -> dict[str, Any]:
        assert self._state is not None
        s = self._state
        return {
            "env_id": ENV_ID,
            "env_version": ENV_VERSION,
            "obs_schema_version": OBS_SCHEMA_VERSION,
            "reward_config_version": REWARD_CONFIG_VERSION,
            "scenario_id": s.scenario_id,
            "difficulty_level": s.difficulty_level,
            "seed": s.seed,
            "step": s.step_count,
            "rescued_count": s.rescued_count,
            "evacuated_count": s.evacuated_count,
            "casualty_count": s.casualty_count,
            "total_population": s.total_population,
            "completed_tasks": s.completed_tasks_count,
            "active_tasks": sum(1 for t in s.tasks if not t.completed and not t.failed),
            "budget_remaining": round(s.resources.budget_remaining, 2),
            "cumulative_reward": self._cumulative_reward,
            "invalid_action_count": self._invalid_action_count,
            "action_valid": action_valid,
            "action_mask": mask,
            "permitted_action_count": int(np.sum(mask)),
            "termination_reason": s.termination_reason,
            "reward_breakdown": reward_breakdown,
        }


def register_crisisverse_env() -> None:
    """Register CrisisVerse-DisasterResponse-v0 in Gymnasium if not already registered."""
    if ENV_ID not in gym.envs.registry:
        gym.register(
            id=ENV_ID,
            entry_point="app.environments.crisisverse_env:CrisisVerseEnv",
        )
