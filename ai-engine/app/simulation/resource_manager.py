from app.simulation.state import ResourcePool, VehicleState


def can_allocate_supplies(pool: ResourcePool, vehicle: VehicleState) -> bool:
    return (
        vehicle.status in ("IDLE", "EN_ROUTE", "ON_TASK")
        and vehicle.supplies_carried < 3
        and pool.medical_kits >= 1
        and pool.water_units >= 2
        and pool.budget_remaining >= 4.0
    )


def allocate_supplies(pool: ResourcePool, vehicle: VehicleState) -> float:
    """Deduct supplies from ResourcePool and load onto vehicle. Returns resource cost."""
    if not can_allocate_supplies(pool, vehicle):
        return 0.0
    pool.medical_kits -= 1
    pool.water_units -= 2
    pool.budget_remaining = max(0.0, pool.budget_remaining - 4.0)
    vehicle.supplies_carried += 1
    vehicle.fuel = min(1.0, vehicle.fuel + 0.15)
    return 4.0


def consume_travel_fuel(pool: ResourcePool, vehicle: VehicleState, amount: float = 0.03) -> float:
    """Consume vehicle fuel and global fuel reserves conservatively."""
    used = min(vehicle.fuel, amount)
    vehicle.fuel = max(0.0, round(vehicle.fuel - used, 6))
    reserve_used = min(pool.fuel_reserves, used * 10.0)
    pool.fuel_reserves = max(0.0, round(pool.fuel_reserves - reserve_used, 6))
    return reserve_used
