from typing import Any


def select_best_experimental_model(
    summaries: list[dict[str, Any]],
    min_rescue_rate: float = 0.90,
    max_casualty_rate: float = 0.10,
    min_success_rate: float = 0.85,
    max_invalid_rate: float = 0.05,
) -> dict[str, Any]:
    """Select best experimental RL model prioritizing rescue, casualties, success, and validity.

    Falls back to retaining the Phase 7A heuristic policy if no RL candidate qualifies.
    """
    qualifying = [
        s
        for s in summaries
        if float(s["rescue_rate"]) >= min_rescue_rate
        and float(s["casualty_rate"]) <= max_casualty_rate
        and float(s["mission_success_rate"]) >= min_success_rate
        and float(s["invalid_action_rate"]) <= max_invalid_rate
    ]
    if not qualifying:
        return {
            "qualified": False,
            "selectedModelId": None,
            "fallbackPolicy": "heuristic-urgency-dispatch-v1",
            "reason": "No trained RL candidate met all experimental acceptance criteria.",
        }

    qualifying.sort(
        key=lambda s: (
            -float(s["rescue_rate"]),
            float(s["casualty_rate"]),
            -float(s["mission_success_rate"]),
            float(s["invalid_action_rate"]),
            -float(s["mean_reward"]),
        )
    )
    best = qualifying[0]
    return {
        "qualified": True,
        "selectedModelId": best["agent_id"],
        "metrics": best,
        "fallbackPolicy": "heuristic-urgency-dispatch-v1",
    }
