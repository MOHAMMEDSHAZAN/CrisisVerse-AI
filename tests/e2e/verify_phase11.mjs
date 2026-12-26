import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL || 'http://localhost:8080';

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
  });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Bengaluru 3D Digital Twin/i }).tap();
  await page.getByText(/Bengaluru 3D Digital Twin — Indiranagar & Ulsoor/i).waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: /Dispatch Selected Unit/i }).tap();

  fs.mkdirSync('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/phase11_mobile_viewport.png' });

  await browser.close();
  assert.equal(pageErrors.length, 0, `Unexpected pageerrors: ${pageErrors.join('; ')}`);
  console.log('PHASE11_MOBILE_E2E_VERIFIED');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
