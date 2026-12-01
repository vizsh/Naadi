// The page as a cheap phone on mobile data sees it: 375 px, 4× slower CPU, Fast 3G.
// Records first contentful paint, largest contentful paint, and the bytes on the wire for
// `/` and `/floor`, then checks the landing budgets:
//   JavaScript before first paint ≤ 250 KB compressed · FCP ≤ 2.5 s · no .glb before first paint.
//   node scripts/perf-budget.mjs [baseUrl] [--json]     (needs `next start -p 3001`)
import puppeteer, { PredefinedNetworkConditions } from 'puppeteer-core';
import { existsSync } from 'node:fs';

const base = process.argv.find((a) => a.startsWith('http')) || 'http://localhost:3001';
const asJson = process.argv.includes('--json');
const ROUTES = process.argv.includes('--landing') ? ['/'] : ['/', '/floor'];
const BUDGET = { jsKB: 250, fcpMs: 2500 };
const executablePath = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium-browser'].filter(Boolean).find((p) => existsSync(p));
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function measure(route) {
  // a fresh profile per route: no cache, no service worker from an earlier visit
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setBypassServiceWorker(true);
  await page.setViewport({ width: 375, height: 812, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await page.setUserAgent('Mozilla/5.0 (Linux; Android 11; Redmi 9A) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36');
  const cdp = await page.createCDPSession();
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await page.emulateNetworkConditions(PredefinedNetworkConditions['Fast 3G']);
  await page.emulateCPUThrottling(4);
  const t0 = { v: 0 };
  const reqs = new Map();
  cdp.on('Network.requestWillBeSent', (e) => { if (!t0.v) t0.v = e.timestamp; reqs.set(e.requestId, { url: e.request.url, start: (e.timestamp - t0.v) * 1000, type: e.type, bytes: 0 }); });
  cdp.on('Network.responseReceived', (e) => { const r = reqs.get(e.requestId); if (r) r.type = e.type; });
  cdp.on('Network.loadingFinished', (e) => { const r = reqs.get(e.requestId); if (r) { r.bytes = e.encodedDataLength; r.end = (e.timestamp - t0.v) * 1000; } });
  await page.evaluateOnNewDocument(() => {
    window.__lcp = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
  });
  await page.goto(base + route, { waitUntil: 'load', timeout: 180000 });
  await new Promise((r) => setTimeout(r, 6000));
  const paint = await page.evaluate(() => ({
    fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0,
    lcp: window.__lcp,
    nav: performance.timeOrigin,
  }));
  await ctx.close();
  const all = [...reqs.values()].filter((r) => r.bytes > 0);
  const js = (until) => all.filter((r) => (r.type === 'Script' || /\.m?js(\?|$)/.test(r.url)) && (until === undefined || r.start <= until)).reduce((a, r) => a + r.bytes, 0);
  const glbBefore = all.filter((r) => /\.glb(\?|$)/.test(r.url) && r.start <= paint.fcp).map((r) => r.url.split('/').pop());
  if (process.argv.includes('--verbose')) for (const r of all.sort((a, b) => a.start - b.start)) console.log(`  ${String(Math.round(r.start)).padStart(6)}–${String(Math.round(r.end ?? 0)).padStart(6)} ms ${String(Math.round(r.bytes / 1024)).padStart(5)} KB ${r.type.padEnd(10)} ${r.url.replace(base, '').slice(0, 90)}`);
  return {
    route,
    fcpMs: Math.round(paint.fcp),
    lcpMs: Math.round(paint.lcp),
    jsBeforePaintKB: Math.round(js(paint.fcp) / 1024),
    jsTotalKB: Math.round(js() / 1024),
    totalKB: Math.round(all.reduce((a, r) => a + r.bytes, 0) / 1024),
    glbKB: Math.round(all.filter((r) => /\.glb(\?|$)/.test(r.url)).reduce((a, r) => a + r.bytes, 0) / 1024),
    glbBeforePaint: glbBefore,
    requests: all.length,
  };
}

const out = [];
for (const r of ROUTES) out.push(await measure(r));
await browser.close();
if (asJson) console.log(JSON.stringify(out, null, 2));
else for (const r of out) console.log(`${r.route.padEnd(7)} FCP ${r.fcpMs} ms · LCP ${r.lcpMs} ms · JS before paint ${r.jsBeforePaintKB} KB · JS ${r.jsTotalKB} KB · all ${r.totalKB} KB (${r.requests} requests) · .glb ${r.glbKB} KB${r.glbBeforePaint.length ? ` · glb before paint: ${r.glbBeforePaint.join(', ')}` : ''}`);
const land = out[0];
const fails = [];
if (land.jsBeforePaintKB > BUDGET.jsKB) fails.push(`landing JS before first paint ${land.jsBeforePaintKB} KB > ${BUDGET.jsKB} KB`);
if (land.fcpMs > BUDGET.fcpMs) fails.push(`landing first paint ${land.fcpMs} ms > ${BUDGET.fcpMs} ms`);
if (land.glbBeforePaint.length) fails.push(`.glb fetched before first paint: ${land.glbBeforePaint.join(', ')}`);
if (fails.length) { console.error('\nOver budget:\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('\nLanding within budget.');
