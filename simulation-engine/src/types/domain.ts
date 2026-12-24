import type { CityLayout } from "./city";
import type {
  AllocationRecommendation,
  CausalEvent,
  FireCell,
  InfrastructureNode,
  PriorityBreakdown,
} from "./disaster";

export interface Coordinates3D {
  x: number;
  y: number;
  z: number;
}

export interface GeoCoordinates {
  lat: number;
  lng: number;
}

export type DisasterType =
  | "FLOOD"
  | "WILDFIRE"
  | "EARTHQUAKE"
  | "CYCLONE"
  | "HAZMAT"
  | "POWER_OUTAGE"
  | "INFRASTRUCTURE_FAILURE"
  | "MULTI_HAZARD";

export type SimulationPhase =
  "BRIEFING" | "ACTIVE" | "PAUSED" | "COMPLETED" | "FAILED";

export type HazardSeverity = "LOW" | "MODERATE" | "HIGH" | "CRITICAL";

export interface HazardZone {
  id: string;
  label: string;
  type: DisasterType;
  center: Coordinates3D;
  geoCenter: GeoCoordinates;
  radiusMeters: number;
  intensity: number; // 0.0 to 1.0
  spreadRate: number; // meters per second
  severity: HazardSeverity;
}

export type UnitType =
  | "AMBULANCE"
  | "FIRE_TRUCK"
  | "POLICE_VEHICLE"
  | "RESCUE_VEHICLE"
  | "RESCUE_TEAM"
  | "DRONE"
  | "HELICOPTER";

export type UnitStatus =
  | "IDLE"
  | "ASSIGNED"
  | "TRAVELLING"
  | "RESCUING"
  | "TRANSPORTING"
  | "UNAVAILABLE"
  | "RETURNING"
  | "DISPATCHED"
  | "ACTIVE"
  | "OFFLINE";

export interface EmergencyUnit {
  id: string;
  callsign: string;
  type: UnitType;
  status: UnitStatus;
  position: Coordinates3D;
  targetPosition: Coordinates3D | null;
  assignedTargetId: string | null;
  fuelPercent: number;
  capacity: number;
  onboardCount: number;
  speed?: number;
  available?: boolean;
  currentTask?: string | null;
  currentRoadNodeId?: string;
  homeRoadNodeId?: string;
  routeWaypoints?: Coordinates3D[];
  routeNodeIds?: string[];
  taskProgressPercent?: number;
  targetShelterId?: string | null;
}

export interface ShelterNode {
  id: string;
  name: string;
  position: Coordinates3D;
  geoPosition: GeoCoordinates;
  capacity: number;
  occupied: number;
  powerOnline: boolean;
  medicalSupplyPercent: number;
  kind?: "SHELTER" | "HOSPITAL";
  roadNodeId?: string;
}

export interface EvacuationRoute {
  id: string;
  fromZoneId: string;
  toShelterId: string;
  waypoints: Coordinates3D[];
  congestionLevel: number; // 0.0 to 1.0
  blocked: boolean;
}

export interface AIRecommendation {
  id: string;
  title: string;
  rationale: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  confidence: number; // 0.0 to 1.0
  projectedLivesSaved: number;
  suggestedUnitId?: string;
  suggestedTarget?: Coordinates3D;
  suggestedTaskId?: string;
  isRuleBased?: boolean;
  evidence?: string;
  constraint?: string;
  alternativeAction?: string;
}

export type CivilianStatus =
  "SAFE" | "STRANDED" | "INJURED" | "EVACUATING" | "RESCUED" | "SHELTERED";

export interface CivilianGroup {
  id: string;
  label: string;
  count: number;
  status: CivilianStatus;
  position: Coordinates3D;
  roadNodeId: string;
  buildingId: string;
  assignedUnitId: string | null;
  shelterId: string | null;
  healthPercent: number;
  waitTimeSeconds: number;
}

export type EmergencyTaskType =
  | "RESCUE"
  | "MEDICAL"
  | "EVACUATE"
  | "CLEAR_ROAD"
  | "FIRE_SUPPRESSION"
  | "RESTORE_POWER";

export interface EmergencyTask {
  id: string;
  title: string;
  description: string;
  type: EmergencyTaskType;
  priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  targetPosition: Coordinates3D;
  targetRoadNodeId: string;
  civilianGroupId: string | null;
  assignedUnitId: string | null;
  progressPercent: number;
  completed: boolean;
  blocked: boolean;
  createdAtSec: number;
}

export interface SimulationEvent {
  id: string;
  timestampSec: number;
  level: "INFO" | "WARNING" | "CRITICAL" | "SUCCESS";
  message: string;
}

export interface ResourcePool {
  medicalKits: number;
  rescueBoats: number;
  fuelReserves: number;
  emergencyPowerUnits: number;
  fireSuppressantFoam?: number;
}

export interface ScoreBreakdown {
  civiliansRescuedScore: number;
  civiliansShelteredScore: number;
  responseTimeScore: number;
  resourceEfficiencyScore: number;
  objectiveBonusScore: number;
  totalScore: number;
  grade: "S" | "A" | "B" | "C" | "D";
}

export interface SimulationMetrics {
  elapsedSeconds: number;
  populationAtRisk: number;
  populationEvacuated: number;
  casualties: number;
  responseTimeAvgSec: number;
  resourceUtilizationPercent: number;
  readinessScore: number; // 0 to 100
}

export interface ScenarioObjective {
  id: string;
  description: string;
  completed: boolean;
  currentValue?: number;
  targetValue?: number;
}

export interface DisasterScenario {
  id: string;
  missionCode?: string;
  difficulty?: "STANDARD" | "HARD" | "EXTREME";
  title: string;
  description: string;
  disasterType: DisasterType;
  regionName: string;
  geoCenter: GeoCoordinates;
  gridSizeMeters: number;
  seed?: number;
  floodIntensity?: number;
  earthquakeSeverity?: number;
  fireIntensity?: number;
  powerOutageSeverity?: number;
  timeLimitSeconds?: number;
  initialPopulationAtRisk: number;
  initialHazards: HazardZone[];
  shelters: ShelterNode[];
  units: EmergencyUnit[];
  objectives: ScenarioObjective[];
}

export interface GameState {
  scenarioId: string;
  missionCode?: string;
  difficulty?: "STANDARD" | "HARD" | "EXTREME";
  scenarioTitle: string;
  disasterType: DisasterType;
  phase: SimulationPhase;
  tickCount: number;
  timeScale: number;
  seed?: number;
  floodIntensity?: number;
  timeLimitSeconds?: number;
  failureReason?: string | null;
  metrics: SimulationMetrics;
  hazards: HazardZone[];
  units: EmergencyUnit[];
  shelters: ShelterNode[];
  routes: EvacuationRoute[];
  recommendations: AIRecommendation[];
  objectives: ScenarioObjective[];
  selectedEntityId: string | null;
  city?: CityLayout;
  civilians?: CivilianGroup[];
  tasks?: EmergencyTask[];
  events?: SimulationEvent[];
  resources?: ResourcePool;
  scoreBreakdown?: ScoreBreakdown;
  fires?: FireCell[];
  infrastructure?: InfrastructureNode[];
  causalEvents?: CausalEvent[];
  priorityBreakdowns?: PriorityBreakdown[];
  allocationComparison?: {
    greedy: AllocationRecommendation;
    hungarian: AllocationRecommendation;
  };
  autoAllocateEnabled?: boolean;
}
