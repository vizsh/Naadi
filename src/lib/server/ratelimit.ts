// A small per-visitor rate limit for the routes that can spend model credits. Visitors are told
// apart by their forwarded address (the first hop), so one person cannot drain the day's cap.
// Kept in this process's memory: right for one server; the daily cap still bounds the total.
const g = globalThis as unknown as { __naadiRate?: Map<string, number[]> };
const hits: Map<string, number[]> = (g.__naadiRate ??= new Map());

export function visitorOf(req: Request) {
  const fwd = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return fwd || req.headers.get('x-real-ip') || 'local';
}

/** True when this visitor has used more than `max` calls to `bucket` in the last `windowMs`. */
export function limited(req: Request, bucket: string, max = 12, windowMs = 60_000) {
  const k = `${bucket}:${visitorOf(req)}`, now = Date.now();
  const list = (hits.get(k) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(k, list);
  if (hits.size > 5000) for (const [key, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(key);
  return list.length > max;
}
