import json
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

import gymnasium as gym
import numpy as np

from app.curriculum.scenario_sampler import ScenarioSampler
from app.environments.environment_config import SUPPORTED_SCENARIOS


@dataclass(frozen=True)
class CurriculumTransition:
    timestep: int
    from_level: int
    to_level: int
    val_success_rate: float
    val_rescue_rate: float


class CurriculumScheduler:
    """Validation-gated curriculum scheduler with mixed-difficulty replay."""

    def __init__(
        self,
        start_level: int = 1,
        max_level: int = 5,
        min_success_rate: float = 0.80,
        min_rescue_rate: float = 0.85,
        consecutive_windows: int = 2,
        mixed_sampling_probability: float = 0.20,
        upward_probe_probability: float = 0.15,
        seed: int = 1001,
    ) -> None:
        self.current_level = start_level
        self.max_level = max_level
        self.min_success_rate = min_success_rate
        self.min_rescue_rate = min_rescue_rate
        self.consecutive_windows = consecutive_windows
        self.mixed_sampling_probability = mixed_sampling_probability
        self.upward_probe_probability = upward_probe_probability
        self._consecutive_passes = 0
        self._rng = np.random.default_rng(seed)
        self.history: list[CurriculumTransition] = []

    def sample_difficulty(self) -> int:
        roll = float(self._rng.random())
        if self.current_level > 1 and roll < self.mixed_sampling_probability:
            return int(self._rng.integers(1, self.current_level))
        if (
            self.current_level < self.max_level
            and roll >= (1.0 - self.upward_probe_probability)
        ):
            return self.current_level + 1
        return self.current_level

    def record_validation(
        self, timestep: int, val_success_rate: float, val_rescue_rate: float
    ) -> bool:
        """Update progression state from validation metrics. Returns True if promoted."""
        if self.current_level >= self.max_level:
            return False
        if val_success_rate >= self.min_success_rate and val_rescue_rate >= self.min_rescue_rate:
            self._consecutive_passes += 1
            if self._consecutive_passes >= self.consecutive_windows:
                prev = self.current_level
                self.current_level += 1
                self._consecutive_passes = 0
                self.history.append(
                    CurriculumTransition(
                        timestep=timestep,
                        from_level=prev,
                        to_level=self.current_level,
                        val_success_rate=round(val_success_rate, 4),
                        val_rescue_rate=round(val_rescue_rate, 4),
                    )
                )
                return True
        else:
            self._consecutive_passes = 0
        return False

    def export_history(self, path: str | Path) -> None:
        out = Path(path)
        out.parent.mkdir(parents=True, exist_ok=True)
        payload: dict[str, Any] = {
            "finalLevel": self.current_level,
            "transitions": [asdict(t) for t in self.history],
        }
        out.write_text(json.dumps(payload, indent=2), encoding="utf-8")


class CurriculumEnvWrapper(gym.Wrapper):
    """Wraps CrisisVerseEnv to sample TRAIN_SEEDS and curriculum difficulty on reset()."""

    def __init__(
        self,
        env: gym.Env,
        scheduler: CurriculumScheduler,
        sampler_seed: int = 777,
    ) -> None:
        super().__init__(env)
        self.scheduler = scheduler
        self.sampler = ScenarioSampler(sampler_seed=sampler_seed)

    def reset(
        self, *, seed: int | None = None, options: dict[str, Any] | None = None
    ) -> tuple[Any, dict[str, Any]]:
        level = self.scheduler.sample_difficulty()
        spec = self.sampler.sample(
            split="train",
            min_difficulty=level,
            max_difficulty=level,
            scenarios=SUPPORTED_SCENARIOS,
        )
        effective_seed = seed if seed is not None else spec.seed
        merged_options = dict(options or {})
        merged_options.setdefault("scenario_id", spec.scenario_id)
        merged_options.setdefault("difficulty_level", spec.difficulty_level)
        return self.env.reset(seed=effective_seed, options=merged_options)

    def action_masks(self) -> np.ndarray:
        return self.env.unwrapped.action_masks()  # type: ignore[attr-defined]
