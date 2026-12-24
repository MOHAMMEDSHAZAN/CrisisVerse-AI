import { AlertTriangle, Inbox, Loader2 } from 'lucide-react';

export function LoadingSpinner({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-8 text-xs font-medium text-cyan-300">
      <Loader2 className="h-4 w-4 animate-spin" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center">
      <Inbox className="mb-2 h-6 w-6 text-slate-500" />
      <p className="text-xs font-semibold text-slate-200">{title}</p>
      <p className="mt-1 max-w-sm text-[11px] text-slate-400">{description}</p>
    </div>
  );
}

export function ApiErrorAlert({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-3 rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200"
    >
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="cursor-pointer rounded border border-rose-400/40 px-2 py-0.5 text-[11px] font-semibold hover:bg-rose-500/20"
        >
          Retry
        </button>
      )}
    </div>
  );
}
