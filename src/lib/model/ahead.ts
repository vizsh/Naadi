// Looking ahead (docs/33 §11): forecast cards for the days after the last punched one. The hero
// follows its forecast's median path, d(t) = d·e^{b·t + a·t²}, and has failed where d reaches 1;
// every other machine stays as its last scored card. Forecasts, not readings: the floor says so.
import { ACT_AT, WATCH_AT, type State } from './core';
import type { Card, Machine } from './shed';

export interface FutureCard extends Card { failed?: boolean }
export const CARDS_PER_DAY = 4;

/** The median path's degradation index t days from now, or null for a machine with no forecast. */
export function medianAt(m: Machine, t: number): number | null {
  const r = m.rul;
  if (!r) return null;
  return r.dNow * Math.exp(r.bMed * t + r.aMed * t * t);
}

/** Days until the median path reaches d = 1 (failure). */
export function medianFail(m: Machine): number | null {
  if (!m.rul) return null;
  for (let t = 0; t <= 60; t += 0.05) if ((medianAt(m, t) ?? 0) >= 1) return t;
  return null;
}

export function futureCards(machines: Machine[], days: number): Map<string, FutureCard[]> {
  const out = new Map<string, FutureCard[]>();
  const n = Math.round(days * CARDS_PER_DAY);
  for (const m of machines) {
    const last = [...m.cards].reverse().find((c) => !c.off) ?? m.cards[m.cards.length - 1];
    const list: FutureCard[] = [];
    for (let j = 1; j <= n; j++) {
      const t = j / CARDS_PER_DAY, k = m.cards.length - 1 + j;
      const d = medianAt(m, t);
      if (d === null) { list.push({ ...last, k, t: last.t + t }); continue; }
      const state: State = d >= ACT_AT ? 'act' : d >= WATCH_AT ? 'watch' : 'normal';
      // one more channel out of normal for every doubling of the index past now
      let extra = Math.max(0, Math.floor(Math.log2(d / Math.max(1e-6, m.rul!.dNow))));
      const holes = last.holes.map((h) => (h ? true : extra-- > 0));
      list.push({ k, t: last.t + t, d, dS: d, state, off: false, holes, n: holes.filter(Boolean).length, failed: d >= 1 });
    }
    out.set(m.id, list);
  }
  return out;
}
