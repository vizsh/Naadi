'use client';
// The quiet sound layer: three small sounds made in code, no audio files. A paper punch when a
// card is punched, a relay click on Approve (and a lower one on Undo), and a motor running down
// when the replay reaches a power-cut card. Punches are at most one per 120 ms, so a fast replay
// ticks rather than roars. Loaded only once the switch is on; the switch is the gesture.
import { audio, hold } from './context';

export type Cue = 'punch' | 'relay' | 'undo' | 'cut';
let lastPunch = 0;

export function cue(kind: Cue) {
  const now = performance.now();
  if (kind === 'punch') { if (now - lastPunch < 120) return; lastPunch = now; }
  const { ctx, out } = audio();
  const release = hold();
  const t = ctx.currentTime + 0.01;
  const g = ctx.createGain();
  g.connect(out);
  let end = t + 0.1;
  if (kind === 'punch') {
    // a short band of noise through a resonant filter: card stock giving way under a pin
    const n = Math.floor(ctx.sampleRate * 0.05);
    const b = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * 0.18));
    const s = ctx.createBufferSource(); s.buffer = b;
    const f = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 2400, Q: 1.4 });
    s.connect(f).connect(g);
    g.gain.setValueAtTime(0.32, t);
    s.start(t);
    end = t + 0.06;
  } else if (kind === 'relay' || kind === 'undo') {
    // two clicks a few milliseconds apart: the armature and its contact
    for (const [dt, hz] of [[0, kind === 'relay' ? 1800 : 1100], [0.018, kind === 'relay' ? 2600 : 1500]] as const) {
      const o = new OscillatorNode(ctx, { type: 'square', frequency: hz });
      const e = ctx.createGain();
      e.gain.setValueAtTime(0.0001, t + dt);
      e.gain.exponentialRampToValueAtTime(0.18, t + dt + 0.002);
      e.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.03);
      o.connect(e).connect(g);
      o.start(t + dt); o.stop(t + dt + 0.04);
    }
    g.gain.value = 1;
    end = t + 0.08;
  } else {
    // the mains hum running down as the power goes: pitch and level fall together
    const o = new OscillatorNode(ctx, { type: 'sawtooth', frequency: 200 });
    const f = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 900 });
    o.frequency.setValueAtTime(200, t);
    o.frequency.exponentialRampToValueAtTime(60, t + 0.9);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(f).connect(g);
    o.start(t); o.stop(t + 0.92);
    end = t + 0.95;
  }
  window.setTimeout(() => { g.disconnect(); release(); }, (end - ctx.currentTime) * 1000 + 60);
}
