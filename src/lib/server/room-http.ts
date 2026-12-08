import { timingSafeEqual } from 'node:crypto';
import { bearer, hashKey, json } from './devices';
import { isRoomId, rooms, type Room } from './rooms';

/** The room, when it exists (and, with `host`, when the request carries the host's key). */
export async function roomFor(req: Request, id: string, host: boolean): Promise<Room | Response> {
  if (!isRoomId(id)) return json({ error: 'unknown room' }, 404);
  let r: Room | null;
  try { r = await rooms().get(id); } catch (err) { return json({ error: 'storage unavailable', detail: String(err) }, 503); }
  if (!r) return json({ error: 'unknown room' }, 404);
  if (host) {
    const key = bearer(req);
    const a = Buffer.from(hashKey(key ?? ''), 'hex'), b = Buffer.from(r.hostHash, 'hex');
    if (!key || a.length !== b.length || !timingSafeEqual(a, b)) return json({ error: 'only the host can do that' }, 403);
  }
  return r;
}
