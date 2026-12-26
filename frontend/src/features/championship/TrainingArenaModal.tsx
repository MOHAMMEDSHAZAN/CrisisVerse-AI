import { useEffect, useMemo, useState } from 'react';
import { CAMPAIGN_MISSIONS } from '@sim/index';
import {
  Bot,
  Download,
  Eye,
  Pause,
  Play,
  RotateCcw,
  StepForward,
  Swords,
  User,
  X,
} from 'lucide-react';
import { apiRequest } from '@/api/apiClient';
import {
  ARENA_WAIT_INDEX,
  type ArenaDecisionRecord,
  type ArenaOpponentType,
  type ArenaState,
  buildArenaObservationDict,
  computeArenaActionMask,
  computeArenaScore,
  createArenaState,
  formatArenaAction,
  selectHeuristicArenaAction,
  stepArenaState,
} from '@/features/championship/trainingArenaEngine';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';

interface NeuralPredictApiResponse {
  actionId: number;
  actionValid: boolean;
  inferenceMs: number;
  modelStatus: string;
  fallbackUsed: boolean;
  isTrainedNeuralPrediction: boolean;
}

const ARENA_OPPONENTS: Array<{
  id: ArenaOpponentType;
  label: string;
  badge: string;
}> = [
  {
    id: 'MASKABLE_PPO',
    label: 'Maskable PPO (Experimental Neural)',
    badge: 'EXPERIMENTAL NEURAL AGENT',
  },
  { id: 'STRATEGIC_HEURISTIC', label: 'Strategic Heuristic', badge: 'HEURISTIC AGENT' },
  { id: 'GREEDY_RESCUE', label: 'Greedy Rescue', badge: 'HEURISTIC AGENT' },
  { id: 'MASKED_RANDOM', label: 'Masked Random', badge: 'HEURISTIC AGENT' },
];

export function TrainingArenaModal() {
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);
  const authMode = useAuthStore((s) => s.mode);

  const [mode, setMode] = useState<'HUMAN_VS_AI' | 'SPECTATOR'>('HUMAN_VS_AI');
  const [scenarioId, setScenarioId] = useState('operation-rising-waters');
  const [difficulty, setDifficulty] = useState(2);
  const [seed, setSeed] = useState(3001);
  const [opponent, setOpponent] = useState<ArenaOpponentType>('STRATEGIC_HEURISTIC');

  const [humanState, setHumanState] = useState<ArenaState>(() =>
    createArenaState('operation-rising-waters', 2, 3001),
  );
  const [aiState, setAiState] = useState<ArenaState>(() =>
    createArenaState('operation-rising-waters', 2, 3001),
  );
  const [decisions, setDecisions] = useState<ArenaDecisionRecord[]>([]);
  const [mixedPolicy, setMixedPolicy] = useState(false);
  const [neuralStatus, setNeuralStatus] = useState<string>('HEURISTIC AGENT');
  const [spectating, setSpectating] = useState(false);
  const [busy, setBusy] = useState(false);

  const humanMask = useMemo(() => computeArenaActionMask(humanState), [humanState]);
  const validHumanActions = useMemo(() => {
    const nonWait = humanMask
      .map((ok, i) => (ok && i !== ARENA_WAIT_INDEX ? i : -1))
      .filter((i) => i >= 0)
      .slice(0, 8);
    return [...nonWait, ARENA_WAIT_INDEX];
  }, [humanMask]);

  const humanScore = useMemo(() => computeArenaScore(humanState), [humanState]);
  const aiScore = useMemo(() => computeArenaScore(aiState), [aiState]);

  const resetMatch = (
    nextScenario = scenarioId,
    nextDiff = difficulty,
    nextSeed = seed,
    nextOpp = opponent,
  ) => {
    setSpectating(false);
    setHumanState(createArenaState(nextScenario, nextDiff, nextSeed));
    setAiState(createArenaState(nextScenario, nextDiff, nextSeed));
    setDecisions([]);
    setMixedPolicy(false);
    setNeuralStatus(nextOpp === 'MASKABLE_PPO' ? 'EXPERIMENTAL NEURAL AGENT' : 'HEURISTIC AGENT');
  };

  const resolveAiAction = async (
    state: ArenaState,
  ): Promise<{
    actionId: number;
    usedFallback: boolean;
    modelStatus: string;
    inferenceMs: number;
  }> => {
    if (opponent !== 'MASKABLE_PPO') {
      return {
        actionId: selectHeuristicArenaAction(state, opponent),
        usedFallback: false,
        modelStatus: 'HEURISTIC AGENT',
        inferenceMs: 0.2,
      };
    }
    if (authMode === 'AUTHENTICATED') {
      try {
        const res = await apiRequest<NeuralPredictApiResponse>('/ai/inference/predict', {
          method: 'POST',
          body: JSON.stringify({
            modelId: 'maskable-ppo-v1',
            observation: buildArenaObservationDict(state),
            actionMask: computeArenaActionMask(state),
          }),
        });
        return {
          actionId: res.data.actionId,
          usedFallback: res.data.fallbackUsed,
          modelStatus: res.data.modelStatus,
          inferenceMs: res.data.inferenceMs,
        };
      } catch {
        // Explicit fallback on network/backend unavailability
      }
    }
    return {
      actionId: selectHeuristicArenaAction(state, 'STRATEGIC_HEURISTIC'),
      usedFallback: true,
      modelStatus: 'NEURAL_MODEL_UNAVAILABLE',
      inferenceMs: 0.2,
    };
  };

  const stepMatch = async (humanActionId: number) => {
    if (busy || aiState.terminated || aiState.truncated) return;
    setBusy(true);
    try {
      const aiChoice = await resolveAiAction(aiState);
      if (aiChoice.usedFallback) {
        setMixedPolicy(true);
      }
      setNeuralStatus(aiChoice.modelStatus);

      const nextAi = stepArenaState(aiState, aiChoice.actionId);
      setAiState(nextAi);

      const newRecords: ArenaDecisionRecord[] = [
        {
          step: nextAi.step,
          actor: 'AI',
          actionId: aiChoice.actionId,
          commandLabel: formatArenaAction(aiChoice.actionId),
          valid: true,
          usedFallback: aiChoice.usedFallback,
          modelStatus: aiChoice.modelStatus,
          inferenceMs: aiChoice.inferenceMs,
        },
      ];

      if (mode === 'HUMAN_VS_AI' && !humanState.terminated && !humanState.truncated) {
        const nextHuman = stepArenaState(humanState, humanActionId);
        setHumanState(nextHuman);
        newRecords.unshift({
          step: nextHuman.step,
          actor: 'HUMAN',
          actionId: humanActionId,
          commandLabel: formatArenaAction(humanActionId),
          valid: humanMask[humanActionId] ?? false,
          usedFallback: false,
          modelStatus: 'HUMAN_PLAYER',
          inferenceMs: 0,
        });
      }

      setDecisions((prev) => [...newRecords, ...prev].slice(0, 24));
    } finally {
      setBusy(false);
    }
  };

  const isSpectatingActive =
    spectating && mode === 'SPECTATOR' && !aiState.terminated && !aiState.truncated;

  useEffect(() => {
    if (!isSpectatingActive) return;
    const timer = window.setTimeout(() => {
      void stepMatch(ARENA_WAIT_INDEX);
    }, 350);
    return () => window.clearTimeout(timer);
  });

  if (modal !== 'TRAINING_ARENA') return null;

  const matchEnded =
    mode === 'SPECTATOR'
      ? aiState.terminated || aiState.truncated
      : (humanState.terminated || humanState.truncated) &&
        (aiState.terminated || aiState.truncated);
  const winnerLabel =
    humanScore.total > aiScore.total
      ? 'HUMAN VICTORY'
      : aiScore.total > humanScore.total
        ? 'AI VICTORY'
        : 'DRAW';

  const exportReplay = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            environmentVersion: '1.0.0',
            scenarioId,
            difficulty,
            seed,
            opponent,
            mixedPolicy,
            humanScore,
            aiScore,
            decisions,
          },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `arena-replay-${scenarioId}-${seed}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col gap-4 overflow-y-auto rounded-2xl border border-cyan-500/30 bg-slate-900 p-5 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Swords className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="text-base font-bold text-white">
                12-Node Training Arena (Human vs Trained AI & Spectator)
              </h2>
              <p className="text-xs text-slate-400">
                Compatible CrisisVerse-DisasterResponse-v0 environment · Identical seed & fair
                turn-based execution.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-300">
              {neuralStatus}
            </span>
            {mixedPolicy && (
              <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                MIXED-POLICY MATCH
              </span>
            )}
            <button
              type="button"
              aria-label="Close training arena"
              onClick={() => {
                setSpectating(false);
                setModal(null);
              }}
              className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs sm:grid-cols-5">
          <label className="flex flex-col gap-1">
            <span className="text-slate-400">Arena Mode</span>
            <select
              value={mode}
              onChange={(e) => {
                const nextMode = e.target.value as 'HUMAN_VS_AI' | 'SPECTATOR';
                setMode(nextMode);
                resetMatch();
              }}
              className="rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-100"
            >
              <option value="HUMAN_VS_AI">Human vs AI</option>
              <option value="SPECTATOR">AI Spectator Mode</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-slate-400">Scenario</span>
            <select
              value={scenarioId}
              onChange={(e) => {
                setScenarioId(e.target.value);
                resetMatch(e.target.value, difficulty, seed, opponent);
              }}
              className="rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-100"
            >
              {CAMPAIGN_MISSIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-slate-400">Difficulty (L1–L5)</span>
            <select
              value={difficulty}
              onChange={(e) => {
                const d = Number(e.target.value);
                setDifficulty(d);
                resetMatch(scenarioId, d, seed, opponent);
              }}
              className="rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-100"
            >
              {[1, 2, 3, 4, 5].map((d) => (
                <option key={d} value={d}>
                  Level {d}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-slate-400">AI Opponent</span>
            <select
              value={opponent}
              onChange={(e) => {
                const op = e.target.value as ArenaOpponentType;
                setOpponent(op);
                resetMatch(scenarioId, difficulty, seed, op);
              }}
              className="rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-100"
            >
              {ARENA_OPPONENTS.map((op) => (
                <option key={op.id} value={op.id}>
                  {op.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-slate-400">Seed</span>
            <input
              type="number"
              value={seed}
              onChange={(e) => {
                const s = Number(e.target.value) || 3001;
                setSeed(s);
                resetMatch(scenarioId, difficulty, s, opponent);
              }}
              className="rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-100"
            />
          </label>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {mode === 'HUMAN_VS_AI' && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                  <User className="h-4 w-4" /> Human Competitor
                </span>
                <span className="font-mono text-sm font-bold text-white">
                  Score: {humanScore.total}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center text-[11px] text-slate-300">
                <div className="rounded bg-slate-900 p-1.5">
                  <div className="text-slate-400">Step</div>
                  <div className="font-bold">
                    {humanState.step}/{humanState.maxSteps}
                  </div>
                </div>
                <div className="rounded bg-slate-900 p-1.5">
                  <div className="text-slate-400">Rescued</div>
                  <div className="font-bold text-cyan-300">
                    {humanState.rescued}/{humanState.totalPopulation}
                  </div>
                </div>
                <div className="rounded bg-slate-900 p-1.5">
                  <div className="text-slate-400">Evacuated</div>
                  <div className="font-bold text-emerald-300">{humanState.evacuated}</div>
                </div>
                <div className="rounded bg-slate-900 p-1.5">
                  <div className="text-slate-400">Casualties</div>
                  <div className="font-bold text-rose-400">{humanState.casualties}</div>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {validHumanActions.map((actId) => (
                  <button
                    key={actId}
                    type="button"
                    disabled={busy || humanState.terminated || humanState.truncated}
                    onClick={() => void stepMatch(actId)}
                    className="cursor-pointer rounded border border-cyan-500/30 bg-slate-900 px-2 py-1 text-[11px] text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-40"
                  >
                    {formatArenaAction(actId)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div
            className={`rounded-xl border border-slate-800 bg-slate-950/70 p-3 ${
              mode === 'SPECTATOR' ? 'md:col-span-2' : ''
            }`}
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-cyan-300">
                <Bot className="h-4 w-4" /> AI Competitor ({opponent})
              </span>
              <span className="font-mono text-sm font-bold text-white">Score: {aiScore.total}</span>
            </div>
            <div className="grid grid-cols-4 gap-2 text-center text-[11px] text-slate-300">
              <div className="rounded bg-slate-900 p-1.5">
                <div className="text-slate-400">Step</div>
                <div className="font-bold">
                  {aiState.step}/{aiState.maxSteps}
                </div>
              </div>
              <div className="rounded bg-slate-900 p-1.5">
                <div className="text-slate-400">Rescued</div>
                <div className="font-bold text-cyan-300">
                  {aiState.rescued}/{aiState.totalPopulation}
                </div>
              </div>
              <div className="rounded bg-slate-900 p-1.5">
                <div className="text-slate-400">Evacuated</div>
                <div className="font-bold text-emerald-300">{aiState.evacuated}</div>
              </div>
              <div className="rounded bg-slate-900 p-1.5">
                <div className="text-slate-400">Casualties</div>
                <div className="font-bold text-rose-400">{aiState.casualties}</div>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {mode === 'SPECTATOR' && (
                <>
                  <button
                    type="button"
                    onClick={() => setSpectating((s) => !s)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                  >
                    {spectating ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    {spectating ? 'Pause' : 'Play Spectator'}
                  </button>
                  <button
                    type="button"
                    disabled={busy || spectating || aiState.terminated || aiState.truncated}
                    onClick={() => void stepMatch(ARENA_WAIT_INDEX)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-40"
                  >
                    <StepForward className="h-3.5 w-3.5" /> Step
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => resetMatch()}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Restart
              </button>
              <button
                type="button"
                onClick={exportReplay}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" /> Export Replay
              </button>
            </div>
          </div>
        </div>

        {matchEnded && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-center">
            <div className="text-sm font-bold text-emerald-300">
              {mode === 'SPECTATOR' ? `Spectator Complete (${aiState.reason})` : winnerLabel}
            </div>
            <div className="mt-1 text-xs text-slate-300">
              Human: {humanScore.total} pts · AI ({opponent}): {aiScore.total} pts
            </div>
          </div>
        )}

        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <Eye className="h-3.5 w-3.5 text-cyan-400" /> Decision Comparison & Latency Log
          </div>
          <div className="max-h-36 overflow-y-auto text-[11px]">
            <table className="w-full text-left">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-1 pr-2">Step</th>
                  <th className="py-1 pr-2">Actor</th>
                  <th className="py-1 pr-2">Command</th>
                  <th className="py-1 pr-2">Status</th>
                  <th className="py-1">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-200">
                {decisions.map((d, idx) => (
                  <tr key={`${d.step}-${d.actor}-${idx}`}>
                    <td className="py-1 pr-2">{d.step}</td>
                    <td className="py-1 pr-2 font-semibold">{d.actor}</td>
                    <td className="py-1 pr-2 font-mono text-cyan-300">{d.commandLabel}</td>
                    <td className="py-1 pr-2">{d.modelStatus}</td>
                    <td className="py-1">{d.inferenceMs.toFixed(1)} ms</td>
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
