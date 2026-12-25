import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, clearCachedCsrfToken } from '@/api/apiClient';

describe('Phase 6G Authentication & CSRF Retry Security Regressions', () => {
  afterEach(() => {
    clearCachedCsrfToken();
    vi.restoreAllMocks();
  });

  it('retries at most once on CSRF 403 for /auth/refresh and succeeds with fresh token', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ headerName: 'X-XSRF-TOKEN', token: 'stale-csrf' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ title: 'FORBIDDEN', status: 403, detail: 'Insufficient permissions.' }),
          {
            status: 403,
            headers: { 'Content-Type': 'application/problem+json' },
          },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ headerName: 'X-XSRF-TOKEN', token: 'fresh-csrf' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ accessToken: 'jwt-2', expiresInSec: 900, user: { id: 'u1' } }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      );

    const res = await apiRequest<{ accessToken: string }>('/auth/refresh', {
      method: 'POST',
      includeCredentials: true,
      requiresCsrf: true,
      skipAuth: true,
      retryOnUnauthorized: false,
    });

    expect(res.data.accessToken).toBe('jwt-2');
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('never enters an infinite retry loop when CSRF 403 persists', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/csrf')) {
        return new Response(JSON.stringify({ headerName: 'X-XSRF-TOKEN', token: 'tok' }), {
          status: 200,
        });
      }
      return new Response(
        JSON.stringify({ title: 'FORBIDDEN', status: 403, detail: 'Insufficient permissions.' }),
        {
          status: 403,
        },
      );
    });

    await expect(
      apiRequest('/auth/logout', {
        method: 'POST',
        includeCredentials: true,
        requiresCsrf: true,
        skipAuth: true,
        retryOnUnauthorized: false,
      }),
    ).rejects.toThrow();

    // 1st attempt (csrf + post) + 1 retry (csrf + post) = 4 calls total
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('does not retry 403 for non-auth endpoints or ACCOUNT_DISABLED', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ headerName: 'X-XSRF-TOKEN', token: 'tok' }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ title: 'ACCOUNT_DISABLED', status: 403, detail: 'Account disabled.' }),
          {
            status: 403,
          },
        ),
      );

    await expect(
      apiRequest('/auth/refresh', {
        method: 'POST',
        includeCredentials: true,
        requiresCsrf: true,
        skipAuth: true,
        retryOnUnauthorized: false,
      }),
    ).rejects.toThrow('Account disabled.');

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
