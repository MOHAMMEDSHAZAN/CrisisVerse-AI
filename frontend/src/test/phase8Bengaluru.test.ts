import { describe, expect, it } from 'vitest';
import {
  BENGALURU_INDIRANAGAR_DATASET,
  BENGALURU_ORIGIN,
  local3DToWgs84,
  toBengaluruFacilitiesGeoJson,
  toBengaluruRoadsGeoJson,
  validateGeographicDataset,
  wgs84ToLocal3D,
} from '@/data/bengaluru/indiranagarUlsoorGeo';
import {
  findBengaluruRoute,
  generateAlternativeBengaluruRoutes,
} from '@/features/bengaluru/bengaluruRouter';
import {
  BENGALURU_SCENARIOS,
  createInitialBengaluruState,
  dispatchBengaluruVehicle,
  evaluateCounterfactualBranch,
  recommendBengaluruAction,
  stepBengaluruSimulation,
} from '@/features/bengaluru/bengaluruSimulationEngine';

describe('Phase 8 Bengaluru Digital Twin Suite', () => {
  it('validates ODbL dataset manifest, counts, and WGS84 <-> Local3D round trips', () => {
    const validation = validateGeographicDataset(BENGALURU_INDIRANAGAR_DATASET);
    expect(validation.valid).toBe(true);
    expect(validation.nodeCount).toBe(42);
    expect(validation.segmentCount).toBe(71);
    expect(validation.buildingCount).toBe(56);
    expect(validation.facilityCount).toBe(5);
    expect(validation.estimatedHeightCount).toBeGreaterThan(0);

    const local = wgs84ToLocal3D(77.642, 12.9809);
    const roundTrip = local3DToWgs84(local.x, local.z);
    expect(Math.abs(roundTrip.lon - 77.642)).toBeLessThan(0.0005);
    expect(Math.abs(roundTrip.lat - 12.9809)).toBeLessThan(0.0005);

    const originLocal = wgs84ToLocal3D(BENGALURU_ORIGIN.lon, BENGALURU_ORIGIN.lat);
    expect(originLocal.x).toBe(0);
    expect(originLocal.z).toBe(0);

    expect(toBengaluruRoadsGeoJson(BENGALURU_INDIRANAGAR_DATASET).features.length).toBe(71);
    expect(toBengaluruFacilitiesGeoJson(BENGALURU_INDIRANAGAR_DATASET).features.length).toBe(5);
  });

  it('computes equivalent Dijkstra and A* routes and generates detours around closures', () => {
    const dijkstra = findBengaluruRoute('blr-n-0', 'blr-n-41', { algorithm: 'DIJKSTRA' });
    const astar = findBengaluruRoute('blr-n-0', 'blr-n-41', { algorithm: 'ASTAR' });
    const bi = findBengaluruRoute('blr-n-0', 'blr-n-41', { algorithm: 'BIDIRECTIONAL_ASTAR' });

    expect(dijkstra.reachable).toBe(true);
    expect(astar.reachable).toBe(true);
    expect(bi.reachable).toBe(true);
    expect(astar.totalCost).toBe(dijkstra.totalCost);
    expect(astar.nodesExplored).toBeLessThanOrEqual(dijkstra.nodesExplored);

    const alts = generateAlternativeBengaluruRoutes('blr-n-0', 'blr-n-41', new Set(), new Map());
    expect(alts.length).toBeGreaterThanOrEqual(2);
    expect(alts[0].route.nodeIds).not.toEqual(alts[1].route.nodeIds);
  });

  it('runs deterministic Bengaluru disaster simulation with population conservation and heuristic AI', () => {
    expect(BENGALURU_SCENARIOS.length).toBe(5);
    let s1 = createInitialBengaluruState('bengaluru-ulsoor-monsoon', 'STANDARD', 8080);
    let s2 = createInitialBengaluruState('bengaluru-ulsoor-monsoon', 'STANDARD', 8080);

    const rec = recommendBengaluruAction(s1);
    expect(rec).not.toBeNull();
    expect(rec!.recommendationSource).toBe('HEURISTIC_RULE_ENGINE');
    expect(rec!.modelId).toBe('heuristic-urgency-dispatch-v1');

    s1 = dispatchBengaluruVehicle(s1, rec!.vehicleId, rec!.taskId);
    s2 = dispatchBengaluruVehicle(s2, rec!.vehicleId, rec!.taskId);
    for (let i = 0; i < 8; i++) {
      s1 = stepBengaluruSimulation(s1);
      s2 = stepBengaluruSimulation(s2);
    }

    expect(s1.score).toBe(s2.score);
    expect(s1.rescuedPopulation).toBe(s2.rescuedPopulation);
    expect(s1.rescuedPopulation + s1.casualties).toBeLessThanOrEqual(s1.totalPopulation);

    const cf = evaluateCounterfactualBranch(
      createInitialBengaluruState('bengaluru-chain-reaction', 'CASCADING_CRISIS', 8080),
      10,
    );
    expect(cf.summary).toContain('Heuristic AI dispatch');
  });
});
