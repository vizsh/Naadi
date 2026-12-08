// GET /api/v1/rooms/{id}[?voter=<id>]: the room, its tally and, with ?voter, that phone's own vote.
import { json } from '@/lib/server/devices';
import { isVoter, publicRoom, rooms, tallyOf } from '@/lib/server/rooms';
import { roomFor } from '@/lib/server/room-http';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await roomFor(req, id, false);
  if (r instanceof Response) return r;
  try {
    const v = await rooms().votes(id);
    const voter = new URL(req.url).searchParams.get('voter');
    return json({ room: publicRoom(r), tally: tallyOf(v), mine: isVoter(voter) ? v.get(voter) ?? null : null });
  } catch (err) { return json({ error: 'storage unavailable', detail: String(err) }, 503); }
}
