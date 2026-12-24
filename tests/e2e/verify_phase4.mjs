import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const URL = 'http://localhost:5173';
const OUT_DIR = path.resolve(
  'C:/Users/moham/.gemini/antigravity/brain/9f037ad0-f589-40fc-903f-6f4b0314f9d4',
);
fs.mkdirSync(OUT_DIR, { recursive: true });

const errors = [];
const failedRequests = [];

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});
page.on('pageerror', (err) => errors.push(err.message));
page.on('requestfailed', (req) => {
  const errText = req.failure()?.errorText ?? '';
  if (!errText.includes('ERR_ABORTED')) {
    failedRequests.push(`${req.url()} (${errText})`);
  }
});

// 1. Main Menu
await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
await page.screenshot({ path: path.join(OUT_DIR, 'phase4_main_menu.png') });
console.log('1. Main Menu verified');

// 2. Agent Tournament
await page.getByRole('button', { name: /Agent Tournament/i }).click();
await page.getByRole('button', { name: /Run Tournament/i }).click();
await page.waitForSelector('table', { timeout: 15000 });
await page.screenshot({ path: path.join(OUT_DIR, 'phase4_tournament.png') });
await page.locator('div.fixed.inset-0.z-50 button').first().click();
console.log('2. Agent Tournament verified');

// 3. Human vs AI Championship
await page.getByRole('button', { name: /Human vs AI/i }).click();
await page.getByRole('button', { name: /Start Championship Match/i }).click();
await page.waitForSelector('canvas', { timeout: 15000 });
await page.waitForTimeout(600);
await page.getByRole('button', { name: /RESCUE-04/i }).click();
await page.getByRole('button', { name: /Dispatch RESCUE-04/i }).first().click();
await page.getByRole('button', { name: '4x' }).click();
await page.waitForTimeout(1600);
await page.screenshot({ path: path.join(OUT_DIR, 'phase4_human_vs_ai.png') });
console.log('3. Human vs AI Championship verified');

// 4. Create Manual Checkpoint, Save, Open Replay & Time Travel
await page.getByTitle('Create Simulation Checkpoint').click();
await page.getByRole('button', { name: 'Save' }).click();
await page.getByRole('button', { name: /Replay/i }).click();
await page.waitForTimeout(300);
await page.getByRole('button', { name: /Time Travel Checkpoints/i }).click();
await page.screenshot({ path: path.join(OUT_DIR, 'phase4_replay_checkpoints.png') });
await page.locator('div.fixed.inset-0.z-50 button').first().click();
console.log('4. Replay & Checkpoints verified');

// 5. Alternate Reality Branching
await page.getByTitle('Return to Main Menu').click();
await page.waitForTimeout(300);
await page.getByRole('button', { name: /Start Mission/i }).click();
await page.waitForSelector('canvas', { timeout: 15000 });
await page.getByRole('button', { name: /Branch/i }).click();
await page.getByRole('button', { name: /Simulate Alternate Timeline/i }).click();
await page.waitForTimeout(500);
await page.screenshot({ path: path.join(OUT_DIR, 'phase4_alternate_timelines.png') });
await page.locator('div.fixed.inset-0.z-50 button').first().click();
console.log('5. Alternate Timelines verified');

// 6. Reload persistence check
await page.getByRole('button', { name: 'Save' }).click();
await page.reload({ waitUntil: 'networkidle' });
const continueEnabled = !(await page
  .getByRole('button', { name: /Continue Mission/i })
  .isDisabled());
console.log('6. Saved progress survives reload:', continueEnabled);

console.log('Console errors:', errors.length, errors);
console.log('Failed requests:', failedRequests.length, failedRequests);

await browser.close();
if (errors.length > 0 || failedRequests.length > 0 || !continueEnabled) {
  process.exit(1);
}
