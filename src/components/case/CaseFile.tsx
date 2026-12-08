'use client';
import Link from 'next/link';
import { useState } from 'react';
import { getModel, type NaadiModel } from '@/lib/model';
import { N_PAST, cardLabel, inr, pct } from '@/lib/model/core';
import { defectFactors, FAMILY_NAME, cursorFit, spectrumFacts, toneTable } from '@/lib/model/physics';
import { activeBearing, activeFault, activeKit, activeOrders, activeShed, activeSetup, heroId, heroName } from '@/lib/model/setup';
import { COST, workerNote } from '@/lib/model/decide';
import { asOf, evidenceAt, postAt, spectrumAt, type AsOf } from '@/lib/model/replay';
import { ScrubBar } from '@/components/floor/ScrubBar';
import { planRun } from '@/lib/agents/pipeline';
import { useNaadi } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { useUi } from '@/lib/ui-text';
import { Icon, StatusIcon } from '@/components/shell/Icons';
import { Boundary } from '@/components/shell/Boundary';
import { CostWindows } from '@/components/decide/CostWindows';
import { Posterior } from '@/components/decide/Posterior';
import { EvidenceList } from '@/components/decide/EvidenceList';
import { PowerCost } from './PowerCost';
import { DecisionActions } from '@/components/decide/DecisionActions';
import { Spectrum } from './Spectrum';
import { BearingSection, raceOf } from './BearingSection';
import { FaultSketch, type SketchFamily } from './FaultSketch';
import { ChannelChain } from './ChannelChain';
import { WearForecast } from './WearForecast';
import { Listen } from './Listen';
import { AgentTrace } from './AgentTrace';
import { Waterfall } from './Waterfall';
import dynamic from 'next/dynamic';

// Ask NAADI is a closed button until pressed; its sheet and corpus load after the page
// the week loom: forty futures through the next twelve days, a repair to drag along them
const WeekLoom = dynamic(() => import('@/components/decide/WeekLoom').then((m) => m.WeekLoom), { ssr: false });
const AskNaadi = dynamic(() => import('@/components/ask/AskNaadi').then((m) => m.AskNaadi), { ssr: false });
import { DecisionDock } from '@/components/floor/DecisionDock';

export function CaseFile({ id }: { id: string }) {
  const model = getModel();
  const m = model.byId[id];
  const { t, st } = useT();
  const decision = useNaadi((s) => s.decision);
  const index = useNaadi((s) => s.index);
  const setIndex = useNaadi((s) => s.setIndex);
  const { cs: C, cx: X0, loom: Lm } = useUi();
  const X = { ...X0, loomTitle: Lm.title };
  const Pp = useUi().palette.actions.passport;
  const Kq = useUi().kit.title;
  const Hw = useUi().how.link;
  if (id !== heroId() || model.quiet) return m ? <OtherMachine id={id} /> : <NotInShed id={id} />;
  const { cost, post, postNoNote, loom } = model;
  const r = loom.rul!, fit = loom.fit!;
  const run = planRun(model, { scenario: { powerCut: true, partInStock: true }, useNote: true, decision });
  const at = asOf(loom, index);
  const replay = index < N_PAST - 1;
  const postK = postAt(loom, index);
  const evK = evidenceAt(loom, index);
  const note = workerNote();
  const noteIn = index >= note.k;
  const fault = activeFault();
  const shed = activeShed();
  return (
    <section className="view-case" aria-labelledby="case-title">
      <div className="region case-head">
        <div>
          <Link className="link back" href="/floor"><Icon name="left" />{t('nav.floor')}</Link>
          <h1 id="case-title">{heroName()} · {fault.where}</h1>
          <p className="status-line">
            <StatusIcon state="act" /><strong>{st('act')}</strong>
            <span>{X.status(`${post[0].name}, ${(post[0].p * 100).toFixed(1)}%`, pct(r.cdf(7)), inr(cost.saving))}</span>
          </p>
        </div>
        <div className="case-actions"><DecisionActions cost={cost} showFine={false} /><Link className="link" href="/repair">{C.walk}<Icon name="right" /></Link><Link className="link" href={`/machine/${id}/passport`}>{Pp}<Icon name="right" /></Link><Link className="link" href="/kit">{Kq}<Icon name="right" /></Link></div>
      </div>
      <div className="region case-replay" aria-label={X.replayAria}>
        <ScrubBar machines={[loom]} index={index} onIndex={setIndex} inline />
        <ReplayLine at={at} post={postK} />
      </div>
      <div className="case-grid">
        <SpectrumRegion model={model} at={at} />
        <div className="region bear">
          <h2>{X.whyFreq}</h2>
          <p className="sub">{fault.why} {X.bearSub(raceOf() === 'outer' || raceOf() === 'inner' ? 'race' : raceOf() === 'dry' ? 'dry' : 'other', activeBearing().name)}</p>
          <BearingRegion model={model} severity={at.severity} />
          <h3>{X.hear}</h3>
          <Listen />
          <p><Link className="link" href="/how">{Hw}<Icon name="right" /></Link></p>
        </div>
        <div className="region fall">
          <div className="region-head">
            <div>
              <h2>{X.fallH}</h2>
              <p className="sub">{C.fallSub(Math.min(index, N_PAST - 1) + 1, FAMILY_NAME[fault.family])}</p>
            </div>
            <ul className="legend" aria-label="Legend">
              <li><svg className="sw-line" viewBox="0 0 18 10"><path d="M0 5h18" stroke="#17191C" strokeWidth="1.5" /></svg>{C.fallLeg[0]}</li>
              <li><svg className="sw-line" viewBox="0 0 18 10"><path d="M0 5h18" stroke="var(--act)" strokeWidth="1.5" /></svg>{C.fallLeg[1]}</li>
              <li><svg className="sw-line" viewBox="0 0 18 10"><path d="M9 0v10" stroke="var(--act)" strokeWidth="1.2" strokeDasharray="2 2" /></svg>{C.fallLeg[2]}</li>
              <li><svg className="sw" viewBox="0 0 10 10"><rect width="10" height="10" fill="#b8bdb5" /></svg>{C.fallLeg[3]}</li>
            </ul>
          </div>
          <Boundary name="Waterfall"><Waterfall m={loom} k={index} rpm={model.measuredRpm} /></Boundary>
        </div>
        <div className="region chain">
          <div className="region-head"><div>
            <h2>{X.chainH(heroName())}</h2>
            <p className="sub">{C.chainSub}{activeKit().missing.length ? C.phoneOnly : ''}</p>
          </div></div>
          <ChannelChain m={m} approved={decision === 'approved'} noteK={note.k} at={at} />
        </div>
        <div className="region rul">
          <div className="region-head">
            <div>
              <h2>{C.wearH(replay ? index + 1 : null)}</h2>
              <p className="sub">{replay
                ? (at.rul ? X.rulPast(index + 1) : at.ph ? X.rulPh(at.ph.alarm + 1) : X.rulNone)
                : X.rulNow}</p>
            </div>
            <ul className="legend" aria-label="Legend">
              <li><svg className="sw-line" viewBox="0 0 18 10"><path d="M0 5h18" stroke="#17191C" strokeWidth="2" /></svg>{X.rulLeg[0]}</li>
              {replay && <li><svg className="sw-line" viewBox="0 0 18 10"><path d="M1 5h16" stroke="#80837B" strokeWidth="1.5" strokeDasharray="1.5 3" strokeLinecap="round" /></svg>{X.rulLeg[1]}</li>}
              <li><svg className="sw-line" viewBox="0 0 18 10"><path d="M0 5h18" stroke="#17191C" strokeWidth="1.5" strokeDasharray="5 3" /></svg>{X.rulLeg[2]}</li>
              <li><svg className="sw" viewBox="0 0 10 10"><rect width="10" height="10" fill="rgba(86,98,108,.22)" /></svg>{X.rulLeg[3]}</li>
            </ul>
          </div>
          <WearForecast m={m} repairT={cost.best.t === Infinity ? undefined : cost.best.t} at={at} />
          {at.fit && at.rul ? (
            <p className="fine">{C.fit(at.fit.n, at.fitFrom! + 1, at.fit.b.toFixed(3), at.fit.se.toFixed(3), at.rul.p10.toFixed(1), at.rul.p50.toFixed(1), at.rul.p90.toFixed(1))}<Link href="/model">{C.modelCard}</Link>. {at.curve ? C.curve(at.curve.b.toFixed(3), at.curve.a.toFixed(4), at.curve.z.toFixed(1)) : C.noCurve}</p>
          ) : (
            <p className="fine">{X.today(fit.b.toFixed(3), fit.se.toFixed(3), r.p50.toFixed(1))}</p>
          )}
        </div>
        <div className="region why">
          <h2>{X.causes(replay ? index + 1 : null)}</h2>
          <p className="sub">{at.diagnosing
            ? X.prior(shed.noun)
            : X.noDiag(index + 1)}</p>
          <div className={at.diagnosing ? undefined : 'is-prior'}><Posterior rows={postK} /></div>
          <h3>{X.evidence(replay ? index + 1 : null)}</h3>
          {evK.length ? <EvidenceList items={evK} ids={evK.map((e) => e.id)} /> : <p className="sub">{C.noEvidence}</p>}
          {noteIn ? (
            <figure className="note">
              <figcaption><Icon name="note" /><strong>{note.who}</strong><span>{note.role} · {C.voice} · 09:42</span></figcaption>
              <blockquote lang="mr">{note.mr}</blockquote>
              <p>{C.noteUsed(note.en, (postNoNote[0].p * 100).toFixed(1), (post[0].p * 100).toFixed(1))}</p>
            </figure>
          ) : <p className="fine">{C.noteLater(note.who, note.k + 1)}</p>}
        </div>
        <div className="region cost">
          <h2>{C.costH}</h2>
          <p className="sub">{C.costSub}</p>
          {replay && <p className="past-note">{C.pricedNow}</p>}
          <CostWindows cost={cost} />
          <p className="formula">{C.formula(inr(cost.unplanned), inr(cost.planned), r.n.toLocaleString('en-IN'))}</p>
          <table className="breakdown">
            <tbody>
              <tr><td>{X.lost(COST.downtimeH, inr(cost.perH), inr(cost.marginH), activeSetup().orders !== 'normal' ? activeOrders().label.toLowerCase() : '', inr(cost.wagesH))}</td><td className="num">{inr(cost.parts.downtime)}</td></tr>
              <tr><td>{X.rush(fault.partShort, inr(fault.price), COST.premium * 100)}</td><td className="num">{inr(cost.parts.part)}</td></tr>
              <tr><td>{X.callout}</td><td className="num">{inr(cost.parts.callout)}</td></tr>
              <tr><td>{X.secondary(COST.pSecondary * 100, inr(COST.secondary))}</td><td className="num">{inr(cost.parts.secondary)}</td></tr>
              <tr className="total"><td>{X.bill}</td><td className="num">{inr(cost.unplanned)}</td></tr>
              <tr><td>{X.planned(inr(fault.price), inr(fault.labour))}</td><td className="num">{inr(cost.planned)}</td></tr>
            </tbody>
          </table>
          <p className="fine">{activeKit().price
            ? X.kit(activeOrders().note, inr(activeKit().price), inr(cost.saving), (cost.saving / activeKit().price).toFixed(1))
            : X.phone(activeOrders().note)}</p>
        </div>
        <PowerCost m={loom} />
        <div className="region loom-region">
          <h2>{X.loomTitle}</h2>
          <Boundary name="Week loom"><WeekLoom /></Boundary>
        </div>
        <div className="region trace">
          <div className="region-head"><div>
            <h2>{C.traceH}</h2>
            <p className="sub">{C.traceSub}</p>
          </div>
          <Link className="link" href="/agents">{C.whatIfs}<Icon name="right" /></Link></div>
          <AgentTrace steps={run.steps} />
        </div>
      </div>
      <AskNaadi page="case" />
      <DecisionDock model={model} watch=".case-actions .actions" />
    </section>
  );

}

function SpectrumRegion({ model, at }: { model: NaadiModel; at: AsOf }) {
  const spec = spectrumAt(model.loom, at.k);
  const rpmState = useNaadi((s) => s.rpm);
  const setRpm = useNaadi((s) => s.setRpm);
  const [table, setTable] = useState(false);
  const rpm = rpmState ?? model.measuredRpm;
  const fr = rpm / 60;
  const fault = activeFault();
  const f = cursorFit(spec, rpm, fault.family);
  const fMeasured = cursorFit(spec, model.measuredRpm, fault.family);
  const card = at.scored.k + 1;
  const facts = spectrumFacts(spec);
  const { cs: C, cx: X } = useUi();
  return (
    <div className="region spec">
      <div className="region-head">
        <div>
          <h2>{X.specH(card)}</h2>
          <p className="sub">{at.scored.k !== at.k ? C.specOff(at.k + 1, card) : ''}{C.specSub}</p>
        </div>
        <ul className="legend" aria-label="Legend">
          <li><svg className="sw-line" viewBox="0 0 18 10"><path d="M0 5h18" stroke="#17191C" strokeWidth="2" /></svg>{C.specLeg(card)[0]}</li>
          <li><svg className="sw-line" viewBox="0 0 18 10"><path d="M0 5h18" stroke="#80837B" strokeWidth="2" /></svg>{C.specLeg(card)[1]}</li>
          <li><svg className="sw-line" viewBox="0 0 18 10"><path d="M9 0v10" stroke="var(--act)" strokeWidth="1.5" /></svg>{C.specLeg(card)[2]}</li>
          <li><svg className="sw-line" viewBox="0 0 18 10"><path d="M9 0v10" stroke="#656B72" strokeWidth="1.2" strokeDasharray="2 2" /></svg>{C.specLeg(card)[3]}</li>
        </ul>
        <button type="button" className="btn-quiet" aria-expanded={table} onClick={() => setTable(!table)}><Icon name="table" />{X.table}</button>
      </div>
      <Spectrum spec={spec} rpm={rpm} callout={facts.overBase >= 3} />
      <div className="speed">
        <label htmlFor="rpm">{X.speed}</label>
        <input id="rpm" type="range" min={Math.round(model.measuredRpm * 0.9)} max={Math.round(model.measuredRpm * 1.09)} step={1} value={rpm} onChange={(e) => setRpm(Number(e.target.value))} />
        <output className="mono" htmlFor="rpm">{rpm.toLocaleString('en-IN')} rpm · {fr.toFixed(2)} Hz{rpm === model.measuredRpm ? ` · ${C.measured}` : ''}</output>
        <button type="button" className="btn-quiet" onClick={() => setRpm(model.measuredRpm)}>{C.useMeasured}</button>
      </div>
      <p className="fit" aria-live="polite">
        {fault.family === 'broadband' ? C.broad(fMeasured.toFixed(1))
          : fMeasured < 4 ? C.flat(card, FAMILY_NAME[fault.family], f.toFixed(1))
          : f > 0.65 * fMeasured ? C.onTones(FAMILY_NAME[fault.family], f.toFixed(1))
          : C.miss(f.toFixed(1), rpm.toLocaleString('en-IN'))}
      </p>
      {table && (
        <div className="table-wrap">
          <table>
            <caption className="sr-only">{C.tonesCap}</caption>
            <thead><tr><th>{X.tone[0]}</th><th className="num">{X.tone[1]}</th><th className="num">{X.tone[2]}</th><th className="num">{X.tone[3]}</th></tr></thead>
            <tbody>{toneTable(spec, rpm).map((row) => <tr key={row.name}><td>{row.name}</td><td className="num">{row.hz.toFixed(1)}</td><td className="num">{row.now.toFixed(1)}</td><td className="num">{row.base.toFixed(1)}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function BearingRegion({ model, severity }: { model: NaadiModel; severity: number }) {
  const rpm = useNaadi((s) => s.rpm) ?? model.measuredRpm;
  const F = defectFactors(), fr = rpm / 60, fam = activeFault().family;
  const row = (k: string, v: React.ReactNode, main = false) => (
    <><dt className={main ? 'is-main' : ''}>{k}</dt><dd className={main ? 'is-main' : ''}>{v}</dd></>
  );
  return (
    <>
      {activeFault().bearing ? <BearingSection rpm={rpm} severity={severity} /> : <FaultSketch family={activeFault().family as SketchFamily} rpm={rpm} severity={severity} />}
      <dl className="freqs">
        {fam === 'shaft1' || fam === 'harmonics' ? row('Shaft, 1×', <><b>{rpm} rpm ÷ 60 = {fr.toFixed(2)} Hz</b></>, true) : row('Shaft', `${rpm} rpm ÷ 60 = ${fr.toFixed(2)} Hz`)}
        {fam === 'shaft2' && row('2× shaft', <><b>{(2 * fr).toFixed(2)} Hz</b></>, true)}
        {row('FTF', `${F.FTF.toFixed(3)} × fr = ${(F.FTF * fr).toFixed(2)} Hz`)}
        {row('BSF', `${F.BSF.toFixed(3)} × fr = ${(F.BSF * fr).toFixed(1)} Hz`)}
        {row('BPFO', <>{F.BPFO.toFixed(3)} × fr = {fam === 'bpfo' ? <b>{(F.BPFO * fr).toFixed(1)} Hz</b> : `${(F.BPFO * fr).toFixed(1)} Hz`}</>, fam === 'bpfo')}
        {row('BPFI', <>{F.BPFI.toFixed(3)} × fr = {fam === 'bpfi' ? <b>{(F.BPFI * fr).toFixed(1)} Hz</b> : `${(F.BPFI * fr).toFixed(1)} Hz`}</>, fam === 'bpfi')}
        {row('Geometry', `${activeBearing().name}: n = ${activeBearing().n} balls, d/D = ${F.ratio.toFixed(3)}, BPFO = (n/2)(1 − d/D)·fr`)}
      </dl>
    </>
  );
}

/** One line under the replay scrub: the state of the case at the replayed card. */
function ReplayLine({ at, post }: { at: AsOf; post: ReturnType<typeof postAt> }) {
  const { st } = useT();
  const X = useUi().cx;
  const s = at.scored.state;
  const parts: string[] = [`${X.degr} ${at.scored.dS.toFixed(3)}`];
  if (at.ph) parts.push(X.changeAt(at.ph.alarm + 1));
  if (at.diagnosing && post.length) parts.push(`${post[0].name.toLowerCase()} ${(post[0].p * 100).toFixed(1)}%`);
  if (at.rul) parts.push(X.ttf(at.rul.p50.toFixed(1)));
  return (
    <p className="replay-line" aria-live="polite">
      <StatusIcon state={s} /><strong>{st(s)}</strong>
      <span>{at.k < N_PAST - 1 ? X.asKnown(cardLabel(at.k)) : X.nowCard} · {parts.join(' · ')}</span>
    </p>
  );
}

/** A machine id from another kind of shed, opened while this one is set. */
function NotInShed({ id }: { id: string }) {
  const shed = activeShed();
  const { cs: C, cx: X } = useUi();
  return (
    <section className="view-case" aria-labelledby="case-title">
      <div className="region case-head">
        <div>
          <h1 id="case-title">{C.noMachine(id, shed.label.toLowerCase())}</h1>
          <p className="sub">{C.noMachineP(shed.place, shed.machines.map((x) => x.name).join(', '))}</p>
        </div>
        <Link className="link" href={`/machine/${shed.hero}`}>{X.open(heroName())}<Icon name="right" /></Link>
      </div>
    </section>
  );
}

function OtherMachine({ id }: { id: string }) {
  const model = getModel();
  const m = model.byId[id];
  const { t, st } = useT();
  const index = useNaadi((s) => s.index);
  const setIndex = useNaadi((s) => s.setIndex);
  const at = asOf(m, index);
  const holes = m.cards.reduce((a, c) => a + c.n, 0);
  const { cs: C, cx: X } = useUi();
  const Pp = useUi().palette.actions.passport;
  return (
    <section className="view-case" aria-labelledby="case-title">
      <div className="region case-head">
        <div>
          <Link className="link back" href="/floor"><Icon name="left" />{t('nav.floor')}</Link>
          <h1 id="case-title">{m.name} · {m.nameplate}</h1>
          <p className="status-line">
            <StatusIcon state={m.now.state} /><strong>{st(m.now.state)}</strong>
            <span>{m.prof ? `${m.prof.label}, ${Math.round((m.prof.p ?? 0) * 100)}% · ${m.prof.rule}` : X.isolated(holes)}</span>
          </p>
        </div>
        <Link className="link" href={`/machine/${id}/passport`}>{Pp}<Icon name="right" /></Link>
        {model.quiet ? <Link className="link" href="/floor">{C.nothingShed}<Icon name="right" /></Link> : <Link className="link" href={`/machine/${heroId()}`}>{C.heroAct(heroName())}<Icon name="right" /></Link>}
      </div>
      <div className="region case-replay" aria-label={X.replayAriaOther}>
        <ScrubBar machines={[m]} index={index} onIndex={setIndex} inline />
        <ReplayLine at={at} post={[]} />
      </div>
      <div className="case-grid case-grid--simple">
        <div className="region chain">
          <div className="region-head"><div>
            <h2>{X.chainH(m.name)}</h2>
            <p className="sub">{C.chainSubPlain}{activeKit().missing.length ? C.phoneOnly : ''}</p>
          </div></div>
          <ChannelChain m={m} approved={false} at={at} />
        </div>
        <div className="region rul">
          <h2>{X.wear(!!m.rul)}</h2>
          <p className="sub">{m.rul ? X.otherRul(m.ph!.alarm + 1, m.rul.p50.toFixed(1), m.rul.p10.toFixed(1), m.rul.p90.toFixed(1)) : X.flat}</p>
          <WearForecast m={m} at={at} />
        </div>
        <div className="region why">
          <h2>{m.prof ? X.recommends : X.nothing}</h2>
          {m.prof ? (
            <>
              <p className="decision-text">{m.prof.action}</p>
              <p className="sub">{C.leading(m.prof.label, Math.round((m.prof.p ?? 0) * 100), m.prof.rule)}{m.prof.rule === 'PMP-CAV-01' ? C.why.cav : m.prof.rule === 'BLT-02' ? C.why.belt : C.why.rotor}</p>
            </>
          ) : (
            <p className="sub">{C.healthy(holes, N_PAST)}</p>
          )}
        </div>
      </div>
    </section>
  );
}
