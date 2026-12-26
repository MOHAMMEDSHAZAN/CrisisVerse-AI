import { Shield } from 'lucide-react';

export function TacticalLoadingScreen({
  label = 'Initializing 3D Digital Twin...',
}: {
  label?: string;
}) {
  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#060a14] text-slate-100">
      <div className="relative mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-500/40 bg-cyan-950/40 shadow-[0_0_30px_rgba(6,182,212,0.2)]">
        <Shield className="h-8 w-8 animate-pulse text-cyan-400" />
        <span className="absolute inset-0 animate-ping rounded-2xl border border-cyan-400/20" />
      </div>
      <div className="text-sm font-bold tracking-[0.2em] text-cyan-300 uppercase">
        CrisisVerse AI
      </div>
      <div className="mt-2 text-xs text-slate-400">{label}</div>
      <div className="mt-4 h-1 w-48 overflow-hidden rounded-full bg-slate-800">
        <div className="h-full w-1/2 animate-[pulse_1.2s_ease-in-out_infinite] rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400" />
      </div>
    </div>
  );
}
