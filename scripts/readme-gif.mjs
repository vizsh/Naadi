// The README's moving picture: the 3D shed, the camera down the loom aisle, the hero motor x-rayed,
// then exploded. from a real run of the app, joined by ffmpeg into docs/assets/twin.gif.
//   npx next start -p 3001, then  node scripts/readme-gif.mjs [baseUrl]
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const base = process.argv.find((a) => a.startsWith('http')) || 'http://localhost:3001';
const tmp = 'docs/assets/.frames';
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });
const executablePath = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].filter(Boolean).find((p) => existsSync(p));
const browser = await puppeteer.launch({ executablePath, headless: true, args: process.env.SOFTGL ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'], protocolTimeout: 120000 });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 2 });
await page.goto(`${base}/floor`, { waitUntil: 'load' });
await page.evaluate(() => { const v = JSON.parse(localStorage.getItem('naadi-v1') || '{"state":{},"version":0}'); v.state.drawer = 'closed'; v.state.lang = 'en'; localStorage.setItem('naadi-v1', JSON.stringify(v)); });
await page.goto(`${base}/floor`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 9000));
await page.evaluate(() => { const s = document.querySelector('.shed-wrap'); window.scrollTo(0, s.getBoundingClientRect().top + scrollY - 8); });
await new Promise((r) => setTimeout(r, 600));
// the shed down to just above the record drawer, in device pixels
const box = await page.evaluate(() => { const r = document.querySelector('.shed-wrap').getBoundingClientRect(); const d = document.querySelector('.drawer-handle')?.getBoundingClientRect(); const h = Math.min(d ? d.top - r.top - 8 : r.height, innerHeight - r.top); return { x: r.left, y: r.top, width: r.width, height: h }; });

// Chrome's own screencast: frames as fast as the page paints them
const cdp = await page.createCDPSession();
const frames = [];
cdp.on('Page.screencastFrame', async (f) => { frames.push({ data: f.data, t: f.metadata.timestamp }); await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85, maxWidth: 2560, maxHeight: 1600, everyNthFrame: 1 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const click = (re) => page.evaluate((src) => { const b = [...document.querySelectorAll('.shed-ui button')].find((x) => new RegExp(src).test(x.textContent + ' ' + (x.title || ''))); b?.click(); return !!b; }, re);

await wait(2200);
await click('^\s*Looms');
await wait(3200);
await click('X-ray');
await wait(4200);
await click('Explode');
await wait(4500);
await cdp.send('Page.stopScreencast');
// resample to a steady 12 fps, holding each frame until the next one arrived
const { writeFileSync } = await import('node:fs');
const fps = 12, start = frames[0].t, end = frames[frames.length - 1].t;
let k = 0, n = 0;
for (let t = start; t <= end; t += 1 / fps) {
  while (k + 1 < frames.length && frames[k + 1].t <= t) k++;
  writeFileSync(`${tmp}/f${String(n++).padStart(4, '0')}.jpg`, Buffer.from(frames[k].data, 'base64'));
}
console.log(`${frames.length} painted frames, ${n} at ${fps} fps`);
await browser.close();

// the screencast's frames may come at device or CSS pixels: scale the box to what arrived
const fw = Number(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width', '-of', 'csv=p=0', `${tmp}/f0000.jpg`]).toString().trim());
const k2 = fw / 1280;
for (const key of ['x', 'y', 'width', 'height']) box[key] *= k2;
const crop = `crop=${Math.round(box.width)}:${Math.round(box.height)}:${Math.round(box.x)}:${Math.round(box.y)}`;
// animated WebP: GitHub plays it like a GIF at a fraction of the size
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', `${tmp}/f%04d.jpg`,
  '-vf', `${crop},scale=960:-1:flags=lanczos`, '-c:v', 'libwebp_anim', '-quality', '72', '-compression_level', '6', '-loop', '0',
  'docs/assets/twin.webp'], { stdio: 'inherit' });
// and a still of the last frame, exploded, for places that show no animation
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${tmp}/f${String(n - 1).padStart(4, '0')}.jpg`, '-vf', `${crop},scale=1280:-1`, 'docs/assets/twin-exploded.png'], { stdio: 'inherit' });
rmSync(tmp, { recursive: true, force: true });
console.log('docs/assets/twin.webp, docs/assets/twin-exploded.png');
