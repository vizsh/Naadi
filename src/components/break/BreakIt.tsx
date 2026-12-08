'use client';
// Break it yourself (docs/34): tap the machine to break it, and NAADI's real pipeline reads the
// result as a card, a ranked cause and its evidence (lib/break/listen.ts). Every tool also has
// buttons, so the keyboard and the 3D-less get the same machine.
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import type { BreakScene, Part } from '@/lib/break/scene';
import { BREAK_FAULTS, HEALTHY, MAX_AMOUNT, MIX_RPM, MIX_SR, type BreakFault, type Breaks } from '@/lib/break/mix';
import type { Heard } from '@/lib/break/listen';
import { play, stop as stopSound } from '@/lib/audio/synth';
import { useReducedMotion } from '@/lib/hooks';
import { Icon, StatusIcon } from '@/components/shell/Icons';
import { LivePrint } from '@/components/viz/LivePrint';
import { ToneChart } from '@/components/viz/ToneChart';
import { holeDots, punchStyle, usePunch } from '@/components/mine/extras';
import { marksFor } from '@/lib/analyse/spectra';
import { useUi } from '@/lib/ui-text';

const PART_FAULT: Record<Part, BreakFault> = { blade: 'unb', bolt: 'lsn', motor: 'aln', bearing: 'or' };
type Hist = { k: number; holes: boolean[]; state: Heard['state']; label: string };

export function BreakIt() {
  const T = useUi().brk;
  const reduced = useReducedMotion();
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<BreakScene | null>(null);
  const [no3d, setNo3d] = useState(false);
  const [b, setB] = useState<Breaks>({ ...HEALTHY });
  const [heard, setHeard] = useState<Heard | null>(null);
  const [busy, setBusy] = useState(true);
  const [hover, setHover] = useState<Part | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [hist, setHist] = useState<Hist[]>([]);
  const [playing, setPlaying] = useState(false);
  const seed = useRef(0);
  const bump = useRef<(f: BreakFault, d: number) => void>(() => {});

  const change = (f: BreakFault, d: number) => {
    setB((cur) => {
      const v = Math.max(0, Math.min(MAX_AMOUNT, cur[f] + d));
      if (v === cur[f]) { if (d > 0) setMsg(T.max); return cur; }
      setMsg(null);
      return { ...cur, [f]: v };
    });
  };
  useEffect(() => { bump.current = change; });

  // the scene, once
  useEffect(() => {
    let gone = false;
    (async () => {
      try {
        const { BreakScene } = await import('@/lib/break/scene');
        if (gone || !host.current) return;
        scene.current = new BreakScene(host.current, { reduced, onPick: (p) => bump.current(PART_FAULT[p], 1), onHover: setHover });
      } catch { setNo3d(true); }
    })();
    return () => { gone = true; scene.current?.dispose(); scene.current = null; stopSound(); };
  }, [reduced]);
  useEffect(() => { scene.current?.set(b); }, [b]);

  // NAADI listens after every change (the pipeline takes about a fifth of a second)
  useEffect(() => {
    let gone = false;
    const id = window.setTimeout(async () => {
      setBusy(true);
      const { hear } = await import('@/lib/break/listen');
      if (gone) return;
      seed.current += 1;
      const h = hear(b, seed.current);
      if (gone) return;
      setHeard(h); setBusy(false);
      const label = BREAK_FAULTS.filter((f) => b[f]).map((f) => `${T.tools[f].what}${b[f] > 1 ? ` ×${b[f]}` : ''}`).join(', ') || T.states.normal;
      setHist((x) => [...x, { k: (x[x.length - 1]?.k ?? 0) + 1, holes: h.holes, state: h.state, label }].slice(-14));
    }, 120);
    return () => { gone = true; window.clearTimeout(id); };
    // T only changes with the language; a new card per change of the machine
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [b]);

  const listen = () => {
    if (playing) { stopSound(); setPlaying(false); return; }
    if (!heard) return;
    setPlaying(true);
    play(heard.x, () => setPlaying(false), MIX_SR);
  };
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const r = host.current?.getBoundingClientRect();
    if (!r || e.dataTransfer.getData('text/plain') !== 'coin') return;
    const hit = scene.current?.partAt(e.clientX - r.left, e.clientY - r.top);
    if (hit?.part === 'blade') change('unb', 1);
  };
  const broken = BREAK_FAULTS.some((f) => b[f]);
  const V = useUi().viz;
  // the newest card punches in, hole by hole (with the sound layer on, a punch per hole)
  const cards = useMemo(() => hist.map((x) => ({ seq: x.k, holes: x.holes, state: x.state, baseline: false })), [hist]);
  const fresh = usePunch(cards, reduced);
  const k = hist[hist.length - 1]?.k ?? 0;
  const clip = useMemo(() => (heard ? { x: heard.x, sr: MIX_SR } : null), [heard]);
  const bearing = b.or > 0 || b.lub > 0;
  const mk = marksFor(MIX_RPM);

  return (
    <section className="view-break" aria-labelledby="brk-title">
      <div className="region">
        <h1 id="brk-title">{T.title}</h1>
        <p className="sub">{T.sub}</p>
      </div>
      <div className="brk-grid">
        <div className="region brk-stage">
          <div ref={host} className="brk-3d" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
            {no3d && <p className="brk-no3d">{T.no3d}</p>}
            <p className="brk-hover" aria-hidden="true">{hover ? T.hover[hover] : T.hint}</p>
            <span className="brk-coin" draggable onDragStart={(e) => { e.dataTransfer.setData('text/plain', 'coin'); e.dataTransfer.effectAllowed = 'copy'; }} title={T.coin}>₹1</span>
          </div>
          <ul className="brk-tools">
            {BREAK_FAULTS.map((f) => (
              <li key={f} className={b[f] ? 'is-on' : ''}>
                <span><b>{T.tools[f].name}</b><small>{T.tools[f].what}</small></span>
                <button type="button" className="btn-quiet" aria-label={`${T.less}: ${T.tools[f].name}`} disabled={!b[f]} onClick={() => change(f, -1)}>−</button>
                <span className="mono brk-amt" aria-live="polite">{b[f]}</span>
                <button type="button" className="btn-quiet" aria-label={`${T.add}: ${T.tools[f].name}`} disabled={b[f] >= MAX_AMOUNT} onClick={() => change(f, 1)}>+</button>
              </li>
            ))}
          </ul>
          <div className="brk-row">
            <button type="button" className="btn" disabled={!broken} onClick={() => { setB({ ...HEALTHY }); setMsg(T.fixed); }}><Icon name="wrench" />{T.fix}</button>
            <button type="button" className="btn" disabled={!heard} onClick={listen}><Icon name={playing ? 'stop' : 'speaker'} />{playing ? T.stopHear : T.hear}</button>
          </div>
          {msg && <p className="brk-msg" role="status">{msg}</p>}
        </div>
        <div className="region brk-hear" aria-live="polite" aria-busy={busy}>
          <h2>{T.hearH}{busy && <span className="brk-busy"> · {T.listening}</span>}</h2>
          {heard && (
            <>
              <div className="brk-card">
                <span key={k} className={`mine-card is-${heard.state} brk-big${fresh === k ? ' is-new' : ''}`} style={fresh === k ? punchStyle(heard.holes) : undefined} aria-hidden="true"><span className="mine-holes">{holeDots(heard.holes, fresh === k)}</span></span>
                <p><StatusIcon state={heard.state} /> <b>{T.states[heard.state]}</b><br /><span className="mono">{T.idx(heard.idx.toFixed(2))}</span></p>
              </div>
              {heard.ranked.length ? (
                <>
                  <h3>{T.cause}</h3>
                  <ol className="id-bars">
                    {heard.ranked.map((r, i) => (
                      <li key={r.id} className={i === 0 ? 'is-top' : ''}>
                        <span><Link href={`/rulebook#${r.id}`}>{r.name}</Link></span>
                        <span className="id-bar" aria-hidden="true"><i style={{ width: `${Math.round(r.p * 100)}%` }} /></span>
                        <span className="mono">{Math.round(r.p * 100)}%</span>
                      </li>
                    ))}
                  </ol>
                  {heard.evidence.length > 0 && <><h3>{T.why}</h3><ul className="mine-ev">{heard.evidence.slice(0, 4).map((e) => <li key={e}>{e}</li>)}</ul></>}
                </>
              ) : <p>{T.none}</p>}
              {broken && <p className="fine">{T.soundsLike}: {heard.sounds.filter((s) => s.score > 0.25).map((s) => `${s.name} ${Math.round(s.score * 100)}%`).join(' · ') || '—'}</p>}
              <LivePrint clip={clip} marks={[{ f: mk.x1, label: '1×' }, { f: mk.bpfo, label: 'BPFO' }]} label={V.lp.aria(Math.round(heard.x.length / MIX_SR))} caption={`${V.lp.last}. ${V.lp.how}`} />
              <ToneChart key={bearing ? 'env' : 'low'} s={heard.spectra} mode="break" initial={bearing ? 'env' : 'low'} title={V.tone.title} />
              <p className="fine">{V.tone.subBreak}</p>
            </>
          )}
          <h3>{T.history}</h3>
          <ol className="mine-strip">
            {hist.map((h) => (
              <li key={h.k}>
                <span className={`mine-card is-${h.state}`} title={h.label}><span className="mine-holes">{h.holes.map((x, j) => <i key={j} className={x ? 'is-hole' : ''} />)}</span><span className="mono">{h.k}</span></span>
                <small>{h.label}</small>
              </li>
            ))}
          </ol>
          <p className="fine">{T.honest}</p>
          <p><b>{T.tryReal}.</b> {T.tryRealP} <Link className="link" href="/mine">{T.tryLink}<Icon name="right" /></Link></p>
        </div>
      </div>
    </section>
  );
}
