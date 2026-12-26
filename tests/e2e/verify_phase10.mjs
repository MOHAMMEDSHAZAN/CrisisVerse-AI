import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL || 'http://localhost:8080';

async function registerUser(prefix) {
  const s = Math.random().toString(36).slice(2, 10);
  const res = await fetch(`${BASE_URL}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: `${prefix}_${s}`,
      email: `${prefix}_${s}@example.com`,
      displayName: prefix,
      password: 'MpE2ePass!123',
    }),
  });
  assert.equal(res.status, 201);
  return (await res.json()).accessToken;
}

async function main() {
  // 1. Verify multi-player authoritative API lifecycle across two independent authenticated accounts
  const t1 = await registerUser('e2emp1');
  const t2 = await registerUser('e2emp2');

  const createRes = await fetch(`${BASE_URL}/api/v1/multiplayer/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t1}` },
    body: JSON.stringify({ mode: 'COOPERATIVE', scenarioId: 'bengaluru-ulsoor-monsoon', maxPlayers: 4 }),
  });
  assert.equal(createRes.status, 201);
  const roomId = (await createRes.json()).room.id;

  const joinRes = await fetch(`${BASE_URL}/api/v1/multiplayer/rooms/${roomId}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t2}` },
    body: JSON.stringify({ role: 'MEDICAL' }),
  });
  assert.equal(joinRes.status, 200);

  const startRes = await fetch(`${BASE_URL}/api/v1/multiplayer/rooms/${roomId}/start`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${t1}` },
  });
  assert.equal(startRes.status, 200);

  const cmdRes = await fetch(`${BASE_URL}/api/v1/multiplayer/rooms/${roomId}/commands`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t2}` },
    body: JSON.stringify({ commandId: 'e2e-cmd-1', expectedServerTick: 0, actionType: 'DISPATCH', protocolVersion: '1.0' }),
  });
  assert.equal(cmdRes.status, 200);
  const cmdData = await cmdRes.json();
  assert.equal(cmdData.room.serverTick, 1);

  const completeRes = await fetch(`${BASE_URL}/api/v1/multiplayer/rooms/${roomId}/complete`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${t1}` },
  });
  assert.equal(completeRes.status, 200);

  // 2. Verify Multiplayer UI in Playwright
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Multiplayer Command/i }).click();
  await page.getByText(/Real-Time Multiplayer Command Center \(Phase 10A–10E\)/i).waitFor({ timeout: 10000 });
  await page.getByRole('button', { name: /Verified Leaderboard/i }).click();
  await page.getByRole('button', { name: /Tournaments/i }).click();

  fs.mkdirSync('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/phase10_multiplayer.png' });

  await browser.close();
  assert.equal(pageErrors.length, 0, `Unexpected pageerrors: ${pageErrors.join('; ')}`);
  console.log('PHASE10_E2E_VERIFIED');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
