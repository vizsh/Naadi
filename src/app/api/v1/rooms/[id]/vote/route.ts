// POST /api/v1/rooms/{id}/vote {voter, choice}: one vote per phone, changeable while the room is open.
import { json } from '@/lib/server/devices';
import { limited } from '@/lib/server/ratelimit';
import { isChoice, isVoter, publicRoom, rooms, tallyOf } from '@/lib/server/rooms';
import { roomFor } from '@/lib/server/room-http';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = (await req.json().catch(() => null)) as { voter?: unknown; choice?: unknown } | null;
  if (!b || !isVoter(b.voter)) return json({ error: 'voter must be a random hex id' }, 400);
  if (!isChoice(b.choice)) return json({ error: 'choice must be approve or ignore' }, 400);
  if (limited(req, `vote:${id}`, 30, 60_000)) return json({ error: 'too many votes from here this minute' }, 429);
  const r = await roomFor(req, id, false);
  if (r instanceof Response) return r;
  if (!r.open) return json({ error: 'the vote has closed', room: publicRoom(r) }, 409);
  try {
    await rooms().vote(id, b.voter, b.choice);
    return json({ room: publicRoom(r), tally: tallyOf(await rooms().votes(id)), mine: b.choice });
  } catch (err) { return json({ error: 'storage unavailable', detail: String(err) }, 503); }
}
