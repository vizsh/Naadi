// GET /api/v1/devices/{id}/cards?since=SEQ: the device and its cards after SEQ, oldest first.
// The polling twin of /api/v1/stream, for clients that cannot hold a stream open.
import { store } from '@/lib/server/store';
import { isId, json, publicDevice } from '@/lib/server/devices';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isId(id)) return json({ error: 'unknown device' }, 404);
  const since = Number(new URL(req.url).searchParams.get('since') ?? 0) || 0;
  const s = store();
  const d = await s.getDevice(id).catch(() => null);
  if (!d) return json({ error: 'unknown device' }, 404);
  return json({ device: publicDevice(d), cards: await s.cards(id, since), storage: s.mode });
}
