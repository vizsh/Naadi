// GET /api/v1/machines/{id}/export: the whole machine, settings and every clip's features, as one
// JSON file. POST it to /api/v1/machines/import to restore it here or on another server.
import { json } from '@/lib/server/devices';
import { exportMachine, machines } from '@/lib/server/machines';
import { authed, storageError } from '@/lib/server/machine-http';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await authed(req, id);
  if (m instanceof Response) return m;
  try {
    const file = `naadi-${m.name.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase() || 'machine'}.json`;
    return json(exportMachine(m, await machines().clips(id)), 200, { 'content-disposition': `attachment; filename="${file}"` });
  } catch (err) { return storageError(err); }
}
