import assert from 'node:assert/strict';

const BASE_URL = process.env.BASE_URL || 'http://localhost:8080';

async function main() {
  // 1. Security headers check
  const healthRes = await fetch(`${BASE_URL}/api/v1/health`);
  assert.equal(healthRes.status, 200);
  const nosniff = healthRes.headers.get('x-content-type-options') || '';
  assert.ok(nosniff.includes('nosniff'), `Expected nosniff header, got: ${nosniff}`);

  // 2. Bounded 25-VU load & latency smoke test across health, geospatial & campaign endpoints
  const endpoints = [
    '/api/v1/health',
    '/api/v1/campaign/missions',
    '/api/v1/geospatial/datasets/bengaluru-indiranagar-v1',
  ];
  const latencies = [];
  let errors = 0;

  await Promise.all(
    Array.from({ length: 25 }, async (_, i) => {
      const ep = endpoints[i % endpoints.length];
      const t0 = performance.now();
      const res = await fetch(`${BASE_URL}${ep}`);
      latencies.push(performance.now() - t0);
      if (res.status !== 200) errors++;
    }),
  );

  latencies.sort((a, b) => a - b);
  const p50 = latencies[Math.floor(latencies.length * 0.5)].toFixed(2);
  const p95 = latencies[Math.floor(latencies.length * 0.95)].toFixed(2);
  assert.equal(errors, 0, `Expected 0 errors in 25-VU smoke load, got ${errors}`);

  console.log(`PHASE12_LOAD_AND_SECURITY_VERIFIED p50=${p50}ms p95=${p95}ms errors=${errors}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
