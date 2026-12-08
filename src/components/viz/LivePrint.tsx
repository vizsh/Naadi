'use client';
// A chart-recorder print of a recording: time runs across, pitch goes up (a log scale from 20 Hz),
// and ink density is loudness. Live, it is written left to right by the microphone as it records
// and stays as that clip's picture; given samples, it is drawn from them in one pass. A picture,
// not a measurement: the numbers come from the card.
import { useEffect, useRef } from 'react';
import { fft } from '@/lib/analyse/dsp';

export interface PrintMark { f: number; label: string }
type Props = {
  /** a recording in progress: written as it arrives */
  live?: { analyser: AnalyserNode; seconds: number } | null;
  /** or finished samples, drawn at once */
  clip?: { x: Float32Array; sr: number } | null;
  marks?: PrintMark[];
  label: string;
  caption?: string;
};

const F0 = 20, TICKS = [50, 100, 200, 500, 1000, 2000, 5000];
const fTop = (sr: number) => Math.min(8000, sr / 2);
const yOf = (f: number, top: number) => 1 - Math.log(f / F0) / Math.log(top / F0);

/** Marks far enough apart to read: a mark closer than a tenth of the height to the last is dropped. */
const spaced = (ms: PrintMark[], top: number) => ms.reduce<PrintMark[]>((out, m) => (out.every((o) => Math.abs(yOf(o.f, top) - yOf(m.f, top)) >= 0.1) ? [...out, m] : out), []);

function inkRgb(el: Element): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(getComputedStyle(el).getPropertyValue('--ink').trim());
  return m ? [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)] : [23, 25, 28];
}
/** For each pixel row, the bin range it covers (top row is the highest pitch). */
function rowBins(H: number, top: number, hz: number, count: number) {
  return Array.from({ length: H }, (_, y) => {
    const hi = F0 * (top / F0) ** (1 - y / H), lo = F0 * (top / F0) ** (1 - (y + 1) / H);
    const a = Math.max(1, Math.floor(lo / hz));
    return [a, Math.min(count - 1, Math.max(a, Math.ceil(hi / hz)))] as const;
  });
}
function paintColumn(img: ImageData, x: number, rows: readonly (readonly [number, number])[], level: (k: number) => number, rgb: [number, number, number]) {
  const { width: W, data } = img;
  for (let y = 0; y < rows.length; y++) {
    const [a, b] = rows[y];
    let v = 0;
    for (let k = a; k <= b; k++) v = Math.max(v, level(k));
    const d = Math.pow(Math.max(0, Math.min(1, v)), 1.7);
    const o = (y * W + x) * 4;
    data[o] = rgb[0]; data[o + 1] = rgb[1]; data[o + 2] = rgb[2]; data[o + 3] = d < 0.05 ? 0 : Math.round(d * 255);
  }
}

export function LivePrint({ live, clip, marks = [], label, caption }: Props) {
  const cv = useRef<HTMLCanvasElement>(null);
  const head = useRef<HTMLSpanElement>(null);
  const sr = live ? live.analyser.context.sampleRate : clip?.sr ?? 48000;
  const top = fTop(sr);

  // live: one column per frame, at the place the clock says the recording has reached
  useEffect(() => {
    const c = cv.current;
    if (!c || !live) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.max(60, Math.round(c.clientWidth * dpr)), H = Math.max(40, Math.round(c.clientHeight * dpr));
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    if (!g) return;
    const { analyser, seconds } = live;
    const bins = new Uint8Array(analyser.frequencyBinCount);
    const rows = rowBins(H, fTop(analyser.context.sampleRate), analyser.context.sampleRate / analyser.fftSize, bins.length);
    const rgb = inkRgb(c);
    const t0 = performance.now();
    let x0 = 0, raf = 0;
    const tick = () => {
      const x = Math.min(W, Math.round(((performance.now() - t0) / 1000 / seconds) * W));
      if (x > x0) {
        analyser.getByteFrequencyData(bins);
        const img = g.createImageData(x - x0, H);
        for (let i = 0; i < x - x0; i++) paintColumn(img, i, rows, (k) => bins[k] / 255, rgb);
        g.putImageData(img, x0, 0);
        x0 = x;
        if (head.current) head.current.style.left = `${(x / W) * 100}%`;
      }
      if (x0 < W) raf = requestAnimationFrame(tick);
      else if (head.current) head.current.style.left = '';
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [live]);

  // finished samples: a short-time spectrum per pixel column, normalised to the clip's own peak
  useEffect(() => {
    const c = cv.current;
    if (!c || live || !clip) return;
    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = Math.max(60, Math.round(c.clientWidth * dpr)), H = Math.max(40, Math.round(c.clientHeight * dpr));
      c.width = W; c.height = H;
      const g = c.getContext('2d');
      if (!g) return;
      const n = 4096, half = n / 2, { x, sr: rate } = clip;
      const rows = rowBins(H, fTop(rate), rate / n, half);
      // at most 320 spectra however wide the screen; pixel columns share the nearest one
      const NC = Math.min(W, 320), cols: Float32Array[] = [];
      let peak = -Infinity;
      const win = new Float64Array(n).map((_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)));
      for (let col = 0; col < NC; col++) {
        const mid = Math.round(((col + 0.5) / NC) * x.length), s = mid - half;
        const re = new Float64Array(n), im = new Float64Array(n);
        for (let i = 0; i < n; i++) re[i] = (x[s + i] ?? 0) * win[i];
        fft(re, im);
        const db = new Float32Array(half);
        for (let k = 0; k < half; k++) { db[k] = 20 * Math.log10(Math.hypot(re[k], im[k]) / n + 1e-12); if (k > 0 && db[k] > peak) peak = db[k]; }
        cols.push(db);
      }
      const img = g.createImageData(W, H), rgb = inkRgb(c), floor = peak - 72;
      for (let col = 0; col < W; col++) { const s = cols[Math.floor((col * NC) / W)]; paintColumn(img, col, rows, (k) => (s[k] - floor) / 72, rgb); }
      g.putImageData(img, 0, 0);
    };
    // the observer's first call draws it; later ones redraw at the new size
    const ro = new ResizeObserver(() => draw());
    ro.observe(c);
    return () => ro.disconnect();
  }, [live, clip]);

  const secs = live?.seconds ?? (clip ? clip.x.length / clip.sr : 8);
  return (
    <figure className="lp">
      <div className="lp-plot" style={{ ['--secs' as string]: Math.max(1, Math.round(secs)) }}>
        <canvas ref={cv} role="img" aria-label={label} />
        {live && <span ref={head} className="lp-head" aria-hidden="true" />}
        <ul className="lp-hz" aria-hidden="true">
          {TICKS.filter((f) => f < top).map((f) => <li key={f} style={{ top: `${yOf(f, top) * 100}%` }}>{f >= 1000 ? `${f / 1000}k` : f}</li>)}
        </ul>
        <ul className="lp-marks" aria-hidden="true">
          {spaced(marks.filter((m) => m.f > F0 && m.f < top), top).map((m) => <li key={m.label} style={{ top: `${yOf(m.f, top) * 100}%` }}><span>{m.label}</span></li>)}
        </ul>
      </div>
      {caption && <figcaption className="fine">{caption}</figcaption>}
    </figure>
  );
}
