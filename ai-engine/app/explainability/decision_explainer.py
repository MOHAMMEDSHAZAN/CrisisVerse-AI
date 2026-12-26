import uuid
from typing import Any

from app.agents.heuristic_agent import MODEL_ID, MODEL_VERSION, _score_candidate
from app.explainability.action_ranking import ActionRankingService
from app.explainability.feature_attribution import FeatureAttributionService
from app.schemas.contracts import ObservationStateV1
from app.services.action_masker import filter_permitted_actions
from app.services.feature_extractor import extract_feature_summary


class ExplanationValidator:
    REQUIRED_KEYS = (
        "decisionId",
        "modelId",
        "modelVersion",
        "observableSummary",
        "selectedAction",
        "alternatives",
        "relevantFeatures",
        "explanationMethod",
        "compatibilityStatus",
        "limitations",
    )

    @classmethod
    def validate(cls, payload: dict[str, Any]) -> dict[str, Any]:
        for k in cls.REQUIRED_KEYS:
            if k not in payload:
                raise ValueError(f"Explanation missing required key '{k}'")
        return payload


class HeuristicExplanationProvider:
    def explain(self, obs: ObservationStateV1, decision_id: str) -> dict[str, Any]:
        permitted = filter_permitted_actions(obs)
        scored = []
        for act in permitted:
            score, reason = _score_candidate(act, obs)
            scored.append((score, act, reason))
        scored.sort(key=lambda x: (-x[0], x[1].actionId))

        best_score, best_act, best_reason = scored[0]
        summary = extract_feature_summary(obs)
        alternatives = [
            {
                "actionId": act.actionId,
                "actionType": act.actionType,
                "unitId": act.unitId,
                "targetId": act.targetId,
                "heuristicScore": round(sc, 4),
            }
            for sc, act, _ in scored[:5]
        ]
        relevant_features = [
            {"feature": k, "value": v, "source": "observable_state"}
            for k, v in summary.items()
        ]
        payload = {
            "decisionId": decision_id,
            "modelId": MODEL_ID,
            "modelVersion": MODEL_VERSION,
            "recommendationSource": "HEURISTIC_RULE_ENGINE",
            "fallbackUsed": False,
            "observableSummary": summary,
            "selectedAction": {
                "actionId": best_act.actionId,
                "actionType": best_act.actionType,
                "unitId": best_act.unitId,
                "targetId": best_act.targetId,
                "heuristicScore": round(best_score, 4),
                "summary": best_reason,
            },
            "alternatives": alternatives,
            "relevantFeatures": relevant_features,
            "explanationMethod": "DETERMINISTIC_RULE_DECOMPOSITION",
            "compatibilityStatus": "COMPATIBLE_WITH_36_NODE_AND_12_NODE",
            "limitations": [
                "Heuristic urgency/distance rule; not a trained reinforcement learning policy.",
                "Educational simulation decision support only.",
            ],
        }
        return ExplanationValidator.validate(payload)


class DecisionExplainer:
    def __init__(self) -> None:
        self.heuristic = HeuristicExplanationProvider()
        self.attribution = FeatureAttributionService()
        self.ranking = ActionRankingService()

    def explain_decision(
        self,
        obs: ObservationStateV1,
        decision_id: str | None = None,
    ) -> dict[str, Any]:
        did = decision_id or str(uuid.uuid4())
        return self.heuristic.explain(obs, did)

    def explain_arena_attribution(
        self,
        model_id: str,
        obs_dict: dict[str, Any],
        action_mask: list[bool],
    ) -> dict[str, Any]:
        return self.attribution.compute_grouped_ablation(model_id, obs_dict, action_mask)

    def rank_arena_actions(
        self,
        obs_dict: dict[str, Any],
        action_mask: list[bool],
        model_id: str | None = None,
    ) -> dict[str, Any]:
        return self.ranking.rank_valid_actions(obs_dict, action_mask, model_id=model_id)
