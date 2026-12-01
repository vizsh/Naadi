// The landing hero's text sits over the live 3D shed. For each of the four scroll stages and
// three widths, this hides the text, photographs what is behind each line, and checks that the
// darkest 2% of those pixels still give the line's colour a contrast of at least 4.5:1.
//   node scripts/check-hero-contrast.mjs     (needs `next start -p 3001`)
import puppeteer from 'puppeteer-core';
import { existsSync } from 'node:fs';
import { PNG } from 'pngjs';

const base = process.argv.find((a) => a.startsWith('http')) || 'http://localhost:3001';
const executablePath = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].filter(Boolean).find((p) => existsSync(p));
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

let worst = Infinity;
const rows = [];
for (const [w, h] of [[1440, 900], [1024, 768], [375, 812]]) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, isMobile: w < 720, hasTouch: w < 720 });
  await page.goto(base + '/', { waitUntil: 'load', timeout: 90000 });
  await page.waitForSelector('.flight-canvas.is-ready', { timeout: 60000 }).catch(() => {});
  for (const [stage, at] of [[0, 0], [1, 0.4], [2, 0.7], [3, 0.97]]) {
    await page.evaluate((p) => { const s = document.querySelector('.flight'); const top = s.getBoundingClientRect().top + scrollY; scrollTo(0, top + p * (s.offsetHeight - innerHeight)); }, at);
    await new Promise((r) => setTimeout(r, 1600));
    const lines = await page.evaluate(() => [...document.querySelectorAll('.flight-panel h1, .flight-panel h2, .flight-panel p')].map((e) => {
      const r = e.getBoundingClientRect(); const c = getComputedStyle(e).color.match(/\d+/g).map(Number);
      return { tag: e.tagName, x: r.left, y: r.top, w: r.width, h: r.height, c };
    }).filter((l) => l.w > 0 && l.h > 0));
    await page.addStyleTag({ content: '.flight-panel, .flight-panel * { visibility: hidden !important; }' });
    await new Promise((r) => setTimeout(r, 300));
    const shot = PNG.sync.read(await page.screenshot({ type: 'png' }));
    await page.evaluate(() => { const s = [...document.querySelectorAll('style')].pop(); s.remove(); });
    for (const l of lines) {
      const ls = [];
      for (let y = Math.max(0, Math.floor(l.y)); y < Math.min(shot.height, l.y + l.h); y += 2)
        for (let x = Math.max(0, Math.floor(l.x)); x < Math.min(shot.width, l.x + l.w); x += 2) {
          const i = (y * shot.width + x) * 4; ls.push(lum(shot.data[i], shot.data[i + 1], shot.data[i + 2]));
        }
      ls.sort((a, b) => a - b);
      const bg = ls[Math.floor(ls.length * 0.02)] ?? 1;
      const r = ratio(bg, lum(...l.c));
      worst = Math.min(worst, r);
      rows.push(`${String(w).padStart(4)} px · stage ${stage} · ${l.tag.toLowerCase().padEnd(2)} ${r.toFixed(2)}:1${r < 4.5 ? '  ✗' : ''}`);
    }
  }
  await page.close();
}
await browser.close();
console.log(rows.join('\n'));
console.log(`\nLowest contrast: ${worst.toFixed(2)}:1`);
if (worst < 4.5) process.exit(1);
