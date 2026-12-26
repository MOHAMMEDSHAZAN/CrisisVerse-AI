import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL || 'http://localhost:8080';

async function main() {
  const dsRes = await fetch(`${BASE_URL}/api/v1/geospatial/datasets/bengaluru-indiranagar-v1`);
  assert.equal(dsRes.status, 200, 'Bengaluru dataset manifest endpoint must return 200');
  const ds = await dsRes.json();
  assert.equal(ds.nodeCount, 42);
  assert.equal(ds.edgeCount, 71);
  assert.equal(ds.buildingCount, 56);

  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Bengaluru 3D Digital Twin/i }).click();

  await page.getByText(/Bengaluru 3D Digital Twin — Indiranagar & Ulsoor/i).waitFor({ timeout: 15000 });
  await page.getByText(/Routing Benchmark \(Live\)/i).waitFor({ timeout: 10000 });
  await page.getByText(/Explainable AI Dispatch/i).waitFor({ timeout: 10000 });

  await page.getByRole('button', { name: /Dispatch Selected Unit/i }).click();
  await page.getByRole('button', { name: /Step \+1/i }).click();
  await page.getByRole('button', { name: /Step \+1/i }).click();

  fs.mkdirSync('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/phase8_bengaluru_twin.png' });

  await browser.close();
  assert.equal(pageErrors.length, 0, `Unexpected pageerrors: ${pageErrors.join('; ')}`);
  console.log('PHASE8_E2E_VERIFIED');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
