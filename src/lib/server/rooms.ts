// Audience mode (docs/34): a room the big screen opens, phones vote in, and the host closes. One
// vote per phone (a random voter id it keeps), changeable until the vote closes. The host's key is
// kept as its SHA-256, like a device's. Rooms are forgotten a day after they were last touched.
import { randomBytes } from 'node:crypto';
import { hashKey, newKey } from './devices';
import { upstashRun, storageMode } from './kv';

export type Choice = 'approve' | 'ignore';
export type Result = Choice | 'tie' | 'none';
export interface Room { id: string; hostHash: string; createdAt: number; open: boolean; round: number; closedAt: number | null; result: Result | null }
export interface Tally { approve: number; ignore: number; total: number }
export const publicRoom = (r: Room) => ({ id: r.id, createdAt: r.createdAt, open: r.open, round: r.round, closedAt: r.closedAt, result: r.result });

const TTL_S = 24 * 3600;
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
export const isRoomId = (s: unknown): s is string => typeof s === 'string' && /^[a-z2-9]{6}$/.test(s);
export const isVoter = (s: unknown): s is string => typeof s === 'string' && /^[a-f0-9]{16,40}$/.test(s);
export const isChoice = (s: unknown): s is Choice => s === 'approve' || s === 'ignore';
const newRoomId = () => Array.from(randomBytes(6), (x) => ALPHABET[x % ALPHABET.length]).join('');

export function resultOf(t: Tally): Result {
  if (!t.total) return 'none';
  return t.approve > t.ignore ? 'approve' : t.ignore > t.approve ? 'ignore' : 'tie';
}

export interface RoomStore {
  mode: 'memory' | 'upstash';
  create(): Promise<{ room: Room; key: string }>;
  get(id: string): Promise<Room | null>;
  put(r: Room): Promise<void>;
  vote(id: string, voter: string, c: Choice): Promise<void>;
  votes(id: string): Promise<Map<string, Choice>>;
  clearVotes(id: string): Promise<void>;
}

type Mem = { rooms: Map<string, Room>; votes: Map<string, Map<string, Choice>> };
const g = globalThis as unknown as { __naadiRooms?: Mem };
const mem: Mem = (g.__naadiRooms ??= { rooms: new Map(), votes: new Map() });
const fresh = (): { room: Room; key: string } => {
  const key = newKey();
  return { room: { id: newRoomId(), hostHash: hashKey(key), createdAt: Date.now(), open: true, round: 1, closedAt: null, result: null }, key };
};

const memory: RoomStore = {
  mode: 'memory',
  async create() {
    const cutoff = Date.now() - TTL_S * 1000;
    for (const [id, r] of mem.rooms) if ((r.closedAt ?? r.createdAt) < cutoff) { mem.rooms.delete(id); mem.votes.delete(id); }
    let made = fresh();
    while (mem.rooms.has(made.room.id)) made = fresh();
    mem.rooms.set(made.room.id, made.room);
    return made;
  },
  async get(id) { return mem.rooms.get(id) ?? null; },
  async put(r) { mem.rooms.set(r.id, r); },
  async vote(id, voter, c) {
    const v = mem.votes.get(id) ?? new Map<string, Choice>();
    if (v.size >= 5000 && !v.has(voter)) return;
    v.set(voter, c); mem.votes.set(id, v);
  },
  async votes(id) { return new Map(mem.votes.get(id) ?? []); },
  async clearVotes(id) { mem.votes.delete(id); },
};

function upstash(run: NonNullable<ReturnType<typeof upstashRun>>): RoomStore {
  const K = (id: string) => ({ r: `naadi:room:${id}`, v: `naadi:rv:${id}` });
  return {
    mode: 'upstash',
    async create() {
      for (let i = 0; i < 5; i++) {
        const made = fresh();
        const [ok] = await run([['SET', K(made.room.id).r, JSON.stringify(made.room), 'NX', 'EX', TTL_S]]);
        if (ok === 'OK') return made;
      }
      throw new Error('could not find a free room code');
    },
    async get(id) { const [v] = await run([['GET', K(id).r]]); return typeof v === 'string' ? (JSON.parse(v) as Room) : null; },
    async put(r) { await run([['SET', K(r.id).r, JSON.stringify(r), 'EX', TTL_S], ['EXPIRE', K(r.id).v, TTL_S]]); },
    async vote(id, voter, c) { await run([['HSET', K(id).v, voter, c], ['EXPIRE', K(id).v, TTL_S]]); },
    async votes(id) {
      const [v] = await run([['HGETALL', K(id).v]]);
      const out = new Map<string, Choice>();
      const a = Array.isArray(v) ? v.map(String) : [];
      for (let i = 0; i + 1 < a.length; i += 2) if (isChoice(a[i + 1])) out.set(a[i], a[i + 1] as Choice);
      return out;
    },
    async clearVotes(id) { await run([['DEL', K(id).v]]); },
  };
}

let chosen: RoomStore | null = null;
export function rooms(): RoomStore {
  if (chosen) return chosen;
  const run = upstashRun();
  chosen = run ? upstash(run) : memory;
  return chosen;
}
export const tallyOf = (v: Map<string, Choice>): Tally => {
  let approve = 0, ignore = 0;
  for (const c of v.values()) { if (c === 'approve') approve++; else ignore++; }
  return { approve, ignore, total: approve + ignore };
};
export { storageMode };
