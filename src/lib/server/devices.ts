// The device protocol: pairing, keys, card validation and a small rate limit. A device is a
// phone running the Live Lab or anything that computes NAADI's eight channel features on the
// edge (an ESP32, a logger, scripts/device-sim.mjs). Raw audio and vibration never travel: a
// device sends cards (eight holes, a distance, a state, a time), about 60 bytes each.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Device, StoredCard } from './store';

export const CHANNELS = 8;
export const MAX_CARDS_PER_POST = 50;

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
/** A pairing code: 8 characters (about 39 bits), easy to read aloud, no 0/o or 1/l. */
export function newId() {
  const b = randomBytes(8);
  return Array.from(b, (x) => ALPHABET[x % ALPHABET.length]).join('');
}
export const newKey = () => randomBytes(24).toString('base64url');
export const hashKey = (key: string) => createHash('sha256').update(key).digest('hex');
export const isId = (s: unknown): s is string => typeof s === 'string' && /^[a-z2-9]{8}$/.test(s);

/** Constant-time check of a presented key against the stored hash. */
export function keyMatches(d: Device, key: string | null) {
  if (!key) return false;
  const a = Buffer.from(hashKey(key), 'hex'), b = Buffer.from(d.keyHash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

export function bearer(req: Request) {
  const h = req.headers.get('authorization') ?? '';
  const m = /^Bearer\s+(\S+)$/i.exec(h);
  return m ? m[1] : null;
}

/** The public view of a device: never the key or its hash. */
export const publicDevice = (d: Device) => ({ id: d.id, name: d.name, kind: d.kind, createdAt: d.createdAt, lastSeen: d.lastSeen, threshold: d.threshold });

const STATES = new Set(['normal', 'watch', 'act']);
const num = (x: unknown, lo: number, hi: number) => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;

/** Validates one posted card; returns an error string or the card. */
export function parseCard(x: unknown, now: number): StoredCard | string {
  if (!x || typeof x !== 'object') return 'a card must be an object';
  const c = x as Record<string, unknown>;
  if (!num(c.seq, 1, 1e12) || !Number.isInteger(c.seq)) return 'seq must be a positive integer';
  if (!num(c.at, now - 365 * 864e5, now + 5 * 60e3)) return 'at must be a time in ms since epoch, not in the future';
  if (!Array.isArray(c.holes) || c.holes.length !== CHANNELS || !c.holes.every((h) => typeof h === 'boolean')) return `holes must be ${CHANNELS} booleans`;
  if (typeof c.state !== 'string' || !STATES.has(c.state)) return 'state must be normal, watch or act';
  if (!num(c.d, 0, 1e6)) return 'd (the card’s mean distance) must be a number from 0';
  const out: StoredCard = { seq: c.seq as number, at: c.at as number, holes: c.holes as boolean[], state: c.state as StoredCard['state'], d: Math.round((c.d as number) * 100) / 100 };
  if (c.features !== undefined) {
    if (!Array.isArray(c.features) || c.features.length !== CHANNELS || !c.features.every((f) => num(f, -1e6, 1e6))) return `features, when sent, must be ${CHANNELS} numbers`;
    out.features = (c.features as number[]).map((f) => Math.round(f * 1000) / 1000);
  }
  return out;
}

// a sliding window per device: enough for a card every 2 s with retries, not for a flood
const WINDOW_MS = 10_000, MAX_IN_WINDOW = 20;
const hits = new Map<string, number[]>();
export function rateLimited(id: string, now = Date.now()) {
  const list = (hits.get(id) ?? []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  hits.set(id, list);
  return list.length > MAX_IN_WINDOW;
}

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } });
