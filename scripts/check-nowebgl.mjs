// With WebGL switched off, every route must still render its page and raise no uncaught errors
// or unhandled rejections. The 3D views fall back to their stills and notes.
//   node scripts/check-nowebgl.mjs [baseUrl]     (needs `next start -p 3001`)
import puppeteer from 'puppeteer-core';
import { existsSync } from 'node:fs';

const base = process.argv.find((a) => a.startsWith('http')) || 'http://localhost:3001';
const ROUTES = ['/', '/floor', '/machine/L03', '/machine/L01', '/agents', '/repair', '/simulate', '/lab', '/analyse', '/cluster', '/rulebook', '/model', '/story', '/kit', '/how', '/no-such-page'];
const executablePath = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium-browser'].filter(Boolean).find((p) => existsSync(p));
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--disable-webgl', '--disable-webgl2', '--disable-3d-apis'] });
let bad = 0;
for (const route of ROUTES) {
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(`uncaught: ${e.message.split('\n')[0]}`));
  await page.evaluateOnNewDocument(() => { window.addEventListener('unhandledrejection', (e) => console.error('unhandledrejection: ' + (e.reason?.message ?? e.reason))); });
  page.on('console', (m) => { if (m.type() === 'error' && /unhandledrejection/.test(m.text())) errs.push(m.text()); });
  await page.goto(base + route, { waitUntil: 'networkidle2', timeout: 60000 }).catch((e) => errs.push(`load: ${e.message}`));
  await new Promise((r) => setTimeout(r, 2500));
  const info = await page.evaluate(() => ({
    h1: document.querySelector('h1')?.textContent?.trim().slice(0, 50) ?? null,
    stopped: document.querySelectorAll('.stopped').length,
    gl: !!document.createElement('canvas').getContext('webgl'),
  }));
  if (!info.h1) errs.push('no h1: the page did not render');
  if (info.stopped) errs.push(`${info.stopped} panel(s) stopped`);
  if (errs.length) bad++;
  console.log(`${errs.length ? '✗' : '✓'} ${route.padEnd(14)} ${info.h1 ?? ''}${errs.length ? '\n    ' + errs.join('\n    ') : ''}`);
  await page.close();
}
await browser.close();
if (bad) { console.error(`\n${bad} route(s) failed without WebGL`); process.exit(1); }
console.log('\nEvery route works without WebGL.');
