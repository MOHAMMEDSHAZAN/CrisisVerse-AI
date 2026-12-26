import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const BASE_URL = process.env.GATEWAY_URL || 'http://localhost:8080';

async function main() {
  fs.mkdirSync('artifacts/screenshots', { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const unexpectedErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (!text.includes('401') && !text.includes('Failed to load resource')) {
        unexpectedErrors.push(text);
      }
    }
  });
  page.on('pageerror', (err) => unexpectedErrors.push(err.message));

  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.getByText('CrisisVerse AI').first().waitFor({ timeout: 10000 });

  // Verify Algorithm Visualization Lab, Java Optimization Lab & AI Training Lab preview
  await page.getByRole('button', { name: /Algorithm Visualization Lab/i }).click();
  await page.getByText(/Algorithm Visualization Laboratory/i).waitFor({ timeout: 10000 });
  await page.getByText(/AI Training Lab Preview/i).waitFor({ timeout: 10000 });
  await page.getByText(/TRAINING ENVIRONMENT READY/i).waitFor({ timeout: 5000 });
  await page.screenshot({ path: 'artifacts/screenshots/phase7d_algo_training_lab.png' });
  const closeAlgoBtn = page.locator('div.fixed button').filter({ has: page.locator('svg') }).first();
  if (await closeAlgoBtn.isVisible().catch(() => false)) {
    await closeAlgoBtn.click().catch(() => {});
  }

  // Open Human vs AI -> Launch 12-Node Training Arena
  await page.getByRole('button', { name: /Human vs AI/i }).click();
  await page.getByRole('button', { name: /Launch 12-Node Training Arena/i }).click();
  await page.getByText(/12-Node Training Arena/i).waitFor({ timeout: 10000 });

  // Execute a valid Human action (DISPATCH)
  const dispatchBtn = page.getByRole('button', { name: /DISPATCH veh-/i }).first();
  await dispatchBtn.click();
  await page.getByText(/1\/45/).first().waitFor({ timeout: 5000 });
  await page.screenshot({ path: 'artifacts/screenshots/phase7d_training_arena.png' });

  // Switch to Spectator Mode & step once
  await page.locator('select').first().selectOption('SPECTATOR');
  await page.getByRole('button', { name: /^Step$/i }).click();
  await page.getByText(/1\/45/).first().waitFor({ timeout: 5000 });

  await page.getByRole('button', { name: /Close training arena/i }).click();

  // Verify offline guest gameplay still launches cleanly
  await page.getByRole('button', { name: /Start Mission/i }).click();
  await page.waitForTimeout(1000);

  assert.equal(
    unexpectedErrors.length,
    0,
    `Unexpected console/page errors: ${JSON.stringify(unexpectedErrors)}`,
  );
  console.log('PHASE7D_E2E_OK unexpectedErrors=0');
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
