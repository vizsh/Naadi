'use client';
// React host for the imperative twin engine: mounts once, forwards state, draws HTML overlays.
import { CAMERA_EVENT, takeCamera } from '@/lib/pair/camera';
import { useEffect, useRef, useState } from 'react';
import type { Machine } from '@/lib/model/shed';
import type { CameraView, ModeReading, PartLabel, ShedEngine, TwinMode, TwinStats } from '@/lib/twin/engine';
import { feedCardsNow, watchFeed, type FeedKind } from '@/lib/lab/live';
import { useReducedMotion } from '@/lib/hooks';
import { useT } from '@/lib/i18n';
import { Icon, StatusIcon } from '@/components/shell/Icons';
import { Lost3d } from '@/components/shell/Boundary';
import { lowEnd } from '@/lib/device';
import { useUi } from '@/lib/ui-text';
import { activeShed } from '@/lib/model/setup';
import { useNaadi } from '@/lib/store';
import { familyOf } from '@/lib/twin/family';
import { motionKind, motionRate, SLOW } from '@/lib/twin/motion';
import { severityAt } from '@/lib/model/replay';
import { defectFactors } from '@/lib/model/physics';
import dynamic from 'next/dynamic';
import { Boundary } from '@/components/shell/Boundary';
import { futureCards, medianAt, medianFail, CARDS_PER_DAY } from '@/lib/model/ahead';
import { N_PAST, NOW, inr } from '@/lib/model/core';
import { COST } from '@/lib/model/decide';
import { getModel } from '@/lib/model';
import { baseLevel } from '@/lib/model/replay';
import { heroName } from '@/lib/model/setup';
import { daylightAt, powerCutAt } from '@/lib/twin/daylight';

// the stethoscope and its sound code load only when Listen is pressed
const Stethoscope = dynamic(() => import('./Stethoscope').then((m) => m.Stethoscope), { ssr: false });
// कंपन's still diagram, only for reduced motion
const MotionSketch = dynamic(() => import('./MotionSketch').then((m) => m.MotionSketch), { ssr: false });

interface Props {
  machines: Machine[];
  index: number;
  selected: string;
  shaftHz: number;
  onSelect: (id: string) => void;
  /** the live machine on the floor, and what feeds it: this device's Live Lab or a paired phone */
  live?: FeedKind | null;
  children?: React.ReactNode;
}

export function ShedTwin({ machines, index, selected, shaftHz, onSelect, live = null, children }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<ShedEngine | null>(null);
  const reduced = useReducedMotion();
  const { st } = useT();
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const listening = useNaadi((s) => s.listening);
  const setListening = useNaadi((s) => s.setListening);
  const Li = useUi().listen;
  // leaving the floor stops the sound
  useEffect(() => () => useNaadi.getState().setListening(false), []);
  const [hover, setHover] = useState<{ id: string; x: number; y: number; reading: ModeReading | null } | null>(null);
  const [cam, setCam] = useState<CameraView>('shed');
  const [inspecting, setInspecting] = useState<string | null>(null);
  const [exploded, setExploded] = useState(false);
  const [labels, setLabels] = useState<PartLabel[]>([]);
  const [mode, setMode] = useState<TwinMode>('cards');
  const [perf, setPerf] = useState<TwinStats | null>(null);
  const [lost, setLost] = useState(false);
  const Fk = useUi().fail;
  const K = { label: Fk.shedLabel, hint: Fk.kbdShed };
  const [gen, setGen] = useState(0);
  const selectRef = useRef(onSelect);
  useEffect(() => { selectRef.current = onSelect; }, [onSelect]);

  // mount the engine once; three.js loads on demand so the page paints first
  useEffect(() => {
    let cancelled = false;
    let made: ShedEngine | null = null;
    (async () => {
      try {
        const { ShedEngine } = await import('@/lib/twin/engine');
        if (cancelled || !host.current) return;
        // phones and very dense screens start light; the engine also steps down by itself if frames stay slow
        const light = lowEnd() || window.innerWidth < 900 || (window.devicePixelRatio || 1) > 2.5;
        made = new ShedEngine(host.current, {
          machines,
          quality: light ? 'low' : 'high',
          reducedMotion: reduced,
          onSelect: (id) => selectRef.current(id),
          onHover: (id) => {
            if (!id || !made) return setHover(null);
            const p = made.screenOf(id);
            if (p) setHover({ id, ...p, reading: made.readingOf(id) });
          },
        });
        engine.current = made;
        made.onContextLost = () => setLost(true);
        made.onContextRestored = () => setLost(false);
        // development builds expose the engine for debugging; production never does
        if (process.env.NODE_ENV !== 'production') (window as unknown as { __naadi: unknown }).__naadi = { engine: made };
        setStatus('ready');
      } catch (err) {
        console.error('3D shed unavailable:', err);
        if (!cancelled) setStatus('failed');
      }
    })();
    return () => {
      cancelled = true;
      made?.dispose();
      engine.current = null;
    };
    // the engine is built once per mount (and again on Reload 3D); later state flows through the effects below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gen]);

  // looking ahead (docs/33 §11): forecast cards past now; the ghost (§12) borrows the same view
  const Ah = useUi().ahead, Gh = useUi().ghost, Vl = useUi().viz.light;
  const lang = useNaadi((s) => s.lang);
  const [ahead, setAhead] = useState(0);
  const [ghost, setGhost] = useState<'ghost' | 'saved' | null>(null);
  const hero = machines.find((m) => m.id === activeShed().hero) ?? null;
  const failT = hero ? medianFail(hero) : null;
  const shownAhead = ghost === 'ghost' && failT !== null ? Math.min(12, Math.ceil((failT + 0.5) * CARDS_PER_DAY) / CARDS_PER_DAY) : ghost ? 0 : ahead;
  useEffect(() => {
    const e = engine.current;
    if (!e) return;
    if (shownAhead > 0) { e.setFuture(futureCards(machines, shownAhead)); e.setIndex(N_PAST - 1 + Math.round(shownAhead * CARDS_PER_DAY)); }
    else { e.setFuture(null); e.setIndex(index); }
  }, [index, status, shownAhead, machines]);
  // approving on the floor shows, for a moment, the failure it just avoided
  const decision = useNaadi((s) => s.decision);
  const lastDecision = useRef<string | null>(null);
  useEffect(() => {
    const was = lastDecision.current;
    lastDecision.current = decision;
    if (was === null || was === decision || decision !== 'approved' || status !== 'ready' || !hero?.rul) return;
    const timers: number[] = [];
    const at = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms));
    if (reduced) { at(0, () => setGhost('saved')); at(3200, () => setGhost(null)); }
    else {
      at(0, () => { setGhost('ghost'); onSelect(hero.id); });
      at(3400, () => setGhost('saved'));
      at(6200, () => setGhost(null));
    }
    return () => timers.forEach((t) => window.clearTimeout(t));
    // only a change of decision starts it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decision, status]);
  const dayLabel = (d: number) => new Date(NOW + d * 86400e3).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
  const heroDAhead = hero && shownAhead > 0 ? medianAt(hero, shownAhead) : null;
  const seized = heroDAhead !== null && heroDAhead >= 1;
  // open on the whole shed; fly only when the selection changes after the engine is ready
  const shownSel = useRef<string | null>(null);
  useEffect(() => {
    if (status !== 'ready' || !engine.current) return;
    engine.current.select(selected, shownSel.current !== null && shownSel.current !== selected);
    shownSel.current = selected;
  }, [selected, status]);
  useEffect(() => { engine.current?.setShaftHz(shaftHz); }, [shaftHz, status]);
  useEffect(() => { engine.current?.setMode(mode); }, [mode, status]);
  // the renderer's own measurement on this device, twice a second
  useEffect(() => {
    if (status !== 'ready') return;
    const id = window.setInterval(() => { const e = engine.current; if (e) setPerf(e.stats()); }, 500);
    return () => window.clearInterval(id);
  }, [status]);
  // the Live Lab's fan: shown while it is on the floor, its chain fed card by card
  useEffect(() => {
    const e = engine.current;
    if (status !== 'ready' || !e) return;
    e.setLive(!!live);
    if (!live) return;
    return watchFeed(live, (cards) => e.setLiveCards(cards));
  }, [live, status]);

  // keep part labels pinned to the moving parts while inspecting
  useEffect(() => {
    if (!inspecting) return;
    const id = window.setInterval(() => setLabels(engine.current?.partLabels() ?? []), 50);
    return () => { window.clearInterval(id); setLabels([]); };
  }, [inspecting]);

  const machine = machines.find((m) => m.id === selected);
  // कंपन: the inspected motor's fault, moving as its physics says, as large as its severity now
  const Ka = useUi().kampan;
  const [kampan, setKampan] = useState(false);
  const im = inspecting ? machines.find((m) => m.id === inspecting) : null;
  const kFam = im ? familyOf(im) : null;
  // looking ahead, the hero's motor shakes as hard as its median path says (up to twice now's)
  const kSev = !im ? 0 : im.id === hero?.id && heroDAhead !== null
    ? Math.max(0, Math.min(2, Math.log(heroDAhead / baseLevel(im)) / Math.log(im.now.dS / baseLevel(im))))
    : severityAt(im, Math.min(index, im.cards.length - 1));
  const kKind = motionKind(kFam);
  const kRate = motionRate(kKind, shaftHz * 60, defectFactors());
  useEffect(() => {
    if (status !== 'ready') return;
    engine.current?.setMotion(kampan && inspecting ? { family: kFam, sev: kSev } : null);
  }, [kampan, inspecting, kFam, kSev, status]);
  // where the kit goes: markers on the inspected motor, labelled here in the owner's language
  const Kt = useUi().kit;
  const kitVariant = useNaadi((s) => (s.setup.kit === 'phone' ? 'phone' : 'kit'));
  const [kitOn, setKitOn] = useState(false);
  const [guidePts, setGuidePts] = useState<{ kit: { x: number; y: number } | null; cowl: { x: number; y: number } | null } | null>(null);
  useEffect(() => {
    if (status !== 'ready') return;
    const e = engine.current;
    if (!e) return;
    e.showKitGuide(kitOn && inspecting ? kitVariant : null);
    if (!(kitOn && inspecting)) return;
    const id = window.setInterval(() => setGuidePts(e.guidePoints()), 120);
    return () => { window.clearInterval(id); setGuidePts(null); };
  }, [kitOn, inspecting, kitVariant, status]);
  // arriving from /kit: inspect the hero's motor with the guide on
  useEffect(() => {
    if (status !== 'ready' || !useNaadi.getState().kitGuide) return;
    useNaadi.getState().setKitGuide(false);
    const e = engine.current, hero = activeShed().hero;
    if (!e) return;
    const raf = requestAnimationFrame(() => {
      onSelect(hero);
      if (e.inspect(hero)) { setInspecting(hero); setKitOn(true); useNaadi.getState().setDrawer('closed'); }
    });
    return () => cancelAnimationFrame(raf);
    // once, when the shed is ready
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);
  const canInspect = !!machine;
  const toggleInspect = () => {
    const e = engine.current;
    if (!e) return;
    if (inspecting) { e.inspect(null); setInspecting(null); setExploded(false); return; }
    // the record drawer would cover the motor: inspecting closes it
    if (e.inspect(selected)) { setInspecting(selected); useNaadi.getState().setDrawer('closed'); }
  };
  const toggleExplode = () => { engine.current?.explode(!exploded); setExploded(!exploded); };
  const goCam = (v: CameraView) => { engine.current?.view(v); setCam(v); setInspecting(null); setExploded(false); };
  // the paired phone can move the camera: a view it asked for waits until the shed is ready
  useEffect(() => {
    if (status !== 'ready') return;
    const on = () => { const v = takeCamera(); if (v) goCam(v); };
    on();
    window.addEventListener(CAMERA_EVENT, on);
    return () => window.removeEventListener(CAMERA_EVENT, on);
  });
  const hm = hover ? machines.find((m) => m.id === hover.id) : null;
  const hc = hm ? hm.cards[index] : null;
  const liveCards = live && hover?.id === 'LAB' ? feedCardsNow(live) : null;
  const lc = liveCards ? liveCards[liveCards.length - 1] : null;

  return (
    <div className={`shed-wrap${inspecting ? ' is-inspecting' : ''}${listening ? ' is-listening' : ''}${shownAhead > 0 ? ' is-ahead' : ''}${ghost === 'ghost' ? ' is-ghost' : ''}`}>
      {/* focusable so the arrow keys can pan it; the hint shows on keyboard focus only */}
      <div ref={host} className="shed kbd-frame" tabIndex={0} role="group" aria-label={K.label} aria-describedby="shed-kbd" />
      <p id="shed-kbd" className="kbd-hint">{K.hint}</p>
      {lost && <Lost3d onReload={() => { setLost(false); setStatus('loading'); setGen((g) => g + 1); }} />}
      {children}
      {listening && status !== 'loading' && (
        <Boundary name="Stethoscope"><Stethoscope engineRef={engine} hostRef={host} ready={status === 'ready'} machines={machines} index={index} /></Boundary>
      )}
      <div className="shed-ui">
        <div className="seg" role="group" aria-label={Li.name}>
          <button type="button" data-tour="listen" aria-pressed={listening} onClick={() => setListening(!listening)}><Icon name="speaker" /> <span lang="hi">{Li.name}</span> · {listening ? Li.stop : Li.listen}</button>
        </div>
        <div className="seg" role="group" aria-label="Camera">
          {(['shed', 'looms', 'utilities'] as CameraView[]).map((v) => (
            <button key={v} type="button" aria-pressed={cam === v && !inspecting} onClick={() => goCam(v)}>
              {activeShed().views[v].label}
            </button>
          ))}
        </div>
        <div className="seg" role="group" aria-label="What the shed shows">
          {([['cards', 'Cards'], ['vibration', 'Vibration'], ['heat', 'Heat']] as [TwinMode, string][]).map(([m, label]) => (
            <button key={m} type="button" data-tour={`mode-${m}`} aria-pressed={mode === m} disabled={status !== 'ready'} onClick={() => setMode(m)}>{label}</button>
          ))}
        </div>
        <div className="seg" role="group" aria-label="Inspect">
          <button type="button" aria-pressed={!!inspecting} disabled={!canInspect || status !== 'ready'} onClick={toggleInspect} title={canInspect ? 'X-ray the motor and show its drive-end bearing' : 'Select a machine to inspect its motor'}>
            <Icon name="eye" /> {inspecting ? 'Leave inspection' : 'Inspect motor'}
          </button>
          <button type="button" aria-pressed={exploded} disabled={!inspecting} onClick={toggleExplode}>
            <Icon name="explode" /> Explode
          </button>
          <button type="button" data-tour="kampan" aria-pressed={kampan && !!inspecting} disabled={!inspecting} onClick={() => setKampan(!kampan)}>
            <span lang="hi">{Ka.name}</span> · {Ka.toggle}
          </button>
          <button type="button" data-tour="kit-guide" aria-pressed={kitOn && !!inspecting} disabled={!inspecting} onClick={() => setKitOn(!kitOn)}>
            {Kt.guide}
          </button>
        </div>
      </div>
      {status === 'ready' && (() => {
        // the floor is lit by the hour of the card on show (docs/35); this names the light
        const k = shownAhead > 0 ? N_PAST - 1 + Math.round(shownAhead * CARDS_PER_DAY) : index, d = daylightAt(k), cut = powerCutAt(k);
        return <p className={`shed-light is-${d}${cut ? ' is-cut' : ''}`} aria-hidden="true"><i />{Vl[d]}{cut ? ` · ${Vl.cut}` : ''}</p>;
      })()}
      {hero?.rul && status === 'ready' && !ghost && (
        <div className="ahead">
          <label>
            <span>{Ah.label} <b className="mono">{ahead > 0 ? Ah.days(ahead.toFixed(ahead % 1 ? 2 : 0)) : Ah.now}</b></span>
            <input type="range" min={0} max={12} step={0.25} value={ahead} onChange={(e) => setAhead(Number(e.target.value))} aria-describedby="ahead-hint" />
          </label>
          {ahead > 0 ? (
            <p className="ahead-line" role="status">
              <span className="ahead-stamp mono">{Ah.stamp}</span>
              {seized ? Ah.seized(heroName(lang)) : Ah.line(heroName(lang), dayLabel(ahead), `${Math.round(hero.rul.cdf(ahead) * 100)}%`)}
            </p>
          ) : <p id="ahead-hint" className="ahead-hint">{Ah.hint}</p>}
        </div>
      )}
      {ghost === 'ghost' && hero && failT !== null && (
        <div className="ghost-card" role="status">
          <span className="ahead-stamp mono">{Gh.note}</span>
          <h3>{Gh.title}</h3>
          <p>{Gh.line(heroName(lang), dayLabel(failT), COST.downtimeH, inr(getModel().cost.unplanned))}</p>
        </div>
      )}
      {ghost === 'saved' && (
        <div className="ghost-saved" role="status"><Icon name="check" /> {Gh.saved(inr(getModel().cost.saving))}</div>
      )}
      {kitOn && inspecting && guidePts && (
        <>
          {guidePts.kit && <div className="part-label kit-label" style={{ left: guidePts.kit.x, top: guidePts.kit.y }}><strong>{kitVariant === 'phone' ? Kt.herePhone : Kt.here}</strong></div>}
          {guidePts.cowl && <div className="part-label kit-label is-not" style={{ left: guidePts.cowl.x, top: guidePts.cowl.y }}><strong>{Kt.not}</strong></div>}
        </>
      )}
      {kampan && inspecting && (
        <div className="kampan-note" role="status">
          <b>{Ka.look[kKind]}</b>
          {kRate !== null && kSev > 0 && <span>{Ka.rate(kRate.toFixed(2), (kRate * SLOW).toFixed(1))}</span>}
          <span className="msketch-tag">{reduced ? Ka.still : Ka.tag}</span>
          {reduced && <MotionSketch family={kFam} sev={kSev} rpm={shaftHz * 60} still />}
        </div>
      )}
      <p className="shed-hint">{inspecting ? 'Balls orbit at the cage frequency, slowed 40×. The spall flashes on every pass.'
        : mode === 'vibration' ? 'Ripples and shake grow with how often each machine’s velocity channel left normal in its last 12 cards. Read from the cards, not a measured mm/s.'
        : mode === 'heat' ? 'Heat lines rise with how often each motor’s temperature channel left normal in its last 12 cards. Read from the cards, not a measured °C.'
        : 'Drag to orbit · scroll to zoom · double-click a machine to inspect'}</p>
      {hm && hc && !inspecting && (
        <div className="tag" style={{ left: hover!.x, top: hover!.y }}>
          <StatusIcon state={hc.off ? 'off' : hc.state} size={13} />
          {hm.name}
          <span>{st(hc.off ? 'off' : hc.state)} · {hc.off ? 'machine off' : `${hc.n} ${hc.n === 1 ? 'hole' : 'holes'}`}</span>
          {mode !== 'cards' && hover?.reading && <span>{mode === 'vibration' ? 'Velocity' : 'Temperature'} left normal on {mode === 'vibration' ? hover.reading.vel : hover.reading.tmp} of the last {hover.reading.scored} cards</span>}
        </div>
      )}
      {hover && liveCards && !inspecting && (
        <div className="tag" style={{ left: hover.x, top: hover.y }}>
          <StatusIcon state={lc?.state ?? 'normal'} size={13} />
          {live === 'phone' ? 'Paired phone' : 'Live machine'}
          <span>{lc ? `${st(lc.state)} · ${lc.holes.filter(Boolean).length} holes · card every 2 s` : 'waiting for its first card'}</span>
        </div>
      )}
      {labels.filter((l) => l.visible).map((l) => (
        <div key={l.id} className="part-label" style={{ left: l.x, top: l.y }}>
          <strong>{l.label}</strong>
          <span>{l.detail}</span>
        </div>
      ))}
      {perf && (
        <p className="shed-perf mono" title="Measured by the renderer on this device">
          {Math.round(perf.fps)} fps · {perf.frameMs.toFixed(1)} ms · {perf.quality === 'high' ? 'ambient occlusion on' : perf.stepped ? 'stepped down: frames were slow' : 'light quality'} · {perf.calls} draw calls
        </p>
      )}
      {status === 'loading' && <p className="shed-loading" role="status">Laying out the shed…</p>}
      {status === 'failed' && (
        <div className="shed-fallback">
          <p><No3d /></p>
        </div>
      )}
    </div>
  );
}


function No3d() { const F = useUi().floor; return <><strong>{F.no3d}</strong> {F.no3dP}</>; }
