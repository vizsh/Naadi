// The next twelve days as the shed lives them, and what a repair costs at any hour in them
// (docs/23 §2). Additive: costs() and its four priced windows are unchanged and still drive the
// decision; this gives the same terms at any time t, so the week loom can be dragged between them.
//   t is days from now: the end of card 56, Tuesday 17 November, 12:00 IST.
import { N_PAST, cardStart, ist } from './core';
import { activeSetup } from './setup';
import { costs, type Rul, type Scenario } from './decide';

const HOUR = 3600e3;
export const NOW_MS = cardStart(N_PAST);
/** Hours of output a four-hour repair loses: none on the Sunday off or inside a scheduled cut. */
const JOB_H = 4;

export type Slot = 'work' | 'sunday' | 'cut';
/** What the shed is doing t days from now. */
export function slotAt(t: number, sc: Scenario): Slot {
  const p = ist(NOW_MS + t * 24 * HOUR);
  if (p.wd === 0) return 'sunday';
  // the scheduled cut, 14:00–18:00 on the days the setup's power cuts fall (as offReason has them)
  if (sc.powerCut && activeSetup().power === 'scheduled' && p.mo === 10 && (p.day === 12 || p.day === 19) && p.h >= 14 && p.h < 18) return 'cut';
  return 'work';
}
export const lostHoursAt = (t: number, sc: Scenario) => (slotAt(t, sc) === 'work' ? JOB_H : 0);

/** Expected cost of repairing at t: the chance it fails first × the breakdown bill, plus the
 *  planned bill and the output lost at that hour otherwise. Infinity is running to failure. */
export function expectedCostAt(r: Rul, t: number, sc: Scenario) {
  const c = costs(r, sc);
  const F = t === Infinity ? 1 : r.cdf(t);
  const lostH = t === Infinity ? 0 : lostHoursAt(t, sc);
  return { F, lostH, E: F * c.unplanned + (1 - F) * (c.planned + lostH * c.perH), feasible: t === Infinity || t >= c.partReadyIn, c };
}

/** The clock time t days from now, for labels. */
export const timeAt = (t: number) => ist(NOW_MS + t * 24 * HOUR);
