import { chromium } from 'playwright';

const URL = 'http://localhost:5173';
const errors = [];
const failedRequests = [];

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});
page.on('pageerror', (err) => errors.push(err.message));
page.on('requestfailed', (req) =>
  failedRequests.push(`${req.url()} (${req.failure()?.errorText})`),
);

await page.goto(URL, { waitUntil: 'networkidle' });
const menuTitle = await page.locator('h1').textContent();
const continueDisabled = await page
  .getByRole('button', { name: /Continue Mission/i })
  .isDisabled();
console.log('Menu title:', menuTitle?.trim(), '| Continue disabled:', continueDisabled);

await page.getByRole('button', { name: /Start Mission/i }).click();
await page.waitForSelector('canvas', { timeout: 15000 });
console.log('3D Canvas rendered');

await page.getByRole('button', { name: /RESCUE-04/i }).click();
await page.getByRole('button', { name: /Dispatch RESCUE-04/i }).first().click();
console.log('Dispatched RESCUE-04');

await page.getByRole('button', { name: '4x' }).click();
await page.waitForTimeout(2500);
await page.getByRole('button', { name: 'Save' }).click();
await page.getByTitle('Return to Main Menu').click();

const continueEnabledAfterSave = !(await page
  .getByRole('button', { name: /Continue Mission/i })
  .isDisabled());
console.log('Continue enabled after save:', continueEnabledAfterSave);
await page.getByRole('button', { name: /Continue Mission/i }).click();
await page.waitForSelector('canvas', { timeout: 15000 });
console.log('Resumed saved mission');

console.log('Console errors:', errors.length, errors);
console.log('Failed requests:', failedRequests.length, failedRequests);

await browser.close();
if (errors.length > 0 || failedRequests.length > 0) {
  process.exit(1);
}
