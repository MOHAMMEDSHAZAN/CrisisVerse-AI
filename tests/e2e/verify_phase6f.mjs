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
    const page = await context.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    // 1. Main menu & 3D WebGL backdrop
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.getByText('CRISISVERSE AI').waitFor({ timeout: 15000 });
    const canvasBox = await page.locator('canvas').first().boundingBox();
    assert.ok(canvasBox && canvasBox.width > 100 && canvasBox.height > 100, '3D canvas must render');
    results.mainMenuAnd3D = 'PASS';
    await page.screenshot({ path: 'artifacts/screenshots/phase6f_main_menu.png' });

    // 2. Register disposable account via UI
    const suffix = Math.random().toString(36).slice(2, 9);
    await page.getByRole('button', { name: /Sign In \/ Register/i }).click();
    await page.getByRole('button', { name: /Create Account/i }).click();
    await page.getByPlaceholder('Username').fill(`e2e_${suffix}`);
    await page.getByPlaceholder('Email').fill(`e2e_${suffix}@example.test`);
    await page.getByPlaceholder('Display Name').fill('E2E Commander');
    await page.getByPlaceholder('Password').fill('Phase6F_E2E!123');
    await page.getByRole('button', { name: /Register/i }).click();
    await page.getByText(/E2E Commander/i).waitFor({ timeout: 10000 });
    results.registerAndLogin = 'PASS';

    // 3. Player Dashboard & Security Sessions Modal
    await page.getByRole('button', { name: /Player Profile/i }).click();
    await page.getByText(/PLAYER COMMAND DASHBOARD/i).waitFor({ timeout: 10000 });
    await page.getByRole('button', { name: /Sessions & Security/i }).click();
    await page.getByText(/CURRENT/i).waitFor({ timeout: 10000 });
    results.securitySessionsModal = 'PASS';
    await page.screenshot({ path: 'artifacts/screenshots/phase6f_security_sessions.png' });
    await page.getByLabel('Close Security & Sessions').click();
    await page.getByLabel('Close player dashboard').click();

    // 4. Spatial Intelligence Lab (Real PostGIS via Gateway)
    await page.getByRole('button', { name: /Spatial Intelligence Lab/i }).click();
    await page.getByText(/POSTGIS/i).first().waitFor({ timeout: 10000 });
    results.spatialIntelligenceLab = 'PASS';
    await page.screenshot({ path: 'artifacts/screenshots/phase6f_spatial_lab.png' });
    await page.keyboard.press('Escape');

    // 5. Start Mission & verify 3D Tactical HUD
    await page.getByRole('button', { name: /Start Mission/i }).click();
    await page.getByText(/Operation Rising Waters/i).waitFor({ timeout: 15000 });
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
