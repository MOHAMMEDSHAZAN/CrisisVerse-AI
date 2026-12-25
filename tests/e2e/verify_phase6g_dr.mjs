import { execSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const BASE = process.env.GATEWAY_URL || 'http://localhost:8080';
const ENV_FILE = process.env.COMPOSE_ENV_FILE || '.env.ci';
const PG_CONTAINER = 'crisisverse-ai-postgres-postgis-1';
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

async function req(baseUrl, path, opts = {}, jar = null) {
  const headers = { ...(opts.headers || {}) };
  if (jar && !headers.Cookie) {
    const ch = jar.headerFor(path.split('?')[0]);
    if (ch) headers.Cookie = ch;
  }
  const res = await fetch(`${baseUrl}${path}`, { ...opts, headers });
  if (jar) jar.capture(res.headers);
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch {}
  return { status: res.status, headers: res.headers, text, json };
}

function psqlScalar(env, db, sql) {
  return execSync(
    `docker exec -e PGPASSWORD="${env.POSTGRES_SUPERUSER_PASSWORD}" ${PG_CONTAINER} psql -U ${env.POSTGRES_SUPERUSER} -d ${db} -tAc "${sql.replace(/"/g, '\\"')}"`,
    { encoding: 'utf8' },
  ).trim();
}

async function main() {
  const env = parseEnvFile(ENV_FILE);
  const suffix = Math.random().toString(36).slice(2, 9);
  const jar1 = new CookieJar();
  const jar2 = new CookieJar();

  console.log('=== 6G.1 DR Drill: Populating Representative Synthetic Records ===');
  const u1Pass = 'Phase6G_Active!123';
  const reg1 = await req(BASE, '/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: `dr_act_${suffix}`,
      email: `dr_act_${suffix}@example.test`,
      displayName: 'DR Active Cmdr',
      password: u1Pass,
    }),
  }, jar1);
  assert.equal(reg1.status, 201);
  const token1 = reg1.json.accessToken;

  const reg2 = await req(BASE, '/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: `dr_rev_${suffix}`,
      email: `dr_rev_${suffix}@example.test`,
      displayName: 'DR Revoked Cmdr',
      password: 'Phase6G_Revoked!123',
    }),
  }, jar2);
  assert.equal(reg2.status, 201);
  const token2 = reg2.json.accessToken;

  // Revoke User 2 session so revoked_access_tokens & REVOKED auth_sessions exist in backup
  const csrf2 = await req(BASE, '/api/v1/auth/csrf', {}, jar2);
  assert.equal(csrf2.status, 200);
  const logout2 = await req(BASE, '/api/v1/auth/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token2}`, 'X-XSRF-TOKEN': csrf2.json.token },
  }, jar2);
  assert.equal(logout2.status, 204);

  // Mission session create -> start -> complete
  const missionsRes = await req(BASE, '/api/v1/campaign/missions');
  assert.equal(missionsRes.status, 200);
  const firstMissionId = Array.isArray(missionsRes.json) ? missionsRes.json[0].id : missionsRes.json.content[0].id;
  const startSess = await req(BASE, '/api/v1/mission-sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ missionId: firstMissionId, gameMode: 'CAMPAIGN', difficulty: 'STANDARD', customSeed: 4201 }),
  });
  assert.equal(startSess.status, 201);
  const sessionId = startSess.json.id;

  const beginSess = await req(BASE, `/api/v1/mission-sessions/${sessionId}/start`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert.equal(beginSess.status, 200);

  const compSess = await req(BASE, `/api/v1/mission-sessions/${sessionId}/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      success: true,
      civiliansRescued: 18,
      civiliansLost: 1,
      objectivesCompleted: 4,
      durationSeconds: 180.5,
      resourceEfficiency: 88,
      reportedScore: 4200,
    }),
  });
  assert.equal(compSess.status, 200);

  // Save & Update (populates saved_games + save_game_versions)
  const savePayload = (tick) => JSON.stringify({
    version: 3,
    savedAtIso: '2026-12-25T10:00:00Z',
    gameState: { scenarioId: 'operation-rising-waters', scenarioTitle: 'Operation Rising Waters', phase: 'ACTIVE', tickCount: tick, seed: 4201, units: [], hazards: [], shelters: [], metrics: { elapsedSeconds: 30 } },
  });
  const saveCreate = await req(BASE, '/api/v1/saves', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ saveName: 'DR Save', slotType: 'MANUAL', slotKey: 'dr-slot-1', missionSessionId: sessionId, engineVersion: '4.0.0', schemaVersion: 3, payloadJson: savePayload(40) }),
  });
  assert.equal(saveCreate.status, 201);
  const saveId = saveCreate.json.id;
  const saveUpdate = await req(BASE, `/api/v1/saves/${saveId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}`, 'If-Match': saveCreate.headers.get('etag') },
    body: JSON.stringify({ saveName: 'DR Save v2', engineVersion: '4.0.0', schemaVersion: 3, payloadJson: savePayload(80) }),
  });
  assert.equal(saveUpdate.status, 200);

  // Replay + Checkpoint (populates replay_recordings + replay_checkpoints)
  const replayPayload = JSON.stringify({
    version: 1,
    recordingId: 'rec-dr-001',
    missionId: 'operation-rising-waters',
    missionTitle: 'Operation Rising Waters',
    seed: 4201,
    engineVersion: '4.0.0',
    initialSnapshot: {
      id: 'snap-0',
      label: 'Initial',
      tick: 0,
      timestampSec: 0,
      prngState: 987654321,
      checksum: '0000beef',
      commandLogLength: 0,
      state: { scenarioId: 'operation-rising-waters', tickCount: 0 },
    },
    commands: [{
      id: 'cmd-1',
      tick: 10,
      timestampSec: 2.5,
      type: 'DISPATCH_UNIT',
      payload: { unitId: 'amb-1' },
      actorId: 'human-player',
      executionOrder: 1,
      valid: true,
    }],
    checkpoints: [{
      id: 'snap-1',
      label: 'T+10.0s (Tick 40)',
      tick: 40,
      timestampSec: 10,
      prngState: 987654321,
      checksum: 'drchk01',
      commandLogLength: 1,
      isManual: true,
      state: { scenarioId: 'operation-rising-waters', tickCount: 40, metrics: { elapsedSeconds: 10 } },
    }],
    finalMetrics: { elapsedSeconds: 120, civiliansRescued: 12 },
    createdAtIso: '2026-12-25T10:00:00.000Z',
  });
  const replayRes = await req(BASE, '/api/v1/replays', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ title: 'DR Replay', missionSessionId: sessionId, payloadJson: replayPayload }),
  });
  assert.equal(replayRes.status, 201);
  const replayId = replayRes.json.id;

  const cpListRes = await req(BASE, `/api/v1/replays/${replayId}/checkpoints`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert.equal(cpListRes.status, 200);
  const checkpointId = cpListRes.json[0].id;

  // Alternate timeline (populates alternate_timelines)
  const tlRes = await req(BASE, '/api/v1/timelines', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      timelineName: 'DR Branch',
      parentReplayId: replayId,
      parentCheckpointId: checkpointId,
      schemaVersion: 1,
      engineVersion: '4.0.0',
      payloadJson: JSON.stringify({
        id: 'branch-dr-1',
        branchTick: 40,
        seed: 4201,
        commands: [{
          id: 'cmd-alt-1',
          tick: 40,
          timestampSec: 10,
          type: 'DISPATCH_UNIT',
          payload: { unitId: 'res-1' },
          actorId: 'human-player',
          executionOrder: 1,
          valid: true,
        }],
        checkpoints: [],
      }),
    }),
  });
  assert.equal(tlRes.status, 201);

  console.log('=== 6G.1 DR Drill: Capturing Source Database Checksums & Counts ===');
  const tables = [
    'user_accounts', 'player_profiles', 'campaign_missions', 'mission_sessions',
    'player_campaign_progress', 'achievements', 'player_achievements', 'progression_events',
    'saved_games', 'save_game_versions', 'replay_recordings', 'replay_checkpoints',
    'alternate_timelines', 'auth_sessions', 'revoked_access_tokens', 'auth_security_events',
    'spatial_datasets', 'spatial_regions', 'spatial_road_nodes', 'spatial_road_segments',
    'spatial_facilities', 'spatial_disaster_zones', 'flyway_schema_history',
  ];
  const srcCounts = {};
  for (const t of tables) {
    srcCounts[t] = Number(psqlScalar(env, env.APP_DB_NAME || 'crisisverse', `SELECT COUNT(*) FROM ${t};`));
  }
  const srcUserHash = psqlScalar(env, env.APP_DB_NAME || 'crisisverse', `SELECT password_hash FROM user_accounts WHERE username = 'dr_act_${suffix}';`);
  const srcSaveSha = psqlScalar(env, env.APP_DB_NAME || 'crisisverse', `SELECT content_hash FROM saved_games WHERE id = '${saveId}';`);
  const srcReplaySha = psqlScalar(env, env.APP_DB_NAME || 'crisisverse', `SELECT content_hash FROM replay_recordings WHERE id = '${replayId}';`);
  const srcSpatialSrid = Number(psqlScalar(env, env.APP_DB_NAME || 'crisisverse', `SELECT COUNT(*) FROM spatial_facilities WHERE ST_SRID(geom) = 4326;`));
  const srcGistCount = Number(psqlScalar(env, env.APP_DB_NAME || 'crisisverse', `SELECT COUNT(*) FROM pg_indexes WHERE indexdef ILIKE '%USING gist%';`));

  console.log('=== 6G.1 DR Drill: Executing pg_dump Backup & Verification ===');
  execSync('chmod +x infrastructure/scripts/*.sh');
  const backupOut = execSync(
    `PGPASSWORD="${env.POSTGRES_SUPERUSER_PASSWORD}" DOCKER_CONTAINER=${PG_CONTAINER} DB_HOST=localhost DB_USER=${env.POSTGRES_SUPERUSER} DB_NAME=${env.APP_DB_NAME || 'crisisverse'} BACKUP_DIR=artifacts/dr-backups bash infrastructure/scripts/backup-postgres.sh`,
    { encoding: 'utf8' },
  );
  console.log(backupOut.trim());
  const dumpFile = backupOut.match(/file=(\S+)/)[1];
  const backupDurationMs = Number(backupOut.match(/durationMs=(-?\d+)/)[1]);
  const backupSizeBytes = Number(backupOut.match(/sizeBytes=(\d+)/)[1]);

  const verifyOut = execSync(
    `DOCKER_CONTAINER=${PG_CONTAINER} bash infrastructure/scripts/verify-backup.sh "${dumpFile}"`,
    { encoding: 'utf8' },
  );
  console.log(verifyOut.trim());

  console.log('=== 6G.1 DR Drill: Restoring into Separate Disposable DB (crisisverse_restored) ===');
  const restoreOut = execSync(
    `PGPASSWORD="${env.POSTGRES_SUPERUSER_PASSWORD}" DOCKER_CONTAINER=${PG_CONTAINER} DB_HOST=localhost DB_USER=${env.POSTGRES_SUPERUSER} APP_DB_USER=${env.APP_DB_USER} SOURCE_DB=${env.APP_DB_NAME || 'crisisverse'} bash infrastructure/scripts/restore-postgres.sh --file "${dumpFile}" --target-db crisisverse_restored`,
    { encoding: 'utf8' },
  );
  console.log(restoreOut.trim());
  const restoreDurationMs = Number(restoreOut.match(/durationMs=(\d+)/)[1]);

  const verifyStart = performance.now();
  const restoredCounts = {};
  for (const t of tables) {
    restoredCounts[t] = Number(psqlScalar(env, 'crisisverse_restored', `SELECT COUNT(*) FROM ${t};`));
    assert.equal(restoredCounts[t], srcCounts[t], `Row count mismatch for ${t}: ${restoredCounts[t]} vs ${srcCounts[t]}`);
  }
  const restUserHash = psqlScalar(env, 'crisisverse_restored', `SELECT password_hash FROM user_accounts WHERE username = 'dr_act_${suffix}';`);
  const restSaveSha = psqlScalar(env, 'crisisverse_restored', `SELECT content_hash FROM saved_games WHERE id = '${saveId}';`);
  const restReplaySha = psqlScalar(env, 'crisisverse_restored', `SELECT content_hash FROM replay_recordings WHERE id = '${replayId}';`);
  const restSpatialSrid = Number(psqlScalar(env, 'crisisverse_restored', `SELECT COUNT(*) FROM spatial_facilities WHERE ST_SRID(geom) = 4326;`));
  const restGistCount = Number(psqlScalar(env, 'crisisverse_restored', `SELECT COUNT(*) FROM pg_indexes WHERE indexdef ILIKE '%USING gist%';`));
  const postgisVer = psqlScalar(env, 'crisisverse_restored', `SELECT PostGIS_Full_Version();`);
  assert.equal(restUserHash, srcUserHash);
  assert.equal(restSaveSha, srcSaveSha);
  assert.equal(restReplaySha, srcReplaySha);
  assert.equal(restSpatialSrid, srcSpatialSrid);
  assert.equal(restGistCount, srcGistCount);
  assert.ok(postgisVer.includes('POSTGIS='), 'PostGIS extension must be active on restored DB');
  const integrityVerifyMs = Math.round(performance.now() - verifyStart);

  console.log('=== 6G.1 DR Drill: Starting Isolated Backend Against Restored DB ===');
  const restartStart = performance.now();
  execSync('docker rm -f dr-restored-backend 2>/dev/null || true', { stdio: 'ignore' });
  execSync(
    `docker run -d --name dr-restored-backend --network crisisverse-ai_gateway_net -p 18080:8080 ` +
    `-e SPRING_PROFILES_ACTIVE=docker -e SPRING_FLYWAY_ENABLED=true ` +
    `-e DB_URL=jdbc:postgresql://postgres-postgis:5432/crisisverse_restored ` +
    `-e DB_USERNAME=${env.APP_DB_USER} -e DB_PASSWORD=${env.APP_DB_PASSWORD} ` +
    `-e JWT_SECRET=${env.JWT_SECRET} ` +
    `-e REDIS_CACHE_HOST=redis-cache -e REDIS_CACHE_PASSWORD=${env.REDIS_CACHE_PASSWORD} ` +
    `-e REDIS_SECURITY_HOST=redis-security -e REDIS_SECURITY_PASSWORD=${env.REDIS_SECURITY_PASSWORD} ` +
    `crisisverse-backend:phase6f && docker network connect crisisverse-ai_data_net dr-restored-backend`,
    { encoding: 'utf8' },
  );

  let ready = false;
  for (let i = 0; i < 45; i++) {
    try {
      const h = await req('http://localhost:18080', '/api/v1/health');
      if (h.status === 200 && h.json?.status === 'UP') {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  assert.equal(ready, true, 'Isolated backend against restored DB must become healthy');
  const backendReadyMs = Math.round(performance.now() - restartStart);

  try {
    // Login with User 1 on restored backend
    const loginRes = await req('http://localhost:18080', '/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernameOrEmail: `dr_act_${suffix}`, password: u1Pass }),
    });
    assert.equal(loginRes.status, 200);
    const restToken = loginRes.json.accessToken;

    // Verify restored data retrieval
    const getSave = await req('http://localhost:18080', `/api/v1/saves/${saveId}`, { headers: { Authorization: `Bearer ${restToken}` } });
    assert.equal(getSave.status, 200);
    const getNearby = await req('http://localhost:18080', '/api/v1/spatial/facilities/nearby?datasetId=synth-city-v1&lon=77.59&lat=12.97&radiusMeters=2500', { headers: { Authorization: `Bearer ${restToken}` } });
    assert.equal(getNearby.status, 200);

    // Verify previously revoked User 2 token remains 401 invalid!
    const revokedCheck = await req('http://localhost:18080', '/api/v1/auth/me', { headers: { Authorization: `Bearer ${token2}` } });
    assert.equal(revokedCheck.status, 401, 'Previously revoked session/JWT must remain 401 after restore');

    // Test post-restore session invalidation policy (--revoke-sessions)
    execSync(
      `PGPASSWORD="${env.POSTGRES_SUPERUSER_PASSWORD}" DOCKER_CONTAINER=${PG_CONTAINER} DB_HOST=localhost DB_USER=${env.POSTGRES_SUPERUSER} APP_DB_USER=${env.APP_DB_USER} SOURCE_DB=${env.APP_DB_NAME || 'crisisverse'} bash infrastructure/scripts/restore-postgres.sh --file "${dumpFile}" --target-db crisisverse_restored_policy --revoke-sessions`,
      { encoding: 'utf8' },
    );
    const activeAfterPolicy = Number(psqlScalar(env, 'crisisverse_restored_policy', `SELECT COUNT(*) FROM auth_sessions WHERE status = 'ACTIVE';`));
    assert.equal(activeAfterPolicy, 0, '--revoke-sessions policy must revoke all active sessions post-restore');
  } finally {
    execSync('docker rm -f dr-restored-backend 2>/dev/null || true', { stdio: 'ignore' });
    psqlScalar(env, 'postgres', 'DROP DATABASE IF EXISTS crisisverse_restored;');
    psqlScalar(env, 'postgres', 'DROP DATABASE IF EXISTS crisisverse_restored_policy;');
  }

  const metrics = {
    backupSizeBytes,
    backupDurationMs,
    restoreDurationMs,
    integrityVerifyMs,
    backendReadyMs,
    totalMeasuredRecoveryMs: restoreDurationMs + integrityVerifyMs + backendReadyMs,
    gistIndexes: srcGistCount,
    spatialFacilitiesSrid4326: srcSpatialSrid,
    tableCounts: restoredCounts,
  };
  fs.mkdirSync('artifacts', { recursive: true });
  fs.writeFileSync('artifacts/dr_metrics.json', JSON.stringify(metrics, null, 2));
  console.log('PHASE6G_DR_METRICS_JSON=' + JSON.stringify(metrics));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
