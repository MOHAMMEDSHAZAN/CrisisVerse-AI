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
await page.waitForTimeout(600);
await page.screenshot({ path: path.join(OUT_DIR, 'phase3_main_menu.png') });
console.log('1. Main Menu verified & screenshot captured');

// 2. Algorithm Lab from Menu
await page.getByRole('button', { name: /Algorithm Visualization Lab/i }).click();
await page.waitForTimeout(300);
await page.getByRole('button', { name: 'ASTAR' }).click();
await page.getByRole('button', { name: 'Step' }).click();
await page.screenshot({ path: path.join(OUT_DIR, 'phase3_algo_lab.png') });
await page.locator('div.fixed.inset-0.z-50 button').first().click();
console.log('2. Algorithm Lab verified & screenshot captured');

// 3. Campaign Selection -> Launch M-05 Chain Reaction
await page.getByRole('button', { name: /Campaign \(5 Missions\)/i }).click();
await page.waitForTimeout(300);
await page.getByRole('button', { name: 'Deploy' }).nth(4).click();
await page.waitForSelector('canvas', { timeout: 15000 });
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(OUT_DIR, 'phase3_chain_reaction.png') });
console.log('3. Chain Reaction 3D scene verified & screenshot captured');

// 4. Dispatch unit, speed up, open Butterfly Effect Causal Graph
await page.getByRole('button', { name: /RESCUE-04/i }).click();
await page.getByRole('button', { name: /Dispatch RESCUE-04/i }).first().click();
await page.getByRole('button', { name: '4x' }).click();
await page.waitForTimeout(1500);
await page.getByRole('button', { name: 'Causal' }).click();
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(OUT_DIR, 'phase3_butterfly_effect.png') });
console.log('4. Butterfly Effect Causal Graph verified & screenshot captured');

// 5. Save & Return to Menu
await page.locator('div.fixed.inset-0.z-50 button').first().click();
await page.getByRole('button', { name: 'Save' }).click();
await page.getByTitle('Return to Main Menu').click();
await page.waitForTimeout(400);
const continueEnabled = !(await page.getByRole('button', { name: /Continue Mission/i }).isDisabled());
console.log('5. Continue Mission enabled after save:', continueEnabled);

console.log('Console errors:', errors.length, errors);
console.log('Failed requests:', failedRequests.length, failedRequests);

await browser.close();
if (errors.length > 0 || failedRequests.length > 0) {
  process.exit(1);
}
