// POST /api/v1/machines/import: restore an exported machine. Every clip is validated as if it were
// recorded now, kept in its original order and time, and the machine gets a new id and key.
import { json } from '@/lib/server/devices';
import { limited } from '@/lib/server/ratelimit';
import { machines, parseClip, parseSettings, viewOf } from '@/lib/server/machines';
import { body, storageError } from '@/lib/server/machine-http';
import { LIMITS, type ClipIn } from '@/lib/byom/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: Request) {
  if (limited(req, 'machine-import', 10, 3600_000)) return json({ error: 'too many imports from here this hour' }, 429);
  const b = await body(req, 4_000_000);
  if (b instanceof Response) return b;
  const x = b as { format?: unknown; machine?: Record<string, unknown>; clips?: unknown };
  if (x.format !== 'naadi-machine/1') return json({ error: 'not a NAADI machine export (format naadi-machine/1)' }, 400);
  const s = parseSettings(x.machine, false);
  if (typeof s === 'string') return json({ error: `machine: ${s}` }, 400);
  if (!Array.isArray(x.clips) || x.clips.length > LIMITS.keep) return json({ error: `clips must be a list of at most ${LIMITS.keep}` }, 400);
  const now = Date.now();
  const clips: (ClipIn & { at: number })[] = [];
  for (const [i, raw] of x.clips.entries()) {
    const at = (raw as { at?: unknown })?.at;
    if (typeof at !== 'number' || !Number.isFinite(at) || at < now - 5 * 365 * 864e5 || at > now + 5 * 60e3) return json({ error: `clip ${i + 1}: at must be a past time in ms` }, 400);
    const c = parseClip(raw);
    if (typeof c === 'string') return json({ error: `clip ${i + 1}: ${c}` }, 422);
    clips.push({ ...c, at });
  }
  clips.sort((a, b2) => a.at - b2.at);
  const createdAt = typeof x.machine?.createdAt === 'number' && x.machine.createdAt <= now ? x.machine.createdAt : now;
  try {
    const st = machines();
    const { machine, key } = await st.create(s, createdAt);
    for (const c of clips) await st.add(machine, c, c.at);
    const m = (await st.get(machine.id)) ?? machine;
    return json({ ...viewOf(m, await st.clips(machine.id)), key }, 201);
  } catch (err) { return storageError(err); }
}
