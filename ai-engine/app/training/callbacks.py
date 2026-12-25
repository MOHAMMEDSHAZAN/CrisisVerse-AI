import time
from collections import deque
from typing import Any, Callable

import numpy as np
from stable_baselines3.common.callbacks import BaseCallback

from app.training.curriculum_scheduler import CurriculumScheduler
from app.training.experiment_tracker import ExperimentTracker, TrainingMetricRow


class CrisisVerseTrainingCallback(BaseCallback):
    """Tracks episode metrics, periodic validation, curriculum progression, and best checkpoints."""

    def __init__(
        self,
        tracker: ExperimentTracker,
        scheduler: CurriculumScheduler,
        eval_fn: Callable[[Any, int], dict[str, float]],
        save_best_fn: Callable[[Any, dict[str, float], int], None],
        eval_interval_steps: int = 1024,
        verbose: int = 0,
    ) -> None:
        super().__init__(verbose)
        self.tracker = tracker
        self.scheduler = scheduler
        self.eval_fn = eval_fn
        self.save_best_fn = save_best_fn
        self.eval_interval_steps = max(256, eval_interval_steps)
        self._episode_rewards: deque[float] = deque(maxlen=50)
        self._invalid_rates: deque[float] = deque(maxlen=50)
        self._episode_count = 0
        self._next_eval_step = self.eval_interval_steps
        self._best_score = -1e9
        self._t0 = time.perf_counter()

    def _on_step(self) -> bool:
        infos = self.locals.get("infos", [])
        dones = self.locals.get("dones", [])
        for idx, done in enumerate(dones):
            if done and idx < len(infos):
                info = infos[idx]
                self._episode_count += 1
                self._episode_rewards.append(float(info.get("cumulative_reward", 0.0)))
                steps = max(1, int(info.get("step", 1)))
                inv = float(info.get("invalid_action_count", 0)) / steps
                self._invalid_rates.append(inv)

        if self.num_timesteps >= self._next_eval_step:
            self._next_eval_step += self.eval_interval_steps
            val = self.eval_fn(self.model, self.scheduler.current_level)
            self.scheduler.record_validation(
                self.num_timesteps,
                val["mission_success_rate"],
                val["rescue_rate"],
            )
            rolling_r = float(np.mean(self._episode_rewards)) if self._episode_rewards else 0.0
            inv_rate = float(np.mean(self._invalid_rates)) if self._invalid_rates else 0.0
            self.tracker.log_row(
                TrainingMetricRow(
                    timestep=self.num_timesteps,
                    episode_count=self._episode_count,
                    rolling_mean_reward=round(rolling_r, 3),
                    val_success_rate=round(val["mission_success_rate"], 4),
                    val_rescue_rate=round(val["rescue_rate"], 4),
                    val_casualty_rate=round(val["casualty_rate"], 4),
                    invalid_action_rate=round(inv_rate, 4),
                    curriculum_level=self.scheduler.current_level,
                    elapsed_sec=round(time.perf_counter() - self._t0, 2),
                )
            )
            # Prioritize rescue_rate then low casualty_rate
            score = val["rescue_rate"] * 100.0 - val["casualty_rate"] * 50.0
            if score > self._best_score:
                self._best_score = score
                self.save_best_fn(self.model, val, self.num_timesteps)

        return True
