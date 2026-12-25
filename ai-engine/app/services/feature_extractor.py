import numpy as np

from app.schemas.contracts import ObservationStateV1


def extract_feature_summary(obs: ObservationStateV1) -> dict[str, float]:
    """Compute bounded numerical disaster state features using NumPy."""
    if obs.hazards:
        severities = np.array([h.severity for h in obs.hazards], dtype=np.float64)
        civilians = np.array([h.civiliansAtRisk for h in obs.hazards], dtype=np.float64)
        mean_severity = float(np.mean(severities))
        max_severity = float(np.max(severities))
        total_civilians_at_risk = float(np.sum(civilians))
    else:
        mean_severity = 0.0
        max_severity = 0.0
        total_civilians_at_risk = 0.0

    if obs.units:
        energy = np.array([u.fuelOrEnergy for u in obs.units], dtype=np.float64)
        mean_unit_energy = float(np.mean(energy))
        idle_units = float(sum(1 for u in obs.units if u.status.upper() == "IDLE"))
    else:
        mean_unit_energy = 0.0
        idle_units = 0.0

    total_shelter_capacity = float(sum(s.availableCapacity for s in obs.shelters))

    return {
        "meanHazardSeverity": round(mean_severity, 4),
        "maxHazardSeverity": round(max_severity, 4),
        "totalCiviliansAtRisk": total_civilians_at_risk,
        "meanUnitEnergy": round(mean_unit_energy, 4),
        "idleUnitCount": idle_units,
        "totalShelterCapacity": total_shelter_capacity,
    }
