// POST /api/v1/machines/{id}/clips: one recording's features. Validated, stored once per idem,
// and answered with the stored clip and the machine's fresh report. 201 when new, 200 when the
// same recording was already stored (a retry), 409 when the sample rate does not match the baseline.
import { json } from '@/lib/server/devices';
import { machines, parseClip, srProblem, viewOf } from '@/lib/server/machines';
import { authed, body, storageError, tooMany } from '@/lib/server/machine-http';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await authed(req, id);
  if (m instanceof Response) return m;
  if (tooMany(`clip:${id}`, 30, 60_000)) return json({ error: 'too many clips this minute: wait a moment' }, 429, { 'retry-after': '20' });
  const b = await body(req, 200_000);
  if (b instanceof Response) return b;
  const c = parseClip(b);
  if (typeof c === 'string') return json({ error: c }, 422);
  try {
    const st = machines();
    const before = await st.clips(id);
    const sr = srProblem(before, c.sr);
    if (sr && !before.some((x) => x.idem === c.idem)) return json({ error: sr }, 409);
    const { clip, fresh } = await st.add(m, c);
    const now = await st.get(id);
    return json({ clip: { seq: clip.seq, at: clip.at }, duplicate: !fresh, ...viewOf(now ?? m, await st.clips(id)) }, fresh ? 201 : 200);
  } catch (err) { return storageError(err); }
}
