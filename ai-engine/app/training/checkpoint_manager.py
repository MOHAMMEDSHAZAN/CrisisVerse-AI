import hashlib
import json
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from app.environments.action_codec import ACTION_SPACE_SIZE
from app.environments.environment_config import (
    ENV_VERSION,
    OBS_SCHEMA_VERSION,
    REWARD_CONFIG_VERSION,
)


@dataclass(frozen=True)
class CheckpointMetadata:
    algorithm: str
    model_id: str
    model_version: str
    timesteps: int
    seed: int
    env_version: str
    obs_schema_version: str
    action_space_size: int
    reward_config_version: str
    sha256: str
    artifact_bytes: int
    created_at_iso: str
    validation_metrics: dict[str, float]


def compute_sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


class CheckpointManager:
    """Manages bounded SB3 checkpoints with SHA-256 integrity & schema verification."""

    def __init__(self, checkpoint_dir: str | Path, max_keep: int = 3) -> None:
        self.checkpoint_dir = Path(checkpoint_dir)
        self.checkpoint_dir.mkdir(parents=True, exist_ok=True)
        self.max_keep = max_keep

    def save_checkpoint(
        self,
        model: Any,
        name: str,
        algorithm: str,
        model_id: str,
        model_version: str,
        timesteps: int,
        seed: int,
        validation_metrics: dict[str, float] | None = None,
    ) -> tuple[Path, CheckpointMetadata]:
        zip_path = self.checkpoint_dir / f"{name}.zip"
        model.save(str(zip_path))
        digest = compute_sha256(zip_path)
        meta = CheckpointMetadata(
            algorithm=algorithm,
            model_id=model_id,
            model_version=model_version,
            timesteps=timesteps,
            seed=seed,
            env_version=ENV_VERSION,
            obs_schema_version=OBS_SCHEMA_VERSION,
            action_space_size=ACTION_SPACE_SIZE,
            reward_config_version=REWARD_CONFIG_VERSION,
            sha256=digest,
            artifact_bytes=zip_path.stat().st_size,
            created_at_iso=datetime.now(timezone.utc).isoformat(),
            validation_metrics=validation_metrics or {},
        )
        meta_path = self.checkpoint_dir / f"{name}.meta.json"
        meta_path.write_text(json.dumps(asdict(meta), indent=2), encoding="utf-8")
        self._prune_periodic()
        return zip_path, meta

    def verify_checkpoint(self, zip_path: Path) -> CheckpointMetadata:
        meta_path = zip_path.with_suffix(".meta.json")
        if not zip_path.exists() or not meta_path.exists():
            raise FileNotFoundError(f"Checkpoint or metadata missing for {zip_path}")
        raw = json.loads(meta_path.read_text(encoding="utf-8"))
        meta = CheckpointMetadata(**raw)
        actual_sha = compute_sha256(zip_path)
        if actual_sha != meta.sha256:
            raise ValueError(
                f"Checksum mismatch for {zip_path.name}: expected {meta.sha256}, got {actual_sha}"
            )
        if meta.env_version != ENV_VERSION:
            raise ValueError(f"Incompatible env_version: {meta.env_version} != {ENV_VERSION}")
        if meta.obs_schema_version != OBS_SCHEMA_VERSION:
            raise ValueError(
                f"Incompatible obs_schema_version: {meta.obs_schema_version}"
                f" != {OBS_SCHEMA_VERSION}"
            )
        if meta.action_space_size != ACTION_SPACE_SIZE:
            raise ValueError(
                f"Incompatible action_space_size: {meta.action_space_size} != {ACTION_SPACE_SIZE}"
            )
        if meta.reward_config_version != REWARD_CONFIG_VERSION:
            raise ValueError(
                f"Incompatible reward_config_version: {meta.reward_config_version}"
            )
        return meta

    def _prune_periodic(self) -> None:
        periodic = sorted(
            self.checkpoint_dir.glob("step_*.zip"),
            key=lambda p: p.stat().st_mtime,
        )
        while len(periodic) > self.max_keep:
            oldest = periodic.pop(0)
            oldest.unlink(missing_ok=True)
            oldest.with_suffix(".meta.json").unlink(missing_ok=True)
