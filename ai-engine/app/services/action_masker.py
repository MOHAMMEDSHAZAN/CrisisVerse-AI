from app.schemas.contracts import CandidateActionV1, ObservationStateV1


def filter_permitted_actions(obs: ObservationStateV1) -> list[CandidateActionV1]:
    """Return only explicitly permitted candidate actions from the observation mask."""
    unit_ids = {u.id for u in obs.units}
    permitted = [
        action
        for action in obs.validActionMask
        if action.permitted and (not unit_ids or action.unitId in unit_ids)
    ]
    if not permitted:
        raise ValueError("No valid permitted actions available after action-space masking")
    return permitted
