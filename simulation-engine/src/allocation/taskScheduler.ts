import { BinaryMinHeap } from "../routing/priorityQueue";
import { findNearestRoadNode, findShortestPath } from "../routing/roadRouter";
import type { PriorityBreakdown } from "../types/disaster";
import type { EmergencyTask, GameState } from "../types/domain";

const PRIORITY_WEIGHTS: Record<EmergencyTask["priority"], number> = {
  CRITICAL: 40,
  HIGH: 28,
  MEDIUM: 16,
  LOW: 8,
};

/**
 * Rule-based educational emergency task scheduler using a BinaryMinHeap.
 * Formula: Score = (2.0 * Risk) + (1.5 * Severity) + (0.6 * min(60, WaitSec)) - (0.15 * TravelCost)
 * Note: Educational scheduling model, not a medically validated triage system.
 */
export function scheduleEmergencyTasks(
  state: GameState,
  manualPriorityBoosts: Record<string, number> = {},
): { orderedTasks: EmergencyTask[]; breakdowns: PriorityBreakdown[] } {
  const pending = (state.tasks ?? []).filter((t) => !t.completed);
  const heap = new BinaryMinHeap<{
    task: EmergencyTask;
    breakdown: PriorityBreakdown;
  }>();

  for (const task of pending) {
    const civ = state.civilians?.find((c) => c.id === task.civilianGroupId);
    const riskScore = civ
      ? Math.round((civ.count * 1.5 + (100 - civ.healthPercent) * 0.5) * 2.0)
      : task.type === "FIRE_SUPPRESSION"
        ? 45
        : task.type === "RESTORE_POWER"
          ? 38
          : 20;

    const severityScore = Math.round(PRIORITY_WEIGHTS[task.priority] * 1.5);
    const waitSec = civ
      ? civ.waitTimeSeconds
      : Math.max(0, state.metrics.elapsedSeconds - task.createdAtSec);
    const waitTimeScore = Math.round(Math.min(60, waitSec) * 0.6);

    let minTravelCost = 20;
    if (state.city) {
      for (const unit of state.units) {
        if (unit.status === "UNAVAILABLE") continue;
        const startNode =
          unit.currentRoadNodeId ??
          findNearestRoadNode(state.city.roadGraph, unit.position)?.id ??
          "N_0_0";
        const route = findShortestPath(
          state.city.roadGraph,
          startNode,
          task.targetRoadNodeId,
        );
        if (route.reachable && route.totalDistance < minTravelCost) {
          minTravelCost = route.totalDistance;
        }
      }
    }

    const accessibilityPenalty = Math.round(minTravelCost * 0.15);
    const boost = manualPriorityBoosts[task.id] ?? 0;
    const totalPriorityScore =
      riskScore + severityScore + waitTimeScore - accessibilityPenalty + boost;

    const breakdown: PriorityBreakdown = {
      taskId: task.id,
      riskScore,
      severityScore,
      waitTimeScore,
      accessibilityPenalty,
      totalPriorityScore,
      manualOverride: boost !== 0,
    };

    // Negate score for max-priority extraction from min-heap
    heap.push(-totalPriorityScore, { task, breakdown });
  }

  const orderedTasks: EmergencyTask[] = [];
  const breakdowns: PriorityBreakdown[] = [];
  while (!heap.isEmpty()) {
    const item = heap.pop()!.value;
    orderedTasks.push(item.task);
    breakdowns.push(item.breakdown);
  }

  return { orderedTasks, breakdowns };
}
