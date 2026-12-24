import { useMemo } from 'react';
import {
  type DifficultyMode,
  computeAdaptiveDifficulty,
  generateDecisionCoachReport,
} from '@sim/index';
import { Award, BrainCircuit, CheckCircle2, History, X } from 'lucide-react';
import { ACHIEVEMENTS } from '@/services/progressionManager';
import { useAppStore } from '@/store/useAppStore';
import { useSimulationStore } from '@/store/useSimulationStore';

const DIFFICULTY_MODES: DifficultyMode[] = [
  'BEGINNER',
  'INTERMEDIATE',
  'ADVANCED',
  'EXPERT',
  'ADAPTIVE',
];

export function DecisionCoachModal() {
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);

  const gameState = useSimulationStore((s) => s.gameState);
  const lastRecording = useSimulationStore((s) => s.lastRecording);
  const progression = useSimulationStore((s) => s.progression);
  const setDifficultyMode = useSimulationStore((s) => s.setDifficultyMode);

  const report = useMemo(
    () => generateDecisionCoachReport(gameState, lastRecording ?? undefined),
    [gameState, lastRecording],
  );
  const adaptivePreview = useMemo(
    () => computeAdaptiveDifficulty(progression.difficultyMode, progression.stats),
    [progression.difficultyMode, progression.stats],
  );

  if (modal !== 'COACH' && modal !== 'PROGRESSION') return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col gap-4 overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {modal === 'COACH' ? (
              <BrainCircuit className="h-5 w-5 text-cyan-400" />
            ) : (
              <Award className="h-5 w-5 text-amber-400" />
            )}
            <div>
              <h2 className="text-base font-bold text-white">
                {modal === 'COACH'
                  ? 'Intelligent Decision Coach'
                  : 'Commander Progression, Achievements & Adaptive Difficulty'}
              </h2>
              <p className="text-xs text-slate-400">
                {modal === 'COACH'
                  ? report.modelLabel
                  : `Level ${progression.level} · ${progression.xp} XP`}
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

        {modal === 'COACH' ? (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-cyan-500/30 bg-slate-950/80 p-3 text-slate-200">
              {report.summary}
            </div>

            {report.insights.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-slate-400">
                Play and dispatch emergency units to generate evidence-based decision insights.
              </div>
            ) : (
              report.insights.map((ins) => (
                <div
                  key={ins.id}
                  className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/85 p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-cyan-300">{ins.observedDecision}</span>
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                      {ins.isPlayerControlled ? 'PLAYER DECISION' : 'SCENARIO FACTOR'} · Tick{' '}
                      {ins.relatedTick}
                    </span>
                  </div>
                  <div className="text-slate-300">
                    <strong>Evidence:</strong> {ins.evidence}
                  </div>
                  <div className="text-slate-400">
                    <strong>Consequence:</strong> {ins.consequence}
                  </div>
                  <div className="text-emerald-300">
                    <strong>Alternative:</strong> {ins.alternative}
                  </div>
                </div>
              ))
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModal('REPLAY')}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 font-semibold text-cyan-200"
              >
                <History className="h-4 w-4" />
                Open in Crisis Replay
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            {/* Adaptive Difficulty */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5">
              <div className="mb-2 font-bold text-cyan-300">
                Rule-Based Adaptive Difficulty Engine
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DIFFICULTY_MODES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDifficultyMode(m)}
                    className={`cursor-pointer rounded-lg px-2.5 py-1.5 font-semibold ${
                      progression.difficultyMode === m
                        ? 'bg-cyan-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-slate-400">{adaptivePreview.explanation}</p>
            </div>

            {/* Achievements */}
            <div className="grid gap-2 sm:grid-cols-2">
              {ACHIEVEMENTS.map((a) => {
                const unlocked = progression.unlockedAchievements.includes(a.id);
                return (
                  <div
                    key={a.id}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 ${
                      unlocked
                        ? 'border-emerald-500/40 bg-emerald-950/20'
                        : 'border-slate-800 bg-slate-950/70 opacity-65'
                    }`}
                  >
                    <CheckCircle2
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        unlocked ? 'text-emerald-400' : 'text-slate-600'
                      }`}
                    />
                    <div>
                      <div className="font-bold text-white">
                        {a.title}{' '}
                        <span className="text-[10px] font-normal text-amber-300">+{a.xp} XP</span>
                      </div>
                      <div className="text-[11px] text-slate-400">{a.description}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
