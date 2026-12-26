import { useEffect, useState } from 'react';
import { Shield, SkipForward } from 'lucide-react';

interface CinematicStartupProps {
  reducedMotion?: boolean;
  onComplete: () => void;
}

export function CinematicStartup({ reducedMotion = false, onComplete }: CinematicStartupProps) {
  const [progress, setProgress] = useState(reducedMotion ? 100 : 20);

  useEffect(() => {
    if (reducedMotion) {
      onComplete();
      return;
    }
    const t1 = window.setTimeout(() => setProgress(65), 180);
    const t2 = window.setTimeout(() => setProgress(100), 420);
    const t3 = window.setTimeout(onComplete, 700);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [onComplete, reducedMotion]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0B1120] px-6 text-[#F2F5F9]">
      <div className="relative mb-5 flex h-20 w-20 items-center justify-center rounded-2xl border border-[#22C5E5]/40 bg-[#182638] shadow-[0_0_40px_rgba(34,197,229,0.2)]">
        <Shield className="h-10 w-10 text-[#22C5E5]" />
      </div>
      <div className="text-center text-2xl font-extrabold tracking-[0.22em] text-[#F2F5F9] uppercase sm:text-3xl">
        CRISISVERSE AI
      </div>
      <p className="mt-1 text-xs font-semibold tracking-[0.28em] text-[#FFB020] uppercase">
        TACTICAL RESCUE
      </p>
      <p className="mt-3 text-xs text-slate-400">Play to Save Lives. Think to Change the World.</p>

      <div className="mt-6 h-1.5 w-60 overflow-hidden rounded-full bg-[#182638]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#22C5E5] to-[#22C55E] transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>

      <button
        type="button"
        onClick={onComplete}
        className="mt-6 flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#182638] px-4 py-2 text-xs font-semibold text-slate-200 hover:border-[#22C5E5]"
      >
        <SkipForward className="h-3.5 w-3.5 text-[#22C5E5]" />
        Skip Intro
      </button>
    </div>
  );
}
