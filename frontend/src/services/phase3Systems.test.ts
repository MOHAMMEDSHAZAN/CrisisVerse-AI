import { beforeEach, describe, expect, it } from 'vitest';
import {
  BinaryMinHeap,
  ButterflyEffectGraph,
  CAMPAIGN_MISSIONS,
  LocalSimulationEngine,
  applyEarthquakeShock,
  compareAllocations,
  createInfrastructureNetwork,
  createMissionBundle,
  createSandboxMissionBundle,
  findAStarPath,
  findConnectedComponentsDFS,
  findReachableRegionBFS,
  findShortestPath,
  generateBengaluruInspiredCity,
  runInstrumentedSearch,
  scheduleEmergencyTasks,
  SeededRandom,
  updateFireSystem,
  updateInfrastructureSystem,
  validateRoadGraph,
  validateSandboxConfig,
} from '@sim/index';
import {
  CURRENT_SAVE_VERSION,
  LEGACY_SAVE_KEY_V2,
  loadSavedGameState,
  migrateV2ToV3,
} from '@/services/saveManager';

describe('Phase 3 Graph Algorithms & BinaryMinHeap', () => {
  it('BinaryMinHeap pops elements in ascending key order', () => {
    const heap = new BinaryMinHeap<string>();
    heap.push(30, 'c');
    heap.push(10, 'a');
    heap.push(20, 'b');
    expect(heap.pop()?.value).toBe('a');
    expect(heap.pop()?.value).toBe('b');
    expect(heap.pop()?.value).toBe('c');
    expect(heap.isEmpty()).toBe(true);
  });

  it('Dijkstra and A* produce identical optimal path costs on the city graph', () => {
    const city = generateBengaluruInspiredCity(20261224);
    expect(validateRoadGraph(city.roadGraph).valid).toBe(true);

    const dijkstra = findShortestPath(city.roadGraph, 'N_0_0', 'N_5_5');
    const astar = findAStarPath(city.roadGraph, 'N_0_0', 'N_5_5');

    expect(dijkstra.reachable).toBe(true);
    expect(astar.reachable).toBe(true);
    expect(astar.totalDistance).toBe(dijkstra.totalDistance);

    const instD = runInstrumentedSearch(city.roadGraph, 'N_0_0', 'N_5_5', 'DIJKSTRA');
    const instA = runInstrumentedSearch(city.roadGraph, 'N_0_0', 'N_5_5', 'ASTAR');
    expect(instA.pathCost).toBe(instD.pathCost);
    expect(instA.nodesExplored).toBeLessThanOrEqual(instD.nodesExplored);
  });

  it('BFS finds reachable nodes and DFS detects disconnected components', () => {
    const city = generateBengaluruInspiredCity(20261224);
    expect(findReachableRegionBFS(city.roadGraph, 'N_0_0').length).toBe(36);
    expect(findConnectedComponentsDFS(city.roadGraph).length).toBe(1);

    // Isolate N_5_5
    for (const eId of city.roadGraph.adjacency['N_5_5']) {
      city.roadGraph.edges[eId].blocked = true;
    }
    expect(findReachableRegionBFS(city.roadGraph, 'N_0_0').length).toBe(35);
    expect(findConnectedComponentsDFS(city.roadGraph).length).toBe(2);
  });
});

describe('Phase 3 Multi-Disaster Systems', () => {
  it('applies earthquake damage states and debris road closures', () => {
    const city = generateBengaluruInspiredCity(20260214);
    const rng = new SeededRandom(20260214);
    const res = applyEarthquakeShock(city, { x: 0, y: 0, z: -5 }, 1.2, rng, 0);

    expect(res.damagedBuildingIds.length).toBeGreaterThan(0);
    const hasDamaged = res.city.buildings.some(
      (b) => b.damageState && b.damageState !== 'OPERATIONAL',
    );
    expect(hasDamaged).toBe(true);
  });

  it('progresses urban fire and spreads to neighboring buildings', () => {
    const bundle = createMissionBundle('ember-cascade', 1.5);
    const res = updateFireSystem(bundle.initialFires, bundle.city, 20, 20, 1.5);
    expect(res.fires.some((f) => f.intensity > 0.5)).toBe(true);
    expect(res.newlyIgnitedBuildings.length).toBeGreaterThan(0);
  });

  it('propagates power substation failure to dependent hospitals and traffic signals', () => {
    const bundle = createMissionBundle('blackout-protocol');
    const infra = createInfrastructureNetwork(bundle.city);
    const sub = infra.find((n) => n.id === 'infra-sub-north')!;
    sub.status = 'OFFLINE';
    sub.damageLevel = 0.9;

    const updated = updateInfrastructureSystem(infra, bundle.city, bundle.scenario.shelters, 10);
    const northHosp = updated.infrastructure.find(
      (n) => n.category === 'HOSPITAL' && n.dependsOnIds.includes('infra-sub-north'),
    );
    expect(northHosp?.status).toBe('OFFLINE');
    expect(northHosp?.capacityMultiplier).toBeLessThan(1);
    expect(updated.shelters.some((s) => !s.powerOnline)).toBe(true);
  });

  it('allows FIRE_TRUCK to suppress fires and completes Ember Cascade', () => {
    const bundle = createMissionBundle('ember-cascade', 0.6);
    const engine = new LocalSimulationEngine();
    engine.initializeFromBundle(bundle);
    engine.resume();

    const s0 = engine.getState();
    const fireTask = s0.tasks!.find((t) => t.type === 'FIRE_SUPPRESSION')!;
    const fireTruck = s0.units.find((u) => u.type === 'FIRE_TRUCK')!;

    engine.dispatchUnit(fireTruck.id, fireTask.targetPosition, fireTask.id);
    for (let i = 0; i < 80; i++) {
      engine.step(0.5);
    }

    const after = engine.getState();
    expect(after.tasks!.find((t) => t.id === fireTask.id)?.completed).toBe(true);
  });
});

describe('Butterfly Effect DAG, Scheduler & Hungarian Allocation', () => {
  it('enforces DAG invariants and traverses causes and consequences', () => {
    const dag = new ButterflyEffectGraph();
    const e1 = dag.recordEvent({
      timestampSec: 0,
      category: 'DISASTER_ONSET',
      description: 'Flood onset',
      entityIds: ['haz-1'],
      parentEventIds: ['non-existent-cycle'],
      stateChanges: [],
      severity: 'CRITICAL',
      origin: 'SIMULATION',
    });
    expect(e1.parentEventIds).toEqual([]);

    const e2 = dag.recordEvent({
      timestampSec: 10,
      category: 'ROAD_CLOSURE',
      description: 'Road closed',
      entityIds: ['E1'],
      parentEventIds: [e1.id],
      stateChanges: [],
      severity: 'WARNING',
      origin: 'SIMULATION',
    });

    expect(dag.getCauses(e2.id).map((e) => e.id)).toEqual([e1.id]);
    expect(dag.getConsequences(e1.id).map((e) => e.id)).toEqual([e2.id]);
  });

  it('schedules tasks deterministically and compares Greedy vs Hungarian allocation', () => {
    const bundle = createMissionBundle('chain-reaction');
    const engine = new LocalSimulationEngine();
    engine.initializeFromBundle(bundle);
    const state = engine.getState();

    const { orderedTasks, breakdowns } = scheduleEmergencyTasks(state);
    expect(orderedTasks.length).toBeGreaterThan(0);
    expect(breakdowns[0].totalPriorityScore).toBeGreaterThanOrEqual(
      breakdowns[breakdowns.length - 1].totalPriorityScore,
    );

    const cmp = compareAllocations(state);
    expect(cmp.hungarian.assignments.length).toBeGreaterThan(0);
    expect(cmp.hungarian.totalCost).toBeLessThanOrEqual(cmp.greedy.totalCost + 0.01);
  });

  it('initializes all 5 campaign missions and validates sandbox configs', () => {
    for (const m of CAMPAIGN_MISSIONS) {
      const b = createMissionBundle(m.id);
      expect(b.scenario.id).toBe(m.id);
      expect(b.initialTasks.length).toBeGreaterThan(0);
    }

    const bad = validateSandboxConfig({ severity: 99, unitCount: 50, durationSeconds: 10 });
    expect(bad.valid).toBe(false);
    expect(bad.sanitized.severity).toBe(2.0);
    expect(bad.sanitized.unitCount).toBe(8);
    expect(bad.sanitized.durationSeconds).toBe(120);

    const sb = createSandboxMissionBundle({ seed: 777, disasterType: 'EARTHQUAKE' });
    expect(sb.scenario.seed).toBe(777);
  });
});

describe('Save Format v2 -> v3 Migration', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('migrates legacy crisisverse_save_v2 without destroying saved progress', () => {
    const engine = new LocalSimulationEngine();
    engine.resume();
    engine.step(1);
    const state = engine.getState();

    const legacyPayload = {
      version: 2,
      savedAtIso: '2026-12-24T12:00:00.000Z',
      gameState: state,
    };
    window.localStorage.setItem(LEGACY_SAVE_KEY_V2, JSON.stringify(legacyPayload));

    const loaded = loadSavedGameState();
    expect(loaded.ok).toBe(true);
    expect(loaded.migratedFromV2).toBe(true);
    expect(loaded.payload?.version).toBe(CURRENT_SAVE_VERSION);

    const direct = migrateV2ToV3(legacyPayload);
    expect(direct.version).toBe(3);
  });
});
