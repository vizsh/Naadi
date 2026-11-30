// Where paired devices and their cards are kept on the server. Two modes, chosen by the
// environment and reported by /api/health and the UI:
// - memory: this server process's memory. Right for `npm run dev`, `next start` and a single
//   instance; cards are lost on restart and are not shared between serverless instances.
// - upstash: Upstash Redis over its REST API (UPSTASH_REDIS_REST_URL and _TOKEN), so every
//   instance sees the same devices and cards. No SDK: one fetch per command pipeline.

export interface Device { id: string; name: string; kind: 'phone' | 'device'; keyHash: string; createdAt: number; lastSeen: number | null; threshold: number | null }
export interface StoredCard { seq: number; at: number; holes: boolean[]; state: 'normal' | 'watch' | 'act'; d: number; features?: number[] }

/** Cards kept per device: about 17 minutes at a card every 2 s, or 125 days at a card every 6 h. */
export const KEEP = 500;
/** A device untouched for this long is forgotten (Upstash expiry; memory sweeps on write). */
const TTL_S = 7 * 24 * 3600;

export interface Store {
  mode: 'memory' | 'upstash';
  putDevice(d: Device): Promise<void>;
  getDevice(id: string): Promise<Device | null>;
  /** Appends in order and keeps the newest KEEP. Returns how many the device now holds. */
  addCards(id: string, cards: StoredCard[]): Promise<number>;
  /** Cards with seq greater than `since`, oldest first. */
  cards(id: string, since?: number): Promise<StoredCard[]>;
}

// ------------------------------------------------------------------ memory
type Mem = { devices: Map<string, Device>; cards: Map<string, StoredCard[]> };
const g = globalThis as unknown as { __naadiStore?: Mem };
const mem: Mem = (g.__naadiStore ??= { devices: new Map(), cards: new Map() });

const memory: Store = {
  mode: 'memory',
  async putDevice(d) {
    mem.devices.set(d.id, d);
    const cutoff = Date.now() - TTL_S * 1000;
    for (const [id, x] of mem.devices) if ((x.lastSeen ?? x.createdAt) < cutoff) { mem.devices.delete(id); mem.cards.delete(id); }
  },
  async getDevice(id) { return mem.devices.get(id) ?? null; },
  async addCards(id, cards) {
    const list = (mem.cards.get(id) ?? []).concat(cards).slice(-KEEP);
    mem.cards.set(id, list);
    return list.length;
  },
  async cards(id, since = 0) { return (mem.cards.get(id) ?? []).filter((c) => c.seq > since); },
};

// ------------------------------------------------------------------ upstash
function upstash(url: string, token: string): Store {
  const run = async (cmds: (string | number)[][]) => {
    const res = await fetch(`${url.replace(/\/$/, '')}/pipeline`, {
      method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(cmds), cache: 'no-store',
    });
    if (!res.ok) throw new Error(`upstash ${res.status}`);
    const out = (await res.json()) as { result?: unknown; error?: string }[];
    const bad = out.find((r) => r.error);
    if (bad) throw new Error(`upstash: ${bad.error}`);
    return out.map((r) => r.result);
  };
  return {
    mode: 'upstash',
    async putDevice(d) { await run([['SET', `naadi:dev:${d.id}`, JSON.stringify(d), 'EX', TTL_S]]); },
    async getDevice(id) {
      const [v] = await run([['GET', `naadi:dev:${id}`]]);
      return typeof v === 'string' ? (JSON.parse(v) as Device) : null;
    },
    async addCards(id, cards) {
      const key = `naadi:cards:${id}`;
      const res = await run([['RPUSH', key, ...cards.map((c) => JSON.stringify(c))], ['LTRIM', key, -KEEP, -1], ['EXPIRE', key, TTL_S], ['LLEN', key]]);
      return Number(res[3]) || 0;
    },
    async cards(id, since = 0) {
      const [v] = await run([['LRANGE', `naadi:cards:${id}`, 0, -1]]);
      return (Array.isArray(v) ? v : []).map((s) => JSON.parse(String(s)) as StoredCard).filter((c) => c.seq > since);
    },
  };
}

let chosen: Store | null = null;
export function store(): Store {
  if (chosen) return chosen;
  const url = process.env.UPSTASH_REDIS_REST_URL, token = process.env.UPSTASH_REDIS_REST_TOKEN;
  chosen = url && token ? upstash(url, token) : memory;
  return chosen;
}
