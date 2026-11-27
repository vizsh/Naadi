// NAADI on a real recording. Each card is a stretch of signal: one file of a run-to-failure set
// (a NASA IMS snapshot, say), or a slice of one long recording. The pipeline is the one the demo
// describes, run on samples instead of a synthetic index:
//   1. the Live Lab's 21 features on every frame, and an envelope spectrum per card;
//   2. a normal learned only from the cards the user says were healthy (no fault labels);
//   3. a card per stretch: holes where a feature group left normal, a state, and a degradation
//      index: the root of the mean Mahalanobis distance over its threshold, so it grows in
//      proportion to how far the machine has moved from normal (1 is the edge of normal);
//   4. a change point (Page–Hinkley on the standardised log index), then the growth fit and
//      Monte Carlo forecast of when the index reaches the user's replace-at level;
//   5. bearing and shaft tones read off the envelope spectrum, turned into evidence and ranked
//      by the same Bayes over the rulebook as the demo.
import { forecast, type Card, type Curve, type Growth, type PageHinkley } from '@/lib/model/shed';
import { posterior, type Evidence, type EvidenceId, type Ranked, type Rul } from '@/lib/model/decide';
import { BANDS, ENV_BINS, HOLE_GROUPS, KURT, bandEdges, defectRates, edgeHz, envelopeSpectrum, fitNormal, frameFeatures, lowSpectrum, mahalanobis, pow2Below, toneHeight, zScore, type BearingSpec, type Normal } from './dsp';

export interface CardInput { name: string; /** seconds since the first card */ t: number; x: ArrayLike<number>; sr: number }
export interface CardFeatures { name: string; t: number; sr: number; seconds: number; n: number; frames: number[][]; env: Float32Array; low: Float32Array }

const MAX_FRAMES = 48;

/** Features of one card: up to 48 frames of 4096 samples (half-overlapped, evenly spread), and
 *  the envelope spectrum of the longest power-of-two stretch (up to 2^16 samples). */
export function extractCard(c: CardInput): CardFeatures {
  const len = c.x.length;
  const n = Math.min(4096, pow2Below(len));
  const starts: number[] = [];
  for (let s = 0; s + n <= len; s += n / 2) starts.push(s);
  const pick = starts.length > MAX_FRAMES ? Array.from({ length: MAX_FRAMES }, (_, i) => starts[Math.round((i * (starts.length - 1)) / (MAX_FRAMES - 1))]) : starts;
  const edges = bandEdges(c.sr, n);
  const frames = pick.map((s) => frameFeatures(c.x, s, n, c.sr, edges));
  const envN = pow2Below(Math.min(len, 65536));
  return { name: c.name, t: c.t, sr: c.sr, seconds: len / c.sr, n, frames, env: envelopeSpectrum(c.x, 0, envN, c.sr), low: lowSpectrum(c.x, 0, envN, c.sr) };
}

export interface AssessOptions {
  /** how many of the first cards were healthy: the normal is learned from these alone */
  healthy: number;
  /** shaft speed, for the shaft and bearing tones */
  rpm: number;
  bearing: Pick<BearingSpec, 'n' | 'd' | 'D' | 'phi'>;
  /** the degradation index (in multiples of the normal threshold) at which the part should be replaced */
  replaceAt: number;
}
export const ASSESS_DEFAULTS: Omit<AssessOptions, 'healthy'> = { rpm: 1436, bearing: { n: 9, d: 7.94, D: 39.04, phi: 0 }, replaceAt: 10 };

export interface Tones { x1: number; x2: number; bpfo: number; bpfi: number; side: number; harmonics: number; hf: number; kurtZ: number }
export interface CardResult { name: string; t: number; holes: boolean[]; state: 'normal' | 'watch' | 'act'; frac: number; idx: number; tones: Tones }
export interface Assessment {
  normal: Normal;
  trainFrames: number;
  cards: CardResult[];
  ph: PageHinkley | null;
  fit: Growth | null;
  curve: Curve | null;
  rul: Rul | null;
  /** the span of the data in seconds and the unit its times read best in */
  span: number;
  base: Tones;
  diagnosing: boolean;
  evidence: Evidence[];
  ranked: Ranked;
  envNow: Float32Array;
  envBase: Float32Array;
  rates: ReturnType<typeof defectRates> & { fr: number };
  changed: { lo: number; hi: number; db: number }[];
}

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };

/** Page–Hinkley on a standardised series: alarm when the cumulative rise above δ exceeds λ (both in
 *  standard deviations of the healthy cards). The onset is where the cumulative sum was lowest. */
export function pageHinkleyZ(y: number[], from: number, { delta = 0.5, lambda = 8 } = {}): PageHinkley | null {
  let m = 0, M = 0, argM = from;
  for (let k = from; k < y.length; k++) {
    m += y[k] - delta;
    if (m < M) { M = m; argM = k; }
    if (m - M > lambda) return { alarm: k, onset: argM };
  }
  return null;
}

export function assess(feats: CardFeatures[], opts: AssessOptions): Assessment {
  const healthy = Math.max(1, Math.min(opts.healthy, feats.length - 1));
  const train = feats.slice(0, healthy).flatMap((c) => c.frames);
  const N = fitNormal(train);
  const fr = opts.rpm / 60;
  const rates = { ...defectRates(opts.bearing), fr };

  // ---- cards: holes, state and degradation index
  const tonesOf = (c: CardFeatures, zs: number[][]): Tones => {
    // shaft tones from the plain spectrum, bearing tones from the envelope
    const s = c.env, lo = c.low;
    let harmonics = 0;
    for (let h = 1; h <= 8; h++) if (toneHeight(lo, h * fr) > 6) harmonics++;
    return {
      x1: toneHeight(lo, fr), x2: toneHeight(lo, 2 * fr),
      bpfo: toneHeight(s, rates.BPFO * fr), bpfi: toneHeight(s, rates.BPFI * fr),
      side: Math.max(toneHeight(s, rates.BPFI * fr - fr), toneHeight(s, rates.BPFI * fr + fr)),
      harmonics,
      hf: c.frames.reduce((a, f) => a + (f[12] + f[13] + f[14] + f[15]) / 4, 0) / c.frames.length,
      kurtZ: zs.reduce((a, z) => a + z[KURT], 0) / zs.length,
    };
  };
  const cards: CardResult[] = feats.map((c) => {
    const zs = c.frames.map((f) => zScore(f, N));
    const d2 = zs.map((z) => mahalanobis(z, N.prec));
    const holes = HOLE_GROUPS.map((g) => zs.filter((z) => g.some((j) => Math.abs(z[j]) > 3.5)).length / zs.length >= 0.3);
    const frac = d2.filter((v) => v > N.threshold).length / d2.length;
    const state = frac >= 0.6 ? 'act' : frac >= 0.25 ? 'watch' : 'normal';
    return { name: c.name, t: c.t, holes, state, frac, idx: Math.sqrt(d2.reduce((a, v) => a + v, 0) / d2.length / N.threshold), tones: tonesOf(c, zs) };
  });

  // ---- change point on the log index, standardised by the healthy cards. Scored against a normal
  // learned from their own frames, healthy cards look calmer than any later card would, and that
  // step reads as a change. So their baseline is measured out of sample: each half of the healthy
  // cards is scored against a normal learned from the other half.
  const ln = cards.map((c) => Math.log(Math.max(1e-6, c.idx)));
  const held: number[] = [];
  if (healthy >= 4) {
    for (const par of [0, 1]) {
      const other = fitNormal(feats.slice(0, healthy).filter((_, k) => k % 2 !== par).flatMap((c) => c.frames));
      feats.slice(0, healthy).forEach((c, k) => {
        if (k % 2 !== par) return;
        const d2 = c.frames.map((f) => mahalanobis(zScore(f, other), other.prec));
        held.push(Math.log(Math.max(1e-6, Math.sqrt(d2.reduce((a, v) => a + v, 0) / d2.length / other.threshold))));
      });
    }
  }
  const baseLn = held.length ? held : ln.slice(0, healthy);
  const mu = baseLn.reduce((a, v) => a + v, 0) / baseLn.length;
  const sd = Math.max(0.05, Math.sqrt(baseLn.reduce((a, v) => a + (v - mu) ** 2, 0) / Math.max(1, baseLn.length - 1)));
  const ph = pageHinkleyZ(ln.map((v) => (v - mu) / sd), healthy);

  // ---- the forecast: the demo's own, on the index scaled so 1 is the replace-at level
  let dS = cards[0].idx / opts.replaceAt;
  const asCards: Card[] = cards.map((c, k) => {
    const d = c.idx / opts.replaceAt;
    dS = k ? 0.5 * d + 0.5 * dS : d;
    return { k, t: c.t / 86400, d, dS, state: c.state, off: false, holes: c.holes, n: c.holes.filter(Boolean).length };
  });
  const fc = ph ? forecast(asCards, ph, { n: 2000, seed: 11 }) : null;

  // ---- tones against the healthy cards, and the evidence on the latest cards
  const avg = (k: keyof Tones) => cards.slice(0, healthy).reduce((a, c) => a + c.tones[k], 0) / healthy;
  const base: Tones = { x1: avg('x1'), x2: avg('x2'), bpfo: avg('bpfo'), bpfi: avg('bpfi'), side: avg('side'), harmonics: avg('harmonics'), hf: avg('hf'), kurtZ: avg('kurtZ') };
  const recent = cards.slice(-3);
  const now = Object.fromEntries((Object.keys(base) as (keyof Tones)[]).map((k) => [k, median(recent.map((c) => c.tones[k]))])) as unknown as Tones;
  const last = cards[cards.length - 1];
  const diagnosing = !!ph || last.state !== 'normal';
  const f1 = (v: number) => v.toFixed(1);
  const ev: Partial<Record<EvidenceId, Evidence>> = {};
  if (diagnosing) {
    const env = now.bpfo > 6 && now.bpfo - base.bpfo > 3;
    const bpfiPk = now.bpfi > 6 && now.bpfi - base.bpfi > 3 && now.side > 3;
    const x1up = now.x1 - base.x1 > 4;
    const x2up = now.x2 > 6 && now.x2 - base.x2 > 6;
    const harm = now.harmonics >= 4 && now.harmonics - base.harmonics >= 2;
    const hf = now.hf - base.hf > 2.5 && !env && !bpfiPk;
    if (env) ev.env = { id: 'env', rule: 'BRG-OR-01 · e1', text: `Envelope peak at BPFO ${f1(rates.BPFO * fr)} Hz, ${f1(now.bpfo)} dB over the floor and ${f1(now.bpfo - base.bpfo)} dB over the healthy cards` };
    if (bpfiPk) ev.bpfiPk = { id: 'bpfiPk', rule: 'BRG-IR-01 · e2', text: `Envelope peak at BPFI ${f1(rates.BPFI * fr)} Hz, ${f1(now.bpfi)} dB over the floor, with sidebands one shaft speed either side` };
    if (now.kurtZ > 3) ev.kurt = { id: 'kurt', rule: 'BRG-OR-01 · e2', text: `Kurtosis ${f1(now.kurtZ)} standard deviations above the healthy cards: the signal has turned impulsive` };
    if (x1up) ev.x1up = { id: 'x1up', rule: 'UNB-01 · e2', text: `1× shaft at ${fr.toFixed(2)} Hz is ${f1(now.x1 - base.x1)} dB above the healthy cards` };
    if (x2up) ev.x2up = { id: 'x2up', rule: 'ALN-02 · e1', text: `2× shaft stands ${f1(now.x2)} dB over the floor, against ${f1(base.x2)} dB when healthy` };
    if (harm) ev.harm = { id: 'harm', rule: 'LSN-01 · e1', text: `A ladder of shaft harmonics: ${now.harmonics} of the first eight orders stand out of the floor` };
    if (hf) ev.hf = { id: 'hf', rule: 'BRG-LUB-02 · e1', text: `The 2–8 kHz bands are ${f1(now.hf - base.hf)} dB above the healthy cards with no tone standing out` };
    if (env && now.bpfi < 3) ev.bpfi = { id: 'bpfi', rule: 'BRG-IR-01 · e1', text: `No peak at BPFI ${f1(rates.BPFI * fr)} Hz` };
    if (!x1up) ev.x1 = { id: 'x1', rule: 'UNB-01 · e1', text: `1× shaft at ${fr.toFixed(2)} Hz is not raised` };
    if (!env && !bpfiPk && now.bpfo < 3 && now.bpfi < 3 && (x1up || x2up || harm || hf)) ev.quiet = { id: 'quiet', rule: 'BRG-OR-01 · e1, BRG-IR-01 · e2', text: `No envelope peak at the bearing tones: BPFO ${f1(now.bpfo)} dB and BPFI ${f1(now.bpfi)} dB over the floor` };
  }
  const evidence = Object.values(ev);

  // ---- the envelope spectra to draw: the last card against the mean of the healthy cards
  const envBase = new Float32Array(ENV_BINS);
  for (const c of feats.slice(0, healthy)) for (let g = 0; g < ENV_BINS; g++) envBase[g] += c.env[g] / healthy;

  // ---- what changed: the bands of the last card furthest above the learned normal
  const lf = feats[feats.length - 1];
  const hz = edgeHz(bandEdges(lf.sr, lf.n), lf.sr, lf.n);
  const changed = Array.from({ length: BANDS }, (_, j) => ({ lo: hz[j], hi: hz[j + 1], db: lf.frames.reduce((a, f) => a + f[j], 0) / lf.frames.length - N.mu[j] }))
    .filter((c) => c.db > 3).sort((a, b) => b.db - a.db).slice(0, 3);

  return {
    normal: N, trainFrames: train.length, cards, ph, fit: fc?.fit ?? null, curve: fc?.curve ?? null, rul: fc?.rul ?? null,
    span: cards[cards.length - 1].t - cards[0].t, base, diagnosing, evidence,
    ranked: posterior(evidence.map((e) => e.id)), envNow: lf.env, envBase, rates, changed,
  };
}

/** A time in seconds, in the unit it reads best in. */
export function duration(sec: number): string {
  const a = Math.abs(sec);
  if (a < 120) return `${sec.toFixed(a < 10 ? 1 : 0)} s`;
  if (a < 7200) return `${(sec / 60).toFixed(1)} min`;
  if (a < 172800) return `${(sec / 3600).toFixed(1)} h`;
  return `${(sec / 86400).toFixed(1)} days`;
}
