// GET    /api/v1/machines/{id}: the machine, its clips and NAADI's report (cards, change, forecast, cause).
// PATCH  /api/v1/machines/{id}: change name, kind, rpm, baselineN or replaceAt; the report is recomputed.
// DELETE /api/v1/machines/{id}: forget the machine and every clip.
import { json } from '@/lib/server/devices';
import { machines, parseSettings, viewOf } from '@/lib/server/machines';
import { authed, body, storageError } from '@/lib/server/machine-http';

export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  const m = await authed(req, id);
  if (m instanceof Response) return m;
  try { return json(viewOf(m, await machines().clips(id))); } catch (err) { return storageError(err); }
}

export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  const m = await authed(req, id);
  if (m instanceof Response) return m;
  const b = await body(req, 4096);
  if (b instanceof Response) return b;
  const s = parseSettings(b, true);
  if (typeof s === 'string') return json({ error: s }, 400);
  try {
    const next = { ...m, ...s, updatedAt: Date.now() };
    await machines().put(next);
    return json(viewOf(next, await machines().clips(id)));
  } catch (err) { return storageError(err); }
}

export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  const m = await authed(req, id);
  if (m instanceof Response) return m;
  try { await machines().destroy(id); return json({ deleted: id }); } catch (err) { return storageError(err); }
}
