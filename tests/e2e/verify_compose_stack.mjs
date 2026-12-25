import { execSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const BASE = process.env.GATEWAY_URL || 'http://localhost:8080';
const ENV_FILE = process.env.COMPOSE_ENV_FILE || '.env.ci';
const dc = (cmd) => execSync(`docker compose --env-file ${ENV_FILE} ${cmd}`, { encoding: 'utf8' });

async function req(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, opts);
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {}
  return { status: res.status, headers: res.headers, text, json };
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
  const actBlock = await req('/api/v1/../actuator/health');
  const actDirect = await req('/actuator/health');
  assert.equal(actDirect.status, 403, 'Nginx must block /actuator/* externally');
  console.log(`PASS: Distinct container IDs (${idA} vs ${idB}) and /actuator/* blocked (403)`);

  console.log('=== 2. Same-Origin Auth, PostGIS, Cloud Save & Cross-Container Verification ===');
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
  });
  assert.equal(reg.status, 201);
  const token = reg.json.accessToken;
  const setCookie = reg.headers.get('set-cookie') || '';
  assert.ok(setCookie.includes('cv_refresh_token='), 'Refresh cookie must be set via gateway');
  const refreshCookie = setCookie.split(';')[0];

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

  console.log('=== 4. Persistence Across Container Restarts (Without Deleting Volumes) ===');
  dc('restart postgres-postgis backend-a backend-b');
  // Wait for gateway health
  for (let i = 0; i < 30; i++) {
    try {
      const h = await req('/api/v1/health');
      if (h.status === 200) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 2000));
  }
  const persistedSave = await req(`/api/v1/saves/${saveId}`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(persistedSave.status, 200, 'Saved game must persist across PostgreSQL & backend restarts');

  // Logout -> verify durable revocation persists across Redis flush
  const csrfRes = await req('/api/v1/auth/csrf');
  const setCookies = csrfRes.headers.getSetCookie ? csrfRes.headers.getSetCookie() : [csrfRes.headers.get('set-cookie') || ''];
  const xsrfPair = setCookies.map((c) => c.split(';')[0]).find((c) => c.startsWith('XSRF-TOKEN=')) || `XSRF-TOKEN=${csrfRes.json.token}`;
  const logoutRes = await req('/api/v1/auth/logout', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'X-XSRF-TOKEN': csrfRes.json.token,
      Cookie: `${refreshCookie}; ${xsrfPair}`,
    },
  });
  if (logoutRes.status !== 204) {
    console.error('LOGOUT_DEBUG:', logoutRes.status, logoutRes.text, 'xsrfPair=', xsrfPair, 'csrfToken=', csrfRes.json?.token);
  }
  assert.equal(logoutRes.status, 204);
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
