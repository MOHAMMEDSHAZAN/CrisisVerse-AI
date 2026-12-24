import { useState } from 'react';
import { Check, Cpu } from 'lucide-react';
import { optimizeAllocationWithFallback } from '@/services/optimizationAdapter';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useSimulationStore } from '@/store/useSimulationStore';

export function JavaTacticalPanel() {
  const authMode = useAuthStore((s) => s.mode);
  const settings = useAppStore((s) => s.settings);
  const gameState = useSimulationStore((s) => s.gameState);
  const applyAllocationPlan = useSimulationStore((s) => s.applyAllocationPlan);

  const [pendingPlan, setPendingPlan] = useState<{
    source: string;
    totalCost: number;
    explanation: string;
    count: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const handleAnalyze = async () => {
    setBusy(true);
    const mode = settings.optimizationMode ?? 'AUTO';
    const preferJava = mode === 'JAVA' || (mode === 'AUTO' && authMode === 'AUTHENTICATED');
    try {
      const res = await optimizeAllocationWithFallback({
        state: gameState,
        preferJava,
        allowLocalFallback: mode !== 'JAVA',
      });
      setPendingPlan({
        source: res.source,
        totalCost: res.totalCost,
        explanation: res.explanation,
        count: res.assignments.length,
      });
    } catch {
      setPendingPlan({
        source: 'LOCAL HEURISTIC',
        totalCost: 0,
        explanation: 'Optimization request failed or backend unavailable.',
        count: 0,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-cyan-500/30 bg-slate-900/85 p-2.5 text-[11px]">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-bold text-cyan-300">
          <Cpu className="h-3.5 w-3.5" />
          Algorithmic Advisor
        </span>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleAnalyze()}
          className="cursor-pointer rounded bg-cyan-500/20 px-2 py-0.5 font-semibold text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-60"
        >
          {busy ? 'Computing...' : 'Optimize Dispatch'}
        </button>
      </div>

      {pendingPlan && (
        <div className="mt-2 space-y-1.5 border-t border-slate-800 pt-2">
          <div className="flex items-center justify-between">
            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
              {pendingPlan.source}
            </span>
            <span className="text-slate-300">
              {pendingPlan.count} assignments (Cost {pendingPlan.totalCost.toFixed(1)})
            </span>
          </div>
          <p className="text-[10px] text-slate-400">{pendingPlan.explanation}</p>
          {pendingPlan.count > 0 && (
            <button
              type="button"
              onClick={() => {
                applyAllocationPlan('HUNGARIAN');
                setPendingPlan(null);
              }}
              className="flex w-full cursor-pointer items-center justify-center gap-1 rounded bg-emerald-500/20 py-1 font-semibold text-emerald-200 hover:bg-emerald-500/30"
            >
              <Check className="h-3 w-3" /> Confirm & Dispatch via Command Log
            </button>
          )}
        </div>
      )}
    </div>
  );
}
