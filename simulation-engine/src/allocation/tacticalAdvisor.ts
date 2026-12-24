import { findNearestRoadNode, findShortestPath } from "../routing/roadRouter";
import type { AIRecommendation, GameState } from "../types/domain";
import { scheduleEmergencyTasks } from "./taskScheduler";

/**
 * Explainable Rule-Based Tactical Advisor.
 * Inspects actual simulation state (blocked roads, hospital capacities, fires, power outages)
 * and generates transparent rule-based recommendations. Does not use ML or LLMs.
 */
export function generateExplainableGuidance(
  state: GameState,
): AIRecommendation[] {
  if (!state.city) return [];
  const recs: AIRecommendation[] = [];

  // 1. Check offline power substations
  const offlineSubstations = (state.infrastructure ?? []).filter(
    (n) => n.category === "POWER_SUBSTATION" && n.status !== "ONLINE",
  );
  const idleRepairUnit = state.units.find(
    (u) =>
      u.status === "IDLE" &&
      (u.type === "RESCUE_VEHICLE" || u.type === "POLICE_VEHICLE"),
  );
  const restoreTask = (state.tasks ?? []).find(
    (t) => !t.completed && !t.assignedUnitId && t.type === "RESTORE_POWER",
  );
  if (offlineSubstations.length > 0 && restoreTask && idleRepairUnit) {
    recs.push({
      id: `adv-power-${restoreTask.id}`,
      title: `Restore Power: ${offlineSubstations[0].name}`,
      rationale:
        "Rule: Offline substation degrades downstream hospital capacity and disables traffic signals.",
      evidence: `${offlineSubstations[0].name} is ${offlineSubstations[0].status}.`,
      constraint: "Requires unit dispatch to substation road node.",
      alternativeAction:
        "Route ambulances to unaffected shelters with backup power.",
      priority: "HIGH",
      confidence: 1,
      projectedLivesSaved: 15,
      suggestedUnitId: idleRepairUnit.id,
      suggestedTarget: { ...restoreTask.targetPosition },
      suggestedTaskId: restoreTask.id,
      isRuleBased: true,
    });
  }

  // 2. Check active fires & Fire Truck dispatch
  const fireTask = (state.tasks ?? []).find(
    (t) => !t.completed && !t.assignedUnitId && t.type === "FIRE_SUPPRESSION",
  );
  const idleFireTruck = state.units.find(
    (u) => u.status === "IDLE" && u.type === "FIRE_TRUCK",
  );
  if (fireTask && idleFireTruck) {
    recs.push({
      id: `adv-fire-${fireTask.id}`,
      title: `Contain Fire: ${fireTask.title}`,
      rationale:
        "Rule: Uncontained fires above 70% intensity spread to adjacent buildings within 18s.",
      evidence: `Fire suppressant foam: ${state.resources?.fireSuppressantFoam ?? 0} units.`,
      constraint: "Only FIRE_TRUCK units can suppress active fires on-site.",
      alternativeAction: "Evacuate nearby civilians if fire truck is busy.",
      priority: "CRITICAL",
      confidence: 1,
      projectedLivesSaved: 18,
      suggestedUnitId: idleFireTruck.id,
      suggestedTarget: { ...fireTask.targetPosition },
      suggestedTaskId: fireTask.id,
      isRuleBased: true,
    });
  }

  // 3. Check hospital capacity warnings
  const fullHospitals = state.shelters.filter(
    (s) => s.kind === "HOSPITAL" && s.occupied >= s.capacity * 0.85,
  );
  const openShelter = state.shelters.find(
    (s) => s.kind === "SHELTER" && s.occupied < s.capacity * 0.8,
  );
  if (fullHospitals.length > 0 && openShelter) {
    recs.push({
      id: `adv-hosp-${fullHospitals[0].id}`,
      title: `Hospital Near Capacity: ${fullHospitals[0].name}`,
      rationale:
        "Rule: Hospital occupancy >= 85% risks overflow delays; route non-injured evacuees to shelters.",
      evidence: `${fullHospitals[0].occupied}/${fullHospitals[0].capacity} beds occupied.`,
      constraint: "Injured civilians still require hospital medical care.",
      alternativeAction: `Divert non-injured evacuees to ${openShelter.name}.`,
      priority: "MEDIUM",
      confidence: 1,
      projectedLivesSaved: 10,
      isRuleBased: true,
    });
  }

  // 4. Highest-priority scheduled rescue task
  const { orderedTasks } = scheduleEmergencyTasks(state);
  const topTask = orderedTasks.find(
    (t) =>
      !t.assignedUnitId &&
      t.type !== "FIRE_SUPPRESSION" &&
      t.type !== "RESTORE_POWER",
  );
  if (topTask) {
    const idleUnits = state.units.filter(
      (u) => u.status === "IDLE" && u.fuelPercent > 10,
    );
    let bestUnit = idleUnits[0];
    let bestDist = Infinity;

    for (const u of idleUnits) {
      const startNode =
        u.currentRoadNodeId ??
        findNearestRoadNode(state.city.roadGraph, u.position)?.id ??
        "N_0_0";
      const route = findShortestPath(
        state.city.roadGraph,
        startNode,
        topTask.targetRoadNodeId,
      );
      if (route.reachable && route.totalDistance < bestDist) {
        bestDist = route.totalDistance;
        bestUnit = u;
      }
    }

    if (bestUnit && bestDist < Infinity) {
      recs.push({
        id: `adv-task-${topTask.id}`,
        title: `Dispatch ${bestUnit.callsign} → ${topTask.title}`,
        rationale:
          "Rule: Selected by priority-queue scheduler (risk + severity + wait-time - travel cost).",
        evidence: `Clear ${bestDist.toFixed(0)}m road route available.`,
        constraint: `Unit capacity: ${bestUnit.capacity} passengers.`,
        alternativeAction:
          "Use Hungarian Allocation in Ops panel for multi-unit dispatch.",
        priority: topTask.priority,
        confidence: 1,
        projectedLivesSaved:
          state.civilians?.find((c) => c.id === topTask.civilianGroupId)
            ?.count ?? 10,
        suggestedUnitId: bestUnit.id,
        suggestedTarget: { ...topTask.targetPosition },
        suggestedTaskId: topTask.id,
        isRuleBased: true,
      });
    }
  }

  return recs.slice(0, 3);
}
