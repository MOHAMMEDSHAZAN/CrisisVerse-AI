import { createMissionBundle } from "../scenarios/campaignMissions";
import { LocalSimulationEngine } from "../simulation/localSimulationEngine";
import type { GameState } from "../types/domain";
import type { MissionRecording } from "../types/temporal";
import {
  type AgentStrategy,
  type IDisasterResponseAgent,
  createAgent,
} from "./disasterAgent";

export interface AgentTournamentEntry {
  strategy: AgentStrategy;
  agentName: string;
  episodes: number;
  successRate: number;
  avgScore: number;
  avgCiviliansRescued: number;
  avgElapsedSec: number;
  avgTasksCompleted: number;
  avgDecisionTimeMs: number;
  invalidCommandCount: number;
}

export interface AgentTournamentResult {
  missionIds: string[];
  seeds: number[];
  entries: AgentTournamentEntry[];
  executedAtIso: string;
}

/**
 * Isolated background runner for the AI opponent in Human vs AI Championship.
 * Uses identical mission configuration and seed, with zero 3D rendering overhead.
 */
export class IsolatedAgentMatchRunner {
  private engine = new LocalSimulationEngine();
  private agent: IDisasterResponseAgent;
  private decisionIntervalTicks: number;
  private totalDecisionMs = 0;
  private invalidCommands = 0;

  constructor(
    strategy: AgentStrategy,
    missionId: string,
    seed: number,
    intensity = 1.0,
    decisionIntervalTicks = 4,
  ) {
    this.agent = createAgent(strategy);
    this.agent.reset(seed);
    this.decisionIntervalTicks = decisionIntervalTicks;

    const bundle = createMissionBundle(missionId, intensity);
    bundle.scenario.seed = seed;
    this.engine.initializeFromBundle(bundle);
    this.engine.resume();
  }

  stepMatchTick(deltaSeconds: number): GameState {
    const curr = this.engine.getState();
    if (curr.phase === "COMPLETED" || curr.phase === "FAILED") {
      return curr;
    }

    if (curr.tickCount % this.decisionIntervalTicks === 0) {
      const t0 = performance.now();
      const choices = this.agent.selectActions(curr);
      this.totalDecisionMs += performance.now() - t0;

      for (const c of choices) {
        const res = this.engine.executeCommand(
          c.type,
          c.payload,
          this.agent.id,
        );
        if (!res.command.valid) this.invalidCommands++;
        this.agent.onCommandExecuted?.(res.command);
      }
    }

    return this.engine.step(deltaSeconds);
  }

  getState(): GameState {
    return this.engine.getState();
  }

  exportRecording(): MissionRecording {
    return this.engine.exportRecording(`rec-${this.agent.id}`);
  }

  getStats(): {
    totalDecisionMs: number;
    invalidCommands: number;
    agentName: string;
  } {
    return {
      totalDecisionMs: Number(this.totalDecisionMs.toFixed(3)),
      invalidCommands: this.invalidCommands,
      agentName: this.agent.name,
    };
  }
}

/**
 * Runs a reproducible multi-agent tournament across identical missions and seeds.
 */
export function runAgentTournament(
  strategies: AgentStrategy[],
  missionIds: string[],
  seeds: number[],
  maxTicksPerEpisode = 240,
  stepDeltaSec = 0.5,
): AgentTournamentResult {
  const entries: AgentTournamentEntry[] = [];

  for (const strategy of strategies) {
    const agent = createAgent(strategy);
    let wins = 0;
    let totalScore = 0;
    let totalRescued = 0;
    let totalElapsed = 0;
    let totalTasksCompleted = 0;
    let totalDecisionMs = 0;
    let decisionCalls = 0;
    let invalidCommands = 0;
    let episodes = 0;

    for (const missionId of missionIds) {
      for (const seed of seeds) {
        episodes++;
        agent.reset(seed);
        const bundle = createMissionBundle(missionId, 1.0);
        bundle.scenario.seed = seed;
        const engine = new LocalSimulationEngine();
        engine.initializeFromBundle(bundle);
        engine.resume();

        for (let t = 0; t < maxTicksPerEpisode; t++) {
          const state = engine.getState();
          if (state.phase === "COMPLETED" || state.phase === "FAILED") break;

          if (t % 4 === 0) {
            const t0 = performance.now();
            const actions = agent.selectActions(state);
            totalDecisionMs += performance.now() - t0;
            decisionCalls++;

            for (const act of actions) {
              const res = engine.executeCommand(
                act.type,
                act.payload,
                agent.id,
              );
              if (!res.command.valid) invalidCommands++;
            }
          }
          engine.step(stepDeltaSec);
        }

        const finalState = engine.getState();
        if (finalState.phase === "COMPLETED") wins++;
        totalScore += finalState.scoreBreakdown?.totalScore ?? 0;
        totalRescued += finalState.metrics.populationEvacuated;
        totalElapsed += finalState.metrics.elapsedSeconds;
        totalTasksCompleted += (finalState.tasks ?? []).filter(
          (x) => x.completed,
        ).length;
      }
    }

    const div = Math.max(1, episodes);
    entries.push({
      strategy,
      agentName: agent.name,
      episodes,
      successRate: Number(((wins / div) * 100).toFixed(1)),
      avgScore: Math.round(totalScore / div),
      avgCiviliansRescued: Number((totalRescued / div).toFixed(1)),
      avgElapsedSec: Number((totalElapsed / div).toFixed(1)),
      avgTasksCompleted: Number((totalTasksCompleted / div).toFixed(1)),
      avgDecisionTimeMs: Number(
        (totalDecisionMs / Math.max(1, decisionCalls)).toFixed(4),
      ),
      invalidCommandCount: invalidCommands,
    });
  }

  return {
    missionIds,
    seeds,
    entries,
    executedAtIso: new Date().toISOString(),
  };
}

export function exportTournamentCsv(result: AgentTournamentResult): string {
  const header = [
    "Strategy",
    "Agent",
    "Episodes",
    "SuccessRate(%)",
    "AvgScore",
    "AvgRescued",
    "AvgElapsedSec",
    "AvgTasksCompleted",
    "AvgDecisionMs",
    "InvalidCommands",
  ].join(",");

  const rows = result.entries.map((e) =>
    [
      e.strategy,
      `"${e.agentName}"`,
      e.episodes,
      e.successRate,
      e.avgScore,
      e.avgCiviliansRescued,
      e.avgElapsedSec,
      e.avgTasksCompleted,
      e.avgDecisionTimeMs,
      e.invalidCommandCount,
    ].join(","),
  );

  return [header, ...rows].join("\n");
}
