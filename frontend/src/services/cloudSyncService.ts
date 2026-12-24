import { ApiError } from '@/api/apiClient';
import { type SaveMetadataView, persistenceApi } from '@/api/persistenceApi';
import { CURRENT_SAVE_VERSION, type VersionedSavePayload } from '@/services/saveManager';
import { SIMULATION_ENGINE_VERSION, computeSimulationChecksum, type GameState } from '@sim/index';

export type SyncStatus =
  'LOCAL_ONLY' | 'SAVING' | 'SYNCED' | 'PENDING_SYNC' | 'CONFLICT' | 'FAILED';

export interface SaveConflictInfo {
  saveId: string;
  localSaveName: string;
  serverSaveName: string;
  localRevision: number;
  serverRevision: number;
  localUpdatedIso: string;
  serverUpdatedIso: string;
  missionTitle: string;
  localTick: number;
  payloadJson: string;
}

export interface PendingSaveOp {
  userId: string;
  opId: string;
  saveName: string;
  slotKey: string;
  payloadJson: string;
  queuedAtIso: string;
}

function queueKey(userId: string): string {
  return `crisisverse_sync_queue_${userId}`;
}

export function buildVersionedSaveJson(gameState: GameState): string {
  const payload: VersionedSavePayload = {
    version: CURRENT_SAVE_VERSION,
    savedAtIso: new Date().toISOString(),
    gameState,
  };
  return JSON.stringify(payload);
}

export const cloudSyncService = {
  async saveToServerWithConflictCheck(opts: {
    userId: string;
    existingSaveId?: string;
    expectedRevision?: number;
    saveName: string;
    slotKey: string;
    missionSessionId?: string | null;
    gameState: GameState;
  }): Promise<
    | { ok: true; save: SaveMetadataView }
    | { ok: false; conflict?: SaveConflictInfo; error?: string; queued?: boolean }
  > {
    const payloadJson = buildVersionedSaveJson(opts.gameState);
    const checksum = computeSimulationChecksum(opts.gameState);

    try {
      if (opts.existingSaveId && opts.expectedRevision !== undefined) {
        const updated = await persistenceApi.updateSave(
          opts.existingSaveId,
          opts.expectedRevision,
          {
            saveName: opts.saveName,
            missionSessionId: opts.missionSessionId ?? null,
            engineVersion: SIMULATION_ENGINE_VERSION,
            schemaVersion: CURRENT_SAVE_VERSION,
            simulationChecksum: checksum,
            payloadJson,
          },
        );
        return { ok: true, save: updated };
      }

      const created = await persistenceApi.createSave({
        saveName: opts.saveName,
        slotType: 'MANUAL',
        slotKey: opts.slotKey,
        missionSessionId: opts.missionSessionId ?? null,
        engineVersion: SIMULATION_ENGINE_VERSION,
        schemaVersion: CURRENT_SAVE_VERSION,
        simulationChecksum: checksum,
        payloadJson,
      });
      return { ok: true, save: created };
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && opts.existingSaveId) {
        try {
          const latest = await persistenceApi.getSave(opts.existingSaveId);
          return {
            ok: false,
            conflict: {
              saveId: opts.existingSaveId,
              localSaveName: opts.saveName,
              serverSaveName: latest.metadata.saveName,
              localRevision: opts.expectedRevision ?? 1,
              serverRevision: latest.metadata.currentRevision,
              localUpdatedIso: new Date().toISOString(),
              serverUpdatedIso: latest.metadata.updatedAt,
              missionTitle: opts.gameState.scenarioTitle,
              localTick: opts.gameState.tickCount,
              payloadJson,
            },
          };
        } catch {
          return { ok: false, error: err.detail };
        }
      }

      if (err instanceof ApiError && err.isNetworkError) {
        this.queuePendingSave(opts.userId, {
          userId: opts.userId,
          opId: `save-${Date.now()}`,
          saveName: opts.saveName,
          slotKey: opts.slotKey,
          payloadJson,
          queuedAtIso: new Date().toISOString(),
        });
        return { ok: false, queued: true, error: 'Backend offline; save queued locally.' };
      }

      return { ok: false, error: err instanceof ApiError ? err.detail : 'Failed to sync save.' };
    }
  },

  queuePendingSave(userId: string, op: PendingSaveOp): void {
    try {
      const existing = this.loadPendingSaves(userId).filter((i) => i.slotKey !== op.slotKey);
      existing.push(op);
      window.localStorage.setItem(queueKey(userId), JSON.stringify(existing.slice(-5)));
    } catch {
      // Ignore
    }
  },

  loadPendingSaves(userId: string): PendingSaveOp[] {
    try {
      const raw = window.localStorage.getItem(queueKey(userId));
      if (!raw) return [];
      const parsed = JSON.parse(raw) as PendingSaveOp[];
      return Array.isArray(parsed) ? parsed.filter((p) => p.userId === userId) : [];
    } catch {
      return [];
    }
  },
};
