import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';

const BASE = process.env.GATEWAY_URL || 'http://localhost:8080';

async function main() {
  fs.mkdirSync('artifacts/screenshots', { recursive: true });
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  });

  const results = {};
  const consoleErrors = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    context.on('page', (p) => {
      p.on('response', async (res) => {
        if (res.url().includes('/api/v1/auth/')) {
          const reqHeaders = await res.request().allHeaders().catch(() => res.request().headers());
          const resHeaders = await res.allHeaders().catch(() => ({}));
          const cookieStr = reqHeaders['cookie'] || '';
          const cookiePairs = cookieStr.split(';').map((c) => c.trim()).filter(Boolean);
          const cookieNames = cookiePairs.map((c) => c.split('=')[0]);
          const xsrfEntry = cookiePairs.find((c) => c.startsWith('XSRF-TOKEN='));
          const xsrfCookieVal = xsrfEntry ? xsrfEntry.slice('XSRF-TOKEN='.length) : null;
          const xsrfHeaderVal = reqHeaders['x-xsrf-token'] || null;
          const setCookieNames = (resHeaders['set-cookie'] || '')
            .split('\n')
            .map((l) => l.trim().split('=')[0])
            .filter(Boolean);
          console.log('E2E_AUTH_TRACE:', JSON.stringify({
            method: res.request().method(),
            path: new URL(res.url()).pathname,
            status: res.status(),
            cookieNames,
            hasXsrfHeader: Boolean(xsrfHeaderVal),
            xsrfCookieLen: xsrfCookieVal ? xsrfCookieVal.length : 0,
            xsrfHeaderLen: xsrfHeaderVal ? xsrfHeaderVal.length : 0,
            csrfCookieMatchesHeader: Boolean(xsrfCookieVal && xsrfHeaderVal && xsrfCookieVal === xsrfHeaderVal),
            setCookieNames,
          }));
        }
      });
    });
    const page = await context.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    // 1. Main menu & 3D WebGL backdrop
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: /CRISISVERSE AI/i }).waitFor({ timeout: 15000 });
    const canvasBox = await page.locator('canvas').first().boundingBox();
    assert.ok(canvasBox && canvasBox.width > 100 && canvasBox.height > 100, '3D canvas must render');
    results.mainMenuAnd3D = 'PASS';
    await page.screenshot({ path: 'artifacts/screenshots/phase6f_main_menu.png' });

    // 2. Register disposable account via UI
    const suffix = Math.random().toString(36).slice(2, 9);
    await page.getByRole('button', { name: /Sign In \/ Register/i }).click();
    await page.getByRole('button', { name: 'Register', exact: true }).click();
    await page.getByLabel('Username').fill(`e2e_${suffix}`);
    await page.getByLabel('Display Name').fill('E2E Commander');
    await page.getByLabel('Email').fill(`e2e_${suffix}@example.test`);
    await page.getByLabel('Password', { exact: true }).fill('Phase6F_E2E!123');
    await page.getByLabel('Confirm Password').fill('Phase6F_E2E!123');
    await page.getByRole('button', { name: 'Create Account' }).click();
    await page.getByRole('button', { name: /E2E Commander/i }).waitFor({ timeout: 10000 });
    results.registerAndLogin = 'PASS';

    // 3. Player Dashboard & Security Sessions Modal
    await page.getByRole('button', { name: /E2E Commander/i }).click();
    await page.getByText(/PLAYER COMMAND DASHBOARD/i).waitFor({ timeout: 10000 });
    await page.getByRole('button', { name: /Sessions & Security/i }).click();
    await page.getByText(/CURRENT/i).waitFor({ timeout: 10000 });
    results.securitySessionsModal = 'PASS';
    await page.screenshot({ path: 'artifacts/screenshots/phase6f_security_sessions.png' });
    await page.getByLabel('Close Security & Sessions').click();
    const closeDashboard = page.getByLabel('Close player dashboard');
    if (await closeDashboard.isVisible().catch(() => false)) {
      await closeDashboard.click();
    }

    // 4. Spatial Intelligence Lab (Real PostGIS via Gateway)
    await page.getByRole('button', { name: /Spatial Intelligence Lab/i }).click();
    await page.getByText(/POSTGIS/i).first().waitFor({ timeout: 10000 });
    results.spatialIntelligenceLab = 'PASS';
    await page.screenshot({ path: 'artifacts/screenshots/phase6f_spatial_lab.png' });
    await page.getByLabel('Close spatial lab').click();

    // 5. Cross-tab logout verification
    const tab2 = await context.newPage();
    await tab2.goto(BASE, { waitUntil: 'domcontentloaded' });
    await tab2.getByRole('button', { name: /E2E Commander/i }).waitFor({ timeout: 10000 });
    await page.getByRole('button', { name: /Logout/i }).click();
    await tab2.getByRole('button', { name: /Sign In \/ Register/i }).waitFor({ timeout: 10000 });
    results.crossTabLogout = 'PASS';
    await tab2.close();

    // 6. Guest Gameplay & 3D Tactical HUD
    await page.getByRole('button', { name: /Start Mission: Operation Rising Waters/i }).click();
    await page.getByText(/Operation Rising Waters/i).first().waitFor({ timeout: 15000 });
    await page.waitForFunction(
      () => {
        const c = document.querySelector('canvas');
        if (!c) return false;
        const r = c.getBoundingClientRect();
        return r.width > 500 && r.height > 300;
      },
      { timeout: 15000 },
    );
    const gameCanvas = await page.locator('canvas').first().boundingBox();
    assert.ok(gameCanvas && gameCanvas.width > 500, '3D digital twin canvas must render in mission');
    results.missionAnd3DGameplay = 'PASS';
    await page.screenshot({ path: 'artifacts/screenshots/phase6f_tactical_hud.png' });

    console.log('PLAYWRIGHT_E2E_RESULTS=' + JSON.stringify(results));
    console.log('PLAYWRIGHT_CONSOLE_ERRORS=' + consoleErrors.length);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
