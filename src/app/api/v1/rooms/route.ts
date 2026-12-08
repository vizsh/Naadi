// POST /api/v1/rooms: open an audience vote. Returns the room and the host's key, once.
import { json } from '@/lib/server/devices';
import { limited } from '@/lib/server/ratelimit';
import { publicRoom, rooms, storageMode } from '@/lib/server/rooms';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (limited(req, 'room-new', 30, 3600_000)) return json({ error: 'too many rooms from here this hour' }, 429);
  try {
    const { room, key } = await rooms().create();
    return json({ room: publicRoom(room), key, tally: { approve: 0, ignore: 0, total: 0 }, storage: storageMode() }, 201);
  } catch (err) { return json({ error: 'storage unavailable', detail: String(err) }, 503); }
}
