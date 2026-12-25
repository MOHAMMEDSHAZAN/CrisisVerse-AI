import numpy as np

from app.simulation.state import HazardState, RescueTaskState, SimulationState


def _edge_key(u: int, v: int) -> tuple[int, int]:
    return (u, v) if u <= v else (v, u)


def advance_disasters(state: SimulationState, rng: np.random.Generator) -> dict[str, int]:
    """Advance flood, fire, earthquake, infrastructure, and cascading effects deterministically."""
    new_casualties = 0
    new_tasks = 0

    for hazard in state.hazards:
        if not hazard.active:
            continue
        if hazard.suppressed_ticks > 0:
            hazard.suppressed_ticks -= 1
            hazard.intensity = max(0.05, hazard.intensity - 0.06)
        else:
            jitter = float(rng.uniform(-0.01, 0.025)) * state.severity_multiplier
            raw_int = hazard.intensity + hazard.spread_rate + jitter
            hazard.intensity = float(min(1.0, max(0.05, raw_int)))

        # Road blockage from severe flood / earthquake / fire
        if hazard.intensity >= 0.72:
            for u, v, _ in state.road_edges:
                if (u == hazard.node_id or v == hazard.node_id) and (u + v) % 3 == 0:
                    state.blocked_edges.add(_edge_key(u, v))
        elif hazard.intensity < 0.45:
            # Gradually reopen edges adjacent to receding hazards
            to_reopen = [
                ek
                for ek in state.blocked_edges
                if hazard.node_id in ek and (ek[0] + ek[1]) % 3 == 0
            ]
            for ek in to_reopen[:1]:
                state.blocked_edges.discard(ek)

    # Infrastructure degradation
    if state.disaster_type in ("EARTHQUAKE", "INFRASTRUCTURE_FAILURE", "MULTI_HAZARD"):
        avg_sev = float(np.mean([h.intensity for h in state.hazards])) if state.hazards else 0.0
        state.infrastructure_damage = float(
            min(1.0, max(state.infrastructure_damage, avg_sev * 0.65))
        )
        for fac in state.facilities:
            fac.capacity_multiplier = max(0.35, round(1.0 - state.infrastructure_damage * 0.5, 3))
    else:
        avg_sev = float(np.mean([h.intensity for h in state.hazards])) if state.hazards else 0.0
        state.infrastructure_damage = float(min(1.0, avg_sev * 0.35))

    # Cascading secondary hazard in chain-reaction or high-difficulty scenarios
    if (
        not state.cascading_triggered
        and state.disaster_type in ("MULTI_HAZARD", "EARTHQUAKE")
        and state.step_count >= 12
        and any(h.intensity >= 0.75 for h in state.hazards)
    ):
        state.cascading_triggered = True
        if len(state.hazards) < 6:
            sec_node = int(rng.integers(1, 11))
            sec_id = f"haz-cascade-{len(state.hazards) + 1}"
            state.hazards.append(
                HazardState(
                    id=sec_id,
                    disaster_type="FIRE",
                    node_id=sec_node,
                    intensity=0.62,
                    spread_rate=0.02,
                    active=True,
                )
            )
            if len(state.tasks) < 8:
                state.tasks.append(
                    RescueTaskState(
                        id=f"task-cascade-{len(state.tasks) + 1}",
                        node_id=sec_node,
                        hazard_id=sec_id,
                        people_remaining=6,
                        priority=0.85,
                        created_step=state.step_count,
                    )
                )
                state.total_population += 6
                new_tasks += 1

    # Wait-step escalation & simulated casualties on neglected critical tasks
    hazard_by_id = {h.id: h for h in state.hazards}
    for task in state.tasks:
        if task.completed or task.failed or task.people_remaining <= 0:
            continue
        task.wait_steps += 1
        haz = hazard_by_id.get(task.hazard_id)
        haz_int = haz.intensity if haz is not None else 0.5
        if haz_int >= 0.80 and task.wait_steps >= 18 and task.wait_steps % 6 == 0:
            lost = min(task.people_remaining, 1)
            task.people_remaining -= lost
            state.casualty_count += lost
            new_casualties += lost
            if task.people_remaining == 0:
                task.failed = True
                state.failed_tasks_count += 1

    flood_vals = [h.intensity for h in state.hazards if h.disaster_type == "FLOOD" and h.active]
    fire_vals = [h.intensity for h in state.hazards if h.disaster_type == "FIRE" and h.active]
    state.flood_intensity = float(np.mean(flood_vals)) if flood_vals else 0.0
    state.fire_intensity = float(np.mean(fire_vals)) if fire_vals else 0.0

    return {"new_casualties": new_casualties, "new_tasks": new_tasks}
