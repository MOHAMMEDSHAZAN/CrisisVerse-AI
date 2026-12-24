import { useEffect, useRef } from 'react';
import {
  Award,
  BrainCircuit,
  GitBranch,
  History,
  Home,
  RotateCcw,
  Server,
  Swords,
  XOctagon,
} from 'lucide-react';
import { missionSessionManager } from '@/services/missionSessionManager';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useSimulationStore } from '@/store/useSimulationStore';

export function MissionOutcomeModal() {
  const gameState = useSimulationStore((s) => s.gameState);
  const competitiveMode = useSimulationStore((s) => s.competitiveMode);
  const opponentStrategy = useSimulationStore((s) => s.opponentStrategy);
  const agentState = useSimulationStore((s) => s.agentState);
  const activeServerSessionId = useSimulationStore((s) => s.activeServerSessionId);
  const serverSubmissionStatus = useSimulationStore((s) => s.serverSubmissionStatus);
  const setServerSubmissionStatus = useSimulationStore((s) => s.setServerSubmissionStatus);
  const restartMission = useSimulationStore((s) => s.restartMission);
  const setScreen = useAppStore((s) => s.setScreen);
  const setModal = useAppStore((s) => s.setModal);
  const authMode = useAuthStore((s) => s.mode);
  const account = useAuthStore((s) => s.account);
  const submittedSessionRef = useRef<string | null>(null);

  const isTerminal = gameState.phase === 'COMPLETED' || gameState.phase === 'FAILED';

  useEffect(() => {
    if (!isTerminal || !activeServerSessionId || authMode !== 'AUTHENTICATED' || !account) {
      return;
    }
    if (submittedSessionRef.current === activeServerSessionId) {
      return;
    }
    submittedSessionRef.current = activeServerSessionId;

    const payload = {
      success: gameState.phase === 'COMPLETED',
      civiliansRescued: Math.min(
        200,
        Math.max(0, Math.round(gameState.metrics.populationEvacuated)),
      ),
      civiliansLost: Math.min(200, Math.max(0, Math.round(gameState.metrics.casualties))),
      objectivesCompleted: Math.min(
        20,
        Math.max(0, gameState.objectives.filter((o) => o.completed).length),
      ),
      durationSeconds: Math.min(7200, Math.max(0, gameState.metrics.elapsedSeconds)),
      resourceEfficiency: Math.min(
        100,
        Math.max(0, Math.round(gameState.scoreBreakdown?.resourceEfficiencyScore ?? 80)),
      ),
      reportedScore: Math.min(
        25000,
        Math.max(0, Math.round(gameState.scoreBreakdown?.totalScore ?? 0)),
      ),
    };
    const idempotencyKey = `complete-${activeServerSessionId}`;
    setServerSubmissionStatus('Submitting mission outcome...');

    void missionSessionManager
      .completeSession(activeServerSessionId, payload, idempotencyKey)
      .then((res) => {
        setServerSubmissionStatus(
          `Recorded on server (${res.status} · ${res.verificationStatus}). Authoritative XP requires server verification.`,
        );
      })
      .catch(() => {
        missionSessionManager.queuePendingSubmission(account.id, {
          userId: account.id,
          sessionId: activeServerSessionId,
          idempotencyKey,
          payload,
          queuedAtIso: new Date().toISOString(),
        });
        setServerSubmissionStatus('Backend unreachable; mission outcome queued locally for sync.');
      });
  }, [isTerminal, activeServerSessionId, authMode, account, gameState, setServerSubmissionStatus]);

  if (!isTerminal) {
    return null;
  }

  const isSuccess = gameState.phase === 'COMPLETED';
  const breakdown = gameState.scoreBreakdown;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div
        className={`w-full max-w-lg rounded-2xl border bg-slate-900 p-6 shadow-2xl ${
          isSuccess ? 'border-emerald-500/50' : 'border-rose-500/50'
        }`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-xl ${
              isSuccess ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
            }`}
          >
            {isSuccess ? <Award className="h-6 w-6" /> : <XOctagon className="h-6 w-6" />}
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-white">
              {isSuccess ? 'Mission Accomplished' : 'Mission Failed'}
            </h2>
            <p className="text-xs text-slate-400">
              {isSuccess
                ? 'All stranded civilians were evacuated to safe shelters.'
                : (gameState.failureReason ?? 'Simulation objectives were not met in time.')}
            </p>
          </div>
        </div>

        {/* Score Breakdown */}
        {breakdown && (
          <div className="mt-5 space-y-2 rounded-xl border border-slate-800 bg-slate-950/80 p-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-semibold text-slate-300">Simulation Grade</span>
              <span className="font-mono-telemetry text-lg font-extrabold text-cyan-400">
                {breakdown.grade} · {breakdown.totalScore.toLocaleString()} pts
              </span>
            </div>
            <ScoreRow
              label="Simulated Civilians Rescued"
              value={`+${breakdown.civiliansRescuedScore}`}
            />
            <ScoreRow
              label="Simulated Civilians Sheltered"
              value={`+${breakdown.civiliansShelteredScore}`}
            />
            <ScoreRow label="Response Time Bonus" value={`+${breakdown.responseTimeScore}`} />
            <ScoreRow label="Resource Efficiency" value={`+${breakdown.resourceEfficiencyScore}`} />
            <ScoreRow label="Objective Bonuses" value={`+${breakdown.objectiveBonusScore}`} />
          </div>
        )}

        {/* Human vs AI Competition Comparison */}
        {competitiveMode && agentState && (
          <div className="mt-4 rounded-xl border border-cyan-500/40 bg-slate-950/90 p-3.5 text-xs">
            <div className="mb-2 flex items-center justify-between font-bold text-cyan-300">
              <span className="flex items-center gap-1.5">
                <Swords className="h-4 w-4" />
                Championship Result vs {opponentStrategy}
              </span>
              <span>
                {(breakdown?.totalScore ?? 0) > (agentState.scoreBreakdown?.totalScore ?? 0)
                  ? 'HUMAN VICTORY'
                  : (breakdown?.totalScore ?? 0) < (agentState.scoreBreakdown?.totalScore ?? 0)
                    ? 'AI VICTORY'
                    : 'TIE'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-[11px] text-slate-300">
              <div className="text-slate-400">Metric</div>
              <div className="font-semibold text-emerald-300">You</div>
              <div className="font-semibold text-amber-300">{opponentStrategy} Agent</div>
              <div>Total Score</div>
              <div>{breakdown?.totalScore ?? 0}</div>
              <div>{agentState.scoreBreakdown?.totalScore ?? 0}</div>
              <div>Evacuated</div>
              <div>{gameState.metrics.populationEvacuated}</div>
              <div>{agentState.metrics.populationEvacuated}</div>
              <div>Casualties</div>
              <div>{gameState.metrics.casualties}</div>
              <div>{agentState.metrics.casualties}</div>
            </div>
          </div>
        )}

        {serverSubmissionStatus && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-[11px] text-amber-200">
            <Server className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>{serverSubmissionStatus}</span>
          </div>
        )}

        <p className="mt-3 text-[11px] text-slate-500">
          Note: All metrics represent simulated educational outcomes, not real-world casualty or
          response figures.
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setModal('COACH')}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
          >
            <BrainCircuit className="h-4 w-4" />
            Decision Coach
          </button>
          <button
            type="button"
            onClick={() => setModal('REPLAY')}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            <History className="h-4 w-4" />
            Replay
          </button>
          <button
            type="button"
            onClick={() => setModal('BUTTERFLY')}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
          >
            <GitBranch className="h-4 w-4" />
            Causal Analysis
          </button>
          <button
            type="button"
            onClick={() => setScreen('MENU')}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            <Home className="h-4 w-4" />
            Main Menu
          </button>
          <button
            type="button"
            onClick={restartMission}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
          >
            <RotateCcw className="h-4 w-4" />
            Restart Mission
          </button>
        </div>
      </div>
    </div>
  );
}

function ScoreRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-slate-300">
      <span>{label}</span>
      <span className="font-mono-telemetry font-semibold text-emerald-300">{value}</span>
    </div>
  );
}
