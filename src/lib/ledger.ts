// The owner's decision log as a hash chain. Each entry is sealed with SHA-256 over its own
// fields and the previous entry's seal, so changing, removing or reordering any kept entry breaks
// every seal after it. It runs on the device with no server: a check anyone can repeat, not a
// signature (it proves the log was not edited after the fact, not who wrote it).
// SHA-256 is implemented here (FIPS 180-4) so the store can seal synchronously; the Web Crypto
// digest is used to cross-check it in the browser.

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

/** SHA-256 of a UTF-8 string, as 64 hex characters. */
export function sha256(text: string): string {
  const msg = new TextEncoder().encode(text);
  const len = msg.length, bits = len * 8;
  const total = Math.ceil((len + 9) / 64) * 64;
  const buf = new Uint8Array(total);
  buf.set(msg);
  buf[len] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(total - 8, Math.floor(bits / 2 ** 32));
  dv.setUint32(total - 4, bits >>> 0);
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const t1 = (h + S1 + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  return Array.from(H, (x) => x.toString(16).padStart(8, '0')).join('');
}

export const GENESIS = '0'.repeat(64);

/** The fields an entry is sealed over, in a fixed order. */
/** Who asked for a decision made on another device: the paired phone's name and id. The screen
 *  that seals the entry writes this; the phone only sends the request. */
export interface Requester { name: string; device: string }
export interface Sealable { at: string; decision: string; window: string; expected: string; scenario: { powerCut: boolean; partInStock: boolean }; shed?: string; machine?: string; by?: Requester; prev?: string; hash?: string }

// `by` is sealed only when present, so every entry written before it existed still verifies
export const sealInput = (e: Sealable, prev: string) =>
  JSON.stringify([prev, e.at, e.decision, e.window, e.expected, e.scenario.powerCut, e.scenario.partInStock, e.shed ?? '', e.machine ?? '', ...(e.by ? [e.by.name, e.by.device] : [])]);

/** Seal a new entry onto the chain. */
export function seal<T extends Sealable>(e: T, prev: string): T & { prev: string; hash: string } {
  return { ...e, prev, hash: sha256(sealInput(e, prev)) };
}

export interface ChainCheck { ok: boolean; sealed: number; legacy: number; brokenAt: number | null }

/** Recompute every seal. The oldest kept entry anchors the chain (older ones roll off the log). */
export function verify(log: Sealable[]): ChainCheck {
  let legacy = 0, sealed = 0, prev: string | null = null;
  for (let i = 0; i < log.length; i++) {
    const e = log[i];
    if (!e.hash || !e.prev) { legacy++; continue; }
    if (prev !== null && e.prev !== prev) return { ok: false, sealed, legacy, brokenAt: i };
    if (sha256(sealInput(e, e.prev)) !== e.hash) return { ok: false, sealed, legacy, brokenAt: i };
    prev = e.hash;
    sealed++;
  }
  return { ok: true, sealed, legacy, brokenAt: null };
}

/** Cross-check this SHA-256 against the browser's own (Web Crypto). */
export async function selfTest(): Promise<boolean> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return true;
  const probe = 'NAADI ledger · नाडी · ' + 'x'.repeat(70);
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(probe));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('') === sha256(probe);
}

// ------------------------------------------------------------------ any record
/** JSON with keys sorted, so the same record always hashes the same. */
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v as object).sort().filter((k) => (v as Record<string, unknown>)[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`).join(',')}}`;
  return JSON.stringify(v);
}
type Body<T> = Omit<T, 'prev' | 'hash'>;
const bodyOf = <T extends { prev?: string; hash?: string }>(r: T) => { const { prev: _p, hash: _h, ...rest } = r; void _p; void _h; return rest; };

/** Seal any record onto a chain: SHA-256 over the previous seal and the record's canonical JSON. */
export function sealRecord<T extends object>(r: Body<T> & object, prev: string): T & { prev: string; hash: string } {
  return { ...(r as object), prev, hash: sha256(JSON.stringify([prev, canonical(r)])) } as T & { prev: string; hash: string };
}

/** Verify a chain of records sealed with sealRecord. */
export function verifyRecords(list: { prev?: string; hash?: string }[]): ChainCheck {
  let prev: string | null = null, sealed = 0;
  for (let i = 0; i < list.length; i++) {
    const r = list[i];
    if (!r.hash || !r.prev) return { ok: false, sealed, legacy: 0, brokenAt: i };
    if (prev !== null && r.prev !== prev) return { ok: false, sealed, legacy: 0, brokenAt: i };
    if (sha256(JSON.stringify([r.prev, canonical(bodyOf(r))])) !== r.hash) return { ok: false, sealed, legacy: 0, brokenAt: i };
    prev = r.hash;
    sealed++;
  }
  return { ok: true, sealed, legacy: 0, brokenAt: null };
}
