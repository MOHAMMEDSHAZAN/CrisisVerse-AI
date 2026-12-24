import { compareAllocations } from "../allocation/resourceAllocator";
import { createMissionBundle } from "../scenarios/campaignMissions";
import { LocalSimulationEngine } from "../simulation/localSimulationEngine";
import type {
  CounterfactualComparison,
  SimulationCommand,
  SimulationSnapshot,
  TimelineBranch,
} from "../types/temporal";

let branchSeq = 1;

export function createTimelineBranch(
  parentTimelineId: string | null,
  checkpoint: SimulationSnapshot,
  label: string,
  commands: SimulationCommand[] = [],
): TimelineBranch {
  return {
    id: `branch-${branchSeq++}`,
    parentTimelineId,
    branchCheckpointId: checkpoint.id,
    branchTick: checkpoint.tick,
    branchTimestampSec: checkpoint.timestampSec,
    label,
    seed: checkpoint.state.seed ?? 20261224,
    commands: JSON.parse(JSON.stringify(commands)) as SimulationCommand[],
    checkpoints: [JSON.parse(JSON.stringify(checkpoint)) as SimulationSnapshot],
    outcomeMetrics: checkpoint.state.metrics,
    outcomeScore: checkpoint.state.scoreBreakdown,
    completed:
      checkpoint.state.phase === "COMPLETED" ||
      checkpoint.state.phase === "FAILED",
    createdAtIso: new Date().toISOString(),
  };
}

/**
 * Runs a bounded counterfactual simulation from an identical checkpoint using an alternative command,
 * continuing with a deterministic greedy policy for fair comparison.
 * Note: Outcomes reflect simplified simulation rules, not real-world causal guarantees.
 */
export function runCounterfactualComparison(
  checkpoint: SimulationSnapshot,
  originalFinalMetrics: TimelineBranch["outcomeMetrics"],
  originalFinalScore: number,
  altCommand: Pick<SimulationCommand, "type" | "payload">,
  decisionDescription: string,
  altLabel = "Counterfactual Branch",
  maxTicks = 160,
): CounterfactualComparison {
  const engine = new LocalSimulationEngine();
  const bundle = createMissionBundle(
    checkpoint.state.scenarioId,
    checkpoint.state.floodIntensity ?? 1.0,
  );
  engine.initializeFromBundle(bundle);
  engine.restoreCheckpoint(checkpoint, true);
  engine.resume();

  // Execute the alternative decision at the branch point
  engine.executeCommand(
    altCommand.type,
    altCommand.payload,
    "counterfactual-runner",
  );

  for (let i = 0; i < maxTicks; i++) {
    const s = engine.step(0.5);
    if (s.phase === "COMPLETED" || s.phase === "FAILED") break;

    // Deterministic greedy continuation every 4 ticks
    if (i % 4 === 0) {
      const alloc = compareAllocations(s).hungarian;
      for (const a of alloc.assignments) {
        const task = s.tasks?.find((t) => t.id === a.taskId);
        if (task) {
          engine.executeCommand(
            "DISPATCH_UNIT",
            {
              unitId: a.unitId,
              target: task.targetPosition,
              targetEntityId: task.id,
            },
            "counterfactual-continuation",
          );
        }
      }
    }
  }

  const altState = engine.getState();
  const altMetrics = altState.metrics;
  const altScore = altState.scoreBreakdown?.totalScore ?? 0;
  const origMetrics = originalFinalMetrics ?? checkpoint.state.metrics;
  const scoreDelta = altScore - originalFinalScore;

  return {
    originalLabel: "Original Timeline",
    alternateLabel: altLabel,
    decisionDescription,
    assumptions: [
      "Both timelines start from identical checkpoint state and PRNG seed.",
      "After the alternative decision, units follow deterministic Hungarian continuation.",
    ],
    constraints: [
      "Bounded to 160 simulation steps (0.5s/step) for responsive browser execution.",
      "Results reflect simplified educational simulation rules.",
    ],
    originalMetrics: origMetrics,
    alternateMetrics: altMetrics,
    originalScore: originalFinalScore,
    alternateScore: altScore,
    scoreDelta,
    explanation:
      scoreDelta > 0
        ? `Alternative decision increased simulated score by +${scoreDelta} pts (evacuated ${altMetrics.populationEvacuated} vs ${origMetrics.populationEvacuated}).`
        : scoreDelta < 0
          ? `Original timeline scored ${Math.abs(scoreDelta)} pts higher under the tested continuation policy.`
          : "Both timelines produced equivalent simulated scores.",
  };
}
