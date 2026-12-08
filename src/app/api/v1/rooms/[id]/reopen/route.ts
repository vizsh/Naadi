// POST /api/v1/rooms/{id}/reopen (host key): a new round in the same room; the votes start again.
import { json } from '@/lib/server/devices';
import { publicRoom, rooms } from '@/lib/server/rooms';
import { roomFor } from '@/lib/server/room-http';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await roomFor(req, id, true);
  if (r instanceof Response) return r;
  try {
    await rooms().clearVotes(id);
    const next = { ...r, open: true, round: r.round + 1, closedAt: null, result: null };
    await rooms().put(next);
    return json({ room: publicRoom(next), tally: { approve: 0, ignore: 0, total: 0 } });
  } catch (err) { return json({ error: 'storage unavailable', detail: String(err) }, 503); }
}
