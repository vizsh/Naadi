// POST /api/v1/devices/{id}/control: the paired phone sends a command to the shed screen.
//   Authorization: Bearer <key>      (the pairing key: only the paired phone can send)
//   { "type": "select" | "camera" | "listen" | "approve" | "undo", "arg": "L03" }
// At most 30 commands per 10 s per device. The screen acts on a command within a few seconds of
// it being sent, once; an approval is sealed into the screen's own decision log by the screen.
// GET /api/v1/devices/{id}/control?since=SEQ: commands after SEQ, oldest first (the screen's
// polling fallback; the stream also carries them as `control` events).
import { store } from '@/lib/server/store';
import { bearer, controlLimited, isId, json, keyMatches, parseControl } from '@/lib/server/devices';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isId(id)) return json({ error: 'unknown device or wrong key' }, 401);
  const s = store();
  const d = await s.getDevice(id).catch(() => null);
  if (!d || !keyMatches(d, bearer(req))) return json({ error: 'unknown device or wrong key' }, 401);
  if (controlLimited(d.id)) return json({ error: 'too many commands; at most 30 every 10 seconds' }, 429, { 'retry-after': '3' });
  const body = await req.json().catch(() => null);
  const c = parseControl(body);
  if (typeof c === 'string') return json({ error: c }, 400);
  const saved = await s.addControl(d.id, { ...c, at: Date.now() });
  await s.putDevice({ ...d, lastSeen: Date.now() });
  return json({ accepted: saved, storage: s.mode }, 202);
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isId(id)) return json({ error: 'unknown device' }, 404);
  const s = store();
  const d = await s.getDevice(id).catch(() => null);
  if (!d) return json({ error: 'unknown device' }, 404);
  const since = Number(new URL(req.url).searchParams.get('since') ?? 0) || 0;
  return json({ controls: await s.controls(id, since), storage: s.mode });
}
