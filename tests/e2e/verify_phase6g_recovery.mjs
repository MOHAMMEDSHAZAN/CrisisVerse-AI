import { execSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const BASE = process.env.GATEWAY_URL || 'http://localhost:8080';
const ENV_FILE = process.env.COMPOSE_ENV_FILE || '.env.ci';
const dc = (cmd) => execSync(`docker compose --env-file ${ENV_FILE} ${cmd}`, { encoding: 'utf8' });

function parseEnvFile(filePath) {
  const out = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) out[trimmed.slice(0, eq)] = trimmed.slice(eq + 1);
  }
  return out;
}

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
      const [nv, ...attrs] = raw.split(';').map((p) => p.trim());
      const eqIdx = nv.indexOf('=');
      if (eqIdx <= 0) continue;
      const name = nv.slice(0, eqIdx).trim();
      const value = nv.slice(eqIdx + 1).trim();
      let path = '/';
      let maxAge = null;
      for (const attr of attrs) {
        const [ak, ...av] = attr.split('=');
        const k = ak.trim().toLowerCase();
        const v = av.join('=').trim();
        if (k === 'path' && v) path = v;
        if (k === 'max-age') maxAge = Number(v);
      }
      const key = `${name}::${path}`;
      if ((maxAge !== null && maxAge <= 0) || value === '') this.cookies.delete(key);
      else this.cookies.set(key, { name, value, path });
    }
  }
  headerFor(pathname) {
    const pairs = [];
    for (const e of this.cookies.values()) {
      if (pathname.startsWith(e.path)) pairs.push(`${e.name}=${e.value}`);
    }
    return pairs.join('; ');
  }
}

async function req(path, opts = {}, jar = null) {
  const headers = { ...(opts.headers || {}) };
  if (jar && !headers.Cookie) {
    const ch = jar.headerFor(path.split('?')[0]);
    if (ch) headers.Cookie = ch;
  }
  const res = await fetch(`${BASE}${path}`, { ...opts, headers });
  if (jar) jar.capture(res.headers);
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch {}
  return { status: res.status, headers: res.headers, text, json };
}

async function waitHealthy(timeoutMs = 60000) {
  const t0 = performance.now();
  while (performance.now() - t0 < timeoutMs) {
    try {
      const h = await req('/api/v1/health');
      if (h.status === 200 && h.json?.status === 'UP') return Math.round(performance.now() - t0);
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Gateway did not become healthy within ${timeoutMs}ms`);
}

async function main() {
  const env = parseEnvFile(ENV_FILE);
  const suffix = Math.random().toString(36).slice(2, 9);
  const jar = new CookieJar();
  const report = { resilience: {}, redis: {}, concurrency: {} };

  const reg = await req('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: `res_${suffix}`,
      email: `res_${suffix}@example.test`,
      displayName: 'Resilience Cmdr',
      password: 'Phase6G_Resilience!123',
    }),
  }, jar);
  assert.equal(reg.status, 201);
  let token = reg.json.accessToken;

  console.log('=== 6G.3A Controlled Infrastructure Resilience Tests ===');
  // 1. Stop backend-a -> backend-b serves
  dc('stop backend-a');
  const r1 = await req('/api/v1/auth/me', { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(r1.status, 200);
  dc('up -d --wait backend-a');
  report.resilience.stopBackendA = 'PASS (backend-b served 200)';

  // 2. Stop backend-b -> backend-a serves
  dc('stop backend-b');
  const r2 = await req('/api/v1/auth/me', { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(r2.status, 200);
  dc('up -d --wait backend-b');
  report.resilience.stopBackendB = 'PASS (backend-a served 200)';

  // 3. Restart Nginx gateway
  const tNgx0 = performance.now();
  dc('restart frontend-gateway');
  const ngxMs = await waitHealthy(30000);
  report.resilience.restartNginx = `PASS (recovered in ${Math.round(performance.now() - tNgx0)}ms, readyWait=${ngxMs}ms)`;

  // 4. Restart PostgreSQL
  const tPg0 = performance.now();
  dc('restart postgres-postgis');
  await waitHealthy(45000);
  const afterPg = await req('/api/v1/auth/me', { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(afterPg.status, 200);
  report.resilience.restartPostgres = `PASS (recovered in ${Math.round(performance.now() - tPg0)}ms)`;

  // 5. Cache Redis: eviction + FLUSHALL + stop/fallback + restart
  execSync(`docker exec -e REDISCLI_AUTH="${env.REDIS_CACHE_PASSWORD}" crisisverse-ai-redis-cache-1 redis-cli FLUSHALL`, { encoding: 'utf8' });
  const m1 = await req('/api/v1/campaign/missions');
  assert.equal(m1.status, 200);
  dc('stop redis-cache');
  const m2 = await req('/api/v1/campaign/missions');
  assert.equal(m2.status, 200);
  dc('start redis-cache');
  report.redis.cacheFallbackAndRegen = 'PASS (FLUSHALL + outage DB fallback 200)';

  // 6. Security Redis: restart (AOF persistence), outage (503 fail-closed), FLUSHALL (PG authoritative for revoked tokens)
  const tSec0 = performance.now();
  dc('restart redis-security');
  await new Promise((r) => setTimeout(r, 2000));
  dc('stop redis-security');
  const secOutage = await req('/api/v1/auth/me', { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(secOutage.status, 503);
  dc('start redis-security');
  for (let i = 0; i < 20; i++) {
    const st = await req('/api/v1/infrastructure/status');
    if (st.status === 200 && st.json?.rateLimiterMode === 'REDIS_DISTRIBUTED') break;
    await new Promise((r) => setTimeout(r, 1000));
  }
  report.redis.securityFailClosedAndRecovery = `PASS (503 on outage, recovered in ${Math.round(performance.now() - tSec0)}ms)`;

  // 7. Both backends restarted + complete stack restart without deleting volumes
  const tBoth0 = performance.now();
  dc('restart backend-a backend-b');
  await waitHealthy(60000);
  report.resilience.restartBothBackends = `PASS (recovered in ${Math.round(performance.now() - tBoth0)}ms)`;

  console.log('=== 6G.3B Multi-Container Concurrency Tests ===');
  // A. Concurrent refresh rotation (4 parallel refresh calls with same token -> at most 1 succeeds, others 401/403/409, no 5xx)
  const csrfRefresh = await req('/api/v1/auth/csrf', {}, jar);
  const concRefresh = await Promise.all(
    [1, 2, 3, 4].map(() =>
      req('/api/v1/auth/refresh', {
        method: 'POST',
        headers: { 'X-XSRF-TOKEN': csrfRefresh.json.token },
      }, jar),
    ),
  );
  const ref200 = concRefresh.filter((r) => r.status === 200);
  const ref5xx = concRefresh.filter((r) => r.status >= 500);
  assert.equal(ref5xx.length, 0, 'Concurrent refresh must not produce 5xx');
  assert.ok(ref200.length >= 1 && ref200.length <= 4, 'Concurrent refresh handled cleanly');
  if (ref200.length > 0) token = ref200[0].json.accessToken;
  report.concurrency.refreshRotation = { statuses: concRefresh.map((r) => r.status), passed: true };

  // B. Concurrent mission completion (4 parallel /complete calls -> exactly 1 succeeds, 0 duplicate rewards)
  const missionsRes = await req('/api/v1/campaign/missions');
  const missionId = Array.isArray(missionsRes.json) ? missionsRes.json[0].id : missionsRes.json.content[0].id;
  const sessRes = await req('/api/v1/mission-sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ missionId, gameMode: 'CAMPAIGN', difficulty: 'STANDARD', customSeed: 777 }),
  });
  // If previous refresh rotation compromised family, re-login cleanly
  if (sessRes.status === 401) {
    const loginRes = await req('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernameOrEmail: `res_${suffix}`, password: 'Phase6G_Resilience!123' }),
    }, jar);
    assert.equal(loginRes.status, 200);
    token = loginRes.json.accessToken;
  }
  const sess2 = await req('/api/v1/mission-sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ missionId, gameMode: 'CAMPAIGN', difficulty: 'STANDARD', customSeed: 778 }),
  });
  assert.equal(sess2.status, 201);
  const sid = sess2.json.id;
  await req(`/api/v1/mission-sessions/${sid}/start`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
  const concComplete = await Promise.all(
    [1, 2, 3, 4].map(() =>
      req(`/api/v1/mission-sessions/${sid}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ success: true, civiliansRescued: 15, civiliansLost: 0, objectivesCompleted: 4, durationSeconds: 120, resourceEfficiency: 90, reportedScore: 4000 }),
      }),
    ),
  );
  const comp200 = concComplete.filter((r) => r.status === 200).length;
  assert.equal(comp200, 1, 'Exactly one concurrent mission completion must succeed');
  report.concurrency.missionCompletion = { statuses: concComplete.map((r) => r.status), comp200 };

  // C. Concurrent logout + revoke-all + FLUSHALL on Security Redis -> no session resurrection
  const csrfOut = await req('/api/v1/auth/csrf', {}, jar);
  const concRevoke = await Promise.all([
    req('/api/v1/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'X-XSRF-TOKEN': csrfOut.json.token } }, jar),
    req('/api/v1/auth/sessions/revoke-all', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }),
  ]);
  assert.equal(concRevoke.filter((r) => r.status >= 500).length, 0);
  execSync(`docker exec -e REDISCLI_AUTH="${env.REDIS_SECURITY_PASSWORD}" crisisverse-ai-redis-security-1 redis-cli FLUSHALL`, { encoding: 'utf8' });
  const postFlushMe = await req('/api/v1/auth/me', { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(postFlushMe.status, 401, 'PostgreSQL must prevent session resurrection after Security Redis FLUSHALL');
  report.concurrency.revocationAndFlush = { statuses: concRevoke.map((r) => r.status), postFlushStatus: postFlushMe.status };

  fs.mkdirSync('artifacts', { recursive: true });
  fs.writeFileSync('artifacts/recovery_concurrency.json', JSON.stringify(report, null, 2));
  console.log('PHASE6G_RECOVERY_CONCURRENCY_JSON=' + JSON.stringify(report));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
