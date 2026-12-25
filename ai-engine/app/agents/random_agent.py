from typing import Any

import numpy as np

from app.environments.action_codec import ACTION_SPACE_SIZE


class RandomAgent:
    """Unmasked uniform random baseline (untrained). Demonstrates invalid-action penalties."""

    agent_id = "random-unmasked-v1"
    is_trained_rl = False

    def __init__(self, seed: int = 101) -> None:
        self._rng = np.random.default_rng(seed)

    def select_action(self, observation: dict[str, np.ndarray], info: dict[str, Any]) -> int:
        return int(self._rng.integers(0, ACTION_SPACE_SIZE))
