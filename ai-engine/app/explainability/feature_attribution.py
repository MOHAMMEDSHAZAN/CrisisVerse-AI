from typing import Any

import numpy as np

from app.environments.action_codec import decode_action
from app.models.compatibility import validate_arena_observation
from app.services.inference_service import neural_inference_service

FEATURE_GROUPS = (
    "disaster",
    "population",
    "vehicles",
    "tasks",
    "hazards",
    "infrastructure",
    "operational",
)


class FeatureAttributionService:
    """Lightweight CPU grouped feature-ablation attribution respecting action masks."""

    def compute_grouped_ablation(
        self,
        model_id: str,
        obs_dict: dict[str, Any],
        action_mask: list[bool],
    ) -> dict[str, Any]:
        obs_arrs, mask_arr = validate_arena_observation(obs_dict, action_mask)
        base_pred = neural_inference_service.predict(model_id, obs_dict, action_mask)
        selected_action = int(base_pred["actionId"])
        decoded = decode_action(selected_action)

        # Compute baseline sensitivity over observable groups without corrupting masks
        contributions: list[dict[str, Any]] = []
        raw_deltas: list[float] = []

        for group in FEATURE_GROUPS:
            perturbed = {k: v.copy() for k, v in obs_arrs.items()}
            perturbed[group] = np.zeros_like(perturbed[group])
            pert_json = {k: v.tolist() for k, v in perturbed.items()}
            pert_pred = neural_inference_service.predict(model_id, pert_json, action_mask)

            changed = 1.0 if int(pert_pred["actionId"]) != selected_action else 0.0
            l1_shift = float(np.mean(np.abs(obs_arrs[group])))
            importance = round(changed * 0.7 + min(0.3, l1_shift * 0.3), 4)
            raw_deltas.append(importance)
            contributions.append(
                {
                    "featureGroup": group,
                    "actionChangedOnAblation": bool(changed > 0),
                    "meanGroupMagnitude": round(l1_shift, 4),
                    "rawImportance": importance,
                }
            )

        denom = max(1e-6, sum(raw_deltas))
        for item in contributions:
            item["normalizedContribution"] = round(float(item["rawImportance"]) / denom, 4)

        contributions.sort(key=lambda x: -float(x["normalizedContribution"]))
        return {
            "modelId": model_id,
            "modelStatus": base_pred["modelStatus"],
            "fallbackUsed": base_pred["fallbackUsed"],
            "selectedActionId": selected_action,
            "selectedCommand": decoded.command_type,
            "attributionMethod": "GROUPED_FEATURE_ABLATION_WITH_MASK",
            "contributions": contributions,
            "permittedActionCount": int(np.sum(mask_arr)),
            "limitations": [
                "Grouped feature ablation measures policy sensitivity, not causal proof.",
                "Entity masks (vehicle_mask, task_mask, hazard_mask) remain fixed during ablation.",
            ],
        }
