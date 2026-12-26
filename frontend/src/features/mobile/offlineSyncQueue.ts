export interface OfflineSaveManifest {
  saveId: string;
  schemaVersion: string;
  simulationVersion: string;
  datasetId: string;
  graphVersion: string;
  scenarioId: string;
  seed: number;
  stateChecksum: string;
  revision: number;
  updatedAtIso: string;
  syncStatus: 'SYNCED' | 'PENDING_UPLOAD' | 'CONFLICT';
  verifiedForRanked: false;
}

export interface PendingSyncOperation {
  operationId: string;
  saveId: string;
  expectedEtag: string | null;
  retryCount: number;
  enqueuedAtIso: string;
}

export interface SyncConflict {
  saveId: string;
  localRevision: number;
  serverRevision: number;
  resolution: 'KEEP_LOCAL' | 'USE_SERVER' | 'KEEP_BOTH';
}

const QUEUE_KEY = 'crisisverse_offline_sync_queue_v1';

export function loadPendingSyncQueue(): PendingSyncOperation[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PendingSyncOperation[]) : [];
  } catch {
    return [];
  }
}

export function enqueueSyncOperation(op: PendingSyncOperation): PendingSyncOperation[] {
  const existing = loadPendingSyncQueue();
  if (existing.some((item) => item.operationId === op.operationId)) {
    return existing;
  }
  const next = [...existing.slice(-29), op];
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
  return next;
}

export function resolveSaveConflict(
  local: OfflineSaveManifest,
  serverRevision: number,
  choice: SyncConflict['resolution'],
): OfflineSaveManifest {
  if (choice === 'USE_SERVER') {
    return { ...local, revision: serverRevision, syncStatus: 'SYNCED' };
  }
  if (choice === 'KEEP_BOTH') {
    return {
      ...local,
      saveId: `${local.saveId}-local-${Date.now()}`,
      syncStatus: 'PENDING_UPLOAD',
    };
  }
  return {
    ...local,
    revision: Math.max(local.revision, serverRevision) + 1,
    syncStatus: 'PENDING_UPLOAD',
  };
}
