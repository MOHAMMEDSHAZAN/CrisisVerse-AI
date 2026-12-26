import time
from collections import OrderedDict
from pathlib import Path
from typing import Any

import numpy as np

from app.environments.action_codec import ACTION_SPACE_SIZE, WAIT_ACTION_INDEX, decode_action
from app.environments.environment_config import OBS_SCHEMA_VERSION
from app.models.compatibility import validate_arena_observation
from app.models.model_loader import load_verified_model

ALLOWED_NEURAL_MODELS: dict[str, tuple[str, bool]] = {
    "maskable-ppo-v1": ("MASKABLE_PPO", True),
    "ppo-unmasked-v1": ("PPO", False),
    "dqn-unmasked-v1": ("DQN", False),
}


class NeuralInferenceService:
    """Trusted, checksum-verified, bounded-cache experimental neural inference service."""

    def __init__(self, artifacts_root: str | Path = "artifacts/rl", max_cache: int = 2) -> None:
        self.artifacts_root = Path(artifacts_root)
        self.max_cache = max_cache
        self._cache: OrderedDict[str, tuple[Any, str]] = OrderedDict()

    def _resolve_checkpoint_path(self, model_id: str) -> Path:
        folder_map = {
            "maskable-ppo-v1": "maskable_ppo",
            "ppo-unmasked-v1": "ppo",
            "dqn-unmasked-v1": "dqn",
        }
        folder = folder_map.get(model_id)
        if folder is None:
            raise ValueError(f"Model '{model_id}' is not in the trusted allowlist")
        return self.artifacts_root / folder / "checkpoints" / "final.zip"

    def is_model_available(self, model_id: str) -> bool:
        if model_id not in ALLOWED_NEURAL_MODELS:
            return False
        if model_id in self._cache:
            return True
        path = self._resolve_checkpoint_path(model_id)
        return path.exists() and path.with_suffix(".meta.json").exists()

    def _get_or_load(self, model_id: str) -> tuple[Any, str]:
        if model_id not in ALLOWED_NEURAL_MODELS:
            raise ValueError(f"Untrusted or unsupported modelId: '{model_id}'")
        if model_id in self._cache:
            self._cache.move_to_end(model_id)
            return self._cache[model_id]

        algo, _ = ALLOWED_NEURAL_MODELS[model_id]
        ckpt_path = self._resolve_checkpoint_path(model_id)
        model, meta = load_verified_model(ckpt_path, algorithm=algo)
        self._cache[model_id] = (model, meta.model_version)
        while len(self._cache) > self.max_cache:
            self._cache.popitem(last=False)
        return model, meta.model_version

    def predict(
        self, model_id: str, obs_dict: dict[str, Any], action_mask: list[bool]
    ) -> dict[str, Any]:
        t0 = time.perf_counter()
        obs_arrs, mask_arr = validate_arena_observation(obs_dict, action_mask)

        if model_id not in ALLOWED_NEURAL_MODELS:
            raise ValueError(f"Untrusted or unsupported modelId: '{model_id}'")

        if not self.is_model_available(model_id):
            # Explicit unavailable / heuristic fallback — never masquerades as neural prediction
            valid_indices = np.flatnonzero(mask_arr)
            non_wait = [int(i) for i in valid_indices if int(i) != WAIT_ACTION_INDEX]
            chosen = non_wait[0] if non_wait else WAIT_ACTION_INDEX
            decoded = decode_action(chosen)
            return {
                "modelId": model_id,
                "modelVersion": "unavailable",
                "observationSchemaVersion": OBS_SCHEMA_VERSION,
                "actionSchemaVersion": f"Discrete({ACTION_SPACE_SIZE})",
                "actionId": decoded.action_id,
                "commandType": decoded.command_type,
                "vehicleIndex": decoded.vehicle_index,
                "targetIndex": decoded.target_index,
                "actionValid": True,
                "inferenceMs": round((time.perf_counter() - t0) * 1000.0, 3),
                "modelStatus": "NEURAL_MODEL_UNAVAILABLE",
                "fallbackUsed": True,
                "fallbackReason": f"Verified checkpoint for '{model_id}' not present on server.",
                "isTrainedNeuralPrediction": False,
            }

        _, is_masked = ALLOWED_NEURAL_MODELS[model_id]
        model, version = self._get_or_load(model_id)
        if is_masked:
            raw_act, _ = model.predict(obs_arrs, deterministic=True, action_masks=mask_arr)
        else:
            raw_act, _ = model.predict(obs_arrs, deterministic=True)

        action_id = int(raw_act)
        action_valid = 0 <= action_id < ACTION_SPACE_SIZE and bool(mask_arr[action_id])
        fallback_used = False
        fallback_reason = None
        if not action_valid:
            # Reject illegal unmasked prediction via safe fallback
            fallback_used = True
            fallback_reason = (
                f"Unmasked model predicted masked action {action_id}; fell back to WAIT."
            )
            action_id = WAIT_ACTION_INDEX

        decoded = decode_action(action_id)
        return {
            "modelId": model_id,
            "modelVersion": version,
            "observationSchemaVersion": OBS_SCHEMA_VERSION,
            "actionSchemaVersion": f"Discrete({ACTION_SPACE_SIZE})",
            "actionId": decoded.action_id,
            "commandType": decoded.command_type,
            "vehicleIndex": decoded.vehicle_index,
            "targetIndex": decoded.target_index,
            "actionValid": action_valid,
            "inferenceMs": round((time.perf_counter() - t0) * 1000.0, 3),
            "modelStatus": "EXPERIMENTAL_NEURAL_AGENT",
            "fallbackUsed": fallback_used,
            "fallbackReason": fallback_reason,
            "isTrainedNeuralPrediction": not fallback_used,
        }


neural_inference_service = NeuralInferenceService()
