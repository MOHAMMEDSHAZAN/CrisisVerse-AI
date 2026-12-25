import { describe, expect, it } from 'vitest';
import { createMissionBundle, findShortestPath, generateBengaluruInspiredCity } from '@sim/index';

// Mirrors ai-engine/tests/fixtures/cross_language_parity_fixture.json without leaving the frontend Docker context
const PARITY_FIXTURE = {
  scenarioId: 'operation-rising-waters',
  difficultyLevel: 1,
  seed: 3001,
} as const;

describe('Phase 7B cross-language simulation parity fixture', () => {
  it('matches deterministic TypeScript mission initialization and shortest-path routing', () => {
    const bundle = createMissionBundle(PARITY_FIXTURE.scenarioId);
    expect(bundle.scenario.id).toBe(PARITY_FIXTURE.scenarioId);
    expect(bundle.scenario.units.length).toBeGreaterThan(0);
    expect(bundle.scenario.shelters.length).toBeGreaterThan(0);

    const city = generateBengaluruInspiredCity(PARITY_FIXTURE.seed);
    const route = findShortestPath(city.roadGraph, 'N_0_0', 'N_5_5');
    expect(route.reachable).toBe(true);
    expect(route.totalDistance).toBeGreaterThan(0);
  });
});
