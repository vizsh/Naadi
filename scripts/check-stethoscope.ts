// The stethoscope's sound is the model's, to the sample: in every kind of shed, the knocks in the
// rendered buffer are 1/BPFO (or 1/BPFI) apart at the shed's speed, twenty times further apart when
// slowed, and a loop's last knock leads into the next loop's first at the same spacing. The ring
// stays at the same pitch when slowed. Measured from the samples, never from a label.
//   npm run test:stethoscope
import { DEFAULT_SETUP, setActiveSetup } from '../src/lib/model/setup';
import { SHED_IDS } from '../src/lib/model/sheds';
import { defectFactors, trueRpm } from '../src/lib/model/physics';
import { faultRate, knocks, knockTimes, loopLength, SAMPLE_RATE } from '../src/lib/audio/synth';

let failures = 0;
const check = (name: string, ok: boolean, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${detail ? '  ·  ' + detail : ''}`); if (!ok) failures++; };

/** Knock onsets (an inner-race knock out of the load zone is a quarter strength): the first sample over an eighth of the peak after at least half an interval of quiet. */
function onsets(x: Float32Array, minGap: number) {
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  const out: number[] = [];
  let last = -Infinity;
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > peak / 8 && i - last > minGap) { out.push(i); last = i; }
  return out;
}
const median = (a: number[]) => { const s = [...a].sort((p, q) => p - q); return s[Math.floor(s.length / 2)]; };

for (const shed of SHED_IDS) {
  setActiveSetup({ ...DEFAULT_SETUP, shed });
  const rpm = trueRpm(), F = defectFactors();
  for (const [family, factor] of [['bpfo', F.BPFO], ['bpfi', F.BPFI]] as const) {
    const rate = faultRate(family)!;
    check(`${shed} ${family} rate from the bearing`, Math.abs(rate - (factor * rpm) / 60) < 1e-9, `${rate.toFixed(2)} Hz at ${rpm} rpm`);
    for (const slow of [1, 20]) {
      const dur = slow === 1 ? 1 : loopLength(family, slow);
      const x = knocks(family, dur, slow);
      const want = (slow / rate) * SAMPLE_RATE;
      const on = onsets(x, want * 0.5);
      const gaps = on.slice(1).map((v, i) => v - on[i]);
      const got = median(gaps);
      check(`${shed} ${family} knock interval ×${slow}`, Math.abs(got - want) / want < 0.01, `${(got / SAMPLE_RATE * 1000).toFixed(2)} ms, want ${(want / SAMPLE_RATE * 1000).toFixed(2)} ms over ${gaps.length} gaps`);
    }
    // the loop's seam: last knock to the next loop's first is the same interval
    const L = loopLength(family, 20), t = knockTimes(rate, L, 20), p = 20 / rate;
    check(`${shed} ${family} loop seam`, Math.abs((L + t[0] - t[t.length - 1]) - p) < 1e-9, `${t.length} knocks in ${L.toFixed(3)} s`);
  }
}
// the ring keeps its pitch when slowed: the same zero-crossing rate inside a knock
const ringHz = (x: Float32Array) => { let z = 0, i0 = x.findIndex((v) => Math.abs(v) > 0.2); const n = Math.floor(SAMPLE_RATE * 0.0012); for (let i = i0 + 1; i < i0 + n; i++) if (Math.sign(x[i]) !== Math.sign(x[i - 1])) z++; return (z / 2) / (n / SAMPLE_RATE); };
setActiveSetup(DEFAULT_SETUP);
const a = ringHz(knocks('bpfo', 0.5, 1)), b = ringHz(knocks('bpfo', 3, 20));
check('pitch kept when slowed', Math.abs(a - b) / a < 0.05, `${a.toFixed(0)} Hz and ${b.toFixed(0)} Hz`);
check('a rub has no knock rate', faultRate('broadband') === null);
if (failures) { console.error(`\n${failures} check(s) failed`); process.exit(1); }
console.log('\nThe stethoscope plays the model\'s rates.');
