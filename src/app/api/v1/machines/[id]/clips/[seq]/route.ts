// DELETE /api/v1/machines/{id}/clips/{seq}: drop one recording (a bad one). If it was part of the
// baseline, the next clip moves into the baseline; the report says so by its numbers.
import { json } from '@/lib/server/devices';
import { machines, viewOf } from '@/lib/server/machines';
import { authed, storageError } from '@/lib/server/machine-http';

export const dynamic = 'force-dynamic';

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string; seq: string }> }) {
  const { id, seq } = await params;
  const m = await authed(req, id);
  if (m instanceof Response) return m;
  const n = Number(seq);
  if (!Number.isInteger(n) || n < 1) return json({ error: 'seq must be a positive integer' }, 400);
  try {
    if (!(await machines().remove(id, n))) return json({ error: 'no such clip' }, 404);
    const now = (await machines().get(id)) ?? m;
    return json(viewOf(now, await machines().clips(id)));
  } catch (err) { return storageError(err); }
}
