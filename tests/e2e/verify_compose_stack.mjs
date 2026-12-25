import { execSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const BASE = process.env.GATEWAY_URL || 'http://localhost:8080';
const ENV_FILE = process.env.COMPOSE_ENV_FILE || '.env.ci';
const dc = (cmd) => execSync(`docker compose --env-file ${ENV_FILE} ${cmd}`, { encoding: 'utf8' });

/**
 * Minimal standards-compliant CookieJar for Node.js fetch() across multiple Set-Cookie headers.
 * Tracks cookie name, value, path, and expiration/deletion per isolated user session.
 */
class CookieJar {
  constructor() {
    this.cookies = new Map();
  }

  capture(headers) {
    const rawList = typeof headers.getSetCookie === 'function'
      ? headers.getSetCookie()
      : (headers.get('set-cookie') ? [headers.get('set-cookie')] : []);
    for (const raw of rawList) {
      if (!raw) continue;
      const parts = raw.split(';').map((p) => p.trim());
      const [nv, ...attrs] = parts;
      const eqIdx = nv.indexOf('=');
      if (eqIdx <= 0) continue;
      const name = nv.slice(0, eqIdx).trim();
      const value = nv.slice(eqIdx + 1).trim();
      let path = '/';
      let maxAge = null;
      let expiresMs = null;
      for (const attr of attrs) {
        const [ak, ...avParts] = attr.split('=');
        const key = ak.trim().toLowerCase();
        const val = avParts.join('=').trim();
        if (key === 'path' && val) path = val;
        if (key === 'max-age') maxAge = Number(val);
        if (key === 'expires') {
          const parsed = Date.parse(val);
          if (!Number.isNaN(parsed)) expiresMs = parsed;
        }
      }
      const key = `${name}::${path}`;
      if ((maxAge !== null && maxAge <= 0) || (expiresMs !== null && expiresMs <= Date.now()) || value === '') {
        this.cookies.delete(key);
      } else {
        this.cookies.set(key, { name, value, path });
      }
    }
  }

  has(name) {
    for (const entry of this.cookies.values()) {
      if (entry.name === name) return true;
    }
    return false;
  }

  get(name) {
    for (const entry of this.cookies.values()) {
      if (entry.name === name) return entry.value;
    }
    return null;
  }

  headerFor(pathname) {
    const pairs = [];
    for (const entry of this.cookies.values()) {
      if (pathname.startsWith(entry.path)) {
        pairs.push(`${entry.name}=${entry.value}`);
      }
    }
    return pairs.join('; ');
  }
}

async function req(path, opts = {}, jar = null) {
  const headers = { ...(opts.headers || {}) };
  if (jar && !headers.Cookie && !headers.cookie) {
    const cookieHeader = jar.headerFor(path.split('?')[0]);
    if (cookieHeader) headers.Cookie = cookieHeader;
  }
  const res = await fetch(`${BASE}${path}`, { ...opts, headers });
  if (jar) jar.capture(res.headers);
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {}
  return { status: res.status, headers: res.headers, text, json };
}

function logSanitizedDiagnostics(method, path, expectedStatus, res, jar, csrfHeaderToken) {
  if (res.status === expectedStatus) return;
  const xsrfCookieVal = jar?.get('XSRF-TOKEN') || null;
  console.error('HTTP_ASSERTION_DIAGNOSTICS:', JSON.stringify({
    method,
    path,
    expectedStatus,
    actualStatus: res.status,
    correlationId: res.headers.get('x-correlation-id') || null,
    hasRefreshCookie: jar ? jar.has('cv_refresh_token') : false,
    hasXsrfCookie: jar ? jar.has('XSRF-TOKEN') : false,
    hasCsrfHeader: Boolean(csrfHeaderToken),
    csrfCookieMatchesHeader: Boolean(xsrfCookieVal && csrfHeaderToken && xsrfCookieVal === csrfHeaderToken),
    bodyPreview: res.text ? res.text.slice(0, 300) : '',
  }));
}

function percentile(sorted, p) {
  const idx = Math.min(sorted.length - 1, Math.ceil(sorted.length * p) - 1);
  return Number(sorted[Math.max(0, idx)].toFixed(3));
}

async function bench(label, conc, total, fn) {
  const latencies = [];
  let errors = 0;
  const wall0 = performance.now();
  let nextIdx = 0;
  const workers = Array.from({ length: conc }, async () => {
    while (true) {
      const i = nextIdx++;
      if (i >= total) break;
      const t0 = performance.now();
      try {
        await fn(i);
      } catch {
        errors++;
      }
      latencies.push(performance.now() - t0);
    }
  });
  await Promise.all(workers);
  const wallSec = (performance.now() - wall0) / 1000;
  latencies.sort((a, b) => a - b);
  return {
    label,
    concurrency: conc,
    requests: total,
    medianMs: percentile(latencies, 0.5),
    p95Ms: percentile(latencies, 0.95),
    p99Ms: percentile(latencies, 0.99),
    rps: Number((total / wallSec).toFixed(1)),
    errors,
  };
}

async function main() {
  console.log('=== 1. Independent Container & Actuator Block Verification ===');
  const idA = dc('exec -T backend-a hostname').trim();
  const idB = dc('exec -T backend-b hostname').trim();
  assert.notEqual(idA, idB, 'backend-a and backend-b must have distinct container IDs');
  const actDirect = await req('/actuator/health');
  assert.equal(actDirect.status, 403, 'Nginx must block /actuator/* externally');
  console.log(`PASS: Distinct container IDs (${idA} vs ${idB}) and /actuator/* blocked (403)`);

  console.log('=== 2. Same-Origin Auth, PostGIS, Cloud Save & Cross-Container Verification ===');
  const jar = new CookieJar();
  const suffix = Math.random().toString(36).slice(2, 10);
  const reg = await req('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: `dkr_${suffix}`,
      email: `dkr_${suffix}@example.test`,
      displayName: 'Docker Tester',
      password: 'Phase6F_Docker!123',
    }),
  }, jar);
  assert.equal(reg.status, 201);
  let token = reg.json.accessToken;
  assert.ok(jar.has('cv_refresh_token'), 'Refresh cookie must be set via gateway');

  const infra = await req('/api/v1/infrastructure/status');
  assert.equal(infra.status, 200);
  assert.equal(infra.json.spatialAvailable, true);
  assert.equal(infra.json.cacheMode, 'REDIS_DISTRIBUTED');
  assert.equal(infra.json.rateLimiterMode, 'REDIS_DISTRIBUTED');

  // PostGIS nearby query
  const nearby = await req('/api/v1/spatial/facilities/nearby?datasetId=synth-city-v1&lon=77.59&lat=12.97&radiusMeters=2500', {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(nearby.status, 200);
  assert.ok(nearby.json.length >= 3);

  // Phase 7A AI Engine bridge check over internal data_net
  const aiStatus = await req('/api/v1/ai/status', {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(aiStatus.status, 200);
  assert.equal(aiStatus.json.enabled, true);
  assert.equal(aiStatus.json.remoteHealthy, true);
  assert.equal(aiStatus.json.circuitState, 'CLOSED');

  const aiRec = await req('/api/v1/ai/recommend', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'X-Correlation-Id': 'compose-ai-check-1',
    },
    body: JSON.stringify({
      schemaVersion: '1.0',
      missionId: 'operation-rising-waters',
      tick: 12,
      seed: 4201,
      units: [{ id: 'u-1', unitType: 'RESCUE_BOAT', status: 'IDLE', x: 10, y: 20, fuelOrEnergy: 0.9 }],
      hazards: [{ id: 'h-1', disasterType: 'FLOOD', severity: 0.9, x: 25, y: 30, civiliansAtRisk: 45 }],
      shelters: [{ id: 's-1', availableCapacity: 100, x: 80, y: 90 }],
      validActionMask: [
        { actionId: 'a-hold', actionType: 'HOLD', unitId: 'u-1', targetId: 'u-1', permitted: true },
        { actionId: 'a-disp', actionType: 'DISPATCH_UNIT', unitId: 'u-1', targetId: 'h-1', permitted: true },
      ],
    }),
  });
  assert.equal(aiRec.status, 200);
  assert.equal(aiRec.json.source, 'PYTHON_AI_ENGINE', `Unexpected AI response: ${JSON.stringify(aiRec.json)}`);
  assert.equal(aiRec.json.fallbackUsed, false);
  assert.equal(aiRec.json.recommendationType, 'HEURISTIC_BASELINE');
  assert.equal(aiRec.json.isTrainedModel, false);
  assert.equal(aiRec.json.actionId, 'a-disp');

  // Cloud save creation
  const sampleSavePayload = (tick) =>
    JSON.stringify({
      version: 3,
      savedAtIso: '2026-12-25T06:00:00Z',
      gameState: {
        scenarioId: 'operation-rising-waters',
        scenarioTitle: 'Operation Rising Waters',
        phase: 'ACTIVE',
        tickCount: tick,
        seed: 4201,
        units: [],
        hazards: [],
        shelters: [],
        metrics: { elapsedSeconds: 15.0 },
      },
    });

  const saveRes = await req('/api/v1/saves', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      saveName: 'Docker Persistence Check',
      slotType: 'MANUAL',
      slotKey: 'docker-slot-1',
      engineVersion: '4.0.0',
      schemaVersion: 3,
      payloadJson: sampleSavePayload(42),
    }),
  });
  assert.equal(saveRes.status, 201);
  const saveId = saveRes.json.id;

  // Concurrent save updates (optimistic locking / ETag)
  const etag = saveRes.headers.get('etag');
  const concSaves = await Promise.all(
    [1, 2, 3, 4].map((n) =>
      req(`/api/v1/saves/${saveId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'If-Match': etag,
        },
        body: JSON.stringify({
          saveName: `Conc ${n}`,
          engineVersion: '4.0.0',
          schemaVersion: 3,
          payloadJson: sampleSavePayload(50 + n),
        }),
      }),
    ),
  );
  const okCount = concSaves.filter((r) => r.status === 200).length;
  const conflictCount = concSaves.filter((r) => r.status === 409 || r.status === 412).length;
  assert.equal(okCount, 1, 'Exactly one concurrent ETag save update should succeed');
  assert.equal(conflictCount, 3, 'Three concurrent stale ETag updates must conflict');
  console.log(`PASS: Concurrent ETag updates (200=${okCount}, 409/412=${conflictCount})`);

  console.log('=== 3. Nginx Load Balancing & Benchmarks (2 Backends vs 1 Backend) ===');
  const benchResults = [];
  for (const c of [1, 5, 10, 25]) {
    benchResults.push(
      await bench('2-backends-auth-me', c, c * 10, async () => {
        const r = await fetch(`${BASE}/api/v1/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
        if (r.status !== 200) throw new Error(`status ${r.status}`);
      }),
    );
  }
  const logsA = dc('logs --tail=200 backend-a');
  const logsB = dc('logs --tail=200 backend-b');
  assert.ok(logsA.includes('/api/v1/auth/me') && logsB.includes('/api/v1/auth/me'), 'Both backends must handle /api/v1/auth/me');
  console.log('PASS: Nginx distributed requests across backend-a and backend-b');

  // Stop backend-a -> verify backend-b continues serving & benchmark 1 backend
  dc('stop backend-a');
  const bOnlyRes = await req('/api/v1/auth/me', { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(bOnlyRes.status, 200, 'backend-b must keep serving when backend-a stops');
  for (const c of [1, 5, 10, 25]) {
    benchResults.push(
      await bench('1-backend-auth-me', c, c * 10, async () => {
        const r = await fetch(`${BASE}/api/v1/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
        if (r.status !== 200) throw new Error(`status ${r.status}`);
      }),
    );
  }
  dc('up -d --wait backend-a');

  console.log('=== 4. Persistence Across Container Restarts & CSRF/Session Lifecycle ===');
  dc('restart postgres-postgis backend-a backend-b');
  for (let i = 0; i < 30; i++) {
    try {
      const h = await req('/api/v1/health');
      if (h.status === 200) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 2000));
  }
  const persistedSave = await req(`/api/v1/saves/${saveId}`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(persistedSave.status, 200, 'Saved game must persist across PostgreSQL & backend restarts');

  // CSRF negative checks & token refresh rotation
  const missingCsrfLogout = await req('/api/v1/auth/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }, jar);
  logSanitizedDiagnostics('POST', '/api/v1/auth/logout', 403, missingCsrfLogout, jar, null);
  assert.equal(missingCsrfLogout.status, 403, 'Logout without CSRF token must be rejected');

  const csrfRes = await req('/api/v1/auth/csrf', {}, jar);
  assert.equal(csrfRes.status, 200);
  const csrfToken = csrfRes.json.token;

  const wrongCsrfLogout = await req('/api/v1/auth/logout', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'X-XSRF-TOKEN': 'invalid-csrf-token',
    },
  }, jar);
  logSanitizedDiagnostics('POST', '/api/v1/auth/logout', 403, wrongCsrfLogout, jar, 'invalid-csrf-token');
  assert.equal(wrongCsrfLogout.status, 403, 'Logout with mismatched CSRF token must be rejected');

  // Refresh rotation with valid CSRF
  const refreshRes = await req('/api/v1/auth/refresh', {
    method: 'POST',
    headers: { 'X-XSRF-TOKEN': csrfToken },
  }, jar);
  logSanitizedDiagnostics('POST', '/api/v1/auth/refresh', 200, refreshRes, jar, csrfToken);
  assert.equal(refreshRes.status, 200, 'Refresh with valid CSRF and cv_refresh_token must succeed');
  token = refreshRes.json.accessToken;

  // Fetch fresh CSRF token before logout and revoke session
  const csrfForLogout = await req('/api/v1/auth/csrf', {}, jar);
  assert.equal(csrfForLogout.status, 200);
  const logoutCsrf = csrfForLogout.json.token;
  const logoutRes = await req('/api/v1/auth/logout', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'X-XSRF-TOKEN': logoutCsrf,
    },
  }, jar);
  logSanitizedDiagnostics('POST', '/api/v1/auth/logout', 204, logoutRes, jar, logoutCsrf);
  assert.equal(logoutRes.status, 204);
  assert.equal(jar.has('cv_refresh_token'), false, 'Logout must clear cv_refresh_token cookie');

  const afterLogout = await req('/api/v1/auth/me', { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(afterLogout.status, 401, 'Revoked token must return 401');

  console.log('=== 5. Infrastructure Failure Recovery (Cache Redis & Security Redis) ===');
  dc('stop redis-cache');
  const missionsFallback = await req('/api/v1/campaign/missions');
  assert.equal(missionsFallback.status, 200, 'Campaign missions must fall back to DB when redis-cache stops');
  dc('start redis-cache');

  dc('stop redis-security');
  const secOutage = await req('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ usernameOrEmail: `dkr_${suffix}`, password: 'Phase6F_Docker!123' }),
  });
  assert.equal(secOutage.status, 503, 'Auth must fail-closed (503) when redis-security stops');
  dc('start redis-security');
  for (let i = 0; i < 15; i++) {
    const h = await req('/api/v1/infrastructure/status');
    if (h.status === 200 && h.json.rateLimiterMode === 'REDIS_DISTRIBUTED') break;
    await new Promise((r) => setTimeout(r, 1000));
  }

  fs.mkdirSync('artifacts', { recursive: true });
  fs.writeFileSync('artifacts/docker_benchmarks.json', JSON.stringify(benchResults, null, 2));
  console.log('DOCKER_BENCHMARKS_JSON=' + JSON.stringify(benchResults));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
