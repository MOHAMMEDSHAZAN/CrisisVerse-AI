import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
  ApiError,
  apiRequest,
  registerTokenProvider,
  runSingleFlightRefresh,
} from '@/api/apiClient';
import { useAuthStore } from '@/store/useAuthStore';
import { missionSessionManager } from '@/services/missionSessionManager';
import { cloudSyncService } from '@/services/cloudSyncService';
import {
  adaptGameStateToGraphDto,
  optimizeRouteWithFallback,
} from '@/services/optimizationAdapter';
import { saveGameState, loadSavedGameState } from '@/services/saveManager';
import { LocalSimulationEngine, createMissionBundle } from '@sim/index';

describe('Phase 5F Full-Stack Frontend Integration', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('single-flight refresh deduplicates concurrent 401 refresh calls', async () => {
    let refreshCount = 0;
    const doRefresh = async () => {
      refreshCount++;
      await new Promise((r) => setTimeout(r, 15));
      return 'new-token-123';
    };

    const [t1, t2, t3] = await Promise.all([
      runSingleFlightRefresh(doRefresh),
      runSingleFlightRefresh(doRefresh),
      runSingleFlightRefresh(doRefresh),
    ]);

    expect(refreshCount).toBe(1);
    expect(t1).toBe('new-token-123');
    expect(t2).toBe('new-token-123');
    expect(t3).toBe('new-token-123');
  });

  it('apiRequest handles structured backend errors and network failures', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ title: 'FORBIDDEN', status: 403, detail: 'Ownership check failed.' }),
          { status: 403, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      );

    await expect(apiRequest('/saves/bad-id', { skipAuth: true })).rejects.toMatchObject({
      name: 'ApiError',
      status: 403,
      title: 'FORBIDDEN',
      detail: 'Ownership check failed.',
    });

    globalThis.fetch = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(apiRequest('/health', { skipAuth: true })).rejects.toBeInstanceOf(ApiError);
  });

  it('apiRequest refreshes once on 401 for idempotent GET requests', async () => {
    let currentToken = 'expired-tok';
    const refreshMock = vi.fn().mockImplementation(async () => {
      currentToken = 'fresh-tok';
      return currentToken;
    });
    registerTokenProvider({
      getAccessToken: () => currentToken,
      refreshAccessToken: refreshMock,
      onSessionExpired: vi.fn(),
    });

    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('{}', { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const res = await apiRequest<{ ok: boolean }>('/players/me');
    expect(res.data.ok).toBe(true);
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it('logout clears private auth state while preserving guest localStorage saves', async () => {
    const engine = new LocalSimulationEngine();
    engine.initializeFromBundle(createMissionBundle('operation-rising-waters', 1.0));
    expect(saveGameState(engine.getState())).toBe(true);

    useAuthStore.setState({
      mode: 'AUTHENTICATED',
      accessToken: 'mem-only-token',
      account: {
        id: 'u1',
        username: 'tester',
        email: 'tester@example.test',
        displayName: 'Tester',
        role: 'PLAYER',
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
      },
    });

    globalThis.fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    await useAuthStore.getState().logout();

    expect(useAuthStore.getState().mode).toBe('GUEST');
    expect(useAuthStore.getState().accessToken).toBeNull();
    expect(useAuthStore.getState().account).toBeNull();
    expect(loadSavedGameState().ok).toBe(true);
  });

  it('isolates pending mission submissions per user account', () => {
    const payload = {
      success: true,
      civiliansRescued: 10,
      civiliansLost: 0,
      objectivesCompleted: 3,
      durationSeconds: 120,
      resourceEfficiency: 90,
      reportedScore: 1800,
    };
    missionSessionManager.queuePendingSubmission('user-a', {
      userId: 'user-a',
      sessionId: 'sess-a',
      idempotencyKey: 'k-a',
      payload,
      queuedAtIso: new Date().toISOString(),
    });

    expect(missionSessionManager.loadPendingSubmissions('user-a')).toHaveLength(1);
    expect(missionSessionManager.loadPendingSubmissions('user-b')).toHaveLength(0);
  });

  it('surfaces SaveConflictInfo on 409 REVISION_CONFLICT instead of silently overwriting', async () => {
    const engine = new LocalSimulationEngine();
    engine.initializeFromBundle(createMissionBundle('operation-rising-waters', 1.0));
    const state = engine.getState();

    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ title: 'REVISION_CONFLICT', status: 409 }), { status: 409 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            metadata: {
              id: 'save-1',
              saveName: 'Server Save',
              currentRevision: 4,
              updatedAt: '2026-12-24T12:00:00Z',
            },
            payloadJson: '{}',
          }),
          { status: 200 },
        ),
      );

    const res = await cloudSyncService.saveToServerWithConflictCheck({
      userId: 'u1',
      existingSaveId: 'save-1',
      expectedRevision: 2,
      saveName: 'Local Save',
      slotKey: 'slot-1',
      gameState: state,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.conflict?.localRevision).toBe(2);
      expect(res.conflict?.serverRevision).toBe(4);
    }
  });

  it('adapts GameState to GraphPayloadDto and falls back to LOCAL TYPESCRIPT when offline', async () => {
    const engine = new LocalSimulationEngine();
    engine.initializeFromBundle(createMissionBundle('operation-rising-waters', 1.0));
    const state = engine.getState();

    const dto = adaptGameStateToGraphDto(state);
    expect(dto).not.toBeNull();
    expect(dto!.nodes.length).toBe(36);

    globalThis.fetch = vi.fn().mockRejectedValueOnce(new TypeError('offline'));
    const outcome = await optimizeRouteWithFallback({
      state,
      sourceNodeId: 'N_0_0',
      targetNodeId: 'N_5_5',
      vehicleType: 'AMBULANCE',
      preferJava: true,
      allowLocalFallback: true,
    });

    expect(outcome.source).toBe('LOCAL TYPESCRIPT');
    expect(outcome.reachable).toBe(true);
  });
});
