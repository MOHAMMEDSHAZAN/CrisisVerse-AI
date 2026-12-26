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

  // Open Algorithm Visualization Lab -> Explainable AI Lab
  await page.getByRole('button', { name: /Algorithm Visualization Lab/i }).click();
  await page.getByRole('button', { name: /Explainable AI Lab/i }).click();
  await page.getByText(/Explainable AI Intelligence Lab/i).waitFor({ timeout: 10000 });
  await page.getByRole('button', { name: /Inspect Decision & Attribution/i }).click();
  await page.getByText(/DETERMINISTIC_RULE_DECOMPOSITION/i).waitFor({ timeout: 5000 });
  await page.screenshot({ path: 'artifacts/screenshots/phase7e_explainable_ai_lab.png' });
  await page.getByRole('button', { name: /Close Explainable AI Lab/i }).click();

  // Verify offline guest gameplay launches cleanly
  await page.getByRole('button', { name: /Start Mission/i }).click();
  await page.waitForTimeout(800);

  assert.equal(
    unexpectedErrors.length,
    0,
    `Unexpected console/page errors: ${JSON.stringify(unexpectedErrors)}`,
  );
  console.log('PHASE7E_E2E_OK unexpectedErrors=0');
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
