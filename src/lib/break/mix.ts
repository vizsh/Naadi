// Break it yourself (docs/34): the sound of a small motor-driven fan with whatever the visitor has
// done to it. Each fault is an amount from 0 to 3 (coins on a blade, a shim under one foot, bolts
// backed off, grit in the bearing, grease wiped out), and adds the signature the rulebook gives it,
// so the same NAADI code that reads a real recording reads this one. Fixed level, no normalising:
// a louder fault is a louder clip, as it would be on the machine.
import { gauss, mulberry32 } from '@/lib/model/core';
import { defectFactors } from '@/lib/model/physics';

export type BreakFault = 'unb' | 'aln' | 'lsn' | 'or' | 'lub';
export const BREAK_FAULTS: BreakFault[] = ['unb', 'aln', 'lsn', 'or', 'lub'];
export type Breaks = Record<BreakFault, number>;
export const HEALTHY: Breaks = { unb: 0, aln: 0, lsn: 0, or: 0, lub: 0 };
export const MAX_AMOUNT = 3;
export const MIX_RPM = 1437;
export const MIX_SR = 22050;

export function mixSound(b: Breaks, seconds = 4, seed = 1): Float32Array {
  const sr = MIX_SR, n = Math.floor(seconds * sr), fr = MIX_RPM / 60;
  const x = new Float32Array(n);
  const rng = mulberry32(0x9e3779b1 ^ seed);
  const F = defectFactors();
  let pink = 0;
  const ph = rng() * 6.283;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    pink = 0.96 * pink + 0.04 * gauss(rng);
    const w = 2 * Math.PI * fr * t + ph;
    let v = 0.2 * Math.sin(2 * Math.PI * 100 * t) + 0.05 * Math.sin(w) + 0.12 * pink + 0.01 * gauss(rng);
    if (b.unb) v += 0.12 * b.unb * Math.sin(w);
    if (b.aln) v += b.aln * (0.085 * Math.sin(2 * w) + 0.03 * Math.sin(3 * w));
    if (b.lsn) for (let h = 1; h <= 8; h++) v += ((0.022 * b.lsn) / h) * Math.sign(Math.sin(h * w));
    if (b.lub) v += 0.07 * b.lub * gauss(rng) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 0.7 * t));
    x[i] = v;
  }
  if (b.or) {
    const rate = F.BPFO * fr;
    for (let t = 0.01 + rng() / rate; t < seconds - 0.01; t += 1 / rate) {
      const i0 = Math.floor(t * sr);
      for (let j = 0; j < 90 && i0 + j < n; j++) x[i0 + j] += 0.16 * b.or * Math.exp(-j / sr / 0.0006) * Math.sin(2 * Math.PI * 3200 * (j / sr));
    }
  }
  for (let i = 0; i < n; i++) x[i] *= 0.5 * Math.min(1, i / 400, (n - 1 - i) / 400);
  return x;
}
