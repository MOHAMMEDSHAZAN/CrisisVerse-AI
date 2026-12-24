import { useCallback, useEffect, useState } from 'react';
import { History, Play, Trash2, Upload, X } from 'lucide-react';
import { ApiError } from '@/api/apiClient';
import {
  type CheckpointMetadataView,
  type ReplayMetadataView,
  persistenceApi,
} from '@/api/persistenceApi';
import { ApiErrorAlert, EmptyState, LoadingSpinner } from '@/components/common/StatusStates';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useSimulationStore } from '@/store/useSimulationStore';
import { validateAndImportRecording } from '@sim/index';

export function CloudReplayLibraryModal() {
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);
  const authMode = useAuthStore((s) => s.mode);
  const lastRecording = useSimulationStore((s) => s.lastRecording);
  const activeServerSessionId = useSimulationStore((s) => s.activeServerSessionId);

  const [replays, setReplays] = useState<ReplayMetadataView[]>([]);
  const [checkpoints, setCheckpoints] = useState<CheckpointMetadataView[]>([]);
  const [selectedReplayId, setSelectedReplayId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (authMode !== 'AUTHENTICATED') return;
    setLoading(true);
    setError(null);
    try {
      const res = await persistenceApi.listReplays(0, 20);
      setReplays(res.content);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to load replay library.');
    } finally {
      setLoading(false);
    }
  }, [authMode]);

  useEffect(() => {
    if (modal === 'CLOUD_REPLAYS' && authMode === 'AUTHENTICATED') {
      void Promise.resolve().then(() => refresh());
    }
  }, [modal, authMode, refresh]);

  if (modal !== 'CLOUD_REPLAYS') return null;

  const handleUploadCurrent = async () => {
    if (!lastRecording) return;
    setError(null);
    setStatusMsg(null);
    try {
      await persistenceApi.uploadReplay({
        title: `${lastRecording.missionTitle} (${lastRecording.commands.length} cmds)`,
        missionSessionId: activeServerSessionId,
        payloadJson: JSON.stringify(lastRecording),
      });
      setStatusMsg('Replay uploaded (stored as UNVERIFIED).');
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to upload replay.');
    }
  };

  const handleInspectAndPlay = async (replayId: string) => {
    setError(null);
    try {
      const [detail, cps] = await Promise.all([
        persistenceApi.getReplay(replayId),
        persistenceApi.listCheckpoints(replayId),
      ]);
      const check = validateAndImportRecording(detail.payloadJson);
      if (!check.ok || !check.recording) {
        setError(check.error ?? 'Downloaded replay failed validation.');
        return;
      }
      setSelectedReplayId(replayId);
      setCheckpoints(cps);
      useSimulationStore.setState({ lastRecording: check.recording });
      setStatusMsg(`Loaded replay "${detail.metadata.title}" (${cps.length} checkpoints).`);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to download replay.');
    }
  };

  const handleDelete = async (replayId: string) => {
    if (!window.confirm('Delete this replay recording?')) return;
    setError(null);
    try {
      await persistenceApi.deleteReplay(replayId);
      if (selectedReplayId === replayId) {
        setSelectedReplayId(null);
        setCheckpoints([]);
      }
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to delete replay.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cloud Replay Library"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-cyan-500/30 bg-[#0b1220] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-cyan-400" />
            <h2 className="text-base font-bold text-white">SERVER REPLAY LIBRARY (UNVERIFIED)</h2>
          </div>
          <button
            type="button"
            onClick={() => setModal(null)}
            className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs">
          {authMode !== 'AUTHENTICATED' ? (
            <EmptyState
              title="Sign In Required"
              description="Sign in to upload and browse server-persisted mission replays and checkpoints."
            />
          ) : loading ? (
            <LoadingSpinner label="Loading server replay library..." />
          ) : (
            <>
              {error && <ApiErrorAlert message={error} onRetry={() => void refresh()} />}
              {statusMsg && (
                <div className="rounded-lg border border-cyan-500/40 bg-cyan-950/40 px-3 py-2 text-cyan-200">
                  {statusMsg}
                </div>
              )}

              {lastRecording && (
                <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                  <span>
                    Latest Local Recording: <strong>{lastRecording.missionTitle}</strong> (
                    {lastRecording.checkpoints.length} checkpoints)
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleUploadCurrent()}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 font-bold text-slate-950 hover:bg-cyan-400"
                  >
                    <Upload className="h-3.5 w-3.5" /> Upload Recording
                  </button>
                </div>
              )}

              {replays.length === 0 ? (
                <EmptyState
                  title="No Server Replays Yet"
                  description="Complete or record a mission and upload it to inspect checkpoints and branch alternate timelines."
                />
              ) : (
                <div className="space-y-2">
                  {replays.map((r) => (
                    <div
                      key={r.id}
                      className="flex flex-col justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex items-center gap-2 font-semibold text-white">
                          <span>{r.title}</span>
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                            {r.verificationStatus}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {r.missionId} · {r.totalTicks} ticks · {r.checkpointCount} checkpoints ·{' '}
                          {(r.compressedSizeBytes / 1024).toFixed(1)} KB
                        </div>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleInspectAndPlay(r.id)}
                          className="flex cursor-pointer items-center gap-1 rounded border border-emerald-500/40 px-2.5 py-1 text-[11px] text-emerald-300 hover:bg-emerald-500/15"
                        >
                          <Play className="h-3 w-3" /> Load & Inspect
                        </button>
                        <button
                          type="button"
                          onClick={() => setModal('REPLAY')}
                          className="cursor-pointer rounded border border-cyan-500/40 px-2.5 py-1 text-[11px] text-cyan-300 hover:bg-cyan-500/15"
                        >
                          Open Player
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(r.id)}
                          className="cursor-pointer rounded border border-rose-500/40 p-1 text-rose-400 hover:bg-rose-500/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {checkpoints.length > 0 && (
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                  <div className="mb-2 font-semibold text-white">
                    Persisted Checkpoints ({checkpoints.length})
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {checkpoints.map((c) => (
                      <div
                        key={c.id}
                        className="rounded border border-slate-800 px-2.5 py-1.5 text-[11px]"
                      >
                        <span className="font-semibold text-cyan-300">{c.label}</span> · Tick{' '}
                        {c.simulationTick} ({c.checkpointType})
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
