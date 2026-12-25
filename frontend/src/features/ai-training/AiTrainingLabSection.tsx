import { BrainCircuit, CheckCircle2, Layers } from 'lucide-react';

const BASELINE_SUMMARIES = [
  { agentId: 'random-unmasked-v1', meanReward: -105.14, successRate: 0.45, invalidRate: 0.7802 },
  { agentId: 'masked-random-v1', meanReward: 134.59, successRate: 1.0, invalidRate: 0.0 },
  { agentId: 'greedy-rescue-v1', meanReward: 172.08, successRate: 1.0, invalidRate: 0.0 },
  { agentId: 'strategic-heuristic-v1', meanReward: 170.34, successRate: 1.0, invalidRate: 0.0 },
] as const;

const CURRICULUM_LEVELS = [
  'L1: Foundational Response (single hazard, abundant resources)',
  'L2: Moderate Urban Load (limited resources)',
  'L3: Blocked Corridors (initial road closures)',
  'L4: Severe Disruption (infrastructure degradation)',
  'L5: Cascading Crisis (multi-hazard secondary triggers)',
] as const;

export function AiTrainingLabSection() {
  return (
    <div className="rounded-xl border border-cyan-500/30 bg-slate-950/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BrainCircuit className="h-4 w-4 text-cyan-400" />
          <h3 className="text-sm font-semibold text-white">
            AI Training Lab Preview (Phase 7B Gymnasium)
          </h3>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" />
          TRAINING ENVIRONMENT READY
        </span>
      </div>

      <p className="mt-1.5 text-xs text-slate-400">
        Headless environment <code className="text-cyan-300">CrisisVerse-DisasterResponse-v0</code>{' '}
        (v1.0.0) · Discrete(79) masked action space · 5 campaign scenarios · Untrained heuristic
        baselines only (neural RL training scheduled for Phase 7C).
      </p>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <Layers className="h-3.5 w-3.5 text-cyan-400" />
            Curriculum Levels & Reward Components
          </div>
          <ul className="space-y-1 text-[11px] text-slate-300">
            {CURRICULUM_LEVELS.map((lvl) => (
              <li key={lvl}>• {lvl}</li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-slate-400">
            Reward = rescue + evacuation + mission + efficiency − casualty − delay − resource −
            invalid
          </p>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
          <div className="mb-2 text-xs font-semibold text-slate-200">
            Baseline Tournament (20 episodes/agent, L2, Held-Out Seeds)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-1 pr-2">Agent</th>
                  <th className="py-1 pr-2">Mean R</th>
                  <th className="py-1 pr-2">Success</th>
                  <th className="py-1">Invalid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-200">
                {BASELINE_SUMMARIES.map((row) => (
                  <tr key={row.agentId}>
                    <td className="py-1 pr-2 font-mono text-[10px] text-cyan-300">{row.agentId}</td>
                    <td className="py-1 pr-2">{row.meanReward.toFixed(1)}</td>
                    <td className="py-1 pr-2">{Math.round(row.successRate * 100)}%</td>
                    <td className="py-1">{Math.round(row.invalidRate * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
