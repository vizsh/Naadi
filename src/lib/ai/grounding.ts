// Shared by every AI feature: what the model may say is bounded by what it was given. The number
// check refuses any text carrying a number that is not in its source, and a small cache keyed by
// the exact input means a repeat never spends a second call.
import { createHash } from 'node:crypto';
import { numbersIn } from '@/lib/agents/facts';

/** Every number in `text` must also appear in `source`. */
export function checkAgainst(text: string, source: string) {
  const allowed = new Set(numbersIn(source));
  const found = numbersIn(text);
  const unknown = found.filter((n) => !allowed.has(n));
  return { ok: unknown.length === 0, count: found.length, unknown };
}

const MAX = 500;
const g = globalThis as unknown as { __naadiAiCache?: Map<string, unknown> };
const cache: Map<string, unknown> = (g.__naadiAiCache ??= new Map());
export const cacheKey = (...parts: unknown[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 32);
export function cached<T>(key: string): T | undefined { return cache.get(key) as T | undefined; }
export function remember<T>(key: string, v: T) {
  if (cache.size >= MAX) cache.delete(cache.keys().next().value as string);
  cache.set(key, v);
  return v;
}
