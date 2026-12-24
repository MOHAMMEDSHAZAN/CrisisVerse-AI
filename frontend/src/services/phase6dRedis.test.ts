import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest, clearRateLimitCooldownsForTest } from '@/api/apiClient';

describe('Phase 6D Rate Limit (429) & Degradation (503) Handling', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    clearRateLimitCooldownsForTest();
    vi.restoreAllMocks();
  });

  it('parses HTTP 429 Retry-After header and enforces client cooldown without tight retries', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          title: 'RATE_LIMIT_EXCEEDED',
          status: 429,
          detail: 'Rate limit exceeded for AUTH_LOGIN. Retry after 8 seconds.',
          retryAfterSeconds: 8,
        }),
        {
          status: 429,
          headers: { 'Content-Type': 'application/problem+json', 'Retry-After': '8' },
        },
      ),
    );
    globalThis.fetch = fetchMock;

    let caught: ApiError | null = null;
    try {
      await apiRequest('/auth/login', { method: 'POST', body: {}, skipAuth: true });
    } catch (err) {
      caught = err as ApiError;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect(caught?.status).toBe(429);
    expect(caught?.retryAfterSeconds).toBe(8);

    // Second immediate call should trip client-side cooldown without calling fetch again
    await expect(
      apiRequest('/auth/login', { method: 'POST', body: {}, skipAuth: true }),
    ).rejects.toMatchObject({ status: 429, title: 'RATE_LIMIT_COOLDOWN' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('parses HTTP 503 security dependency unavailable cleanly', async () => {
    globalThis.fetch = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          title: 'SECURITY_DEPENDENCY_UNAVAILABLE',
          status: 503,
          detail: 'Distributed security rate limiter is temporarily unavailable.',
        }),
        {
          status: 503,
          headers: { 'Content-Type': 'application/problem+json', 'Retry-After': '5' },
        },
      ),
    );

    await expect(
      apiRequest('/auth/login', { method: 'POST', body: {}, skipAuth: true }),
    ).rejects.toMatchObject({
      status: 503,
      title: 'SECURITY_DEPENDENCY_UNAVAILABLE',
      retryAfterSeconds: 5,
    });
  });

  it('retrieves safe infrastructure status when backend is online', async () => {
    globalThis.fetch = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          backendStatus: 'UP',
          databaseProduct: 'H2',
          spatialAvailable: false,
          cacheMode: 'DISABLED_CACHE',
          rateLimiterMode: 'LOCAL_MEMORY',
          timestamp: '2026-12-24T18:00:00Z',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const res = await apiRequest<{ cacheMode: string; rateLimiterMode: string }>(
      '/infrastructure/status',
      { skipAuth: true },
    );
    expect(res.data.cacheMode).toBe('DISABLED_CACHE');
    expect(res.data.rateLimiterMode).toBe('LOCAL_MEMORY');
  });
});
