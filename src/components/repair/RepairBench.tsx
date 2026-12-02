'use client';
// The repair, step by step: the hero machine's motor on a 3D bench, taken apart and put back one
// step at a time, with the instructions, tools and time beside it. At the inspection step the
// mistri records what the old part showed; closing the job seals that record and shows what NAADI
// would learn from it. The step text is the content; the 3D bench illustrates it.
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getModel } from '@/lib/model';
import { inr } from '@/lib/model/core';
import { HYPOTHESES } from '@/lib/model/decide';
import { activeBearing, activeFault, activeSetup, heroName } from '@/lib/model/setup';
import { FINDINGS, SIZES, procedureFor, type FindingId, type SizeId } from '@/lib/repair/procedures';
import { POSES, partInfo, stateAt, type Bench, type HoverInfo } from '@/lib/repair/bench';
import { verifyRecords } from '@/lib/ledger';
import { useNaadi, type RepairRecord } from '@/lib/store';
import { useReducedMotion } from '@/lib/hooks';
import { Icon, StatusIcon } from '@/components/shell/Icons';
import { Lost3d } from '@/components/shell/Boundary';
import dynamic from 'next/dynamic';

// Ask NAADI is a closed button until pressed; its sheet and corpus load after the page
const AskNaadi = dynamic(() => import('@/components/ask/AskNaadi').then((m) => m.AskNaadi), { ssr: false });
import { useTranslated } from '@/lib/ai/useTranslated';
import { stepStrings } from '@/lib/ai/strings';
import { useUi } from '@/lib/ui-text';

const fmt = (min: number) => (min < 60 ? `${Math.round(min)} min` : `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')} min`);
const clock = (ms: number) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const NOT_BEARING = 'Not a bearing job';
const N0 = 20; // pseudo-repairs behind each prior: twenty repairs' worth of belief before this device's own

export function RepairBench() {
  const B = useUi().bench;
  const model = getModel();
  const fault = activeFault();
  const bearing = activeBearing();
  const proc = useMemo(() => procedureFor(activeSetup().fault, bearing.name), [bearing.name]);
  const decision = useNaadi((s) => s.decision);
  const repairs = useNaadi((s) => s.repairs);
  const addRepair = useNaadi((s) => s.addRepair);
  const clearRepairs = useNaadi((s) => s.clearRepairs);
  const reduced = useReducedMotion();
  const lang = useNaadi((s) => s.lang);
  const U = useUi(), R = U.repair;

  const [i, setI] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [lost, setLost] = useState(false);
  const Fk = useUi().fail;
  const [gen, setGen] = useState(0);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [found, setFound] = useState<FindingId | null>(null);
  const [size, setSize] = useState<SizeId | null>(null);
  const [speak, setSpeak] = useState(false);
  const [spent, setSpent] = useState<number[]>([]);
  const [now, setNow] = useState(0);
  // when the step on screen began (set once on the client; the server renders before it starts)
  const [since, setSince] = useState(() => (typeof window === "undefined" ? 0 : Date.now()));
  const [closed, setClosed] = useState<RepairRecord | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const bench = useRef<Bench | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const steps = useMemo(() => proc?.steps ?? [], [proc]);
  const step = steps[i];
  const poseIds = useMemo(() => ['start', ...steps.map((s) => s.pose)], [steps]);
  // the step in the mistri's language, when a translation is saved or a Lyzr translator is set up
  const { tr, complete, status: trStatus } = useTranslated(lang, step ? stepStrings(step) : []);

  // the bench
  useEffect(() => {
    if (!proc) return;
    let gone = false;
    (async () => {
      try {
        const { Bench: B } = await import('@/lib/repair/bench');
        if (gone || !host.current) return;
        const made = new B(host.current, proc.damage, bearing.name, reduced);
        made.onContextLost = () => setLost(true);
        made.onContextRestored = () => setLost(false);
        bench.current = made;
        setStatus('ready');
      } catch { if (!gone) setStatus('failed'); }
    })();
    return () => { gone = true; bench.current?.dispose(); bench.current = null; };
  }, [proc, bearing.name, reduced, gen]);

  // each step's pose, cumulative from the start, so jumping anywhere lands in the right place
  useEffect(() => {
    if (status !== 'ready' || !bench.current || !step) return;
    const runAt = steps.findIndex((s) => s.id === 'run');
    bench.current.go(stateAt(poseIds, i + 1), POSES[step.pose], { fixed: runAt >= 0 && i >= runAt });
  }, [i, status, step, steps, poseIds]);

  // real time spent on each step: every move between steps goes through goTo, which books the time
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const goTo = (j: number) => {
    const at = Date.now();
    if (since) setSpent((s) => { const n = [...s]; n[i] = (n[i] ?? 0) + (at - since); return n; });
    setSince(at);
    setNow(at);
    setI(Math.max(0, Math.min(steps.length - 1, j)));
  };
  const goRef = useRef(goTo);
  const iRef = useRef(i);
  useEffect(() => { iRef.current = i; }, [i]);
  useEffect(() => { goRef.current = goTo; });
  // /repair#step-<id> opens that step (the command palette links here)
  useEffect(() => {
    const read = () => { const m = /^#step-(.+)$/.exec(window.location.hash); const j = m ? steps.findIndex((x) => x.id === m[1]) : -1; if (j >= 0) goRef.current(j); };
    const raf = requestAnimationFrame(read);
    window.addEventListener('hashchange', read);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('hashchange', read); };
  }, [steps]);

  // read the step aloud
  useEffect(() => {
    if (!speak || !step || typeof speechSynthesis === 'undefined') return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(`${i + 1}. ${tr(step.title)}. ${step.do.map(tr).join(' ')} ${step.safety ? tr(step.safety) : ''}`);
    u.lang = complete ? (lang === 'hi' ? 'hi-IN' : 'mr-IN') : 'en-IN';
    u.rate = 0.98;
    speechSynthesis.speak(u);
    return () => speechSynthesis.cancel();
  }, [speak, step, i, tr, complete, lang]);

  // arrow keys move between steps
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof Element && t.closest('input, select, textarea, [contenteditable]')) return;
      if (e.key === 'ArrowRight') goRef.current(iRef.current + 1);
      if (e.key === 'ArrowLeft') goRef.current(iRef.current - 1);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  useEffect(() => { panel.current?.scrollTo({ top: 0 }); }, [i]);

  if (!proc) return (
    <section className="view-repair" aria-labelledby="rp-title">
      <div className="region rp-empty">
        <h1 id="rp-title">{B.nothingH}</h1>
        <p className="sub">{B.nothingP(heroName())}</p>
        <Link className="link" href="/floor">{B.backFloor}<Icon name="right" /></Link>
      </div>
    </section>
  );

  const planned = steps.reduce((a, s) => a + s.minutes, 0);
  const windowH = 4;
  const approved = decision === 'approved';
  const inspectAt = steps.findIndex((s) => s.inspect);
  const elapsedStep = (spent[i] ?? 0) + (since && now ? Math.max(0, now - since) : 0);
  const totalSpent = spent.reduce((a, b, j) => a + (j === i ? 0 : b ?? 0), 0) + elapsedStep;
  const predicted = proc.damage === 'outer' ? 'outer' : proc.damage === 'inner' ? 'inner' : proc.damage === 'dry' ? 'dry' : null;

  const close = () => {
    const f = predicted ? FINDINGS.find((x) => x.id === found) : null;
    if (predicted && !found) { goTo(inspectAt); return; }
    const rec = {
      at: new Date().toISOString(), shed: activeSetup().shed, machine: model.loom.id, machineName: heroName(), fault: fault.label, rule: fault.rule, job: proc.title,
      found: f?.label ?? NOT_BEARING, foundRule: f?.rule ?? null, size: found && found !== 'nothing' && found !== 'dry' ? (SIZES.find((s) => s.id === size)?.label ?? null) : null,
      matched: predicted ? found === predicted : true, minutes: Math.max(1, Math.round(totalSpent / 60000)), planned, approved,
    };
    addRepair(rec);
    setClosed(rec as RepairRecord);
  };

  const tag = hover ? partInfo(hover.id) : null;
  return (
    <section className="view-repair" aria-labelledby="rp-title">
      <div className="region rp-head">
        <div>
          <Link className="link back" href={`/machine/${model.loom.id}`}><Icon name="left" />{R.caseFile}</Link>
          <h1 id="rp-title">{proc.title}</h1>
          <p className="status-line">
            <StatusIcon state="act" /><strong>{heroName()}</strong>
            <span>{fault.label}{fault.bearing ? ` · ${bearing.name}` : ''} · {fault.action}</span>
          </p>
          <p className={`rp-approval${approved ? ' is-ok' : ''}`}>
            {approved
              ? <><Icon name="check" /><span>{R.approved(model.cost.best.when, inr(model.cost.best.E))}</span></>
              : <><Icon name="eye" /><span>{R.rehearsal} <Link className="link" href="/agents">{R.gate}<Icon name="right" /></Link></span></>}
          </p>
        </div>
        <dl className="rp-stats">
          <div><dt>{R.steps}</dt><dd className="num-xl">{steps.length}</dd></div>
          <div><dt>{R.estimate}</dt><dd className="num-xl">{fmt(planned)}</dd></div>
          <div><dt>{R.ofWindow(windowH)}</dt><dd className="num-xl">{Math.round((planned / (windowH * 60)) * 100)}%</dd></div>
        </dl>
      </div>

      <div className="rp-grid">
        <div className="region rp-stage-wrap">
          <div className="rp-stage">
            <p id="bench-kbd" className="kbd-hint">{Fk.kbdBench}</p>
            <div ref={host} className="rp-canvas kbd-frame" tabIndex={0} aria-describedby="bench-kbd" onPointerMove={(e) => { if (e.buttons) return setHover(null); setHover(bench.current?.pick(e.clientX, e.clientY) ?? null); }} onPointerLeave={() => setHover(null)}
              role="group" aria-label={`${Fk.benchLabel}: ${step.title}`} />
            {status === 'loading' && <p className="rp-note" role="status">{B.setting}</p>}
            {status === 'failed' && <p className="rp-note">{B.no3d}</p>}
            {lost && <Lost3d onReload={() => { setLost(false); setStatus('loading'); setGen((g) => g + 1); }} />}
            {tag && hover && <div className="tag rp-tag" style={{ left: hover.x, top: hover.y }}><strong>{tag.name}</strong><span>{tag.detail}</span></div>}
            <p className="rp-chip mono">{R.stepOf(i + 1, steps.length)}</p>
            <p className="rp-hint">{R.hint}</p>
          </div>
          <ol className="rp-rail" aria-label="All steps">
            {steps.map((s, j) => (
              <li key={s.id}>
                <button type="button" className={j === i ? 'is-now' : j < i ? 'is-done' : ''} aria-current={j === i ? 'step' : undefined} onClick={() => goTo(j)} title={s.title}>
                  <span className="mono">{String(j + 1).padStart(2, '0')}</span><span>{s.title}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>

        <aside className="region rp-panel" ref={panel} aria-live="polite">
          <p className="rp-step mono">{R.stepOf(i + 1, steps.length)} · {R.est(step.minutes)} · {R.onStep} {clock(elapsedStep)}</p>
          <div lang={complete ? lang : 'en'} className="rp-text">
            <h2>{tr(step.title)}</h2>
            <ol className="rp-do">{step.do.map((d) => <li key={d}>{tr(d)}</li>)}</ol>
            <ul className="rp-tools" aria-label="Tools">{step.tools.map((t) => <li key={t}>{tr(t)}</li>)}</ul>
            {step.safety && <p className="rp-safety"><strong>{R.safety}</strong> {tr(step.safety)}</p>}
            {step.why && <p className="rp-why"><strong>{R.why}</strong> {tr(step.why)}</p>}
          </div>
          {lang !== 'en' && (
            <p className="rp-lang fine">
              {complete ? <><Icon name="spark" />{R.translated}</> : trStatus === 'loading' ? R.translating : R.english}
            </p>
          )}

          {step.inspect && (
            <fieldset className="rp-found">
              <legend>{R.found}</legend>
              <p className="fine">{B.expectLine(B.expects[predicted ?? 'dry'])}</p>
              {FINDINGS.map((f) => (
                <label key={f.id} className="rp-radio"><input type="radio" name="found" value={f.id} checked={found === f.id} onChange={() => setFound(f.id)} />{R.findings[f.id] ?? f.label}</label>
              ))}
              {(found === 'outer' || found === 'inner') && (
                <div className="rp-size" role="group" aria-label="Rough size">
                  {SIZES.map((z) => <button type="button" key={z.id} className="btn-quiet" aria-pressed={size === z.id} onClick={() => setSize(z.id)}>{R.sizes[z.id] ?? z.label}</button>)}
                </div>
              )}
              {found && <p className={`rp-compare${found === predicted ? ' is-match' : ''}`}>{found === predicted ? R.match : found === 'nothing' ? R.nothingFound : R.other}</p>}
            </fieldset>
          )}

          <div className="rp-nav">
            <button type="button" className="btn" disabled={i === 0} onClick={() => goTo(i - 1)}><Icon name="left" />{R.back}</button>
            {i < steps.length - 1
              ? <button type="button" className="btn primary" onClick={() => goTo(i + 1)}>{R.next}<Icon name="right" /></button>
              : <button type="button" className="btn primary" disabled={!!closed} onClick={close}><Icon name="check" />{closed ? R.closed : predicted && !found ? R.recordFirst : R.close}</button>}
            <button type="button" className="btn-quiet" aria-pressed={speak} onClick={() => setSpeak(!speak)}><Icon name="speaker" />{speak ? R.reading : R.read}</button>
          </div>
          <p className="fine">{R.arrows}</p>
        </aside>
      </div>

      {closed && <Closed rec={closed} repairs={repairs} />}
      <AskNaadi page="repair" step={step.title} />
      <RepairLog repairs={repairs} clear={clearRepairs} />
    </section>
  );
}

/** The closed job: predicted against found, the seal, and what NAADI would learn. */
function Closed({ rec, repairs }: { rec: RepairRecord; repairs: RepairRecord[] }) {
  const B = useUi().bench;
  const sealed = repairs[repairs.length - 1];
  const rows = useMemo(() => {
    const rules = ['BRG-OR-01', 'BRG-IR-01', 'BRG-LUB-02'];
    const n = repairs.filter((r) => r.found !== NOT_BEARING).length;
    return rules.map((id) => {
      const h = HYPOTHESES.find((x) => x.id === id)!;
      const c = repairs.filter((r) => r.foundRule === id).length;
      return { id, name: h.name, before: h.prior, after: (N0 * h.prior + c) / (N0 + n), c };
    });
  }, [repairs]);
  const n = repairs.filter((r) => r.found !== NOT_BEARING).length;
  return (
    <div className="region rp-closed" role="status">
      <div className="rp-closed-head">
        <div>
          <h2><Icon name="check" />{B.closedH}</h2>
          <p className="sub">{B.closedP(rec.job, rec.machineName, rec.minutes, rec.planned)}<b>{rec.fault}</b>{rec.found === NOT_BEARING ? B.asPlanned : <>{B.found}<b>{rec.found.toLowerCase()}</b>{rec.size ? `, ${rec.size.toLowerCase()}` : ''}.</>}</p>
        </div>
        <p className={`rp-verdict${rec.matched ? ' is-match' : ''}`}>{rec.found === NOT_BEARING ? B.verdict.planned : rec.matched ? B.verdict.yes : B.verdict.no}</p>
      </div>
      <div className="rp-closed-grid">
        <div>
          <h3>{B.learnsH}</h3>
          <p className="fine">{B.learnsP(n)}</p>
          <table className="rp-learn">
            <thead><tr><th>{B.cols[0]}</th><th className="num">{B.cols[1]}</th><th className="num">{B.cols[2]}</th><th className="num">{B.cols[3]}</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.id}><td>{r.name} <span className="mono fine">{r.id}</span></td><td className="num">{r.c}</td><td className="num">{(r.before * 100).toFixed(1)}%</td><td className="num"><b>{(r.after * 100).toFixed(1)}%</b> {r.after > r.before + 1e-9 ? '▲' : r.after < r.before - 1e-9 ? '▼' : ''}</td></tr>)}</tbody>
          </table>
        </div>
        <div className="rp-next">
          <h3>{B.nextH}</h3>
          <p>{B.nextP}</p>
          <div className="actions">
            <Link className="btn primary" href="/lab">{B.learnNew}<Icon name="right" /></Link>
            <Link className="btn" href="/floor">{B.backFloor2}</Link>
          </div>
          {sealed?.hash && <p className="fine">{B.sealed} <span className="mono">#{sealed.hash.slice(0, 12)}</span> {B.overBefore}</p>}
        </div>
      </div>
    </div>
  );
}

/** Every closed job on this device, sealed one onto the next. */
function RepairLog({ repairs, clear }: { repairs: RepairRecord[]; clear: () => void }) {
  const B = useUi().bench;
  const check = useMemo(() => verifyRecords(repairs), [repairs]);
  if (!repairs.length) return null;
  const download = () => {
    const blob = new Blob([JSON.stringify({ about: 'NAADI repair records. Each hash is SHA-256 over [prev, the record as canonical JSON with sorted keys].', check, records: repairs }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `naadi-repairs-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="region rp-log">
      <div className="region-head"><div>
        <h2>{B.logH}</h2>
        <p className="sub">{B.logP} {check.ok ? B.logOk(check.sealed) : B.logBroken((check.brokenAt ?? 0) + 1)}</p>
      </div></div>
      <ol className="rp-records">
        {[...repairs].reverse().map((r) => (
          <li key={r.hash ?? r.at}>
            <span className="mono">{new Date(r.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
            <b>{r.machineName}</b>
            <span>{r.rule} · {r.found === NOT_BEARING ? r.job.toLowerCase() : `found ${r.found.toLowerCase()}`}{r.size ? `, ${r.size.toLowerCase()}` : ''} · {r.minutes} min</span>
            <span className={`rp-mark${r.matched ? ' is-match' : ''}`}>{r.found === NOT_BEARING ? 'done' : r.matched ? 'confirmed' : 'not confirmed'}</span>
            <span className="mono fine">#{r.hash?.slice(0, 8)}</span>
          </li>
        ))}
      </ol>
      <p className="fine"><button type="button" className="btn-quiet" onClick={download}>Download the records</button> <button type="button" className="btn-quiet" onClick={clear}>Clear</button></p>
    </div>
  );
}
