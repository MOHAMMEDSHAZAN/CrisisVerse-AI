import type {
  Coordinates3D,
  GameState,
  ScoreBreakdown,
  SimulationMetrics,
} from "./domain";

export const SIMULATION_ENGINE_VERSION = "4.0.0";
export const REPLAY_FORMAT_VERSION = 1;

export type SimulationCommandType =
  | "DISPATCH_UNIT"
  | "CANCEL_TASK"
  | "OVERRIDE_PRIORITY"
  | "APPLY_ALLOCATION"
  | "ACCEPT_RECOMMENDATION"
  | "SET_TIME_SCALE";

export interface SimulationCommandPayload {
  unitId?: string;
  target?: Coordinates3D;
  targetEntityId?: string;
  taskId?: string;
  boost?: number;
  strategy?: "GREEDY" | "HUNGARIAN";
  recommendationId?: string;
  scale?: number;
}

export interface SimulationCommand {
  id: string;
  tick: number;
  timestampSec: number;
  type: SimulationCommandType;
  payload: SimulationCommandPayload;
  actorId: string; // e.g., 'human-player' or 'agent-hungarian'
  executionOrder: number;
  valid: boolean;
  validationMessage?: string;
}

export interface SimulationSnapshot {
  id: string;
  label: string;
  tick: number;
  timestampSec: number;
  prngState: number;
  checksum: string;
  commandLogLength: number;
  isManual?: boolean;
  state: GameState;
}

export interface MissionRecording {
  version: number;
  recordingId: string;
  missionId: string;
  missionTitle: string;
  seed: number;
  engineVersion: string;
  initialSnapshot: SimulationSnapshot;
  commands: SimulationCommand[];
  checkpoints: SimulationSnapshot[];
  finalMetrics: SimulationMetrics;
  finalScore?: ScoreBreakdown;
  createdAtIso: string;
}

export interface TimelineBranch {
  id: string;
  parentTimelineId: string | null;
  branchCheckpointId: string;
  branchTick: number;
  branchTimestampSec: number;
  label: string;
  seed: number;
  commands: SimulationCommand[];
  checkpoints: SimulationSnapshot[];
  outcomeMetrics?: SimulationMetrics;
  outcomeScore?: ScoreBreakdown;
  completed: boolean;
  createdAtIso: string;
}

export interface CounterfactualComparison {
  originalLabel: string;
  alternateLabel: string;
  decisionDescription: string;
  assumptions: string[];
  constraints: string[];
  originalMetrics: SimulationMetrics;
  alternateMetrics: SimulationMetrics;
  originalScore: number;
  alternateScore: number;
  scoreDelta: number;
  explanation: string;
}
