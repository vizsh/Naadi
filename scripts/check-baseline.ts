// Guards the model while features are built on top of it: the forecast, the rupees and the ranked
// causes for every kind of shed and every fault must stay exactly as recorded. A feature may add
// opt-in outputs to src/lib/model; with them off, nothing here may move.
//   npm run check:baseline            compare against scripts/fixtures/model-baseline.json
//   npm run check:baseline -- --write record a new baseline (only when a change is intended)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { getModel } from '../src/lib/model';
import { DEFAULT_SETUP, FAULT_IDS, setActiveSetup, type Setup } from '../src/lib/model/setup';
import { SHED_IDS } from '../src/lib/model/sheds';

const FILE = 'scripts/fixtures/model-baseline.json';
const round = (v: number) => (Number.isFinite(v) ? Math.round(v * 1e9) / 1e9 : String(v));

function snapshot(s: Setup) {
  setActiveSetup(s);
  const m = getModel();
  const L = m.loom;
  return {
    quiet: m.quiet,
    measuredRpm: m.measuredRpm,
    states: Object.fromEntries(m.machines.map((x) => [x.id, x.now.state])),
    changePoint: L.ph ? { onset: L.ph.onset, alarm: L.ph.alarm } : null,
    fit: L.fit ? { b: round(L.fit.b), se: round(L.fit.se), n: L.fit.n } : null,
    rul: L.rul ? { n: L.rul.n, p10: round(L.rul.p10), p50: round(L.rul.p50), p90: round(L.rul.p90), cdf7: round(L.rul.cdf(7)) } : null,
    costs: {
      unplanned: round(m.cost.unplanned), planned: round(m.cost.planned), perH: m.cost.perH, best: m.cost.best.id, saving: round(m.cost.saving),
      windows: m.cost.windows.map((w) => ({ id: w.id, F: round(w.F), E: round(w.E), feasible: w.feasible, lostH: w.lostH })),
    },
    posterior: m.post.map((h) => ({ id: h.id, p: round(h.p) })),
  };
}

const cases: Record<string, Setup> = {};
for (const shed of SHED_IDS) cases[`${shed}`] = { ...DEFAULT_SETUP, shed };
for (const fault of FAULT_IDS) cases[`powerloom/${fault}`] = { ...DEFAULT_SETUP, fault };
cases['powerloom/none'] = { ...DEFAULT_SETUP, fault: 'none' };
cases['powerloom/unscheduled-phone'] = { ...DEFAULT_SETUP, power: 'unscheduled', kit: 'phone' };

const now = Object.fromEntries(Object.entries(cases).map(([k, s]) => [k, snapshot(s)]));
setActiveSetup(DEFAULT_SETUP);

if (process.argv.includes('--write')) {
  mkdirSync('scripts/fixtures', { recursive: true });
  writeFileSync(FILE, JSON.stringify(now, null, 2) + '\n');
  console.log(`wrote ${FILE}: ${Object.keys(now).length} setups`);
  process.exit(0);
}

const base = JSON.parse(readFileSync(FILE, 'utf8')) as typeof now;
let failures = 0;
for (const k of Object.keys(base)) {
  const a = JSON.stringify(base[k]), b = JSON.stringify(now[k]);
  if (a !== b) {
    failures++;
    console.log(`FAIL  ${k}\n  was ${a.slice(0, 400)}\n  now ${b.slice(0, 400)}`);
  } else console.log(`ok    ${k}`);
}
if (failures) { console.error(`\n${failures} setup(s) differ from the model baseline`); process.exit(1); }
console.log(`\nModel matches the baseline for ${Object.keys(base).length} setups.`);
