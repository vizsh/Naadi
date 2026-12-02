'use client';
// The shed, heard from where the camera stands (docs/23 §1). Each machine is a voice at its place
// on the floor: a looping hum, and a looping track of its fault's knocks at full strength whose
// gain is the model's severity at the replayed card, so scrubbing the replay only moves gains.
// A voice passes through its own analyser (the stethoscope's trace) and a panner, then the
// shared master gain. Demodulate silences the hums; slow ×20 swaps the knock tracks for ones
// spaced twenty times further apart, ringing at the same pitch.
import { audio, hold } from './context';
import { hum, knocks, loopLength, SAMPLE_RATE } from './synth';
import type { Family } from '@/lib/model/setup';

export interface Voice { id: string; family: Family | null; pos: [number, number, number] }
type V3 = [number, number, number];

const HUM = 0.16, KNOCK = 0.7, FOCUS = 1.35, AWAY = 0.063; // AWAY is −24 dB
const FADE = 0.4; // seconds for a voice to come forward or step back

interface Node { v: Voice; hum: AudioBufferSourceNode; humGain: GainNode; knock: AudioBufferSourceNode | null; knockGain: GainNode; level: GainNode; tap: AnalyserNode; pan: PannerNode; sev: number; on: boolean }

function bufferOf(ctx: AudioContext, data: Float32Array) {
  const b = ctx.createBuffer(1, data.length, SAMPLE_RATE);
  b.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
  return b;
}

export class ShedSound {
  private nodes = new Map<string, Node>();
  private ctx: AudioContext;
  private release: () => void;
  private slow = 1;
  private demod = false;
  private focus: string | null = null;
  private onBearing = false;
  private knockCache = new Map<string, AudioBuffer>();

  constructor(voices: Voice[], private rpm: number, hq: boolean) {
    const { ctx, out } = audio();
    this.ctx = ctx;
    this.release = hold();
    voices.forEach((v, i) => {
      const humGain = ctx.createGain(); humGain.gain.value = HUM;
      const knockGain = ctx.createGain(); knockGain.gain.value = 0;
      const level = ctx.createGain(); level.gain.value = 1;
      const tap = ctx.createAnalyser(); tap.fftSize = 2048; tap.smoothingTimeConstant = 0;
      const pan = new PannerNode(ctx, { panningModel: hq ? 'HRTF' : 'equalpower', distanceModel: 'inverse', refDistance: 2.5, rolloffFactor: 1.1, positionX: v.pos[0], positionY: v.pos[1] + 0.9, positionZ: v.pos[2] });
      humGain.connect(level); knockGain.connect(level); level.connect(tap); tap.connect(pan); pan.connect(out);
      const h = ctx.createBufferSource();
      h.buffer = bufferOf(ctx, hum(4, rpm, 31 + i * 7));
      h.loop = true;
      h.connect(humGain);
      // machines start out of step, as real ones do
      h.start(0, (i * 0.37) % 4);
      const node: Node = { v, hum: h, humGain, knock: null, knockGain, level, tap, pan, sev: 0, on: true };
      this.nodes.set(v.id, node);
      this.startKnock(node);
    });
  }

  private knockBuffer(f: Family) {
    const key = `${f}:${this.slow}`;
    let b = this.knockCache.get(key);
    if (!b) { b = bufferOf(this.ctx, knocks(f, loopLength(f, this.slow, this.rpm), this.slow, this.rpm)); this.knockCache.set(key, b); }
    return b;
  }

  private startKnock(n: Node) {
    try { n.knock?.stop(); } catch { /* not started */ }
    n.knock?.disconnect();
    n.knock = null;
    if (!n.v.family) return;
    const s = this.ctx.createBufferSource();
    s.buffer = this.knockBuffer(n.v.family);
    s.loop = true;
    s.connect(n.knockGain);
    s.start();
    n.knock = s;
  }

  private apply(n: Node, ramp = true) {
    const t = this.ctx.currentTime;
    const set = (p: AudioParam, v: number) => { p.cancelScheduledValues(t); if (ramp) { p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v, t + FADE); } else p.setValueAtTime(v, t); };
    const focused = this.focus === n.v.id;
    // on the hero's drive end the knock is at full strength; elsewhere on the machine, −12 dB
    const bearing = focused ? (this.onBearing ? 1 : 0.25) : 1;
    set(n.humGain.gain, !n.on || this.demod ? 0 : HUM);
    set(n.knockGain.gain, n.on ? KNOCK * n.sev * bearing : 0);
    set(n.level.gain, this.focus === null ? 1 : focused ? FOCUS : AWAY);
  }

  /** Severity (0–1) at the replayed card, and whether the machine is running on it. */
  setState(id: string, sev: number, on: boolean) {
    const n = this.nodes.get(id);
    if (!n || (n.sev === sev && n.on === on)) return;
    n.sev = sev; n.on = on;
    this.apply(n);
  }
  setFocus(id: string | null, onBearing = false) {
    if (id === this.focus && onBearing === this.onBearing) return;
    this.focus = id; this.onBearing = onBearing;
    this.nodes.forEach((n) => this.apply(n));
  }
  setDemod(on: boolean) { this.demod = on; this.nodes.forEach((n) => this.apply(n)); }
  setSlow(on: boolean) {
    const s = on ? 20 : 1;
    if (s === this.slow) return;
    this.slow = s;
    this.nodes.forEach((n) => this.startKnock(n));
  }
  /** The listener stands at the camera, facing where it looks. */
  setListener(pos: V3, fwd: V3, up: V3) {
    const l = this.ctx.listener;
    if (l.positionX) {
      const t = this.ctx.currentTime;
      l.positionX.setTargetAtTime(pos[0], t, 0.05); l.positionY.setTargetAtTime(pos[1], t, 0.05); l.positionZ.setTargetAtTime(pos[2], t, 0.05);
      l.forwardX.setTargetAtTime(fwd[0], t, 0.05); l.forwardY.setTargetAtTime(fwd[1], t, 0.05); l.forwardZ.setTargetAtTime(fwd[2], t, 0.05);
      l.upX.setTargetAtTime(up[0], t, 0.05); l.upY.setTargetAtTime(up[1], t, 0.05); l.upZ.setTargetAtTime(up[2], t, 0.05);
    } else {
      l.setPosition(...pos);
      l.setOrientation(...fwd, ...up);
    }
  }
  /** The focused machine's signal before it is panned: what the trace draws. */
  tap(id: string | null) { return id ? this.nodes.get(id)?.tap ?? null : null; }
  get sampleRate() { return this.ctx.sampleRate; }

  dispose() {
    this.nodes.forEach((n) => {
      try { n.hum.stop(); n.knock?.stop(); } catch { /* already stopped */ }
      n.pan.disconnect();
    });
    this.nodes.clear();
    this.release();
  }
}
