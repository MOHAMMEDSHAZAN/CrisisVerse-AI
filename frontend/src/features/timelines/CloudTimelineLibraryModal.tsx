import { useCallback, useEffect, useState } from 'react';
import { GitBranch, Trash2, X } from 'lucide-react';
import { ApiError } from '@/api/apiClient';
import { type TimelineMetadataView, persistenceApi } from '@/api/persistenceApi';
import { ApiErrorAlert, EmptyState, LoadingSpinner } from '@/components/common/StatusStates';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';

export function CloudTimelineLibraryModal() {
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);
  const authMode = useAuthStore((s) => s.mode);

  const [timelines, setTimelines] = useState<TimelineMetadataView[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (authMode !== 'AUTHENTICATED') return;
    setLoading(true);
    setError(null);
    try {
      const res = await persistenceApi.listTimelines(0, 20);
      setTimelines(res.content);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to load alternate timelines.');
    } finally {
      setLoading(false);
    }
  }, [authMode]);

  useEffect(() => {
    if (modal === 'CLOUD_TIMELINES' && authMode === 'AUTHENTICATED') {
      void Promise.resolve().then(() => refresh());
    }
  }, [modal, authMode, refresh]);

  if (modal !== 'CLOUD_TIMELINES') return null;

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this alternate timeline branch?')) return;
    setError(null);
    try {
      await persistenceApi.deleteTimeline(id);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to delete timeline.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Alternate Timeline Library"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-cyan-500/30 bg-[#0b1220] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2">
            <GitBranch className="h-5 w-5 text-cyan-400" />
            <h2 className="text-base font-bold text-white">
              ALTERNATE TIMELINE LIBRARY (UNVERIFIED EDUCATIONAL COMPARISONS)
            </h2>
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
              description="Sign in to view server-persisted Alternate Reality branches and counterfactual comparisons."
            />
          ) : loading ? (
            <LoadingSpinner label="Loading alternate timelines..." />
          ) : (
            <>
              {error && <ApiErrorAlert message={error} onRetry={() => void refresh()} />}

              {timelines.length === 0 ? (
                <EmptyState
                  title="No Server Alternate Timelines Yet"
                  description="Create counterfactual branches from a persisted replay checkpoint to compare outcomes."
                />
              ) : (
                <div className="space-y-2">
                  {timelines.map((t) => (
                    <div
                      key={t.id}
                      className="flex flex-col justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex items-center gap-2 font-semibold text-white">
                          <span>{t.timelineName}</span>
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                            {t.verificationStatus}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Branch Tick {t.branchTick} · Seed {t.scenarioSeed} · Metrics:{' '}
                          <span className="font-mono text-cyan-300">{t.comparisonMetricsJson}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDelete(t.id)}
                        className="cursor-pointer self-start rounded border border-rose-500/40 p-1 text-rose-400 hover:bg-rose-500/15 sm:self-center"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
