// POST /api/v1/machines/{id}/reset: forget every clip and learn the normal again (after a repair,
// or when the phone or its place on the machine changed). Settings and key stay.
import { machines, viewOf } from '@/lib/server/machines';
import { json } from '@/lib/server/devices';
import { authed, storageError } from '@/lib/server/machine-http';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await authed(req, id);
  if (m instanceof Response) return m;
  try {
    await machines().clear(id);
    return json(viewOf((await machines().get(id)) ?? m, []));
  } catch (err) { return storageError(err); }
}
