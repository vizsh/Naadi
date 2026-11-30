// POST /api/v1/devices: pair a device. Returns its id (the pairing code) and its key, once.
// Only the key's SHA-256 is kept. Anyone with the id can read the device's cards (that is how a
// shed screen follows a phone); only the holder of the key can send them.
import { store } from '@/lib/server/store';
import { hashKey, json, newId, newKey, publicDevice } from '@/lib/server/devices';

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { name?: unknown; kind?: unknown };
  const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 40) : 'Paired phone';
  const kind = body.kind === 'device' ? 'device' : 'phone';
  const id = newId(), key = newKey();
  const d = { id, name, kind, keyHash: hashKey(key), createdAt: Date.now(), lastSeen: null, threshold: null } as const;
  try {
    await store().putDevice({ ...d });
  } catch (err) {
    return json({ error: 'storage unavailable', detail: String(err) }, 503);
  }
  return json({ device: publicDevice({ ...d }), key, storage: store().mode }, 201);
}
