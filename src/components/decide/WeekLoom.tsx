'use client';
// The week loom (docs/23 §2): the next twelve days as cloth, and the forecast as threads through
// it. Shifts are dense weave, the Sunday off is loose, a scheduled power cut is a gap. Forty of the
// 2,000 futures NAADI simulates run as thin ink threads (rul's opt-in `paths`, the same draws as
// the forecast), slate while inside normal, amber past watch, vermilion past act, knotted where
// they break down. Drag the repair card: threads that break down before it stay dark; the rest
// turn back to slate after it. The readouts are expectedCostAt, the same terms as costs(), and at
// the four priced windows they are the decision panel's own numbers. Approve still books the
// agents' priced window; this panel compares, it decides nothing.
import { useRef, useState } from 'react';
import { getModel } from '@/lib/model';
import { ACT_AT, WATCH_AT, inr, pct, weekday, monthName } from '@/lib/model/core';
import { forecast } from '@/lib/model/shed';
import { BASE_SCENARIO, pathAt } from '@/lib/model/decide';
import { NOW_MS, expectedCostAt, slotAt, type Slot } from '@/lib/model/calendar';
import { heroName } from '@/lib/model/setup';
import { ist } from '@/lib/model/core';
import { useUi } from '@/lib/ui-text';

const DAYS = 12, HOURS = DAYS * 24;
const W = 924, H = 330, M = { l: 52, r: 16, t: 30, b: 70 };
const PW = W - M.l - M.r, PH = H - M.t - M.b;
const SLATE = '#56626C', AMBER = '#D99A00', VERM = '#C8372A';
const SNAP_H = 3;

const x = (t: number) => M.l + (t / DAYS) * PW;
const tOf = (px: number) => Math.max(0, Math.min(DAYS, ((px - M.l) / PW) * DAYS));
const label = (t: number) => { const ms = NOW_MS + t * 864e5, p = ist(ms); return `${weekday(ms)} ${p.day} ${monthName(ms)}, ${String(p.h).padStart(2, '0')}:${String(p.mi).padStart(2, '0')}`; };

export function WeekLoom({ compact = false }: { compact?: boolean }) {
  const T = useUi().loom;
  const model = getModel();
  const L = model.loom;
  // the same forecast the model made, with forty of its futures kept whole
  const fc = L.ph ? forecast(L.cards, L.ph, { paths: 40 }) : null;
  const r = fc?.rul;
  const sc = BASE_SCENARIO;
  const windows = model.cost.windows.filter((w) => w.t !== Infinity);
  const [tr, setTr] = useState(() => (model.cost.best.t === Infinity ? 0.02 : model.cost.best.t));
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef(false);

  // the cloth: runs of the same slot, hour by hour
  const runs: { a: number; b: number; s: Slot }[] = [];
  for (let h = 0; h < HOURS; h++) {
    const s = slotAt((h + 0.5) / 24, sc);
    const last = runs[runs.length - 1];
    if (last && last.s === s) last.b = h + 1; else runs.push({ a: h, b: h + 1, s });
  }
  if (!r?.paths || model.quiet) return <p className="fine">{T.noForecast}</p>;

  const dMin = Math.min(0.06, r.dNow * 0.8);
  const y = (d: number) => M.t + PH - (Math.log(Math.max(dMin, Math.min(1, d)) / dMin) / Math.log(1 / dMin)) * PH;
  const colour = (d: number) => (d >= ACT_AT ? VERM : d >= WATCH_AT ? AMBER : SLATE);

  // snap to the priced windows (and so to the cut gap, where Thursday's window sits)
  const snap = (t: number) => {
    const near = windows.find((w) => Math.abs(w.t - t) * 24 <= SNAP_H);
    return near ? near.t : Math.round(t * 24) / 24;
  };
  const at = expectedCostAt(r, tr, sc);
  const win = windows.find((w) => Math.abs(w.t - tr) < 1e-9);
  const when = win ? win.when : label(tr);
  const broke = r.paths.filter((p) => p.t < tr).length;

  const move = (clientX: number) => {
    const el = svg.current;
    if (!el) return;
    const b = el.getBoundingClientRect();
    setTr(snap(tOf(((clientX - b.left) / b.width) * W)));
  };
  const key = (e: React.KeyboardEvent) => {
    const step = (e.shiftKey ? 24 : 1) / 24;
    let t = tr;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') t = tr + step;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') t = tr - step;
    else if (e.key === 'Home') t = 0.02;
    else if (e.key === 'End') t = DAYS;
    else return;
    e.preventDefault();
    setTr(snap(Math.max(0.02, Math.min(DAYS, t))));
  };

  // a thread: its future up to where it breaks down or the repair, coloured by how far it has worn
  const thread = (p: (typeof r.paths)[number], i: number) => {
    const end = Math.min(p.t, DAYS, tr);
    const segs: { c: string; pts: string[] }[] = [];
    for (let h = 0; h <= end * 24 + 1e-9; h += 2) {
      const t = Math.min(h / 24, end), d = pathAt(p, t), c = colour(d);
      const pt = `${x(t).toFixed(1)},${y(d).toFixed(1)}`;
      const last = segs[segs.length - 1];
      if (last && last.c === c) last.pts.push(pt); else segs.push({ c, pts: last ? [last.pts[last.pts.length - 1], pt] : [pt] });
    }
    const fails = p.t < tr && p.t <= DAYS;
    return (
      <g key={i}>
        {segs.map((s, k) => <polyline key={k} points={s.pts.join(' ')} fill="none" stroke={s.c} strokeWidth="1" opacity={fails ? 0.85 : 0.6} />)}
        {fails && <circle cx={x(p.t)} cy={y(1)} r="2.6" fill={VERM} />}
        {/* repaired in time: a new bearing, back inside normal for the rest of the week */}
        {!fails && tr < DAYS && <path d={`M${x(tr)} ${y(dMin * 1.1)}H${x(DAYS)}`} stroke={SLATE} strokeWidth="1" opacity="0.18" />}
      </g>
    );
  };

  const days = Array.from({ length: DAYS + 1 }, (_, k) => 0.5 + k).filter((t) => t <= DAYS);
  return (
    <div className={`loom${compact ? ' loom--compact' : ''}`}>
      {!compact && <p className="sub">{T.sub(heroName(), r.paths.length)}</p>}
      <div className="loom-scroll">
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="loom-svg" aria-labelledby="loom-cap"
          onPointerDown={(e) => { drag.current = true; (e.currentTarget as Element).setPointerCapture(e.pointerId); move(e.clientX); }}
          onPointerMove={(e) => { if (drag.current) move(e.clientX); }}
          onPointerUp={() => { drag.current = false; }} onPointerCancel={() => { drag.current = false; }}>
          <title id="loom-cap">{T.title}</title>
          <defs>
            <pattern id="weave-dense" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 2h4M2 0v4" stroke="rgba(64,108,98,.22)" strokeWidth="1" /></pattern>
            <pattern id="weave-loose" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M0 5h10M5 0v10" stroke="rgba(64,108,98,.18)" strokeWidth="1" /></pattern>
          </defs>
          {runs.map((u, k) => (
            <g key={k}>
              {u.s !== 'cut' && <rect x={x(u.a / 24)} y={M.t} width={x(u.b / 24) - x(u.a / 24)} height={PH} fill={u.s === 'work' ? 'url(#weave-dense)' : 'url(#weave-loose)'} />}
              {u.s === 'cut' && <rect x={x(u.a / 24)} y={M.t} width={x(u.b / 24) - x(u.a / 24)} height={PH} fill="var(--paper-hi)" stroke="var(--ink)" strokeDasharray="3 3" strokeWidth="1" />}
            </g>
          ))}
          {/* midnight lines and day labels */}
          {days.map((t) => <path key={t} d={`M${x(t)} ${M.t}V${M.t + PH}`} stroke="rgba(64,108,98,.35)" />)}
          {Array.from({ length: DAYS }, (_, k) => k).map((k) => { const ms = NOW_MS + (k + 1) * 864e5; return <text key={k} x={x(k + 0.5) + 3} y={M.t - 10} className="t-num">{weekday(ms)} {ist(ms).day}</text>; })}
          {/* the levels: watch, act, and the failure level at the top */}
          {([[WATCH_AT, AMBER], [ACT_AT, VERM], [1, 'var(--ink)']] as const).map(([d, c]) => <path key={d} d={`M${M.l} ${y(d)}H${M.l + PW}`} stroke={c} strokeDasharray="4 3" strokeWidth="1" />)}
          <text x={M.l - 6} y={y(1) + 4} className="t-num" textAnchor="end">1.0</text>
          <text x={M.l - 6} y={y(ACT_AT) + 4} className="t-num" textAnchor="end">{ACT_AT}</text>
          <text x={M.l - 6} y={y(WATCH_AT) + 4} className="t-num" textAnchor="end">{WATCH_AT}</text>
          {r.paths.map(thread)}
          {/* the priced windows, as ticks under the cloth */}
          {windows.map((w) => <path key={w.id} d={`M${x(w.t)} ${M.t + PH}v8`} stroke="var(--ink)" strokeWidth="1.5" />)}
          {/* the repair card: a punched card on its own track, a slider for the keyboard */}
          <g className="loom-card" transform={`translate(${x(tr)} 0)`} tabIndex={0} role="slider" aria-label={T.slider}
            aria-valuemin={0} aria-valuemax={HOURS} aria-valuenow={Math.round(tr * 24)} aria-valuetext={T.live(when, pct(at.F), inr(at.E), T.hours(at.lostH))} onKeyDown={key}>
            <path d={`M0 ${M.t - 4}V${M.t + PH}`} stroke="var(--ink)" strokeWidth="1.5" />
            <rect x="-14" y={M.t + PH + 10} width="28" height="34" fill="var(--paper-hi)" stroke="var(--ink)" strokeWidth="1.5" />
            <circle cx="0" cy={M.t + PH + 21} r="3.2" fill="var(--ink)" />
            <text x="0" y={M.t + PH + 60} textAnchor="middle" className="t-cap">{T.card}</text>
            {/* a generous hit area for a thumb */}
            <rect x="-32" y={M.t} width="64" height={PH + 60} fill="transparent" />
          </g>
        </svg>
      </div>
      <dl className="loom-read" aria-live="polite">
        <div><dt>{T.card}</dt><dd data-loom="when">{when}</dd></div>
        <div><dt>{T.risk}</dt><dd className="loom-num" data-loom="risk">{pct(at.F)}</dd></div>
        <div><dt>{T.cost}</dt><dd className="loom-num" data-loom="cost">{inr(at.E)}</dd></div>
        <div><dt>{T.lost}</dt><dd className="loom-num" data-loom="lost">{T.hours(at.lostH)}</dd></div>
      </dl>
      <p className="fine">{T.sample(broke, r.paths.length)}{!at.feasible ? ` · ${T.part(at.c.partReadyIn)}` : ''}</p>
      <p className="fine">{T.books(model.cost.best.when)}</p>
      {!compact && (
        <ul className="legend loom-legend">
          <li><svg className="sw" viewBox="0 0 10 10"><rect width="10" height="10" fill="url(#weave-dense)" stroke="rgba(64,108,98,.3)" /></svg>{T.legend.work}</li>
          <li><svg className="sw" viewBox="0 0 10 10"><rect width="10" height="10" fill="url(#weave-loose)" stroke="rgba(64,108,98,.3)" /></svg>{T.legend.sunday}</li>
          <li><svg className="sw" viewBox="0 0 10 10"><rect x=".5" y=".5" width="9" height="9" fill="none" stroke="#17191C" strokeDasharray="2 2" /></svg>{T.legend.cut}</li>
          <li><svg className="sw-line" viewBox="0 0 18 10"><path d="M0 5h18" stroke={SLATE} /></svg>{T.legend.thread}</li>
          <li><svg className="sw" viewBox="0 0 10 10"><circle cx="5" cy="5" r="2.6" fill={VERM} /></svg>{T.legend.knot}</li>
        </ul>
      )}
    </div>
  );
}
