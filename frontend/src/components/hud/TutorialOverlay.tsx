import { GraduationCap, SkipForward } from 'lucide-react';
import { TUTORIAL_STEPS, useSimulationStore } from '@/store/useSimulationStore';

export function TutorialOverlay() {
  const tutorialActive = useSimulationStore((s) => s.tutorialActive);
  const tutorialStepIndex = useSimulationStore((s) => s.tutorialStepIndex);
  const skipTutorial = useSimulationStore((s) => s.skipTutorial);

  if (!tutorialActive) return null;
  const step = TUTORIAL_STEPS[tutorialStepIndex];
  if (!step) return null;

  return (
    <div className="pointer-events-auto fixed top-20 left-1/2 z-30 w-full max-w-md -translate-x-1/2 px-4">
      <div className="rounded-xl border border-amber-400/50 bg-slate-900/95 p-3.5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
            <GraduationCap className="h-4 w-4" />
            <span>
              TRAINING ({tutorialStepIndex + 1}/{TUTORIAL_STEPS.length})
            </span>
          </div>
          <button
            type="button"
            onClick={skipTutorial}
            className="flex cursor-pointer items-center gap-1 text-[11px] text-slate-400 hover:text-white"
          >
            <SkipForward className="h-3.5 w-3.5" />
            Skip
          </button>
        </div>
        <div className="mt-1.5 text-sm font-semibold text-white">{step.title}</div>
        <p className="mt-1 text-xs text-slate-300">{step.instruction}</p>
      </div>
    </div>
  );
}
