// Screenshot the page against the sample report. Usage: node scripts/shot.mjs <outDir>
import { chromium } from 'playwright';
import { execFileSync, spawn } from 'node:child_process';
const out = process.argv[2] || 'scripts/out';
const sample = execFileSync('node', ['scripts/sample.mjs']).toString();
const srv = spawn('node', ['server.js'], { env: { ...process.env, PORT: '3111' }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
await page.route('**/api/report*', (rt) => rt.fulfill({ contentType: 'application/json', body: sample }));
await page.route('**/fonts.g*/**', (rt) => rt.abort());
await page.goto('http://localhost:3111/');
await page.waitForSelector('figure canvas');
const n = await page.locator('figure canvas').count();
for (let i = 0; i < n; i++) {
  const data = await page.locator('figure canvas').nth(i).evaluate((c) => c.toDataURL('image/png'));
  (await import('node:fs')).writeFileSync(`${out}/card${i + 1}.png`, Buffer.from(data.split(',')[1], 'base64'));
}
await page.screenshot({ path: `${out}/page.png`, fullPage: true });
console.log('cards', n, 'errors', JSON.stringify(errors));
await browser.close(); srv.kill();
