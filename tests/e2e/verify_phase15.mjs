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
  await page.screenshot({ path: 'artifacts/phase15_startup.png' });

  const skipBtn = page.getByRole('button', { name: /Skip Intro/i });
  if (await skipBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
    await skipBtn.click({ timeout: 1500 }).catch(() => {
      // Intro may auto-complete right before click lands
    });
  }

  await page.getByText('TACTICAL RESCUE').first().waitFor({ timeout: 15000 });
  await page.screenshot({ path: 'artifacts/phase15_lobby.png' });

  // Open Vehicle Garage
  await page.getByRole('button', { name: /^GARAGE$/i }).click();
  await page.getByText('Emergency Vehicle Garage').waitFor({ timeout: 10000 });
  await page.screenshot({ path: 'artifacts/phase15_garage.png' });
  await page.getByRole('button', { name: /Close Vehicle Garage/i }).click();

  // Open AI Lab Hub
  await page.getByRole('button', { name: /^AI LAB$/i }).click();
  await page.getByText('Research & AI Lab').waitFor({ timeout: 10000 });
  await page.screenshot({ path: 'artifacts/phase15_ai_lab.png' });
  await page.getByRole('button', { name: /Close AI Lab Hub/i }).click();

  // Start Mission & capture gameplay
  await page.getByRole('button', { name: /Start Mission/i }).first().click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'artifacts/phase15_gameplay.png' });

  assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join(' | ')}`);
  await browser.close();
  console.log('PHASE15_TACTICAL_RESCUE_VERIFIED');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
