// Checks NAADI's pipeline on raw signals (npm run test:analyse): the synthetic run-to-failure sets
// from src/lib/analyse/sample.ts, read sample by sample exactly as a dropped recording would be.
// Each fault must be caught after its onset and not before, ranked as itself, and forecast;
// a healthy run must stay quiet.
import { assess, extractCard, duration } from '../src/lib/analyse/pipeline';
import { SAMPLE, sampleRun, type SampleFault } from '../src/lib/analyse/sample';
import { cardsFrom, parseText, parseWav, stampOf } from '../src/lib/analyse/ingest';

let failures = 0;
const check = (name: string, ok: boolean, detail: string) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}  ·  ${detail}`);
  if (!ok) failures++;
};

const expect: Record<SampleFault, string | null> = { or: 'BRG-OR-01', ir: 'BRG-IR-01', unb: 'UNB-01', none: null };
for (const fault of ['or', 'ir', 'unb', 'none'] as SampleFault[]) {
  const t0 = Date.now();
  // the run up to card 45: fifteen cards into the fault, before it is past the replace-at level
  const feats = sampleRun(fault).slice(0, 45).map(extractCard);
  const a = assess(feats, { healthy: 20, rpm: SAMPLE.rpm, bearing: SAMPLE.bearing, replaceAt: 10 });
  const ms = Date.now() - t0;
  const top = a.ranked[0];
  const states = a.cards.map((c) => c.state[0]).join('');
  const early = a.cards.slice(0, SAMPLE.onset).filter((c) => c.state !== 'normal').length;
  const detail = `alarm ${a.ph ? `card ${a.ph.alarm + 1}` : 'none'} · ${a.diagnosing ? `${top.id} ${(top.p * 100).toFixed(1)}%` : 'not diagnosing'} · ${a.rul ? `to replace-at P50 ${duration(a.rul.p50 * 86400)}` : 'no forecast'} · ${ms} ms\n        ${states}`;
  if (expect[fault]) {
    check(`${fault}: caught after the onset, ranked as ${expect[fault]}, forecast`,
      !!a.ph && a.ph.alarm >= SAMPLE.onset && a.ph.alarm < SAMPLE.onset + 10 && top.id === expect[fault] && !!a.rul && a.rul.p50 > 0 && early <= 1, detail);
  } else {
    check('none: a healthy run raises nothing', !a.ph && !a.diagnosing && a.cards.filter((c) => c.state !== 'normal').length <= 2, detail);
  }
}
// is the forecast right? The full 60-card run shows when the index really reached replace-at:
// the forecast made at card 45 is scored against it
for (const fault of ['or', 'ir', 'unb'] as SampleFault[]) {
  const all = sampleRun(fault).map(extractCard);
  const opts = { healthy: 20, rpm: SAMPLE.rpm, bearing: SAMPLE.bearing, replaceAt: 10 };
  const full = assess(all, opts), at45 = assess(all.slice(0, 45), opts);
  const cross = full.cards.findIndex((c, k) => k >= 45 && c.idx >= opts.replaceAt);
  const r = at45.rul;
  if (cross < 0 || !r) { check(`${fault}: forecast against what happened`, false, cross < 0 ? 'never reached replace-at in 60 cards' : 'no forecast'); continue; }
  const actual = (full.cards[cross].t - full.cards[44].t) / 86400;
  check(`${fault}: forecast at card 45 holds what happened`, actual >= r.p10 * 0.8 && actual <= r.p90 * 1.25,
    `reached replace-at after ${duration(actual * 86400)} · forecast P10 ${duration(r.p10 * 86400)}, P50 ${duration(r.p50 * 86400)}, P90 ${duration(r.p90 * 86400)}`);
}

// the readers: a 24-bit stereo WAV at its own rate, numeric text with a header, IMS time stamps
{
  const sr = 12000, n = 1200, ch = 2, buf = new ArrayBuffer(44 + n * ch * 3), dv = new DataView(buf);
  const w = (o: number, s: string) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); dv.setUint32(4, 36 + n * ch * 3, true); w(8, 'WAVE'); w(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true);
  dv.setUint32(24, sr, true); dv.setUint32(28, sr * ch * 3, true); dv.setUint16(32, ch * 3, true); dv.setUint16(34, 24, true); w(36, 'data'); dv.setUint32(40, n * ch * 3, true);
  for (let i = 0; i < n * ch; i++) { const v = Math.round(0.5 * Math.sin(i / 10) * 8388607); dv.setUint8(44 + i * 3, v & 255); dv.setUint8(45 + i * 3, (v >> 8) & 255); dv.setUint8(46 + i * 3, (v >> 16) & 255); }
  const wav = parseWav(buf);
  const TAB = String.fromCharCode(9), NL = String.fromCharCode(10);
  const txt = parseText(['# logger v2', ['time', 'ch1', 'ch2'].join(TAB), ['0.1', '0.2', '0.3'].join(TAB), ['0.4', '0.5', '0.6'].join(TAB)].join(NL), 2);
  const t1 = stampOf('2004.02.12.10.32.39'), t2 = stampOf('run_2004-02-12_10-42-39.csv');
  const one = cardsFrom([{ name: 'a.wav', sig: { x: new Float32Array(10000), sr: 1000, columns: 1 } }], 2, 60);
  check('readers: 24-bit stereo WAV, text columns, time stamps, cutting', !!wav && wav.sr === sr && wav.x.length === n && Math.abs(wav.x[10] - 0.25 * (Math.sin(20 / 10) + Math.sin(21 / 10))) < 1e-3
    && txt.x.length === 2 && Math.abs(txt.x[1] - 0.6) < 1e-6 && txt.columns === 3 && t2! - t1! === 600 && one.length === 5 && one[1].t === 2,
    `wav ${wav?.sr} Hz × ${wav?.x.length} · text ${[...txt.x].map((v) => v.toFixed(2)).join(', ')} · stamps ${t2! - t1!} s apart · ${one.length} cards`);
}

if (failures) { console.log(`${failures} check(s) failed`); process.exit(1); }
console.log('all analyse checks passed');
