// The sound fingerprint (docs/33 §10): five seconds of a machine, scored against every fault in
// the rulebook by the same tones NAADI reads on a card. It is a similarity, not a diagnosis: one
// clip, no healthy baseline of this machine, a phone microphone. The page says so.
import { envelopeSpectrum, lowSpectrum, pow2Below, toneHeight, ENV_DF } from './dsp';
import { defectFactors } from '../model/physics';
import { RULES } from '../rulebook';

export interface Print {
  fr: number;
  x1: number; x2: number; harm: number;
  bpfo: number; bpfi: number; side: number;
  modF: number; modDepth: number; dropout: number; kurt: number; hiss: number;
}
export interface Match { id: string; name: string; score: number; why: string }

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const s = (v: number, lo: number, hi: number) => clamp((v - lo) / (hi - lo));
const near = (f: number, lo: number, hi: number) => (f >= lo && f <= hi ? 1 : 0);

/** A tone in the plain spectrum: how far it stands out of its floor, and how loud it is against
 *  the whole clip (dB re RMS), so a faint tone on a quiet clip does not pass for a strong one. */
function tone(low: Float32Array, f: number, rmsDb: number) {
  const g = Math.round(f / ENV_DF), w = Math.max(3, Math.round((0.015 * f) / ENV_DF));
  let pk = -Infinity;
  for (let i = g - w; i <= g + w; i++) pk = Math.max(pk, low[i] ?? -Infinity);
  return { prom: toneHeight(low, f), rel: pk - rmsDb };
}

export function fingerprint(x: Float32Array, sr: number, rpm: number): Print {
  const fr = rpm / 60;
  const n = pow2Below(Math.min(x.length, 65536));
  const start = Math.max(0, Math.floor((x.length - n) / 2));
  let ss = 0;
  for (let i = start; i < start + n; i++) ss += x[i] * x[i];
  const rmsDb = 20 * Math.log10(Math.sqrt(ss / n) + 1e-12);
  const low = lowSpectrum(x, start, n, sr), env = envelopeSpectrum(x, start, n, sr);
  const t = (k: number) => tone(low, k * fr, rmsDb);
  const shaft = (k: number) => { const o = t(k); return s(o.prom, 4, 12) * s(o.rel, -24, -12); };
  let harm = 0;
  for (let k = 3; k <= 8; k++) { const o = t(k); if (o.prom > 6 && o.rel > -40) harm++; }
  const F = defectFactors();
  const bpfo = Math.max(toneHeight(env, F.BPFO * fr), toneHeight(env, 2 * F.BPFO * fr) - 2);
  const bpfi = toneHeight(env, F.BPFI * fr);
  const side = (toneHeight(env, F.BPFI * fr - fr) + toneHeight(env, F.BPFI * fr + fr)) / 2;

  // slow loudness: RMS in 20 ms blocks over the whole clip, and its strongest swing
  const bl = Math.round(0.02 * sr), m: number[] = [];
  for (let i = 0; i + bl <= x.length; i += bl) { let e = 0; for (let j = i; j < i + bl; j++) e += x[j] * x[j]; m.push(Math.sqrt(e / bl)); }
  const mu = m.reduce((a, v) => a + v, 0) / Math.max(1, m.length);
  const sorted = [...m].sort((a, b) => a - b), med = sorted[Math.floor(sorted.length / 2)] ?? 0;
  const dropout = m.filter((v) => v < 0.08 * med).length / Math.max(1, m.length);
  let modF = 0, modDepth = 0;
  for (let f = 0.4; f <= 12; f += 0.1) {
    let re = 0, im = 0;
    m.forEach((v, j) => { const a = 2 * Math.PI * f * j * 0.02; re += (v - mu) * Math.cos(a); im -= (v - mu) * Math.sin(a); });
    const d = (2 * Math.hypot(re, im)) / m.length / (mu + 1e-12);
    if (d > modDepth) { modDepth = d; modF = f; }
  }
  // kurtosis of the clip: impacts and bursts lift it over a steady hum's 1.5 and noise's 3
  let k2 = 0, k4 = 0, xm = 0;
  for (let i = 0; i < x.length; i++) xm += x[i];
  xm /= x.length;
  for (let i = 0; i < x.length; i++) { const d = (x[i] - xm) ** 2; k2 += d; k4 += d * d; }
  const kurt = (k4 / x.length) / ((k2 / x.length) ** 2 + 1e-24);
  // hiss: how much of the clip is fast (its first difference against itself). A hum is near 0,
  // white noise near 1.4; cavitation's crackle and a dry bearing's rasp sit high
  let d2 = 0;
  for (let i = 1; i < x.length; i++) d2 += (x[i] - x[i - 1]) ** 2;
  const hiss = Math.sqrt(d2 / k2);
  return { fr, x1: shaft(1), x2: shaft(2), harm, bpfo, bpfi, side, modF, modDepth, dropout, kurt, hiss };
}

/** Each rule's similarity to the clip, 0–1, with the tone that carried it. Ranked high first. */
export function rank(p: Print): Match[] {
  const f1 = (v: number) => v.toFixed(1);
  const am = (lo: number, hi: number) => s(p.modDepth, 0.12, 0.35) * near(p.modF, lo, hi) * (1 - s(p.dropout, 0.05, 0.2));
  const score: Record<string, [number, string]> = {
    'BRG-OR-01': [s(p.bpfo, 9, 18) * (1 - 0.5 * s(p.side, 8, 14)), `envelope tone at BPFO ${f1(p.bpfo)} dB over its floor`],
    'BRG-IR-01': [s(p.bpfi, 9, 18) * (0.4 + 0.6 * s(p.side, 6, 12)), `envelope tone at BPFI ${f1(p.bpfi)} dB, sidebands ${f1(p.side)} dB`],
    'BRG-LUB-02': [s(p.modDepth, 0.1, 0.24) * near(p.modF, 0.4, 1.6) * (1 - s(p.dropout, 0.05, 0.2)) * s(p.hiss, 0.3, 0.8), `a slow ${f1(p.modF)} Hz swell in the hiss`],
    'UNB-01': [p.x1 * (1 - 0.6 * p.x2), `a strong 1× tone at ${f1(p.fr)} Hz`],
    'ALN-02': [p.x2, `a strong 2× tone at ${f1(2 * p.fr)} Hz`],
    'LSN-01': [s(p.harm, 2, 5), `${p.harm} of the shaft orders 3–8 stand out`],
    'MTR-RB-01': [am(2, 6), `loudness beating at ${f1(p.modF)} Hz`],
    'PMP-CAV-01': [s(p.hiss, 0.5, 0.9) * (1 - s(Math.max(p.bpfo, p.bpfi), 10, 16)) * (1 - s(p.dropout, 0.05, 0.2)) * (1 - s(p.modDepth, 0.12, 0.24)), `a broad crackling hiss (${f1(p.hiss)})`],
    'BLT-02': [am(6, 11), `a ${f1(p.modF)} Hz flutter`],
    'SNS-00': [s(p.dropout, 0.08, 0.25), `${Math.round(p.dropout * 100)}% of the clip is silent`],
  };
  return RULES.filter((r) => score[r.id]).map((r) => ({ id: r.id, name: r.name, score: score[r.id][0], why: score[r.id][1] })).sort((a, b) => b.score - a.score);
}

/** The score as a percentage, shown with the bar. Nothing over this reads as "nothing stands out". */
export const QUIET = 0.25;
