import { createMissionBundle } from "../scenarios/campaignMissions";
import { LocalSimulationEngine } from "../simulation/localSimulationEngine";
import type { GameState } from "../types/domain";
import {
  REPLAY_FORMAT_VERSION,
  type MissionRecording,
  type SimulationCommand,
} from "../types/temporal";

const MAX_REPLAY_BYTES = 2 * 1024 * 1024; // 2 MB safety limit

export interface ReplayReconstructionResult {
  state: GameState;
  checksum: string;
  appliedCommandsCount: number;
}

/**
 * Deterministically reconstructs a recorded mission up to `targetTick`.
 * Uses the nearest prior checkpoint for fast seeking and replays commands in executionOrder.
 */
export function reconstructRecordingToTick(
  recording: MissionRecording,
  targetTick: number,
  stepDeltaSec = 0.25,
): ReplayReconstructionResult {
  const engine = new LocalSimulationEngine();
  const bundle = createMissionBundle(
    recording.missionId,
    recording.initialSnapshot.state.floodIntensity ?? 1.0,
  );
  engine.initializeFromBundle(bundle);

  // Pick nearest checkpoint <= targetTick
  let baseSnap = recording.initialSnapshot;
  for (const cp of recording.checkpoints) {
    if (cp.tick <= targetTick && cp.tick >= baseSnap.tick) {
      baseSnap = cp;
    }
  }

  engine.restoreCheckpoint(baseSnap, true);
  if (engine.getState().phase === "BRIEFING" && targetTick > 0) {
    engine.resume();
  }

  // Group commands by tick >= baseSnap.tick and <= targetTick
  const relevantCommands = recording.commands
    .filter((c) => c.valid && c.tick >= baseSnap.tick && c.tick <= targetTick)
    .sort((a, b) => a.executionOrder - b.executionOrder);

  const byTick = new Map<number, SimulationCommand[]>();
  for (const cmd of relevantCommands) {
    const list = byTick.get(cmd.tick) ?? [];
    list.push(cmd);
    byTick.set(cmd.tick, list);
  }

  let applied = 0;
  // Apply commands at baseSnap.tick
  for (const cmd of byTick.get(baseSnap.tick) ?? []) {
    engine.executeCommand(cmd.type, cmd.payload, cmd.actorId);
    applied++;
  }

  while (engine.getState().tickCount < targetTick) {
    const prevPhase = engine.getState().phase;
    if (prevPhase === "BRIEFING" || prevPhase === "PAUSED") {
      engine.resume();
    }
    if (prevPhase === "COMPLETED" || prevPhase === "FAILED") break;

    engine.step(stepDeltaSec);
    const currTick = engine.getState().tickCount;
    for (const cmd of byTick.get(currTick) ?? []) {
      engine.executeCommand(cmd.type, cmd.payload, cmd.actorId);
      applied++;
    }
  }

  return {
    state: engine.getState(),
    checksum: engine.getChecksum(),
    appliedCommandsCount: applied,
  };
}

export function exportRecordingJson(recording: MissionRecording): string {
  return JSON.stringify(recording, null, 2);
}

export function validateAndImportRecording(rawJson: string): {
  ok: boolean;
  recording?: MissionRecording;
  error?: string;
} {
  if (rawJson.length > MAX_REPLAY_BYTES) {
    return { ok: false, error: "Replay file exceeds 2 MB safety limit." };
  }
  try {
    const parsed = JSON.parse(rawJson) as Partial<MissionRecording>;
    if (!parsed || typeof parsed !== "object") {
      return { ok: false, error: "Invalid replay JSON structure." };
    }
    if (parsed.version !== REPLAY_FORMAT_VERSION) {
      return {
        ok: false,
        error: `Unsupported replay version (${String(parsed.version)}).`,
      };
    }
    if (
      typeof parsed.missionId !== "string" ||
      !parsed.initialSnapshot ||
      !Array.isArray(parsed.commands) ||
      !Array.isArray(parsed.checkpoints)
    ) {
      return { ok: false, error: "Missing required replay fields." };
    }
    return { ok: true, recording: parsed as MissionRecording };
  } catch {
    return { ok: false, error: "Malformed JSON in replay file." };
  }
}
