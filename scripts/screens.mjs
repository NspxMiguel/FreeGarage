// Drives the real FreeGarage with Playwright and saves screenshots to docs/screens/.
// Usage: bun scripts/screens.mjs   (PLAYWRIGHT_DIR points at an installed playwright package)
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join, resolve } from 'node:path';

const PW = process.env.PLAYWRIGHT_DIR || join(homedir(), 'Code/nspx-play/node_modules/playwright');
const { webkit, devices } = await import(PW + '/index.mjs');
const root = resolve(import.meta.dir, '..');
const out = join(root, 'docs/screens');
mkdirSync(out, { recursive: true });
const port = 8791, base = `http://127.0.0.1:${port}`;
const py = process.env.FG_PYTHON || join(root, '.venv/bin/python');
async function startServer() {          // a fresh data folder each time, so every run starts at the first-run dialog
  const home = mkdtempSync(join(tmpdir(), 'fg-'));
  const srv = spawn(py, ['-m', 'freegarage', '--no-open', '--port', String(port), '--home', home], { cwd: root, stdio: 'inherit' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base + '/api/state')).ok) break; } catch {} await Bun.sleep(100); }
  return srv;
}

const fixture = (await Bun.$`${py} ${join(root, 'scripts/garage_fixture.py')}`.quiet()).stdout.toString();
const browser = await webkit.launch();
async function run(tag, scheme, ctxOpts) {
  const srv = await startServer();
  const ctx = await browser.newContext({ ...ctxOpts, colorScheme: scheme, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(String(e))); // Playwright injects a <style> for each screenshot, which our strict CSP refuses; that message is not an app error.
  page.on('console', m => m.type() === 'error' && !/Refused to apply a stylesheet/.test(m.text()) && errors.push(m.text()));
  const ext = [];  page.on('request', r => { const u = new URL(r.url()); if (u.hostname !== '127.0.0.1') ext.push(r.url()); });
  await page.goto(base + '/'); await page.waitForSelector('.wizard .sheet');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/${tag}-1-setup-console.png` });
  await page.getByRole('button', { name: /PS5, regular/ }).click(); await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/${tag}-2-setup-garlic.png` });
  await page.getByRole('button', { name: 'Agree' }).click(); await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/${tag}-3-setup-safety.png` });
  await page.getByRole('button', { name: 'Continue' }).click(); await page.waitForTimeout(900);
  await page.getByRole('button', { name: 'Finish setup' }).click(); await page.waitForSelector('.wizard', { state: 'hidden' }); await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${tag}-4-home.png` });
  await page.getByRole('button', { name: 'Try the demo save' }).click(); await page.waitForSelector('.hero'); await page.waitForTimeout(600);
  const input = page.locator('input[type=number]').first();
  await input.fill('15000'); await input.dispatchEvent('input'); await page.waitForSelector('.bar:not([hidden])'); await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${tag}-5-money.png` });
  await page.getByRole('button', { name: 'Save', exact: true }).click(); await page.waitForSelector('.toast.ok'); await page.waitForTimeout(3800);
  await page.route('**/feature/garage', r => r.fulfill({ contentType: 'application/json', body: fixture }));   // made-up cars: the demo save has no garage
  await page.locator('#nav button', { hasText: 'Garage' }).click(); await page.waitForSelector('.rows li'); await page.waitForTimeout(500);
  await page.locator('.rows li .btn', { hasText: 'Edit' }).first().click(); await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${tag}-6-garage.png` });
  await page.locator('#nav button', { hasText: 'Backups' }).click(); await page.waitForSelector('.rows li'); await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${tag}-7-backups.png` });
  await page.locator('#nav button', { hasText: 'Privacy' }).click(); await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${tag}-8-privacy.png` });
  console.log(tag, 'page errors:', errors.length ? errors : 'none', '| requests outside 127.0.0.1:', ext.length ? ext : 'none');
  await ctx.close(); srv.kill(); await Bun.sleep(300);
}
try {
  await run('desktop-light', 'light', { viewport: { width: 1280, height: 860 } });
  await run('desktop-dark', 'dark', { viewport: { width: 1280, height: 860 } });
  await run('mobile-light', 'light', { ...devices['iPhone 15'] });
} finally { await browser.close(); }
