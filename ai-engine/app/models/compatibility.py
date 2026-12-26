from dataclasses import dataclass
from typing import Any

import numpy as np

from app.environments.action_codec import ACTION_SPACE_SIZE
from app.environments.environment_config import (
    ENV_ID,
    ENV_VERSION,
    OBS_SCHEMA_VERSION,
    REWARD_CONFIG_VERSION,
)


@dataclass(frozen=True)
class ModelCompatibilityManifest:
    model_id: str
    model_version: str
    environment_id: str
    environment_version: str
    obs_schema_version: str
    action_space_size: int
    reward_config_version: str
    compatible_with_12_node_arena: bool = True
    compatible_with_36_node_city: bool = False
    reason: str = (
        "Trained on 12-node synthetic MDP (Discrete(79), Dict obs v1.0.0); "
        "incompatible with 36-node 3D Bengaluru city."
    )


EXPECTED_OBS_SHAPES: dict[str, tuple[int, ...]] = {
    "disaster": (8,),
    "population": (5,),
    "vehicles": (6, 9),
    "vehicle_mask": (6,),
    "tasks": (8, 6),
    "task_mask": (8,),
    "hazards": (6, 4),
    "hazard_mask": (6,),
    "infrastructure": (5,),
    "operational": (7,),
}


def validate_arena_observation(
    obs_dict: dict[str, Any], action_mask: list[bool]
) -> tuple[dict[str, np.ndarray], np.ndarray]:
    """Validate and convert JSON observation + action mask into finite NumPy arrays."""
    if len(action_mask) != ACTION_SPACE_SIZE:
        raise ValueError(
            f"actionMask length must be {ACTION_SPACE_SIZE}, got {len(action_mask)}"
        )
    mask_arr = np.asarray(action_mask, dtype=bool)
    if not bool(np.any(mask_arr)):
        raise ValueError("actionMask must contain at least one permitted action")

    converted: dict[str, np.ndarray] = {}
    for key, expected_shape in EXPECTED_OBS_SHAPES.items():
        if key not in obs_dict:
            raise ValueError(f"Missing observation key '{key}'")
        dtype = np.int8 if key.endswith("_mask") else np.float32
        arr = np.asarray(obs_dict[key], dtype=dtype)
        if arr.shape != expected_shape:
            raise ValueError(f"Observation '{key}' shape {arr.shape} != {expected_shape}")
        if not np.all(np.isfinite(arr)):
            raise ValueError(f"Observation '{key}' contains non-finite values")
        converted[key] = arr

    return converted, mask_arr


def build_manifest(model_id: str, model_version: str = "1.0.0") -> ModelCompatibilityManifest:
    return ModelCompatibilityManifest(
        model_id=model_id,
        model_version=model_version,
        environment_id=ENV_ID,
        environment_version=ENV_VERSION,
        obs_schema_version=OBS_SCHEMA_VERSION,
        action_space_size=ACTION_SPACE_SIZE,
        reward_config_version=REWARD_CONFIG_VERSION,
    )
