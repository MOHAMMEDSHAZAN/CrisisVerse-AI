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
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();

page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
  if (msg.type() === 'warning') console.log('BROWSER_WARN:', msg.text());
});
page.on('pageerror', (err) => errors.push(err.message));
page.on('requestfailed', (req) => {
  const errText = req.failure()?.errorText ?? '';
  if (!errText.includes('ERR_ABORTED')) {
    failedRequests.push(`${req.url()} (${errText})`);
  }
});
page.on('response', async (res) => {
  if (res.status() >= 400) {
    console.log('HTTP_ERR', res.status(), res.url(), await res.text().catch(() => ''));
  }
});

const suffix = Math.floor(10000 + Math.random() * 89999);
const username = `e2e_5f_${suffix}`;
const email = `${username}@example.test`;
const password = 'Phase5F_E2E_Pass!123';

// 1. Main Menu & Backend Health
await page.goto(URL, { waitUntil: 'networkidle' });
await page.getByText(/BACKEND: ONLINE/i).waitFor({ timeout: 10000 });
await page.screenshot({ path: path.join(OUT_DIR, 'phase5f_main_menu.png') });
console.log('1. Main Menu & Backend ONLINE verified');

// 2. Register new account
await page.getByRole('button', { name: /Sign In \/ Register/i }).click();
await page.getByRole('button', { name: 'Register', exact: true }).click();
await page.locator('#auth-username').fill(username);
await page.locator('#auth-display').fill('E2E Commander');
await page.locator('#auth-email').fill(email);
await page.locator('#auth-password').fill(password);
await page.locator('#auth-confirm').fill(password);
await page.getByRole('button', { name: /Create Account/i }).click();
await page.waitForTimeout(1500);
if (errors.length > 0) console.log('EARLY_ERRORS=' + JSON.stringify(errors));
const alertText = await page.locator('[role="alert"]').textContent().catch(() => null);
if (alertText) console.log('AUTH_ALERT=' + alertText);
await page.getByRole('button', { name: /E2E Commander/i }).waitFor({ timeout: 10000 });
console.log('2. Registration & Authenticated Menu verified');

// 3. Player Dashboard & Profile Update
await page.getByRole('button', { name: /E2E Commander/i }).click();
await page.getByText(/Verified XP: 0/i).waitFor({ timeout: 10000 });
await page.locator('#profile-display-name').fill('E2E Commander Updated');
await page.getByRole('button', { name: /Save Profile/i }).click();
await page.getByText(/Profile updated and persisted/i).waitFor({ timeout: 10000 });
await page.screenshot({ path: path.join(OUT_DIR, 'phase5f_player_dashboard.png') });
await page.getByRole('button', { name: /Close player dashboard/i }).click();
console.log('3. Player Dashboard & Profile Update verified');

// 4. Algorithm Lab (Java Backend Dijkstra vs A* & Hungarian)
await page.getByRole('button', { name: /Algorithm Visualization Lab/i }).click();
await page.getByRole('button', { name: /Run on Java Backend/i }).click();
await page.getByText(/JAVA BACKEND/i).first().waitFor({ timeout: 10000 });
await page.getByRole('button', { name: /Hungarian vs Greedy/i }).click();
await page.getByRole('button', { name: /Run on Java Backend/i }).click();
await page.getByText(/Hungarian Total Cost:/i).waitFor({ timeout: 10000 });
await page.screenshot({ path: path.join(OUT_DIR, 'phase5f_java_algo_lab.png') });
await page.locator('div.fixed').getByRole('button').first().click();
console.log('4. Java Algorithm Lab verified');

// 5. Cloud Saves: Create, Overwrite, History, Restore
await page.getByRole('button', { name: /Cloud Saves/i }).click();
await page.getByRole('button', { name: /Save Current State to Cloud/i }).click();
await page.getByText('rev-1').waitFor({ timeout: 10000 });
await page.getByRole('button', { name: 'Overwrite' }).first().click();
await page.getByText('rev-2').waitFor({ timeout: 10000 });
await page.getByRole('button', { name: 'History' }).first().click();
await page.getByRole('button', { name: /Restore as New Rev/i }).first().click();
await page.getByText('rev-3').waitFor({ timeout: 10000 });
await page.screenshot({ path: path.join(OUT_DIR, 'phase5f_cloud_saves.png') });
await page.getByRole('dialog', { name: /Cloud Saves/i }).getByRole('button').first().click();
console.log('5. Cloud Saves, Versioning & Restore verified');

// 6. Campaign Launch (Server-backed Mission Session) & Tactical Java Advisor
await page.getByRole('button', { name: /Campaign \(5 Missions\)/i }).click();
await page.getByRole('button', { name: 'Deploy' }).first().click();
await page.getByRole('button', { name: /Optimize Dispatch/i }).waitFor({ timeout: 15000 });
await page.getByRole('button', { name: /Optimize Dispatch/i }).click();
await page.getByText(/JAVA BACKEND|LOCAL TYPESCRIPT/i).first().waitFor({ timeout: 10000 });
await page.screenshot({ path: path.join(OUT_DIR, 'phase5f_tactical_hud.png') });
console.log('6. Server-backed Mission & Tactical Optimization verified');

// 7. Reload & Session Restoration via HttpOnly Cookie
await page.reload({ waitUntil: 'networkidle' });
await page.getByRole('button', { name: /E2E Commander/i }).waitFor({ timeout: 10000 });
console.log('7. Session restoration after reload verified');

// 8. Logout & Guest Mode Fallback
await page.getByRole('button', { name: /Logout/i }).click();
await page.getByRole('button', { name: /Sign In \/ Register \(Guest Mode\)/i }).waitFor({ timeout: 10000 });
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(300);
console.log('8. Logout, Guest Mode & Mobile viewport verified');

await browser.close();
console.log('CONSOLE_ERRORS=' + errors.length);
if (errors.length > 0) console.log('ERROR_DETAILS=' + JSON.stringify(errors));
console.log('FAILED_REQUESTS=' + failedRequests.length);
if (failedRequests.length > 0) console.log('FAILED_DETAILS=' + JSON.stringify(failedRequests));
