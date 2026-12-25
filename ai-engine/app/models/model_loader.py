from pathlib import Path
from typing import Any

from app.models.model_validator import validate_checkpoint_artifact
from app.training.checkpoint_manager import CheckpointMetadata


def load_verified_model(
    zip_path: str | Path, algorithm: str | None = None
) -> tuple[Any, CheckpointMetadata]:
    """Load an SB3/sb3-contrib model only after SHA-256 and schema verification."""
    path = Path(zip_path)
    meta = validate_checkpoint_artifact(path)
    algo = (algorithm or meta.algorithm).upper()

    if algo == "MASKABLE_PPO":
        from sb3_contrib import MaskablePPO

        return MaskablePPO.load(str(path), device="cpu"), meta
    if algo == "PPO":
        from stable_baselines3 import PPO

        return PPO.load(str(path), device="cpu"), meta
    if algo == "DQN":
        from stable_baselines3 import DQN

        return DQN.load(str(path), device="cpu"), meta

    raise ValueError(f"Unsupported algorithm '{algo}' for model loading")
