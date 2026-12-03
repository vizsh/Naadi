// कंपन: how a motor moves under each fault, slowed and enlarged so the eye can follow it
// (docs/23 §3). Pure: the 3D engine and the 2D sketch both draw from it, and a test checks the
// rates. The shape of each motion is the fault's physics; its size is the model's severity at the
// replayed card times a fixed gain. Neither is a measured displacement, and the screen says so.
//
//   outer race   a sharp knock at the drive-end housing, once per ball pass (BPFO)
//   inner race   the same knock, swelling and fading once a turn as the spall rotates through the load zone (BPFI, 1×)
//   unbalance    the rotor's centre traces a circle, once a turn (1×)
//   misalignment the coupling rocks end to end, twice a turn, axially (2×)
//   looseness    the base lifts and drops on its bolts: once a turn with half-strength 2× and 3× (harmonics)
//   dry grease   no single knock: a fine shiver across the housing (broadband)
import type { Family } from '@/lib/model/setup';

/** Display time runs this many times slower than the machine's own. */
export const SLOW = 40;
/** Displacements are drawn this many times larger than a typical real one. */
export const GAIN = 400;

export type MotionKind = 'knock' | 'knock-zone' | 'orbit' | 'rock' | 'rattle' | 'shiver' | 'still';
type V3 = [number, number, number];
/** Each part's offset in metres, in the motor's own axes: x along the shaft, y up, z across. */
export interface Pose { bell: V3; shaft: V3; body: V3; kind: MotionKind }

export function motionKind(f: Family | null): MotionKind {
  if (f === 'bpfo') return 'knock';
  if (f === 'bpfi') return 'knock-zone';
  if (f === 'shaft1') return 'orbit';
  if (f === 'shaft2') return 'rock';
  if (f === 'harmonics') return 'rattle';
  if (f === 'broadband') return 'shiver';
  return 'still';
}

/** The motion's own rate on screen, in Hz of display time (already slowed), or null for a shiver. */
export function motionRate(kind: MotionKind, rpm: number, factors: { BPFO: number; BPFI: number }): number | null {
  const fr = rpm / 60;
  const r = kind === 'knock' ? factors.BPFO * fr : kind === 'knock-zone' ? factors.BPFI * fr : kind === 'orbit' || kind === 'rattle' ? fr : kind === 'rock' ? 2 * fr : null;
  return r === null ? null : r / SLOW;
}

// sizes at full severity, in metres on a motor about 0.3 m across: plainly visible, never wild
const AMP = { knock: 0.012, orbit: 0.014, rock: 0.012, rattle: 0.011, shiver: 0.0035 };
const KNOCK_DECAY = 0.07; // s of display time: the jolt dies away well before the next one
const KNOCK_RING = 7; // Hz of display time: the housing's slowed ring, drawn as a short shudder

const zero: V3 = [0, 0, 0];

/**
 * Every moving part's offset at display time `t` (seconds), for a fault family, the model's
 * severity (0–1) and the shed's speed. A healthy machine, or severity 0, does not move.
 */
export function motionAt(family: Family | null, t: number, sev: number, rpm: number, factors: { BPFO: number; BPFI: number }): Pose {
  const kind = motionKind(family);
  const s = Math.max(0, Math.min(1, sev));
  if (kind === 'still' || s === 0) return { bell: zero, shaft: zero, body: zero, kind };
  const fr = rpm / 60 / SLOW; // one turn of the shaft, in display Hz
  if (kind === 'knock' || kind === 'knock-zone') {
    const rate = motionRate(kind, rpm, factors)!;
    const since = t - Math.floor(t * rate) / rate; // display time since the last impact
    const k = Math.floor(t * rate);
    // the spall's place on an inner race at the moment of impact k: loud in the load zone (below)
    const zone = kind === 'knock-zone' ? 0.25 + 0.75 * Math.max(0, Math.cos(2 * Math.PI * fr * (k / rate))) : 1;
    const jolt = AMP.knock * s * zone * Math.exp(-since / KNOCK_DECAY) * Math.cos(2 * Math.PI * KNOCK_RING * since);
    return { bell: [0, -jolt, 0], shaft: [0, -jolt * 0.35, 0], body: [0, -jolt * 0.12, 0], kind };
  }
  if (kind === 'orbit') {
    const a = 2 * Math.PI * fr * t, A = AMP.orbit * s;
    return { bell: [0, A * 0.6 * Math.cos(a), A * 0.6 * Math.sin(a)], shaft: [0, A * Math.cos(a), A * Math.sin(a)], body: [0, A * 0.3 * Math.cos(a), A * 0.3 * Math.sin(a)], kind };
  }
  if (kind === 'rock') {
    const x = AMP.rock * s * Math.sin(2 * Math.PI * 2 * fr * t);
    return { bell: [x * 0.5, 0, 0], shaft: [x, 0, 0], body: [x * 0.15, 0, 0], kind };
  }
  if (kind === 'rattle') {
    // a loose foot only lifts: half-wave pieces of 1×, 2× and 3×, so it knocks back down on the bolts
    const p = 2 * Math.PI * fr * t;
    const lift = AMP.rattle * s * (Math.max(0, Math.sin(p)) + 0.5 * Math.max(0, Math.sin(2 * p + 0.6)) + 0.25 * Math.max(0, Math.sin(3 * p + 1.3))) / 1.75;
    return { bell: [0, lift, 0], shaft: [0, lift, 0], body: [0, lift, 0], kind };
  }
  // shiver: many small incommensurate tones, no single rate
  const A = AMP.shiver * s;
  let y = 0, z = 0;
  for (let i = 1; i <= 7; i++) { y += Math.sin(2 * Math.PI * (2.3 * i + 0.71 * i * i) * t + i) / 7; z += Math.cos(2 * Math.PI * (1.9 * i + 0.53 * i * i) * t + 2 * i) / 7; }
  return { bell: [0, A * y, A * z], shaft: [0, A * y * 0.5, A * z * 0.5], body: [0, A * y * 0.2, 0], kind };
}

/** Where to look, per kind: the part that moves most, for the on-screen label. */
export const LOOK: Record<MotionKind, 'bell' | 'shaft' | 'body' | null> = { knock: 'bell', 'knock-zone': 'bell', orbit: 'shaft', rock: 'shaft', rattle: 'body', shiver: 'bell', still: null };
