import { useState } from 'react';
import { type AgentStrategy, CAMPAIGN_MISSIONS } from '@sim/index';
import { Bot, Play, ShieldAlert, Swords, X } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useSimulationStore } from '@/store/useSimulationStore';

const OPPONENTS: Array<{ strategy: AgentStrategy; name: string; desc: string }> = [
  { strategy: 'RANDOM', name: 'Random Baseline Agent', desc: 'Seeded random valid dispatches.' },
  {
    strategy: 'GREEDY',
    name: 'Greedy Rescue Agent',
    desc: 'Lowest immediate travel-cost pairing.',
  },
  {
    strategy: 'HUNGARIAN',
    name: 'Hungarian Optimization Agent',
    desc: 'Exact O(n³) 1-to-1 cost minimization.',
  },
  {
    strategy: 'STRATEGIC',
    name: 'Strategic Heuristic Agent',
    desc: 'Priority-queue + infrastructure + fire + capacity matching.',
  },
];

export function ChampionshipModal() {
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);
  const setScreen = useAppStore((s) => s.setScreen);
  const startChampionshipMatch = useSimulationStore((s) => s.startChampionshipMatch);

  const [missionId, setMissionId] = useState('operation-rising-waters');
  const [strategy, setStrategy] = useState<AgentStrategy>('HUNGARIAN');
  const [intensity, setIntensity] = useState(1.0);

  if (modal !== 'CHAMPIONSHIP') return null;

  const handleLaunch = () => {
    startChampionshipMatch(missionId, strategy, intensity);
    setModal(null);
    setScreen('GAME');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col gap-4 overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Swords className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="text-base font-bold text-white">Human vs AI Championship</h2>
              <p className="text-xs text-slate-400">
                Compete against an isolated autonomous algorithmic agent under identical seed and
                conditions.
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

        <div className="space-y-3 text-xs">
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-slate-300">Select Mission</span>
            <select
              value={missionId}
              onChange={(e) => setMissionId(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
            >
              {CAMPAIGN_MISSIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.missionCode}: {m.title} ({m.difficulty})
                </option>
              ))}
            </select>
          </label>

          <div>
            <div className="mb-1.5 font-semibold text-slate-300">Select AI Opponent</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {OPPONENTS.map((op) => (
                <button
                  key={op.strategy}
                  type="button"
                  onClick={() => setStrategy(op.strategy)}
                  className={`flex cursor-pointer flex-col gap-1 rounded-xl border p-3 text-left transition ${
                    strategy === op.strategy
                      ? 'border-cyan-400 bg-cyan-500/15'
                      : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold text-white">
                    <Bot className="h-3.5 w-3.5 text-cyan-400" />
                    {op.name}
                  </div>
                  <div className="text-[11px] text-slate-400">{op.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <label className="flex flex-col gap-1">
            <span className="flex justify-between font-semibold text-slate-300">
              <span>Match Severity</span>
              <span className="font-mono-telemetry text-cyan-300">{intensity.toFixed(1)}x</span>
            </span>
            <input
              type="range"
              min={0.7}
              max={1.5}
              step={0.1}
              value={intensity}
              onChange={(e) => setIntensity(Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </label>

          <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-950/25 p-3 text-[11px] text-amber-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Fairness Rules: Both participants receive identical seeds, resources, and hazard
              progression in isolated simulation instances. Time rewind is disabled during
              competitive matches.
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setModal('TRAINING_ARENA')}
            className="flex cursor-pointer items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2.5 text-xs font-bold text-cyan-300 hover:bg-cyan-500/20"
          >
            <Bot className="h-4 w-4" />
            Launch 12-Node Training Arena (Neural AI & Spectator)
          </button>
          <button
            type="button"
            onClick={handleLaunch}
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
          >
            <Play className="h-4 w-4 fill-current" />
            Start Championship Match
          </button>
        </div>
      </div>
    </div>
  );
}
