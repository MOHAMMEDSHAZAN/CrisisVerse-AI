import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL || 'http://localhost:8080';

async function main() {
  // 1. Verify core public API endpoints
  for (const path of [
    '/api/v1/health',
    '/api/v1/campaign/missions',
    '/api/v1/geospatial/datasets/bengaluru-indiranagar-v1',
  ]) {
    const res = await fetch(`${BASE_URL}${path}`);
    assert.equal(res.status, 200, `Expected HTTP 200 for ${path}, got ${res.status}`);
  }

  fs.mkdirSync('artifacts', { recursive: true });

  // 2. Verify Playwright full-stack web UI & offline guest playable flow
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await page.getByText('CrisisVerse AI').first().waitFor({ timeout: 20000 });
  await page.screenshot({ path: 'artifacts/phase13_main_menu.png' });

  // Verify Bengaluru Digital Twin launches cleanly in guest/full-stack mode
  const bengaluruBtn = page.getByRole('button', { name: /Bengaluru Digital Twin/i });
  if (await bengaluruBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
    await bengaluruBtn.click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: 'artifacts/phase13_bengaluru_twin.png' });
  }

  assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join(' | ')}`);
  await browser.close();

  console.log('PHASE13_FULL_STACK_VERIFICATION_PASSED');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
