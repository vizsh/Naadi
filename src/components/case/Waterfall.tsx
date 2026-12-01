'use client';
// The envelope waterfall on the case file: the hero machine's envelope spectrum on every card,
// stacked from the first card (back) to the card being read (front). It follows the replay: scrub
// back and the front ridges are not yet drawn. Drag to turn it; hover for the card and frequency.
// Without WebGL it is drawn flat, as a ridgeline on paper.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Machine } from '@/lib/model/shed';
import { N_PAST, cardLabel } from '@/lib/model/core';
import { familyTones, FAMILY_NAME } from '@/lib/model/physics';
import { spectrumAt } from '@/lib/model/replay';
import { activeFault, activeSetup, setupKey } from '@/lib/model/setup';
import { useReducedMotion } from '@/lib/hooks';
import { hideTip, tipAt } from '@/lib/store';
import { pointAt, useChartKeys } from '@/lib/chart-keys';
import type { FallData, FallLabel, Waterfall as Engine } from '@/lib/case/waterfall';

const COLS = 321, DB0 = -68, DB1 = -38;

function buildData(m: Machine, rpm: number): FallData {
  const fault = activeFault();
  const rows = Array.from({ length: N_PAST }, (_, k) => {
    const c = m.cards[k];
    if (c.off) return { k, db: null, state: 'off' as const };
    const s = spectrumAt(m, k);
    // max over each 1.25 Hz column, so a narrow tone is never averaged away
    const db = new Float32Array(COLS);
    const per = (s.f.length - 1) / (COLS - 1);
    for (let i = 0; i < COLS; i++) {
      const a = Math.max(0, Math.floor((i - 0.5) * per)), b = Math.min(s.f.length - 1, Math.ceil((i + 0.5) * per));
      let v = -Infinity;
      for (let j = a; j <= b; j++) v = Math.max(v, s.now[j]);
      db[i] = v;
    }
    return { k, db, state: c.state };
  });
  const fr = rpm / 60;
  return { rows, fmax: 400, cols: COLS, db0: DB0, db1: DB1, cursors: familyTones(fault.family).map((t) => ({ hz: t.k * fr, label: t.label })) };
}

export function Waterfall({ m, k, rpm }: { m: Machine; k: number; rpm: number }) {
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const reduced = useReducedMotion();
  const key = setupKey(activeSetup());
  // rpm is the measured speed: the cursors stand where the physics puts them for this machine
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const data = useMemo(() => buildData(m, rpm), [m, rpm, key]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'flat'>('loading');
  const [labels, setLabels] = useState<FallLabel[]>([]);
  // on a phone the frequency ticks would collide with the cursor labels; the caption below gives the range
  const [narrow, setNarrow] = useState(false);
  useEffect(() => { const q = window.matchMedia('(max-width: 600px)'); const f = () => setNarrow(q.matches); f(); q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, []);

  useEffect(() => {
    let gone = false;
    (async () => {
      try {
        const { Waterfall: W } = await import('@/lib/case/waterfall');
        if (gone || !host.current) return;
        const e = new W(host.current, data, reduced);
        e.onLabels = (l) => setLabels(l);
        engine.current = e;
        setStatus('ready');
      } catch {
        if (!gone) setStatus('flat');
      }
    })();
    return () => { gone = true; engine.current?.dispose(); engine.current = null; };
  }, [data, reduced]);

  useEffect(() => { if (status === 'ready') engine.current?.setK(k); }, [k, status]);

  const move = (e: React.PointerEvent) => {
    if (e.buttons) return hideTip();
    const h = engine.current?.pick(e.clientX, e.clientY);
    if (!h) return hideTip();
    const near = data.cursors.reduce<{ hz: number; label: string } | null>((a, c) => (Math.abs(c.hz - h.hz) < 4 && (!a || Math.abs(c.hz - h.hz) < Math.abs(a.hz - h.hz)) ? c : a), null);
    tipAt(e, `Card ${h.k + 1} · ${cardLabel(h.k)}`, [`${h.hz.toFixed(1)} Hz${h.db !== null ? ` · ${h.db.toFixed(1)} dB` : ''}`, ...(near ? [`On the ${near.label} cursor (${near.hz.toFixed(1)} Hz)`] : [])]);
  };

  const fam = FAMILY_NAME[activeFault().family];
  const shown = Math.min(k + 1, N_PAST);
  // the keyboard reads the sheet without the 3D pick: left and right walk the frequency,
  // up and down step back and forward through the cards
  const card = useRef<number | null>(null);
  const read = (col: number, el: HTMLDivElement) => {
    const kk = Math.max(0, Math.min(shown - 1, card.current ?? shown - 1));
    card.current = kk;
    const hz = (col / (data.cols - 1)) * data.fmax;
    const row = data.rows[kk];
    const near = data.cursors.find((c) => Math.abs(c.hz - hz) < 4);
    const w = el.getBoundingClientRect().width;
    tipAt(pointAt(el, 24 + (col / (data.cols - 1)) * (w - 48), 40), `Card ${kk + 1} · ${cardLabel(kk)}`,
      [row.db ? `${hz.toFixed(1)} Hz · ${row.db[col].toFixed(1)} dB` : `${hz.toFixed(1)} Hz · machine off`, ...(near ? [`On the ${near.label} cursor (${near.hz.toFixed(1)} Hz)`] : [])]);
  };
  const col = useRef(0);
  const keys = useChartKeys<HTMLDivElement>({
    label: `Envelope spectra of cards 1 to ${shown}, stacked from the back. ${fam} rises toward the front`,
    count: data.cols,
    start: Math.round(((data.cursors[0]?.hz ?? data.fmax / 2) / data.fmax) * (data.cols - 1)),
    show: (i, el) => { col.current = i; read(i, el); },
    vertical: (d, el) => { card.current = (card.current ?? shown - 1) + d; read(col.current, el); },
  });
  return (
    <>
      <div className="fall-stage">
        <div ref={host} className="fall-canvas" onPointerMove={move} onPointerDown={move} onPointerLeave={hideTip} {...keys} />
        {status === 'ready' && labels.filter((l) => l.visible && !(l.tick && narrow)).map((l) => (
          <span key={l.label} className={l.tick ? 'fall-tick' : 'fall-cursor'} style={{ left: l.x, top: l.y }}>{l.label}</span>
        ))}
        {status === 'loading' && <p className="fall-note" role="status">Drawing {N_PAST} spectra…</p>}
        {status === 'flat' && <FlatFall data={data} k={k} />}
        {status === 'ready' && <button type="button" className="btn-quiet fall-home" onClick={() => engine.current?.home()}>Reset view</button>}
      </div>
      <div className="fall-axes" aria-hidden="true">
        <span>Back: card 1, {cardLabel(0)}</span>
        <span>Across: 0 to 400 Hz</span>
        <span>Front: card {shown}, {cardLabel(Math.min(k, N_PAST - 1))}</span>
      </div>
    </>
  );
}

/** Without WebGL: the same spectra as a flat ridgeline, oldest at the top. */
function FlatFall({ data, k }: { data: FallData; k: number }) {
  const W = 800, rowH = 7, amp = 46, top = amp + 6;
  const rows = data.rows.filter((r) => r.k <= k);
  const H = top + rows.length * rowH + 12;
  const X = (i: number) => 20 + (i / (data.cols - 1)) * (W - 40);
  return (
    <svg className="fall-flat" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Envelope spectra stacked as a flat ridgeline">
      {data.cursors.filter((c) => c.hz <= data.fmax).map((c) => (
        <line key={c.label} x1={20 + (c.hz / data.fmax) * (W - 40)} x2={20 + (c.hz / data.fmax) * (W - 40)} y1={8} y2={H - 6} stroke="var(--act)" strokeDasharray="3 3" strokeWidth="1" />
      ))}
      {rows.map((r, j) => {
        const base = top + j * rowH;
        if (!r.db) return <line key={r.k} x1={20} x2={W - 20} y1={base} y2={base} stroke="#b8bdb5" strokeDasharray="2 3" />;
        let d = `M20 ${base}`;
        for (let i = 0; i < data.cols; i++) d += `L${X(i).toFixed(1)} ${(base - Math.max(0, Math.min(1, (r.db[i] - data.db0) / (data.db1 - data.db0))) * amp).toFixed(1)}`;
        d += `L${W - 20} ${base}Z`;
        return <path key={r.k} d={d} fill="var(--paper-hi)" stroke={r.k === k ? 'var(--act)' : 'var(--ink)'} strokeOpacity={r.k === k ? 1 : 0.55} strokeWidth="1" />;
      })}
    </svg>
  );
}
