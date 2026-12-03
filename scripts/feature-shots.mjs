// Screenshots of the docs/23 features at 1440 and 375 px, in English and Hindi, for the report
// and the docs: docs/assets/screens/feat-*.png.   node scripts/feature-shots.mjs [baseUrl]
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync } from 'node:fs';

const base = process.argv.find((a) => a.startsWith('http')) || 'http://localhost:3001';
const out = 'docs/assets/screens';
mkdirSync(out, { recursive: true });
const executablePath = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].filter(Boolean).find((p) => existsSync(p));
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'], protocolTimeout: 120000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(lang, w, path) {
  const page = await browser.newPage();
  const phone = w < 720;
  await page.setViewport({ width: w, height: phone ? 812 : 900, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1 });
  await page.goto(`${base}/floor`, { waitUntil: 'load' });
  await page.evaluate((l) => { const k = 'naadi-v1'; const v = JSON.parse(localStorage.getItem(k) || '{"state":{},"version":0}'); v.state.lang = l; v.state.drawer = 'closed'; localStorage.setItem(k, JSON.stringify(v)); }, lang);
  await page.goto(base + path, { waitUntil: 'load' });
  await wait(path.startsWith('/floor') ? 9000 : 2500);
  return page;
}

const ONLY = process.env.FEAT ? process.env.FEAT.split(',') : null;
const want = (f) => !ONLY || ONLY.includes(f);
for (const lang of ['en', 'hi']) {
  for (const w of [1440, 375]) {
    const tag = `${lang}-${w}`;
    if (want('kampan')) {
      // कंपन: the inspected hero motor with its vibration on, and the simulator's sketch
      const k = await open(lang, w, '/floor');
      if (w < 720) await k.evaluate(() => { const s = document.querySelector('.shed-wrap .shed'); window.scrollBy(0, s.getBoundingClientRect().top - 70); });
      await k.evaluate(() => [...document.querySelectorAll('.shed-ui button')].find((b) => b.getAttribute('aria-pressed') !== null && b.querySelector('use[href="#i-eye"], svg') && /Inspect|निरीक्षण|motor/i.test(b.textContent))?.click());
      await wait(2500);
      await k.evaluate(() => document.querySelector('[data-tour="kampan"]').click());
      await wait(1500);
      await k.screenshot({ path: `${out}/feat-kampan-${tag}.png` });
      await k.close();
      const sm = await open(lang, w, '/simulate');
      await sm.evaluate(() => [...document.querySelectorAll('.sim-faults button')].find((b) => /LSN-01/.test(b.textContent))?.click());
      await sm.evaluate(() => { const m = document.querySelector('.sim-motion'); window.scrollTo(0, m.getBoundingClientRect().top + scrollY - 90); });
      await wait(900);
      await sm.screenshot({ path: `${out}/feat-kampan-sim-${tag}.png` });
      await sm.close();
    }
    if (!want('core')) { console.log('shot', tag); continue; }
    // the floor: the shed first on a desktop
    let p = await open(lang, w, '/floor');
    await p.screenshot({ path: `${out}/feat-floor-${tag}.png` });
    if (w >= 1100) {
      await p.evaluate(() => document.querySelector('.drawer-handle').click());
      await wait(900);
      await p.screenshot({ path: `${out}/feat-drawer-${tag}.png` });
      await p.evaluate(() => document.querySelector('.drawer-handle').click());
      await p.evaluate(() => document.querySelector('.drawer-handle').click());
      await wait(500);
    }
    // the stethoscope, resting on the hero's bearing, slowed, on the card of the worker's note
    if (w < 720) await p.evaluate(() => { const s = document.querySelector('.shed-wrap .shed'); window.scrollBy(0, s.getBoundingClientRect().top - 70); });
    await p.click('[data-tour="listen"]');
    await wait(1200);
    await p.evaluate(() => window.dispatchEvent(new CustomEvent('naadi:stethoscope', { detail: { slow: true } })));
    await wait(1500);
    await p.screenshot({ path: `${out}/feat-listen-${tag}.png` });
    await p.close();
    // the palette
    p = await open(lang, w, '/floor');
    await p.evaluate(() => window.dispatchEvent(new Event('naadi:palette')));
    await wait(1200);
    await p.type('dialog.palette input', lang === 'hi' ? 'खट' : 'BPFO');
    await wait(500);
    await p.screenshot({ path: `${out}/feat-palette-${tag}.png` });
    await p.close();
    // the passport
    p = await open(lang, w, '/machine/L03/passport');
    await p.screenshot({ path: `${out}/feat-passport-${tag}.png`, fullPage: true });
    await p.close();
    console.log('shot', tag);
  }
}
await browser.close();
