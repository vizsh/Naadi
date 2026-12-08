// Shared by the /api/v1/machines routes: body reading with a size cap, the key check, rate limits.
import { bearer, hashKey, isId, json } from './devices';
import { machines, type StoredMachine } from './machines';
import { timingSafeEqual } from 'node:crypto';

/** Reads a JSON body of at most `max` bytes; a Response when it cannot. */
export async function body(req: Request, max: number): Promise<unknown | Response> {
  const len = Number(req.headers.get('content-length') ?? 0);
  if (len > max) return json({ error: `body too large (over ${Math.round(max / 1024)} KB)` }, 413);
  const text = await req.text().catch(() => null);
  if (text === null) return json({ error: 'could not read the body' }, 400);
  if (text.length > max) return json({ error: `body too large (over ${Math.round(max / 1024)} KB)` }, 413);
  try { return JSON.parse(text); } catch { return json({ error: 'body must be JSON' }, 400); }
}

/** The machine, when the request carries its key; else the Response to send. Unknown machines and
 *  wrong keys answer alike (404), so a guessed id tells nothing. */
export async function authed(req: Request, id: string): Promise<StoredMachine | Response> {
  if (!isId(id)) return json({ error: 'unknown machine' }, 404);
  let m: StoredMachine | null;
  try { m = await machines().get(id); } catch (err) { return json({ error: 'storage unavailable', detail: String(err) }, 503); }
  const key = bearer(req);
  if (!m || !key) return json({ error: 'unknown machine' }, 404);
  const a = Buffer.from(hashKey(key), 'hex'), b = Buffer.from(m.keyHash, 'hex');
  if (a.length !== b.length || !timingSafeEqual(a, b)) return json({ error: 'unknown machine' }, 404);
  return m;
}

const g = globalThis as unknown as { __naadiMHits?: Map<string, number[]> };
const hits: Map<string, number[]> = (g.__naadiMHits ??= new Map());
/** At most `max` calls per `windowMs` for one key (a machine, or a visitor). */
export function tooMany(k: string, max: number, windowMs: number, now = Date.now()) {
  const list = (hits.get(k) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(k, list);
  if (hits.size > 5000) for (const [key, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(key);
  return list.length > max;
}

export const storageError = (err: unknown) => json({ error: 'storage unavailable', detail: String(err) }, 503);
