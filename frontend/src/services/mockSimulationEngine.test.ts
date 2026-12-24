import { describe, expect, it } from 'vitest';
import { DEFAULT_SCENARIO, MockSimulationEngine } from '@/services/mockSimulationEngine';

describe('MockSimulationEngine', () => {
  it('initializes in BRIEFING phase with scenario metrics', () => {
    const engine = new MockSimulationEngine();
    const state = engine.initialize(DEFAULT_SCENARIO);

    expect(state.phase).toBe('BRIEFING');
    expect(state.scenarioId).toBe(DEFAULT_SCENARIO.id);
    expect(state.hazards.length).toBeGreaterThan(0);
  });

  it('advances tick count and evacuation metrics only when ACTIVE', () => {
    const engine = new MockSimulationEngine();
    engine.initialize(DEFAULT_SCENARIO);

    const pausedStep = engine.step(1);
    expect(pausedStep.tickCount).toBe(0);

    engine.resume();
    const activeStep = engine.step(1);
    expect(activeStep.tickCount).toBe(1);
    expect(activeStep.metrics.elapsedSeconds).toBe(1);
    expect(activeStep.metrics.populationEvacuated).toBeGreaterThan(2430);
  });

  it('dispatches a unit to a target coordinate', () => {
    const engine = new MockSimulationEngine();
    engine.initialize(DEFAULT_SCENARIO);

    const updated = engine.dispatchUnit('unit-res-1', { x: -4, y: 0, z: -3 }, 'haz-flood-1');
    const unit = updated.units.find((u) => u.id === 'unit-res-1');

    expect(unit?.status).toBe('DISPATCHED');
    expect(unit?.targetPosition).toEqual({ x: -4, y: 0, z: -3 });
    expect(unit?.assignedTargetId).toBe('haz-flood-1');
  });
});
