import type { Coordinates3D } from "./domain";

export type BuildingDamageState =
  | "OPERATIONAL"
  | "MINOR_DAMAGE"
  | "MAJOR_DAMAGE"
  | "INACCESSIBLE"
  | "DESTROYED";

export type InfrastructureCategory =
  | "POWER_SUBSTATION"
  | "HOSPITAL"
  | "EMERGENCY_STATION"
  | "TRAFFIC_SIGNAL"
  | "WATER_PUMP"
  | "SHELTER"
  | "COMM_TOWER";

export type InfrastructureStatus = "ONLINE" | "DEGRADED" | "OFFLINE";

export interface InfrastructureNode {
  id: string;
  name: string;
  category: InfrastructureCategory;
  status: InfrastructureStatus;
  damageLevel: number; // 0.0 to 1.0
  capacityMultiplier: number; // 0.0 to 1.0
  dependsOnIds: string[];
  buildingId?: string;
  roadNodeId: string;
  position: Coordinates3D;
  restorationProgress: number; // 0 to 100
}

export interface FireCell {
  id: string;
  buildingId: string;
  position: Coordinates3D;
  roadNodeId: string;
  intensity: number; // 0.0 to 1.0
  spreadTimerSec: number;
  extinguished: boolean;
}

export type CausalEventCategory =
  | "DISASTER_ONSET"
  | "ROAD_CLOSURE"
  | "BUILDING_DAMAGE"
  | "INFRASTRUCTURE_FAILURE"
  | "INFRASTRUCTURE_RESTORED"
  | "FIRE_SPREAD"
  | "FIRE_SUPPRESSED"
  | "PLAYER_DISPATCH"
  | "PLAYER_OVERRIDE"
  | "ROUTE_REROUTED"
  | "RESCUE_COMPLETED"
  | "CASUALTY"
  | "MISSION_OUTCOME";

export interface CausalEvent {
  id: string;
  timestampSec: number;
  category: CausalEventCategory;
  description: string;
  entityIds: string[];
  parentEventIds: string[];
  stateChanges: string[];
  severity: "INFO" | "WARNING" | "CRITICAL" | "SUCCESS";
  origin: "PLAYER" | "SIMULATION";
}

export interface PriorityBreakdown {
  taskId: string;
  riskScore: number;
  severityScore: number;
  waitTimeScore: number;
  accessibilityPenalty: number;
  totalPriorityScore: number;
  manualOverride?: boolean;
}

export interface AllocationRecommendation {
  strategy: "GREEDY" | "HUNGARIAN";
  totalCost: number;
  assignments: Array<{
    unitId: string;
    unitCallsign: string;
    taskId: string;
    taskTitle: string;
    cost: number;
  }>;
  unassignedTaskIds: string[];
  note: string;
}
