'use client';
// Pairing a phone with a shed screen, both ends.
// - The screen (`follower`) asks the server for a device, shows its QR code and follows the
//   device's cards over Server-Sent Events, falling back to polling if the stream fails.
// - The phone (`sender`) opens the Live Lab with the pairing in the address, learns its machine's
//   normal on the device as usual, and posts every card it punches. Audio never leaves the phone:
//   only the eight holes, the distance and the state of each card.
import { getLabEngine, type LabCard } from '@/lib/lab/engine';

export interface RemoteCard { seq: number; at: number; holes: boolean[]; state: 'normal' | 'watch' | 'act'; d: number }
export interface PairedDevice { id: string; name: string; kind: string; createdAt: number; lastSeen: number | null; threshold: number | null }

// ------------------------------------------------------------------ the screen
export interface FollowSnap {
  status: 'idle' | 'pairing' | 'waiting' | 'live' | 'error';
  device: PairedDevice | null;
  key: string | null;
  cards: LabCard[];
  storage: string | null;
  link: 'stream' | 'polling' | null;
  error: string | null;
}
const IDLE: FollowSnap = { status: 'idle', device: null, key: null, cards: [], storage: null, link: null, error: null };
const SAVED = 'naadi-paired';

class Follower {
  snap: FollowSnap = IDLE;
  private listeners = new Set<() => void>();
  private es: EventSource | null = null;
  private poll = 0;
  private since = 0;
  private fails = 0;

  subscribe(fn: () => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  private set(p: Partial<FollowSnap>) { this.snap = { ...this.snap, ...p }; this.listeners.forEach((f) => f()); }

  /** Pick up a pairing made earlier on this screen (kept for the browser session). */
  resume() {
    if (this.snap.status !== 'idle') return;
    try {
      const s = JSON.parse(sessionStorage.getItem(SAVED) ?? 'null') as { device: PairedDevice; key: string; storage: string } | null;
      if (s?.device?.id) { this.set({ status: 'waiting', device: s.device, key: s.key, storage: s.storage }); this.follow(); }
    } catch { /* nothing saved */ }
  }

  async pair() {
    this.stop(false);
    this.set({ ...IDLE, status: 'pairing' });
    try {
      const res = await fetch('/api/v1/devices', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Paired phone', kind: 'phone' }) });
      if (!res.ok) throw new Error(`the server answered ${res.status}`);
      const { device, key, storage } = (await res.json()) as { device: PairedDevice; key: string; storage: string };
      sessionStorage.setItem(SAVED, JSON.stringify({ device, key, storage }));
      this.set({ status: 'waiting', device, key, storage });
      this.follow();
    } catch (err) {
      this.set({ status: 'error', error: `Could not pair: ${(err as Error).message}. The rest of NAADI works without it.` });
    }
  }

  private take(cards: RemoteCard[]) {
    if (!cards.length) return;
    const fresh = cards.filter((c) => c.seq > this.since);
    if (!fresh.length) return;
    this.since = fresh[fresh.length - 1].seq;
    const add: LabCard[] = fresh.map((c) => ({ id: c.seq, holes: c.holes, state: c.state, dMean: c.d, at: c.at }));
    this.set({ status: 'live', cards: [...this.snap.cards, ...add].slice(-96) });
  }

  private follow() {
    const id = this.snap.device?.id;
    if (!id) return;
    this.closeLinks();
    if (typeof EventSource !== 'undefined' && this.fails < 3) {
      const es = new EventSource(`/api/v1/stream?device=${id}&since=${this.since}`);
      this.es = es;
      this.set({ link: 'stream' });
      es.addEventListener('cards', (e) => { this.fails = 0; this.take(JSON.parse((e as MessageEvent).data)); });
      es.addEventListener('device', (e) => this.set({ device: JSON.parse((e as MessageEvent).data) }));
      es.onerror = () => {
        // EventSource retries by itself; after repeated failures, poll instead
        if (es.readyState === EventSource.CLOSED || ++this.fails >= 3) { es.close(); this.es = null; this.startPolling(); }
      };
      return;
    }
    this.startPolling();
  }

  private startPolling() {
    const id = this.snap.device?.id;
    if (!id || this.poll) return;
    this.set({ link: 'polling' });
    const run = async () => {
      try {
        const res = await fetch(`/api/v1/devices/${id}/cards?since=${this.since}`, { cache: 'no-store' });
        if (res.status === 404) { this.set({ status: 'error', error: 'The server no longer knows this pairing (it may have restarted). Pair again.' }); this.closeLinks(); return; }
        const body = (await res.json()) as { device: PairedDevice; cards: RemoteCard[] };
        this.set({ device: body.device });
        this.take(body.cards);
      } catch { /* offline for a moment: try again on the next tick */ }
    };
    void run();
    this.poll = window.setInterval(run, 2000);
  }

  private closeLinks() {
    this.es?.close();
    this.es = null;
    if (this.poll) { window.clearInterval(this.poll); this.poll = 0; }
  }

  stop(clear = true) {
    this.closeLinks();
    this.since = 0;
    this.fails = 0;
    if (clear) { sessionStorage.removeItem(SAVED); this.set(IDLE); }
  }
}

let follower: Follower | null = null;
export const getFollower = () => (follower ??= new Follower());

/** The address a phone opens to become this screen's sensor. */
export const pairLink = (origin: string, id: string, key: string) => `${origin}/lab?pair=${id}.${key}`;

// ------------------------------------------------------------------ the phone
export interface SendSnap { on: boolean; id: string | null; sent: number; pending: number; error: string | null; lastAt: number | null }

class Sender {
  snap: SendSnap = { on: false, id: null, sent: 0, pending: 0, error: null, lastAt: null };
  private listeners = new Set<() => void>();
  private key = '';
  private queue: RemoteCard[] = [];
  private lastId = 0;
  private busy = false;
  private unsub: (() => void) | null = null;

  subscribe(fn: () => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  private set(p: Partial<SendSnap>) { this.snap = { ...this.snap, ...p }; this.listeners.forEach((f) => f()); }

  /** `code` is `<id>.<key>` from the QR code. */
  start(code: string) {
    const [id, key] = code.split('.');
    if (!/^[a-z2-9]{8}$/.test(id ?? '') || !key) { this.set({ error: 'This pairing link is incomplete. Scan the code on the shed screen again.' }); return; }
    if (this.snap.on && this.snap.id === id) return;
    this.stop();
    this.key = key;
    this.seq = 0;
    this.set({ on: true, id, sent: 0, pending: 0, error: null, lastAt: null });
    const lab = getLabEngine();
    // only cards punched from now on: the screen follows this session, not an older one
    this.lastId = lab.snap.cards.length ? lab.snap.cards[lab.snap.cards.length - 1].id : 0;
    const take = () => {
      const fresh = lab.snap.cards.filter((c) => c.id > this.lastId);
      if (!fresh.length) return;
      this.lastId = fresh[fresh.length - 1].id;
      // seq is this pairing's own count: it keeps rising when the Lab learns a new normal
      this.queue.push(...fresh.map((c) => ({ seq: ++this.seq, at: c.at ?? Date.now(), holes: c.holes, state: c.state, d: Math.round(c.dMean * 100) / 100 })));
      this.set({ pending: this.queue.length });
      void this.flush();
    };
    this.unsub = lab.subscribe(take);
  }

  private seq = 0;

  private async flush() {
    if (this.busy || !this.queue.length || !this.snap.id) return;
    this.busy = true;
    const batch = this.queue.slice(0, 50);
    try {
      const res = await fetch('/api/v1/ingest', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${this.key}` },
        body: JSON.stringify({ device: this.snap.id, threshold: getLabEngine().snap.threshold, cards: batch }),
      });
      if (res.status === 401) { this.set({ error: 'The shed screen’s pairing has ended (or the server restarted). Scan its code again.', on: false }); this.queue = []; this.unsub?.(); return; }
      if (!res.ok) throw new Error(String(res.status));
      this.queue.splice(0, batch.length);
      this.set({ sent: this.snap.sent + batch.length, pending: this.queue.length, error: null, lastAt: Date.now() });
    } catch {
      this.set({ error: 'No connection to the server; cards are held on the phone and sent when it returns.' });
    } finally {
      this.busy = false;
      if (this.queue.length && this.snap.on) window.setTimeout(() => void this.flush(), this.snap.error ? 3000 : 0);
    }
  }

  stop() {
    this.unsub?.();
    this.unsub = null;
    this.queue = [];
    this.set({ on: false, id: null, sent: 0, pending: 0, error: null, lastAt: null });
  }
}

let sender: Sender | null = null;
export const getSender = () => (sender ??= new Sender());
