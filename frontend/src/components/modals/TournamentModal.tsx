import { useState } from 'react';
import {
  type AgentStrategy,
  type AgentTournamentResult,
  CAMPAIGN_MISSIONS,
  exportTournamentCsv,
  runAgentTournament,
} from '@sim/index';
import { BarChart3, Download, Play, X } from 'lucide-react';
import { saveTournamentResult } from '@/services/temporalStorage';
import { useAppStore } from '@/store/useAppStore';

const ALL_STRATEGIES: AgentStrategy[] = ['RANDOM', 'GREEDY', 'HUNGARIAN', 'STRATEGIC'];

export function TournamentModal() {
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);

  const [selectedStrategies, setSelectedStrategies] = useState<AgentStrategy[]>([
    'RANDOM',
    'GREEDY',
    'HUNGARIAN',
    'STRATEGIC',
  ]);
  const [selectedMissionId, setSelectedMissionId] = useState('operation-rising-waters');
  const [episodes, setEpisodes] = useState(3);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<AgentTournamentResult | null>(null);
  const [exportOutput, setExportOutput] = useState<string>('');

  if (modal !== 'TOURNAMENT') return null;

  const toggleStrategy = (s: AgentStrategy) => {
    setSelectedStrategies((prev) =>
      prev.includes(s) ? (prev.length > 1 ? prev.filter((x) => x !== s) : prev) : [...prev, s],
    );
  };

  const handleRun = () => {
    setRunning(true);
    setExportOutput('');
    window.setTimeout(() => {
      const seeds = Array.from({ length: episodes }, (_, i) => 20261200 + i * 17);
      const res = runAgentTournament(selectedStrategies, [selectedMissionId], seeds, 200, 0.5);
      setResult(res);
      void saveTournamentResult(res);
      setRunning(false);
    }, 20);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col gap-4 overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="text-base font-bold text-white">Autonomous Agent Tournament</h2>
              <p className="text-xs text-slate-400">
                Benchmark algorithmic agents across reproducible seeds. Results reflect simulated
                game performance only.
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

        {/* Config */}
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {ALL_STRATEGIES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => toggleStrategy(s)}
                className={`cursor-pointer rounded-lg px-2.5 py-1.5 font-semibold ${
                  selectedStrategies.includes(s)
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <select
            value={selectedMissionId}
            onChange={(e) => setSelectedMissionId(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
          >
            {CAMPAIGN_MISSIONS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.missionCode}: {m.title}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-1.5 text-slate-300">
            <span>Seeds:</span>
            <input
              type="number"
              min={1}
              max={6}
              value={episodes}
              onChange={(e) => setEpisodes(Math.max(1, Math.min(6, Number(e.target.value))))}
              className="w-14 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
            />
          </label>

          <button
            type="button"
            disabled={running}
            onClick={handleRun}
            className="ml-auto flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-1.5 font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            {running ? 'Running...' : 'Run Tournament'}
          </button>
        </div>

        {/* Results Table */}
        {result && (
          <div className="space-y-3 text-xs">
            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/80 p-3">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-1.5">Agent</th>
                    <th className="py-1.5">Win Rate</th>
                    <th className="py-1.5">Avg Score</th>
                    <th className="py-1.5">Avg Rescued</th>
                    <th className="py-1.5">Avg Time</th>
                    <th className="py-1.5">Decision ms</th>
                    <th className="py-1.5">Invalid Cmds</th>
                  </tr>
                </thead>
                <tbody>
                  {result.entries.map((e) => (
                    <tr key={e.strategy} className="border-b border-slate-900 text-slate-200">
                      <td className="py-2 font-semibold text-cyan-300">{e.agentName}</td>
                      <td className="font-mono-telemetry">{e.successRate}%</td>
                      <td className="font-mono-telemetry font-bold text-emerald-300">
                        {e.avgScore}
                      </td>
                      <td className="font-mono-telemetry">{e.avgCiviliansRescued}</td>
                      <td className="font-mono-telemetry">{e.avgElapsedSec}s</td>
                      <td className="font-mono-telemetry">{e.avgDecisionTimeMs.toFixed(3)}</td>
                      <td className="font-mono-telemetry">{e.invalidCommandCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setExportOutput(exportTournamentCsv(result))}
                className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-slate-200"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
              <button
                type="button"
                onClick={() => setExportOutput(JSON.stringify(result, null, 2))}
                className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-slate-200"
              >
                <Download className="h-3.5 w-3.5" /> Export JSON
              </button>
            </div>

            {exportOutput && (
              <textarea
                readOnly
                rows={4}
                value={exportOutput}
                className="font-mono-telemetry w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-[10px] text-slate-300"
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
