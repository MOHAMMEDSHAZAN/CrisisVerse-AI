from typing import Any

from app.agents.heuristic_agent import MODEL_ID, recommend_heuristic_action
from app.schemas.contracts import ObservationStateV1
from app.services.inference_service import neural_inference_service


class HybridRecommendationEngine:
    """Guarded hybrid policy selector retaining heuristic default unless neural is approved."""

    def recommend(
        self,
        obs: ObservationStateV1,
        prefer_neural: bool = False,
        arena_observation: dict[str, Any] | None = None,
        action_mask: list[bool] | None = None,
    ) -> dict[str, Any]:
        heuristic_rec = recommend_heuristic_action(obs)

        if prefer_neural and arena_observation is not None and action_mask is not None:
            neural_res = neural_inference_service.predict(
                "maskable-ppo-v1", arena_observation, action_mask
            )
            if neural_res["isTrainedNeuralPrediction"]:
                return {
                    "source": "EXPERIMENTAL_NEURAL_POLICY",
                    "modelId": neural_res["modelId"],
                    "fallbackUsed": False,
                    "fallbackReason": None,
                    "recommendation": neural_res,
                }
            return {
                "source": "HEURISTIC_FALLBACK",
                "modelId": MODEL_ID,
                "fallbackUsed": True,
                "fallbackReason": neural_res.get("fallbackReason")
                or "Neural model unavailable or not approved.",
                "recommendation": heuristic_rec.model_dump(),
            }

        return {
            "source": "HEURISTIC_DEFAULT",
            "modelId": MODEL_ID,
            "fallbackUsed": False,
            "fallbackReason": None,
            "recommendation": heuristic_rec.model_dump(),
        }
