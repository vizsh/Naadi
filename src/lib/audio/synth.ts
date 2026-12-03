// "Hear what NAADI hears": physically modelled sound of the hero machine's motor, for the
// active fault. Healthy = 100 Hz magnetic hum + shaft harmonics + broadband noise. Now adds the
// fault: an impact at every ball pass over an outer-race spall (BPFO) or an inner-race spall
// (BPFI, louder as it turns through the load zone), each ringing the housing near 3.2 kHz; a
// heavy 1× rumble for unbalance; 2× beating against 1× for misalignment; a hiss of balls rubbing
// for starved grease; a rattle at shaft rate with half-orders for looseness. Demodulated = what
// envelope analysis extracts: the fault on its own.
import { gauss, mulberry32 } from '@/lib/model/core';
import { defectFactors, trueRpm } from '@/lib/model/physics';
import { activeFault, activeSetup, type Family } from '@/lib/model/setup';

export type SoundKind = 'base' | 'now' | 'env';
const SR = 44100;

/** One line on what the "Now" sound is, for the active fault. */
export function soundNote(family: Family = activeFault().family): string {
  const fr = (trueRpm() / 60).toFixed(1);
  const head = `Synthesised from the model: 100 Hz magnetic hum and the shaft at ${fr} Hz`;
  const what: Record<Family, string> = {
    bpfo: `, with an impact at every ball pass over the outer-race spall (${(defectFactors().BPFO * trueRpm() / 60).toFixed(1)} Hz) ringing the housing near 3.2 kHz`,
    bpfi: `, with an impact at every ball pass over the inner-race spall (${(defectFactors().BPFI * trueRpm() / 60).toFixed(1)} Hz), louder each time it turns through the load zone`,
    shaft1: ', with the heavy spot pulling the shaft round once a turn: a deeper rumble at 1×',
    shaft2: ', with the misaligned shafts flexing twice a turn: 2× beating against 1×',
    broadband: ', with the balls rubbing instead of rolling: a dry hiss above 2 kHz and no single tone',
    harmonics: ', with the loose mount knocking against its bolts once a turn, and every other turn',
  };
  return `${head}${what[family]}. Real recordings replace this in the field build.`;
}

function ringAt(x: Float32Array, i0: number, a: number, hz = 3200, decay = 0.00055) {
  const ring = Math.floor(SR * decay * 8);
  for (let j = 0; j < ring && i0 + j < x.length; j++) { const tt = j / SR; x[i0 + j] += a * Math.exp(-tt / decay) * Math.sin(2 * Math.PI * hz * tt); }
}

export function synth(kind: SoundKind, dur = 3.2, family: Family = activeFault().family): Float32Array {
  const n = Math.floor(dur * SR);
  const x = new Float32Array(n);
  const rng = mulberry32(kind === 'base' ? 11 : 12);
  const fr = trueRpm() / 60;
  const F = defectFactors();
  // a healthy fortnight has nothing to add: "now" sounds like the first week
  const faulty = kind !== 'base' && activeSetup().fault !== 'none';
  const x1 = faulty && family === 'shaft1' ? 0.34 : faulty && family === 'harmonics' ? 0.1 : 0.06;
  const x2 = faulty && family === 'shaft2' ? 0.26 : 0.04;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    x[i] = 0.22 * Math.sin(2 * Math.PI * 100 * t) + 0.07 * Math.sin(2 * Math.PI * 200 * t + 0.4)
      + x1 * Math.sin(2 * Math.PI * fr * t) + x2 * Math.sin(2 * Math.PI * 2 * fr * t + 1.1)
      + 0.05 * gauss(rng);
  }
  if (faulty) {
    if (family === 'bpfo' || family === 'bpfi') {
      const rate = (family === 'bpfo' ? F.BPFO : F.BPFI) * fr;
      let t = 0.01;
      while (t < dur - 0.01) {
        // an inner-race spall turns with the shaft: loud in the load zone, quiet away from it
        const zone = family === 'bpfi' ? 0.25 + 0.75 * Math.max(0, Math.cos(2 * Math.PI * fr * t)) : 1;
        ringAt(x, Math.floor(t * SR), 0.62 * zone * (0.8 + 0.4 * rng()));
        t += (1 / rate) * (1 + 0.012 * (rng() - 0.5));
      }
    } else if (family === 'broadband') {
      // rubbing: high-passed noise, flickering a little with the shaft
      let prev = 0, hp = 0;
      for (let i = 0; i < n; i++) {
        const w = gauss(rng);
        hp = 0.82 * (hp + w - prev); prev = w;
        x[i] += 0.16 * hp * (0.85 + 0.15 * Math.sin(2 * Math.PI * fr * (i / SR)));
      }
    } else if (family === 'harmonics') {
      // knocks once a turn, a softer one every other turn, ringing the base low and long
      let k = 0;
      for (let t = 0.02; t < dur - 0.02; t += 1 / fr, k++) {
        ringAt(x, Math.floor((t + 0.002 * gauss(rng)) * SR), 0.5 * (0.8 + 0.4 * rng()), 900, 0.0022);
        if (k % 2 === 0) ringAt(x, Math.floor((t + 0.5 / fr) * SR), 0.22, 700, 0.002);
      }
    }
  }
  if (kind === 'env') {
    let hp = 0, prev = 0, lp = 0, mean = 0;
    const aH = 0.97, aL = 1 - Math.exp((-2 * Math.PI * 420) / SR);
    for (let i = 0; i < n; i++) { hp = aH * (hp + x[i] - prev); prev = x[i]; lp += aL * (Math.abs(hp) - lp); x[i] = lp; mean += lp; }
    mean /= n;
    for (let i = 0; i < n; i++) x[i] -= mean;
  }
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(x[i]));
  const g = 0.7 / peak, fade = Math.floor(SR * 0.03);
  for (let i = 0; i < n; i++) x[i] *= g * Math.min(1, i / fade, (n - 1 - i) / fade);
  return x;
}

let playing: AudioBufferSourceNode | null = null;
let releasePlay: (() => void) | null = null;

/** Play a sound once through the app's one AudioContext (lib/audio/context.ts), after a tap. */
export async function play(data: Float32Array, onEnd?: () => void, sampleRate = SR) {
  const { audio, hold } = await import('./context');
  const { ctx, out } = audio();
  if (ctx.state === 'suspended') await ctx.resume();
  stop();
  releasePlay = hold();
  const buf = new AudioBuffer({ length: data.length, numberOfChannels: 1, sampleRate });
  buf.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  gain.gain.value = 0.55;
  src.buffer = buf;
  src.connect(gain).connect(out);
  src.onended = () => { if (playing === src) { playing = null; releasePlay?.(); releasePlay = null; } onEnd?.(); };
  src.start();
  playing = src;
}

export function stop() {
  releasePlay?.(); releasePlay = null;
  if (!playing) return;
  const p = playing;
  playing = null;
  try { p.stop(); } catch { /* already stopped */ }
}

// ---------------------------------------------------------------- the stethoscope (docs/23 §1)
// Additive: nothing above changes. A phone speaker cannot play the fault frequency itself (85.9 Hz
// is below what most can reproduce), so the stethoscope plays what a damaged bearing really sounds
// like: short rings of the housing near 3.2 kHz, one per impact, repeating at the fault rate.

/** Impacts per second for a fault family at this shed's speed; null when it makes no single knock. */
export function faultRate(family: Family, rpm = trueRpm()): number | null {
  const fr = rpm / 60, F = defectFactors();
  if (family === 'bpfo') return F.BPFO * fr;
  if (family === 'bpfi') return F.BPFI * fr;
  if (family === 'shaft1' || family === 'harmonics') return fr;
  if (family === 'shaft2') return 2 * fr;
  return null; // broadband: a rub, not a knock
}

/** Where the knocks fall, in seconds: exactly 1/rate apart, `slow` times further apart when slowed.
 *  With `dur` a whole number of intervals (loopLength) the next loop's first knock keeps the spacing. */
export function knockTimes(rate: number, dur: number, slow = 1): number[] {
  const out: number[] = [];
  const p = slow / rate;
  for (let i = 0; 0.02 + i * p < dur + 0.02 - p / 2; i++) out.push(0.02 + i * p);
  return out;
}

/** A loop about `target` seconds long holding a whole number of knock intervals. */
export function loopLength(family: Family, slow = 1, rpm = trueRpm(), target = 4): number {
  const rate = faultRate(family, rpm);
  if (rate === null) return target;
  const p = slow / rate;
  return Math.ceil(target / p) * p;
}

/**
 * One machine's fault, on its own and at full strength (the stethoscope sets its level from the
 * model's severity). Each knock rings at the same pitch however far apart they are, so slowing
 * them ×20 makes "khat … khat" without lowering the sound. An inner-race knock swells and fades as
 * the spall turns through the load zone; a rub is a high hiss; looseness rings the base lower.
 */
export function knocks(family: Family, dur = 4, slow = 1, rpm = trueRpm(), seed = 21): Float32Array {
  const n = Math.floor(dur * SR);
  const x = new Float32Array(n);
  const rng = mulberry32(seed);
  const rate = faultRate(family, rpm);
  const fr = rpm / 60;
  if (rate === null) {
    let prev = 0, hp = 0;
    for (let i = 0; i < n; i++) { const w = gauss(rng); hp = 0.82 * (hp + w - prev); prev = w; x[i] = 0.3 * hp * (0.85 + 0.15 * Math.sin(2 * Math.PI * (fr / slow) * (i / SR))); }
  } else {
    const [hz, decay] = family === 'harmonics' ? [900, 0.0022] : family === 'shaft1' || family === 'shaft2' ? [1400, 0.0012] : [3200, 0.00055];
    for (const t of knockTimes(rate, dur, slow)) {
      // the inner race's load zone, in the machine's own time (so it slows with the knocks)
      const zone = family === 'bpfi' ? 0.25 + 0.75 * Math.max(0, Math.cos(2 * Math.PI * fr * (t / slow))) : 1;
      ringAt(x, Math.floor(t * SR), zone * (0.85 + 0.3 * rng()), hz, decay);
    }
  }
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(x[i]));
  const g = peak ? 0.8 / peak : 0;
  for (let i = 0; i < n; i++) x[i] *= g;
  return x;
}

/** A running machine's hum: mains magnetostriction, its shaft and the floor's broadband noise. */
export function hum(dur = 4, rpm = trueRpm(), seed = 31): Float32Array {
  const n = Math.floor(dur * SR);
  const x = new Float32Array(n);
  const rng = mulberry32(seed);
  const fr = rpm / 60;
  // whole cycles of every tone over the buffer, so the loop has no click
  const c = (f: number) => Math.round(f * dur) / dur;
  const f100 = c(100), f200 = c(200), f1 = c(fr);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    lp += 0.08 * (gauss(rng) - lp);
    x[i] = 0.32 * Math.sin(2 * Math.PI * f100 * t) + 0.12 * Math.sin(2 * Math.PI * f200 * t + 0.4) + 0.08 * Math.sin(2 * Math.PI * f1 * t) + 0.5 * lp + 0.02 * gauss(rng);
  }
  return x;
}

export const SAMPLE_RATE = SR;
