'use client';
// The model card: a simulation study of NAADI's maths, run in this tab. Bearings with random
// onsets and wear rates run to failure; healthy machines run for months. Every forecast is
// made only from the cards seen at the time, and is then scored against what happened.
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createStudy, STUDY_DEFAULTS, studyEnv, type FaultyRun, type StudyOptions, type StudyResult } from '@/lib/model/study';
import { activeSetup, isDefault } from '@/lib/model/setup';
import { FORECAST } from '@/lib/model/shed';
import { inr, pct } from '@/lib/model/core';
import { useWidth } from '@/lib/hooks';
import { hideTip, tipAt, tipOn } from '@/lib/store';
import { Icon } from '@/components/shell/Icons';
import { Count } from '@/components/shell/Count';
import { Switch } from '@/components/shell/Switch';
import { useUi, type UiText } from '@/lib/ui-text';

const GRID = 'rgba(64,108,98,.11)', GRID_B = 'rgba(64,108,98,.26)';
const r2 = (v: number) => Math.round(v * 100) / 100;

export function ModelCard() {
  // a setup chosen in the bar is studied by default; the plain demo keeps the generic study the docs quote
  const forSetup = (): StudyOptions => { const env = studyEnv(); return { ...STUDY_DEFAULTS, env, accelerate: env.accelerate }; };
  const [opts, setOpts] = useState<StudyOptions>(() => (isDefault(activeSetup()) ? STUDY_DEFAULTS : forSetup()));
  const [res, setRes] = useState<StudyResult | null>(null);
  const [progress, setProgress] = useState(0);
  // run the study in small slices so the page stays responsive
  useEffect(() => {
    let cancelled = false;
    const s = createStudy(opts);
    let timer = 0;
    const tick = () => {
      if (cancelled) return;
      const done = s.step(28);
      setProgress(s.progress);
      if (done) setRes(s.result());
      else timer = window.setTimeout(tick, 0);
    };
    timer = window.setTimeout(tick, 30);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [opts]);
  const running = !res || res.opts !== opts;
  const set = (p: Partial<StudyOptions>) => setOpts((o) => ({ ...o, ...p }));
  const M = useUi().mc;

  return (
    <section className="view-model" aria-labelledby="model-title">
      <div className="region model-head">
        <div>
          <h1 id="model-title">{M.title}</h1>
          <p className="sub">{M.sub(opts.faulty, opts.healthy, opts.months)}</p>
          <p className="fine">{M.fine}</p>
          <div className={`model-stats${running ? ' is-running' : ''}`} aria-live="polite">
            {running && !res ? (
              <p className="model-progress">{M.simulating(opts.faulty + opts.healthy)} <b className="mono">{Math.round(progress * 100)}%</b></p>
            ) : res && (
              <dl>
                <div><dt>{M.detected}</dt><dd><Count className="num-xl" value={res.detected} format={pct} /></dd></div>
                <div><dt>{M.warning}</dt><dd><Count className="num-xl" value={res.lead.p50} format={(v) => v.toFixed(1)} /><span className="num-unit">{M.days}</span></dd></div>
                <div><dt>{M.inside}</dt><dd><Count className="num-xl" value={res.coverage.all} format={pct} /></dd></div>
                <div><dt>{M.falseIn(res.healthyMonths)}</dt><dd><Count className="num-xl" value={res.falseAlarms} format={(v) => String(Math.round(v))} /></dd></div>
                <div className="is-wide"><dt>{M.perBearing(inr(res.costs.rtf))}</dt><dd><Count className="num-xl" value={res.costs.policy} format={inr} /></dd></div>
              </dl>
            )}
            {running && res && <p className="model-progress">{M.rerun} <b className="mono">{Math.round(progress * 100)}%</b></p>}
          </div>
        </div>
        <div className="model-controls">
          <Switch label={M.sw.setup} detail={opts.env ? opts.env.label : M.sw.generic} on={!!opts.env} onChange={(v) => setOpts(v ? { ...forSetup(), seed: opts.seed } : { ...STUDY_DEFAULTS, seed: opts.seed })} />
          <Switch label={M.sw.accel} detail={M.sw.accelD} on={opts.accelerate} onChange={(v) => set({ accelerate: v })} />
          <Switch label={M.sw.prior} detail={M.sw.priorD(Math.round((opts.method === 'first' ? 0.25 : FORECAST.prior) * 100))} on={opts.prior} onChange={(v) => set({ prior: v })} />
          <Switch label={M.sw.curve} detail={M.sw.curveD} on={opts.curvature} disabled={opts.method === 'first'} onChange={(v) => set({ curvature: v })} />
          <Switch label={M.sw.first} detail={M.sw.firstD} on={opts.method === 'first'} onChange={(v) => set({ method: v ? 'first' : 'current' })} />
          <div className="actions">
            <button type="button" className="btn" onClick={() => set({ seed: opts.seed + 1 })} disabled={running}><Icon name="play" />{M.newBearings}</button>
            <button type="button" className="btn-quiet" onClick={() => setOpts(STUDY_DEFAULTS)} disabled={opts === STUDY_DEFAULTS}>{M.generic}</button>
            <span className="mono model-seed">{M.seed} {opts.seed}</span>
          </div>
        </div>
      </div>

      {res && (
        <div className={`model-grid${running ? ' is-stale' : ''}`}>
          <div className="region mc-calib">
            <h2>{M.honestH}</h2>
            <p className="sub">{M.honestSub}</p>
            <PitChart res={res} />
            <dl className="mc-stats">
              <div><dt>{M.st.inside}</dt><dd className="mono">{pct(res.coverage.all)}</dd><dd>{M.st.insideD(res.coverage.n.toLocaleString('en-IN'))}</dd></div>
              <div><dt>{M.st.before}</dt><dd className="mono">{pct(res.early10)}</dd><dd>{M.st.beforeD}</dd></div>
              <div><dt>{M.st.after}</dt><dd className="mono">{pct(res.late90)}</dd><dd>{M.st.afterD}</dd></div>
              <div><dt>{M.st.first}</dt><dd className="mono">{pct(res.coverage.early)}</dd><dd>{M.st.firstD}</dd></div>
            </dl>
            <p className="mc-read">{reading(res, M.read)}</p>
          </div>

          <div className="region mc-runs">
            <h2>{M.runsH}</h2>
            <p className="sub">{M.runsSub}</p>
            <RunsChart runs={res.runs} />
          </div>

          <div className="region mc-detect">
            <h2>{M.leadH}</h2>
            <p className="sub">{M.leadSub}</p>
            <LeadChart res={res} />
          </div>

          <div className="region mc-policy">
            <h2>{M.saveH}</h2>
            <p className="sub">{M.saveSub}</p>
            <PolicyCells res={res} />
          </div>

          <div className="region mc-false">
            <h2>{M.falseH}</h2>
            <p className="big mono">{res.falseAlarms}</p>
            <p className="sub">{M.falseSub(res.healthyMonths, res.watchOnHealthy)}</p>
          </div>

          <div className="region mc-limits">
            <h2>{M.changedH}</h2>
            <p>{M.changed1} <em>{M.sw.first}</em> {M.changed2}</p>
            <h3>{M.limits}</h3>
            <ul className="limits">
              <li><b>{M.lim1}</b> {M.lim1p} <em>{M.sw.curve}</em> {M.lim1q}</li>
              <li><b>{M.lim2}</b> {M.lim2p}</li>
              <li><b>{M.lim3}</b> {M.lim3p}</li>
            </ul>
          </div>

          <div className="region mc-public">
            <h2>{M.pubH}</h2>
            <p className="sub">{M.pubSub}</p>
            <div className="table-wrap">
              <table>
                <thead><tr>{M.pubHead.map((h) => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>
                  {['NASA IMS bearings', 'CWRU bearing data', 'MIMII'].map((name, i) => <tr key={name}><td>{name}</td><td>{M.pub[i][0]}</td><td>{M.pub[i][1]}</td><td>{M.pending}</td></tr>)}
                </tbody>
              </table>
            </div>
            <p className="fine">{M.notes} <Link href="https://github.com/vizsh/Naadi/blob/main/docs/11-model-card.md">docs/11</Link>. {M.computed} <code>src/lib/model/study.ts</code> {M.fromSeed(res.opts.seed)}</p>
          </div>
        </div>
      )}
    </section>
  );
}

/** What the calibration chart says, in one sentence, from the numbers themselves. */
function reading(res: StudyResult, R: UiText['mc']['read']) {
  const { all } = res.coverage;
  if (res.early10 > 0.3) return R.late(pct(res.early10));
  if (res.late90 > 0.15) return R.early(pct(res.late90));
  if (all > 0.84) return R.wide(pct(res.early10));
  if (all < 0.72) return R.over;
  return R.ok;
}

function PitChart({ res }: { res: StudyResult }) {
  const wrap = useRef<HTMLDivElement>(null);
  const W = useWidth(wrap) || 560;
  const H = 220, m = { l: 40, r: 12, t: 16, b: 40 };
  const pw = W - m.l - m.r, ph = H - m.t - m.b;
  const total = res.pitBins.reduce((s, v) => s + v, 0) || 1;
  const shares = res.pitBins.map((v) => v / total);
  const top = Math.max(0.3, ...shares) * 1.08;
  const Y = (v: number) => r2(m.t + ph - (v / top) * ph);
  const bw = pw / 10;
  const M = useUi().mc;
  return (
    <div className="chart" ref={wrap}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Histogram of where failures fell in their forecasts" onPointerLeave={hideTip}>
        {[0, 0.1, 0.2, 0.3, 0.4, 0.5].filter((v) => v <= top).map((v) => (
          <g key={v}>
            <line x1={m.l} x2={m.l + pw} y1={Y(v)} y2={Y(v)} stroke={v === 0 ? GRID_B : GRID} />
            <text x={m.l - 6} y={Y(v) + 4} className="t-num" textAnchor="end">{Math.round(v * 100)}%</text>
          </g>
        ))}
        {shares.map((v, i) => (
          <rect key={i} x={r2(m.l + i * bw + 2)} y={Y(v)} width={r2(bw - 4)} height={r2(Y(0) - Y(v))}
            fill={i === 0 ? 'var(--act)' : i === 9 ? 'var(--ink-3)' : 'var(--ink)'}
            {...tipOn((e: React.PointerEvent) => tipAt(e, `${pct(v)} of failures`, [i === 0 ? 'before P10: the forecast was too late' : i === 9 ? 'after P90: the forecast was too early' : `between P${i * 10} and P${i * 10 + 10}`]))} />
        ))}
        <line x1={m.l} x2={m.l + pw} y1={Y(0.1)} y2={Y(0.1)} stroke="var(--ink)" strokeDasharray="4 3" />
        <text x={m.l + pw} y={Y(0.1) - 6} className="t-cap" textAnchor="end">{M.honest10}</text>
        {['P10', 'P20', 'P30', 'P40', 'P50', 'P60', 'P70', 'P80', 'P90'].map((l, i) => <text key={l} x={r2(m.l + (i + 1) * bw)} y={m.t + ph + 15} className="t-num" textAnchor="middle">{l}</text>)}
        <text x={m.l} y={H - 4} className="t-cap">{M.earlier}</text>
        <text x={m.l + pw} y={H - 4} className="t-cap" textAnchor="end">{M.later}</text>
      </svg>
    </div>
  );
}

function RunsChart({ runs }: { runs: FaultyRun[] }) {
  const wrap = useRef<HTMLDivElement>(null);
  const W = useWidth(wrap) || 900;
  const pick = useMemo(() => runs.filter((r) => r.checks.length >= 6).slice(0, 3), [runs]);
  const cols = W < 700 ? 1 : pick.length || 1, gap = 24;
  const cw = Math.floor((W - gap * (cols - 1)) / cols), H = 240, m = { l: 34, r: 8, t: 18, b: 38 };
  const M = useUi().mc;
  return (
    <div className="chart mc-runs-row" ref={wrap}>
      {pick.map((run) => {
        const pw = cw - m.l - m.r, ph = H - m.t - m.b;
        const xMax = Math.max(4, Math.ceil((run.lead ?? 1) + 0.5));
        const yMax = Math.max(4, Math.ceil(Math.max(run.lead ?? 1, ...run.checks.map((c) => Math.min(c.p90, 60))) / 2) * 2);
        const X = (d: number) => r2(m.l + (d / xMax) * pw);
        const Y = (d: number) => r2(m.t + ph - (Math.min(d, yMax) / yMax) * ph);
        const lead = run.lead ?? 0;
        return (
          <svg key={run.id} width={r2(cw)} height={H} viewBox={`0 0 ${r2(cw)} ${H}`} role="img" aria-label={`Bearing ${run.id + 1}: forecasts against the real time left`} onPointerLeave={hideTip}>
            {Array.from({ length: Math.floor(yMax / 2) + 1 }, (_, i) => i * 2).map((d) => (
              <g key={d}>
                <line x1={m.l} x2={m.l + pw} y1={Y(d)} y2={Y(d)} stroke={d % 10 ? GRID : GRID_B} />
                {d % 4 === 0 && d < yMax && <text x={m.l - 5} y={Y(d) + 4} className="t-num" textAnchor="end">{d}</text>}
              </g>
            ))}
            <line x1={X(0)} x2={X(lead)} y1={Y(lead)} y2={Y(0)} stroke="var(--ink)" strokeWidth="1.5" />
            {run.checks.map((c) => (
              <g key={c.k} {...tipOn((e: React.PointerEvent) => tipAt(e, `Day ${c.age.toFixed(1)} after detection`, [`Forecast P10 ${c.p10.toFixed(1)} · P50 ${c.p50.toFixed(1)} · P90 ${c.p90.toFixed(1)} d`, `Really left: ${c.remaining.toFixed(1)} d`]))}>
                <rect x={X(c.age) - 6} y={m.t} width="12" height={ph} fill="transparent" />
                <line x1={X(c.age)} x2={X(c.age)} y1={Y(c.p10)} y2={Y(c.p90)} stroke={c.pit <= 0.1 ? 'var(--act)' : 'var(--ink-3)'} strokeWidth="5" />
                <rect x={X(c.age) - 3} y={Y(c.p50) - 1} width="6" height="2" fill="var(--paper-hi)" />
              </g>
            ))}
            {Array.from({ length: Math.floor(xMax / 2) + 1 }, (_, i) => i * 2).map((d) => <text key={d} x={X(d)} y={m.t + ph + 15} className="t-num" textAnchor="middle">{d}</text>)}
            <text x={m.l + pw} y={H - 2} className="t-cap" textAnchor="end">{M.afterDet}</text>
            <text x={m.l - 5} y={m.t + 4} className="t-cap" textAnchor="end">{M.dLeft}</text>
            <text x={m.l + pw} y={m.t + 10} className="t-cap" textAnchor="end">{M.bearingW(run.id + 1, lead.toFixed(1))}</text>
          </svg>
        );
      })}
    </div>
  );
}

function LeadChart({ res }: { res: StudyResult }) {
  const wrap = useRef<HTMLDivElement>(null);
  const W = useWidth(wrap) || 560;
  const leads = res.runs.map((r) => r.lead).filter((l): l is number => l !== null && l > 0);
  const maxD = Math.max(20, Math.ceil(Math.max(...leads, 0) / 5) * 5);
  const bins = Array.from({ length: maxD }, () => 0);
  for (const l of leads) bins[Math.min(maxD - 1, Math.floor(l))]++;
  const m = { l: 8, r: 8, t: 10, b: 34 };
  const pw = W - m.l - m.r;
  const pitch = Math.max(3, Math.floor(pw / maxD));
  const cell = Math.max(2, pitch - 1);
  const rows = Math.max(...bins, 1);
  const H = m.t + rows * (cell + 1) + m.b;
  const X = (d: number) => r2(m.l + d * pitch);
  const M = useUi().mc;
  return (
    <div className="chart" ref={wrap}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Days of warning before failure, one cell per bearing">
        {bins.map((c, d) => Array.from({ length: c }, (_, j) => (
          <rect key={`${d}-${j}`} x={X(d)} y={r2(m.t + (rows - 1 - j) * (cell + 1))} width={cell} height={cell} fill="var(--ink)" />
        )))}
        <line x1={m.l} x2={m.l + maxD * pitch} y1={m.t + rows * (cell + 1) + 2} y2={m.t + rows * (cell + 1) + 2} stroke={GRID_B} />
        {Array.from({ length: maxD / 5 + 1 }, (_, i) => i * 5).map((d) => <text key={d} x={X(d)} y={m.t + rows * (cell + 1) + 16} className="t-num" textAnchor="middle">{d}</text>)}
        <line x1={X(res.lead.p50)} x2={X(res.lead.p50)} y1={m.t} y2={m.t + rows * (cell + 1)} stroke="var(--paper-hi)" strokeWidth="3" />
        <line x1={X(res.lead.p50)} x2={X(res.lead.p50)} y1={m.t} y2={m.t + rows * (cell + 1)} stroke="var(--ink)" strokeWidth="1" strokeDasharray="3 2" />
        <text x={X(res.lead.p50) + 4} y={m.t + 9} className="t-cap">{M.median(res.lead.p50.toFixed(1))}</text>
        <text x={m.l + maxD * pitch} y={H - 4} className="t-cap" textAnchor="end">{M.leadAxis(res.lead.min.toFixed(1), res.lead.p10.toFixed(1))}</text>
      </svg>
    </div>
  );
}

function PolicyCells({ res }: { res: StudyResult }) {
  const wrap = useRef<HTMLDivElement>(null);
  const W = useWidth(wrap) || 560;
  const per = Math.max(10, Math.min(40, Math.floor(W / 14)));
  const pitch = Math.floor(W / per), cell = pitch - 2;
  const rows = Math.ceil(res.runs.length / per);
  const H = rows * pitch;
  const fill = { sunday: '#E2E6DD', now: 'var(--watch)', breakdown: 'var(--act)' } as const;
  const M = useUi().mc;
  return (
    <>
      <div className="chart" ref={wrap}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Outcome of the repair policy for every simulated bearing" onPointerLeave={hideTip}>
          {res.runs.map((r, i) => (
            <rect key={r.id} x={(i % per) * pitch} y={Math.floor(i / per) * pitch} width={cell} height={cell} fill={fill[r.outcome]}
              {...tipOn((e: React.PointerEvent) => tipAt(e, r.outcome === 'sunday' ? 'Repaired on a Sunday' : r.outcome === 'now' ? 'Stopped at the next shift change' : 'Broke down first', [`Bearing ${r.id + 1}: ${r.lead?.toFixed(1) ?? '–'} d of warning`, inr(r.cost)]))} />
          ))}
        </svg>
      </div>
      <ul className="legend mc-legend">
        <li><svg className="sw" viewBox="0 0 10 10"><rect width="10" height="10" fill="#E2E6DD" /></svg>{M.sunday} · {res.costs.sunday}</li>
        <li><svg className="sw" viewBox="0 0 10 10"><rect width="10" height="10" fill="var(--watch)" /></svg>{M.early} · {res.costs.now}</li>
        <li><svg className="sw" viewBox="0 0 10 10"><rect width="10" height="10" fill="var(--act)" /></svg>{M.broke} · {res.costs.breakdown}</li>
      </ul>
      <p className="mc-money">{M.money(inr(res.costs.policy), inr(res.costs.rtf), inr(res.costs.saving))}</p>
    </>
  );
}
