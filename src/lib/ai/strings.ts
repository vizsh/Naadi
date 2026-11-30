// Stable ids for translatable strings, the same on the server, in the browser and in the
// generate-once script: a short djb2 hash of the English text. A changed sentence gets a new id,
// so a stale translation is never shown for it.
export function sid(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36) + s.length.toString(36);
}

import { procedureFor, type Step } from '@/lib/repair/procedures';
import type { FaultId } from '@/lib/model/setup';
import { SHEDS } from '@/lib/model/sheds';

/** Every string a repair step shows, in reading order. */
export const stepStrings = (s: Step) => [s.title, ...s.do, ...s.tools, ...(s.safety ? [s.safety] : []), ...(s.why ? [s.why] : [])];

/** All procedure strings across every fault and every shed's bearing: the only text /api/translate accepts. */
export function allProcedureStrings(): Set<string> {
  const out = new Set<string>();
  const bearings = new Set(Object.values(SHEDS).map((s) => s.bearing.name));
  for (const b of bearings) for (const f of ['or', 'ir', 'lub', 'unb', 'aln', 'lsn'] as FaultId[]) procedureFor(f, b)?.steps.forEach((s) => stepStrings(s).forEach((x) => out.add(x)));
  return out;
}
