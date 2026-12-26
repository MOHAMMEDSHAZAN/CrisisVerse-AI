import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '@/api/apiClient';

export type BackendConnectionState =
  'CONNECTING' | 'ONLINE' | 'DEGRADED' | 'OFFLINE' | 'STATIC_DEMO';

export function isStaticDemoRuntime(): boolean {
  if (import.meta.env.VITE_DEMO_MODE === 'static-guest') return true;
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('github.io')) return true;
  return false;
}

export interface BackendHealthStatus {
  state: BackendConnectionState;
  lastCheckedIso: string | null;
  latencyMs: number | null;
  reconnect: () => void;
}

export function useBackendHealth(): BackendHealthStatus {
  const isStaticDemo = isStaticDemoRuntime();
  const [state, setState] = useState<BackendConnectionState>(
    isStaticDemo ? 'STATIC_DEMO' : 'CONNECTING',
  );
  const [lastCheckedIso, setLastCheckedIso] = useState<string | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const failureCountRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const checkHealth = useCallback(async () => {
    if (typeof document !== 'undefined' && document.hidden) {
      return;
    }
    const start = performance.now();
    try {
      const res = await apiRequest<{ status?: string }>('/health', {
        method: 'GET',
        timeoutMs: 4500,
        skipAuth: true,
        retryOnUnauthorized: false,
      });
      const elapsed = Math.round(performance.now() - start);
      setLatencyMs(elapsed);
      setLastCheckedIso(new Date().toISOString());
      if (res.data?.status === 'UP') {
        failureCountRef.current = 0;
        setState(elapsed > 1500 ? 'DEGRADED' : 'ONLINE');
      } else {
        failureCountRef.current += 1;
        setState('DEGRADED');
      }
    } catch {
      failureCountRef.current += 1;
      setLatencyMs(null);
      setLastCheckedIso(new Date().toISOString());
      setState('OFFLINE');
    }
  }, []);

  useEffect(() => {
    if (isStaticDemo) {
      return;
    }
    let active = true;
    const scheduleNext = () => {
      if (!active) return;
      const backoffMs = Math.min(
        60_000,
        15_000 * Math.pow(2, Math.min(failureCountRef.current, 2)),
      );
      timerRef.current = setTimeout(async () => {
        await checkHealth();
        scheduleNext();
      }, backoffMs);
    };

    void Promise.resolve().then(async () => {
      if (!active) return;
      await checkHealth();
      scheduleNext();
    });

    const onVisibility = () => {
      if (!document.hidden) {
        void checkHealth();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      active = false;
      if (timerRef.current) clearTimeout(timerRef.current);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [checkHealth, isStaticDemo]);

  const reconnect = useCallback(() => {
    setState('CONNECTING');
    void checkHealth();
  }, [checkHealth]);

  return { state, lastCheckedIso, latencyMs, reconnect };
}
