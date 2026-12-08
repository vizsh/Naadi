// Records NAADI's films from the running app (docs/31 B), so a judge sees them without running it.
//   npm run build && npx next start -p 3001, then
//   node scripts/record-film.mjs [fortnights|kit|demo|all] [baseUrl]
// fortnights → public/film/naadi-45s.mp4, docs/assets/film-45s.webp (the README's hero), a poster
// kit        → public/film/naadi-kit.mp4
// demo       → film-out/naadi-film.mp4: the narrated four-minute walkthrough with its voice, for a
//              release (too large for the repo; film-out/ is ignored)
// Frames come from Chrome's screencast on the GPU; the narration is the app's own clips, placed
// where the page started them.
import puppeteer from 'puppeteer-core';
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const what = process.argv.find((a) => ['fortnights', 'kit', 'demo', 'all'].includes(a)) ?? 'all';
const base = process.argv.find((a) => a.startsWith('http')) || 'http://localhost:3001';
const chrome = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].filter(Boolean).find((p) => existsSync(p));
const ff = (args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });

let take = 0;
async function record({ path, seconds, w = 1600, h = 900, untilSelector = null, maxSeconds = seconds, nth = 1 }) {
  // frames go to disk as they arrive: a four-minute film does not fit in memory
  const dir = `film-out/.raw${take++}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], protocolTimeout: 600000 });
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h });
  // every narration clip the page starts, with the wall-clock time it started
  await page.evaluateOnNewDocument(() => {
    window.__clips = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { window.__clips.push({ src: this.currentSrc || this.src, at: Date.now() }); return play.call(this); };
  });
  // English, the record drawer closed
  await page.goto(`${base}/floor`, { waitUntil: 'load' });
  await page.evaluate(() => { const v = JSON.parse(localStorage.getItem('naadi-v1') || '{"state":{},"version":0}'); v.state.lang = 'en'; v.state.drawer = 'closed'; localStorage.setItem('naadi-v1', JSON.stringify(v)); });
  const cdp = await page.createCDPSession();
  const frames = [];
  cdp.on('Page.screencastFrame', async (f) => { const file = join(dir, `r${frames.length}.jpg`); writeFileSync(file, Buffer.from(f.data, 'base64')); frames.push({ file, t: f.metadata.timestamp }); await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await page.goto(base + path, { waitUntil: 'load' });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: w, maxHeight: h, everyNthFrame: nth });
  const start = Date.now();
  if (untilSelector) {
    while ((Date.now() - start) / 1000 < maxSeconds && !(await page.$(untilSelector).catch(() => null))) await new Promise((r) => setTimeout(r, 1000));
    await new Promise((r) => setTimeout(r, 6000));
  } else await new Promise((r) => setTimeout(r, seconds * 1000));
  await cdp.send('Page.stopScreencast');
  const clips = await page.evaluate(() => window.__clips);
  await browser.close();
  return { frames, clips };
}

function encode({ frames, clips }, { mp4, fps = 24, crf = 20, webp = null, poster = null, tail = 0 }) {
  const tmp = 'film-out/.frames';
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  const t0 = frames[0].t, t1 = frames[frames.length - 1].t + tail;
  let k = 0, n = 0;
  for (let t = t0; t <= t1; t += 1 / fps) {
    while (k + 1 < frames.length && frames[k + 1].t <= t) k++;
    copyFileSync(frames[k].file, join(tmp, `f${String(n++).padStart(5, '0')}.jpg`));
  }
  const video = ['-framerate', String(fps), '-i', `${tmp}/f%05d.jpg`];
  const audio = [], mix = [];
  // each clip where the page started it; the files are served from public/
  clips.filter((c) => c.src && /\.(mp3|wav|ogg|m4a|opus)/.test(c.src)).forEach((c, i) => {
    const file = join('public', new URL(c.src).pathname);
    if (!existsSync(file)) return;
    audio.push('-i', file);
    mix.push(`[${audio.length / 2}:a]adelay=${Math.max(0, Math.round(c.at - t0 * 1000))}:all=1[a${i}]`);
  });
  const enc = ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', String(crf), '-preset', 'slow', '-movflags', '+faststart', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2'];
  if (mix.length) {
    const labels = mix.map((m) => m.slice(m.lastIndexOf('['))).join('');
    ff([...video, ...audio, '-filter_complex', `${mix.join(';')};${labels}amix=inputs=${mix.length}:normalize=0[a]`, '-map', '0:v', '-map', '[a]', ...enc, '-c:a', 'aac', '-b:a', '128k', '-shortest', mp4]);
  } else ff([...video, ...enc, mp4]);
  if (webp) ff(['-framerate', String(fps), '-i', `${tmp}/f%05d.jpg`, '-vf', 'fps=12,scale=960:-1:flags=lanczos', '-c:v', 'libwebp_anim', '-quality', '60', '-compression_level', '6', '-loop', '0', webp]);
  if (poster) ff(['-i', join(tmp, `f${String(n - 1).padStart(5, '0')}.jpg`), poster]);
  rmSync(tmp, { recursive: true, force: true });
  rmSync(frames[0].file.replace(/[\/][^\/]+$/, ''), { recursive: true, force: true });
  console.log(`${mp4}: ${n} frames, ${mix.length} narration clips`);
}

mkdirSync('public/film', { recursive: true });
mkdirSync('film-out', { recursive: true });
if (what === 'fortnights' || what === 'all') {
  const r = await record({ path: '/film', seconds: 46, w: 1440, h: 810 });
  encode(r, { mp4: 'public/film/naadi-45s.mp4', crf: 27, webp: 'docs/assets/film-45s.webp', poster: 'public/film/naadi-45s.jpg' });
}
if (what === 'kit' || what === 'all') {
  const r = await record({ path: '/film?scene=kit', seconds: 16, w: 1440, h: 810 });
  encode(r, { mp4: 'public/film/naadi-kit.mp4', crf: 27 });
}
if (what === 'demo' || what === 'all') {
  // the narrated walkthrough plays to its ending, then a few seconds more
  const r = await record({ path: '/?demo=1', seconds: 300, w: 1600, h: 900, untilSelector: '.film-finale', maxSeconds: 330, nth: 2 });
  encode(r, { mp4: 'film-out/naadi-film.mp4' });
}
