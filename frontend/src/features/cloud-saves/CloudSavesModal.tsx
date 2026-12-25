import { useCallback, useEffect, useState } from 'react';
import { Cloud, Download, HardDrive, History, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { ApiError } from '@/api/apiClient';
import {
  type SaveMetadataView,
  type SaveVersionMetadataView,
  type StorageUsageView,
  persistenceApi,
} from '@/api/persistenceApi';
import { ApiErrorAlert, EmptyState, LoadingSpinner } from '@/components/common/StatusStates';
import { SaveConflictDialog } from '@/features/cloud-saves/SaveConflictDialog';
import {
  type SaveConflictInfo,
  type SyncStatus,
  buildVersionedSaveJson,
  cloudSyncService,
} from '@/services/cloudSyncService';
import { isValidGameState, type VersionedSavePayload } from '@/services/saveManager';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useSimulationStore } from '@/store/useSimulationStore';

export function CloudSavesModal() {
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);
  const setScreen = useAppStore((s) => s.setScreen);
  const authMode = useAuthStore((s) => s.mode);
  const account = useAuthStore((s) => s.account);
  const gameState = useSimulationStore((s) => s.gameState);
  const activeServerSessionId = useSimulationStore((s) => s.activeServerSessionId);
  const startNewMission = useSimulationStore((s) => s.startNewMission);

  const [saves, setSaves] = useState<SaveMetadataView[]>([]);
  const [usage, setUsage] = useState<StorageUsageView | null>(null);
  const [versions, setVersions] = useState<SaveVersionMetadataView[]>([]);
  const [versionsForId, setVersionsForId] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('LOCAL_ONLY');
  const [conflict, setConflict] = useState<SaveConflictInfo | null>(null);
  const [saveName, setSaveName] = useState('Manual Cloud Save');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (authMode !== 'AUTHENTICATED') return;
    setLoading(true);
    setError(null);
    try {
      const [list, u] = await Promise.all([
        persistenceApi.listSaves(0, 20),
        persistenceApi.getStorageUsage(),
      ]);
      setSaves(list.content);
      setUsage(u);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to load cloud saves.');
    } finally {
      setLoading(false);
    }
  }, [authMode]);

  useEffect(() => {
    if (modal === 'CLOUD_SAVES' && authMode === 'AUTHENTICATED') {
      void Promise.resolve().then(() => refresh());
    }
  }, [modal, authMode, refresh]);

  if (modal !== 'CLOUD_SAVES') return null;

  const handleUploadNew = async () => {
    if (!account) return;
    setSyncStatus('SAVING');
    setError(null);
    const slotKey = `slot-${Date.now()}`;
    const res = await cloudSyncService.saveToServerWithConflictCheck({
      userId: account.id,
      saveName: saveName.trim() || 'Manual Save',
      slotKey,
      missionSessionId: activeServerSessionId,
      gameState,
    });
    if (res.ok) {
      setSyncStatus('SYNCED');
      await refresh();
    } else if (res.queued) {
      setSyncStatus('PENDING_SYNC');
      setError(res.error ?? 'Queued offline');
    } else {
      setSyncStatus('FAILED');
      setError(res.error ?? 'Upload failed');
    }
  };

  const handleUpdateExisting = async (save: SaveMetadataView) => {
    if (!account) return;
    setSyncStatus('SAVING');
    setError(null);
    const res = await cloudSyncService.saveToServerWithConflictCheck({
      userId: account.id,
      existingSaveId: save.id,
      expectedRevision: save.currentRevision,
      saveName: save.saveName,
      slotKey: save.slotKey,
      missionSessionId: activeServerSessionId,
      gameState,
    });
    if (res.ok) {
      setSyncStatus('SYNCED');
      await refresh();
    } else if (res.conflict) {
      setSyncStatus('CONFLICT');
      setConflict(res.conflict);
    } else {
      setSyncStatus('FAILED');
      setError(res.error ?? 'Update failed');
    }
  };

  const handleLoadSave = async (saveId: string) => {
    try {
      const detail = await persistenceApi.getSave(saveId);
      const parsed = JSON.parse(detail.payloadJson) as VersionedSavePayload;
      if (!parsed?.gameState || !isValidGameState(parsed.gameState)) {
        setError('Downloaded save failed schema compatibility validation.');
        return;
      }
      startNewMission({
        missionId: parsed.gameState.scenarioId,
        seed: parsed.gameState.seed,
      });
      setModal(null);
      setScreen('GAME');
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to load save.');
    }
  };

  const handleShowVersions = async (saveId: string) => {
    try {
      const list = await persistenceApi.listSaveVersions(saveId);
      setVersions(list);
      setVersionsForId(saveId);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to load save history.');
    }
  };

  const handleRestoreVersion = async (saveId: string, versionId: string) => {
    try {
      await persistenceApi.restoreSaveVersion(saveId, versionId);
      await handleShowVersions(saveId);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to restore revision.');
    }
  };

  const handleDelete = async (saveId: string) => {
    if (!window.confirm('Delete this cloud save and its revision history?')) return;
    try {
      await persistenceApi.deleteSave(saveId);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to delete save.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cloud Saves and Storage"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-cyan-500/30 bg-[#0b1220] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Cloud className="h-5 w-5 text-cyan-400" />
              <h2 className="text-base font-bold text-white">CLOUD SAVES & STORAGE QUOTA</h2>
              <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
                {syncStatus}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Local development backend storage (localhost:8080). Local browser saves remain
              untouched.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModal(null)}
            aria-label="Close cloud saves"
            className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs">
          {authMode !== 'AUTHENTICATED' ? (
            <EmptyState
              title="Sign In Required for Cloud Saves"
              description="Guest Mode uses local browser storage. Sign in to upload versioned saves to your local backend account."
            />
          ) : loading ? (
            <LoadingSpinner label="Loading cloud saves & storage usage..." />
          ) : (
            <>
              {error && <ApiErrorAlert message={error} onRetry={() => void refresh()} />}

              {usage && (
                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-semibold text-white">
                      <HardDrive className="h-4 w-4 text-cyan-400" />
                      Player Storage Usage
                    </span>
                    <span className="font-mono text-cyan-300">
                      {(usage.usedBytes / 1024).toFixed(1)} KB /{' '}
                      {(usage.limitBytes / (1024 * 1024)).toFixed(0)} MB
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-[11px] text-slate-400">
                    <div>
                      Manual Saves: {usage.manualSavesCount}/{usage.limits.maxManualSaves}
                    </div>
                    <div>
                      Replays: {usage.replaysCount}/{usage.limits.maxReplays}
                    </div>
                    <div>
                      Timelines: {usage.timelinesCount}/{usage.limits.maxTimelines}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                <input
                  type="text"
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
                  placeholder="Save name"
                />
                <button
                  type="button"
                  onClick={() => void handleUploadNew()}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-1.5 font-bold text-slate-950 hover:bg-cyan-400"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Save Current State to Cloud
                </button>
              </div>

              {saves.length === 0 ? (
                <EmptyState
                  title="No Cloud Saves Yet"
                  description="Upload your current simulation state above to create your first versioned cloud save."
                />
              ) : (
                <div className="space-y-2">
                  {saves.map((s) => (
                    <div
                      key={s.id}
                      className="flex flex-col justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex items-center gap-2 font-semibold text-white">
                          <span>{s.saveName}</span>
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-cyan-300">
                            rev-{s.currentRevision}
                          </span>
                          <span className="text-[10px] text-slate-400">{s.slotType}</span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {s.missionId} · Tick {s.simulationTick} ·{' '}
                          {(s.compressedSizeBytes / 1024).toFixed(1)} KB GZIP
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleUpdateExisting(s)}
                          className="cursor-pointer rounded border border-cyan-500/40 px-2.5 py-1 text-[11px] text-cyan-300 hover:bg-cyan-500/15"
                        >
                          Overwrite
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleLoadSave(s.id)}
                          className="flex cursor-pointer items-center gap-1 rounded border border-emerald-500/40 px-2.5 py-1 text-[11px] text-emerald-300 hover:bg-emerald-500/15"
                        >
                          <Download className="h-3 w-3" /> Load
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleShowVersions(s.id)}
                          className="flex cursor-pointer items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
                        >
                          <History className="h-3 w-3" /> History
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(s.id)}
                          className="cursor-pointer rounded border border-rose-500/40 p-1 text-rose-400 hover:bg-rose-500/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {versionsForId && (
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                  <div className="mb-2 font-semibold text-white">Archived Revisions</div>
                  {versions.length === 0 ? (
                    <p className="text-slate-400">No archived revisions for this slot yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {versions.map((v) => (
                        <div
                          key={v.id}
                          className="flex items-center justify-between rounded border border-slate-800 px-2.5 py-1.5"
                        >
                          <span>
                            Rev {v.revisionNumber} · {v.saveName} · Tick {v.simulationTick}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleRestoreVersion(versionsForId, v.id)}
                            className="flex cursor-pointer items-center gap-1 rounded bg-cyan-500/20 px-2 py-0.5 text-cyan-300 hover:bg-cyan-500/30"
                          >
                            <RotateCcw className="h-3 w-3" /> Restore as New Rev
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <SaveConflictDialog
        conflict={conflict}
        onKeepBothAsNewSlot={() => {
          setConflict(null);
          setSaveName(`${conflict?.localSaveName ?? 'Save'} (Copy)`);
          void handleUploadNew();
        }}
        onLoadServerVersion={() => {
          const id = conflict?.saveId;
          setConflict(null);
          if (id) void handleLoadSave(id);
        }}
        onOverwriteServerVersion={() => {
          if (!conflict || !account) return;
          const c = conflict;
          setConflict(null);
          void persistenceApi
            .updateSave(c.saveId, c.serverRevision, {
              saveName: c.localSaveName,
              engineVersion: gameState.tickCount >= 0 ? '4.0.0' : '4.0.0',
              schemaVersion: 3,
              payloadJson: buildVersionedSaveJson(gameState),
            })
            .then(() => {
              setSyncStatus('SYNCED');
              return refresh();
            });
        }}
        onCancel={() => setConflict(null)}
      />
    </div>
  );
}
