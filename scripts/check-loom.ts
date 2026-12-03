// The week loom's model additions change nothing they should not, and agree with what they extend:
//  - rul's `paths` option keeps the same draws: P10, P50, P90 and every cdf value are identical;
//  - each kept future reaches the failure level exactly when its draw says it fails;
//  - expectedCostAt equals costs() at the four priced windows to the rupee, for every setup;
//  - the calendar knows the scheduled cut and the Sunday off.
//   npm run test:loom
import { getModel } from '../src/lib/model';
import { forecast } from '../src/lib/model/shed';
import { pathAt } from '../src/lib/model/decide';
import { expectedCostAt, slotAt } from '../src/lib/model/calendar';
import { DEFAULT_SETUP, FAULT_IDS, setActiveSetup, type Setup } from '../src/lib/model/setup';
import { SHED_IDS } from '../src/lib/model/sheds';

let failures = 0;
const check = (name: string, ok: boolean, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${detail ? '  ·  ' + detail : ''}`); if (!ok) failures++; };

const setups: [string, Setup][] = [
  ...SHED_IDS.map((shed) => [shed, { ...DEFAULT_SETUP, shed }] as [string, Setup]),
  ...FAULT_IDS.map((fault) => [`powerloom/${fault}`, { ...DEFAULT_SETUP, fault }] as [string, Setup]),
  ['unscheduled, phone', { ...DEFAULT_SETUP, power: 'unscheduled', kit: 'phone' }],
  ['reliable power', { ...DEFAULT_SETUP, power: 'reliable' }],
];
for (const [name, s] of setups) {
  setActiveSetup(s);
  const m = getModel(), L = m.loom;
  if (!L.rul || !L.ph) { check(`${name}: no forecast to extend`, true); continue; }
  const fc = forecast(L.cards, L.ph, { paths: 40 })!;
  const same = fc.rul.p10 === L.rul.p10 && fc.rul.p50 === L.rul.p50 && fc.rul.p90 === L.rul.p90 && [1, 3, 5, 7, 10].every((t) => fc.rul.cdf(t) === L.rul!.cdf(t));
  check(`${name}: paths keep the same draws`, same && fc.rul.paths?.length === 40 && L.rul.paths === undefined, `P50 ${fc.rul.p50.toFixed(3)} d both ways, 40 futures kept`);
  const worst = Math.max(...fc.rul.paths!.map((p) => Math.abs(pathAt(p, p.t) - 1)));
  check(`${name}: each future fails when its draw says`, worst < 1e-9, `|d(t_fail) − 1| ≤ ${worst.toExponential(1)}`);
  const sc = { powerCut: true, partInStock: true };
  const diffs = m.cost.windows.map((w) => Math.abs(expectedCostAt(L.rul!, w.t, sc).E - w.E));
  check(`${name}: expectedCostAt = costs() at the four windows`, Math.max(...diffs) < 1, m.cost.windows.map((w) => `${w.id} ₹${Math.round(w.E)}`).join(' · '));
}
setActiveSetup(DEFAULT_SETUP);
const sc = { powerCut: true, partInStock: true };
check('Thu 19 Nov 14:00 is the scheduled cut', slotAt(50 / 24, sc) === 'cut' && slotAt(50 / 24, { ...sc, powerCut: false }) === 'work');
check('Sun 22 Nov is the Sunday off', slotAt(118 / 24, sc) === 'sunday');
check('now, Tue 12:30, is a working hour', slotAt(0.02, sc) === 'work');
if (failures) { console.error(`\n${failures} check(s) failed`); process.exit(1); }
console.log('\nThe week loom adds to the model without moving it.');
