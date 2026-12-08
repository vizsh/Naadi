// POST /api/v1/rooms/{id}/close (host key): close the vote and fix its result.
import { json } from '@/lib/server/devices';
import { publicRoom, resultOf, rooms, tallyOf } from '@/lib/server/rooms';
import { roomFor } from '@/lib/server/room-http';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await roomFor(req, id, true);
  if (r instanceof Response) return r;
  try {
    const tally = tallyOf(await rooms().votes(id));
    const next = r.open ? { ...r, open: false, closedAt: Date.now(), result: resultOf(tally) } : r;
    if (r.open) await rooms().put(next);
    return json({ room: publicRoom(next), tally });
  } catch (err) { return json({ error: 'storage unavailable', detail: String(err) }, 503); }
}
