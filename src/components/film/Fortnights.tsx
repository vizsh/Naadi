'use client';
// Two fortnights, side by side (docs/31 A, F): the same shed on one clock, twice. On the left
// nobody hears the new knock, the hero shakes, seizes and the shed waits; on the right NAADI
// punches the hole, the owner approves on the phone and the repair lands in the best window.
// A meter under each half counts hours stopped and rupees; both freeze at the end. Every number
// is the model's (costs(), the forecast's median); the breakdown scene is staged and says so.
// `?only=without|with` plays one side (the simulator's "live with it"); `?loop=1` loops it.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { ShedEngine } from '@/lib/twin/engine';
import { getModel } from '@/lib/model';
import { inr, N_PAST } from '@/lib/model/core';
import { COST, NOTE_K } from '@/lib/model/decide';
import { activeFault, activeShed, heroId, heroName } from '@/lib/model/setup';
import { familyOf } from '@/lib/twin/family';
import { useReducedMotion } from '@/lib/hooks';
import { lowEnd } from '@/lib/device';
import { useUi } from '@/lib/ui-text';
import { useNaadi } from '@/lib/store';
import { Count } from '@/components/shell/Count';
import { Icon } from '@/components/shell/Icons';

type Side = 'without' | 'with';
// the clock, in seconds: 45 in all
const T_INTRO = 3, T_FORT = 20, T_AFTER = 13, T_END = 9;
const TOTAL = T_INTRO + T_FORT + T_AFTER + T_END;
const clamp = (x: number) => Math.max(0, Math.min(1, x));

export function Fortnights({ only, loop }: { only: Side | null; loop: boolean }) {
  const T = useUi().film;
  const lang = useNaadi((s) => s.lang);
  const reduced = useReducedMotion();
  const m = getModel();
  const L = m.loom, r = L.rul;
  const hero = heroId(), name = heroName(lang);
  const best = m.cost.best;
  const p50 = r ? r.p50 : 0;
  const span = Math.max(p50, best.t) * 1.15 || 1;
  const alarm = L.ph?.alarm ?? N_PAST - 8;
  const warnDays = r && L.ph ? Math.round((N_PAST - 1 - L.ph.alarm) / 4 + r.p50) : null;
  const sides: Side[] = only ? [only] : ['without', 'with'];

  const hosts = useRef<Record<Side, HTMLDivElement | null>>({ without: null, with: null });
  const engines = useRef<Partial<Record<Side, ShedEngine>>>({});
  const fired = useRef(new Set<string>());
  const [t, setT] = useState(0);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [run, setRun] = useState(0);

  // one engine per side; three.js loads on demand
  useEffect(() => {
    let gone = false;
    const made: ShedEngine[] = [];
    (async () => {
      const { ShedEngine } = await import('@/lib/twin/engine');
      if (gone) return;
      const light = lowEnd() || window.innerWidth < 900;
      for (const s of sides) {
        const host = hosts.current[s];
        if (!host) continue;
        const e = new ShedEngine(host, { machines: m.machines, quality: light ? 'low' : 'high', reducedMotion: reduced, onSelect: () => {}, onHover: () => {} });
        engines.current[s] = e;
        made.push(e);
      }
      setReady(true);
    })().catch((err) => console.error('3D shed unavailable:', err));
    return () => { gone = true; made.forEach((e) => e.dispose()); engines.current = {}; };
    // built once per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the clock; every scene change is fired once, from inside the frame callback
  useEffect(() => {
    if (!ready || paused) return;
    let raf = 0;
    const t0 = performance.now() - t * 1000;
    const each = (f: (e: ShedEngine, s: Side) => void) => { for (const s of sides) { const e = engines.current[s]; if (e) f(e, s); } };
    const once = (key: string, f: () => void) => { if (!fired.current.has(key)) { fired.current.add(key); f(); } };
    const fam = familyOf(m.byId[hero]);
    const tick = (now: number) => {
      const tt = (now - t0) / 1000;
      once('start', () => each((e) => { e.start(); e.inspect(null); e.setMotion(null); e.setIndex(0); e.view('looms', true); }));
      if (tt > 0.8) once('focus', () => each((e) => e.select(hero, true)));
      const u = clamp((tt - T_INTRO) / T_FORT);
      const card = Math.round(u * (N_PAST - 1));
      each((e) => e.setIndex(card));
      const v = clamp((tt - T_INTRO - T_FORT) / T_AFTER);
      const dAfter = v * span;
      const left = engines.current.without, right = engines.current.with;
      if (left && r) {
        if (dAfter >= p50 * 0.5) once('L-inspect', () => left.inspect(hero));
        if (dAfter >= p50 * 0.5 && dAfter < p50) left.setMotion({ family: fam, sev: 0.35 + 0.65 * clamp((dAfter - p50 * 0.5) / (p50 * 0.5)) });
        if (dAfter >= p50) once('L-seize', () => { left.setMotion(null); window.setTimeout(() => left.stop(), 120); });
      }
      if (right && r) {
        if (dAfter >= best.t) once('R-fix', () => { right.inspect(hero); window.setTimeout(() => right.explode(true), 900); });
        if (dAfter >= best.t + span * 0.22) once('R-run', () => { right.explode(false); window.setTimeout(() => { right.inspect(null); right.select(hero, true); }, 700); });
      }
      setT(tt);
      if (tt >= TOTAL) {
        if (loop) { fired.current.clear(); window.setTimeout(() => setRun((n) => n + 1), 2500); }
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // the clock restarts on play again; t is read once, to resume after a pause
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, paused, run]);

  const again = () => { fired.current.clear(); setT(0); setPaused(false); setRun((n) => n + 1); };

  // where the story stands, from the clock
  const u = clamp((t - T_INTRO) / T_FORT);
  const card = Math.round(u * (N_PAST - 1));
  const v = clamp((t - T_INTRO - T_FORT) / T_AFTER);
  const dAfter = v * span;
  const day = t < T_INTRO + T_FORT ? Math.floor(card / 4) + 1 : 14 + Math.ceil(dAfter);
  const ended = t >= T_INTRO + T_FORT + T_AFTER;
  const seized = !!r && dAfter >= p50;
  const fixed = !!r && dAfter >= best.t;
  // the message carries the forecast as of the last card, so it arrives on the fortnight's last day
  const phoneAt = N_PAST - 4;
  const showPhone = !!r && card >= phoneAt && !fixed && t >= T_INTRO;
  const approvedNow = showPhone && t >= T_INTRO + (phoneAt / (N_PAST - 1)) * T_FORT + 1.8;
  const who = activeShed().note.who;
  const fault = activeFault().label;

  const caption = (s: Side): string => {
    if (t < T_INTRO) return T.quiet;
    if (t < T_INTRO + T_FORT) {
      if (card >= NOTE_K) return s === 'with' ? T.noteR(who) : T.noteL(who);
      if (r && card >= alarm) return s === 'with' ? T.holeR(alarm + 1) : T.holeL;
      return T.quiet;
    }
    if (s === 'without') return seized ? T.downL(COST.downtimeH) : dAfter >= p50 * 0.5 ? T.shakeL : T.quiet;
    if (fixed) return dAfter >= best.t + span * 0.22 ? T.runsR : T.fixR('Ramesh Patil', best.when);
    return T.approved;
  };
  const hours = (s: Side) => (s === 'without' ? (seized ? COST.downtimeH : 0) : fixed ? best.lostH : 0);
  const cost = (s: Side) => (s === 'without' ? (seized ? m.cost.unplanned : 0) : fixed ? best.E : 0);

  return (
    <section className={`f2${only ? ' is-one' : ''}${ended ? ' is-ended' : ''}`} aria-label={T.title}>
      <header className="f2-top">
        <Link href="/" className="f2-brand"><span lang="hi">नाडी</span> NAADI</Link>
        <p className="f2-title">{T.title}</p>
        <p className="f2-day mono" aria-live="off">{T.day(day)}</p>
      </header>
      <div className="f2-sides">
        {sides.map((s) => (
          <div key={s} className={`f2-side is-${s}${s === 'without' && seized ? ' is-down' : ''}`}>
            <div className="f2-canvas" ref={(el) => { hosts.current[s] = el; }} />
            <div className="f2-label"><b>{s === 'without' ? T.without : T.with}</b></div>
            <div className="f2-meter" role="group" aria-label={s === 'without' ? T.without : T.with}>
              <div><span>{T.lost}</span><b className="mono"><Count value={hours(s)} format={(x) => `${Math.round(x)} h`} /></b></div>
              <div><span>{T.cost}</span><b className="mono"><Count value={cost(s)} format={inr} /></b></div>
            </div>
            {s === 'without' && seized && <p className="f2-stamp">{T.seized(name)}</p>}
            {s === 'with' && showPhone && (
              <div className="f2-phone" aria-label={T.phoneFrom}>
                <p className="f2-phone-from"><Icon name="phone" /> {T.phoneFrom}</p>
                <p className="f2-phone-msg">{T.phoneMsg(fault, r ? r.p50.toFixed(0) : '—', best.when, inr(best.E))}</p>
                <p className={`f2-phone-btn${approvedNow ? ' is-on' : ''}`}>{approvedNow ? <><Icon name="check" /> {T.approved}</> : T.approve}</p>
              </div>
            )}
            <p className="f2-cap">{caption(s)}</p>
          </div>
        ))}
      </div>
      {ended && (
        <div className="f2-end" role="dialog" aria-label={T.endH}>
          <p className="f2-end-h">{T.endH}</p>
          {!only && (
            <div className="f2-end-row">
              <div><span>{T.without}</span><strong className="mono">{inr(m.cost.unplanned)}</strong><small>{COST.downtimeH} h</small></div>
              <div className="is-with"><span>{T.with}</span><strong className="mono">{inr(best.E)}</strong><small>{best.lostH} h</small></div>
            </div>
          )}
          <p className="f2-saved"><span>{T.saved}</span> <strong className="mono">{inr(m.cost.saving)}</strong>{warnDays ? <> · {T.warned(warnDays)}</> : null}</p>
          <div className="f2-actions">
            <button type="button" className="btn" onClick={again}>{T.again}</button>
            <Link className="btn primary" href="/floor">{T.open}</Link>
          </div>
        </div>
      )}
      <footer className="f2-foot">
        <p className="fine">{T.staged}</p>
        {!ended && <button type="button" className="btn-quiet" onClick={() => setPaused((p) => !p)}>{paused ? '▶' : 'II'}</button>}
      </footer>
    </section>
  );
}
