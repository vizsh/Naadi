// Reading recordings in the browser. Audio files are decoded by the browser itself (WAV, MP3,
// M4A, OGG, FLAC, WebM); anything else is read as text: one number per line, or columns split by
// tabs, commas, semicolons or spaces, as the NASA IMS and most data loggers write them. Nothing
// is uploaded: every file is read and analysed in this tab.
import type { CardInput } from './pipeline';

const AUDIO = /\.(wav|wave|mp3|m4a|aac|ogg|oga|opus|flac|webm)$/i;
export const isAudio = (name: string) => AUDIO.test(name);

/** Seconds since 1970 from a time stamp in a file name (2004.02.12.10.32.39, 2026-11-27_06-00-00, …), or null. */
export function stampOf(name: string): number | null {
  const m = name.match(/(\d{4})[.\-_](\d{2})[.\-_](\d{2})[.\-_ T](\d{2})[.\-_:](\d{2})[.\-_:](\d{2})/);
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  return Number.isFinite(t) ? t / 1000 : null;
}

export interface Signal { x: Float32Array; sr: number; columns: number }

/** A WAV file read as it is: PCM at 8, 16, 24 or 32 bits, or 32-bit float, at its own sample
 *  rate. The browser's decoder would resample to the audio device's rate, which a vibration
 *  analysis should not have to trust. Null if it is not a WAV this can read. */
export function parseWav(buf: ArrayBuffer): Signal | null {
  const dv = new DataView(buf);
  const tag = (o: number) => String.fromCharCode(dv.getUint8(o), dv.getUint8(o + 1), dv.getUint8(o + 2), dv.getUint8(o + 3));
  if (buf.byteLength < 44 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return null;
  let fmt: { format: number; ch: number; sr: number; bits: number } | null = null;
  for (let o = 12; o + 8 <= buf.byteLength;) {
    const id = tag(o), size = dv.getUint32(o + 4, true), body = o + 8;
    if (id === 'fmt ') {
      let format = dv.getUint16(body, true);
      if (format === 0xfffe && size >= 26) format = dv.getUint16(body + 24, true); // WAVE_FORMAT_EXTENSIBLE
      fmt = { format, ch: dv.getUint16(body + 2, true), sr: dv.getUint32(body + 4, true), bits: dv.getUint16(body + 14, true) };
    } else if (id === 'data' && fmt) {
      const { format, ch, sr, bits } = fmt, bytes = bits / 8;
      if (!((format === 1 && [8, 16, 24, 32].includes(bits)) || (format === 3 && bits === 32))) return null;
      const frames = Math.floor(Math.min(size, buf.byteLength - body) / (bytes * ch));
      const x = new Float32Array(frames);
      for (let i = 0; i < frames; i++) {
        let v = 0;
        for (let c = 0; c < ch; c++) {
          const at = body + (i * ch + c) * bytes;
          v += format === 3 ? dv.getFloat32(at, true)
            : bits === 8 ? (dv.getUint8(at) - 128) / 128
            : bits === 16 ? dv.getInt16(at, true) / 32768
            : bits === 24 ? (((dv.getUint8(at + 2) << 24) | (dv.getUint8(at + 1) << 16) | (dv.getUint8(at) << 8)) >> 8) / 8388608
            : dv.getInt32(at, true) / 2147483648;
        }
        x[i] = v / ch;
      }
      return { x, sr, columns: 1 };
    }
    o = body + size + (size % 2);
  }
  return null;
}

async function decodeAudio(file: File): Promise<Signal> {
  const buf = await file.arrayBuffer();
  if (/\.wave?$/i.test(file.name)) { const w = parseWav(buf); if (w) return w; }
  const ctx = new OfflineAudioContext(1, 1, 44100);
  const audio = await ctx.decodeAudioData(buf);
  // mix every channel down: a phone's stereo pair hears the same machine
  const x = new Float32Array(audio.length);
  for (let c = 0; c < audio.numberOfChannels; c++) { const d = audio.getChannelData(c); for (let i = 0; i < d.length; i++) x[i] += d[i] / audio.numberOfChannels; }
  return { x, sr: audio.sampleRate, columns: 1 };
}

/** Parse numeric text: skips header and comment lines, takes the chosen column. */
export function parseText(text: string, column = 0): { x: Float32Array; columns: number } {
  const out: number[] = [];
  let columns = 0;
  for (const line of text.split(/\r?\n/)) {
    const s = line.trim();
    if (!s || s[0] === '#') continue;
    const parts = s.split(/[\s,;]+/);
    const v = Number(parts[Math.min(column, parts.length - 1)]);
    if (!Number.isFinite(v)) continue;
    columns = Math.max(columns, parts.length);
    out.push(v);
  }
  return { x: Float32Array.from(out), columns };
}

export async function readSignal(file: File, textRate: number, column: number): Promise<Signal> {
  if (isAudio(file.name)) return decodeAudio(file);
  const { x, columns } = parseText(await file.text(), column);
  return { x, sr: textRate, columns };
}

/** Cards from what was dropped: one long recording is cut into equal stretches; many files are
 *  a card each, in file-name order, timed by the stamps in their names or spaced evenly. */
export function cardsFrom(signals: { name: string; sig: Signal }[], cardSeconds: number, spacing: number): CardInput[] {
  if (signals.length === 1) {
    const { name, sig } = signals[0];
    const per = Math.max(256, Math.round(cardSeconds * sig.sr));
    const out: CardInput[] = [];
    for (let s = 0, k = 0; s + per <= sig.x.length; s += per, k++) out.push({ name: `${name} · ${(s / sig.sr).toFixed(1)} s`, t: s / sig.sr, x: sig.x.subarray(s, s + per), sr: sig.sr });
    return out;
  }
  const sorted = [...signals].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const stamps = sorted.map((s) => stampOf(s.name));
  const timed = stamps.every((v) => v !== null);
  const t0 = timed ? (stamps[0] as number) : 0;
  return sorted.map((s, k) => ({ name: s.name, t: timed ? (stamps[k] as number) - t0 : k * spacing, x: s.sig.x, sr: s.sig.sr }));
}
