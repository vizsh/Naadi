// Every control a thumb can reach must be at least 44 × 44 px. Visits each route on an emulated
// touch phone (375 × 812, coarse pointer) and lists visible buttons, links and inputs smaller than
// that. Links inside running text are exempt, as WCAG 2.5.8 allows for inline targets.
//   node scripts/check-touch.mjs [baseUrl] [--report]     (--report: list, never fail)
import puppeteer from 'puppeteer-core';
import { existsSync } from 'node:fs';

const base = process.argv.find((a) => a.startsWith('http')) || 'http://localhost:3001';
const reportOnly = process.argv.includes('--report');
const ROUTES = ['/', '/floor', '/machine/L03', '/agents', '/repair', '/simulate', '/lab', '/analyse', '/cluster', '/rulebook', '/model', '/story'];
const executablePath = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium-browser'].filter(Boolean).find((p) => existsSync(p));
if (!executablePath) throw new Error('No Chrome or Edge found; set CHROME_PATH');

const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
await page.setViewport({ width: 375, height: 812, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await page.setUserAgent('Mozilla/5.0 (Linux; Android 13; Pixel 6a) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36');

let total = 0;
for (const route of ROUTES) {
  await page.goto(base + route, { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => {});
  await new Promise((r) => setTimeout(r, 2500));
  const res = await page.evaluate(() => {
    const coarse = matchMedia('(pointer: coarse)').matches;
    const out = [];
    const els = document.querySelectorAll('button, a[href], [role="button"], select, input:not([type="hidden"]), [tabindex="0"]');
    for (const el of els) {
      if (el.closest('dialog:not([open]), [aria-hidden="true"], [hidden], .tip')) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0 || cs.pointerEvents === 'none') continue;
      const r = el.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) continue; // visually hidden (sr-only) inputs
      // inline links in running text are exempt (WCAG 2.5.8)
      if (el.tagName === 'A' && cs.display === 'inline' && el.parentElement && /^(P|LI|SPAN|DD|TD|EM|STRONG|SMALL)$/.test(el.parentElement.tagName)) continue;
      // the map's credit line is running text too
      if (el.closest('.maplibregl-ctrl-attrib')) continue;
      // charts and canvases that take focus are large regions, not small targets
      if (el.tagName === 'svg' || el.tagName === 'CANVAS') continue;
      const w = Math.round(r.width), h = Math.round(r.height);
      if (w < 44 || h < 44) out.push(`${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').filter(Boolean).slice(0, 2).join('.') : ''} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}" ${w}×${h}`);
    }
    return { coarse, out };
  });
  total += res.out.length;
  console.log(`${res.out.length ? 'FAIL' : 'ok  '}  ${route}  ·  ${res.out.length} small${res.coarse ? '' : ' (pointer not coarse!)'}`);
  for (const line of res.out.slice(0, 12)) console.log(`        ${line}`);
  if (res.out.length > 12) console.log(`        … and ${res.out.length - 12} more`);
}
await browser.close();
console.log(`\n${total} touch target(s) under 44 px`);
if (total && !reportOnly) process.exit(1);
