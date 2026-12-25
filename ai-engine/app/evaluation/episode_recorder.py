import csv
import json
from collections import deque
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any


@dataclass(frozen=True)
class StepRecord:
    env_version: str
    scenario_id: str
    seed: int
    agent_id: str
    step: int
    action_id: int
    action_valid: bool
    reward: float
    cumulative_reward: float
    rescued_count: int
    evacuated_count: int
    casualty_count: int
    budget_remaining: float
    termination_reason: str


class EpisodeRecorder:
    """Bounded in-memory episode recorder with JSON and CSV export."""

    def __init__(self, max_records: int = 2000) -> None:
        self._records: deque[StepRecord] = deque(maxlen=max_records)

    def record_step(
        self,
        agent_id: str,
        action_id: int,
        reward: float,
        info: dict[str, Any],
    ) -> None:
        self._records.append(
            StepRecord(
                env_version=str(info["env_version"]),
                scenario_id=str(info["scenario_id"]),
                seed=int(info["seed"]),
                agent_id=agent_id,
                step=int(info["step"]),
                action_id=int(action_id),
                action_valid=bool(info["action_valid"]),
                reward=round(float(reward), 4),
                cumulative_reward=round(float(info["cumulative_reward"]), 4),
                rescued_count=int(info["rescued_count"]),
                evacuated_count=int(info["evacuated_count"]),
                casualty_count=int(info["casualty_count"]),
                budget_remaining=float(info["budget_remaining"]),
                termination_reason=str(info["termination_reason"]),
            )
        )

    @property
    def records(self) -> list[StepRecord]:
        return list(self._records)

    def clear(self) -> None:
        self._records.clear()

    def export_json(self, path: str | Path) -> None:
        out = Path(path)
        out.parent.mkdir(parents=True, exist_ok=True)
        with out.open("w", encoding="utf-8") as f:
            json.dump([asdict(r) for r in self._records], f, indent=2)

    def export_csv(self, path: str | Path) -> None:
        out = Path(path)
        out.parent.mkdir(parents=True, exist_ok=True)
        fieldnames = list(StepRecord.__dataclass_fields__.keys())
        with out.open("w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=fieldnames)
            writer.writeheader()
            for r in self._records:
                writer.writerow(asdict(r))
