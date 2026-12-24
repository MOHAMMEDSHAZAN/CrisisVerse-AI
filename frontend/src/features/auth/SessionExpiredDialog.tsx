import { AlertTriangle } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';

export function SessionExpiredDialog({ onReauthenticate }: { onReauthenticate: () => void }) {
  const sessionExpired = useAuthStore((s) => s.sessionExpired);
  const dismissSessionExpired = useAuthStore((s) => s.dismissSessionExpired);

  if (!sessionExpired) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Session Expired"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm rounded-2xl border border-amber-500/40 bg-[#0b1220] p-5 text-slate-100 shadow-2xl">
        <div className="mb-3 flex items-center gap-2 text-amber-300">
          <AlertTriangle className="h-5 w-5" />
          <h3 className="text-sm font-bold">Session Expired</h3>
        </div>
        <p className="mb-4 text-xs text-slate-300">
          Your authenticated backend session has expired. Your local gameplay state is preserved.
          Sign in again to sync cloud saves and server-backed missions, or continue in Guest Mode.
        </p>
        <div className="flex gap-2 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              dismissSessionExpired();
              onReauthenticate();
            }}
            className="flex-1 cursor-pointer rounded-lg bg-cyan-500 py-2 text-slate-950 hover:bg-cyan-400"
          >
            Sign In Again
          </button>
          <button
            type="button"
            onClick={dismissSessionExpired}
            className="flex-1 cursor-pointer rounded-lg border border-slate-700 bg-slate-900 py-2 text-slate-200 hover:bg-slate-800"
          >
            Guest Mode
          </button>
        </div>
      </div>
    </div>
  );
}
