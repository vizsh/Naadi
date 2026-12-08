'use client';
// Your machine (docs/34): register a machine, teach NAADI its normal from a few recordings, then
// check in. Every recording is reduced to features on this device, sent once (retried, queued
// when offline), mirrored here for a restore, and read on the server by the full NAADI pipeline.
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { HOLE_NAMES } from '@/lib/analyse/dsp';
import { duration } from '@/lib/analyse/pipeline';
import { toClip, newIdem } from '@/lib/byom/clip';
import { record, type Recorder } from '@/lib/byom/record';
import { ApiError, api, discard, dropMirror, dropMirrored, dropOutbox, flush, forget, held, hold, mirrored, outbox, remember, restore, shareLink, takeShared, upload, type Held } from '@/lib/byom/client';
import { KIND_RPM, LIMITS, MACHINE_KINDS, type MachineExport, type MachineKind, type MachineView, type ReportCard } from '@/lib/byom/types';
import { StatusIcon, Icon } from '@/components/shell/Icons';
import { LivePrint } from '@/components/viz/LivePrint';
import { ToneChart } from '@/components/viz/ToneChart';
import { marksFor } from '@/lib/analyse/spectra';
import { useReducedMotion } from '@/lib/hooks';
import { useUi } from '@/lib/ui-text';
import { DueBanner, Fleet, Remind, cardPicture, holeDots, punchStyle, saveFile, usePunch } from './extras';

const SECONDS = 8;
type Status = 'loading' | 'ready' | 'lost' | 'offline';

export function MyMachine() {
  const T = useUi().mine;
  const [list, setList] = useState<Held[]>([]);
  // the machine on show, by id: its entry in the list changes on every save, its id never does
  const [curId, setCurId] = useState<string | null>(null);
  const cur = list.find((x) => x.id === curId) ?? null;
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState<MachineView | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [waiting, setWaiting] = useState(0);
  const [mirrorN, setMirrorN] = useState(0);

  // the machines this browser holds, and a shared link arriving in the fragment
  useEffect(() => {
    const sync = () => {
      const l = held();
      setList(l);
      setCurId((c) => (c && l.some((x) => x.id === c) ? c : l[0]?.id ?? null));
      if (!l.length) setAdding(true);
    };
    const shared = takeShared();
    if (shared && !held().some((x) => x.id === shared.id)) hold(shared);
    sync();
    window.addEventListener('naadi-machines', sync);
    return () => window.removeEventListener('naadi-machines', sync);
  }, []);

  const load = useCallback(async (h: Held) => {
    setStatus('loading');
    try {
      const f = await flush(h);
      if (f.refused.length) setNote({ text: T.refused(f.refused[0]), bad: true });
      setWaiting(f.waiting);
      const v = await api.get(h);
      setView(v); remember(h, v); setStatus('ready');
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) { setMirrorN((await mirrored(h.id)).length); setStatus('lost'); }
      else { setWaiting((await outbox(h.id)).length); setStatus('offline'); }
    }
  }, [T]);
  useEffect(() => {
    if (!curId) return;
    const go = () => { const h = held().find((x) => x.id === curId); if (h) void load(h); };
    const id = window.setTimeout(go, 0);
    window.addEventListener('online', go);
    return () => { window.clearTimeout(id); window.removeEventListener('online', go); };
  }, [curId, load]);

  const got = (h: Held, v: MachineView) => { setView(v); remember(h, v); setStatus('ready'); };

  return (
    <section className="view-mine" aria-labelledby="mine-title">
      <div className="region mine-head">
        <div>
          <h1 id="mine-title">{T.title}</h1>
          <p className="sub">{T.sub}</p>
        </div>
        {list.length > 0 && (
          <div className="mine-pick">
            <label><span>{T.pick}</span>
              <select value={curId ?? ''} onChange={(e) => { setCurId(e.target.value); setAdding(false); setNote(null); }}>
                {list.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </label>
            <button type="button" className="btn-quiet" onClick={() => setAdding(true)}><Icon name="plus" />{T.another}</button>
          </div>
        )}
      </div>
      {adding ? (
        <NewMachine onCancel={list.length ? () => setAdding(false) : undefined} onMade={(h, v) => { hold(h); remember(h, v); setCurId(h.id); setAdding(false); got(h, v); }} />
      ) : cur && (
        <>
          {list.length > 1 && <Fleet list={list} curId={curId} onPick={(id) => { setCurId(id); setNote(null); }} />}
          {status === 'ready' && <DueBanner h={cur} onRecord={() => { const b = document.querySelector<HTMLButtonElement>('.mine-go'); b?.scrollIntoView({ block: 'center' }); b?.focus(); }} />}
          {note && <p className={`mine-note${note.bad ? ' is-bad' : ''}`} role="status">{note.text}</p>}
          {status === 'lost' && <Lost h={cur} n={mirrorN} onRestored={(h, v) => { setCurId(h.id); got(h, v); setNote({ text: T.restored }); }} onForget={async () => { await dropMirror(cur.id); await dropOutbox(cur.id); forget(cur.id); setView(null); }} />}
          {status === 'offline' && (
            <div className="region mine-off" role="alert"><p>{T.offline}{waiting > 0 && ` ${T.waiting(waiting)}`}</p><button type="button" className="btn" onClick={() => void load(cur)}>{T.retry}</button></div>
          )}
          {(status === 'ready' || status === 'loading') && view && view.machine.id === cur.id && (
            <Machine h={cur} v={view} waiting={waiting} onView={(v) => got(cur, v)} onNote={setNote} onWaiting={setWaiting} onGone={() => { setView(null); }} />
          )}
          {status === 'loading' && !view && <p className="mine-loading" role="status">…</p>}
        </>
      )}
      <div className="region mine-try">
        <h2>{T.tryH}</h2>
        <p>{T.tryP} <Link className="link" href="/break">{T.tryLink}<Icon name="right" /></Link></p>
        <p className="fine">{T.honest}</p>
      </div>
    </section>
  );
}

function NewMachine({ onMade, onCancel }: { onMade: (h: Held, v: MachineView) => void; onCancel?: () => void }) {
  const T = useUi().mine;
  const [name, setName] = useState('');
  const [kind, setKind] = useState<MachineKind>('fan');
  const [rpm, setRpm] = useState(KIND_RPM.fan);
  const [base, setBase] = useState<number>(LIMITS.baselineDefault);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const v = await api.create({ name: name.trim() || T.kinds[kind], kind, rpm, baselineN: base });
      onMade({ id: v.machine.id, key: v.key, name: v.machine.name }, v);
    } catch (x) { setErr(x instanceof Error ? x.message : String(x)); }
    finally { setBusy(false); }
  };
  return (
    <form className="region mine-new" onSubmit={submit}>
      <h2>{T.newH}</h2>
      <label><span>{T.name}</span><input value={name} maxLength={LIMITS.nameMax} placeholder={T.namePh} onChange={(e) => setName(e.target.value)} /></label>
      <fieldset className="mine-kinds"><legend>{T.kind}</legend>
        {MACHINE_KINDS.map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); setRpm(KIND_RPM[k]); }}>{T.kinds[k]}</button>)}
      </fieldset>
      <label><span>{T.rpm}</span><input type="number" inputMode="numeric" min={LIMITS.rpmMin} max={LIMITS.rpmMax} value={rpm} onChange={(e) => setRpm(Math.max(LIMITS.rpmMin, Math.min(LIMITS.rpmMax, Number(e.target.value) || KIND_RPM[kind])))} /><small>{T.rpmHint}</small></label>
      <label><span>{T.baseline}</span><input type="number" min={LIMITS.baselineMin} max={LIMITS.baselineMax} value={base} onChange={(e) => setBase(Math.max(LIMITS.baselineMin, Math.min(LIMITS.baselineMax, Math.round(Number(e.target.value)) || 3)))} /><small>{T.baselineHint}</small></label>
      {err && <p className="mine-note is-bad" role="alert">{err}</p>}
      <div className="mine-row">
        <button type="submit" className="btn primary" disabled={busy}>{busy ? T.creating : T.create}</button>
        {onCancel && <button type="button" className="btn" onClick={onCancel}>{T.cancel}</button>}
      </div>
    </form>
  );
}

function Machine({ h, v, waiting, onView, onNote, onWaiting, onGone }: { h: Held; v: MachineView; waiting: number; onView: (v: MachineView) => void; onNote: (n: { text: string; bad?: boolean } | null) => void; onWaiting: (n: number) => void; onGone: () => void }) {
  const T = useUi().mine;
  const r = v.report, m = v.machine;
  const done = m.baselineN - r.need;
  const last = r.cards[r.cards.length - 1];
  const numOf = (seq: number) => v.clips.findIndex((c) => c.seq === seq) + 1;
  const [open, setOpen] = useState<number | null>(null);
  const reduced = useReducedMotion();
  const fresh = usePunch(r.cards, reduced);
  const V = useUi().viz;
  const bearingFirst = /^(BRG|LUB)/.test(r.ranked[0]?.id ?? '');
  return (
    <div className="mine-grid">
      <div className="region mine-print-head" aria-hidden="true">
        <b>{V.report.head} · {m.name}</b>
        <span>{T.kinds[m.kind]} · {m.rpm} rpm · {V.report.printed(new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }))}</span>
      </div>
      <Recorder h={h} rpm={m.rpm} learning={r.phase === 'learning'} n={done + 1} of={m.baselineN} onView={onView} onNote={onNote} onWaiting={onWaiting} waiting={waiting} />
      <div className="region mine-now" aria-live="polite">
        <h2>{T.nowH}</h2>
        {r.phase === 'learning' ? <p>{T.learning(r.need)}</p> : last && (
          <>
            <p className="mine-state"><StatusIcon state={last.state} /> <b>{T.states[last.state]}</b> <span className="mono">{T.idx(last.idx.toFixed(2))}</span></p>
            {r.change && <p>{T.change(numOf(r.change.onsetSeq))}</p>}
            {r.rul && <p>{T.rul(duration(r.rul.p50), duration(r.rul.p10), duration(r.rul.p90))}</p>}
            {r.ranked.length > 0 && (
              <>
                <h3>{T.causeH}</h3>
                <ol className="mine-rank">{r.ranked.map((x) => <li key={x.id}><Link href={`/rulebook#${x.id}`}>{x.name}</Link> <span className="mono">{Math.round(x.p * 100)}%</span></li>)}</ol>
              </>
            )}
            {r.evidence.length > 0 && <><h3>{T.evidenceH}</h3><ul className="mine-ev">{r.evidence.map((e) => <li key={e.text}>{e.text} <span className="mono">{e.rule}</span></li>)}</ul></>}
            {r.changed.length > 0 && <><h3>{T.changedH}</h3><ul className="mine-ev">{r.changed.map((c) => <li key={c.lo}>{T.changedRow(c.lo, c.hi, c.db.toFixed(1))}</li>)}</ul></>}
          </>
        )}
        {r.warnings.map((w) => <p key={w} className="fine">{w}</p>)}
        <p className="fine">{v.storage === 'memory' ? T.storageMem : T.storageUp}</p>
        {r.phase === 'watching' && last && <ShareRow v={v} onNote={onNote} />}
        <Remind h={h} onNote={onNote} />
        <p className="fine mine-print-fine">{V.report.fine}</p>
      </div>
      <div className="region mine-cards">
        <h2>{T.cardsH}</h2>
        <p className="sub">{T.cardsSub}</p>
        <ol className="mine-strip">
          {r.cards.map((c, i) => (
            <li key={c.seq}>
              <button type="button" className={`mine-card is-${c.state}${c.baseline ? ' is-base' : ''}${fresh === c.seq ? ' is-new' : ''}`} style={fresh === c.seq ? punchStyle(c.holes) : undefined} aria-expanded={open === c.seq} aria-label={`${T.cardOf(i + 1)}, ${T.states[c.state]}`} onClick={() => setOpen(open === c.seq ? null : c.seq)}>
                <span className="mine-holes">{holeDots(c.holes, fresh === c.seq)}</span>
                <span className="mono">{c.baseline ? 'B' : i + 1}</span>
              </button>
              {c.label && <small>{c.label}</small>}
            </li>
          ))}
        </ol>
        {open !== null && (() => {
          const i = r.cards.findIndex((c) => c.seq === open);
          return i >= 0 ? <CardDetail h={h} c={r.cards[i]} k={i + 1} onView={(nv) => { setOpen(null); onView(nv); }} onNote={onNote} /> : null;
        })()}
      </div>
      {r.spectra && (
        <div className="region mine-tone">
          <h2>{V.tone.title}</h2>
          <p className="sub">{r.phase === 'learning' ? V.tone.subLearning : V.tone.sub}</p>
          <ToneChart key={bearingFirst ? 'env' : 'low'} s={r.spectra} initial={bearingFirst ? 'env' : 'low'} />
        </div>
      )}
      {r.phase === 'watching' && <Trend cards={r.cards} />}
      <Settings h={h} v={v} onView={onView} onNote={onNote} />
      <Backup h={h} v={v} onView={onView} onNote={onNote} onGone={onGone} />
    </div>
  );
}

function Recorder({ h, rpm, learning, n, of, waiting, onView, onNote, onWaiting }: { h: Held; rpm: number; learning: boolean; n: number; of: number; waiting: number; onView: (v: MachineView) => void; onNote: (n: { text: string; bad?: boolean } | null) => void; onWaiting: (n: number) => void }) {
  const T = useUi().mine, P = useUi().viz.lp;
  const [label, setLabel] = useState('');
  const [rec, setRec] = useState<{ left: number; level: number } | null>(null);
  const [print, setPrint] = useState<{ analyser: AnalyserNode; seconds: number } | null>(null);
  const mk = marksFor(rpm);
  const [busy, setBusy] = useState(false);
  const live = useRef<Recorder | null>(null);
  useEffect(() => () => live.current?.cancel(), []);
  const go = async () => {
    onNote(null);
    let r: Recorder;
    try { r = await record(SECONDS + 0.5, (rms, t) => setRec({ left: Math.max(0, Math.ceil(SECONDS + 0.5 - t)), level: rms })); }
    catch { onNote({ text: T.micNo, bad: true }); return; }
    live.current = r;
    setRec({ left: SECONDS, level: 0 });
    setPrint({ analyser: r.analyser, seconds: r.seconds });
    let got;
    try { got = await r.done; } catch { setRec(null); live.current = null; return; }
    live.current = null; setRec(null);
    const clip = toClip(got.x, got.sr, newIdem(), learning ? undefined : label);
    if ('problem' in clip) { onNote({ text: T.problem[clip.problem], bad: true }); return; }
    setBusy(true);
    try {
      const v = await upload(h, clip);
      onView(v); setLabel('');
      onNote({ text: v.duplicate ? T.dup : T.saved(v.clips.findIndex((c) => c.seq === v.clip.seq) + 1) });
      onWaiting((await outbox(h.id)).length);
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0;
      // refused for good: drop it from the outbox and say why; otherwise it waits there
      if (status >= 400 && status < 500 && status !== 429 && status !== 404) {
        await discard(clip.idem);
        onNote({ text: (e as Error).message, bad: true });
      } else onNote({ text: T.offline, bad: true });
      onWaiting((await outbox(h.id)).length);
    } finally { setBusy(false); }
  };
  const lv = rec ? 20 * Math.log10(rec.level + 1e-9) : -90;
  const zone = lv < -55 ? 'quiet' : lv > -3 ? 'loud' : 'good';
  return (
    <div className="region mine-rec">
      <h2>{learning ? T.learnH(n, of) : T.checkH}</h2>
      <p>{learning ? T.learnP : T.checkP}</p>
      {!learning && <label className="mine-label"><span>{T.label}</span><input value={label} maxLength={LIMITS.labelMax} placeholder={T.labelPh} onChange={(e) => setLabel(e.target.value)} disabled={!!rec} /></label>}
      <button type="button" className={`mine-go${rec ? ' is-on' : ''}`} disabled={busy} onClick={rec ? () => live.current?.cancel() : go}>
        <Icon name={rec ? 'stop' : 'speaker'} />
        <b>{rec ? T.recording(rec.left) : busy ? '…' : T.record}</b>
      </button>
      {rec && (
        <div className="mine-meter" aria-label={T.level}>
          <span className={`is-${zone}`} style={{ width: `${Math.max(2, Math.min(100, ((lv + 70) / 70) * 100))}%` }} />
          <small>{zone === 'quiet' ? T.tooQuiet : zone === 'loud' ? T.tooLoud : T.good}</small>
        </div>
      )}
      {print && <LivePrint live={print} marks={[{ f: mk.x1, label: '1×' }, { f: mk.bpfo, label: 'BPFO' }]} label={P.aria(Math.round(print.seconds))} caption={rec ? `${P.live}. ${P.how}` : `${P.last}. ${P.how}`} />}
      {waiting > 0 && !rec && (
        <p className="mine-note">{T.waiting(waiting)} <button type="button" className="btn-quiet" onClick={async () => {
          const f = await flush(h);
          if (f.view) onView(f.view);
          if (f.refused.length) onNote({ text: T.refused(f.refused[0]), bad: true });
          onWaiting(f.waiting);
        }}>{T.sendNow}</button></p>
      )}
    </div>
  );
}

/** Share the latest card as a picture (the phone's share sheet where there is one), print the report. */
function ShareRow({ v, onNote }: { v: MachineView; onNote: (n: { text: string; bad?: boolean } | null) => void }) {
  const T = useUi().mine, V = useUi().viz;
  const [busy, setBusy] = useState(false);
  const r = v.report, last = r.cards[r.cards.length - 1];
  const share = async () => {
    setBusy(true);
    try {
      const top = r.ranked[0];
      const f = await cardPicture(v, {
        state: T.states[last.state], idx: T.idx(last.idx.toFixed(2)), cause: top ? `${top.name} · ${Math.round(top.p * 100)}%` : null,
        foot: V.share.foot, when: new Date(last.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
      });
      const data = { files: [f], title: v.machine.name, text: V.share.text(v.machine.name, T.states[last.state], last.idx.toFixed(2)) };
      if (navigator.canShare?.(data)) {
        try { await navigator.share(data); onNote({ text: V.share.shared }); } catch (e) { if ((e as Error).name !== 'AbortError') throw e; }
      } else { saveFile(f); onNote({ text: V.share.saved }); }
    } catch { onNote({ text: V.share.failed, bad: true }); }
    finally { setBusy(false); }
  };
  return (
    <div className="mine-row mine-actions">
      <button type="button" className="btn" disabled={busy} onClick={share}><Icon name="download" />{V.share.button}</button>
      <button type="button" className="btn" onClick={() => window.print()}>{V.report.button}</button>
    </div>
  );
}

function CardDetail({ h, c, k, onView, onNote }: { h: Held; c: ReportCard; k: number; onView: (v: MachineView) => void; onNote: (n: { text: string; bad?: boolean } | null) => void }) {
  const T = useUi().mine;
  const [sure, setSure] = useState(false);
  const holes = HOLE_NAMES.filter((_, i) => c.holes[i]);
  return (
    <div className="mine-detail">
      <p><b>{T.cardOf(k)}</b> · {new Date(c.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })} · {T.states[c.state]}{!c.baseline && <> · <span className="mono">{T.idx(c.idx.toFixed(2))}</span></>}</p>
      {c.label && <p>{c.label}</p>}
      <p>{holes.length ? holes.join(', ') : T.holesNone}</p>
      <button type="button" className="btn-quiet" onClick={async () => {
        if (!sure) { setSure(true); return; }
        try { const v = await api.remove(h, c.seq); await dropMirrored(h.id, c.seq); onView(v); } catch (e) { onNote({ text: (e as Error).message, bad: true }); }
      }}>{sure ? T.delSure : T.del}</button>
    </div>
  );
}

function Trend({ cards }: { cards: ReportCard[] }) {
  const T = useUi().mine;
  const W = 640, H = 180, pad = 26;
  const top = Math.max(2, ...cards.map((c) => c.idx)) * 1.1;
  const x = (i: number) => pad + (i * (W - 2 * pad)) / Math.max(1, cards.length - 1);
  const y = (v: number) => H - pad - (v / top) * (H - 2 * pad);
  return (
    <div className="region mine-trend">
      <h2>{T.trendH}</h2>
      <p className="sub">{T.trendSub}</p>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={T.trendH}>
        <line x1={pad} x2={W - pad} y1={y(1)} y2={y(1)} className="mine-edge" />
        <text x={W - pad} y={y(1) - 4} textAnchor="end" className="mine-tick">1</text>
        <polyline points={cards.map((c, i) => `${x(i)},${y(c.idx)}`).join(' ')} className="mine-line" />
        {cards.map((c, i) => <rect key={c.seq} x={x(i) - 3.5} y={y(c.idx) - 3.5} width={7} height={7} className={`mine-dot is-${c.state}${c.baseline ? ' is-base' : ''}`} />)}
      </svg>
    </div>
  );
}

function Settings({ h, v, onView, onNote }: { h: Held; v: MachineView; onView: (v: MachineView) => void; onNote: (n: { text: string; bad?: boolean } | null) => void }) {
  const T = useUi().mine;
  const m = v.machine;
  const [s, setS] = useState({ name: m.name, rpm: m.rpm, baselineN: m.baselineN, replaceAt: m.replaceAt });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try { onView(await api.patch(h, s)); onNote({ text: T.saved2 }); } catch (x) { onNote({ text: (x as Error).message, bad: true }); }
  };
  return (
    <details className="region mine-set">
      <summary><h2>{T.settingsH}</h2></summary>
      <form onSubmit={save}>
        <label><span>{T.name}</span><input value={s.name} maxLength={LIMITS.nameMax} onChange={(e) => setS({ ...s, name: e.target.value })} /></label>
        <label><span>{T.rpm}</span><input type="number" min={LIMITS.rpmMin} max={LIMITS.rpmMax} value={s.rpm} onChange={(e) => setS({ ...s, rpm: Number(e.target.value) })} /></label>
        <label><span>{T.baseline}</span><input type="number" min={LIMITS.baselineMin} max={LIMITS.baselineMax} value={s.baselineN} onChange={(e) => setS({ ...s, baselineN: Math.round(Number(e.target.value)) })} /></label>
        <label><span>{T.replaceAt}</span><input type="number" step={0.5} min={LIMITS.replaceAtMin} max={LIMITS.replaceAtMax} value={s.replaceAt} onChange={(e) => setS({ ...s, replaceAt: Number(e.target.value) })} /></label>
        <button type="submit" className="btn">{T.save}</button>
      </form>
    </details>
  );
}

function Backup({ h, v, onView, onNote, onGone }: { h: Held; v: MachineView; onView: (v: MachineView) => void; onNote: (n: { text: string; bad?: boolean } | null) => void; onGone: () => void }) {
  const T = useUi().mine;
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [sure, setSure] = useState<'reset' | 'delete' | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const link = typeof window !== 'undefined' ? shareLink(h) : '';
  const fail = (e: unknown) => onNote({ text: (e as Error).message, bad: true });
  const download = async () => {
    try {
      const f = await api.exportFile(h);
      const url = URL.createObjectURL(new Blob([JSON.stringify(f)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url; a.download = `naadi-${v.machine.name.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase() || 'machine'}.json`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) { fail(e); }
  };
  const fromFile = async (f: File) => {
    try {
      const data = JSON.parse(await f.text()) as MachineExport;
      const nv = await api.importFile(data);
      const nh: Held = { id: nv.machine.id, key: nv.key, name: nv.machine.name };
      hold(nh); remember(nh, nv);
      onNote({ text: T.restored });
    } catch (e) { fail(e); }
  };
  return (
    <details className="region mine-backup">
      <summary><h2>{T.backupH}</h2></summary>
      <div className="mine-row">
        <button type="button" className="btn" onClick={download}><Icon name="download" />{T.download}</button>
        <button type="button" className="btn" onClick={() => file.current?.click()}>{T.restoreFile}</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void fromFile(f); e.target.value = ''; }} />
      </div>
      <h3>{T.shareH}</h3>
      <p className="fine">{T.shareP}</p>
      <div className="mine-row">
        <button type="button" className="btn" onClick={async () => { setQr(qr ? null : await QRCode.toDataURL(link, { margin: 1, width: 220, color: { dark: '#17191C', light: '#F9FAF6' } })); }}>QR</button>
        <button type="button" className="btn" onClick={async () => { try { await navigator.clipboard.writeText(link); setCopied(true); window.setTimeout(() => setCopied(false), 1500); } catch { /* the link is shown below */ } }}>{copied ? T.copied : T.copy}</button>
      </div>
      {qr && <img className="mine-qr" src={qr} alt={T.shareH} width={220} height={220} />}
      <div className="mine-row mine-danger">
        <button type="button" className="btn" onClick={async () => {
          if (sure !== 'reset') { setSure('reset'); return; }
          try { const nv = await api.reset(h); await dropMirror(h.id); setSure(null); onView(nv); } catch (e) { fail(e); }
        }}>{sure === 'reset' ? T.resetSure : T.resetB}</button>
        <button type="button" className="btn" onClick={async () => {
          if (sure !== 'delete') { setSure('delete'); return; }
          try { await api.destroy(h); await dropMirror(h.id); await dropOutbox(h.id); forget(h.id); onGone(); } catch (e) { fail(e); }
        }}>{sure === 'delete' ? T.deleteSure : T.deleteM}</button>
      </div>
    </details>
  );
}

function Lost({ h, n, onRestored, onForget }: { h: Held; n: number; onRestored: (h: Held, v: MachineView) => void; onForget: () => void }) {
  const T = useUi().mine;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="region mine-lost" role="alert">
      <h2>{T.lostH}</h2>
      {n > 0 && h.settings ? <p>{T.lostP(n)}</p> : <p>{T.noMirror}</p>}
      {err && <p className="mine-note is-bad">{err}</p>}
      <div className="mine-row">
        {n > 0 && h.settings && <button type="button" className="btn primary" disabled={busy} onClick={async () => {
          setBusy(true); setErr(null);
          try { const { view, ...next } = await restore(h); onRestored(next, view); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
        }}>{busy ? T.restoring : T.restore}</button>}
        <button type="button" className="btn" onClick={onForget}>{T.forgetLocal}</button>
      </div>
    </div>
  );
}
