import math
import time

from app.core.logging import correlation_id_var
from app.schemas.contracts import ActionRecommendationV1, CandidateActionV1, ObservationStateV1
from app.services.action_masker import filter_permitted_actions

MODEL_ID = "heuristic-urgency-dispatch-v1"
MODEL_VERSION = "1.0.0"


def _score_candidate(action: CandidateActionV1, obs: ObservationStateV1) -> tuple[float, str]:
    unit_map = {u.id: u for u in obs.units}
    hazard_map = {h.id: h for h in obs.hazards}
    unit = unit_map.get(action.unitId)
    hazard = hazard_map.get(action.targetId)

    base_priority = {
        "EVACUATE": 3.0,
        "SUPPRESS_HAZARD": 2.5,
        "DISPATCH_UNIT": 2.0,
        "HOLD": 0.2,
    }[action.actionType]

    severity_bonus = 0.0
    civ_bonus = 0.0
    dist_penalty = 0.0
    if hazard is not None:
        severity_bonus = hazard.severity * 4.0
        civ_bonus = min(hazard.civiliansAtRisk / 25.0, 3.0)
        if unit is not None:
            dist = math.hypot(unit.x - hazard.x, unit.y - hazard.y)
            dist_penalty = min(dist / 250.0, 2.0)

    energy_bonus = (unit.fuelOrEnergy * 0.5) if unit is not None else 0.0
    score = base_priority + severity_bonus + civ_bonus + energy_bonus - dist_penalty
    reason = (
        f"Heuristic baseline selected {action.actionType} for {action.unitId} -> {action.targetId} "
        f"(score={score:.2f}, severityBonus={severity_bonus:.2f}, distPenalty={dist_penalty:.2f})."
    )
    return score, reason


def recommend_heuristic_action(obs: ObservationStateV1) -> ActionRecommendationV1:
    """Deterministic heuristic baseline agent (not trained RL)."""
    t0 = time.perf_counter()
    permitted = filter_permitted_actions(obs)

    # Deterministic tie-breaking by (-score, actionId)
    scored: list[tuple[float, str, CandidateActionV1, str]] = []
    for action in permitted:
        score, reason = _score_candidate(action, obs)
        scored.append((score, action.actionId, action, reason))

    scored.sort(key=lambda item: (-item[0], item[1]))
    best_score, _, best_action, explanation = scored[0]
    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 3)

    confidence = round(min(0.95, max(0.35, 0.5 + best_score / 15.0)), 3)
    expected_reward = round(max(0.1, best_score * 1.5), 3)

    return ActionRecommendationV1(
        modelId=MODEL_ID,
        modelVersion=MODEL_VERSION,
        recommendationType="HEURISTIC_BASELINE",
        isTrainedModel=False,
        actionId=best_action.actionId,
        actionType=best_action.actionType,
        unitId=best_action.unitId,
        targetId=best_action.targetId,
        confidence=confidence,
        expectedRewardDelta=expected_reward,
        inferenceMs=elapsed_ms,
        explanation=explanation,
        correlationId=correlation_id_var.get(),
    )
