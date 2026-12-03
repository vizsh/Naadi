// The narrated tour runs from start to end without an error, visiting every page it should.
//   node scripts/check-tour.mjs [baseUrl]     (needs `next start -p 3001`; about four minutes at 1.5×)
import puppeteer from 'puppeteer-core';
import { existsSync } from 'node:fs';

const base = process.argv.find((a) => a.startsWith('http')) || 'http://localhost:3001';
const executablePath = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].filter(Boolean).find((p) => existsSync(p));
const b = await puppeteer.launch({ executablePath, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'], protocolTimeout: 120000 });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
const errs = [];
p.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
await p.goto(`${base}/?tour=1`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 4000));
await p.evaluate(() => [...document.querySelectorAll('.demo-speed button')].find((x) => x.textContent === '1.5×')?.click());
const paths = new Set();
let last = -1, stuck = 0, listened = false, max = 0;
for (let t = 0; t < 600; t += 3) {
  await new Promise((r) => setTimeout(r, 3000));
  const s = await p.evaluate(() => ({ done: document.querySelectorAll('[class*="is-done"]').length, path: location.pathname, stetho: !!document.querySelector('.stetho') })).catch(() => null);
  if (!s) continue;
  paths.add(s.path); listened ||= s.stetho; max = Math.max(max, s.done);
  if (s.done !== last) { last = s.done; stuck = 0; } else stuck += 3;
  if (stuck > 60 && max > 15) break;
}
await b.close();
const want = ['/', '/floor', '/machine/L03', '/agents', '/repair', '/simulate', '/cluster'];
const missing = want.filter((w) => !paths.has(w));
console.log({ scenesReached: max, paths: [...paths], listenScene: listened, errors: errs });
if (errs.length || missing.length || !listened) { console.error('The tour did not run cleanly', { missing }); process.exit(1); }
console.log('The tour runs end to end.');
