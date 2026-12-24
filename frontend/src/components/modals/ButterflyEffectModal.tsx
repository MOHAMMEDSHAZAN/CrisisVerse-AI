import { useMemo, useState } from 'react';
import { ButterflyEffectGraph } from '@sim/index';
import { GitBranch, X } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useSimulationStore } from '@/store/useSimulationStore';

export function ButterflyEffectModal() {
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);
  const causalEvents = useSimulationStore((s) => s.gameState.causalEvents ?? []);
  const awardAchievement = useSimulationStore((s) => s.awardAchievement);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const graph = useMemo(() => new ButterflyEffectGraph(causalEvents), [causalEvents]);
  const summary = graph.getSummary();

  if (modal !== 'BUTTERFLY') return null;

  const activeEvent =
    causalEvents.find((e) => e.id === selectedId) ?? causalEvents[causalEvents.length - 1];
  const causes = activeEvent ? graph.getCauses(activeEvent.id) : [];
  const consequences = activeEvent ? graph.getConsequences(activeEvent.id) : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col gap-4 overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <GitBranch className="h-5 w-5 text-cyan-400" />
              <h2 className="text-base font-bold text-white">
                Butterfly Effect Engine — Causal Event Graph
              </h2>
            </div>
            <p className="text-xs text-slate-400">
              Deterministic DAG recording simulated rule dependencies and player decisions (not
              proven real-world causality).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModal(null)}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Summary Pills */}
        <div className="grid grid-cols-4 gap-2 text-xs">
          <SummaryBox label="Total Events" value={summary.totalEvents} />
          <SummaryBox
            label="Player Decisions"
            value={summary.playerDecisions}
            accent="text-cyan-300"
          />
          <SummaryBox label="Simulation Rules" value={summary.simulationEvents} />
          <SummaryBox
            label="Critical Events"
            value={summary.criticalEvents}
            accent="text-rose-400"
          />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {/* Event Timeline */}
          <div className="flex max-h-80 flex-col gap-1.5 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/80 p-3">
            <div className="mb-1 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              Causal Timeline ({causalEvents.length})
            </div>
            {causalEvents.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => {
                  setSelectedId(ev.id);
                  awardAchievement('butterfly-analyst');
                }}
                className={`flex cursor-pointer flex-col gap-0.5 rounded-lg border p-2 text-left text-xs transition ${
                  activeEvent?.id === ev.id
                    ? 'border-cyan-400 bg-cyan-500/15'
                    : 'border-slate-800 bg-slate-900/80 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-200">{ev.category}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      ev.origin === 'PLAYER'
                        ? 'bg-cyan-500/20 text-cyan-300'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {ev.origin} · {ev.timestampSec.toFixed(1)}s
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">{ev.description}</p>
              </button>
            ))}
          </div>

          {/* Selected Event Causes & Consequences */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 text-xs">
            {activeEvent ? (
              <>
                <div>
                  <div className="text-[11px] font-bold text-cyan-300 uppercase">
                    Selected Event ({activeEvent.id})
                  </div>
                  <div className="mt-1 font-semibold text-white">{activeEvent.description}</div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    State changes: {activeEvent.stateChanges.join(', ') || 'None'}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-amber-300 uppercase">
                    Upstream Causes ({causes.length})
                  </div>
                  {causes.length === 0 ? (
                    <div className="text-[11px] text-slate-500">Root event (no parent causes).</div>
                  ) : (
                    <ul className="mt-1 space-y-1 text-[11px] text-slate-300">
                      {causes.map((c) => (
                        <li key={c.id} className="rounded bg-slate-900 px-2 py-1">
                          [{c.timestampSec.toFixed(0)}s] {c.description}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-emerald-300 uppercase">
                    Downstream Consequences ({consequences.length})
                  </div>
                  {consequences.length === 0 ? (
                    <div className="text-[11px] text-slate-500">
                      No downstream events linked yet.
                    </div>
                  ) : (
                    <ul className="mt-1 space-y-1 text-[11px] text-slate-300">
                      {consequences.slice(0, 6).map((c) => (
                        <li key={c.id} className="rounded bg-slate-900 px-2 py-1">
                          [{c.timestampSec.toFixed(0)}s] {c.description}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            ) : (
              <div className="text-slate-500">No causal events recorded yet.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SummaryBox({
  label,
  value,
  accent = 'text-white',
}: {
  label: string;
  value: number;
  accent?: string;
}) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
      <div className="text-[10px] text-slate-400 uppercase">{label}</div>
      <div className={`font-mono-telemetry text-base font-bold ${accent}`}>{value}</div>
    </div>
  );
}
