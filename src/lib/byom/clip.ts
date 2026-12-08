// From a recording to what the server stores (docs/34): the same feature extraction the Your data
// page runs (lib/analyse/pipeline.ts extractCard), plus the checks a phone can make before it
// spends an upload: is there a machine in it, and did the microphone overload. Pure: the browser
// and the tests call the same function.
import { extractCard } from '@/lib/analyse/pipeline';
import { LIMITS, type ClipIn } from './types';

export interface Quality { rms: number; clipped: number; problem: 'quiet' | 'loud' | 'short' | null }

export function quality(x: Float32Array, sr: number): Quality {
  let ss = 0, hot = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i]; ss += v * v; if (Math.abs(v) >= 0.99) hot++; }
  const rms = Math.sqrt(ss / Math.max(1, x.length)), clipped = hot / Math.max(1, x.length);
  const problem = x.length / sr < LIMITS.secondsMin ? 'short' : rms < LIMITS.rmsMin ? 'quiet' : clipped > LIMITS.clippedMax ? 'loud' : null;
  return { rms, clipped, problem };
}

/** A random id for one recording, so a retried upload is stored once. */
export const newIdem = () => {
  const b = new Uint8Array(12);
  crypto.getRandomValues(b);
  return Array.from(b, (v) => v.toString(16).padStart(2, '0')).join('');
};

/** The first 0.4 s is dropped: a phone's microphone settles (and the tap is heard) in it. */
export const SETTLE_S = 0.4;

export function toClip(raw: Float32Array, sr: number, idem: string, label?: string): ClipIn | { problem: NonNullable<Quality['problem']> } {
  const x = raw.subarray(Math.min(raw.length, Math.round(SETTLE_S * sr)));
  const q = quality(x, sr);
  if (q.problem) return { problem: q.problem };
  const c = extractCard({ name: 'clip', t: 0, x, sr });
  const r = (v: number, k: number) => Math.round(v * k) / k;
  return {
    idem, sr: Math.round(sr), seconds: r(x.length / sr, 100), n: c.n,
    frames: c.frames.map((f) => f.map((v) => r(v, 1000))),
    env: Array.from(c.env, (v) => r(Math.max(-1500, v), 100)), low: Array.from(c.low, (v) => r(Math.max(-1500, v), 100)),
    quality: { rms: r(q.rms, 1e5), clipped: r(q.clipped, 1e5) },
    ...(label?.trim() ? { label: label.trim().slice(0, LIMITS.labelMax) } : {}),
  };
}
