'use client';
// "Your data": NAADI's pipeline on a real recording. Drop one long recording (cut into cards) or
// a run-to-failure set of files (a card each, timed by the stamps in their names, as the NASA IMS
// set is), say how many of the first cards were healthy, and read the same card chain, change
// point, forecast, envelope spectrum and ranked causes the demo shows, computed from the samples.
// Nothing leaves the device.
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ASSESS_DEFAULTS, assess, duration, extractCard, type Assessment, type CardFeatures, type CardInput } from '@/lib/analyse/pipeline';
import { BEARINGS, ENV_DF, HOLE_NAMES, type BearingSpec } from '@/lib/analyse/dsp';
import { cardsFrom, isAudio, readSignal, stampOf } from '@/lib/analyse/ingest';
import { SAMPLE, sampleRun, type SampleFault } from '@/lib/analyse/sample';
import { Icon, StatusIcon } from '@/components/shell/Icons';
import { hideTip, tipAt } from '@/lib/store';
import { Posterior } from '@/components/decide/Posterior';
import { EvidenceList } from '@/components/decide/EvidenceList';

const PAINT = { normal: '#E2E6DD', watch: '#D99A00', act: '#C8372A' } as const;
const r1 = (v: number) => Math.round(v * 10) / 10;
const yieldUI = () => new Promise((r) => setTimeout(r, 0));
const SAMPLE_LABEL: Record<SampleFault, string> = { or: 'Outer-race spall', ir: 'Inner-race spall', unb: 'Unbalance', none: 'Healthy throughout' };

interface Source { kind: 'files' | 'sample'; label: string; files?: File[]; fault?: SampleFault }

/** The shaft speed most likely in the signal: the strongest low-spectrum peak between 8 and 100 Hz
 *  across the healthy cards (a motor's 1× is usually the tallest line there). */
function estimateRpm(feats: CardFeatures[], healthy: number): number | null {
  const use = feats.slice(0, Math.max(1, healthy));
  let best = -Infinity, at = 0;
  for (let g = Math.round(8 / ENV_DF); g <= Math.round(100 / ENV_DF); g++) {
    const v = use.reduce((a, c) => a + c.low[g], 0) / use.length;
    if (v > best) { best = v; at = g; }
  }
  return at ? Math.round(at * ENV_DF * 60) : null;
}

export function Analyse() {
  const [source, setSource] = useState<Source | null>(null);
  const [feats, setFeats] = useState<CardFeatures[]>([]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  // how the files are read
  const [cardSeconds, setCardSeconds] = useState(2);
  const [textRate, setTextRate] = useState(20000);
  const [column, setColumn] = useState(0);
  const [spacing, setSpacing] = useState(600);
  // how they are judged
  const [healthyPct, setHealthyPct] = useState(30);
  const [rpm, setRpm] = useState(ASSESS_DEFAULTS.rpm);
  const [bearingId, setBearingId] = useState('6205');
  const [custom, setCustom] = useState<Pick<BearingSpec, 'n' | 'd' | 'D' | 'phi'>>({ n: 9, d: 7.94, D: 39.04, phi: 0 });
  const [replaceAt, setReplaceAt] = useState(ASSESS_DEFAULTS.replaceAt);
  // replay: read only the cards up to this one, as NAADI would have known them then (null: all)
  const [upto, setUpto] = useState<number | null>(null);
  const run = useRef(0);

  // read and featurise whenever the source or how it is read changes; a newer run cancels an older one
  useEffect(() => {
    if (!source) return;
    const id = ++run.current;
    let cancelled = false;
    (async () => {
      setError(null);
      const out: CardFeatures[] = [];
      try {
        if (source.kind === 'sample') {
          const cards = sampleRun(source.fault);
          for (let i = 0; i < cards.length; i++) {
            out.push(extractCard(cards[i]));
            if (i % 4 === 0) { setProgress({ done: i + 1, total: cards.length }); await yieldUI(); if (cancelled) return; }
          }
        } else if (source.files!.length === 1) {
          const f = source.files![0];
          setProgress({ done: 0, total: 1 });
          const sig = await readSignal(f, textRate, column);
          if (!sig.x.length) throw new Error(`No samples could be read from ${f.name}.`);
          const cards = cardsFrom([{ name: f.name, sig }], cardSeconds, spacing);
          if (cards.length < 6) throw new Error(`${f.name} is ${(sig.x.length / sig.sr).toFixed(1)} s long: at ${cardSeconds} s a card that makes ${cards.length} cards. Use shorter cards or a longer recording (at least six cards).`);
          for (let i = 0; i < cards.length; i++) {
            out.push(extractCard(cards[i]));
            if (i % 4 === 0) { setProgress({ done: i + 1, total: cards.length }); await yieldUI(); if (cancelled) return; }
          }
        } else {
          // one card per file, read one at a time so a thousand files never sit in memory together
          const files = [...source.files!].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
          const stamps = files.map((f) => stampOf(f.name));
          const timed = stamps.every((s) => s !== null);
          for (let i = 0; i < files.length; i++) {
            const sig = await readSignal(files[i], textRate, column);
            if (!sig.x.length) throw new Error(`No samples could be read from ${files[i].name}.`);
            const card: CardInput = { name: files[i].name, t: timed ? (stamps[i]! - stamps[0]!) : i * spacing, x: sig.x, sr: sig.sr };
            out.push(extractCard(card));
            setProgress({ done: i + 1, total: files.length });
            await yieldUI();
            if (cancelled) return;
          }
        }
      } catch (err) {
        if (run.current === id) { setError(err instanceof Error ? err.message : String(err)); setProgress(null); }
        return;
      }
      if (run.current !== id) return;
      setFeats(out);
      setProgress(null);
    })();
    return () => { cancelled = true; };
  }, [source, cardSeconds, textRate, column, spacing]);

  const bearing = bearingId === 'custom' ? custom : BEARINGS.find((b) => b.id === bearingId)!;
  const healthy = Math.max(2, Math.round((healthyPct / 100) * feats.length));
  const shown = Math.min(feats.length, Math.max(healthy + 3, upto ?? feats.length));
  const result = useMemo<Assessment | null>(() => {
    if (feats.length < 6) return null;
    return assess(feats.slice(0, shown), { healthy, rpm, bearing, replaceAt });
  }, [feats, shown, healthy, rpm, bearing, replaceAt]);

  const pickFiles = (list: FileList | null) => {
    if (!list || !list.length) return;
    const files = [...list];
    setFeats([]);
    setUpto(null);
    setSource({ kind: 'files', files, label: files.length === 1 ? files[0].name : `${files.length} files` });
  };
  const pickSample = (fault: SampleFault) => {
    setFeats([]);
    // opened fifteen cards into the fault, so there is still a forecast to read; slide on to the end
    setRpm(SAMPLE.rpm); setBearingId('6205'); setHealthyPct(33); setUpto(fault === 'none' ? null : 45);
    setSource({ kind: 'sample', fault, label: `Synthetic run to failure: ${SAMPLE_LABEL[fault].toLowerCase()}` });
  };
  const textFiles = source?.kind === 'files' && source.files!.some((f) => !isAudio(f.name));

  return (
    <section className="view-analyse" aria-labelledby="an-title">
      <div className="region an-head">
        <div>
          <h1 id="an-title">Run NAADI on your own recording</h1>
          <p className="sub">The same pipeline as the demo, on real samples: it learns your machine&apos;s normal from the stretch you say was healthy, punches a card for every stretch after it, finds the change, forecasts when it reaches the level you would replace the part at, and reads the shaft and bearing tones to rank the causes. Every file is read and analysed in this tab; nothing is uploaded.</p>
        </div>
      </div>

      <div className="an-input">
        <label
          className={`region an-drop${drag ? ' is-over' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); pickFiles(e.dataTransfer.files); }}
        >
          <input type="file" multiple className="sr-only" onChange={(e) => pickFiles(e.target.files)} />
          <strong>Drop a recording, or a folder&apos;s worth of files</strong>
          <span>One audio file (WAV, MP3, M4A, OGG, FLAC) is cut into cards. Several files are a card each, in name order: time stamps in the names (2004.02.12.10.32.39) set the time axis, as in the NASA IMS bearing set. Text files are read as numbers, one sample per line or in columns.</span>
          <span className="btn"><Icon name="mic" />Choose files</span>
        </label>
        <div className="region an-sample">
          <h2>No recording to hand?</h2>
          <p className="sub">A synthetic run to failure: an accelerometer on a 6205 bearing at 1,436 rpm, one second at 20 kHz every four hours, sixty cards, the fault starting at card {SAMPLE.onset + 1}.</p>
          <div className="an-sample-buttons">
            {(Object.keys(SAMPLE_LABEL) as SampleFault[]).map((f) => (
              <button key={f} type="button" className="btn" aria-pressed={source?.fault === f} onClick={() => pickSample(f)}>{SAMPLE_LABEL[f]}</button>
            ))}
          </div>
          <p className="fine">Synthetic, and labelled so wherever it is shown. The analysis that reads it is the real one.</p>
        </div>
      </div>

      {source && (
        <div className="region an-settings">
          <div className="an-fields">
            <h2>Reading</h2>
            {source.kind === 'files' && source.files!.length === 1 && <Field label="Card length, seconds" value={cardSeconds} step={0.5} min={0.2} onChange={setCardSeconds} />}
            {source.kind === 'files' && source.files!.length > 1 && <Field label="Time between files, seconds (when names carry no stamp)" value={spacing} step={60} min={1} onChange={setSpacing} />}
            {textFiles && <Field label="Sample rate of text files, Hz" value={textRate} step={1000} min={100} onChange={setTextRate} />}
            {textFiles && <Field label="Column (0 is the first)" value={column} step={1} min={0} onChange={setColumn} />}
            <p className="fine">{source.label} · {feats.length ? `${feats.length} cards of ${duration(feats[0].seconds)} at ${(feats[0].sr / 1000).toFixed(1)} kHz` : 'reading…'}</p>
          </div>
          <div className="an-fields">
            <h2>Judging</h2>
            <label className="an-field">
              <span>Healthy at the start: the first {healthyPct}% ({healthy} cards)</span>
              <input type="range" min={10} max={70} step={1} value={healthyPct} onChange={(e) => setHealthyPct(Number(e.target.value))} />
            </label>
            <div className="an-row">
              <Field label="Shaft speed, rpm" value={rpm} step={1} min={60} onChange={setRpm} />
              <button type="button" className="btn-quiet" disabled={!feats.length} onClick={() => { const v = estimateRpm(feats, healthy); if (v) setRpm(v); }}>Estimate from the signal</button>
            </div>
            <label className="an-field">
              <span>Drive-end bearing</span>
              <select value={bearingId} onChange={(e) => setBearingId(e.target.value)}>
                {BEARINGS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                <option value="custom">Another bearing…</option>
              </select>
            </label>
            {bearingId === 'custom' && (
              <div className="an-row">
                <Field label="Balls" value={custom.n} step={1} min={3} onChange={(v) => setCustom({ ...custom, n: v })} />
                <Field label="Ball ⌀ mm" value={custom.d} step={0.01} min={1} onChange={(v) => setCustom({ ...custom, d: v })} />
                <Field label="Pitch ⌀ mm" value={custom.D} step={0.01} min={5} onChange={(v) => setCustom({ ...custom, D: v })} />
                <Field label="Contact °" value={custom.phi} step={0.5} min={0} onChange={(v) => setCustom({ ...custom, phi: v })} />
              </div>
            )}
            <Field label="Replace at, × the edge of normal" value={replaceAt} step={1} min={2} onChange={setReplaceAt} />
            {feats.length > 0 && (
              <label className="an-field">
                <span>Read up to card {shown} of {feats.length}{shown < feats.length ? ': what NAADI knew then' : ''}</span>
                <input type="range" min={Math.min(feats.length, healthy + 3)} max={feats.length} step={1} value={shown} onChange={(e) => setUpto(Number(e.target.value))} />
              </label>
            )}
          </div>
        </div>
      )}

      {progress && (
        <div className="region an-progress" role="status">
          <p>Reading card {progress.done} of {progress.total}…</p>
          <div className="lab-progress"><i style={{ width: `${(100 * progress.done) / Math.max(1, progress.total)}%` }} /></div>
        </div>
      )}
      {error && <div className="region an-error" role="alert"><p><strong>Could not read that.</strong> {error}</p></div>}

      {result && !progress && <Results a={result} feats={feats} healthy={healthy} replaceAt={replaceAt} source={source!} />}
    </section>
  );
}

function Field({ label, value, onChange, step = 1, min }: { label: string; value: number; onChange: (v: number) => void; step?: number; min?: number }) {
  // the typed text, kept while it is mid-edit; a new value from outside (an estimate) replaces it
  const [text, setText] = useState(String(value));
  const [seen, setSeen] = useState(value);
  if (seen !== value) { setSeen(value); setText(String(value)); }
  return (
    <label className="an-field">
      <span>{label}</span>
      <input type="number" inputMode="decimal" step={step} min={min} value={text}
        onChange={(e) => { setText(e.target.value); const v = Number(e.target.value); if (Number.isFinite(v) && (min === undefined || v >= min)) onChange(v); }} />
    </label>
  );
}

// ------------------------------------------------------------ results
function Results({ a, feats, healthy, replaceAt, source }: { a: Assessment; feats: CardFeatures[]; healthy: number; replaceAt: number; source: Source }) {
  const last = a.cards[a.cards.length - 1];
  const top = a.ranked[0];
  const pastReplace = last.idx >= replaceAt;
  // a change with the last card back inside normal is still worth watching
  const state = !a.diagnosing ? 'normal' : last.state === 'normal' ? 'watch' : last.state;
  const headline = !a.diagnosing
    ? 'Inside its normal: nothing to act on.'
    : pastReplace ? `Past the replace-at level. Most likely ${top.name.toLowerCase()}.`
    : a.rul ? `Reaches the replace-at level in about ${duration(a.rul.p50 * 86400)}. Most likely ${top.name.toLowerCase()}.`
    : `Changed from normal. Most likely ${top.name.toLowerCase()}.`;
  const download = () => {
    const report = {
      source: source.label, synthetic: source.kind === 'sample', healthyCards: healthy, replaceAt,
      threshold: a.normal.threshold, shrinkage: a.normal.shrink, trainFrames: a.trainFrames,
      changePoint: a.ph ? { onsetCard: a.ph.onset + 1, alarmCard: a.ph.alarm + 1, alarmAt: a.cards[a.ph.alarm].name } : null,
      forecast: a.rul ? { p10Seconds: a.rul.p10 * 86400, p50Seconds: a.rul.p50 * 86400, p90Seconds: a.rul.p90 * 86400, growthPerDay: a.fit?.b, curvature: a.curve?.a ?? 0 } : null,
      evidence: a.evidence.map((e) => ({ id: e.id, rule: e.rule, text: e.text })),
      causes: a.ranked.map((r) => ({ id: r.id, name: r.name, p: r.p })),
      cards: a.cards.map((c, k) => ({ card: k + 1, name: c.name, seconds: c.t, state: c.state, index: c.idx, holes: HOLE_NAMES.filter((_, i) => c.holes[i]), ...c.tones })),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
    const el = document.createElement('a');
    el.href = url; el.download = 'naadi-report.json'; el.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <>
      <div className="region an-verdict">
        <p className="status-line"><StatusIcon state={state} /><strong>{state[0].toUpperCase() + state.slice(1)}</strong><span>{last.name} · card {a.cards.length} of {feats.length}{source.kind === 'sample' ? ' · synthetic' : ''}</span></p>
        <p className="decision-text">{headline}</p>
        <p className="sub">
          Normal learned from {healthy} cards ({a.trainFrames} frames, shrinkage {a.normal.shrink.toFixed(2)}).{' '}
          {a.ph ? `Change detected at card ${a.ph.alarm + 1} (${a.cards[a.ph.alarm].name}), ${duration(a.cards[a.cards.length - 1].t - a.cards[a.ph.alarm].t)} before the last card; wear began around card ${a.ph.onset + 1}.` : 'No change point after the healthy cards.'}{' '}
          {a.rul && !pastReplace ? `Time to the replace-at level: P10 ${duration(a.rul.p10 * 86400)}, P50 ${duration(a.rul.p50 * 86400)}, P90 ${duration(a.rul.p90 * 86400)}.` : ''}
        </p>
        <div className="actions"><button type="button" className="btn" onClick={download}><Icon name="table" />Download the report</button></div>
      </div>
      <div className="an-grid">
        <div className="region an-chain">
          <h2>Card by card</h2>
          <p className="sub">One column per card ({a.cards.length > 200 ? `grouped ${Math.ceil(a.cards.length / 200)} to a column, the worst shown` : 'oldest on the left'}). A hole marks a feature group that left this machine&apos;s normal on at least 30% of the card&apos;s frames.</p>
          <Chain a={a} healthy={healthy} />
        </div>
        <div className="region an-trend">
          <h2>Degradation and time to the replace-at level</h2>
          <p className="sub">The distance from normal on a log scale: 1 is the edge of normal, {replaceAt} is where you said the part should be replaced. The bracket is the forecast&apos;s P10 to P90.</p>
          <Trend a={a} replaceAt={replaceAt} />
        </div>
        <div className="region an-env">
          <h2>Envelope spectrum, last card</h2>
          <p className="sub">The high band demodulated, against the mean of the healthy cards. Cursors at the shaft speed and at this bearing&apos;s defect frequencies.</p>
          <EnvChart a={a} />
          <ToneTable a={a} />
        </div>
        <div className="region an-why">
          <h2>{a.diagnosing ? 'Ranked causes' : 'Nothing to rank'}</h2>
          {a.diagnosing ? (
            <>
              <p className="sub">The rulebook&apos;s priors times each term&apos;s likelihood ratio, as in the demo. There is no worker&apos;s note or temperature here, only what the signal says.</p>
              <Posterior rows={a.ranked} limit={5} />
              {a.evidence.length ? <EvidenceList items={a.evidence} ids={a.evidence.map((e) => e.id)} compact /> : <p className="fine">No tone stands out yet; the ranking is the rulebook&apos;s prior.</p>}
            </>
          ) : <p className="sub">No change point and no card at watch or act after the healthy ones, so nothing is diagnosed.</p>}
          {a.changed.length > 0 && <p className="fine">What changed most on the last card: {a.changed.map((c) => `${Math.round(c.lo)}–${Math.round(c.hi)} Hz +${c.db.toFixed(1)} dB`).join(' · ')}.</p>}
          <p className="fine">Not field-validated. Thresholds are the demo&apos;s; a real deployment tunes them on each shed&apos;s repair log. <Link className="link" href="/model">How far to trust it</Link></p>
        </div>
      </div>
      <p className="fine an-foot">{feats.length} cards read in this tab. The threshold on the distance is {a.normal.threshold.toFixed(1)}, set from the healthy frames themselves for about one false alarm in two hundred.</p>
    </>
  );
}

function Chain({ a, healthy }: { a: Assessment; healthy: number }) {
  const cols = Math.min(200, a.cards.length), per = Math.ceil(a.cards.length / cols);
  const n = Math.ceil(a.cards.length / per);
  // cells as wide as the region allows: wide for a short run, two pixels for a thousand cards
  const cw = Math.max(4, Math.min(16, Math.floor(1180 / n) - 1)), ch = 12, gap = 2, X0 = 76, Y0 = 18;
  const W = X0 + n * (cw + 1) + 4, H = Y0 + 9 * (ch + gap) + 22;
  const rank = { normal: 0, watch: 1, act: 2 } as const;
  const groups = Array.from({ length: n }, (_, i) => a.cards.slice(i * per, (i + 1) * per));
  const gx = (k: number) => r1(X0 + Math.floor(k / per) * (cw + 1));
  return (
    <div className="scroll-x">
      <svg width={W} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${a.cards.length} cards by feature group`}>
        <rect x={X0 - 2} y={2} width={r1(gx(healthy - 1) + cw - X0 + 4)} height={12} fill="var(--slot)" />
        <text x={X0} y={11} className="t-cap">learned normal</text>
        {groups.map((g, i) => {
          const worst = g.reduce((w, c) => (rank[c.state] > rank[w.state] ? c : w), g[0]);
          const x = r1(X0 + i * (cw + 1));
          return <rect key={i} x={x} y={Y0} width={cw} height={6} fill={PAINT[worst.state]} />;
        })}
        {HOLE_NAMES.map((name, j) => {
          const y = Y0 + 10 + j * (ch + gap);
          return (
            <g key={name}>
              <text x={0} y={y + ch - 2} className="t-row">{name}</text>
              {groups.map((g, i) => {
                const x = r1(X0 + i * (cw + 1));
                const hit = g.some((c) => c.holes[j]);
                const worst = g.reduce((w, c) => (rank[c.state] > rank[w.state] ? c : w), g[0]);
                return (
                  <g key={i}>
                    <rect x={x} y={y} width={cw} height={ch} fill={PAINT[worst.state]} opacity={worst.state === 'normal' ? 1 : 0.85} />
                    {hit && <circle cx={r1(x + cw / 2)} cy={r1(y + ch / 2)} r={2.6} fill="#17191C" />}
                  </g>
                );
              })}
            </g>
          );
        })}
        {a.ph && <line x1={gx(a.ph.alarm) - 1} x2={gx(a.ph.alarm) - 1} y1={Y0 - 4} y2={H - 16} stroke="var(--ink)" strokeWidth="1.5" />}
        {a.ph && <text x={gx(a.ph.alarm) + (gx(a.ph.alarm) > W - 170 ? -4 : 2)} y={H - 4} className="t-cap" textAnchor={gx(a.ph.alarm) > W - 170 ? 'end' : 'start'}>change detected · card {a.ph.alarm + 1}</text>}
      </svg>
    </div>
  );
}

function Trend({ a, replaceAt }: { a: Assessment; replaceAt: number }) {
  const [hk, setHk] = useState<number | null>(null);
  const W = 640, H = 260, L = 46, R = 16, T = 14, B = 30;
  const t0 = a.cards[0].t, tLast = a.cards[a.cards.length - 1].t;
  const tEnd = a.rul && a.cards[a.cards.length - 1].idx < replaceAt ? Math.max(tLast, tLast + a.rul.p90 * 86400) : tLast;
  const span = Math.max(1e-9, tEnd - t0);
  const lo = Math.log10(0.2), hi = Math.log10(Math.max(replaceAt * 2, ...a.cards.map((c) => c.idx)) * 1.1);
  const X = (t: number) => r1(L + ((t - t0) / span) * (W - L - R));
  const Y = (v: number) => r1(T + (1 - (Math.log10(Math.max(0.2, v)) - lo) / (hi - lo)) * (H - T - B));
  const path = a.cards.map((c, k) => `${k ? 'L' : 'M'}${X(c.t)} ${Y(c.idx)}`).join('');
  const ticks = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500].filter((v) => Math.log10(v) >= lo && Math.log10(v) <= hi);
  return (
    <svg className="an-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Degradation index over time with the forecast to the replace-at level"
      onPointerLeave={() => { setHk(null); hideTip(); }}
      onPointerMove={(e) => {
        // snap to the nearest card and read it out
        const r = e.currentTarget.getBoundingClientRect(), vx = ((e.clientX - r.left) * W) / r.width;
        const t = t0 + ((vx - L) / (W - L - R)) * span;
        let k = 0;
        a.cards.forEach((c, i) => { if (Math.abs(c.t - t) < Math.abs(a.cards[k].t - t)) k = i; });
        const c = a.cards[k];
        setHk(k);
        tipAt(e, c.name, [`Card ${k + 1} · ${c.state}`, `${c.idx.toFixed(2)} × the edge of normal`, c.holes.some(Boolean) ? `Holes: ${HOLE_NAMES.filter((_, i) => c.holes[i]).join(', ')}` : 'No holes']);
      }}>
      {ticks.map((v) => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke="rgba(64,108,98,.18)" /><text x={L - 6} y={Y(v) + 4} className="t-axis" textAnchor="end">{v}</text></g>)}
      <line x1={L} x2={W - R} y1={Y(1)} y2={Y(1)} stroke="var(--watch)" strokeWidth="1.2" />
      <text x={W - R} y={Y(1) - 4} className="t-cap" textAnchor="end">edge of normal</text>
      <line x1={L} x2={W - R} y1={Y(replaceAt)} y2={Y(replaceAt)} stroke="var(--act)" strokeWidth="1.2" />
      <text x={W - R} y={Y(replaceAt) - 4} className="t-cap" textAnchor="end">replace at</text>
      {a.ph && <line x1={X(a.cards[a.ph.alarm].t)} x2={X(a.cards[a.ph.alarm].t)} y1={T} y2={H - B} stroke="var(--ink-3)" strokeDasharray="2 3" />}
      <path d={path} className="trace" pathLength={1} fill="none" stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" />
      {a.rul && a.cards[a.cards.length - 1].idx < replaceAt && (() => {
        const y = Y(replaceAt), a10 = X(tLast + a.rul.p10 * 86400), a50 = X(tLast + a.rul.p50 * 86400), a90 = X(tLast + a.rul.p90 * 86400);
        return (
          <g>
            <line x1={X(tLast)} x2={a50} y1={Y(a.cards[a.cards.length - 1].idx)} y2={y} stroke="var(--ink)" strokeDasharray="4 3" />
            <line x1={a10} x2={a90} y1={y} y2={y} stroke="var(--act)" strokeWidth="3" />
            <line x1={a10} x2={a10} y1={y - 6} y2={y + 6} stroke="var(--act)" strokeWidth="2" />
            <line x1={a90} x2={a90} y1={y - 6} y2={y + 6} stroke="var(--act)" strokeWidth="2" />
          </g>
        );
      })()}
      <text x={L} y={H - 8} className="t-axis">{a.cards[0].name.length > 28 ? 'first card' : a.cards[0].name}</text>
      <text x={W - R} y={H - 8} className="t-axis" textAnchor="end">{a.rul && a.cards[a.cards.length - 1].idx < replaceAt ? `+${duration(tEnd - tLast)} after the last card` : `${duration(tLast - t0)} in all`}</text>
      {hk !== null && (
        <g className="chart-x">
          <line x1={X(a.cards[hk].t)} x2={X(a.cards[hk].t)} y1={T} y2={H - B} stroke="var(--ink)" />
          <circle className="chart-dot" cx={X(a.cards[hk].t)} cy={Y(a.cards[hk].idx)} r={4} />
        </g>
      )}
    </svg>
  );
}

function EnvChart({ a }: { a: Assessment }) {
  const [hf, setHf] = useState<number | null>(null);
  const W = 640, H = 240, L = 40, R = 12, T = 22, B = 26;
  const fr = a.rates.fr;
  const fmax = Math.min(1000, Math.max(5 * fr, 2.3 * a.rates.BPFI * fr));
  const g1 = Math.round(fmax / ENV_DF);
  const vals = [...a.envNow.slice(1, g1), ...a.envBase.slice(1, g1)];
  const sorted = [...vals].sort((x, y) => x - y);
  const lo = sorted[Math.floor(sorted.length * 0.02)] - 3, hi = Math.max(...vals) + 3;
  const X = (f: number) => r1(L + (f / fmax) * (W - L - R));
  const Y = (db: number) => r1(T + (1 - (db - lo) / (hi - lo)) * (H - T - B));
  const line = (s: Float32Array) => { let d = ''; for (let g = 1; g < g1; g += 2) d += `${d ? 'L' : 'M'}${X(g * ENV_DF)} ${Y(s[g])}`; return d; };
  const cursors: [string, number, boolean][] = [
    ['1×', fr, false], ['2×', 2 * fr, false],
    ['BPFO', a.rates.BPFO * fr, a.evidence.some((e) => e.id === 'env')], ['2×BPFO', 2 * a.rates.BPFO * fr, a.evidence.some((e) => e.id === 'env')],
    ['BPFI', a.rates.BPFI * fr, a.evidence.some((e) => e.id === 'bpfiPk')],
  ];
  return (
    <svg className="an-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Envelope spectrum of the last card against the healthy cards, with tone cursors"
      onPointerLeave={() => { setHf(null); hideTip(); }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect(), vx = ((e.clientX - r.left) * W) / r.width;
        const f = Math.max(0, Math.min(fmax, ((vx - L) / (W - L - R)) * fmax));
        const g = Math.round(f / ENV_DF);
        setHf(g * ENV_DF);
        const near = cursors.reduce((b, c) => (Math.abs(c[1] - f) < Math.abs(b[1] - f) ? c : b), cursors[0]);
        tipAt(e, `${(g * ENV_DF).toFixed(1)} Hz`, [`Last card ${a.envNow[g].toFixed(1)} dB`, `Healthy cards ${a.envBase[g].toFixed(1)} dB`, ...(Math.abs(near[1] - f) < Math.max(2, 0.03 * near[1]) ? [`At ${near[0]}, ${near[1].toFixed(1)} Hz`] : [])]);
      }}>
      {cursors.filter(([, f]) => f < fmax).map(([name, f, hit]) => (
        <g key={name}>
          <line x1={X(f)} x2={X(f)} y1={T} y2={H - B} stroke={hit ? 'var(--act)' : '#656B72'} strokeWidth={hit ? 1.4 : 1} strokeDasharray={hit ? undefined : '2 2'} />
          <text x={X(f)} y={T - 6} className="t-axis" textAnchor="middle">{name}</text>
        </g>
      ))}
      <path d={line(a.envBase)} fill="none" stroke="#80837B" strokeWidth="1.2" />
      <path d={line(a.envNow)} className="trace" pathLength={1} fill="none" stroke="var(--ink)" strokeWidth="1.2" />
      {[0, 0.25, 0.5, 0.75, 1].map((p) => <text key={p} x={X(p * fmax)} y={H - 8} className="t-axis" textAnchor="middle">{Math.round(p * fmax)}</text>)}
      <text x={W - R} y={H - 8} className="t-axis" textAnchor="end">Hz</text>
      {hf !== null && <line className="chart-x" x1={X(hf)} x2={X(hf)} y1={T} y2={H - B} stroke="var(--ink)" />}
    </svg>
  );
}

function ToneTable({ a }: { a: Assessment }) {
  const last = a.cards[a.cards.length - 1].tones, b = a.base, fr = a.rates.fr;
  const rows: [string, number, number, number][] = [
    ['1× shaft (plain spectrum)', fr, last.x1, b.x1], ['2× shaft (plain spectrum)', 2 * fr, last.x2, b.x2],
    ['BPFO (envelope)', a.rates.BPFO * fr, last.bpfo, b.bpfo], ['BPFI (envelope)', a.rates.BPFI * fr, last.bpfi, b.bpfi],
  ];
  return (
    <div className="table-wrap">
      <table>
        <caption className="sr-only">Tone heights on the last card and on the healthy cards</caption>
        <thead><tr><th>Tone</th><th className="num">Hz</th><th className="num">Last card, dB over floor</th><th className="num">Healthy, dB over floor</th></tr></thead>
        <tbody>{rows.map(([n, hz, now, base]) => <tr key={n}><td>{n}</td><td className="num">{hz.toFixed(1)}</td><td className="num">{now.toFixed(1)}</td><td className="num">{base.toFixed(1)}</td></tr>)}</tbody>
      </table>
      <p className="fine">Defect rates for this bearing: BPFO {a.rates.BPFO.toFixed(3)}×, BPFI {a.rates.BPFI.toFixed(3)}×, BSF {a.rates.BSF.toFixed(3)}×, FTF {a.rates.FTF.toFixed(3)}× the shaft speed.</p>
    </div>
  );
}
