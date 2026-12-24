import { findNearestRoadNode, findShortestPath } from "../routing/roadRouter";
import type { AllocationRecommendation } from "../types/disaster";
import type { EmergencyTask, EmergencyUnit, GameState } from "../types/domain";

const UNREACHABLE_COST = 1_000_000;

function computePairCost(
  state: GameState,
  unit: EmergencyUnit,
  task: EmergencyTask,
): number {
  if (!state.city || unit.status !== "IDLE" || unit.fuelPercent <= 10) {
    return UNREACHABLE_COST;
  }
  if (task.type === "FIRE_SUPPRESSION" && unit.type !== "FIRE_TRUCK") {
    return UNREACHABLE_COST;
  }

  const startNode =
    unit.currentRoadNodeId ??
    findNearestRoadNode(state.city.roadGraph, unit.position)?.id ??
    "N_0_0";
  const route = findShortestPath(
    state.city.roadGraph,
    startNode,
    task.targetRoadNodeId,
  );
  if (!route.reachable) return UNREACHABLE_COST;

  const priorityDiscount =
    task.priority === "CRITICAL"
      ? 0.65
      : task.priority === "HIGH"
        ? 0.8
        : task.priority === "MEDIUM"
          ? 0.95
          : 1.0;

  return Number((route.totalDistance * priorityDiscount).toFixed(2));
}

/**
 * Greedy one-to-one baseline assignment (picks lowest-cost pair iteratively).
 * Time Complexity: O(U * T * log(U * T))
 */
export function computeGreedyAllocation(
  state: GameState,
): AllocationRecommendation {
  const units = state.units.filter(
    (u) => u.status === "IDLE" && u.fuelPercent > 10,
  );
  const tasks = (state.tasks ?? []).filter(
    (t) => !t.completed && !t.assignedUnitId,
  );

  const pairs: Array<{ uIdx: number; tIdx: number; cost: number }> = [];
  for (let u = 0; u < units.length; u++) {
    for (let t = 0; t < tasks.length; t++) {
      const cost = computePairCost(state, units[u], tasks[t]);
      if (cost < UNREACHABLE_COST) {
        pairs.push({ uIdx: u, tIdx: t, cost });
      }
    }
  }
  pairs.sort((a, b) => a.cost - b.cost);

  const usedUnits = new Set<number>();
  const usedTasks = new Set<number>();
  const assignments: AllocationRecommendation["assignments"] = [];
  let totalCost = 0;

  for (const p of pairs) {
    if (usedUnits.has(p.uIdx) || usedTasks.has(p.tIdx)) continue;
    usedUnits.add(p.uIdx);
    usedTasks.add(p.tIdx);
    totalCost += p.cost;
    assignments.push({
      unitId: units[p.uIdx].id,
      unitCallsign: units[p.uIdx].callsign,
      taskId: tasks[p.tIdx].id,
      taskTitle: tasks[p.tIdx].title,
      cost: p.cost,
    });
  }

  const unassignedTaskIds = tasks
    .filter((_, idx) => !usedTasks.has(idx))
    .map((t) => t.id);

  return {
    strategy: "GREEDY",
    totalCost: Number(totalCost.toFixed(2)),
    assignments,
    unassignedTaskIds,
    note: "Greedy baseline selects lowest individual cost pairs iteratively; may miss global optimum.",
  };
}

/**
 * Hungarian (Kuhn-Munkres) O(n^3) algorithm for optimal 1-to-1 unit-to-task assignment.
 * Handles unequal unit/task counts via dummy padding and filters unreachable pairs.
 * Note: Solves single-step 1-to-1 assignment; does not model multi-trip capacity chains.
 */
export function computeHungarianAllocation(
  state: GameState,
): AllocationRecommendation {
  const units = state.units.filter(
    (u) => u.status === "IDLE" && u.fuelPercent > 10,
  );
  const tasks = (state.tasks ?? []).filter(
    (t) => !t.completed && !t.assignedUnitId,
  );

  if (units.length === 0 || tasks.length === 0) {
    return {
      strategy: "HUNGARIAN",
      totalCost: 0,
      assignments: [],
      unassignedTaskIds: tasks.map((t) => t.id),
      note: "No idle units or pending tasks available for 1-to-1 assignment.",
    };
  }

  const n = Math.max(units.length, tasks.length);
  const costMatrix: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => {
      if (i < units.length && j < tasks.length) {
        return computePairCost(state, units[i], tasks[j]);
      }
      return UNREACHABLE_COST / 2; // Dummy padding cost
    }),
  );

  // Standard O(n^3) Jonker-Volgenant / Kuhn-Munkres 1-indexed potentials
  const u = new Array<number>(n + 1).fill(0);
  const v = new Array<number>(n + 1).fill(0);
  const p = new Array<number>(n + 1).fill(0);
  const way = new Array<number>(n + 1).fill(0);

  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array<number>(n + 1).fill(Infinity);
    const used = new Array<boolean>(n + 1).fill(false);

    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = Infinity;
      let j1 = 0;

      for (let j = 1; j <= n; j++) {
        if (!used[j]) {
          const cur = costMatrix[i0 - 1][j - 1] - u[i0] - v[j];
          if (cur < minv[j]) {
            minv[j] = cur;
            way[j] = j0;
          }
          if (minv[j] < delta) {
            delta = minv[j];
            j1 = j;
          }
        }
      }

      for (let j = 0; j <= n; j++) {
        if (used[j]) {
          u[p[j]] += delta;
          v[j] -= delta;
        } else {
          minv[j] -= delta;
        }
      }
      j0 = j1;
    } while (p[j0] !== 0);

    do {
      const j1 = way[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0 !== 0);
  }

  // Extract valid assignments
  const unitForTask = new Array<number>(n).fill(-1);
  for (let j = 1; j <= n; j++) {
    if (p[j] > 0) {
      unitForTask[j - 1] = p[j] - 1;
    }
  }

  const assignments: AllocationRecommendation["assignments"] = [];
  const assignedTaskIndices = new Set<number>();
  let totalCost = 0;

  for (let tIdx = 0; tIdx < tasks.length; tIdx++) {
    const uIdx = unitForTask[tIdx];
    if (uIdx >= 0 && uIdx < units.length) {
      const c = costMatrix[uIdx][tIdx];
      if (c < UNREACHABLE_COST / 2) {
        totalCost += c;
        assignedTaskIndices.add(tIdx);
        assignments.push({
          unitId: units[uIdx].id,
          unitCallsign: units[uIdx].callsign,
          taskId: tasks[tIdx].id,
          taskTitle: tasks[tIdx].title,
          cost: c,
        });
      }
    }
  }

  const unassignedTaskIds = tasks
    .filter((_, idx) => !assignedTaskIndices.has(idx))
    .map((t) => t.id);

  return {
    strategy: "HUNGARIAN",
    totalCost: Number(totalCost.toFixed(2)),
    assignments,
    unassignedTaskIds,
    note: "Hungarian algorithm minimizes global 1-to-1 travel cost across all idle units and pending tasks.",
  };
}

export function compareAllocations(state: GameState): {
  greedy: AllocationRecommendation;
  hungarian: AllocationRecommendation;
} {
  return {
    greedy: computeGreedyAllocation(state),
    hungarian: computeHungarianAllocation(state),
  };
}
