from typing import Any

import numpy as np


class MaskedRandomAgent:
    """Masked uniform random baseline over legal actions (untrained)."""

    agent_id = "masked-random-v1"
    is_trained_rl = False

    def __init__(self, seed: int = 202) -> None:
        self._rng = np.random.default_rng(seed)

    def select_action(self, observation: dict[str, np.ndarray], info: dict[str, Any]) -> int:
        mask = info["action_mask"]
        valid_indices = np.flatnonzero(mask)
        if len(valid_indices) == 0:
            return len(mask) - 1
        return int(valid_indices[int(self._rng.integers(0, len(valid_indices)))])
