import { describe, expect, it } from 'vitest';
import { getClientPlatformManifest } from '@/features/mobile/mobilePlatform';
import {
  type OfflineSaveManifest,
  enqueueSyncOperation,
  loadPendingSyncQueue,
  resolveSaveConflict,
} from '@/features/mobile/offlineSyncQueue';

describe('Phase 11 Android & Offline Sync Contracts', () => {
  it('returns valid ClientPlatformManifest in web fallback', () => {
    const manifest = getClientPlatformManifest();
    expect(manifest.platform).toBe('WEB');
    expect(manifest.versionName).toBe('0.11.0');
  });

  it('enqueues idempotent offline sync operations and resolves save conflicts', () => {
    localStorage.clear();
    const op = {
      operationId: 'op-1',
      saveId: 'save-blr-1',
      expectedEtag: '"etag-1"',
      retryCount: 0,
      enqueuedAtIso: '2026-12-26T00:00:00Z',
    };
    enqueueSyncOperation(op);
    enqueueSyncOperation(op);
    expect(loadPendingSyncQueue().length).toBe(1);

    const local: OfflineSaveManifest = {
      saveId: 'save-blr-1',
      schemaVersion: '3.0',
      simulationVersion: '8.0.0',
      datasetId: 'bengaluru-indiranagar-v1',
      graphVersion: 'blr-graph-v1',
      scenarioId: 'bengaluru-ulsoor-monsoon',
      seed: 8080,
      stateChecksum: 'abc123',
      revision: 2,
      updatedAtIso: '2026-12-26T00:00:00Z',
      syncStatus: 'CONFLICT',
      verifiedForRanked: false,
    };
    const kept = resolveSaveConflict(local, 4, 'KEEP_LOCAL');
    expect(kept.revision).toBe(5);
    expect(kept.verifiedForRanked).toBe(false);
  });
});
