import { RefreshCw, Wifi, WifiOff } from 'lucide-react';
import type { BackendHealthStatus } from '@/hooks/useBackendHealth';

export function ConnectionBadge({ health }: { health: BackendHealthStatus }) {
  const styles =
    health.state === 'ONLINE'
      ? 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300'
      : health.state === 'STATIC_DEMO'
        ? 'border-cyan-500/40 bg-cyan-950/60 text-cyan-200'
        : health.state === 'DEGRADED'
          ? 'border-amber-500/40 bg-amber-950/60 text-amber-300'
          : health.state === 'CONNECTING'
            ? 'border-cyan-500/40 bg-cyan-950/60 text-cyan-300'
            : 'border-rose-500/40 bg-rose-950/60 text-rose-300';

  return (
    <div
      className={`flex items-center gap-2 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${styles}`}
      title={
        health.lastCheckedIso
          ? `Backend ${health.state} (last checked ${new Date(health.lastCheckedIso).toLocaleTimeString()})`
          : 'Checking local Java backend'
      }
    >
      {health.state === 'OFFLINE' ? (
        <WifiOff className="h-3.5 w-3.5" />
      ) : (
        <Wifi className="h-3.5 w-3.5" />
      )}
      <span>
        {health.state === 'STATIC_DEMO'
          ? 'STATIC OFFLINE DEMO'
          : `BACKEND: ${health.state}${health.latencyMs !== null && health.state === 'ONLINE' ? ` (${health.latencyMs}ms)` : ''}`}
      </span>
      {health.state !== 'ONLINE' && health.state !== 'STATIC_DEMO' && (
        <button
          type="button"
          onClick={health.reconnect}
          aria-label="Reconnect to backend"
          className="ml-1 cursor-pointer rounded p-0.5 hover:bg-white/10"
        >
          <RefreshCw className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}
