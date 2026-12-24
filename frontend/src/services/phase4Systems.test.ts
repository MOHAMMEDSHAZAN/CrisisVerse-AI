import { beforeEach, describe, expect, it } from 'vitest';
import {
  IsolatedAgentMatchRunner,
  LocalSimulationEngine,
  computeAdaptiveDifficulty,
  createAgent,
  createMissionBundle,
  createTimelineBranch,
  exportRecordingJson,
  exportTournamentCsv,
  generateDecisionCoachReport,
  reconstructRecordingToTick,
  runAgentTournament,
  runCounterfactualComparison,
  validateAndImportRecording,
} from '@sim/index';
import { loadProgression, unlockAchievement } from '@/services/progressionManager';

describe('Phase 4 Temporal Simulation, Checkpoints & Replay Determinism', () => {
  it('validates commands, preserves execution order, and produces identical replay checksums', () => {
    const engine = new LocalSimulationEngine();
    engine.resume();

    // Invalid command (missing target)
    const bad = engine.executeCommand('DISPATCH_UNIT', { unitId: 'unit-res-1' }, 'human-player');
    expect(bad.command.valid).toBe(false);
    expect(bad.command.executionOrder).toBe(1);

    const s0 = engine.getState();
    const task = s0.tasks![0];
    const unit = s0.units[3]; // RESCUE-04

    const good = engine.executeCommand(
      'DISPATCH_UNIT',
      { unitId: unit.id, target: task.targetPosition, targetEntityId: task.id },
      'human-player',
    );
    expect(good.command.valid).toBe(true);
    expect(good.command.executionOrder).toBe(2);

    for (let i = 0; i < 20; i++) {
      engine.step(0.25);
    }

    const originalChecksum = engine.getChecksum();
    const recording = engine.exportRecording('rec-test-1');

    const t0 = performance.now();
    const replayed = reconstructRecordingToTick(recording, 20, 0.25);
    const replayMs = performance.now() - t0;
    console.log(`[BENCH] Replay 20 ticks: ${replayMs.toFixed(3)}ms`);

    expect(replayed.checksum).toBe(originalChecksum);
    expect(replayed.state.tickCount).toBe(20);
  });

  it('restores checkpoints without corrupting PRNG state and rejects invalid replay imports', () => {
    const engine = new LocalSimulationEngine();
    engine.resume();
    const tSnap0 = performance.now();
    const cp0 = engine.createManualCheckpoint('Test CP');
    const snapMs = performance.now() - tSnap0;

    for (let i = 0; i < 10; i++) engine.step(0.25);
    const tRest0 = performance.now();
    engine.restoreCheckpoint(cp0);
    const restoreMs = performance.now() - tRest0;
    console.log(
      `[BENCH] Snapshot create=${snapMs.toFixed(3)}ms, restore=${restoreMs.toFixed(3)}ms`,
    );

    expect(engine.getState().tickCount).toBe(cp0.tick);
    expect(engine.getChecksum()).toBe(cp0.checksum);

    // Invalid & oversized replay imports
    expect(validateAndImportRecording('{bad-json').ok).toBe(false);
    expect(validateAndImportRecording(JSON.stringify({ version: 999 })).ok).toBe(false);
    const huge = 'x'.repeat(2 * 1024 * 1024 + 10);
    expect(validateAndImportRecording(huge).ok).toBe(false);

    const exported = exportRecordingJson(engine.exportRecording());
    expect(validateAndImportRecording(exported).ok).toBe(true);
  });

  it('creates isolated alternate timeline branches and counterfactual comparisons', () => {
    const engine = new LocalSimulationEngine();
    engine.resume();
    const cp = engine.createManualCheckpoint('Branch Point');
    const branch = createTimelineBranch(null, cp, 'Alt Branch');
    expect(branch.branchTick).toBe(0);

    const task = cp.state.tasks![0];
    const unit = cp.state.units[0];
    const cmp = runCounterfactualComparison(
      cp,
      cp.state.metrics,
      cp.state.scoreBreakdown?.totalScore ?? 0,
      {
        type: 'DISPATCH_UNIT',
        payload: { unitId: unit.id, target: task.targetPosition, targetEntityId: task.id },
      },
      'Dispatch AMB-01 first',
      'Alt Branch',
      60,
    );

    expect(cmp.alternateMetrics.elapsedSeconds).toBeGreaterThan(0);
    expect(cmp.assumptions.length).toBeGreaterThan(0);
    // Original checkpoint remains untouched
    expect(cp.state.tickCount).toBe(0);
  });
});

describe('Phase 4 Autonomous Agents, Championship & Tournament', () => {
  it('all 4 autonomous agents select valid reproducible commands', () => {
    const bundle = createMissionBundle('operation-rising-waters');
    const strategies = ['RANDOM', 'GREEDY', 'HUNGARIAN', 'STRATEGIC'] as const;

    for (const strat of strategies) {
      const a1 = createAgent(strat);
      const a2 = createAgent(strat);
      a1.reset(12345);
      a2.reset(12345);

      const engine = new LocalSimulationEngine();
      engine.initializeFromBundle(bundle);
      const state = engine.getState();

      const c1 = a1.selectActions(state);
      const c2 = a2.selectActions(state);
      expect(c1.length).toBeGreaterThan(0);
      expect(c1).toEqual(c2);
    }
  });

  it('isolates Human and AI simulations and runs reproducible Agent Tournaments', () => {
    const runner = new IsolatedAgentMatchRunner('HUNGARIAN', 'operation-rising-waters', 20261224);
    for (let i = 0; i < 10; i++) {
      runner.stepMatchTick(0.5);
    }
    expect(runner.getState().metrics.elapsedSeconds).toBe(5);
    expect(runner.getStats().invalidCommands).toBe(0);

    const t0 = performance.now();
    const tourney = runAgentTournament(
      ['RANDOM', 'GREEDY', 'HUNGARIAN', 'STRATEGIC'],
      ['operation-rising-waters'],
      [20261224],
      80,
      0.5,
    );
    const tourneyMs = performance.now() - t0;
    console.log(`[BENCH] Tournament (4 agents x 1 seed x 80 ticks): ${tourneyMs.toFixed(2)}ms`);

    expect(tourney.entries.length).toBe(4);
    expect(exportTournamentCsv(tourney)).toContain('HUNGARIAN');
  });
});

describe('Phase 4 Decision Coach, Adaptive Difficulty & Achievements', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('generates evidence-based Decision Coach insights and respects adaptive difficulty bounds', () => {
    const engine = new LocalSimulationEngine();
    engine.resume();
    for (let i = 0; i < 30; i++) engine.step(0.5);
    const task = engine.getState().tasks![0];
    engine.executeCommand(
      'DISPATCH_UNIT',
      { unitId: 'unit-res-1', target: task.targetPosition, targetEntityId: task.id },
      'human-player',
    );
    const report = generateDecisionCoachReport(engine.getState(), engine.exportRecording());
    expect(report.insights.some((i) => i.category === 'DELAYED_DISPATCH')).toBe(true);

    const highPerf = computeAdaptiveDifficulty('ADAPTIVE', {
      missionsAttempted: 5,
      missionsCompleted: 5,
      avgScore: 5200,
      avgResponseTimeSec: 40,
      totalCasualties: 0,
    });
    expect(highPerf.severityMultiplier).toBeLessThanOrEqual(1.35);
    expect(highPerf.severityMultiplier).toBeGreaterThanOrEqual(0.75);
  });

  it('deduplicates achievements so replaying events never awards duplicate XP', () => {
    const first = unlockAchievement('first-responder', 'key-1');
    expect(first.newlyUnlocked).toBe(true);
    const xpAfterFirst = loadProgression().xp;

    const second = unlockAchievement('first-responder', 'key-1');
    expect(second.newlyUnlocked).toBe(false);
    expect(loadProgression().xp).toBe(xpAfterFirst);
  });
});
