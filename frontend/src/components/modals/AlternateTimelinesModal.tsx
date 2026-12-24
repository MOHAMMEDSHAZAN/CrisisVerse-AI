import { useEffect, useState } from 'react';
import {
  type CounterfactualComparison,
  type TimelineBranch,
  createTimelineBranch,
  runCounterfactualComparison,
} from '@sim/index';
import { GitFork, Play, Trash2, X } from 'lucide-react';
import {
  deleteTimelineBranch,
  listTimelineBranches,
  saveTimelineBranch,
} from '@/services/temporalStorage';
import { useAppStore } from '@/store/useAppStore';
import { useSimulationStore } from '@/store/useSimulationStore';

export function AlternateTimelinesModal() {
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);

  const gameState = useSimulationStore((s) => s.gameState);
  const checkpoints = useSimulationStore((s) => s.checkpoints);
  const awardAchievement = useSimulationStore((s) => s.awardAchievement);

  const [branches, setBranches] = useState<TimelineBranch[]>([]);
  const [selectedCheckpointId, setSelectedCheckpointId] = useState<string>('');
  const [branchLabel, setBranchLabel] = useState('Alternate Dispatch Branch');
  const [selectedUnitId, setSelectedUnitId] = useState<string>('');
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [comparison, setComparison] = useState<CounterfactualComparison | null>(null);

  useEffect(() => {
    if (modal !== 'TIMELINES') return;
    void listTimelineBranches().then(setBranches);
  }, [modal]);

  if (modal !== 'TIMELINES') return null;

  const effectiveCheckpointId = selectedCheckpointId || checkpoints[0]?.id || '';
  const effectiveUnitId = selectedUnitId || gameState.units[0]?.id || '';
  const effectiveTaskId = selectedTaskId || gameState.tasks?.find((t) => !t.completed)?.id || '';

  const checkpoint =
    checkpoints.find((c) => c.id === effectiveCheckpointId) ?? checkpoints[0] ?? null;

  const handleRunBranch = async () => {
    if (!checkpoint) return;
    const unit =
      checkpoint.state.units.find((u) => u.id === effectiveUnitId) ?? checkpoint.state.units[0];
    const task =
      checkpoint.state.tasks?.find((t) => t.id === effectiveTaskId) ??
      checkpoint.state.tasks?.find((t) => !t.completed);
    if (!unit || !task) return;

    const cmp = runCounterfactualComparison(
      checkpoint,
      gameState.metrics,
      gameState.scoreBreakdown?.totalScore ?? 0,
      {
        type: 'DISPATCH_UNIT',
        payload: { unitId: unit.id, target: task.targetPosition, targetEntityId: task.id },
      },
      `Dispatch ${unit.callsign} → ${task.title} at ${checkpoint.label}`,
      branchLabel,
    );

    const branch = createTimelineBranch(null, checkpoint, branchLabel);
    branch.outcomeMetrics = cmp.alternateMetrics;
    branch.completed = true;
    await saveTimelineBranch(branch);
    setBranches(await listTimelineBranches());
    setComparison(cmp);
    awardAchievement('timeline-explorer');
  };

  const handleDeleteBranch = async (id: string) => {
    await deleteTimelineBranch(id);
    setBranches(await listTimelineBranches());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col gap-4 overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GitFork className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-base font-bold text-white">
                Alternate Reality Engine — Counterfactual Timelines
              </h2>
              <p className="text-xs text-slate-400">
                Branch from an earlier checkpoint to test alternative decisions in isolation.
                Outcomes use simplified simulation rules.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setModal(null)}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Branch Creator */}
        <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 text-xs md:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-slate-300">Branch Checkpoint</span>
            <select
              value={selectedCheckpointId}
              onChange={(e) => setSelectedCheckpointId(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
            >
              {checkpoints.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-slate-300">Timeline Label</span>
            <input
              type="text"
              value={branchLabel}
              onChange={(e) => setBranchLabel(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-slate-300">Alternative Unit</span>
            <select
              value={selectedUnitId}
              onChange={(e) => setSelectedUnitId(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
            >
              {(checkpoint?.state.units ?? gameState.units).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.callsign} ({u.type})
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-slate-300">Alternative Task</span>
            <select
              value={selectedTaskId}
              onChange={(e) => setSelectedTaskId(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
            >
              {(checkpoint?.state.tasks ?? gameState.tasks ?? []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>
          <div className="md:col-span-2 flex justify-end">
            <button
              type="button"
              onClick={handleRunBranch}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 font-bold text-slate-950 hover:bg-amber-400"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Simulate Alternate Timeline
            </button>
          </div>
        </div>

        {/* Side-by-side Counterfactual Comparison */}
        {comparison && (
          <div className="rounded-xl border border-cyan-500/35 bg-slate-950/90 p-4 text-xs">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-bold text-cyan-300">Counterfactual Outcome Comparison</span>
              <span
                className={`font-mono-telemetry font-bold ${
                  comparison.scoreDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                Delta: {comparison.scoreDelta >= 0 ? '+' : ''}
                {comparison.scoreDelta} pts
              </span>
            </div>
            <p className="mb-3 text-slate-300">{comparison.explanation}</p>
            <div className="grid grid-cols-3 gap-2 border-t border-slate-800 pt-2 text-[11px]">
              <div className="font-semibold text-slate-400">Metric</div>
              <div className="font-semibold text-slate-200">{comparison.originalLabel}</div>
              <div className="font-semibold text-amber-300">{comparison.alternateLabel}</div>

              <div className="text-slate-400">Civilians Evacuated</div>
              <div>{comparison.originalMetrics.populationEvacuated}</div>
              <div>{comparison.alternateMetrics.populationEvacuated}</div>

              <div className="text-slate-400">Simulated Casualties</div>
              <div>{comparison.originalMetrics.casualties}</div>
              <div>{comparison.alternateMetrics.casualties}</div>

              <div className="text-slate-400">Completion / Elapsed</div>
              <div>{comparison.originalMetrics.elapsedSeconds.toFixed(1)}s</div>
              <div>{comparison.alternateMetrics.elapsedSeconds.toFixed(1)}s</div>

              <div className="text-slate-400">Total Score</div>
              <div>{comparison.originalScore}</div>
              <div>{comparison.alternateScore}</div>
            </div>
          </div>
        )}

        {/* Saved Timeline Branches */}
        <div className="space-y-1.5 text-xs">
          <div className="font-bold tracking-wider text-slate-400 uppercase">
            Timeline Library ({branches.length})
          </div>
          {branches.map((b) => (
            <div
              key={b.id}
              className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2"
            >
              <div>
                <span className="font-semibold text-white">{b.label}</span>
                <span className="ml-2 text-[11px] text-slate-400">
                  Branched at Tick {b.branchTick} · Evacuated:{' '}
                  {b.outcomeMetrics?.populationEvacuated ?? 0}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteBranch(b.id)}
                className="cursor-pointer text-rose-400 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
