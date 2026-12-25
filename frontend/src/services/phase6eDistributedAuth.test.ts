import { afterEach, describe, expect, it, vi } from 'vitest';
import { authService } from '@/auth/authService';
import { useAuthStore } from '@/store/useAuthStore';

describe('Phase 6E Distributed Auth & Session Management', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    useAuthStore.getState().continueAsGuest();
    vi.restoreAllMocks();
  });

  it('lists sessions, revokes individual/other/all sessions, and sends Bearer on logout', async () => {
    const fetchMock = vi
      .fn()
      // 1. login
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            accessToken: 'jwt-6e-token',
            expiresInSec: 900,
            user: {
              id: 'u-1',
              username: 'cmdr1',
              email: 'cmdr1@example.test',
              displayName: 'Commander 1',
              role: 'PLAYER',
              status: 'ACTIVE',
              createdAt: '2026-12-24T18:00:00Z',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      // 2. listSessions
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            content: [
              {
                id: 'sess-1',
                current: true,
                deviceLabel: 'Windows Desktop',
                browserInfo: 'Chromium / Chrome',
                status: 'ACTIVE',
                createdAt: '2026-12-24T18:00:00Z',
                lastActivityAt: '2026-12-24T18:01:00Z',
                expiresAt: '2026-12-31T18:00:00Z',
              },
            ],
            totalElements: 1,
            totalPages: 1,
            number: 0,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      // 3. revokeOtherSessions
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ revokedCount: 1, message: 'Revoked 1' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      // 4. csrf for logout
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ headerName: 'X-XSRF-TOKEN', token: 'csrf-1' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      // 5. logout
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    globalThis.fetch = fetchMock;

    const ok = await useAuthStore.getState().login({
      usernameOrEmail: 'cmdr1',
      password: 'Password!123',
    });
    expect(ok).toBe(true);

    const sessions = await authService.listSessions();
    expect(sessions.content).toHaveLength(1);
    expect(sessions.content[0]?.current).toBe(true);

    const rev = await authService.revokeOtherSessions();
    expect(rev.revokedCount).toBe(1);

    await useAuthStore.getState().logout();
    expect(useAuthStore.getState().mode).toBe('GUEST');
    expect(useAuthStore.getState().accessToken).toBeNull();

    // Verify logout sent Authorization header so backend can revoke jti immediately
    const logoutCall = fetchMock.mock.calls[4];
    const logoutHeaders = logoutCall?.[1]?.headers as Record<string, string>;
    expect(logoutHeaders?.Authorization).toBe('Bearer jwt-6e-token');
  });

  it('prevents late restoreSession responses from overriding an explicit logout (epoch guard)', async () => {
    let resolveRefresh!: (val: Response) => void;
    globalThis.fetch = vi.fn().mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolveRefresh = resolve;
        }),
    );

    const restorePromise = useAuthStore.getState().restoreSession();
    // User explicitly switches to guest / logs out before refresh finishes
    useAuthStore.getState().continueAsGuest();

    resolveRefresh(
      new Response(
        JSON.stringify({
          accessToken: 'stale-jwt',
          expiresInSec: 900,
          user: {
            id: 'u-old',
            username: 'old',
            email: 'old@example.test',
            displayName: 'Old',
            role: 'PLAYER',
            status: 'ACTIVE',
            createdAt: '2026-12-24T18:00:00Z',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const restored = await restorePromise;
    expect(restored).toBe(false);
    expect(useAuthStore.getState().mode).toBe('GUEST');
    expect(useAuthStore.getState().accessToken).toBeNull();
  });
});
