'use client';
// One AudioContext for the whole app (the stethoscope, the sound layer), made only when a sound is
// first asked for after a tap or a key, so nothing can play by itself. A hidden page suspends it
// at once; muting holds the master gain at zero and suspends it too.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
const listeners = new Set<() => void>();

/** The shared context and its master gain. Call only from a user gesture's handler (or after one). */
export function audio(): { ctx: AudioContext; out: GainNode } {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(ctx.destination);
    // the page can tell (and a test can check) whether sound is running: <html data-audio>
    const c = ctx;
    const mark = () => { document.documentElement.dataset.audio = c.state; };
    c.addEventListener('statechange', mark);
    mark();
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) void ctx.suspend();
      else if (!muted && active > 0) void ctx.resume();
    });
  }
  if (ctx.state === 'suspended' && !muted && !document.hidden) void ctx.resume();
  return { ctx, out: master! };
}

/** Whether a context exists yet (the sound layer must not make one while it is switched off). */
export const hasAudio = () => ctx !== null;

let active = 0;
/** A feature that is making sound holds the context awake; releasing the last one suspends it. */
export function hold(): () => void {
  active++;
  let done = false;
  return () => { if (done) return; done = true; active = Math.max(0, active - 1); if (!active && ctx) void ctx.suspend(); };
}

export function setMuted(m: boolean) {
  muted = m;
  if (master && ctx) {
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(m ? 0 : 1, ctx.currentTime);
    if (m) void ctx.suspend(); else if (active > 0 && !document.hidden) void ctx.resume();
  }
  listeners.forEach((f) => f());
}
export const isMuted = () => muted;
export const subMuted = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
