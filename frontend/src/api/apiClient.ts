import { env } from '@/config/env';

export interface ProblemDetailPayload {
  title?: string;
  status?: number;
  detail?: string;
  correlationId?: string;
  retryAfterSeconds?: number;
  errors?: Record<string, string>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly title: string;
  readonly detail: string;
  readonly correlationId?: string;
  readonly retryAfterSeconds?: number;
  readonly fieldErrors?: Record<string, string>;
  readonly isNetworkError: boolean;
  readonly isTimeout: boolean;

  constructor(opts: {
    status: number;
    title: string;
    detail: string;
    correlationId?: string;
    retryAfterSeconds?: number;
    fieldErrors?: Record<string, string>;
    isNetworkError?: boolean;
    isTimeout?: boolean;
  }) {
    super(opts.detail || opts.title);
    this.name = 'ApiError';
    this.status = opts.status;
    this.title = opts.title;
    this.detail = opts.detail;
    this.correlationId = opts.correlationId;
    this.retryAfterSeconds = opts.retryAfterSeconds;
    this.fieldErrors = opts.fieldErrors;
    this.isNetworkError = Boolean(opts.isNetworkError);
    this.isTimeout = Boolean(opts.isTimeout);
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  ifMatch?: string;
  idempotencyKey?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
  includeCredentials?: boolean;
  requiresCsrf?: boolean;
  retryOnCsrfForbidden?: boolean;
  skipAuth?: boolean;
  retryOnUnauthorized?: boolean;
}

export interface ApiResponse<T> {
  data: T;
  status: number;
  etag: string | null;
  correlationId: string | null;
}

interface TokenProvider {
  getAccessToken: () => string | null;
  refreshAccessToken: () => Promise<string | null>;
  onSessionExpired: () => void;
}

let tokenProvider: TokenProvider | null = null;
let cachedCsrfToken: { headerName: string; token: string } | null = null;
let singleFlightRefresh: Promise<string | null> | null = null;
const rateLimitCooldownUntil = new Map<string, number>();

export function clearRateLimitCooldownsForTest(): void {
  rateLimitCooldownUntil.clear();
}

export function registerTokenProvider(provider: TokenProvider): void {
  tokenProvider = provider;
}

export function clearCachedCsrfToken(): void {
  cachedCsrfToken = null;
}

function generateCorrelationId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `cv-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

async function fetchCsrfToken(
  baseUrl: string,
): Promise<{ headerName: string; token: string } | null> {
  try {
    const res = await fetch(`${baseUrl}/auth/csrf`, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { headerName?: string; token?: string };
    if (data.headerName && data.token) {
      cachedCsrfToken = { headerName: data.headerName, token: data.token };
      return cachedCsrfToken;
    }
    return null;
  } catch {
    return null;
  }
}

export async function runSingleFlightRefresh(
  fn: () => Promise<string | null>,
): Promise<string | null> {
  if (!singleFlightRefresh) {
    singleFlightRefresh = fn().finally(() => {
      singleFlightRefresh = null;
    });
  }
  return singleFlightRefresh;
}

function isIdempotentMethod(method: string, idempotencyKey?: string): boolean {
  if (method === 'GET' || method === 'PUT' || method === 'DELETE') return true;
  return Boolean(idempotencyKey);
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<ApiResponse<T>> {
  const baseUrl = env.apiBaseUrl.replace(/\/$/, '');
  const url = path.startsWith('http')
    ? path
    : `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
  const method = options.method ?? 'GET';
  const timeoutMs = options.timeoutMs ?? 12_000;
  const correlationId = generateCorrelationId();

  const headers: Record<string, string> = {
    'X-Correlation-Id': correlationId,
    ...(options.headers ?? {}),
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.ifMatch) {
    headers['If-Match'] = options.ifMatch;
  }
  if (options.idempotencyKey) {
    headers['Idempotency-Key'] = options.idempotencyKey;
  }

  if (!options.skipAuth && tokenProvider) {
    const token = tokenProvider.getAccessToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  if (options.requiresCsrf) {
    const csrf = cachedCsrfToken ?? (await fetchCsrfToken(baseUrl));
    if (csrf) {
      headers[csrf.headerName] = csrf.token;
    }
  }

  const controller = new AbortController();
  const cooldownKey = `${method}:${path.split('?')[0]}`;
  const cooldownUntil = rateLimitCooldownUntil.get(cooldownKey);
  if (cooldownUntil && Date.now() < cooldownUntil) {
    const remainingSec = Math.max(1, Math.ceil((cooldownUntil - Date.now()) / 1000));
    throw new ApiError({
      status: 429,
      title: 'RATE_LIMIT_COOLDOWN',
      detail: `Rate limit active. Please retry in ${remainingSec}s.`,
      correlationId,
      retryAfterSeconds: remainingSec,
    });
  }
  const timeoutId = setTimeout(() => controller.abort('TIMEOUT'), timeoutMs);
  const onExternalAbort = () => controller.abort('EXTERNAL_ABORT');
  options.signal?.addEventListener('abort', onExternalAbort, { once: true });

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      credentials: options.includeCredentials ? 'include' : 'same-origin',
      signal: controller.signal,
    });
  } catch {
    clearTimeout(timeoutId);
    options.signal?.removeEventListener('abort', onExternalAbort);
    const isTimeout = controller.signal.aborted && controller.signal.reason === 'TIMEOUT';
    if (options.signal?.aborted) {
      throw new ApiError({
        status: 0,
        title: 'REQUEST_ABORTED',
        detail: 'Request was cancelled.',
        correlationId,
        isNetworkError: true,
      });
    }
    throw new ApiError({
      status: 0,
      title: isTimeout ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR',
      detail: isTimeout
        ? `Request timed out after ${timeoutMs} ms.`
        : 'Unable to reach the CrisisVerse backend server.',
      correlationId,
      isNetworkError: true,
      isTimeout,
    });
  } finally {
    clearTimeout(timeoutId);
    options.signal?.removeEventListener('abort', onExternalAbort);
  }

  // Single-flight 401 refresh + safe retry (only once and only for idempotent or Idempotency-Key requests)
  if (
    response.status === 401 &&
    !options.skipAuth &&
    options.retryOnUnauthorized !== false &&
    tokenProvider &&
    isIdempotentMethod(method, options.idempotencyKey)
  ) {
    const refreshedToken = await runSingleFlightRefresh(() => tokenProvider!.refreshAccessToken());
    if (refreshedToken) {
      return apiRequest<T>(path, { ...options, retryOnUnauthorized: false });
    }
    tokenProvider.onSessionExpired();
  }

  const etag = response.headers.get('ETag');
  const respCorrelationId = response.headers.get('X-Correlation-Id') ?? correlationId;

  if (!response.ok) {
    let problem: ProblemDetailPayload = {};
    try {
      const text = await response.text();
      if (text) {
        problem = JSON.parse(text) as ProblemDetailPayload;
      }
    } catch {
      // Ignore unparseable error body
    }
    const isCsrfAuthEndpoint = path === '/auth/refresh' || path === '/auth/logout';
    if (options.requiresCsrf && response.status === 403) {
      clearCachedCsrfToken();
      if (
        isCsrfAuthEndpoint &&
        options.retryOnCsrfForbidden !== false &&
        problem.title !== 'ACCOUNT_DISABLED'
      ) {
        return apiRequest<T>(path, { ...options, retryOnCsrfForbidden: false });
      }
    }
    const retryAfterHeader = response.headers.get('Retry-After');
    const parsedRetryAfter = retryAfterHeader ? Number.parseInt(retryAfterHeader, 10) : NaN;
    const retryAfterSeconds = Number.isFinite(parsedRetryAfter)
      ? Math.max(1, parsedRetryAfter)
      : problem.retryAfterSeconds;

    if (response.status === 429 && retryAfterSeconds) {
      rateLimitCooldownUntil.set(
        `${method}:${path.split('?')[0]}`,
        Date.now() + Math.min(retryAfterSeconds, 120) * 1000,
      );
    }

    const fallbackDetail =
      response.status === 429
        ? `Too many requests. Please wait ${retryAfterSeconds ?? 5}s before retrying.`
        : response.status === 503
          ? 'Backend service is temporarily degraded or unavailable. Offline simulation remains active.'
          : response.statusText || 'Request failed.';

    throw new ApiError({
      status: response.status,
      title: problem.title ?? `HTTP_${response.status}`,
      detail: problem.detail ?? fallbackDetail,
      correlationId: problem.correlationId ?? respCorrelationId,
      retryAfterSeconds,
      fieldErrors: problem.errors,
    });
  }

  if (response.status === 204) {
    return { data: undefined as T, status: 204, etag, correlationId: respCorrelationId };
  }

  const text = await response.text();
  const data = (text ? JSON.parse(text) : undefined) as T;
  return { data, status: response.status, etag, correlationId: respCorrelationId };
}
