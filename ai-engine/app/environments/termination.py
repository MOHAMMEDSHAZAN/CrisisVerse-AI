from app.simulation.state import SimulationState


def evaluate_episode_end(state: SimulationState) -> tuple[bool, bool, str]:
    """Evaluate Gymnasium (terminated, truncated, reason) strictly separating win/loss from horizon.

    Returns (terminated, truncated, termination_reason).
    """
    active_or_waiting = sum(
        t.people_remaining for t in state.tasks if not t.completed and not t.failed
    )
    onboard_total = sum(v.onboard_count for v in state.vehicles)

    # Terminal success: every civilian rescued & evacuated off vehicles
    if active_or_waiting == 0 and onboard_total == 0:
        return True, False, "MISSION_COMPLETED"

    # Terminal failure: simulated casualties exceed 45% of initial population
    if state.total_population > 0 and state.casualty_count >= max(
        1, int(state.total_population * 0.45)
    ):
        return True, False, "CASUALTY_THRESHOLD_EXCEEDED"

    # Terminal failure: all facilities collapsed while people still need evacuation
    total_fac_cap = sum(f.effective_capacity for f in state.facilities)
    if total_fac_cap <= 0 and (active_or_waiting + onboard_total) > 0:
        return True, False, "FACILITY_COLLAPSE"

    # Truncation: step horizon reached without terminal condition
    if state.step_count >= state.max_steps:
        return False, True, "HORIZON_REACHED"

    return False, False, "IN_PROGRESS"
