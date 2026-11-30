// Captures the README's visual strip from a running NAADI (default http://localhost:3001):
// the repair bench laid out, the old bearing at inspection, and the envelope waterfall.
//   node scripts/readme-shots.mjs [baseUrl]
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const base = process.argv[2] || 'http://localhost:3001';
const out = fileURLToPath(new URL('../docs/assets/screens/', import.meta.url));
mkdirSync(out, { recursive: true });
const executablePath = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome'].filter(Boolean).find((p) => existsSync(p));
if (!executablePath) throw new Error('No Chrome or Edge found; set CHROME_PATH');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', '--force-color-profile=srgb'] });
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1.5 });

async function shot(name, path, sel, act) {
  await page.goto(base + path, { waitUntil: 'networkidle2' });
  await wait(4500);
  if (act) await act();
  const el = await page.$(sel);
  await el.scrollIntoView();
  await wait(800);
  await el.screenshot({ path: `${out}${name}.png` });
  console.log('saved', name);
}

const rail = (i) => async () => { await page.evaluate((j) => document.querySelectorAll('.rp-rail button')[j].click(), i); await wait(2600); };
await shot('repair-bench', '/repair?fault=or', '.rp-stage', rail(7));
await shot('repair-inspect', '/repair?fault=or', '.rp-stage', rail(9));
await shot('waterfall', '/machine/L03', '.fall-stage');
await browser.close();
