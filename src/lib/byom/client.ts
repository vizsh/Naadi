'use client';
// Your machine, in the browser (docs/34). Three things keep a recording from ever being lost:
// 1. every upload carries its recording's idem id and is retried (network errors, 5xx, 429) with
//    backoff: the server stores it once however many times it arrives;
// 2. a recording that still cannot be sent waits in this browser's IndexedDB (the outbox) and is
//    sent when the page is next open and online;
// 3. every stored clip is mirrored here with the machine's settings, so a machine the server has
//    lost (memory mode restarted, the 180-day expiry) is restored whole with one tap.
import type { ClipIn, MachineExport, MachineSettings, MachineView } from './types';

// ---------------------------------------------------------------- machines this browser holds
export interface Held {
  id: string; key: string; name: string; settings?: MachineSettings; createdAt?: number;
  /** the latest report in brief, for the row of machines without a request per machine */
  last?: { phase: 'learning' | 'watching'; need: number; state: 'normal' | 'watch' | 'act'; idx: number; at: number | null };
}
const LS = 'naadi-machines-v1';
export function held(): Held[] {
  try { const v = JSON.parse(localStorage.getItem(LS) ?? '[]'); return Array.isArray(v) ? v.filter((x) => x && typeof x.id === 'string' && typeof x.key === 'string') : []; } catch { return []; }
}
/** Adds a machine first in the list, or updates it where it already stands. */
export function hold(h: Held) {
  const list = held();
  const i = list.findIndex((x) => x.id === h.id);
  if (i >= 0) list[i] = h; else list.unshift(h);
  localStorage.setItem(LS, JSON.stringify(list));
  window.dispatchEvent(new Event('naadi-machines'));
}
export function forget(id: string) {
  localStorage.setItem(LS, JSON.stringify(held().filter((x) => x.id !== id)));
  window.dispatchEvent(new Event('naadi-machines'));
}
/** Puts `next` where `oldId` was, in one write, so a listener never sees an empty list. */
function swap(oldId: string, next: Held) {
  const list = held().filter((x) => x.id !== next.id);
  const i = list.findIndex((x) => x.id === oldId);
  if (i >= 0) list[i] = next; else list.unshift(next);
  localStorage.setItem(LS, JSON.stringify(list));
  window.dispatchEvent(new Event('naadi-machines'));
}
/** A link that opens this machine on another device. The key rides in the fragment, which a
 *  browser never sends to a server. */
export const shareLink = (h: Held) => `${location.origin}/mine#m=${h.id}.${h.key}`;
export function takeShared(): Held | null {
  const m = /[#&]m=([a-z2-9]{8})\.([A-Za-z0-9_-]{20,64})/.exec(location.hash);
  if (!m) return null;
  history.replaceState(null, '', location.pathname + location.search);
  return { id: m[1], key: m[2], name: 'Shared machine' };
}

// ---------------------------------------------------------------- IndexedDB: mirror and outbox
type Mirror = { k: string; id: string; seq: number; clip: ClipIn & { at: number } };
type Out = { idem: string; id: string; clip: ClipIn; queued: number };
let dbp: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  dbp ??= new Promise((ok, no) => {
    const r = indexedDB.open('naadi-mine', 1);
    r.onupgradeneeded = () => {
      const m = r.result.createObjectStore('mirror', { keyPath: 'k' });
      m.createIndex('id', 'id');
      const o = r.result.createObjectStore('outbox', { keyPath: 'idem' });
      o.createIndex('id', 'id');
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  return dbp;
}
async function req<T>(store: 'mirror' | 'outbox', mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((ok, no) => {
    const r = fn(d.transaction(store, mode).objectStore(store));
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
const byId = <T>(store: 'mirror' | 'outbox', id: string) => req<T[]>(store, 'readonly', (s) => s.index('id').getAll(id) as IDBRequest<T[]>);
export const mirrored = async (id: string) => (await byId<Mirror>('mirror', id)).sort((a, b) => a.seq - b.seq);
export const outbox = (id: string) => byId<Out>('outbox', id);
async function dropAll(store: 'mirror' | 'outbox', id: string) {
  const d = await db();
  await new Promise<void>((ok, no) => {
    const t = d.transaction(store, 'readwrite');
    const c = t.objectStore(store).index('id').openCursor(IDBKeyRange.only(id));
    c.onsuccess = () => { const cur = c.result; if (cur) { cur.delete(); cur.continue(); } };
    t.oncomplete = () => ok();
    t.onerror = () => no(t.error);
  });
}
export const dropMirror = (id: string) => dropAll('mirror', id);
export const dropOutbox = (id: string) => dropAll('outbox', id);

// ---------------------------------------------------------------- the API, with retries
export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }
const transient = (s: number) => s === 0 || s === 429 || s >= 500;
async function call<T>(method: string, path: string, key?: string, body?: unknown, tries = 4): Promise<T> {
  let last: ApiError = new ApiError(0, 'network');
  for (let i = 0; i < tries; i++) {
    if (i) await new Promise((r) => setTimeout(r, 600 * 2 ** (i - 1) + Math.random() * 300));
    let res: Response;
    try {
      res = await fetch(path, { method, headers: { ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...(key ? { authorization: `Bearer ${key}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' });
    } catch { last = new ApiError(0, 'no connection to the server'); continue; }
    const data = await res.json().catch(() => ({}));
    if (res.ok) return data as T;
    last = new ApiError(res.status, (data as { error?: string }).error ?? `HTTP ${res.status}`);
    if (!transient(res.status)) throw last;
  }
  throw last;
}

export const api = {
  create: (s: Partial<MachineSettings> & { name: string; kind: string }) => call<MachineView & { key: string }>('POST', '/api/v1/machines', undefined, s, 2),
  get: (h: Held) => call<MachineView>('GET', `/api/v1/machines/${h.id}`, h.key),
  patch: (h: Held, s: Partial<MachineSettings>) => call<MachineView>('PATCH', `/api/v1/machines/${h.id}`, h.key, s),
  remove: (h: Held, seq: number) => call<MachineView>('DELETE', `/api/v1/machines/${h.id}/clips/${seq}`, h.key),
  reset: (h: Held) => call<MachineView>('POST', `/api/v1/machines/${h.id}/reset`, h.key),
  destroy: (h: Held) => call<{ deleted: string }>('DELETE', `/api/v1/machines/${h.id}`, h.key),
  exportFile: (h: Held) => call<MachineExport>('GET', `/api/v1/machines/${h.id}/export`, h.key),
  importFile: (f: MachineExport) => call<MachineView & { key: string }>('POST', '/api/v1/machines/import', undefined, f, 2),
};

/** Keeps this browser's copy of the machine's settings current, for a restore. */
export function remember(h: Held, v: MachineView) {
  const { name, kind, rpm, baselineN, replaceAt, createdAt } = v.machine;
  const r = v.report, c = r.cards[r.cards.length - 1];
  const last: Held['last'] = { phase: r.phase, need: r.need, state: r.phase === 'watching' && c ? c.state : 'normal', idx: r.phase === 'watching' && c ? c.idx : 0, at: c?.at ?? null };
  hold({ ...h, name, settings: { name, kind, rpm, baselineN, replaceAt }, createdAt, last });
}

/** Sends one recording: queued first, so it survives a closed tab; mirrored once stored. */
export async function upload(h: Held, clip: ClipIn): Promise<MachineView & { duplicate: boolean; clip: { seq: number; at: number } }> {
  await req('outbox', 'readwrite', (s) => s.put({ idem: clip.idem, id: h.id, clip, queued: Date.now() } satisfies Out));
  const v = await call<MachineView & { duplicate: boolean; clip: { seq: number; at: number } }>('POST', `/api/v1/machines/${h.id}/clips`, h.key, clip, 5);
  await req('mirror', 'readwrite', (s) => s.put({ k: `${h.id}:${v.clip.seq}`, id: h.id, seq: v.clip.seq, clip: { ...clip, at: v.clip.at } } satisfies Mirror));
  await req('outbox', 'readwrite', (s) => s.delete(clip.idem));
  return v;
}

/** Sends whatever is waiting. A clip the server refuses for good (4xx) is dropped from the outbox
 *  and reported; one that still cannot reach it stays. */
export async function flush(h: Held): Promise<{ sent: number; refused: string[]; waiting: number; view: MachineView | null }> {
  let sent = 0, view: MachineView | null = null;
  const refused: string[] = [];
  for (const o of (await outbox(h.id)).sort((a, b) => a.queued - b.queued)) {
    try { view = await upload(h, o.clip); sent++; }
    catch (e) {
      if (e instanceof ApiError && !transient(e.status) && e.status !== 404) { refused.push(e.message); await req('outbox', 'readwrite', (s) => s.delete(o.idem)); }
      else break;
    }
  }
  return { sent, refused, waiting: (await outbox(h.id)).length, view };
}

/** The server no longer knows the machine: rebuild it from this browser's mirror. */
export async function restore(h: Held): Promise<Held & { view: MachineView }> {
  const clips = (await mirrored(h.id)).map((m) => m.clip);
  if (!h.settings) throw new ApiError(0, 'this browser has no copy of the machine’s settings');
  const file: MachineExport = { format: 'naadi-machine/1', exportedAt: Date.now(), machine: { ...h.settings, createdAt: h.createdAt ?? Date.now() }, clips };
  const v = await api.importFile(file);
  const next: Held = { id: v.machine.id, key: v.key, name: v.machine.name, settings: h.settings, createdAt: v.machine.createdAt };
  // move the mirror and anything waiting to the new id, then let go of the old one
  for (const [i, c] of v.clips.entries()) {
    const src = clips[i];
    if (src) await req('mirror', 'readwrite', (s) => s.put({ k: `${next.id}:${c.seq}`, id: next.id, seq: c.seq, clip: { ...src, at: c.at } } satisfies Mirror));
  }
  for (const o of await outbox(h.id)) await req('outbox', 'readwrite', (s) => s.put({ ...o, id: next.id }));
  await dropMirror(h.id); await dropOutbox(h.id);
  swap(h.id, next);
  return { ...next, view: v };
}
export const dropMirrored = (id: string, seq: number) => req('mirror', 'readwrite', (s) => s.delete(`${id}:${seq}`));
/** Drops a waiting recording the server refused for good, so it is not sent again. */
export const discard = (idem: string) => req('outbox', 'readwrite', (s) => s.delete(idem));
