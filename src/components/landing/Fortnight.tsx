'use client';
// "The same fortnight, twice", as an instrument. Once it is half on screen, the hero's cards run
// past a playhead: above, the fortnight as it goes without NAADI (nothing on record until the
// bearing seizes at the forecast's P50); below, with it (the real cards, the first warning, the
// repair in the chosen window). Each readout lands as the playhead reaches its moment, and the sum
// underneath is the model's own, part by part (lib/model/decide.ts). Without script, or with
// reduced motion, it shows the finished fortnight.
import { useEffect, useRef, useState } from 'react';
import { getModel } from '@/lib/model';
import { cardLabel, inr, N_PAST } from '@/lib/model/core';
import { COST } from '@/lib/model/decide';
import { activeShed } from '@/lib/model/setup';
import { avertedOf, factsOf, momentCard, traceFor } from '@/lib/demo/scenarios';
import { Lanes, stripEnd } from '@/components/scenario/Cards';
import { Count } from '@/components/shell/Count';
import { Icon } from '@/components/shell/Icons';
import { useReducedMotion } from '@/lib/hooks';
import { useUi } from '@/lib/ui-text';

const RUN_MS = 5600;

export function Fortnight() {
  const L = useUi().landing, S = useUi().scen, X = S.ld;
  const m = getModel();
  const F = factsOf(m), A = avertedOf(m);
  const shed = activeShed();
  const end = stripEnd(m);
  const fail = F.r ? N_PAST - 1 + Math.round(F.r.p50 * 4) : end;
  const win = momentCard(m, 'window');
  const alarm = F.alarm ?? 0;
  const reduced = useReducedMotion();
  // the finished fortnight is what the page shows before any script runs
  const [t, setT] = useState(end);
  const root = useRef<HTMLDivElement>(null);
  const play = useRef<() => void>(() => {});

  useEffect(() => {
    const el = root.current;
    if (!el || reduced) return;
    let raf = 0, started = false;
    play.current = () => {
      cancelAnimationFrame(raf);
      const t0 = performance.now();
      const tick = (now: number) => {
        const p = Math.min(1, (now - t0) / RUN_MS);
        setT(Math.round(p * end));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      if (started) return;
      if (e.intersectionRatio >= 0.4) { started = true; play.current(); }
      else if (e.boundingClientRect.top > 0) setT(0); // still below: wait for it, empty
    }, { threshold: [0, 0.4] });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [end, reduced]);

  const k = Math.max(0, Math.min(t, end - 1));
  const done = t >= end;
  const at = (c: number) => t >= c;
  const reads: [string, React.ReactNode, React.ReactNode, number, number][] = [
    [L.rows[0], <Count key="a" value={A.total.without} format={inr} />, <Count key="b" value={A.total.with} format={inr} />, fail, end],
    [L.rows[1], `${COST.downtimeH} h`, `${F.lostH} h`, fail, win],
    [L.rows[2], L.none, F.warn ? L.days(Math.round(F.warn)) : '—', fail, alarm],
  ];
  const noun = shed.noun;
  const formula = traceFor('windows', m)?.formula;

  return (
    <div className={`ldf${done ? ' is-done' : ''}`} ref={root}>
      <div className="ldf-top">
        <p className="ldf-clock mono" aria-hidden="true"><b>{X.fortClock} {String(k + 1).padStart(2, '0')}</b> · {cardLabel(k)}{k >= N_PAST ? ' · +' : ''}</p>
        <p className="ldf-who">{F.hero} · {shed.place}</p>
        {!reduced && <button type="button" className="btn" onClick={() => play.current()}><Icon name="left" />{X.fortReplay}</button>}
      </div>

      <Lanes m={m} t={t} end={end} />

      <div className="ldf-reads">
        {reads.map(([label, a, b, ka, kb]) => (
          <div key={label} className="ldf-read">
            <span className="ldf-read-k">{label}</span>
            <span className={`ldf-a${at(ka) ? ' is-in' : ''}`}><em>{L.without}</em><b className="mono">{at(ka) ? a : '—'}</b></span>
            <span className={`ldf-b${at(kb) ? ' is-in' : ''}`}><em>{L.with}</em><b className="mono">{at(kb) ? b : '—'}</b></span>
          </div>
        ))}
      </div>

      <p className={`ldf-saved${done ? ' is-in' : ''}`}>
        <span>{L.saved}</span>
        <strong className="mono">{done ? <Count value={A.total.saved} format={inr} /> : '₹0'}</strong>
      </p>

      <details className="ldf-sum">
        <summary><Icon name="right" />{X.fortSum}</summary>
        <div className="ldf-sum-grid">
          <div>
            <h3>{S.without}</h3>
            <dl>
            {A.without.map((p) => (
              <div key={p.k}>
                <dt>{p.k === 'downtime' ? S.parts.downtime(p.h!, noun, inr(p.perH!)) : p.k === 'part' ? S.parts.part(p.premium!) : p.k === 'callout' ? S.parts.callout : S.parts.secondary(p.p!, inr(p.of!))}</dt>
                <dd>{inr(p.v)}</dd>
              </div>
            ))}
            <div className="is-total"><dt>{S.total}</dt><dd>{inr(A.total.without)}</dd></div>
            </dl>
          </div>
          <div>
            <h3>{S.with} · {F.best.when}</h3>
            <dl>
            {A.with.map((p) => (
              <div key={p.k}>
                <dt>{p.k === 'planned' ? S.parts.planned(inr(p.part!), inr(p.labour!)) : p.k === 'lost' ? S.parts.lost(p.h!) : S.parts.risk(`${(p.F! * 100).toFixed(1)}%`)}</dt>
                <dd>{inr(p.v)}</dd>
              </div>
            ))}
            <div className="is-total"><dt>{S.total}</dt><dd>{inr(A.total.with)}</dd></div>
            </dl>
          </div>
          {formula && <p className="ldf-formula">{formula}</p>}
        </div>
      </details>
    </div>
  );
}
