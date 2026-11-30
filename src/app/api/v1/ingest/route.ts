// POST /api/v1/ingest: a paired device sends its cards.
//   Authorization: Bearer <key>
//   { "device": "<id>", "threshold": 9.4, "cards": [{ "seq": 1, "at": 1764480000000,
//     "holes": [false, true, false, false, false, false, false, false], "state": "watch", "d": 11.2 }] }
// Up to 50 cards a post, 20 posts per 10 s per device. Cards already held (same or lower seq)
// are skipped, so a device can safely resend after a lost reply.
import { store } from '@/lib/server/store';
import { MAX_CARDS_PER_POST, bearer, isId, json, keyMatches, parseCard, rateLimited } from '@/lib/server/devices';

export async function POST(req: Request) {
  const len = Number(req.headers.get('content-length') ?? 0);
  if (len > 64_000) return json({ error: 'body too large (64 kB at most)' }, 413);
  const body = (await req.json().catch(() => null)) as { device?: unknown; cards?: unknown; threshold?: unknown } | null;
  if (!body || !isId(body.device)) return json({ error: 'expected { device, cards: [...] }' }, 400);
  const s = store();
  const d = await s.getDevice(body.device).catch(() => null);
  // the same answer for an unknown device and a wrong key: no probing for ids
  if (!d || !keyMatches(d, bearer(req))) return json({ error: 'unknown device or wrong key' }, 401);
  if (rateLimited(d.id)) return json({ error: 'too many posts; at most 20 every 10 seconds' }, 429, { 'retry-after': '5' });
  if (!Array.isArray(body.cards) || body.cards.length === 0 || body.cards.length > MAX_CARDS_PER_POST) return json({ error: `cards must hold 1 to ${MAX_CARDS_PER_POST} cards` }, 400);

  const now = Date.now();
  const parsed = [];
  for (let i = 0; i < body.cards.length; i++) {
    const c = parseCard(body.cards[i], now);
    if (typeof c === 'string') return json({ error: `card ${i}: ${c}` }, 400);
    parsed.push(c);
  }
  const held = await s.cards(d.id);
  const top = held.length ? held[held.length - 1].seq : 0;
  const fresh = parsed.sort((a, b) => a.seq - b.seq).filter((c) => c.seq > top);
  const total = fresh.length ? await s.addCards(d.id, fresh) : held.length;
  const threshold = typeof body.threshold === 'number' && Number.isFinite(body.threshold) && body.threshold >= 0 ? Math.round(body.threshold * 100) / 100 : d.threshold;
  await s.putDevice({ ...d, lastSeen: now, threshold });
  return json({ accepted: fresh.length, skipped: parsed.length - fresh.length, held: total, storage: s.mode });
}
