import { describe, expect, it } from 'vitest';
import {
  LocalSimulationEngine,
  OPERATION_RISING_WATERS_SEED,
  createOperationRisingWatersScenario,
  findShortestPath,
  generateBengaluruInspiredCity,
} from '@sim/index';

describe('City Generation & Road Routing', () => {
  it('generates identical cities deterministically from the same seed', () => {
    const cityA = generateBengaluruInspiredCity(OPERATION_RISING_WATERS_SEED);
    const cityB = generateBengaluruInspiredCity(OPERATION_RISING_WATERS_SEED);

    expect(cityA.buildings.length).toBeGreaterThan(20);
    expect(cityA.buildings).toEqual(cityB.buildings);
    expect(Object.keys(cityA.roadGraph.nodes).length).toBe(36);
  });

  it('maintains a connected road graph across all city buildings', () => {
    const city = generateBengaluruInspiredCity(OPERATION_RISING_WATERS_SEED);
    for (const b of city.buildings) {
      const route = findShortestPath(city.roadGraph, 'N_0_0', b.roadNodeId);
      expect(route.reachable).toBe(true);
    }
  });

  it('avoids blocked roads and reports unreachable destinations when isolated', () => {
    const city = generateBengaluruInspiredCity(OPERATION_RISING_WATERS_SEED);
    // Block all edges incident to N_5_5
    for (const edgeId of city.roadGraph.adjacency['N_5_5']) {
      city.roadGraph.edges[edgeId].blocked = true;
    }
    const route = findShortestPath(city.roadGraph, 'N_0_0', 'N_5_5');
    expect(route.reachable).toBe(false);
    expect(route.waypoints).toEqual([]);
  });
});

describe('LocalSimulationEngine', () => {
  it('pauses and resumes cleanly without advancing ticks when paused', () => {
    const engine = new LocalSimulationEngine();
    expect(engine.getState().phase).toBe('BRIEFING');

    engine.step(1);
    expect(engine.getState().tickCount).toBe(0);

    engine.resume();
    engine.step(1);
    expect(engine.getState().phase).toBe('ACTIVE');
    expect(engine.getState().tickCount).toBe(1);

    engine.pause();
    engine.step(1);
    expect(engine.getState().phase).toBe('PAUSED');
    expect(engine.getState().tickCount).toBe(1);
  });

  it('progresses floodwaters and closes low-lying roads over time', () => {
    const bundle = createOperationRisingWatersScenario(OPERATION_RISING_WATERS_SEED, 1.8);
    const engine = new LocalSimulationEngine();
    engine.initialize(bundle.scenario);
    engine.resume();

    const initialRadius = engine.getState().hazards[0].radiusMeters;
    for (let i = 0; i < 40; i++) {
      engine.step(1);
    }

    const state = engine.getState();
    expect(state.hazards[0].radiusMeters).toBeGreaterThan(initialRadius);
    const blockedEdges = Object.values(state.city!.roadGraph.edges).filter((e) => e.blocked);
    expect(blockedEdges.length).toBeGreaterThan(0);
  });

  it('dispatches emergency vehicles along roads, rescues civilians, and completes mission', () => {
    const bundle = createOperationRisingWatersScenario(OPERATION_RISING_WATERS_SEED, 0.5);
    const engine = new LocalSimulationEngine();
    engine.initialize(bundle.scenario);
    engine.resume();

    const state0 = engine.getState();
    const tasks = state0.tasks!;
    const units = state0.units;

    // Assign all 4 units to the 4 initial tasks
    for (let i = 0; i < tasks.length; i++) {
      engine.dispatchUnit(units[i].id, tasks[i].targetPosition, tasks[i].id);
    }

    const dispatched = engine.getState();
    expect(dispatched.units.every((u) => u.status === 'TRAVELLING')).toBe(true);
    expect(dispatched.units[0].routeWaypoints!.length).toBeGreaterThan(0);

    // Step simulation and dispatch idle units to any remaining tasks (including multi-trip)
    for (let i = 0; i < 220; i++) {
      const s = engine.step(0.5);
      if (s.phase === 'COMPLETED') break;
      const pending = (s.tasks ?? []).filter((t) => !t.completed && !t.assignedUnitId);
      const idle = s.units.filter((u) => u.status === 'IDLE');
      for (let j = 0; j < Math.min(pending.length, idle.length); j++) {
        engine.dispatchUnit(idle[j].id, pending[j].targetPosition, pending[j].id);
      }
    }

    const finalState = engine.getState();
    expect(finalState.phase).toBe('COMPLETED');
    expect(finalState.metrics.populationEvacuated).toBeGreaterThan(0);
    expect(finalState.scoreBreakdown!.totalScore).toBeGreaterThan(1000);
    expect(finalState.objectives.find((o) => o.id === 'obj-rescue-all')?.completed).toBe(true);
  });

  it('triggers mission failure when the simulated time limit expires', () => {
    const bundle = createOperationRisingWatersScenario(OPERATION_RISING_WATERS_SEED, 0.5);
    bundle.scenario.timeLimitSeconds = 5;
    const engine = new LocalSimulationEngine();
    engine.initialize(bundle.scenario);
    engine.resume();

    for (let i = 0; i < 12; i++) {
      engine.step(0.5);
    }

    expect(engine.getState().phase).toBe('FAILED');
    expect(engine.getState().failureReason).toBeTruthy();
  });
});
