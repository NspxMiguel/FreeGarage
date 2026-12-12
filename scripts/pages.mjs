// Screenshots of the editing pages with every section open: bun scripts/pages.mjs <page> [<page> ...]
// Parts the demo save cannot read are answered from scripts/page_fixtures.py (shaped like the engine's read()).
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join, resolve } from 'node:path';

const PW = process.env.PLAYWRIGHT_DIR || join(homedir(), 'Code/nspx-play/node_modules/playwright');
const { webkit } = await import(PW + '/index.mjs');
const root = resolve(import.meta.dir, '..'), out = join(root, 'docs/screens');
const pages = process.argv.slice(2); if (!pages.length) { console.log('usage: bun scripts/pages.mjs gear wardrobe ...'); process.exit(1); }
const port = 8792, base = `http://127.0.0.1:${port}`, py = process.env.FG_PYTHON || join(root, '.venv/bin/python');
const fixtures = JSON.parse((await Bun.$`${py} ${join(root, 'scripts/page_fixtures.py')}`.quiet()).stdout.toString());
const garage = (await Bun.$`${py} ${join(root, 'scripts/garage_fixture.py')}`.quiet()).stdout.toString();
const home = mkdtempSync(join(tmpdir(), 'fg-'));
const srv = spawn(py, ['-m', 'freegarage', '--no-open', '--port', String(port), '--home', home], { cwd: root, stdio: 'inherit' });
for (let i = 0; i < 50; i++) { try { if ((await fetch(base + '/api/state')).ok) break; } catch {} await Bun.sleep(100); }
const browser = await webkit.launch();
let bad = 0;
for (const [tag, scheme, vp] of [['desktop-dark', 'dark', { width: 1440, height: 900 }], ['mobile-light', 'light', { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport: vp, colorScheme: scheme, deviceScaleFactor: 1, isMobile: vp.width < 500 });
  const page = await ctx.newPage(); const errors = [], ext = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => m.type() === 'error' && !/Refused to apply a stylesheet/.test(m.text()) && errors.push(m.text()));
  page.on('request', r => { if (new URL(r.url()).hostname !== '127.0.0.1') ext.push(r.url()); });
  await page.route(/\/api\/saves\/[^/]+\/feature\/([a-z0-9_]+)$/, async route => {
    const id = route.request().url().split('/').pop();
    if (id === 'garage') return route.fulfill({ contentType: 'application/json', body: garage });
    if (fixtures[id]) return route.fulfill({ contentType: 'application/json', body: JSON.stringify(fixtures[id]) });
    return route.continue();
  });
  await page.goto(base + '/'); await page.waitForSelector('.wizard .sheet', { timeout: 3000 }).catch(() => {});
  await page.evaluate(async () => { await fetch('/api/setup', { method: 'POST', body: JSON.stringify({ platform: 'ps5', garlic: false, experimental: true }) }); await fetch('/api/demo', { method: 'POST' }); });
  await page.goto(base + '/'); await page.waitForSelector('.page');
  for (const p of pages) {
    await page.getByRole('button', { name: new RegExp('^' + p, 'i') }).first().click(); await page.waitForSelector('.page');
    for (let n = 0; n < 25; n++) { const c = page.locator('.sec-head[aria-expanded="false"]'); if (!(await c.count())) break; await c.first().click(); await page.waitForTimeout(250); }
    await page.waitForTimeout(700);
    const hh = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: vp.width, height: Math.min(hh, 3000) });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/${p}-${tag}.png` });
    await page.setViewportSize(vp);
  }
  console.log(tag, 'page errors:', errors.length ? errors.join(' | ') : 'none', '| requests outside 127.0.0.1:', ext.length ? ext.join(' ') : 'none');
  if (errors.length || ext.length) bad++;
  await ctx.close();
}
await browser.close(); srv.kill(); process.exit(bad ? 1 : 0);
