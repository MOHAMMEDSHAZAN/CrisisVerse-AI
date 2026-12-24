import {
  computeGreedyAllocation,
  computeHungarianAllocation,
} from "../allocation/resourceAllocator";
import { scheduleEmergencyTasks } from "../allocation/taskScheduler";
import { findNearestRoadNode, findShortestPath } from "../routing/roadRouter";
import type { EmergencyTask, EmergencyUnit, GameState } from "../types/domain";
import type {
  SimulationCommand,
  SimulationCommandPayload,
  SimulationCommandType,
} from "../types/temporal";
import { SeededRandom } from "../utils/prng";

export type AgentStrategy = "RANDOM" | "GREEDY" | "HUNGARIAN" | "STRATEGIC";

export interface AgentActionChoice {
  type: SimulationCommandType;
  payload: SimulationCommandPayload;
  rationale: string;
}

export interface IDisasterResponseAgent {
  readonly id: string;
  readonly name: string;
  readonly strategy: AgentStrategy;
  readonly description: string;
  reset(seed: number): void;
  selectActions(state: GameState): AgentActionChoice[];
  onCommandExecuted?(command: SimulationCommand): void;
}

function isUnitCompatibleWithTask(
  unit: EmergencyUnit,
  task: EmergencyTask,
): boolean {
  if (unit.status !== "IDLE" || unit.fuelPercent <= 10) return false;
  if (task.type === "FIRE_SUPPRESSION" && unit.type !== "FIRE_TRUCK")
    return false;
  return true;
}

function hasReachableRoute(
  state: GameState,
  unit: EmergencyUnit,
  task: EmergencyTask,
): boolean {
  if (!state.city) return false;
  const startNode =
    unit.currentRoadNodeId ??
    findNearestRoadNode(state.city.roadGraph, unit.position)?.id ??
    "N_0_0";
  return findShortestPath(
    state.city.roadGraph,
    startNode,
    task.targetRoadNodeId,
  ).reachable;
}

export class RandomBaselineAgent implements IDisasterResponseAgent {
  readonly id = "agent-random";
  readonly name = "Random Baseline Agent";
  readonly strategy: AgentStrategy = "RANDOM";
  readonly description =
    "Algorithmic baseline selecting valid unit-task pairs via seeded PRNG.";
  private rng = new SeededRandom(1);

  reset(seed: number): void {
    this.rng = new SeededRandom(seed ^ 0x9e3779b9);
  }

  selectActions(state: GameState): AgentActionChoice[] {
    const idleUnits = state.units.filter(
      (u) => u.status === "IDLE" && u.fuelPercent > 10,
    );
    const pending = (state.tasks ?? []).filter(
      (t) => !t.completed && !t.assignedUnitId,
    );
    if (idleUnits.length === 0 || pending.length === 0) return [];

    const validPairs: Array<{ unit: EmergencyUnit; task: EmergencyTask }> = [];
    for (const u of idleUnits) {
      for (const t of pending) {
        if (isUnitCompatibleWithTask(u, t) && hasReachableRoute(state, u, t)) {
          validPairs.push({ unit: u, task: t });
        }
      }
    }
    if (validPairs.length === 0) return [];

    const chosen = this.rng.pick(validPairs);
    return [
      {
        type: "DISPATCH_UNIT",
        payload: {
          unitId: chosen.unit.id,
          target: chosen.task.targetPosition,
          targetEntityId: chosen.task.id,
        },
        rationale: `Randomly selected valid pair ${chosen.unit.callsign} → ${chosen.task.title}.`,
      },
    ];
  }
}

export class GreedyRescueAgent implements IDisasterResponseAgent {
  readonly id = "agent-greedy";
  readonly name = "Greedy Rescue Agent";
  readonly strategy: AgentStrategy = "GREEDY";
  readonly description =
    "Dispatches lowest immediate travel-cost pairs iteratively.";

  reset(_seed: number): void {}

  selectActions(state: GameState): AgentActionChoice[] {
    const plan = computeGreedyAllocation(state);
    return plan.assignments
      .map((a) => {
        const task = state.tasks?.find((t) => t.id === a.taskId);
        if (!task) return null;
        return {
          type: "DISPATCH_UNIT" as const,
          payload: {
            unitId: a.unitId,
            target: task.targetPosition,
            targetEntityId: task.id,
          },
          rationale: `Greedy assignment (cost ${a.cost}m): ${a.unitCallsign} → ${a.taskTitle}.`,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }
}

export class HungarianOptimizationAgent implements IDisasterResponseAgent {
  readonly id = "agent-hungarian";
  readonly name = "Hungarian Optimization Agent";
  readonly strategy: AgentStrategy = "HUNGARIAN";
  readonly description =
    "Uses O(n³) Kuhn-Munkres optimal 1-to-1 unit-to-task assignment.";

  reset(_seed: number): void {}

  selectActions(state: GameState): AgentActionChoice[] {
    const plan = computeHungarianAllocation(state);
    return plan.assignments
      .map((a) => {
        const task = state.tasks?.find((t) => t.id === a.taskId);
        if (!task) return null;
        return {
          type: "DISPATCH_UNIT" as const,
          payload: {
            unitId: a.unitId,
            target: task.targetPosition,
            targetEntityId: task.id,
          },
          rationale: `Hungarian optimal assignment (cost ${a.cost}m): ${a.unitCallsign} → ${a.taskTitle}.`,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }
}

export class StrategicHeuristicAgent implements IDisasterResponseAgent {
  readonly id = "agent-strategic";
  readonly name = "Strategic Heuristic Agent";
  readonly strategy: AgentStrategy = "STRATEGIC";
  readonly description =
    "Combines priority-queue scheduling, infrastructure restoration, fire containment, and capacity matching.";

  reset(_seed: number): void {}

  selectActions(state: GameState): AgentActionChoice[] {
    if (!state.city) return [];
    const { orderedTasks } = scheduleEmergencyTasks(state);
    const pending = orderedTasks.filter(
      (t) => !t.completed && !t.assignedUnitId,
    );
    const idleUnits = state.units.filter(
      (u) => u.status === "IDLE" && u.fuelPercent > 10,
    );
    if (pending.length === 0 || idleUnits.length === 0) return [];

    // Prioritize RESTORE_POWER and FIRE_SUPPRESSION first when present
    const prioritized = [...pending].sort((a, b) => {
      const bonus = (t: EmergencyTask) =>
        t.type === "RESTORE_POWER"
          ? -2
          : t.type === "FIRE_SUPPRESSION"
            ? -1
            : 0;
      return bonus(a) - bonus(b);
    });

    const usedUnitIds = new Set<string>();
    const choices: AgentActionChoice[] = [];

    for (const task of prioritized) {
      let bestUnit: EmergencyUnit | null = null;
      let bestScore = Infinity;

      for (const unit of idleUnits) {
        if (usedUnitIds.has(unit.id)) continue;
        if (!isUnitCompatibleWithTask(unit, task)) continue;

        const startNode =
          unit.currentRoadNodeId ??
          findNearestRoadNode(state.city.roadGraph, unit.position)?.id ??
          "N_0_0";
        const route = findShortestPath(
          state.city.roadGraph,
          startNode,
          task.targetRoadNodeId,
        );
        if (!route.reachable) continue;

        // Prefer matching capacity to civilian group size without wasting heavy units on small groups
        const civCount =
          state.civilians?.find((c) => c.id === task.civilianGroupId)?.count ??
          12;
        const capacityFit = Math.abs(unit.capacity - civCount) * 0.8;
        const score = route.totalDistance + capacityFit;
        if (score < bestScore) {
          bestScore = score;
          bestUnit = unit;
        }
      }

      if (bestUnit) {
        usedUnitIds.add(bestUnit.id);
        choices.push({
          type: "DISPATCH_UNIT",
          payload: {
            unitId: bestUnit.id,
            target: task.targetPosition,
            targetEntityId: task.id,
          },
          rationale: `Strategic heuristic (${task.type}, score ${bestScore.toFixed(1)}): ${bestUnit.callsign} → ${task.title}.`,
        });
      }
    }

    return choices;
  }
}

export function createAgent(strategy: AgentStrategy): IDisasterResponseAgent {
  switch (strategy) {
    case "RANDOM":
      return new RandomBaselineAgent();
    case "GREEDY":
      return new GreedyRescueAgent();
    case "HUNGARIAN":
      return new HungarianOptimizationAgent();
    case "STRATEGIC":
      return new StrategicHeuristicAgent();
  }
}
