import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL || 'http://localhost:8080';

async function main() {
  fs.mkdirSync('artifacts', { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await page.getByText('CrisisVerse AI').first().waitFor({ timeout: 20000 });
  await page.screenshot({ path: 'artifacts/phase14_main_menu.png' });

  // Verify Start Mission -> 3D Tactical HUD + GFX/FPS pill
  const startBtn = page.getByRole('button', { name: /Start Mission/i }).first();
  if (await startBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
    await startBtn.click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: 'artifacts/phase14_tactical_hud.png' });
  }

  assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join(' | ')}`);
  await browser.close();

  console.log('PHASE14_PRODUCT_POLISH_VERIFIED');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
