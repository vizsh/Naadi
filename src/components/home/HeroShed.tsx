'use client';
// The landing's first screen: the shed itself, full bleed, and the scroll flies the camera in.
// Wide over the floor → down the aisle to the hero machine → its motor → x-ray at the drive-end
// bearing. Four captions ride with it, each written from the model's own numbers. The headline is
// the one authored entrance on the page. Reduced motion: the camera cuts between the four views.
// A still of the shed is always drawn first (it is the page's largest paint); the 3D canvas fades
// in over it only where it can run. No WebGL, a lost context or a failed load leaves the still,
// and a cheap phone on slow data keeps it until the owner asks for the 3D shed.
import { WatchItRun } from '@/components/tour/start';
import { useUi } from '@/lib/ui-text';
import { useNaadi } from '@/lib/store';
import Link from 'next/link';
import Image from 'next/image';
import { hasWebGL, lowEnd } from '@/lib/device';
import { Fragment, useEffect, useRef, useState } from 'react';
import { getModel } from '@/lib/model';
import { inr } from '@/lib/model/core';
import { defectFactors } from '@/lib/model/physics';
import { activeFault, activeShed, heroName } from '@/lib/model/setup';
import { useReducedMotion } from '@/lib/hooks';
import { Icon } from '@/components/shell/Icons';
import type { ShedEngine } from '@/lib/twin/engine';

type V3 = [number, number, number];
const ease = (t: number) => t * t * (3 - 2 * t);
const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** The masked line reveal: each word rises out of its own clip, once, on load. */
function Headline({ text, reduced }: { text: string; reduced: boolean }) {
  return (
    <h1 className="flight-h1" aria-label={text}>
      {text.split(' ').map((w, i) => (
        <Fragment key={i}>
          {/* the rise is CSS (hifi.css, .flight-word), so it plays on the first paint, before any script */}
          <span className="flight-word" aria-hidden="true">
            <span className={reduced ? undefined : 'is-rising'} style={{ '--i': i } as React.CSSProperties}>{w}</span>
          </span>{' '}
        </Fragment>
      ))}
    </h1>
  );
}

export function HeroShed() {
  const model = getModel();
  const shed = activeShed(), fault = activeFault();
  const reduced = useReducedMotion();
  const section = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState(0);
  const [ready, setReady] = useState(false);
  // still: no 3D (yet); offer: a low-end phone that may still ask for it
  const [still, setStill] = useState(false);
  const [offer, setOffer] = useState(false);
  const [want3d, setWant3d] = useState(false);

  useEffect(() => {
    let disposed = false;
    let eng: ShedEngine | null = null;
    let keys: { at: number; pos: V3; tgt: V3 }[] = [];
    let inspecting = false;
    // the camera follows the scroll exactly: no flight of its own, so the page owns the pace
    const place = (p: number) => {
      if (!eng || !keys.length) return;
      let i = 0;
      while (i < keys.length - 2 && p > keys[i + 1].at) i++;
      const t = Math.min(1, Math.max(0, (p - keys[i].at) / (keys[i + 1].at - keys[i].at)));
      // reduced motion cuts between the four views instead of flying
      const e = reduced ? (t < 0.5 ? 0 : 1) : ease(t);
      const x = p > 0.9 && !model.quiet;
      if (x !== inspecting) { inspecting = x; eng.inspect(x ? model.loom.id : null); }
      eng.select(p > 0.3 ? model.loom.id : null, false);
      eng.setCamera(mix(keys[i].pos, keys[i + 1].pos, e), mix(keys[i].tgt, keys[i + 1].tgt, e));
    };
    // how far through the pinned section the page has scrolled, 0 to 1
    const progress = () => {
      const el = section.current;
      if (!el) return 0;
      const r = el.getBoundingClientRect(), span = r.height - window.innerHeight;
      return span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
    };
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const p = progress();
        place(p);
        setStage(p < 0.22 ? 0 : p < 0.55 ? 1 : p < 0.86 ? 2 : 3);
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    const unsub = () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(raf); };
    // the scroll stages advance either way; only the camera needs the engine
    (async () => {
      await Promise.resolve();
      if (disposed) return;
      if (!hasWebGL()) return setStill(true);
      if (lowEnd() && !want3d) { setStill(true); setOffer(true); return; }
      setStill(false);
      try {
        const { ShedEngine } = await import('@/lib/twin/engine');
        if (disposed || !host.current) return;
        const high = !lowEnd() && window.innerWidth > 900 && (window.devicePixelRatio || 1) <= 2;
        eng = new ShedEngine(host.current, { machines: model.machines, reducedMotion: reduced, onSelect: () => {}, onHover: () => {}, hero: true, quality: high ? 'high' : 'low' });
        eng.onContextLost = () => { setReady(false); setStill(true); };
        eng.onContextRestored = () => { setStill(false); setReady(true); };
      } catch (err) {
        console.error('3D shed unavailable, showing the still:', err);
        if (!disposed) setStill(true);
        return;
      }
      // the flight, from the hero machine's own position so every kind of shed works
      const f = eng.focusOf(model.loom.id);
      const c = (f?.center ?? [2.8, 0.9, 1.3]) as V3, de = (f?.de ?? c) as V3;
      keys = [
        { at: 0, pos: [-12.5, 8.6, 18.5], tgt: [1.6, 1.1, -0.9] },
        { at: 0.38, pos: add(c, [-6.4, 1.9, 6.8]), tgt: add(c, [0, 0.6, -0.2]) },
        { at: 0.72, pos: add(de, [1.5, 0.75, 2.1]), tgt: de },
        { at: 1, pos: add(de, [0.62, 0.34, 0.78]), tgt: add(de, [0.1, 0, 0]) },
      ];
      if (disposed || !eng) return;
      place(progress());
      setReady(true);
    })();
    return () => { disposed = true; unsub(); eng?.dispose(); };
  }, [model, reduced, want3d]);

  const L = model.loom, r = L.rul, cost = model.cost;
  const bpfo = (defectFactors().BPFO * model.measuredRpm) / 60;
  const U = useUi().landing;
  const F = useUi().fail;
  const lang = useNaadi((s) => s.lang);
  const n = shed.machines.length, hero = heroName(), k = (L.ph?.alarm ?? 0) + 1;
  const whenTxt = cost.best.when.toLowerCase().startsWith('today') ? null : cost.best.when;
  // the captions in Hindi and Marathi, with the same numbers from the model
  const local = lang === 'hi' ? (model.quiet ? null : [
      null,
      { h: `${n} मशीनें, हर छह घंटे में एक कार्ड`, p: `छेद का मतलब: कोई सिग्नल उस मशीन के अपने सामान्य से बाहर गया। ${hero} की चेन कार्ड ${k} से गहरी हो रही है।` },
      { h: `${hero} · मोटर की ड्राइव-एंड बेयरिंग`, p: `एनवेलप ${bpfo.toFixed(1)} Hz (BPFO) पर बजता है, जो मोटर की प्लेट के बेयरिंग नंबर से निकलता है।` },
      { h: r ? `लगभग ${r.p50.toFixed(1)} दिन बचे` : 'सामान्य से बदला', p: `मरम्मत ${whenTxt ?? 'आज'}: लगभग ${inr(cost.best.E)}, ख़राब होने तक चलाने पर ${inr(cost.unplanned)}। मालिक की मंज़ूरी के बिना कुछ नहीं भेजा जाता।` },
    ]) : lang === 'mr' ? (model.quiet ? null : [
      null,
      { h: `${n} मशीन, दर सहा तासांनी एक कार्ड`, p: `छिद्र म्हणजे एखादा सिग्नल त्या मशीनच्या सामान्याबाहेर गेला. ${hero} ची साखळी कार्ड ${k} पासून गडद होत आहे.` },
      { h: `${hero} · मोटरची ड्राइव्ह-एंड बेअरिंग`, p: `एन्व्हलप ${bpfo.toFixed(1)} Hz (BPFO) वर वाजतो, मोटरच्या प्लेटवरील बेअरिंग नंबरवरून.` },
      { h: r ? `सुमारे ${r.p50.toFixed(1)} दिवस उरले` : 'सामान्यापासून बदलले', p: `दुरुस्ती ${whenTxt ?? 'आज'}: सुमारे ${inr(cost.best.E)}, बंद पडेपर्यंत चालवल्यास ${inr(cost.unplanned)}. मालकाच्या मंजुरीशिवाय काहीच पाठवले जात नाही.` },
    ]) : null;
  const captions = local ?? (model.quiet
    ? [
        null,
        { h: `${shed.machines.length} machines, a card every six hours`, p: `A hole marks a channel that left that machine's own normal. ${heroName()} has punched only stray holes this fortnight.` },
        { h: `${heroName()}'s motor`, p: `${shed.motor}, drive-end bearing ${shed.bearing.name}. NAADI listens at the housing.` },
        { h: 'Nothing to repair', p: 'The change-point test never fired, so nothing is forecast or priced. Saying nothing is a result.' },
      ]
    : [
        null,
        { h: `${shed.machines.length} machines, a card every six hours`, p: `A hole marks a channel that left that machine's own normal. ${heroName()}'s chain has darkened since card ${(L.ph?.alarm ?? 0) + 1}.` },
        { h: `${heroName()} · ${fault.where}`, p: fault.bearing ? `${fault.label}: the envelope rings at BPFO, ${bpfo.toFixed(1)} Hz on this motor, computed from the bearing number on its plate.` : fault.why },
        { h: r ? `About ${r.p50.toFixed(1)} days left` : 'Changed from normal', p: `Repair ${cost.best.when.toLowerCase().startsWith('today') ? 'today' : `on ${cost.best.when}`}: about ${inr(cost.best.E)}, instead of ${inr(cost.unplanned)} if it runs to failure. Nothing is sent until the owner approves.` },
      ]);
  const cap = captions[stage];

  return (
    <section className="flight" ref={section} aria-label="The shed, in 3D">
      <div className="flight-stage">
        <Image className="flight-still" src="/landing/hero-shed.jpg" alt="" fill preload fetchPriority="high" sizes="100vw" />
        <div className={`flight-canvas${ready && !still ? ' is-ready' : ''}`} ref={host} />
        {offer && still && (
          <button type="button" className="btn flight-load" onClick={() => { setOffer(false); setWant3d(true); }}><Icon name="play" />{F.load3d}</button>
        )}
        <div className="flight-panel">
          {/* each caption enters with a short CSS rise when its stage changes (hifi.css, .flight-cap) */}
          {stage === 0 || !cap ? (
              <div key="intro" className="flight-cap is-intro">
                <Headline key={lang} text={U.heroH(shed.noun, model.quiet)} reduced={reduced} />
                <p className="flight-lead" lang={lang}>{U.heroP}</p>
                <div className="actions">
                  <WatchItRun primary label={U.watch} />
                  <Link className="btn" href="/floor">{U.open}<Icon name="right" /></Link>
                </div>
              </div>
            ) : (
              <div key={stage} className="flight-cap">
                <h2 className="flight-cap-h">{cap.h}</h2>
                <p className="flight-lead">{cap.p}</p>
              </div>
            )}
        </div>
        <ol className="flight-chain" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => <li key={i} className={i <= stage ? 'is-on' : ''}><i /><i /><i /></li>)}
        </ol>
        <p className={`flight-hint${stage > 0 ? ' is-gone' : ''}`}><Icon name="right" />{U.scroll}</p>
      </div>
    </section>
  );
}
