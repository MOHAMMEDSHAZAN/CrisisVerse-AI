import type { GameState } from "../types/domain";
import type { SimulationSnapshot } from "../types/temporal";
import { computeSimulationChecksum } from "./checksum";

function deepClone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export class CheckpointManager {
  private snapshots: SimulationSnapshot[] = [];
  private seq = 1;
  private maxSnapshots: number;

  constructor(maxSnapshots = 60) {
    this.maxSnapshots = maxSnapshots;
  }

  clear(): void {
    this.snapshots = [];
    this.seq = 1;
  }

  createSnapshot(
    state: GameState,
    prngState: number,
    commandLogLength: number,
    label?: string,
    isManual = false,
  ): SimulationSnapshot {
    const clonedState = deepClone(state);
    const snapshot: SimulationSnapshot = {
      id: `snap-${this.seq++}`,
      label:
        label ??
        `T+${state.metrics.elapsedSeconds.toFixed(1)}s (Tick ${state.tickCount})`,
      tick: state.tickCount,
      timestampSec: state.metrics.elapsedSeconds,
      prngState,
      checksum: computeSimulationChecksum(clonedState),
      commandLogLength,
      isManual,
      state: clonedState,
    };

    this.snapshots.push(snapshot);
    // Evict oldest automatic snapshot if over capacity, keeping initial snapshot (index 0) and manual snapshots
    if (this.snapshots.length > this.maxSnapshots) {
      const evictIdx = this.snapshots.findIndex(
        (s, idx) => idx > 0 && !s.isManual,
      );
      if (evictIdx !== -1) {
        this.snapshots.splice(evictIdx, 1);
      } else {
        this.snapshots.splice(1, 1);
      }
    }

    return snapshot;
  }

  getSnapshots(): SimulationSnapshot[] {
    return this.snapshots;
  }

  getSnapshotById(id: string): SimulationSnapshot | undefined {
    return this.snapshots.find((s) => s.id === id);
  }

  getLatestBeforeOrAtTick(tick: number): SimulationSnapshot | undefined {
    let best: SimulationSnapshot | undefined;
    for (const s of this.snapshots) {
      if (s.tick <= tick) best = s;
      else break;
    }
    return best ?? this.snapshots[0];
  }

  setSnapshots(list: SimulationSnapshot[]): void {
    this.snapshots = deepClone(list);
    this.seq = this.snapshots.length + 1;
  }
}
