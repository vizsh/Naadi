// Signal processing for real recordings: the same 21 features the Live Lab scores, computed
// from raw samples instead of a Web Audio analyser, and the envelope spectrum (Hilbert
// demodulation of the high band) that bearing faults show up in. Pure functions: they run in
// the browser on a file the user drops, and in Node in the checks.

export const BANDS = 16;
export const N_FEATURES = BANDS + 5;
/** The eight hole positions, as the Live Lab names them, and the features each one reads. */
export const HOLE_NAMES = ['Level', 'Impulse', 'Low', 'Low-mid', 'Mid', 'High', 'Tonality', 'Brightness'] as const;
export const HOLE_GROUPS: number[][] = [[BANDS], [BANDS + 1, BANDS + 2], [0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11], [12, 13, 14, 15], [BANDS + 3], [BANDS + 4]];
/** The kurtosis feature's index (impulsiveness: rises when something knocks). */
export const KURT = BANDS + 2;

/** In-place radix-2 FFT of a complex signal whose length is a power of two. */
export function fft(re: Float64Array, im: Float64Array, inverse = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

export const pow2Below = (n: number) => 2 ** Math.floor(Math.log2(Math.max(2, n)));

const windows = new Map<number, Float64Array>();
function blackman(n: number) {
  let w = windows.get(n);
  if (!w) {
    w = new Float64Array(n);
    for (let i = 0; i < n; i++) w[i] = 0.42 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)) + 0.08 * Math.cos((4 * Math.PI * i) / (n - 1));
    windows.set(n, w);
  }
  return w;
}

/** Bin edges of the 16 log-spaced bands, from 60 Hz to 8 kHz (or just under Nyquist). */
export function bandEdges(sr: number, n: number): number[] {
  const lo = 60, hi = Math.min(8000, 0.45 * sr);
  const out: number[] = [];
  for (let b = 0; b <= BANDS; b++) out.push(Math.min(n / 2 - 1, Math.max(1, Math.round(((lo * Math.pow(hi / lo, b / BANDS)) / sr) * n))));
  for (let b = 1; b < out.length; b++) if (out[b] <= out[b - 1]) out[b] = out[b - 1] + 1;
  return out;
}
export const edgeHz = (edges: number[], sr: number, n: number) => edges.map((e) => (e * sr) / n);

/** The 21 features of one frame: 16 band levels (dB), level (dB), log crest, log kurtosis,
 *  spectral flatness (dB) and log centroid. The same definitions as the Live Lab's. */
export function frameFeatures(x: ArrayLike<number>, start: number, n: number, sr: number, edges: number[]): number[] {
  const re = new Float64Array(n), im = new Float64Array(n), w = blackman(n);
  let sum = 0, sum2 = 0, peak = 0;
  for (let i = 0; i < n; i++) { const v = x[start + i] ?? 0; sum += v; sum2 += v * v; peak = Math.max(peak, Math.abs(v)); }
  const mean = sum / n;
  let m4 = 0;
  for (let i = 0; i < n; i++) { const v = (x[start + i] ?? 0) - mean; re[i] = v * w[i]; m4 += v ** 4; }
  fft(re, im);
  const bands: number[] = [];
  let geo = 0, ari = 0, num = 0, den = 0, cnt = 0;
  for (let b = 0; b < BANDS; b++) {
    let s = 0, c = 0;
    for (let k = edges[b]; k < edges[b + 1]; k++) {
      const p = (re[k] * re[k] + im[k] * im[k]) / n;
      s += p; c++;
      geo += Math.log(p + 1e-20); ari += p; cnt++;
      num += ((k * sr) / n) * p; den += p;
    }
    bands.push(10 * Math.log10(s / Math.max(1, c) + 1e-20));
  }
  const varr = Math.max(1e-12, sum2 / n - mean * mean);
  const rms = Math.sqrt(sum2 / n);
  return [
    ...bands,
    20 * Math.log10(rms + 1e-9),
    Math.log(peak / (rms + 1e-9) + 1e-9),
    Math.log(m4 / n / (varr * varr) + 1e-9),
    10 * Math.log10(Math.exp(geo / Math.max(1, cnt)) / (ari / Math.max(1, cnt) + 1e-20) + 1e-20),
    Math.log2(num / (den + 1e-20) + 1),
  ];
}

/** The envelope spectrum grid every card is stored on: 0 to ENV_MAX Hz in ENV_DF steps. */
export const ENV_DF = 0.5, ENV_MAX = 1000;
export const ENV_BINS = Math.round(ENV_MAX / ENV_DF) + 1;

/** The plain spectrum of a segment (Hann window), in dB on the fixed grid: where shaft tones
 *  live (1×, 2×, the harmonics of looseness), which the envelope's high band does not carry. */
export function lowSpectrum(x: ArrayLike<number>, start: number, n: number, sr: number): Float32Array {
  const re = new Float64Array(n), im = new Float64Array(n);
  let mean = 0;
  for (let i = 0; i < n; i++) mean += x[start + i] ?? 0;
  mean /= n;
  for (let i = 0; i < n; i++) re[i] = ((x[start + i] ?? 0) - mean) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)));
  fft(re, im);
  return toGrid(re, im, n, sr);
}
function toGrid(re: Float64Array, im: Float64Array, n: number, sr: number) {
  const df = sr / n, out = new Float32Array(ENV_BINS);
  for (let g = 0; g < ENV_BINS; g++) {
    const pos = (g * ENV_DF) / df, k = Math.floor(pos), a = pos - k;
    if (k + 1 >= n / 2) { out[g] = out[g - 1] ?? -120; continue; }
    out[g] = 20 * Math.log10(((1 - a) * Math.hypot(re[k], im[k]) + a * Math.hypot(re[k + 1], im[k + 1])) / n + 1e-12);
  }
  return out;
}

/** Envelope spectrum of a segment, in dB on the fixed grid: band-pass the high band where
 *  impacts ring the housing, take the Hilbert envelope, and look at its spectrum. */
export function envelopeSpectrum(x: ArrayLike<number>, start: number, n: number, sr: number, band: [number, number] = [1000, Math.min(0.45 * sr, 12000)]): Float32Array {
  return envelopeSteps(x, start, n, sr, band).spectrum;
}

/** The same computation with its steps kept, for the knock-to-hole explainer (docs/23 §5): the
 *  band-passed signal (the analytic signal's real part), the Hilbert envelope, and the envelope
 *  spectrum. envelopeSpectrum returns this spectrum, so the steps are the real ones. */
export function envelopeSteps(x: ArrayLike<number>, start: number, n: number, sr: number, band: [number, number] = [1000, Math.min(0.45 * sr, 12000)]) {
  const re = new Float64Array(n), im = new Float64Array(n);
  let mean = 0;
  for (let i = 0; i < n; i++) mean += x[start + i] ?? 0;
  mean /= n;
  for (let i = 0; i < n; i++) re[i] = (x[start + i] ?? 0) - mean;
  fft(re, im);
  // keep only the positive-frequency band, doubled: the analytic signal of the band-passed segment
  const lo = Math.round((band[0] / sr) * n), hi = Math.round((band[1] / sr) * n);
  for (let k = 0; k < n; k++) {
    const keep = k >= lo && k <= hi && k < n / 2;
    re[k] = keep ? 2 * re[k] : 0;
    im[k] = keep ? 2 * im[k] : 0;
  }
  fft(re, im, true);
  const banded = Float64Array.from(re);
  // the envelope, de-meaned and Hann-windowed
  const env = new Float64Array(n), ei = new Float64Array(n);
  let em = 0;
  for (let i = 0; i < n; i++) { env[i] = Math.hypot(re[i], im[i]); em += env[i]; }
  const envelope = Float64Array.from(env);
  em /= n;
  for (let i = 0; i < n; i++) env[i] = (env[i] - em) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)));
  fft(env, ei);
  return { banded, envelope, spectrum: toGrid(env, ei, n, sr) };
}

/** How far a tone stands out of the envelope spectrum at f: the peak within ±1.5% (at least
 *  ±1.5 Hz) against the median of the floor a few hertz either side. In dB. */
export function toneHeight(s: Float32Array, f: number): number {
  if (!(f > 2) || f > ENV_MAX - 20) return 0;
  const w = Math.max(1.5, 0.015 * f);
  let peak = -Infinity;
  for (let g = Math.round((f - w) / ENV_DF); g <= Math.round((f + w) / ENV_DF); g++) peak = Math.max(peak, s[g] ?? -Infinity);
  const floor: number[] = [];
  for (let g = Math.round((f - w - 14) / ENV_DF); g <= Math.round((f + w + 14) / ENV_DF); g++) {
    const fg = g * ENV_DF;
    if (Math.abs(fg - f) > w + 2 && g >= 0 && g < s.length) floor.push(s[g]);
  }
  floor.sort((a, b) => a - b);
  return peak - (floor[Math.floor(floor.length / 2)] ?? peak);
}

/** A rolling-element bearing, for its defect frequencies. Angles in degrees, sizes in mm. */
export interface BearingSpec { id: string; label: string; n: number; d: number; D: number; phi: number }
export const BEARINGS: BearingSpec[] = [
  { id: '6205', label: '6205 (loom, small motors; the CWRU test rig)', n: 9, d: 7.94, D: 39.04, phi: 0 },
  { id: '6206', label: '6206 (5 hp pump motors)', n: 9, d: 9.53, D: 46, phi: 0 },
  { id: '6308', label: '6308 (7.5 hp chakki motors)', n: 8, d: 15.08, D: 65, phi: 0 },
  { id: 'za2115', label: 'Rexnord ZA-2115 (the NASA IMS test rig)', n: 16, d: 8.4, D: 71.5, phi: 15.17 },
];
export function defectRates(b: Pick<BearingSpec, 'n' | 'd' | 'D' | 'phi'>) {
  const r = (b.d / b.D) * Math.cos((b.phi * Math.PI) / 180);
  return { FTF: 0.5 * (1 - r), BPFO: (b.n / 2) * (1 - r), BPFI: (b.n / 2) * (1 + r), BSF: (b.D / (2 * b.d)) * (1 - r * r) };
}

// ------------------------------------------------------------ a learned normal
export interface Normal { mu: number[]; sd: number[]; prec: number[][]; threshold: number; shrink: number }

/** Mean, scale and a Ledoit–Wolf shrunk covariance of healthy frames, and a threshold on the
 *  Mahalanobis distance taken from those frames themselves (as the Live Lab does). */
export function fitNormal(X: number[][]): Normal {
  const n = X.length, p = X[0].length;
  const mu = Array.from({ length: p }, (_, j) => X.reduce((s, r) => s + r[j], 0) / n);
  const sd = Array.from({ length: p }, (_, j) => Math.max(0.25, Math.sqrt(X.reduce((s, r) => s + (r[j] - mu[j]) ** 2, 0) / Math.max(1, n - 1)) || 1e-3));
  const Z = X.map((r) => r.map((v, j) => (v - mu[j]) / sd[j]));
  const S = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  for (const z of Z) for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) S[i][j] += (z[i] * z[j]) / n;
  let num = 0, den = 0;
  for (const z of Z) for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) num += (z[i] * z[j] - S[i][j]) ** 2;
  num /= n * n;
  for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) den += (S[i][j] - (i === j ? 1 : 0)) ** 2;
  const shrink = Math.min(1, Math.max(0, num / Math.max(den, 1e-12)));
  const prec = invertSPD(S.map((row, i) => row.map((v, j) => (1 - shrink) * v + (i === j ? shrink : 0))));
  const d2 = Z.map((z) => mahalanobis(z, prec)).sort((a, b) => a - b);
  const q995 = d2[Math.min(n - 1, Math.floor(0.995 * n))];
  return { mu, sd, prec, threshold: Math.max(1.25 * q995, p + 3 * Math.sqrt(2 * p)), shrink };
}
export const zScore = (x: number[], N: Normal) => x.map((v, j) => (v - N.mu[j]) / N.sd[j]);
export function mahalanobis(z: number[], P: number[][]): number {
  let s = 0;
  for (let i = 0; i < z.length; i++) { let r = 0; for (let j = 0; j < z.length; j++) r += P[i][j] * z[j]; s += z[i] * r; }
  return s;
}
function invertSPD(A: number[][]): number[][] {
  const n = A.length;
  const L = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
    let s = A[i][j];
    for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
    L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-9)) : s / L[j][j];
  }
  const Li = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i++) {
    Li[i][i] = 1 / L[i][i];
    for (let j = 0; j < i; j++) { let s = 0; for (let k = j; k < i; k++) s -= L[i][k] * Li[k][j]; Li[i][j] = s / L[i][i]; }
  }
  const out = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { let s = 0; for (let k = Math.max(i, j); k < n; k++) s += Li[k][i] * Li[k][j]; out[i][j] = s; }
  return out;
}
