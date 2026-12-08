// Your own machine, on the server (docs/34). A machine is created with a key (only its SHA-256 is
// kept); every read and write needs it. Clips arrive as features, are validated to the last
// number, stored compactly, and the full NAADI pipeline (lib/analyse/pipeline.ts) runs here on
// every read, so a phone, a laptop and a second phone all see the same cards and forecast.
//
// What cannot go wrong, and why:
// - a retried upload is stored once (the phone's idem id, kept per machine);
// - the baseline (the first baselineN clips) is never trimmed: when a machine passes KEEP clips,
//   the oldest check goes;
// - silent, overloaded, too-short or malformed clips are refused with a reason, before storage;
// - a clip from a phone with a very different sample rate is refused (it would read as a fault);
// - seq numbers come from one counter (INCR on Upstash), so two uploads at once never collide;
// - memory mode is reported, and every machine can be exported and imported whole.
import { HOLE_NAMES } from '@/lib/analyse/dsp';
import { assess, type CardFeatures } from '@/lib/analyse/pipeline';
import { spectraOf } from '@/lib/analyse/spectra';
import { hashKey, newId, newKey } from './devices';
import { upstashRun, storageMode } from './kv';
import { LIMITS, MACHINE_KINDS, KIND_RPM, type ClipIn, type ClipMeta, type MachineExport, type MachineKind, type MachinePublic, type MachineReport, type MachineSettings } from '@/lib/byom/types';

export interface StoredMachine extends MachineSettings { id: string; keyHash: string; createdAt: number; updatedAt: number }
/** A clip as kept: spectra packed as base64 Int16 of dB×20 (0.05 dB steps), frames rounded. */
export interface StoredClip extends ClipMeta { idem: string; n: number; frames: number[][]; env: string; low: string }

const TTL_S = 180 * 24 * 3600;

// ------------------------------------------------------------------ validation
const num = (x: unknown, lo: number, hi: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
const str = (x: unknown, max: number) => typeof x === 'string' && x.trim().length > 0 && x.trim().length <= max;
const clean = (s: string) => s.replace(/[\u0000-\u001f\u007f<>]/g, '').trim();

export function parseSettings(x: unknown, partial: false): MachineSettings | string;
export function parseSettings(x: unknown, partial: true): Partial<MachineSettings> | string;
export function parseSettings(x: unknown, partial: boolean): Partial<MachineSettings> | string {
  if (!x || typeof x !== 'object') return 'expected a JSON object';
  const b = x as Record<string, unknown>, out: Partial<MachineSettings> = {};
  if (b.name !== undefined || !partial) {
    if (!str(b.name, LIMITS.nameMax)) return `name must be 1–${LIMITS.nameMax} characters`;
    out.name = clean(b.name as string);
    if (!out.name) return 'name must have letters in it';
  }
  if (b.kind !== undefined || !partial) {
    if (!MACHINE_KINDS.includes(b.kind as MachineKind)) return `kind must be one of ${MACHINE_KINDS.join(', ')}`;
    out.kind = b.kind as MachineKind;
  }
  if (b.rpm !== undefined) {
    if (!num(b.rpm, LIMITS.rpmMin, LIMITS.rpmMax)) return `rpm must be a number from ${LIMITS.rpmMin} to ${LIMITS.rpmMax}`;
    out.rpm = Math.round(b.rpm);
  } else if (!partial) out.rpm = KIND_RPM[out.kind!];
  if (b.baselineN !== undefined) {
    if (!num(b.baselineN, LIMITS.baselineMin, LIMITS.baselineMax) || !Number.isInteger(b.baselineN)) return `baselineN must be a whole number from ${LIMITS.baselineMin} to ${LIMITS.baselineMax}`;
    out.baselineN = b.baselineN;
  } else if (!partial) out.baselineN = LIMITS.baselineDefault;
  if (b.replaceAt !== undefined) {
    if (!num(b.replaceAt, LIMITS.replaceAtMin, LIMITS.replaceAtMax)) return `replaceAt must be a number from ${LIMITS.replaceAtMin} to ${LIMITS.replaceAtMax}`;
    out.replaceAt = b.replaceAt;
  } else if (!partial) out.replaceAt = LIMITS.replaceAtDefault;
  if (partial && !Object.keys(out).length) return 'nothing to change: send name, kind, rpm, baselineN or replaceAt';
  return out;
}

const isPow2 = (n: number) => Number.isInteger(n) && n > 0 && (n & (n - 1)) === 0;
export function parseClip(x: unknown): ClipIn | string {
  if (!x || typeof x !== 'object') return 'a clip must be a JSON object';
  const c = x as Record<string, unknown>;
  if (typeof c.idem !== 'string' || !/^[A-Za-z0-9_-]{8,64}$/.test(c.idem)) return 'idem must be 8–64 letters, digits, - or _';
  if (!num(c.sr, 8000, 192000)) return 'sr (sample rate) must be from 8000 to 192000';
  if (!num(c.seconds, LIMITS.secondsMin, LIMITS.secondsMax)) return `seconds must be from ${LIMITS.secondsMin} to ${LIMITS.secondsMax}: record a little longer`;
  if (!num(c.n, 256, 8192) || !isPow2(c.n)) return 'n (frame length) must be a power of two from 256 to 8192';
  if (!Array.isArray(c.frames) || c.frames.length < LIMITS.framesMin || c.frames.length > LIMITS.framesMax) return `frames must hold ${LIMITS.framesMin}–${LIMITS.framesMax} frames`;
  for (const f of c.frames) if (!Array.isArray(f) || f.length !== LIMITS.features || !f.every((v) => num(v, -1000, 1000))) return `every frame must be ${LIMITS.features} finite numbers`;
  for (const k of ['env', 'low'] as const) {
    const s = c[k];
    if (!Array.isArray(s) || s.length !== LIMITS.bins || !s.every((v) => num(v, -1500, 300))) return `${k} must be ${LIMITS.bins} finite numbers (dB)`;
  }
  const q = c.quality as Record<string, unknown> | undefined;
  if (!q || !num(q.rms, 0, 2) || !num(q.clipped, 0, 1)) return 'quality must be { rms, clipped }';
  if (q.rms < LIMITS.rmsMin) return 'the clip is almost silent: is the machine running, and the phone close to it?';
  if (q.clipped > LIMITS.clippedMax) return 'the microphone was overloaded: hold the phone a little further away';
  // a frame's level (feature 16, dB) that never moves is a dead or muted input
  const lv = (c.frames as number[][]).map((f) => f[16]);
  if (Math.max(...lv) - Math.min(...lv) < 1e-6 && (c.frames as number[][]).every((f) => f.every((v) => v === f[0]))) return 'the clip has no signal in it';
  let label: string | undefined;
  if (c.label !== undefined && c.label !== null && c.label !== '') {
    if (!str(c.label, LIMITS.labelMax)) return `label must be up to ${LIMITS.labelMax} characters`;
    label = clean(c.label as string) || undefined;
  }
  return {
    idem: c.idem, sr: Math.round(c.sr), seconds: Math.round(c.seconds * 100) / 100, n: c.n,
    frames: (c.frames as number[][]).map((f) => f.map((v) => Math.round(v * 1000) / 1000)),
    env: c.env as number[], low: c.low as number[],
    quality: { rms: Math.round(q.rms * 1e5) / 1e5, clipped: Math.round(q.clipped * 1e5) / 1e5 },
    ...(label ? { label } : {}),
  };
}

// ------------------------------------------------------------------ packing
const pack = (xs: number[]) => {
  const a = new Int16Array(xs.length);
  xs.forEach((v, i) => { a[i] = Math.max(-32768, Math.min(32767, Math.round(v * 20))); });
  return Buffer.from(a.buffer).toString('base64');
};
const unpack = (s: string) => {
  const b = Buffer.from(s, 'base64');
  const a = new Int16Array(b.buffer, b.byteOffset, b.length / 2);
  return Float32Array.from(a, (v) => v / 20);
};
export function toStored(c: ClipIn, seq: number, at: number): StoredClip {
  return { seq, at, idem: c.idem, sr: c.sr, seconds: c.seconds, n: c.n, frames: c.frames, env: pack(c.env), low: pack(c.low), quality: c.quality, ...(c.label ? { label: c.label } : {}) };
}
const meta = (c: StoredClip): ClipMeta => ({ seq: c.seq, at: c.at, sr: c.sr, seconds: c.seconds, quality: c.quality, ...(c.label ? { label: c.label } : {}) });
export const publicMachine = (m: StoredMachine, clips: number): MachinePublic => ({ id: m.id, name: m.name, kind: m.kind, rpm: m.rpm, baselineN: m.baselineN, replaceAt: m.replaceAt, createdAt: m.createdAt, updatedAt: m.updatedAt, clips });

// ------------------------------------------------------------------ the store
export interface MachineStore {
  mode: 'memory' | 'upstash';
  create(settings: MachineSettings, createdAt?: number): Promise<{ machine: StoredMachine; key: string }>;
  get(id: string): Promise<StoredMachine | null>;
  put(m: StoredMachine): Promise<void>;
  clips(id: string): Promise<StoredClip[]>;
  /** Stores a clip unless its idem was seen; returns it and whether it was new. */
  add(m: StoredMachine, c: ClipIn, at?: number): Promise<{ clip: StoredClip; fresh: boolean }>;
  remove(id: string, seq: number): Promise<boolean>;
  clear(id: string): Promise<void>;
  destroy(id: string): Promise<void>;
}

type Mem = { machines: Map<string, StoredMachine>; clips: Map<string, StoredClip[]>; seq: Map<string, number>; idem: Map<string, Map<string, number>> };
const g = globalThis as unknown as { __naadiMachines?: Mem };
const mem: Mem = (g.__naadiMachines ??= { machines: new Map(), clips: new Map(), seq: new Map(), idem: new Map() });

/** Index of the clip to drop when a machine is over KEEP: the oldest after the baseline. */
const dropIndex = (m: StoredMachine, len: number) => (len > LIMITS.keep ? Math.min(m.baselineN, len - 1) : -1);

function newMachine(s: MachineSettings, createdAt = Date.now()) {
  const id = newId(), key = newKey(), now = Date.now();
  return { machine: { ...s, id, keyHash: hashKey(key), createdAt, updatedAt: now } as StoredMachine, key };
}

const memory: MachineStore = {
  mode: 'memory',
  async create(s, createdAt) {
    const made = newMachine(s, createdAt);
    mem.machines.set(made.machine.id, made.machine);
    mem.clips.set(made.machine.id, []);
    return made;
  },
  async get(id) { return mem.machines.get(id) ?? null; },
  async put(m) { mem.machines.set(m.id, m); },
  async clips(id) { return mem.clips.get(id) ?? []; },
  async add(m, c, at = Date.now()) {
    // no await between the checks and the writes: one request at a time in this process
    const seen = mem.idem.get(m.id) ?? new Map<string, number>();
    mem.idem.set(m.id, seen);
    const list = mem.clips.get(m.id) ?? [];
    const prev = seen.get(c.idem);
    if (prev !== undefined) { const hit = list.find((x) => x.seq === prev); if (hit) return { clip: hit, fresh: false }; }
    const seq = (mem.seq.get(m.id) ?? 0) + 1;
    mem.seq.set(m.id, seq);
    const clip = toStored(c, seq, at);
    list.push(clip);
    for (let i = dropIndex(m, list.length); i >= 0; i = dropIndex(m, list.length)) list.splice(i, 1);
    mem.clips.set(m.id, list);
    seen.set(c.idem, seq);
    if (seen.size > 600) seen.delete(seen.keys().next().value!);
    mem.machines.set(m.id, { ...m, updatedAt: Date.now() });
    return { clip, fresh: true };
  },
  async remove(id, seq) {
    const list = mem.clips.get(id) ?? [];
    const i = list.findIndex((x) => x.seq === seq);
    if (i < 0) return false;
    list.splice(i, 1);
    const m = mem.machines.get(id);
    if (m) mem.machines.set(id, { ...m, updatedAt: Date.now() });
    return true;
  },
  async clear(id) {
    mem.clips.set(id, []);
    mem.idem.delete(id);
    const m = mem.machines.get(id);
    if (m) mem.machines.set(id, { ...m, updatedAt: Date.now() });
  },
  async destroy(id) { mem.machines.delete(id); mem.clips.delete(id); mem.seq.delete(id); mem.idem.delete(id); },
};

function upstash(run: NonNullable<ReturnType<typeof upstashRun>>): MachineStore {
  const K = (id: string) => ({ m: `naadi:m:${id}`, c: `naadi:mc:${id}`, s: `naadi:mseq:${id}`, i: `naadi:midem:${id}` });
  const touch = (id: string) => Object.values(K(id)).map((k) => ['EXPIRE', k, TTL_S]);
  return {
    mode: 'upstash',
    async create(s, createdAt) {
      const made = newMachine(s, createdAt);
      await run([['SET', K(made.machine.id).m, JSON.stringify(made.machine), 'EX', TTL_S]]);
      return made;
    },
    async get(id) {
      const [v] = await run([['GET', K(id).m]]);
      return typeof v === 'string' ? (JSON.parse(v) as StoredMachine) : null;
    },
    async put(m) { await run([['SET', K(m.id).m, JSON.stringify(m), 'EX', TTL_S], ...touch(m.id)]); },
    async clips(id) {
      const [v] = await run([['LRANGE', K(id).c, 0, -1]]);
      return (Array.isArray(v) ? v : []).map((s) => JSON.parse(String(s)) as StoredClip).sort((a, b) => a.seq - b.seq);
    },
    async add(m, c, at = Date.now()) {
      const k = K(m.id);
      const [prev] = await run([['HGET', k.i, c.idem]]);
      if (prev !== null && prev !== undefined) {
        const hit = (await this.clips(m.id)).find((x) => x.seq === Number(prev));
        if (hit) return { clip: hit, fresh: false };
      }
      const [seqRaw] = await run([['INCR', k.s]]);
      const seq = Number(seqRaw);
      // claim the idem first: if another upload of the same recording got there, return that one
      const [claimed] = await run([['HSETNX', k.i, c.idem, seq]]);
      if (Number(claimed) === 0) {
        const [other] = await run([['HGET', k.i, c.idem]]);
        const hit = (await this.clips(m.id)).find((x) => x.seq === Number(other));
        if (hit) return { clip: hit, fresh: false };
      }
      const clip = toStored(c, seq, at);
      const res = await run([['RPUSH', k.c, JSON.stringify(clip)], ['SET', k.m, JSON.stringify({ ...m, updatedAt: Date.now() }), 'EX', TTL_S], ...touch(m.id)]);
      let len = Number(res[0]);
      // over the cap: drop the oldest check, never a baseline clip
      while (dropIndex(m, len) >= 0) {
        const i = dropIndex(m, len);
        const [victim] = await run([['LINDEX', k.c, i]]);
        if (typeof victim !== 'string') break;
        const [n] = await run([['LREM', k.c, 1, victim]]);
        if (Number(n) === 0) break;
        len -= 1;
      }
      return { clip, fresh: true };
    },
    async remove(id, seq) {
      const k = K(id);
      const [v] = await run([['LRANGE', k.c, 0, -1]]);
      const hit = (Array.isArray(v) ? v : []).map(String).find((s) => (JSON.parse(s) as StoredClip).seq === seq);
      if (!hit) return false;
      await run([['LREM', k.c, 1, hit]]);
      const m = await this.get(id);
      if (m) await this.put({ ...m, updatedAt: Date.now() });
      return true;
    },
    async clear(id) {
      const k = K(id);
      await run([['DEL', k.c, k.i]]);
      const m = await this.get(id);
      if (m) await this.put({ ...m, updatedAt: Date.now() });
    },
    async destroy(id) { const k = K(id); await run([['DEL', k.m, k.c, k.s, k.i]]); },
  };
}

let chosen: MachineStore | null = null;
export function machines(): MachineStore {
  if (chosen) return chosen;
  const run = upstashRun();
  chosen = run ? upstash(run) : memory;
  return chosen;
}

// ------------------------------------------------------------------ the report
const cache = new Map<string, MachineReport>();
const HOLES = HOLE_NAMES.length;

/** The NAADI pipeline on this machine's clips: baseline first, every later clip a card. */
export function report(m: StoredMachine, clips: StoredClip[]): MachineReport {
  const key = `${m.id}:${m.updatedAt}:${m.rpm}:${m.baselineN}:${m.replaceAt}:${clips.length}:${clips[clips.length - 1]?.seq ?? 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const warnings: string[] = [];
  const need = Math.max(0, m.baselineN - clips.length);
  const baseSr = clips[0]?.sr;
  if (clips.some((c) => c.seconds < 5)) warnings.push('Some clips are shorter than 5 s; longer clips give steadier cards.');
  let out: MachineReport;
  if (clips.length <= m.baselineN) {
    out = {
      phase: 'learning', need,
      cards: clips.map((c) => ({ seq: c.seq, at: c.at, ...(c.label ? { label: c.label } : {}), baseline: true, holes: Array(HOLES).fill(false), state: 'normal', idx: 0, frac: 0 })),
      change: null, rul: null, diagnosing: false, ranked: [], evidence: [], changed: [],
      spectra: spectraOf(clips.map((c) => ({ low: unpack(c.low), env: unpack(c.env) })), null, m.rpm), warnings,
    };
  } else {
    const t0 = clips[0].at;
    const feats: CardFeatures[] = clips.map((c) => ({ name: String(c.seq), t: (c.at - t0) / 1000, sr: c.sr, seconds: c.seconds, n: c.n, frames: c.frames, env: unpack(c.env), low: unpack(c.low) }));
    const a = assess(feats, { healthy: m.baselineN, rpm: m.rpm, bearing: { n: 9, d: 7.94, D: 39.04, phi: 0 }, replaceAt: m.replaceAt });
    const seqAt = (k: number) => clips[Math.max(0, Math.min(clips.length - 1, k))].seq;
    out = {
      phase: 'watching', need: 0,
      cards: a.cards.map((c, k) => ({ seq: clips[k].seq, at: clips[k].at, ...(clips[k].label ? { label: clips[k].label } : {}), baseline: k < m.baselineN, holes: c.holes, state: c.state, idx: Math.round(c.idx * 1000) / 1000, frac: Math.round(c.frac * 1000) / 1000 })),
      change: a.ph ? { seq: seqAt(a.ph.alarm), onsetSeq: seqAt(a.ph.onset) } : null,
      // the pipeline's forecast is in days of the clips' own clock; the API speaks seconds
      rul: a.rul ? { p10: a.rul.p10 * 86400, p50: a.rul.p50 * 86400, p90: a.rul.p90 * 86400 } : null,
      diagnosing: a.diagnosing,
      ranked: a.diagnosing ? a.ranked.slice(0, 3).map((r) => ({ id: r.id, name: r.name, p: Math.round(r.p * 1000) / 1000 })) : [],
      evidence: a.evidence.map((e) => ({ rule: e.rule, text: e.text })),
      changed: a.changed.map((c) => ({ lo: Math.round(c.lo), hi: Math.round(c.hi), db: Math.round(c.db * 10) / 10 })),
      spectra: spectraOf(feats.slice(0, m.baselineN), feats.slice(-1), m.rpm),
      warnings,
    };
  }
  if (baseSr && clips.some((c) => Math.abs(c.sr - baseSr) / baseSr > 0.01)) warnings.push('Clips come from more than one sample rate; cards compare best from one phone.');
  cache.set(key, out);
  if (cache.size > 200) cache.delete(cache.keys().next().value!);
  return out;
}

/** A clip's sample rate against the baseline's: null when fine, else why it is refused. */
export function srProblem(clips: StoredClip[], sr: number) {
  const base = clips[0]?.sr;
  if (!base) return null;
  return Math.abs(sr - base) / base > LIMITS.srTolerance
    ? `this phone records at ${sr} Hz and the baseline was ${base} Hz: record with the same phone, or start the baseline again`
    : null;
}

export function exportMachine(m: StoredMachine, clips: StoredClip[]): MachineExport {
  const arr = (s: string) => Array.from(unpack(s), (v) => Math.round(v * 100) / 100);
  return {
    format: 'naadi-machine/1', exportedAt: Date.now(),
    machine: { name: m.name, kind: m.kind, rpm: m.rpm, baselineN: m.baselineN, replaceAt: m.replaceAt, createdAt: m.createdAt },
    clips: clips.map((c) => ({ idem: c.idem, at: c.at, sr: c.sr, seconds: c.seconds, n: c.n, frames: c.frames, env: arr(c.env), low: arr(c.low), quality: c.quality, ...(c.label ? { label: c.label } : {}) })),
  };
}

export const viewOf = (m: StoredMachine, clips: StoredClip[]) => ({ machine: publicMachine(m, clips.length), report: report(m, clips), clips: clips.map(meta), storage: storageMode() });
