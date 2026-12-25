import { execSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const BASE = process.env.GATEWAY_URL || 'http://localhost:8080';
const ENV_FILE = process.env.COMPOSE_ENV_FILE || '.env.ci';
const dc = (cmd) => execSync(`docker compose --env-file ${ENV_FILE} ${cmd}`, { encoding: 'utf8' });

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil(sorted.length * p) - 1);
  return Number(sorted[Math.max(0, idx)].toFixed(3));
}

async function runLoad(label, conc, total, fn) {
  const latencies = [];
  let ok = 0;
  let rateLimited429 = 0;
  let serverErr5xx = 0;
  let netErr = 0;
  const wall0 = performance.now();
  let nextIdx = 0;
  const workers = Array.from({ length: conc }, async () => {
    while (true) {
      const i = nextIdx++;
      if (i >= total) break;
      const t0 = performance.now();
      try {
        const status = await fn(i);
        if (status >= 200 && status < 300) ok++;
        else if (status === 429) rateLimited429++;
        else if (status >= 500) serverErr5xx++;
        else netErr++;
      } catch {
        netErr++;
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
    ok2xx: ok,
    rateLimited429,
    serverErr5xx,
    networkOrOtherErr: netErr,
    medianMs: percentile(latencies, 0.5),
    p95Ms: percentile(latencies, 0.95),
    p99Ms: percentile(latencies, 0.99),
    rps: Number((total / wallSec).toFixed(1)),
  };
}

async function main() {
  const suffix = Math.random().toString(36).slice(2, 9);
  const reg = await fetch(`${BASE}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: `load_${suffix}`,
      email: `load_${suffix}@example.test`,
      displayName: 'Load Tester',
      password: 'Phase6G_Load!123',
    }),
  });
  assert.equal(reg.status, 201);
  const { accessToken } = await reg.json();

  const results = [];
  for (const c of [1, 5, 10, 25, 50]) {
    results.push(
      await runLoad('2-backends-campaign-missions', c, c * 8, async () => {
        const r = await fetch(`${BASE}/api/v1/campaign/missions`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        await r.text();
        return r.status;
      }),
    );
  }

  const stats2 = dc('stats --no-stream --format "{{.Name}},{{.CPUPerc}},{{.MemUsage}}"').trim();

  dc('stop backend-a');
  // Warm Nginx passive failover check
  await fetch(`${BASE}/api/v1/health`).catch(() => {});
  for (const c of [1, 5, 10, 25, 50]) {
    results.push(
      await runLoad('1-backend-campaign-missions', c, c * 8, async () => {
        const r = await fetch(`${BASE}/api/v1/campaign/missions`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        await r.text();
        return r.status;
      }),
    );
  }
  dc('up -d --wait backend-a');

  fs.mkdirSync('artifacts', { recursive: true });
  fs.writeFileSync('artifacts/phase6g_load_benchmarks.json', JSON.stringify({ results, containerStats2Backends: stats2 }, null, 2));
  const csvHeader = 'label,concurrency,requests,ok2xx,rateLimited429,serverErr5xx,networkOrOtherErr,medianMs,p95Ms,p99Ms,rps\n';
  const csvRows = results.map((r) => `${r.label},${r.concurrency},${r.requests},${r.ok2xx},${r.rateLimited429},${r.serverErr5xx},${r.networkOrOtherErr},${r.medianMs},${r.p95Ms},${r.p99Ms},${r.rps}`).join('\n');
  fs.writeFileSync('artifacts/phase6g_load_benchmarks.csv', csvHeader + csvRows + '\n');
  console.log('PHASE6G_LOAD_JSON=' + JSON.stringify(results));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
