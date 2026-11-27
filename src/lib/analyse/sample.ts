// A synthetic run-to-failure set, for trying the analyser without a recording and for the checks:
// an accelerometer on a 6205 motor bearing at 1,436 rpm, one second at 20 kHz every four hours.
// Healthy cards carry the shaft tones, a little of 2×, and broadband noise. From the onset card
// the fault grows exponentially: impacts at BPFO (outer race) or BPFI (inner race, loud only in
// the load zone), each ringing a 3.2 kHz housing resonance; or a 1× rise (unbalance).
// It is labelled synthetic wherever it is shown. The pipeline that reads it is the real one.
import { gauss, mulberry32 } from '@/lib/model/core';
import { defectRates, BEARINGS } from './dsp';
import type { CardInput } from './pipeline';

export type SampleFault = 'or' | 'ir' | 'unb' | 'none';
export const SAMPLE = { cards: 60, onset: 30, sr: 20000, seconds: 1, every: 4 * 3600, rpm: 1436, bearing: BEARINGS[0] };

export function sampleRun(fault: SampleFault = 'or', seed = 5): CardInput[] {
  const { cards, onset, sr, seconds, every, rpm, bearing } = SAMPLE;
  const fr = rpm / 60, R = defectRates(bearing);
  const out: CardInput[] = [];
  const rng = mulberry32(seed);
  for (let k = 0; k < cards; k++) {
    const n = sr * seconds, x = new Float32Array(n);
    const sev = fault === 'none' || k < onset ? 0 : 0.04 * Math.exp(0.13 * (k - onset));
    const ph = 2 * Math.PI * rng();
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const a1 = 0.12 + (fault === 'unb' ? 0.6 * sev : 0);
      x[i] = a1 * Math.sin(2 * Math.PI * fr * t + ph) + 0.03 * Math.sin(4 * Math.PI * fr * t + 2 * ph) + 0.06 * gauss(rng);
    }
    if (sev > 0 && (fault === 'or' || fault === 'ir')) {
      const rate = (fault === 'or' ? R.BPFO : R.BPFI) * fr;
      for (let t = rng() / rate; t < seconds; t += (1 / rate) * (1 + 0.01 * gauss(rng))) {
        // an inner-race spall rings only in the load zone; at the same size it carries about a third
        // of the outer race's energy, so it is drawn larger to test both at a comparable strength
        const zone = fault === 'ir' ? 2.5 * Math.max(0, Math.cos(2 * Math.PI * fr * t + ph)) : 1;
        const a = sev * zone * (0.8 + 0.4 * rng());
        const i0 = Math.floor(t * sr);
        for (let j = 0; j < sr * 0.004 && i0 + j < n; j++) x[i0 + j] += a * Math.exp(-j / sr / 0.0006) * Math.sin(2 * Math.PI * 3200 * (j / sr));
      }
    }
    const when = new Date(Date.UTC(2026, 10, 1, 6) + k * every * 1000);
    const p = (v: number) => String(v).padStart(2, '0');
    out.push({ name: `${when.getUTCFullYear()}.${p(when.getUTCMonth() + 1)}.${p(when.getUTCDate())}.${p(when.getUTCHours())}.00.00`, t: k * every, x, sr });
  }
  return out;
}
