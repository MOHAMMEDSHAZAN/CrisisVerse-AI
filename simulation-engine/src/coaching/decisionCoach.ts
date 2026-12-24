import type { GameState } from "../types/domain";
import type { MissionRecording } from "../types/temporal";

export interface CoachInsight {
  id: string;
  category:
    | "DELAYED_DISPATCH"
    | "INVALID_COMMAND"
    | "IDLE_CAPACITY"
    | "UNRESOLVED_PRIORITY"
    | "HOSPITAL_LOAD"
    | "POSITIVE_EXECUTION";
  observedDecision: string;
  evidence: string;
  consequence: string;
  alternative: string;
  explanation: string;
  relatedTick: number;
  isPlayerControlled: boolean;
}

export interface DecisionCoachReport {
  missionTitle: string;
  modelLabel: string;
  summary: string;
  insights: CoachInsight[];
}

/**
 * Rule-based simulation decision analysis.
 * Inspects actual command logs, metrics, shelters, and tasks to provide evidence-backed feedback.
 */
export function generateDecisionCoachReport(
  state: GameState,
  recording?: MissionRecording,
): DecisionCoachReport {
  const insights: CoachInsight[] = [];
  const commands = recording?.commands ?? [];
  const dispatchCmds = commands.filter(
    (c) => c.type === "DISPATCH_UNIT" && c.valid,
  );
  const invalidCmds = commands.filter((c) => !c.valid);

  // 1. Check initial response latency
  if (dispatchCmds.length > 0 && dispatchCmds[0].timestampSec > 12) {
    insights.push({
      id: "coach-delay",
      category: "DELAYED_DISPATCH",
      observedDecision: `First emergency dispatch occurred at T+${dispatchCmds[0].timestampSec.toFixed(1)}s.`,
      evidence: `Initial tasks were active at T+0.0s; first valid command was ${dispatchCmds[0].id}.`,
      consequence:
        "Delayed response increases civilian wait-time exposure and hazard spread.",
      alternative:
        "Pause at T+0.0s to queue initial dispatches or authorize Hungarian Allocation.",
      explanation:
        "Rule: Dispatching within the first 10 seconds reduces flood/fire escalation before roads close.",
      relatedTick: dispatchCmds[0].tick,
      isPlayerControlled: true,
    });
  } else if (dispatchCmds.length > 0) {
    insights.push({
      id: "coach-fast-start",
      category: "POSITIVE_EXECUTION",
      observedDecision: `Rapid initial dispatch at T+${dispatchCmds[0].timestampSec.toFixed(1)}s.`,
      evidence: `Command ${dispatchCmds[0].id} initiated response promptly.`,
      consequence:
        "Early unit deployment shortened initial evacuation turnaround.",
      alternative:
        "Maintain multi-unit parallel dispatches as new tasks appear.",
      explanation: "Rule: Early dispatch minimizes wait-time health decay.",
      relatedTick: dispatchCmds[0].tick,
      isPlayerControlled: true,
    });
  }

  // 2. Invalid / unreachable command attempts
  if (invalidCmds.length > 0) {
    insights.push({
      id: "coach-invalid",
      category: "INVALID_COMMAND",
      observedDecision: `${invalidCmds.length} dispatch command(s) were rejected by validation.`,
      evidence:
        invalidCmds[0].validationMessage ??
        "Target road unreachable or incompatible unit.",
      consequence: "Lost command cycles while hazard conditions progressed.",
      alternative:
        "Check Minimap red blocked edges or use FIRE_TRUCK for fire suppression.",
      explanation:
        "Rule: Vehicles cannot cross flooded/blocked roads or perform incompatible tasks.",
      relatedTick: invalidCmds[0].tick,
      isPlayerControlled: true,
    });
  }

  // 3. Unresolved tasks at mission end
  const unresolved = (state.tasks ?? []).filter((t) => !t.completed);
  if (unresolved.length > 0) {
    insights.push({
      id: "coach-unresolved",
      category: "UNRESOLVED_PRIORITY",
      observedDecision: `${unresolved.length} emergency task(s) remained incomplete.`,
      evidence: `Unfinished: ${unresolved
        .map((t) => t.title)
        .slice(0, 2)
        .join(", ")}.`,
      consequence: "Incomplete objectives prevented full mission score.",
      alternative:
        "Use 1x speed during complex multi-hazard waves and monitor Priority Scores.",
      explanation:
        "Rule: All active rescues, fires, and substation repairs must finish before deadline.",
      relatedTick: state.tickCount,
      isPlayerControlled: true,
    });
  }

  // 4. Hospital vs Shelter balance
  const hospitals = state.shelters.filter((s) => s.kind === "HOSPITAL");
  const shelters = state.shelters.filter((s) => s.kind === "SHELTER");
  const maxHospRatio = Math.max(
    0,
    ...hospitals.map((h) => h.occupied / Math.max(1, h.capacity)),
  );
  const minShelterRatio = Math.min(
    1,
    ...shelters.map((s) => s.occupied / Math.max(1, s.capacity)),
  );
  if (maxHospRatio > 0.85 && minShelterRatio < 0.5) {
    insights.push({
      id: "coach-hosp-load",
      category: "HOSPITAL_LOAD",
      observedDecision:
        "Hospital load exceeded 85% while shelters had >50% free space.",
      evidence: `Peak hospital occupancy ${Math.round(maxHospRatio * 100)}%.`,
      consequence:
        "High hospital load risks capacity bottlenecks during aftershocks/outages.",
      alternative:
        "Reserve hospitals for INJURED groups and route STRANDED groups to shelters.",
      explanation: "Rule: Balanced shelter routing preserves medical capacity.",
      relatedTick: state.tickCount,
      isPlayerControlled: false,
    });
  }

  return {
    missionTitle: state.scenarioTitle,
    modelLabel: "Rule-Based Simulation Analysis (Not ML)",
    summary:
      state.phase === "COMPLETED"
        ? `Mission completed in ${state.metrics.elapsedSeconds.toFixed(1)}s with ${state.metrics.populationEvacuated} simulated civilians evacuated and ${state.metrics.casualties} casualties.`
        : `Mission ended (${state.phase}) after ${state.metrics.elapsedSeconds.toFixed(1)}s. Review causal chains and test alternatives in Alternate Realities.`,
    insights,
  };
}
