'use client';
// नाडी परीक्षा: a stethoscope on the shed (docs/23 §1, docs/24). Every machine sounds from its place
// on the floor and the listener stands at the camera. Rest the chest-piece on a machine (hold still
// for 400 ms) and the others step back 24 dB; on the hero's drive-end bearing its knock is at full
// strength. Demodulate drops the hum, Slow ×20 spaces the knocks without lowering their pitch, and
// the knock's level is the model's severity at the replayed card, so the replay makes it rise.
// Without sound the ink trace and the caption carry the same thing; without WebGL the machine
// buttons do. Loaded only when Listen is pressed, which is the gesture that lets audio start.
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import type { ShedEngine } from '@/lib/twin/engine';
import type { Machine } from '@/lib/model/shed';
import { NOTE_K, workerNote } from '@/lib/model/decide';
import { severityAt } from '@/lib/model/replay';
import { activeFault, activeSetup, heroId, type Family } from '@/lib/model/setup';
import { ShedSound } from '@/lib/audio/shed-sound';
import { faultRate } from '@/lib/audio/synth';
import { trueRpm } from '@/lib/model/physics';
import { isMuted, setMuted, subMuted } from '@/lib/audio/context';
import { lowEnd } from '@/lib/device';
import { useNaadi } from '@/lib/store';
import { useUi } from '@/lib/ui-text';

/** The other machines' faults, by the rule their profile cites, as the sound they make. */
const RULE_FAMILY: Record<string, Family> = { 'PMP-CAV-01': 'broadband', 'BLT-02': 'shaft1', 'MTR-RB-01': 'shaft2' };
export function familyOf(m: Machine): Family | null {
  if (m.id === heroId()) return activeSetup().fault === 'none' ? null : activeFault().family;
  return m.prof ? RULE_FAMILY[m.prof.rule] ?? null : null;
}

const DWELL = 400; // ms the chest-piece must hold still to rest on a machine
const NEAR = 70; // px from the drive-end bearing that counts as on it
type Pt = { x: number; y: number };

export function Stethoscope({ engineRef, hostRef, ready, machines, index }: { engineRef: RefObject<ShedEngine | null>; hostRef: RefObject<HTMLElement | null>; ready: boolean; machines: Machine[]; index: number }) {
  // read inside effects and handlers only: the engine and the shed's element live in refs
  const eng = () => (ready ? engineRef.current : null);
  const hostEl = () => hostRef.current;
  const L = useUi().listen;
  const setListening = useNaadi((s) => s.setListening);
  const sound = useRef<ShedSound | null>(null);
  const scope = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLDivElement>(null);
  // on a touch screen the chest-piece starts low in the shed, clear of the panel, ready to be dragged
  const [pt, setPt] = useState<Pt | null>(null);
  useEffect(() => {
    const raf = requestAnimationFrame(() => { const h = hostRef.current; if (h && window.matchMedia('(pointer: coarse)').matches) { const r = h.getBoundingClientRect(); setPt((p) => p ?? { x: r.width / 2, y: r.height * 0.6 }); } });
    return () => cancelAnimationFrame(raf);
  }, [hostRef]);
  const [focus, setFocusId] = useState<string | null>(null);
  const [onBearing, setOnBearing] = useState(false);
  const [demod, setDemod] = useState(false);
  const [slow, setSlow] = useState(false);
  const muted = useSyncExternalStore(subMuted, isMuted, () => false);
  const coarse = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
  const hist = useRef<number[]>([]);
  const still = useRef<{ at: number; p: Pt } | null>(null);
  const hero = heroId();

  // the voices, once; their positions come from the engine, or from the floor plan without it
  useEffect(() => {
    const voices = machines.map((m) => ({ id: m.id, family: familyOf(m), pos: (eng()?.positionOf(m.id) ?? m.pos) as [number, number, number] }));
    const hq = !lowEnd() && window.innerWidth > 900;
    sound.current = new ShedSound(voices, trueRpm(), hq);
    if (!coarse) root.current?.focus();
    return () => { sound.current?.dispose(); sound.current = null; };
    // built once while listening; the replay and the controls move gains, not voices
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the replay: each machine's knock at the model's severity on this card; off cards are silent
  useEffect(() => {
    const s = sound.current;
    if (!s) return;
    for (const m of machines) {
      const c = m.cards[Math.min(index, m.cards.length - 1)];
      s.setState(m.id, c && !c.off ? severityAt(m, Math.min(index, m.cards.length - 1)) : 0, !!c && !c.off);
    }
  }, [index, machines]);

  useEffect(() => { sound.current?.setDemod(demod); }, [demod]);
  useEffect(() => { sound.current?.setSlow(slow); }, [slow]);
  useEffect(() => { sound.current?.setFocus(focus, onBearing); }, [focus, onBearing]);

  // rest on a machine: from a pointer that held still, from the keyboard, or from the tour
  const restAt = (p: Pt) => {
    const engine = eng(), host = hostEl();
    if (!engine || !host) return;
    const r = host.getBoundingClientRect();
    const id = engine.pickAt(r.left + p.x, r.top + p.y);
    setFocusId(id);
    if (id === hero) {
      const f = engine.focusOf(hero);
      const de = f ? engine.toScreen(f.de) : null;
      setOnBearing(!!de && Math.hypot(de.x - p.x, de.y - p.y) < NEAR);
    } else setOnBearing(false);
  };
  const restOn = (id: string, bearing = id === hero) => {
    setFocusId(id);
    setOnBearing(bearing && id === hero);
    const engine = eng();
    if (!engine) return;
    const f = engine.focusOf(id);
    const p = f ? engine.toScreen(bearing && id === hero ? f.de : f.center) : null;
    if (p) setPt(p);
  };

  // the tour rests on the hero's bearing by event (it cannot move a pointer)
  useEffect(() => {
    const on = (e: Event) => { const d = (e as CustomEvent<{ id?: string; slow?: boolean }>).detail ?? {}; restOn(d.id ?? hero, true); if (d.slow !== undefined) setSlow(d.slow); };
    window.addEventListener('naadi:stethoscope', on);
    return () => window.removeEventListener('naadi:stethoscope', on);
  });

  // the trace: the envelope of what the focused machine is playing. At full speed one 43 ms window
  // holds three or four knocks; slowed, a rolling two seconds shows each one as it comes.
  const buf = useRef<Float32Array<ArrayBuffer> | null>(null);
  function drawScope(now: number) {
    const cv = scope.current, s = sound.current;
    if (!cv || !s) return;
    const g = cv.getContext('2d');
    if (!g) return;
    const W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    g.strokeStyle = 'rgba(64,108,98,.25)';
    g.beginPath(); g.moveTo(0, H - 6.5); g.lineTo(W, H - 6.5); g.stroke();
    const tap = s.tap(focus);
    if (!tap) return;
    if (!buf.current || buf.current.length !== tap.fftSize) buf.current = new Float32Array(tap.fftSize);
    tap.getFloatTimeDomainData(buf.current);
    const x = buf.current;
    g.strokeStyle = '#17191C'; g.lineWidth = 1.25; g.beginPath();
    if (!slow) {
      let env = 0;
      const step = x.length / W;
      for (let i = 0; i < W; i++) {
        let pk = 0;
        for (let j = Math.floor(i * step); j < Math.floor((i + 1) * step); j++) pk = Math.max(pk, Math.abs(x[j]));
        env = Math.max(pk, env * 0.8);
        const y = H - 6 - Math.min(1, env * 2.2) * (H - 12);
        if (i) g.lineTo(i, y); else g.moveTo(i, y);
      }
    } else {
      let pk = 0;
      for (let j = 0; j < x.length; j++) pk = Math.max(pk, Math.abs(x[j]));
      hist.current.push(pk);
      if (hist.current.length > W / 2) hist.current.shift();
      hist.current.forEach((v, i) => { const y = H - 6 - Math.min(1, v * 2.2) * (H - 12); if (i) g.lineTo(i * 2, y); else g.moveTo(0, y); });
    }
    g.stroke();
    void now;
  }

  // the frame loop: the listener follows the camera, a still pointer rests, the trace draws
  useEffect(() => {
    let raf = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const s = sound.current;
      if (!s) return;
      const engine = eng();
      if (engine) { const c = engine.cameraPose(); s.setListener(c.pos, c.fwd, c.up); }
      const st = still.current;
      if (st && now - st.at > DWELL) { still.current = null; restAt(st.p); }
      drawScope(now);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  });

  // a fine pointer carries the chest-piece; a finger drags it (and the shed still orbits elsewhere)
  useEffect(() => {
    const host = hostRef.current;
    if (!host || coarse) return;
    const move = (e: PointerEvent) => {
      if (e.buttons) return; // orbiting
      const r = host.getBoundingClientRect();
      const p = { x: e.clientX - r.left, y: e.clientY - r.top };
      setPt(p);
      still.current = { at: performance.now(), p };
    };
    host.addEventListener('pointermove', move);
    return () => host.removeEventListener('pointermove', move);
  }, [hostRef, coarse]);
  const drag = useRef<boolean>(false);
  const onPieceDown = (e: React.PointerEvent) => { drag.current = true; (e.target as Element).setPointerCapture(e.pointerId); };
  const onPieceMove = (e: React.PointerEvent) => {
    const host = hostEl();
    if (!drag.current || !host) return;
    const r = host.getBoundingClientRect();
    const p = { x: Math.max(0, Math.min(r.width, e.clientX - r.left)), y: Math.max(0, Math.min(r.height, e.clientY - r.top - 28)) };
    setPt(p);
    still.current = { at: performance.now(), p };
  };
  const onPieceUp = () => { drag.current = false; };


  // keyboard: arrows pick a machine, Enter rests, D, S, M, Esc
  const order = machines.map((m) => m.id);
  const [kbd, setKbd] = useState(0);
  const onKey = (e: React.KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { const i = (kbd + 1) % order.length; setKbd(i); restOn(order[i]); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { const i = (kbd - 1 + order.length) % order.length; setKbd(i); restOn(order[i]); }
    else if (e.key === 'Enter') restOn(order[kbd]);
    else if (k === 'd') setDemod((v) => !v);
    else if (k === 's') setSlow((v) => !v);
    else if (k === 'm') setMuted(!isMuted());
    else if (e.key === 'Escape') setListening(false);
    else return;
    e.preventDefault();
  };

  // what is playing, in words: the caption for anyone without sound
  const fm = focus ? machines.find((m) => m.id === focus) : null;
  const fam = fm ? familyOf(fm) : null;
  const card = fm ? fm.cards[Math.min(index, fm.cards.length - 1)] : null;
  const sev = fm && card && !card.off ? severityAt(fm, Math.min(index, fm.cards.length - 1)) : 0;
  const rate = fam ? faultRate(fam) : null;
  const what = !fm ? '' : card?.off ? L.off : !fam || sev < 0.05 ? (fam ? L.quiet : L.normal) : L.what[fam](rate ? rate.toFixed(1) : '');
  const where = fm ? `${fm.name}${fm.id === hero && onBearing ? ` · ${L.bearing}` : ''}` : '';
  const note = workerNote();
  const alarm = machines.find((m) => m.id === hero)?.ph?.alarm ?? null;
  const moment = index === alarm ? L.naadi(alarm + 1) : index === NOTE_K ? L.worker(note.who, NOTE_K + 1) : null;
  const tags = [L.synth, demod ? L.demodded : null, slow ? L.slowed : null].filter(Boolean).join(' · ');

  return (
    <div ref={root} className="stetho" tabIndex={0} role="application" aria-roledescription={L.chest} aria-label={`${L.name}. ${L.hint}`} onKeyDown={onKey}>
      {pt && (
        <div data-focus={focus ?? ''} className={`stetho-piece${coarse ? ' is-touch' : ''}${focus ? ' is-resting' : ''}`} style={{ transform: `translate(${Math.round(pt.x)}px, ${Math.round(pt.y)}px)` }}
          onPointerDown={coarse ? onPieceDown : undefined} onPointerMove={coarse ? onPieceMove : undefined} onPointerUp={coarse ? onPieceUp : undefined} onPointerCancel={coarse ? onPieceUp : undefined} aria-hidden="true">
          {/* an ink chest-piece: the diaphragm, its rim and the tube; no fill, no glow */}
          <svg width="56" height="56" viewBox="0 0 56 56"><circle cx="28" cy="28" r="15" fill="rgba(249,250,246,.72)" stroke="#17191C" strokeWidth="1.5" /><circle cx="28" cy="28" r="10" fill="none" stroke="#17191C" strokeWidth="1" strokeDasharray="2 2.5" /><path d="M28 13 C28 6 36 4 42 2" fill="none" stroke="#17191C" strokeWidth="1.5" /></svg>
          <canvas ref={scope} className="stetho-scope" width={180} height={52} />
        </div>
      )}
      <div className="stetho-panel">
      <div className="stetho-bar">
        <strong lang="hi">{L.name}</strong>
        <button type="button" className="btn-quiet" aria-pressed={demod} onClick={() => setDemod(!demod)}>{L.demod}</button>
        <button type="button" className="btn-quiet" aria-pressed={slow} onClick={() => setSlow(!slow)}>{L.slow}</button>
        <button type="button" className="btn-quiet" aria-pressed={muted} onClick={() => setMuted(!muted)}>{muted ? L.unmute : L.mute}</button>
        <button type="button" className="btn-quiet" onClick={() => setListening(false)}>{L.stop}</button>
        <div className="stetho-list" role="group" aria-label={L.machines}>
          {machines.map((m, i) => <button key={m.id} type="button" aria-pressed={focus === m.id} onClick={() => { setKbd(i); restOn(m.id); }}>{m.tag}</button>)}
        </div>
      </div>
      <p className="stetho-caption" aria-live="polite">
        <span>{focus ? <><b>{where}</b>: {what}{fm?.id === hero && !onBearing && fam ? ` · ${L.away}` : ''}</> : coarse ? L.touch : L.hint}</span>
        <span className="stetho-tags">{tags}</span>
        {moment && <span className="stetho-moment">{moment}{index === NOTE_K && <> · <q lang="mr">{note.mr}</q> ({note.en})</>}</span>}
      </p>
      </div>
    </div>
  );
}
