import { performance } from 'node:perf_hooks';

const BASE = 'http://localhost:8080/api/v1';

async function registerTempUser() {
  const s = Math.floor(100000 + Math.random() * 899999);
  const res = await fetch(`${BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: `load_${s}`,
      email: `load_${s}@example.test`,
      displayName: `LoadUser ${s}`,
      password: 'LoadTest_Password!123',
    }),
  });
  if (!res.ok) throw new Error(`Register failed: ${res.status}`);
  const data = await res.json();
  return data.accessToken;
}

function percentile(sorted, p) {
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
  return sorted[idx];
}

async function runLevel(vus, requestsPerVu, token) {
  const latencies = [];
  let ok = 0;
  let rateLimited = 0;
  let errors = 0;
  const tStart = performance.now();

  const workers = Array.from({ length: vus }, async () => {
    for (let i = 0; i < requestsPerVu; i++) {
      const t0 = performance.now();
      try {
        const res = await fetch(`${BASE}/campaign/missions`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        latencies.push(performance.now() - t0);
        if (res.ok) ok++;
        else if (res.status === 429) rateLimited++;
        else errors++;
      } catch {
        latencies.push(performance.now() - t0);
        errors++;
      }
    }
  });

  await Promise.all(workers);
  const totalMs = performance.now() - tStart;
  latencies.sort((a, b) => a - b);
  const rps = ((vus * requestsPerVu) / (totalMs / 1000)).toFixed(1);
  console.log(
    `VUs=${vus} Total=${vus * requestsPerVu} RPS=${rps} Median=${percentile(latencies, 0.5).toFixed(2)}ms P95=${percentile(latencies, 0.95).toFixed(2)}ms P99=${percentile(latencies, 0.99).toFixed(2)}ms OK=${ok} RL429=${rateLimited} ERR=${errors}`,
  );
}

const token = await registerTempUser();
for (const vus of [1, 5, 10, 25]) {
  await runLevel(vus, 20, token);
}
