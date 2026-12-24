import type { GameState } from "../types/domain";

/**
 * Computes a deterministic FNV-1a 32-bit checksum over canonical simulation state fields.
 * Excludes UI-only selection state so replay verification compares pure simulation state.
 */
export function computeSimulationChecksum(state: GameState): string {
  const canonical = {
    scenarioId: state.scenarioId,
    phase: state.phase,
    tickCount: state.tickCount,
    metrics: state.metrics,
    units: state.units.map((u) => ({
      id: u.id,
      status: u.status,
      position: u.position,
      onboardCount: u.onboardCount,
      fuelPercent: u.fuelPercent,
      assignedTargetId: u.assignedTargetId,
    })),
    civilians: (state.civilians ?? []).map((c) => ({
      id: c.id,
      status: c.status,
      count: c.count,
      healthPercent: c.healthPercent,
    })),
    tasks: (state.tasks ?? []).map((t) => ({
      id: t.id,
      completed: t.completed,
      assignedUnitId: t.assignedUnitId,
      progressPercent: t.progressPercent,
    })),
    hazards: state.hazards.map((h) => ({
      id: h.id,
      radiusMeters: h.radiusMeters,
      intensity: h.intensity,
    })),
    fires: (state.fires ?? []).map((f) => ({
      id: f.id,
      intensity: f.intensity,
      extinguished: f.extinguished,
    })),
    infrastructure: (state.infrastructure ?? []).map((i) => ({
      id: i.id,
      status: i.status,
      damageLevel: i.damageLevel,
    })),
    resources: state.resources,
  };

  const str = JSON.stringify(canonical);
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}
