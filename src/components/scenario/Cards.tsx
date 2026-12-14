'use client';
// The scenario's full-screen moments: the opening (who, where, what is listening), the act cards
// (the hero's real fortnight of cards with the act's moment marked on it), and the ending, which
// lays the same fortnight out twice, without and with NAADI, and adds up what was averted from the
// model's own cost parts. Everything is read from the model for the scenario's setup.
import { useEffect, useMemo, useRef, useState } from 'react';
import { getModel, type NaadiModel } from '@/lib/model';
import { inr, N_PAST, cardLabel } from '@/lib/model/core';
import { activeSetup, activeShed, activeKit, POWER_LABEL, ORDERS } from '@/lib/model/setup';
import { buildCluster } from '@/lib/cluster';
import { procedureFor } from '@/lib/repair/procedures';
import { activeBearing } from '@/lib/model/setup';
import { SCENARIOS, SCEN_IDS, avertedOf, factsOf, momentCard, type Moment, type ScenId } from '@/lib/demo/scenarios';
import { Count } from '@/components/shell/Count';
import { Icon, StatusIcon } from '@/components/shell/Icons';
import { useUi } from '@/lib/ui-text';
import { useT } from '@/lib/i18n';
import { MachineArt } from './drawings';

const STAMP = 'Tue 17 Nov 2026 · 12:00 IST';

/** The hero's cards as a strip: the past as punched, the future as blank dashed cards, with one
 *  moment marked. Cells index in one after another, like a card reader. */
export function Strip({ m, at, end, label, reduced, className = '' }: { m: NaadiModel; at: number; end: number; label?: string; reduced: boolean; className?: string }) {
  const W = 1000, cw = W / end, H = 36;
  const cards = m.loom.cards;
  const x = ((at + 0.5) / end) * 100;
  return (
    <div className={`sc-strip-wrap${reduced ? ' is-still' : ''} ${className}`}>
    <svg className="sc-strip" viewBox={`0 -26 ${W} ${H + 34}`} aria-hidden="true">
      {Array.from({ length: end }, (_, k) => {
        const c = cards[k];
        const x = k * cw + 0.8, w = Math.max(1, cw - 1.6);
        const cls = !c ? 'is-future' : c.off ? 'is-off' : c.state === 'act' ? 'is-act' : c.state === 'watch' ? 'is-watch' : c.n ? 'is-hole' : '';
        return <rect key={k} className={`sc-cell ${cls}`} x={x} y={0} width={w} height={H} style={{ '--i': Math.min(k, at + 4) } as React.CSSProperties} />;
      })}
      <line className="sc-now" x1={N_PAST * cw} x2={N_PAST * cw} y1={-6} y2={H + 6} />
      <g className="sc-mark" style={{ '--i': Math.min(at + 5, end) } as React.CSSProperties}>
        <line x1={(at + 0.5) * cw} x2={(at + 0.5) * cw} y1={-14} y2={H + 10} />
        <path d={`M${(at + 0.5) * cw - 6} -22 h12 l-6 8 z`} />
      </g>
    </svg>
    {label && <span className={`sc-strip-label mono${x > 72 ? ' is-r' : x < 18 ? ' is-l' : ''}`} style={{ left: `${x}%` }}>{label}</span>}
    </div>
  );
}

/** How far a strip runs: past the act's moment, the repair window and the expected failure. */
export function stripEnd(m: NaadiModel) {
  const r = m.loom.rul;
  const fail = r ? N_PAST - 1 + Math.round(r.p50 * 4) : N_PAST;
  const win = momentCard(m, 'window');
  return Math.min(N_PAST + 40, Math.max(fail, win, N_PAST) + 4);
}

/** "Mon 9 Nov · 06:00" for a moment on the clock; the window says its own name. */
function whenOf(m: NaadiModel, at: Moment) {
  if (at === 'window') return m.cost.best.when.replace('Today, stop the', 'Today · stop the');
  if (at === 'now') return 'Tue 17 Nov, 12:00 · now';
  return cardLabel(momentCard(m, at)).replace(/–.*$/, '');
}

export function IntroCard({ id, reduced }: { id: ScenId; reduced: boolean }) {
  const S = useUi().scen;
  const sc = SCENARIOS[id];
  const F = factsOf(getModel());
  const shed = activeShed(), kit = activeKit(), setup = activeSetup();
  const nameplate = shed.machines.find((x) => x.id === F.heroId)?.nameplate ?? '';
  return (
    <div className={`sc-intro${reduced ? ' is-still' : ''}`} role="dialog" aria-label={S.titles[id]}>
      <div className="sc-intro-grid">
        <div className="sc-intro-text">
          <h2>{S.titles[id]}</h2>
          <p className="sc-logline">{S.loglines[id]}</p>
          <dl className="sc-cast">
            <div><dt>{S.cast.owner}</dt><dd>{sc.owner} <em>demo</em></dd></div>
            <div><dt>{S.cast.place}</dt><dd>{shed.place}</dd></div>
            <div><dt>{S.cast.machine}</dt><dd>{F.hero}<span className="mono" title={nameplate}>{nameplate}</span></dd></div>
            <div><dt>{S.cast.listening}</dt><dd>{kit.label}{kit.missing.length ? <span className="mono"> · {kit.missing.join(', ')} unheard</span> : null}</dd></div>
            <div><dt>{S.cast.power}</dt><dd>{POWER_LABEL[setup.power]}</dd></div>
            <div><dt>{S.cast.orders}</dt><dd>{ORDERS[setup.orders].label}</dd></div>
          </dl>
          <p className="sc-slate mono">{S.scenario(sc.n, SCEN_IDS.length)} · {F.town} · {STAMP}</p>
        </div>
        <div className="sc-intro-art"><MachineArt shed={setup.shed} /><span className="sc-art-tag mono">{F.hero} · {F.fault.where}</span></div>
      </div>
    </div>
  );
}

export function ActCard({ id, n, at, reduced }: { id: ScenId; n: number; at: Moment; reduced: boolean }) {
  const S = useUi().scen;
  const m = getModel();
  const k = momentCard(m, at);
  const end = stripEnd(m);
  const acts = S.acts[id];
  const { t } = useT();
  return (
    <div className={`sc-act${reduced ? ' is-still' : ''}`} role="dialog" aria-label={`${S.act(n, acts.length)}: ${acts[n - 1]}`}>
      <div className="sc-act-head">
        <span className="sc-act-n mono" aria-hidden="true">{String(n).padStart(2, '0')}<small>/{String(acts.length).padStart(2, '0')}</small></span>
        <h2 key={n}>{acts[n - 1]}</h2>
      </div>
      <div className="sc-act-strip">
        <Strip key={`${id}${n}`} m={m} at={k} end={end} label={`${whenOf(m, at)}${k < N_PAST ? ` · ${S.card(k + 1)}` : ''}`} reduced={reduced} />
        <div className="sc-strip-legend" aria-hidden="true">
          <span className="mono">{cardLabel(0).replace(/,.*$/, '')}</span>
          <span className="sc-key"><StatusIcon state="watch" size={12} />{t('st.watch')}</span>
          <span className="sc-key"><StatusIcon state="act" size={12} />{t('st.act')}</span>
          <span className="sc-key is-hero">{factsOf(m).hero}</span>
        </div>
      </div>
    </div>
  );
}

/** The same fortnight twice, with a playhead at card `t`: without NAADI nothing is on record until
 *  the bearing seizes at the forecast's P50; with it, the machine's real cards, the first warning,
 *  and the repair in the chosen window. Shared by the scenario ending and the landing page. */
export function Lanes({ m, t, end }: { m: NaadiModel; t: number; end: number }) {
  const S = useUi().scen;
  const F = factsOf(m);
  const fail = F.r ? N_PAST - 1 + Math.round(F.r.p50 * 4) : end;
  const win = momentCard(m, 'window');
  const alarm = F.alarm ?? 0;
  const W = 1000, cw = W / end;
  const seen = (k: number) => t >= k;
  const cell = (k: number, lane: 'a' | 'b') => {
    const c = m.loom.cards[k];
    if (lane === 'a') {
      if (k >= fail && k < fail + 3) return 'is-act is-fail';
      if (k > fail + 2) return 'is-dead';
      return c ? 'is-blind' : 'is-future';
    }
    if (k === win && win >= N_PAST - 1) return 'is-fix';
    if (!c) return k > win ? 'is-fixed' : 'is-future';
    return c.off ? 'is-off' : c.state === 'act' ? 'is-act' : c.state === 'watch' ? 'is-watch' : c.n ? 'is-hole' : '';
  };
  const lane = (l: 'a' | 'b') => Array.from({ length: end }, (_, k) => (
    <rect key={k} className={`sc-cell ${cell(k, l)}${seen(k) ? ' is-seen' : ''}`} x={k * cw + 0.8} y={0} width={Math.max(1, cw - 1.6)} height={26} vectorEffect="non-scaling-stroke" />
  ));
  const fixWhen = F.best.when.replace(/, stop the \w+ now/, '').replace(/,.*$/, '');
  return (
    <div className="sc-lanes" style={{ '--t': `${(Math.min(t, end) / end) * 100}%`, '--now': `${(N_PAST / end) * 100}%` } as React.CSSProperties}>
      <div className="sc-lane is-a">
        <div className="sc-lane-label"><strong>{S.without}</strong><span>{S.blind}</span></div>
        <div className="sc-track">
          <svg viewBox={`0 0 ${W} 26`} preserveAspectRatio="none" aria-hidden="true">{lane('a')}</svg>
          <span className={`sc-event is-up${seen(fail) ? ' is-in' : ''}${fail / end > 0.7 ? ' is-r' : ''}`} style={{ left: `${(fail / end) * 100}%` }}><StatusIcon state="act" size={13} />{S.seized} · {S.stopped(16)}</span>
        </div>
      </div>
      <div className="sc-lane is-b">
        <div className="sc-lane-label"><strong>{S.with}</strong><span>{F.hero}</span></div>
        <div className="sc-track">
          <svg viewBox={`0 0 ${W} 26`} preserveAspectRatio="none" aria-hidden="true">{lane('b')}</svg>
          <span className={`sc-event is-up${seen(alarm) ? ' is-in' : ''}${alarm / end < 0.12 ? ' is-l' : ''}`} style={{ left: `${(alarm / end) * 100}%` }}><StatusIcon state="watch" size={13} />{S.warned} · {cardLabel(alarm).replace(/,.*$/, '')}</span>
          <span className={`sc-event is-down is-fix${seen(win) ? ' is-in' : ''}${win / end > 0.7 ? ' is-r' : ''}`} style={{ left: `${(win / end) * 100}%` }}><Icon name="check" size={13} />{S.repaired} · {fixWhen}</span>
        </div>
      </div>
    </div>
  );
}

/** The ending: the same fortnight twice, then what was averted, part by part. */
export function Impact({ id, reduced, ended, onNext, onAgain, onExplore, onClose, nextTitle }: {
  id: ScenId; reduced: boolean; ended: boolean; nextTitle: string | null;
  onNext: () => void; onAgain: () => void; onExplore: () => void; onClose: () => void;
}) {
  const S = useUi().scen;
  const m = getModel();
  const F = factsOf(m);
  const A = avertedOf(m);
  const shed = activeShed();
  const stake = useMemo(() => buildCluster(activeSetup().shed).reduce((a, s) => a + s.saving, 0), []);
  const proc = procedureFor(activeSetup().fault, activeBearing().name);
  const minutes = proc ? proc.steps.reduce((a, s) => a + s.minutes, 0) : 0;
  const end = stripEnd(m);
  const fail = F.r ? N_PAST - 1 + Math.round(F.r.p50 * 4) : end;
  const win = momentCard(m, 'window');
  // the playhead walks the clock once, card by card; each lane's events land as it passes them
  const [t, setT] = useState(reduced ? end : 0);
  useEffect(() => {
    if (reduced) return;
    const step = 3400 / end;
    const h = window.setInterval(() => setT((x) => { if (x >= end) { window.clearInterval(h); return x; } return x + 1; }), step);
    return () => window.clearInterval(h);
  }, [end, reduced]);
  const seen = (k: number) => t >= k;
  const noun = shed.noun;
  const row = (k: string, label: string, v: number, show: boolean) => (
    <div className={`sc-led-row${show ? ' is-in' : ''}`} key={k}><span>{label}</span><b className="mono">{show ? <Count value={v} format={inr} /> : '—'}</b></div>
  );
  const done = t >= end;
  const next = SCEN_IDS[SCEN_IDS.indexOf(id) + 1];
  // the ending scrolls itself: to the sum once the playhead lands, to the way on once the line ends
  const self = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = self.current, wrap = root?.parentElement, saved = root?.querySelector('.sc-saved');
    if (!done || !wrap || !saved) return;
    const h = window.setTimeout(() => {
      const top = document.querySelector('.sc-panel')?.getBoundingClientRect().top ?? window.innerHeight;
      const y = wrap.scrollTop + saved.getBoundingClientRect().bottom - (top - 20);
      if (y > wrap.scrollTop + 4) wrap.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
    }, reduced ? 0 : 900);
    return () => window.clearTimeout(h);
  }, [done, reduced]);
  useEffect(() => {
    const wrap = self.current?.parentElement;
    if (ended && wrap) wrap.scrollTo({ top: wrap.scrollHeight, behavior: reduced ? 'auto' : 'smooth' });
  }, [ended, reduced]);
  return (
    <div className={`sc-impact${reduced ? ' is-still' : ''}`} ref={self} role="dialog" aria-label={S.impactH}>
      <header className="sc-impact-head">
        <h2>{S.impactH}</h2>
        <p className="sc-impact-lesson">{S.lesson[id]}</p>
      </header>

      <Lanes m={m} t={t} end={end} />

      <div className="sc-ledgers">
        <section className="sc-ledger is-a" aria-label={S.without}>
          <h3>{S.without}</h3>
          {A.without.map((p, i) => row(p.k, p.k === 'downtime' ? S.parts.downtime(p.h!, noun, inr(p.perH!)) : p.k === 'part' ? S.parts.part(p.premium!) : p.k === 'callout' ? S.parts.callout : S.parts.secondary(p.p!, inr(p.of!)), p.v, seen(Math.round(fail * (0.7 + i * 0.1)))))}
          <div className={`sc-led-total${seen(fail) ? ' is-in' : ''}`}><span>{S.total}</span><b className="mono">{seen(fail) ? <Count value={A.total.without} format={inr} /> : '—'}</b></div>
        </section>
        <section className="sc-ledger is-b" aria-label={S.with}>
          <h3>{S.with}</h3>
          {A.with.map((p, i) => row(p.k, p.k === 'planned' ? S.parts.planned(inr(p.part!), inr(p.labour!)) : p.k === 'lost' ? S.parts.lost(p.h!) : S.parts.risk(`${(p.F! * 100).toFixed(1)}%`), p.v, seen(win + i)))}
          <div className={`sc-led-total${seen(win + 2) ? ' is-in' : ''}`}><span>{S.total}</span><b className="mono">{seen(win + 2) ? <Count value={A.total.with} format={inr} /> : '—'}</b></div>
        </section>
      </div>

      <div className={`sc-saved${done ? ' is-in' : ''}`}>
        <div className="sc-saved-main"><span>{S.saved(noun)}</span><strong className="mono">{done ? <Count value={A.total.saved} format={inr} /> : '₹0'}</strong></div>
        <dl className="sc-saved-side">
          <div><dt>{S.warning}</dt><dd className="mono">{F.warn ? S.days(Math.round(F.warn)) : '—'}</dd></div>
          <div><dt>{S.lostLabel}</dt><dd className="mono">{S.hours(16)} → {S.hours(F.lostH)}</dd></div>
          <div><dt>{S.across(F.town)}</dt><dd className="mono">{inr(stake)}</dd></div>
        </dl>
      </div>

      <div className={`sc-took${done ? ' is-in' : ''}`}>
        <h3>{S.took}</h3>
        <ul>
          <li><Icon name="mic" size={16} />{S.tookKit(inr(activeKit().price))}</li>
          <li><Icon name="check" size={16} />{S.tookTap}</li>
          <li><Icon name="table" size={16} />{S.tookTech(minutes)}</li>
        </ul>
      </div>

      <p className="fine sc-fine">{S.fine}</p>
      <div className="sc-actions">
        {next ? <button type="button" className="btn primary" onClick={onNext}><Icon name="play" />{S.next(nextTitle ?? S.titles[next])}</button> : null}
        <button type="button" className={`btn${next ? '' : ' primary'}`} onClick={onAgain}><Icon name="left" />{S.again}</button>
        <button type="button" className="btn" onClick={onExplore}>{S.explore}<Icon name="right" /></button>
        <button type="button" className="btn" onClick={onClose}>{S.close}</button>
      </div>
    </div>
  );
}
