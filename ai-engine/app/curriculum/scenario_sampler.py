from dataclasses import dataclass

import numpy as np

from app.environments.environment_config import SUPPORTED_SCENARIOS
from app.environments.scenario_generator import (
    EVAL_SEEDS,
    FINAL_HOLDOUT_SEEDS,
    PHASE7D_HOLDOUT_SEEDS,
    PHASE7E_HOLDOUT_SEEDS,
    TRAIN_SEEDS,
    VALIDATION_SEEDS,
)


@dataclass(frozen=True)
class SampledEpisodeSpec:
    scenario_id: str
    difficulty_level: int
    seed: int
    split: str


class ScenarioSampler:
    """Deterministic curriculum and split-isolated scenario sampler."""

    SPLIT_SEEDS = {
        "train": TRAIN_SEEDS,
        "val": VALIDATION_SEEDS,
        "eval": EVAL_SEEDS,
        "holdout": FINAL_HOLDOUT_SEEDS,
        "holdout_7d": PHASE7D_HOLDOUT_SEEDS,
        "holdout_7e": PHASE7E_HOLDOUT_SEEDS,
    }

    def __init__(self, sampler_seed: int = 777) -> None:
        self._rng = np.random.default_rng(sampler_seed)

    def sample(
        self,
        split: str = "train",
        min_difficulty: int = 1,
        max_difficulty: int = 5,
        scenarios: tuple[str, ...] = SUPPORTED_SCENARIOS,
    ) -> SampledEpisodeSpec:
        if split not in self.SPLIT_SEEDS:
            raise ValueError(f"Unknown split '{split}'; expected train, val, or eval")
        seeds = self.SPLIT_SEEDS[split]
        scenario_id = str(scenarios[int(self._rng.integers(0, len(scenarios)))])
        difficulty = int(self._rng.integers(min_difficulty, max_difficulty + 1))
        seed = int(seeds[int(self._rng.integers(0, len(seeds)))])
        return SampledEpisodeSpec(
            scenario_id=scenario_id,
            difficulty_level=difficulty,
            seed=seed,
            split=split,
        )
