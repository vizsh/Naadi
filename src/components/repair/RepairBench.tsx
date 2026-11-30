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
import { AskNaadi } from '@/components/ask/AskNaadi';
import { useTranslated } from '@/lib/ai/useTranslated';
import { stepStrings } from '@/lib/ai/strings';

const fmt = (min: number) => (min < 60 ? `${Math.round(min)} min` : `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')} min`);
const clock = (ms: number) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const NOT_BEARING = 'Not a bearing job';
const N0 = 20; // pseudo-repairs behind each prior: twenty repairs' worth of belief before this device's own

export function RepairBench() {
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

  const [i, setI] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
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
        bench.current = new B(host.current, proc.damage, bearing.name, reduced);
        setStatus('ready');
      } catch { if (!gone) setStatus('failed'); }
    })();
    return () => { gone = true; bench.current?.dispose(); bench.current = null; };
  }, [proc, bearing.name, reduced]);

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
        <h1 id="rp-title">Nothing to repair</h1>
        <p className="sub">In this fortnight nothing on {heroName()} has left its normal, so there is no job to walk through. Choose a fault in the setup row to rehearse its repair.</p>
        <Link className="link" href="/floor">Back to the shed floor<Icon name="right" /></Link>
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
          <Link className="link back" href={`/machine/${model.loom.id}`}><Icon name="left" />Case file</Link>
          <h1 id="rp-title">{proc.title}</h1>
          <p className="status-line">
            <StatusIcon state="act" /><strong>{heroName()}</strong>
            <span>{fault.label}{fault.bearing ? ` · ${bearing.name}` : ''} · {fault.action}</span>
          </p>
          <p className={`rp-approval${approved ? ' is-ok' : ''}`}>
            {approved
              ? <><Icon name="check" /><span>Approved by the owner, for {model.cost.best.when}: about {inr(model.cost.best.E)} expected.</span></>
              : <><Icon name="eye" /><span>A rehearsal: the owner has not approved this repair yet. <Link className="link" href="/agents">The owner&apos;s gate<Icon name="right" /></Link></span></>}
          </p>
        </div>
        <dl className="rp-stats">
          <div><dt>steps</dt><dd className="num-xl">{steps.length}</dd></div>
          <div><dt>estimate</dt><dd className="num-xl">{fmt(planned)}</dd></div>
          <div><dt>of a {windowH}-hour window</dt><dd className="num-xl">{Math.round((planned / (windowH * 60)) * 100)}%</dd></div>
        </dl>
      </div>

      <div className="rp-grid">
        <div className="region rp-stage-wrap">
          <div className="rp-stage">
            <div ref={host} className="rp-canvas" onPointerMove={(e) => { if (e.buttons) return setHover(null); setHover(bench.current?.pick(e.clientX, e.clientY) ?? null); }} onPointerLeave={() => setHover(null)}
              role="img" aria-label={`3D bench: ${step.title}. The parts this step works on are outlined.`} />
            {status === 'loading' && <p className="rp-note" role="status">Setting out the bench…</p>}
            {status === 'failed' && <p className="rp-note">3D is not available on this device. Every step is written out beside the bench.</p>}
            {tag && hover && <div className="tag rp-tag" style={{ left: hover.x, top: hover.y }}><strong>{tag.name}</strong><span>{tag.detail}</span></div>}
            <p className="rp-chip mono">Step {i + 1} of {steps.length}</p>
            <p className="rp-hint">Outlined in vermilion: what this step works on · drag to turn · scroll to zoom</p>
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
          <p className="rp-step mono">Step {i + 1} of {steps.length} · estimate {s(step.minutes)} · on this step {clock(elapsedStep)}</p>
          <div lang={complete ? lang : 'en'} className="rp-text">
            <h2>{tr(step.title)}</h2>
            <ol className="rp-do">{step.do.map((d) => <li key={d}>{tr(d)}</li>)}</ol>
            <ul className="rp-tools" aria-label="Tools">{step.tools.map((t) => <li key={t}>{tr(t)}</li>)}</ul>
            {step.safety && <p className="rp-safety"><strong>Safety.</strong> {tr(step.safety)}</p>}
            {step.why && <p className="rp-why"><strong>Why.</strong> {tr(step.why)}</p>}
          </div>
          {lang !== 'en' && (
            <p className="rp-lang fine">
              {complete ? <><Icon name="spark" />Machine-translated by a Lyzr agent; numbers kept as in English. Check with a native speaker.</>
                : trStatus === 'loading' ? 'Translating this step…'
                : 'Shown in English: no translation of this step yet (a Lyzr translator on the server makes one).'}
            </p>
          )}

          {step.inspect && (
            <fieldset className="rp-found">
              <legend>What did you find?</legend>
              <p className="fine">NAADI expects {predicted === 'outer' ? 'a pit or flaking on the outer race, in the load zone at the bottom' : predicted === 'inner' ? 'a pit or flaking on the inner race' : 'a dry, dark race with no grease film'}. Record what is there, not what was expected.</p>
              {FINDINGS.map((f) => (
                <label key={f.id} className="rp-radio"><input type="radio" name="found" value={f.id} checked={found === f.id} onChange={() => setFound(f.id)} />{f.label}</label>
              ))}
              {(found === 'outer' || found === 'inner') && (
                <div className="rp-size" role="group" aria-label="Rough size">
                  {SIZES.map((z) => <button type="button" key={z.id} className="btn-quiet" aria-pressed={size === z.id} onClick={() => setSize(z.id)}>{z.label}</button>)}
                </div>
              )}
              {found && <p className={`rp-compare${found === predicted ? ' is-match' : ''}`}>{found === predicted ? 'Found what NAADI predicted.' : found === 'nothing' ? 'Nothing visible: NAADI may have been early, or the damage is under the surface. Record it all the same.' : 'Found something other than NAADI predicted: this is exactly the record that corrects it.'}</p>}
            </fieldset>
          )}

          <div className="rp-nav">
            <button type="button" className="btn" disabled={i === 0} onClick={() => goTo(i - 1)}><Icon name="left" />Back</button>
            {i < steps.length - 1
              ? <button type="button" className="btn primary" onClick={() => goTo(i + 1)}>Done, next<Icon name="right" /></button>
              : <button type="button" className="btn primary" disabled={!!closed} onClick={close}><Icon name="check" />{closed ? 'Job closed' : predicted && !found ? 'Record the finding first' : 'Close the job'}</button>}
            <button type="button" className="btn-quiet" aria-pressed={speak} onClick={() => setSpeak(!speak)}><Icon name="speaker" />{speak ? 'Reading aloud' : 'Read aloud'}</button>
          </div>
          <p className="fine">Arrow keys move between steps. Generic workshop practice; the motor&apos;s own manual comes first.</p>
        </aside>
      </div>

      {closed && <Closed rec={closed} repairs={repairs} />}
      <AskNaadi page="repair" step={step.title} />
      <RepairLog repairs={repairs} clear={clearRepairs} />
    </section>
  );
}

const s = (m: number) => `${m} min`;

/** The closed job: predicted against found, the seal, and what NAADI would learn. */
function Closed({ rec, repairs }: { rec: RepairRecord; repairs: RepairRecord[] }) {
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
          <h2><Icon name="check" />Job closed and sealed</h2>
          <p className="sub">{rec.job} on {rec.machineName}: {rec.minutes} min against an estimate of {rec.planned} min. NAADI predicted <b>{rec.fault}</b>{rec.found === NOT_BEARING ? '; the job was done as planned.' : <>; the mistri found <b>{rec.found.toLowerCase()}</b>{rec.size ? `, ${rec.size.toLowerCase()}` : ''}.</>}</p>
        </div>
        <p className={`rp-verdict${rec.matched ? ' is-match' : ''}`}>{rec.found === NOT_BEARING ? 'Done as planned' : rec.matched ? 'Prediction confirmed' : 'Prediction not confirmed'}</p>
      </div>
      <div className="rp-closed-grid">
        <div>
          <h3>What NAADI learns</h3>
          <p className="fine">Each cause&apos;s prior, updated from the {n} {n === 1 ? 'repair' : 'repairs'} recorded on this device, counted on top of twenty repairs&apos; worth of the rulebook&apos;s own belief. Shown, not yet applied to the model: feeding repair records back into the diagnosis is on the roadmap.</p>
          <table className="rp-learn">
            <thead><tr><th>Cause</th><th className="num">Found</th><th className="num">Prior now</th><th className="num">After these repairs</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.id}><td>{r.name} <span className="mono fine">{r.id}</span></td><td className="num">{r.c}</td><td className="num">{(r.before * 100).toFixed(1)}%</td><td className="num"><b>{(r.after * 100).toFixed(1)}%</b> {r.after > r.before + 1e-9 ? '▲' : r.after < r.before - 1e-9 ? '▼' : ''}</td></tr>)}</tbody>
          </table>
        </div>
        <div className="rp-next">
          <h3>Next</h3>
          <p>Teach NAADI the machine&apos;s new normal with the kit back on its mark. The first cards should come back clean.</p>
          <div className="actions">
            <Link className="btn primary" href="/lab">Learn the new normal<Icon name="right" /></Link>
            <Link className="btn" href="/floor">Back to the floor</Link>
          </div>
          {sealed?.hash && <p className="fine">Sealed <span className="mono">#{sealed.hash.slice(0, 12)}</span> over the record before it.</p>}
        </div>
      </div>
    </div>
  );
}

/** Every closed job on this device, sealed one onto the next. */
function RepairLog({ repairs, clear }: { repairs: RepairRecord[]; clear: () => void }) {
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
        <h2>Repair records on this device</h2>
        <p className="sub">What each job found against what NAADI predicted. {check.ok ? `Chain verified: ${check.sealed} ${check.sealed === 1 ? 'record' : 'records'}, each sealed over the one before.` : `Broken at record ${(check.brokenAt ?? 0) + 1}: changed after it was written.`}</p>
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
