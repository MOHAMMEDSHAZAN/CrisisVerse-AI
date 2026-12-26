import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL || 'http://localhost:8080';

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Advanced AI Lab/i }).click();
  await page.getByText(/Advanced AI Intelligence Lab \(Phase 9A–9E\)/i).waitFor({ timeout: 10000 });
  await page.getByRole('button', { name: /Multi-Agent RL \(9B\)/i }).click();
  await page.getByText(/Cooperative 5-Role Multi-Agent Environment/i).waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: /Predictive Intel \(9C\)/i }).click();
  await page.getByRole('button', { name: /Autonomous Command \(9D\)/i }).click();

  fs.mkdirSync('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/phase9_advanced_ai_lab.png' });

  await browser.close();
  assert.equal(pageErrors.length, 0, `Unexpected pageerrors: ${pageErrors.join('; ')}`);
  console.log('PHASE9_E2E_VERIFIED');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
