// कंपन moves each fault the way its physics says, at its own rate: every family maps to its
// motion, and the rate on screen (measured from the motion itself) is the fault's rate ÷ SLOW for
// every kind of shed. A healthy machine does not move.   npm run test:motion
import { DEFAULT_SETUP, setActiveSetup, type Family } from '../src/lib/model/setup';
import { SHED_IDS } from '../src/lib/model/sheds';
import { defectFactors, trueRpm } from '../src/lib/model/physics';
import { LOOK, SLOW, motionAt, motionKind, motionRate } from '../src/lib/twin/motion';

let failures = 0;
const check = (name: string, ok: boolean, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${detail ? '  ·  ' + detail : ''}`); if (!ok) failures++; };

const want: Record<Family, string> = { bpfo: 'knock', bpfi: 'knock-zone', shaft1: 'orbit', shaft2: 'rock', harmonics: 'rattle', broadband: 'shiver' };
for (const [f, k] of Object.entries(want)) check(`${f} moves as a ${k}`, motionKind(f as Family) === k);
check('no fault, no motion', motionKind(null) === 'still');

/** The strongest frequency in a sampled signal, by a plain DFT over a range. */
function peakHz(x: number[], fs: number, lo: number, hi: number) {
  const n = x.length, mean = x.reduce((a, v) => a + v, 0) / n;
  let best = 0, at = 0;
  for (let f = lo; f <= hi; f += 0.002) {
    let re = 0, im = 0;
    for (let i = 0; i < n; i++) { const w = 2 * Math.PI * f * (i / fs); re += (x[i] - mean) * Math.cos(w); im -= (x[i] - mean) * Math.sin(w); }
    const p = re * re + im * im;
    if (p > best) { best = p; at = f; }
  }
  return at;
}

for (const shed of SHED_IDS) {
  setActiveSetup({ ...DEFAULT_SETUP, shed });
  const rpm = trueRpm(), F = defectFactors(), fr = rpm / 60;
  const fs = 120, T = 40, N = fs * T;
  const sample = (f: Family, part: 'bell' | 'shaft' | 'body', axis: 0 | 1 | 2) => Array.from({ length: N }, (_, i) => motionAt(f, i / fs, 1, rpm, F)[part][axis]);

  // knocks: the impacts (a jolt starting from rest) are exactly SLOW/rate apart
  for (const [f, rate] of [['bpfo', F.BPFO * fr], ['bpfi', F.BPFI * fr]] as const) {
    const fine = 2000, x = Array.from({ length: fine * 6 }, (_, i) => motionAt(f, i / fine, 1, rpm, F).bell[1]);
    const hits: number[] = [];
    for (let i = 1; i < x.length; i++) if (Math.abs(x[i]) > 1e-4 && Math.abs(x[i] - x[i - 1]) > 0.003) hits.push(i / fine);
    const gaps = hits.slice(1).map((v, i) => v - hits[i]).sort((a, b) => a - b);
    const med = gaps[Math.floor(gaps.length / 2)];
    const exp = SLOW / rate;
    check(`${shed} ${f} knocks at the fault rate ÷ ${SLOW}`, Math.abs(med - exp) / exp < 0.01 && motionRate(f === 'bpfo' ? 'knock' : 'knock-zone', rpm, F)! - 1 / exp < 1e-9, `${(1 / med).toFixed(3)} knocks/s on screen, want ${(1 / exp).toFixed(3)}`);
  }
  // the inner race's knocks swell once a turn: the loudest knocks are a slowed turn apart
  {
    const rate = F.BPFI * fr, per = SLOW / rate, turns = SLOW / fr;
    const peaks = Array.from({ length: 200 }, (_, k) => Math.abs(motionAt('bpfi', k * per + 1e-6, 1, rpm, F).bell[1]));
    const loud = peaks.map((v, k) => [v, k] as const).filter(([v], k, a) => k > 0 && k < a.length - 1 && v >= a[k - 1][0] && v > a[k + 1][0] && v > 0.8 * Math.max(...peaks)).map(([, k]) => k * per);
    const gaps = loud.slice(1).map((v, i) => v - loud[i]);
    const med = gaps.sort((a, b) => a - b)[Math.floor(gaps.length / 2)];
    check(`${shed} bpfi swells once a turn`, Math.abs(med - turns) / turns < 0.08, `${med.toFixed(2)} s between the loudest knocks, a turn is ${turns.toFixed(2)} s`);
  }
  const orbitY = peakHz(sample('shaft1', 'shaft', 1), fs, 0.05, 3), orbitZ = sample('shaft1', 'shaft', 2);
  check(`${shed} unbalance orbits at 1× ÷ ${SLOW}`, Math.abs(orbitY - fr / SLOW) < 0.01, `${orbitY.toFixed(3)} Hz, want ${(fr / SLOW).toFixed(3)}`);
  const y0 = motionAt('shaft1', 0, 1, rpm, F).shaft, yq = motionAt('shaft1', SLOW / fr / 4, 1, rpm, F).shaft;
  check(`${shed} the orbit is a circle`, Math.abs(y0[1] - yq[2]) < 1e-6 && Math.abs(y0[2]) < 1e-6 && orbitZ.length === N, 'y now equals z a quarter turn later');
  const rock = peakHz(sample('shaft2', 'shaft', 0), fs, 0.05, 3);
  check(`${shed} misalignment rocks axially at 2× ÷ ${SLOW}`, Math.abs(rock - 2 * fr / SLOW) < 0.01 && sample('shaft2', 'shaft', 1).every((v) => v === 0), `${rock.toFixed(3)} Hz along the shaft, want ${(2 * fr / SLOW).toFixed(3)}`);
  const rat = peakHz(sample('harmonics', 'body', 1), fs, 0.05, 3);
  check(`${shed} looseness rattles at 1× ÷ ${SLOW} and only lifts`, Math.abs(rat - fr / SLOW) < 0.01 && sample('harmonics', 'body', 1).every((v) => v >= 0), `${rat.toFixed(3)} Hz, want ${(fr / SLOW).toFixed(3)}`);
}
check('a shiver has no single rate', motionRate('shiver', 1436, { BPFO: 3.58, BPFI: 5.41 }) === null);
check('severity 0 does not move', motionAt('bpfo', 0.01, 0, 1436, { BPFO: 3.58, BPFI: 5.41 }).bell.every((v) => v === 0));
check('every kind names where to look', Object.keys(LOOK).length === 7);
setActiveSetup(DEFAULT_SETUP);
if (failures) { console.error(`\n${failures} check(s) failed`); process.exit(1); }
console.log('\nEvery fault moves at its own rate.');
