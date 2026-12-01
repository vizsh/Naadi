// Text that sticks out past the viewport, per route, in one language and width.
//   node scripts/check-overflow.mjs [hi|mr|en] [width]     (needs `next start -p 3001`)
import puppeteer from 'puppeteer-core';
const base = 'http://localhost:3001';
const lang = process.argv[2] || 'hi';
const W = Number(process.argv[3] || 375);
const ROUTES = ['/', '/floor', '/machine/L03', '/machine/L01', '/agents', '/repair', '/simulate', '/lab', '/analyse', '/cluster', '/rulebook', '/model', '/story'];
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: W, height: 812, isMobile: W < 720, hasTouch: W < 720, deviceScaleFactor: 1 });
await page.goto(base + '/floor', { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => {});
await page.evaluate((l) => { const k = 'naadi-v1'; const v = JSON.parse(localStorage.getItem(k) || '{"state":{},"version":0}'); v.state.lang = l; localStorage.setItem(k, JSON.stringify(v)); }, lang);
for (const route of ROUTES) {
  await page.goto(base + route, { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => {});
  await new Promise((r) => setTimeout(r, 2000));
  const res = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const doc = document.documentElement.scrollWidth;
    const out = [];
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('.scroll-x, .table-wrap, .tabs, .chart, svg, canvas, dialog:not([open]), [aria-hidden="true"], .sr-only, .tour, .setup-summary')) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0) continue;
      if (r.right > vw + 1) { const cs = getComputedStyle(el); if (cs.position === 'fixed' && r.left >= vw) continue; out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} right=${Math.round(r.right)} "${(el.textContent || '').trim().slice(0, 30)}"`); }
    }
    return { lang: document.documentElement.lang, doc, vw, out: out.slice(0, 6) };
  });
  console.log(route, res.lang, `scrollW=${res.doc}/${res.vw}`, res.out.length ? '\n   ' + res.out.join('\n   ') : 'ok');
}
await browser.close();
