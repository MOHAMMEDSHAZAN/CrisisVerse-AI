import csv
import json
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any


@dataclass(frozen=True)
class TrainingMetricRow:
    timestep: int
    episode_count: int
    rolling_mean_reward: float
    val_success_rate: float
    val_rescue_rate: float
    val_casualty_rate: float
    invalid_action_rate: float
    curriculum_level: int
    elapsed_sec: float


class ExperimentTracker:
    """Bounded experiment logger exporting training_metrics.csv & training_summary.json."""

    def __init__(self, output_dir: str | Path) -> None:
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.rows: list[TrainingMetricRow] = []

    def log_row(self, row: TrainingMetricRow) -> None:
        self.rows.append(row)

    def export_metrics_csv(self) -> Path:
        path = self.output_dir / "training_metrics.csv"
        fieldnames = list(TrainingMetricRow.__dataclass_fields__.keys())
        with path.open("w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=fieldnames)
            writer.writeheader()
            for r in self.rows:
                writer.writerow(asdict(r))
        return path

    def export_summary(self, summary: dict[str, Any]) -> Path:
        path = self.output_dir / "training_summary.json"
        path.write_text(json.dumps(summary, indent=2), encoding="utf-8")
        return path
