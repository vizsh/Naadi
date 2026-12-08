// What NAADI makes of the broken machine (docs/34): the real pipeline, not a lookup. Three healthy
// clips of the same machine teach the normal (as on Your machine); every change the visitor makes
// is a new clip, scored as a card against that normal, with the rulebook's ranking of causes, and
// the one-clip fingerprint of /identify beside it.
import { extractCard, assess, type CardFeatures } from '@/lib/analyse/pipeline';
import { fingerprint, rank, type Match } from '@/lib/analyse/fingerprint';
import { spectraOf, type Spectra } from '@/lib/analyse/spectra';
import { HEALTHY, MIX_RPM, MIX_SR, mixSound, type Breaks } from './mix';

export interface Heard {
  holes: boolean[]; state: 'normal' | 'watch' | 'act'; idx: number;
  ranked: { id: string; name: string; p: number }[];
  evidence: string[];
  sounds: Match[];
  /** the healthy machine's spectra against this one's, for the chart */
  spectra: Spectra;
  x: Float32Array;
}
let base: CardFeatures[] | null = null;
const baseline = () => (base ??= [11, 12, 13].map((s, i) => extractCard({ name: `b${i}`, t: i * 60, x: mixSound(HEALTHY, 4, s), sr: MIX_SR })));

export function hear(b: Breaks, seed: number): Heard {
  // three takes of the machine as it is now: the pipeline reads causes off the median of the last
  // three cards, as it would after three check-ins
  const takes = [0, 1, 2].map((j) => mixSound(b, j ? 3 : 4, 100 + seed * 3 + j));
  const x = takes[0];
  const now = takes.map((t, j) => extractCard({ name: `now${j}`, t: 240 + j * 60, x: t, sr: MIX_SR }));
  const a = assess([...baseline(), ...now], { healthy: 3, rpm: MIX_RPM, bearing: { n: 9, d: 7.94, D: 39.04, phi: 0 }, replaceAt: 10 });
  const c = a.cards[a.cards.length - 1];
  return {
    holes: c.holes, state: c.state, idx: c.idx,
    ranked: a.diagnosing && a.evidence.length ? a.ranked.slice(0, 3).map((r) => ({ id: r.id, name: r.name, p: r.p })) : [],
    evidence: a.evidence.map((e) => e.text),
    sounds: rank(fingerprint(x, MIX_SR, MIX_RPM)).slice(0, 3),
    spectra: spectraOf(baseline(), now, MIX_RPM)!,
    x,
  };
}
