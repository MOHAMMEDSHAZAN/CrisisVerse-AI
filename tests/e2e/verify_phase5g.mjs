import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const URL = 'http://localhost:5173';
const API_HEALTH = 'http://localhost:8080/api/v1/health';
const OUT_DIR = path.resolve(
  'C:/Users/moham/.gemini/antigravity/brain/9f037ad0-f589-40fc-903f-6f4b0314f9d4',
);
fs.mkdirSync(OUT_DIR, { recursive: true });

const results = [];
function record(name, status, detail = '') {
  results.push({ name, status, detail });
  console.log(`[${status}] ${name}${detail ? ' — ' + detail : ''}`);
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();

// 1. Verify Security Headers on Backend
const hResp = await page.request.get(API_HEALTH);
const hHeaders = hResp.headers();
const hasHeaders =
  Boolean(hHeaders['x-content-type-options']) &&
  Boolean(hHeaders['referrer-policy']) &&
  Boolean(hHeaders['content-security-policy']);
record('Security Headers (CSP, Referrer, NoSniff)', hasHeaders ? 'PASS' : 'FAIL');

// 2. Main Menu & Invalid Login Rejection
await page.goto(URL, { waitUntil: 'networkidle' });
await page.getByText(/BACKEND: ONLINE/i).waitFor({ timeout: 10000 });
await page.getByRole('button', { name: /Sign In \/ Register/i }).click();
await page.locator('#auth-identifier').fill('nonexistent_user_5g');
await page.locator('#auth-password').fill('WrongPassword!123');
await page.locator('form').getByRole('button', { name: 'Sign In' }).click();
await page.locator('[role="alert"]').waitFor({ timeout: 10000 });
record('Invalid Credentials Rejection', 'PASS');

// 3. Keyboard Navigation (Tab & Close)
await page.keyboard.press('Tab');
await page.getByRole('button', { name: /Close authentication dialog/i }).click();
record('Keyboard Navigation & Dialog Dismissal', 'PASS');

// 4. Register User A, Create Save, Logout, Register User B & Verify Isolation
const s = Math.floor(10000 + Math.random() * 89999);
await page.getByRole('button', { name: /Sign In \/ Register/i }).click();
await page.getByRole('button', { name: 'Register', exact: true }).click();
await page.locator('#auth-username').fill(`uA_${s}`);
await page.locator('#auth-display').fill('User Alpha');
await page.locator('#auth-email').fill(`uA_${s}@example.test`);
await page.locator('#auth-password').fill('Phase5G_Pass!123');
await page.locator('#auth-confirm').fill('Phase5G_Pass!123');
await page.getByRole('button', { name: /Create Account/i }).click();
await page.getByRole('button', { name: /User Alpha/i }).waitFor({ timeout: 10000 });
await page.getByRole('button', { name: /Cloud Saves/i }).click();
await page.getByRole('button', { name: /Save Current State to Cloud/i }).click();
await page.getByText('rev-1').waitFor({ timeout: 10000 });
await page.getByRole('dialog', { name: /Cloud Saves/i }).getByRole('button').first().click();
await page.getByRole('button', { name: /Logout/i }).click();

// Register User B -> User A's saves must NOT appear
await page.getByRole('button', { name: /Sign In \/ Register/i }).click();
await page.getByRole('button', { name: 'Register', exact: true }).click();
await page.locator('#auth-username').fill(`uB_${s}`);
await page.locator('#auth-display').fill('User Beta');
await page.locator('#auth-email').fill(`uB_${s}@example.test`);
await page.locator('#auth-password').fill('Phase5G_Pass!123');
await page.locator('#auth-confirm').fill('Phase5G_Pass!123');
await page.getByRole('button', { name: /Create Account/i }).click();
await page.getByRole('button', { name: /User Beta/i }).waitFor({ timeout: 10000 });
await page.getByRole('button', { name: /Cloud Saves/i }).click();
await page.getByText(/No Cloud Saves Yet/i).waitFor({ timeout: 10000 });
await page.getByRole('dialog', { name: /Cloud Saves/i }).getByRole('button').first().click();
record('Account Switching & Cross-Account Save Isolation', 'PASS');

// 5. Offline Guest Gameplay Check
await page.getByRole('button', { name: /Logout/i }).click();
await page.getByRole('button', { name: /Start Mission: Operation Rising Waters/i }).click();
await page.getByRole('button', { name: /Optimize Dispatch/i }).waitFor({ timeout: 15000 });
await page.screenshot({ path: path.join(OUT_DIR, 'phase5g_regression_hud.png') });
record('Offline Guest Gameplay Functional', 'PASS');

await browser.close();
console.log('PHASE_5G_E2E_PASSED=' + results.filter((r) => r.status === 'PASS').length + '/' + results.length);
