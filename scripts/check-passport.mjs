// The machine passport prints on one A5 page, in English and in Hindi, and its QR code's address
// opens the same machine under the same setup.
//   node scripts/check-passport.mjs [baseUrl]     (needs `next start -p 3001`)
import puppeteer from 'puppeteer-core';
import { existsSync } from 'node:fs';

const base = process.argv.find((a) => a.startsWith('http')) || 'http://localhost:3001';
const executablePath = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium-browser'].filter(Boolean).find((p) => existsSync(p));
const browser = await puppeteer.launch({ executablePath, headless: true });
let failures = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${detail ? '  ·  ' + detail : ''}`); if (!ok) failures++; };
const pages = (pdf) => (Buffer.from(pdf).toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;

for (const [lang, id, query] of [['en', 'L03', ''], ['hi', 'L03', ''], ['en', 'P02', ''], ['hi', 'C03', '?shed=flourmill&fault=ir']]) {
  const page = await browser.newPage();
  await page.goto(`${base}/floor`, { waitUntil: 'load' });
  await page.evaluate((l) => { const k = 'naadi-v1'; const v = JSON.parse(localStorage.getItem(k) || '{"state":{},"version":0}'); v.state.lang = l; localStorage.setItem(k, JSON.stringify(v)); }, lang);
  await page.goto(`${base}/machine/${id}/passport${query}`, { waitUntil: 'load' });
  await page.waitForSelector('.pp-qr img', { timeout: 15000 });
  await new Promise((r) => setTimeout(r, 800));
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  const n = pages(pdf);
  const info = await page.evaluate(() => ({ h1: document.querySelector('.pp-head h1')?.textContent, url: document.querySelector('.pp-qr')?.getAttribute('data-url'), lang: document.documentElement.lang }));
  // A5 is 148 × 210 mm: 419.5 × 595.3 pt in the PDF's MediaBox
  const box = (Buffer.from(pdf).toString('latin1').match(/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/) ?? []).slice(1).map(Number);
  const a5 = box.length === 4 && Math.abs(box[2] - box[0] - 419.5) < 2 && Math.abs(box[3] - box[1] - 595.3) < 2;
  check(`${id} ${lang}${query} prints on one A5 page`, n === 1 && a5, `${n} page(s), ${box.length ? `${(box[2] - box[0]).toFixed(1)} × ${(box[3] - box[1]).toFixed(1)} pt` : 'no MediaBox'} · ${info.h1} · lang ${info.lang}`);
  if (id === 'L03') (await import('node:fs')).writeFileSync(`docs/assets/screens/passport-${lang}.pdf`, pdf);
  // the QR's address: the same machine, the same setup
  const q = await browser.newPage();
  await q.goto(info.url, { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 1500));
  const got = await q.evaluate(() => ({ h1: document.querySelector('h1')?.textContent ?? '', shed: document.querySelector('.setup-bar select[name=shed]')?.value, fault: document.querySelector('.setup-bar select[name=fault]')?.value, path: location.pathname }));
  const want = new URL(info.url).searchParams;
  check(`${id} QR opens the machine and setup`, got.path === `/machine/${id}` && got.h1.includes(info.h1.split(' ')[0]) && got.shed === (want.get('shed') ?? 'powerloom') && got.fault === (want.get('fault') ?? 'or'), `${got.path} · ${got.h1.slice(0, 40)} · shed ${got.shed} · fault ${got.fault}`);
  await q.close(); await page.close();
}
await browser.close();
if (failures) { console.error(`\n${failures} check(s) failed`); process.exit(1); }
console.log('\nEvery passport is one A5 page and its QR opens the right machine.');
