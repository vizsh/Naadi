// From a knock to a hole computes its steps with NAADI's own processing, and they say what the page
// says: for every kind of shed, envelopeSteps' spectrum is exactly envelopeSpectrum's, the
// envelope spectrum of the synthesised fault peaks at the bearing's BPFO (within its resolution),
// and the peak stands well over the healthy motor's.   npm run test:how
import { DEFAULT_SETUP, setActiveSetup } from '../src/lib/model/setup';
import { SHED_IDS } from '../src/lib/model/sheds';
import { defectFactors, trueRpm } from '../src/lib/model/physics';
import { synth, SAMPLE_RATE } from '../src/lib/audio/synth';
import { ENV_DF, envelopeSpectrum, envelopeSteps, toneHeight } from '../src/lib/analyse/dsp';

let failures = 0;
const check = (name: string, ok: boolean, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${detail ? '  ·  ' + detail : ''}`); if (!ok) failures++; };
const N = 65536, SR = SAMPLE_RATE;
for (const shed of SHED_IDS) {
  setActiveSetup({ ...DEFAULT_SETUP, shed });
  const bpfo = (defectFactors().BPFO * trueRpm()) / 60;
  const raw = synth('now', 1.6, 'bpfo');
  const st = envelopeSteps(raw, 0, N, SR);
  const plain = envelopeSpectrum(raw, 0, N, SR);
  check(`${shed}: the steps are envelopeSpectrum's own`, plain.length === st.spectrum.length && plain.every((v, i) => v === st.spectrum[i]));
  const top = Math.round(400 / ENV_DF);
  let pk = Math.round(20 / ENV_DF);
  for (let g = pk; g <= top; g++) if (st.spectrum[g] > st.spectrum[pk]) pk = g;
  const hz = pk * ENV_DF, res = SR / N;
  const harmonic = Math.round(hz / bpfo);
  check(`${shed}: the envelope peaks at BPFO`, harmonic >= 1 && Math.abs(hz - harmonic * bpfo) <= res + ENV_DF, `peak ${hz.toFixed(2)} Hz = ${harmonic} × BPFO ${bpfo.toFixed(2)} Hz (resolution ${res.toFixed(2)} Hz)`);
  const db = toneHeight(st.spectrum, bpfo), base = toneHeight(envelopeSteps(synth('base', 1.6, 'bpfo'), 0, N, SR).spectrum, bpfo);
  check(`${shed}: the fault stands over the healthy motor`, db - base > 6, `${db.toFixed(1)} dB against ${base.toFixed(1)} dB`);
}
setActiveSetup(DEFAULT_SETUP);
if (failures) { console.error(`\n${failures} check(s) failed`); process.exit(1); }
console.log('\nEvery step is the real processing, and it finds the bearing.');
