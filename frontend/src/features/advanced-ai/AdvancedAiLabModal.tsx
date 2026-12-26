import { useState } from 'react';
import { Activity, Cpu, Network, ShieldAlert, Users, X } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';

type Tab = 'GNN' | 'MARL' | 'FORECAST' | 'COMMAND';

export function AdvancedAiLabModal() {
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);
  const [tab, setTab] = useState<Tab>('GNN');
  const [graphSize, setGraphSize] = useState<12 | 36 | 42>(42);
  const [commandMode, setCommandMode] = useState<'MANUAL' | 'AI_ASSISTED' | 'AUTONOMOUS_SPECTATOR'>(
    'AI_ASSISTED',
  );

  if (modal !== 'ADVANCED_AI_LAB') return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col gap-4 overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-bold text-cyan-300">
              Advanced AI Intelligence Lab (Phase 9A–9E)
            </h2>
            <p className="text-xs text-slate-400">
              Variable-Graph GNN · Cooperative MARL · Simulated Disaster Forecasting · Autonomous
              Command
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

        <div className="flex flex-wrap gap-2 text-xs">
          {(
            [
              ['GNN', 'Graph Neural Network (9A)', Network],
              ['MARL', 'Multi-Agent RL (9B)', Users],
              ['FORECAST', 'Predictive Intel (9C)', Activity],
              ['COMMAND', 'Autonomous Command (9D)', Cpu],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold ${
                tab === id
                  ? 'bg-cyan-500 text-slate-950'
                  : 'border border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>

        {tab === 'GNN' && (
          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs">
            <div className="flex items-center justify-between">
              <div className="font-semibold text-cyan-300">
                Edge-Aware GraphSAGE (`gnn-edge-sage-v1` · Experimental)
              </div>
              <div className="flex gap-1.5">
                {([12, 36, 42] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setGraphSize(sz)}
                    className={`cursor-pointer rounded px-2.5 py-1 ${
                      graphSize === sz
                        ? 'bg-emerald-500 font-bold text-slate-950'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {sz}-Node Graph
                  </button>
                ))}
              </div>
            </div>
            <p className="text-slate-300">
              Schema: <code>GraphObservationV2</code> (order-invariant node embeddings + directed
              edge weights + pointer action scoring). Active graph:{' '}
              <strong>
                {graphSize === 42
                  ? 'Bengaluru Indiranagar–Ulsoor (42 nodes, 71 edges)'
                  : graphSize === 36
                    ? 'Fictional Digital Twin (36 nodes)'
                    : 'RL Training Arena (12 nodes)'}
              </strong>
              .
            </p>
            <div className="text-[11px] text-amber-300">
              Production policy remains <code>heuristic-urgency-dispatch-v1</code>; GNN is scoped to
              experimental evaluation.
            </div>
          </div>
        )}

        {tab === 'MARL' && (
          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs">
            <div className="font-semibold text-emerald-300">
              Cooperative 5-Role Multi-Agent Environment (`MultiAgentCrisisEnv`)
            </div>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {[
                'AMBULANCE_AGENT (Medical)',
                'FIRE_RESPONSE_AGENT (Suppression)',
                'POLICE_AGENT (Traffic & Perimeter)',
                'SAR_AGENT (Water/Debris Rescue)',
                'COMMAND_COORDINATOR (Conflict Resolution)',
              ].map((role) => (
                <li key={role} className="rounded-lg border border-slate-800 bg-slate-900 p-2">
                  {role}
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-slate-400">
              Simultaneous actions resolve deterministically with zero duplicate rescue or double
              resource spend.
            </p>
          </div>
        )}

        {tab === 'FORECAST' && (
          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs">
            <div className="font-semibold text-purple-300">
              Predictive Disaster Intelligence (`temporal-gru-v1` vs Baselines)
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-slate-800 bg-slate-900 p-2.5">
                <div className="text-[10px] text-slate-400">Persistence Baseline</div>
                <div className="font-mono font-bold text-slate-200">persistence-v1</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900 p-2.5">
                <div className="text-[10px] text-slate-400">Statistical Baseline</div>
                <div className="font-mono font-bold text-slate-200">moving-average-v1</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900 p-2.5">
                <div className="text-[10px] text-slate-400">Experimental Neural</div>
                <div className="font-mono font-bold text-cyan-300">temporal-gru-v1 (q10–q90)</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-amber-300">
              <ShieldAlert className="h-3.5 w-3.5" /> Simulated disaster trajectory forecast for
              educational planning only; not a real-world emergency warning.
            </div>
          </div>
        )}

        {tab === 'COMMAND' && (
          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs">
            <div className="flex items-center justify-between">
              <div className="font-semibold text-cyan-300">
                Hierarchical Autonomous Emergency Command (Strategic → Tactical → Execution)
              </div>
              <select
                value={commandMode}
                onChange={(e) =>
                  setCommandMode(
                    e.target.value as 'MANUAL' | 'AI_ASSISTED' | 'AUTONOMOUS_SPECTATOR',
                  )
                }
                className="rounded border border-slate-700 bg-slate-900 px-2 py-1"
              >
                <option value="MANUAL">Manual Mode</option>
                <option value="AI_ASSISTED">AI-Assisted Mode</option>
                <option value="AUTONOMOUS_SPECTATOR">Autonomous Spectator</option>
              </select>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900 p-3 text-[11px] text-slate-300">
              Active Policy: <code>HEURISTIC_STRATEGIC_PLANNER_V1</code> · Replan triggers:{' '}
              <code>ROAD_CLOSED</code>, <code>NEW_HIGH_URGENCY_TASK</code>,{' '}
              <code>FACILITY_CAPACITY_FULL</code> · Mode: <strong>{commandMode}</strong>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
