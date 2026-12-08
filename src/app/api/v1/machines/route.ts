// POST /api/v1/machines: register your own machine. Returns it and its key, once; only the key's
// SHA-256 is kept, and every later call needs the key as a Bearer token.
import { json } from '@/lib/server/devices';
import { limited } from '@/lib/server/ratelimit';
import { machines, parseSettings, viewOf } from '@/lib/server/machines';
import { body, storageError } from '@/lib/server/machine-http';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (limited(req, 'machine-new', 20, 3600_000)) return json({ error: 'too many new machines from here this hour' }, 429);
  const b = await body(req, 4096);
  if (b instanceof Response) return b;
  const s = parseSettings(b, false);
  if (typeof s === 'string') return json({ error: s }, 400);
  try {
    const { machine, key } = await machines().create(s);
    return json({ ...viewOf(machine, []), key }, 201);
  } catch (err) { return storageError(err); }
}
