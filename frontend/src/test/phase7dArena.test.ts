import { describe, expect, it } from 'vitest';
import {
  ARENA_WAIT_INDEX,
  computeArenaActionMask,
  computeArenaScore,
  createArenaState,
  selectHeuristicArenaAction,
  stepArenaState,
} from '@/features/championship/trainingArenaEngine';

describe('Phase 7D 12-node Training Arena & Fair Competition', () => {
  it('isolates Human and AI states and enforces identical initial conditions', () => {
    const human = createArenaState('operation-rising-waters', 2, 3001);
    const ai = createArenaState('operation-rising-waters', 2, 3001);

    expect(human.totalPopulation).toBe(ai.totalPopulation);
    expect(human.vehicles.length).toBe(ai.vehicles.length);

    const nextHuman = stepArenaState(human, 0);
    expect(nextHuman.step).toBe(1);
    expect(ai.step).toBe(0);
    expect(human.step).toBe(0);
  });

  it('rejects masked invalid actions without corrupting rescue counts', () => {
    const state = createArenaState('ember-cascade', 2, 3002);
    const mask = computeArenaActionMask(state);
    expect(mask[ARENA_WAIT_INDEX]).toBe(true);
    const invalidIdx = mask.findIndex((ok) => !ok);
    if (invalidIdx >= 0) {
      const next = stepArenaState(state, invalidIdx);
      expect(next.invalidActions).toBe(1);
      expect(next.rescued).toBe(0);
    }
  });

  it('allows heuristic agent to complete rescues and compute positive score', () => {
    let ai = createArenaState('operation-rising-waters', 1, 3001, 45);
    while (!ai.terminated && !ai.truncated) {
      const act = selectHeuristicArenaAction(ai, 'STRATEGIC_HEURISTIC');
      ai = stepArenaState(ai, act);
    }
    const score = computeArenaScore(ai);
    expect(ai.rescued).toBeGreaterThan(0);
    expect(score.total).toBeGreaterThan(0);
  });
});
