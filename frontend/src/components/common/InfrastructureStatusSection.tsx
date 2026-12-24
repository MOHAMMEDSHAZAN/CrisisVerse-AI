import { useEffect, useState } from 'react';
import { Server, Database, MapPin, Zap, Shield } from 'lucide-react';
import { apiRequest } from '@/api/apiClient';

export interface InfrastructureStatusView {
  backendStatus: string;
  databaseProduct: string;
  spatialAvailable: boolean;
  cacheMode: string;
  rateLimiterMode: string;
  timestamp: string;
}

export function InfrastructureStatusSection() {
  const [status, setStatus] = useState<InfrastructureStatusView | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest<InfrastructureStatusView>('/infrastructure/status', {
      skipAuth: true,
      timeoutMs: 3000,
    })
      .then((res) => {
        if (active) {
          setStatus(res.data);
          setOffline(false);
        }
      })
      .catch(() => {
        if (active) setOffline(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="rounded border border-slate-700/70 bg-slate-900/70 p-3 text-xs">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-mono font-semibold uppercase tracking-wider text-cyan-300">
          Infrastructure Capabilities
        </span>
        <span
          className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
            offline ? 'bg-amber-950/70 text-amber-300' : 'bg-emerald-950/70 text-emerald-300'
          }`}
        >
          {offline ? 'OFFLINE GUEST MODE' : `BACKEND ${status?.backendStatus ?? 'CHECKING'}`}
        </span>
      </div>

      {offline || !status ? (
        <p className="text-slate-400">
          Local 3D simulation &amp; campaign missions run offline without backend connectivity.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-2 text-slate-300">
          <div className="flex items-center gap-1.5">
            <Server className="h-3.5 w-3.5 text-cyan-400" />
            <span>API: {status.backendStatus}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Database className="h-3.5 w-3.5 text-cyan-400" />
            <span>DB: {status.databaseProduct}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-cyan-400" />
            <span>Spatial: {status.spatialAvailable ? 'POSTGIS' : 'H2_FALLBACK'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Zap className="h-3.5 w-3.5 text-cyan-400" />
            <span>Cache: {status.cacheMode}</span>
          </div>
          <div className="col-span-2 flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5 text-cyan-400" />
            <span>Rate Limiter: {status.rateLimiterMode}</span>
          </div>
        </div>
      )}
    </div>
  );
}
