from app.simulation.resource_manager import consume_travel_fuel
from app.simulation.state import SimulationState


def advance_rescue_operations(state: SimulationState) -> dict[str, int]:
    """Move vehicles, execute rescues/suppressions, and evacuate onboard civilians."""
    newly_rescued = 0
    newly_evacuated = 0
    tasks_completed = 0
    response_time_delta = 0
    fuel_cost = 0.0

    task_by_id = {t.id: t for t in state.tasks}
    facility_by_id = {f.id: f for f in state.facilities}
    hazard_by_id = {h.id: h for h in state.hazards}

    for vehicle in state.vehicles:
        if vehicle.status == "EN_ROUTE":
            fuel_cost += consume_travel_fuel(state.resources, vehicle, 0.025)
            if vehicle.remaining_travel_steps > 0:
                vehicle.remaining_travel_steps -= 1
            if vehicle.remaining_travel_steps <= 0 and vehicle.target_node_id is not None:
                vehicle.node_id = vehicle.target_node_id
                if vehicle.target_facility_id is not None:
                    vehicle.status = "RETURNING"
                else:
                    vehicle.status = "ON_TASK"

        if vehicle.status == "ON_TASK" and vehicle.assigned_task_id is not None:
            task = task_by_id.get(vehicle.assigned_task_id)
            if task is None or task.completed or task.failed or task.people_remaining <= 0:
                vehicle.assigned_task_id = None
                vehicle.target_node_id = None
                vehicle.status = "IDLE" if vehicle.onboard_count == 0 else "RETURNING"
                continue

            # Fire engines also suppress the associated hazard
            haz = hazard_by_id.get(task.hazard_id)
            if haz is not None and vehicle.vehicle_type == "FIRE_ENGINE":
                haz.suppressed_ticks = max(haz.suppressed_ticks, 3)

            room = max(0, vehicle.capacity - vehicle.onboard_count)
            bonus_supply = 1 if vehicle.supplies_carried > 0 else 0
            rescue_batch = min(room, task.people_remaining, 2 + bonus_supply)
            if rescue_batch > 0:
                if bonus_supply > 0:
                    vehicle.supplies_carried -= 1
                task.people_remaining -= rescue_batch
                vehicle.onboard_count += rescue_batch
                state.rescued_count += rescue_batch
                newly_rescued += rescue_batch
                response_time_delta += task.wait_steps
                state.total_response_time_steps += task.wait_steps

            if task.people_remaining == 0 and not task.completed:
                task.completed = True
                task.assigned_vehicle_id = None
                state.completed_tasks_count += 1
                tasks_completed += 1
                vehicle.assigned_task_id = None
                vehicle.status = "IDLE" if vehicle.onboard_count == 0 else "RETURNING"
            elif vehicle.onboard_count >= vehicle.capacity:
                # Full vehicle: release task assignment so another unit can help, ready to evacuate
                task.assigned_vehicle_id = None
                vehicle.assigned_task_id = None
                vehicle.status = "RETURNING"

        if vehicle.status == "RETURNING" and vehicle.target_facility_id is not None:
            fac = facility_by_id.get(vehicle.target_facility_id)
            if fac is not None and vehicle.node_id == fac.node_id and vehicle.onboard_count > 0:
                drop = min(vehicle.onboard_count, fac.effective_capacity)
                if drop > 0:
                    fac.occupied += drop
                    vehicle.onboard_count -= drop
                    state.evacuated_count += drop
                    newly_evacuated += drop
                vehicle.target_facility_id = None
                vehicle.target_node_id = None
                vehicle.status = "IDLE"

    return {
        "newly_rescued": newly_rescued,
        "newly_evacuated": newly_evacuated,
        "tasks_completed": tasks_completed,
        "response_time_delta": response_time_delta,
        "fuel_cost": fuel_cost,
    }
