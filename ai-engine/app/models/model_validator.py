from pathlib import Path

from app.training.checkpoint_manager import CheckpointManager, CheckpointMetadata


def validate_checkpoint_artifact(zip_path: str | Path) -> CheckpointMetadata:
    """Verify SHA-256 integrity and observation/action/reward schema compatibility."""
    path = Path(zip_path)
    mgr = CheckpointManager(path.parent)
    return mgr.verify_checkpoint(path)
