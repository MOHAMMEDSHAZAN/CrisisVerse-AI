import { describe, expect, it } from 'vitest';
import { createMissionBundle, findShortestPath, generateBengaluruInspiredCity } from '@sim/index';
import parityFixture from '../../../ai-engine/tests/fixtures/cross_language_parity_fixture.json';

describe('Phase 7B cross-language simulation parity fixture', () => {
  it('matches deterministic TypeScript mission initialization and shortest-path routing', () => {
    const bundle = createMissionBundle(parityFixture.scenarioId);
    expect(bundle.scenario.id).toBe(parityFixture.scenarioId);
    expect(bundle.scenario.units.length).toBeGreaterThan(0);
    expect(bundle.scenario.shelters.length).toBeGreaterThan(0);

    const city = generateBengaluruInspiredCity(parityFixture.seed);
    const route = findShortestPath(city.roadGraph, 'N_0_0', 'N_5_5');
    expect(route.reachable).toBe(true);
    expect(route.totalDistance).toBeGreaterThan(0);
  });
});
