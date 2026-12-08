// The two spectra a card is read from (the plain spectrum and the envelope spectrum, both on the
// 0.5 Hz grid), cut down for a chart: the mean of a machine's normal recordings against the
// latest one, with where its shaft and bearing tones should fall. Each chart step keeps the peak
// of the grid bins inside it, so a thin tone is never averaged away.
import { ENV_DF, ENV_MAX, defectRates } from './dsp';

export interface SpectrumPair { low: number[]; env: number[] }
export interface Spectra {
  /** Hz per point; points run from 0 Hz to `fmax` */
  df: number; fmax: number;
  base: SpectrumPair;
  last: SpectrumPair | null;
  /** where the tones should be at the machine's shaft speed, Hz */
  marks: { x1: number; x2: number; bpfo: number; bpfi: number };
}

const B6205 = { n: 9, d: 7.94, D: 39.04, phi: 0 };
const POINTS = 250;

const meanDb = (xs: ArrayLike<number>[]) => {
  const out = new Float32Array(xs[0].length);
  for (const x of xs) for (let i = 0; i < out.length; i++) out[i] += x[i] / xs.length;
  return out;
};
function pool(x: Float32Array, fmax: number): number[] {
  const per = Math.round(fmax / POINTS / ENV_DF), out: number[] = [];
  for (let p = 0; p < POINTS; p++) {
    let m = -Infinity;
    for (let g = p * per; g < (p + 1) * per && g < x.length; g++) m = Math.max(m, x[g]);
    out.push(Math.round(m * 10) / 10);
  }
  return out;
}

/** Where a machine's shaft and (6205) bearing tones fall at this speed, Hz. */
export function marksFor(rpm: number) {
  const fr = rpm / 60, r = defectRates(B6205);
  return { x1: fr, x2: 2 * fr, bpfo: r.BPFO * fr, bpfi: r.BPFI * fr };
}

export function spectraOf(base: { low: ArrayLike<number>; env: ArrayLike<number> }[], last: { low: ArrayLike<number>; env: ArrayLike<number> }[] | null, rpm: number): Spectra | null {
  if (!base.length) return null;
  const marks = marksFor(rpm);
  // 0–500 Hz holds 1×, 2× and both race tones up to about 4,300 rpm; past that, the whole grid
  const fmax = marks.bpfi * 1.25 <= 500 ? 500 : ENV_MAX;
  const cut = (xs: { low: ArrayLike<number>; env: ArrayLike<number> }[]) => ({ low: pool(meanDb(xs.map((x) => x.low)), fmax), env: pool(meanDb(xs.map((x) => x.env)), fmax) });
  return { df: fmax / POINTS, fmax, base: cut(base), last: last?.length ? cut(last) : null, marks };
}
