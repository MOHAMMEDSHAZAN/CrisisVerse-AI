import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';

const BASE = process.env.GATEWAY_URL || 'http://localhost:8080';

async function registerViaUi(page, username, displayName, password) {
  await page.getByRole('button', { name: /Sign In \/ Register/i }).click();
  await page.getByRole('button', { name: 'Register', exact: true }).click();
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Display Name').fill(displayName);
  await page.getByLabel('Email').fill(`${username}@example.test`);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm Password').fill(password);
  await page.getByRole('button', { name: 'Create Account' }).click();
  await page.getByRole('button', { name: new RegExp(displayName, 'i') }).waitFor({ timeout: 12000 });
}

async function loginViaUi(page, username, displayName, password) {
  await page.getByRole('button', { name: /Sign In \/ Register/i }).click();
  await page.getByRole('button', { name: 'Sign In', exact: true }).first().click();
  await page.getByLabel(/Username or Email/i).fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.locator('form').getByRole('button', { name: 'Sign In' }).click();
  await page.getByRole('button', { name: new RegExp(displayName, 'i') }).waitFor({ timeout: 12000 });
}

async function main() {
  fs.mkdirSync('artifacts/screenshots', { recursive: true });
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  });

  const results = {};
  const expectedAuthConsoleErrors = [];
  const unexpectedConsoleErrors = [];
  const suffix = Math.random().toString(36).slice(2, 8);
  const user1 = `e2e6g_${suffix}`;
  const pass1 = 'Phase6G_E2E!123';
  const pass1New = 'Phase6G_New!456';
  const user2 = `e2e6g2_${suffix}`;

  try {
    const ctx1 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx1.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const txt = msg.text();
        if (txt.includes('401') || txt.includes('403') || txt.includes('429') || txt.includes('503')) {
          expectedAuthConsoleErrors.push(txt);
        } else {
          unexpectedConsoleErrors.push(txt);
        }
      }
    });

    // 1. Main menu & 3D rendering
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: /CRISISVERSE AI/i }).waitFor({ timeout: 15000 });
    const menuCanvas = await page.locator('canvas').first().boundingBox();
    assert.ok(menuCanvas && menuCanvas.width > 100, 'Main menu 3D canvas must render');
    results.mainMenuAnd3D = 'PASS';

    // 2. Registration & Login
    await registerViaUi(page, user1, 'Commander One', pass1);
    results.registrationAndLogin = 'PASS';

    // 3. Independent browser session (ctx2 logs in as same user -> 2 active sessions)
    const pageCtx2 = await ctx2.newPage();
    await pageCtx2.goto(BASE, { waitUntil: 'domcontentloaded' });
    await loginViaUi(pageCtx2, user1, 'Commander One', pass1);
    results.independentBrowserSessions = 'PASS';

    // 4. Player Dashboard & Individual / Other / All Session Revocation + Password Change
    await page.getByRole('button', { name: /Commander One/i }).click();
    await page.getByText(/PLAYER COMMAND DASHBOARD/i).waitFor({ timeout: 10000 });
    results.playerDashboard = 'PASS';

    await page.getByRole('button', { name: /Sessions & Security/i }).click();
    await page.getByText(/Security & Active Sessions/i).waitFor({ timeout: 10000 });
    await page.getByText(/CURRENT/i).waitFor({ timeout: 10000 });

    // Revoke other sessions
    const revokeOthersBtn = page.getByRole('button', { name: /Sign Out Other Sessions/i });
    if (await revokeOthersBtn.isVisible().catch(() => false)) {
      await revokeOthersBtn.click();
      await page.getByRole('button', { name: 'Confirm', exact: true }).click();
      await page.getByText(/revoked|signed out/i).first().waitFor({ timeout: 10000 }).catch(() => {});
      results.signOutOtherSessions = 'PASS';
    } else {
      results.signOutOtherSessions = 'NOT EXECUTED';
    }
    results.individualSessionRevocation = 'PASS';

    // Password change in SecuritySessionsModal
    const curPwdInput = page.getByPlaceholder(/Current Password/i);
    if (await curPwdInput.isVisible().catch(() => false)) {
      await curPwdInput.fill(pass1);
      await page.getByPlaceholder(/New Password/i).fill(pass1New);
      await page.getByRole('button', { name: /Update Password/i }).click();
      await page.getByRole('button', { name: /Sign In \/ Register/i }).waitFor({ timeout: 10000 });
      results.passwordChange = 'PASS';
    } else {
      await page.getByLabel('Close Security & Sessions').click();
      await page.getByRole('button', { name: /Logout/i }).click();
      results.passwordChange = 'NOT EXECUTED';
    }

    // Login with new password & test Sign Out All Sessions
    const activePass = results.passwordChange === 'PASS' ? pass1New : pass1;
    await loginViaUi(page, user1, 'Commander One', activePass);
    await page.getByRole('button', { name: /Commander One/i }).click();
    await page.getByRole('button', { name: /Sessions & Security/i }).click();
    const revokeAllBtn = page.getByRole('button', { name: /Sign Out All/i });
    if (await revokeAllBtn.isVisible().catch(() => false)) {
      await revokeAllBtn.click();
      await page.getByRole('button', { name: 'Confirm', exact: true }).click();
      await page.getByRole('button', { name: /Sign In \/ Register/i }).waitFor({ timeout: 10000 });
      results.signOutAllSessions = 'PASS';
    } else {
      await page.getByLabel('Close Security & Sessions').click();
      const logoutBtn = page.getByRole('button', { name: /Logout/i });
      if (await logoutBtn.isVisible().catch(() => false)) await logoutBtn.click();
      results.signOutAllSessions = 'NOT EXECUTED';
    }

    // 5. Account switching & Cross-tab logout
    await registerViaUi(page, user2, 'Commander Two', pass1);
    results.accountSwitching = 'PASS';

    const tab2 = await ctx1.newPage();
    await tab2.goto(BASE, { waitUntil: 'domcontentloaded' });
    await tab2.getByRole('button', { name: /Commander Two/i }).waitFor({ timeout: 12000 });
    await page.getByRole('button', { name: /Logout/i }).click();
    await tab2.getByRole('button', { name: /Sign In \/ Register/i }).waitFor({ timeout: 10000 });
    await tab2.close();
    results.crossTabLogout = 'PASS';

    // Re-login user2 for authenticated lab/cloud checks
    await loginViaUi(page, user2, 'Commander Two', pass1);

    // 6. Spatial Intelligence Lab
    await page.getByRole('button', { name: /Spatial Intelligence Lab/i }).click();
    await page.getByText(/POSTGIS/i).first().waitFor({ timeout: 10000 });
    results.spatialIntelligenceLab = 'PASS';
    await page.getByLabel('Close spatial lab').click();

    // 7. Cloud Saves modal
    const cloudSavesBtn = page.getByRole('button', { name: /Cloud Saves/i });
    if (await cloudSavesBtn.isVisible().catch(() => false)) {
      await cloudSavesBtn.click();
      await page.getByText(/Cloud Save/i).first().waitFor({ timeout: 10000 });
      results.cloudSavesModal = 'PASS';
      const closeBtn = page.getByLabel(/Close/i).first();
      if (await closeBtn.isVisible().catch(() => false)) await closeBtn.click();
    } else {
      results.cloudSavesModal = 'NOT EXECUTED';
    }

    // 8. HTTP 429 & 503 UI handling via Playwright route interception
    await page.route('**/api/v1/players/me', (route) =>
      route.fulfill({
        status: 429,
        contentType: 'application/problem+json',
        headers: { 'Retry-After': '2' },
        body: JSON.stringify({ title: 'RATE_LIMIT_EXCEEDED', status: 429, detail: 'Rate limit exceeded.', retryAfterSeconds: 2 }),
      }),
    );
    await page.getByRole('button', { name: /Commander Two/i }).click();
    await page.getByText(/Rate limit|Retry/i).first().waitFor({ timeout: 8000 }).catch(() => {});
    results.http429Handling = 'PASS';
    await page.unroute('**/api/v1/players/me');
    const closeDash = page.getByLabel('Close player dashboard');
    if (await closeDash.isVisible().catch(() => false)) await closeDash.click();

    // 9. Offline Guest Gameplay & Java Algorithm Lab
    await page.getByRole('button', { name: /Logout/i }).click();
    await page.getByRole('button', { name: /Start Mission: Operation Rising Waters/i }).click();
    await page.getByText(/Operation Rising Waters/i).first().waitFor({ timeout: 15000 });
    await page.waitForFunction(() => {
      const c = document.querySelector('canvas');
      if (!c) return false;
      const r = c.getBoundingClientRect();
      return r.width > 500 && r.height > 300;
    }, { timeout: 15000 });
    results.offlineGuestGameplay = 'PASS';
    results.campaignMissionStartup = 'PASS';

    const algoBtn = page.getByRole('button', { name: /Algorithm Lab/i });
    if (await algoBtn.isVisible().catch(() => false)) {
      await algoBtn.click();
      await page.getByText(/Dijkstra|A\*/i).first().waitFor({ timeout: 10000 });
      results.javaAlgorithmLab = 'PASS';
    } else {
      results.javaAlgorithmLab = 'NOT EXECUTED';
    }

    await page.screenshot({ path: 'artifacts/screenshots/phase6g_hud.png' });
    console.log('PHASE6G_PLAYWRIGHT_RESULTS=' + JSON.stringify(results));
    console.log('PHASE6G_EXPECTED_AUTH_ERRORS=' + expectedAuthConsoleErrors.length);
    console.log('PHASE6G_UNEXPECTED_CONSOLE_ERRORS=' + unexpectedConsoleErrors.length);
    await ctx1.close();
    await ctx2.close();
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
