'use client';
// What changed: a machine's spectrum now against its normal (docs/35). Two views of the same
// recordings: the plain spectrum, where shaft tones live, and the envelope spectrum, where
// bearing strikes ring. The 1×, 2×, BPFO and BPFI lines are where those tones should fall at the
// machine's speed; shading marks where now stands 6 dB or more above normal. Point at it, or
// focus it and use the arrow keys, to read any frequency.
import { useEffect, useId, useRef, useState } from 'react';
import type { Spectra } from '@/lib/analyse/spectra';
import { useUi } from '@/lib/ui-text';

type Kind = 'low' | 'env';
const H = 230, L = 44, R = 12, T = 26, B = 30;
// a rise worth shading: 6 dB over normal on a 3-point average, and out of the noise floor
const RISE = 6, FLOOR = 42;

export function ToneChart({ s, initial = 'low', mode = 'machine', title }: { s: Spectra; initial?: Kind; mode?: 'machine' | 'break'; title?: string }) {
  const V = useUi().viz.tone;
  const [kind, setKind] = useState<Kind>(initial);
  const [cur, setCur] = useState<number | null>(null);
  const id = useId();
  // drawn at the width it is shown at, so the type stays the size of the page's own
  const wrap = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(300, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const base = s.base[kind], last = s.last?.[kind] ?? null;
  const n = base.length;
  const all = last ? base.concat(last) : base;
  const top = Math.ceil(Math.max(...all) / 10) * 10;
  const bot = Math.max(Math.floor(Math.min(...all) / 10) * 10, top - 70);
  const x = (i: number) => L + (i / (n - 1)) * (W - L - R);
  const y = (db: number) => T + ((top - Math.max(bot, Math.min(top, db))) / (top - bot)) * (H - T - B);
  const line = (a: number[]) => a.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const area = `${line(base)}L${x(n - 1)},${H - B}L${x(0)},${H - B}Z`;
  // runs of points where now stands RISE dB or more above normal
  const rises: [number, number][] = [];
  if (last) {
    const d = last.map((v, i) => v - base[i]);
    for (let i = 0; i < n; i++) {
      const m = (d[Math.max(0, i - 1)] + d[i] + d[Math.min(n - 1, i + 1)]) / 3;
      if (m < RISE || last[i] < top - FLOOR) continue;
      const r = rises[rises.length - 1];
      if (r && r[1] === i - 1) r[1] = i; else rises.push([i, i]);
    }
  }
  const fx = (f: number) => L + (f / s.fmax) * (W - L - R);
  const marks = (kind === 'low' ? [['1×', s.marks.x1], ['2×', s.marks.x2]] : [['1×', s.marks.x1], ['BPFO', s.marks.bpfo], ['BPFI', s.marks.bpfi]]) as [string, number][];
  const ticks = Array.from({ length: Math.floor(s.fmax / 100) + 1 }, (_, i) => i * 100);
  const dbTicks = Array.from({ length: Math.floor((top - bot) / 20) + 1 }, (_, i) => top - i * 20);
  const at = cur ?? null;
  const fmt = (v: number) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1);
  const read = at === null ? null : V.readout((at * s.df).toFixed(0), base[at].toFixed(1), last ? last[at].toFixed(1) : null, last ? `${fmt(last[at] - base[at])} dB` : null);
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setCur(Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - R)) * (n - 1)))));
  };
  const key = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      setCur((c) => Math.max(0, Math.min(n - 1, (c ?? Math.round(n / 4)) + (e.key === 'ArrowRight' ? step : -step))));
    } else if (e.key === 'Home') { e.preventDefault(); setCur(0); } else if (e.key === 'End') { e.preventDefault(); setCur(n - 1); } else if (e.key === 'Escape') setCur(null);
  };
  const names = mode === 'break' ? [V.healthy, V.now] : [V.normal, V.latest];
  return (
    <div className="tc">
      <div className="tc-head">
        {title && <h3>{title}</h3>}
        <div className="seg" role="group" aria-label={V.title}>
          <button type="button" aria-pressed={kind === 'low'} onClick={() => setKind('low')}>{V.plain}</button>
          <button type="button" aria-pressed={kind === 'env'} onClick={() => setKind('env')}>{V.env}</button>
        </div>
      </div>
      <div ref={wrap} className="tc-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="tc-svg" tabIndex={0} role="img" aria-label={`${kind === 'low' ? V.plain : V.env}. ${V.keys}`} aria-describedby={`${id}-read`}
        onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setCur(null)} onKeyDown={key} onBlur={() => setCur(null)}>
        {dbTicks.map((d) => <g key={d}><line x1={L} x2={W - R} y1={y(d)} y2={y(d)} className="tc-grid" /><text x={L - 6} y={y(d) + 3} textAnchor="end" className="tc-tick">{d}</text></g>)}
        {ticks.map((f) => <text key={f} x={fx(f)} y={H - B + 14} textAnchor="middle" className="tc-tick">{f}</text>)}
        <text x={W - R} y={H - 4} textAnchor="end" className="tc-tick">Hz</text>
        <text x={L - 6} y={T - 10} textAnchor="end" className="tc-tick">dB</text>
        {rises.map(([a, b]) => <rect key={a} x={x(a) - 1} y={T} width={Math.max(2, x(b) - x(a) + 2)} height={H - T - B} className="tc-rise" />)}
        {marks.filter(([, f]) => f < s.fmax).map(([label, f]) => (
          <g key={label}><line x1={fx(f)} x2={fx(f)} y1={T - 4} y2={H - B} className="tc-mark" /><text x={fx(f)} y={T - 8} textAnchor="middle" className="tc-mark-t">{label}</text></g>
        ))}
        <path d={area} className="tc-base-a" />
        <path d={line(base)} className="tc-base" />
        {last && <path d={line(last)} className="tc-last" />}
        {at !== null && (
          <g className="tc-cur">
            <line x1={x(at)} x2={x(at)} y1={T} y2={H - B} />
            <rect x={x(at) - 3} y={y(base[at]) - 3} width={6} height={6} className="tc-cur-b" />
            {last && <rect x={x(at) - 3.5} y={y(last[at]) - 3.5} width={7} height={7} className="tc-cur-l" />}
          </g>
        )}
      </svg>
      </div>
      <div className="tc-foot">
        <ul className="tc-key" aria-hidden="true">
          <li><i className="tc-k-base" />{names[0]}</li>
          {last && <li><i className="tc-k-last" />{names[1]}</li>}
          {rises.length > 0 && <li><i className="tc-k-rise" />{V.rise}</li>}
        </ul>
        <p id={`${id}-read`} className="tc-read mono" aria-live="polite">{read ?? ' '}</p>
      </div>
      <p className="fine">{kind === 'low' ? V.plainHint : V.envHint}</p>
    </div>
  );
}
