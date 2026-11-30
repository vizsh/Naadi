'use client';
// The landing's first screen: the shed itself, full bleed, and the scroll flies the camera in.
// Wide over the floor → down the aisle to the hero machine → its motor → x-ray at the drive-end
// bearing. Four captions ride with it, each written from the model's own numbers. The headline is
// the one authored entrance on the page. Reduced motion: the camera cuts between the four views.
import { WatchItRun } from '@/components/tour/Tour';
import Link from 'next/link';
import { Fragment, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useScroll } from 'motion/react';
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
          <span className="flight-word" aria-hidden="true">
            <motion.span
              initial={reduced ? false : { y: '105%' }}
              animate={{ y: '0%' }}
              transition={{ duration: 0.7, delay: 0.15 + i * 0.055, ease: [0.16, 1, 0.3, 1] }}
            >{w}</motion.span>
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
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] });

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
    const unsub = scrollYProgress.on('change', (p) => {
      place(p);
      setStage(p < 0.22 ? 0 : p < 0.55 ? 1 : p < 0.86 ? 2 : 3);
    });
    (async () => {
      const { ShedEngine } = await import('@/lib/twin/engine');
      if (disposed || !host.current) return;
      const high = window.innerWidth > 900 && (window.devicePixelRatio || 1) <= 2;
      eng = new ShedEngine(host.current, { machines: model.machines, reducedMotion: reduced, onSelect: () => {}, onHover: () => {}, hero: true, quality: high ? 'high' : 'low' });
      // the flight, from the hero machine's own position so every kind of shed works
      const f = eng.focusOf(model.loom.id);
      const c = (f?.center ?? [2.8, 0.9, 1.3]) as V3, de = (f?.de ?? c) as V3;
      keys = [
        { at: 0, pos: [-12.5, 8.6, 18.5], tgt: [1.6, 1.1, -0.9] },
        { at: 0.38, pos: add(c, [-6.4, 1.9, 6.8]), tgt: add(c, [0, 0.6, -0.2]) },
        { at: 0.72, pos: add(de, [1.5, 0.75, 2.1]), tgt: de },
        { at: 1, pos: add(de, [0.62, 0.34, 0.78]), tgt: add(de, [0.1, 0, 0]) },
      ];
      place(scrollYProgress.get());
      setReady(true);
    })();
    return () => { disposed = true; unsub(); eng?.dispose(); };
  }, [model, reduced, scrollYProgress]);

  const L = model.loom, r = L.rul, cost = model.cost;
  const bpfo = (defectFactors().BPFO * model.measuredRpm) / 60;
  const captions = model.quiet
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
      ];
  const cap = captions[stage];

  return (
    <section className="flight" ref={section} aria-label="The shed, in 3D">
      <div className="flight-stage">
        <div className={`flight-canvas${ready ? ' is-ready' : ''}`} ref={host} />
        <div className="flight-panel">
          <AnimatePresence mode="wait" initial={false}>
            {stage === 0 || !cap ? (
              <motion.div key="intro" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}>
                <Headline text={model.quiet ? `Your ${shed.noun} is fine, and NAADI says so.` : `Your ${shed.noun} has been telling you for weeks.`} reduced={reduced} />
                <p className="flight-lead">NAADI listens to every machine in a small factory, learns each one&apos;s own normal, and punches a card every six hours. When the cards darken it says what is wrong, how long is left and what each repair window costs. The owner decides.</p>
                <div className="actions">
                  <Link className="btn primary" href="/floor">Open the shed floor<Icon name="right" /></Link>
                  <Link className="btn" href="/agents"><Icon name="play" />See the agents work</Link>
                  <WatchItRun />
                </div>
              </motion.div>
            ) : (
              <motion.div key={stage} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3, ease: [0.2, 0, 0, 1] }}>
                <h2 className="flight-cap-h">{cap.h}</h2>
                <p className="flight-lead">{cap.p}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <ol className="flight-chain" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => <li key={i} className={i <= stage ? 'is-on' : ''}><i /><i /><i /></li>)}
        </ol>
        <p className={`flight-hint${stage > 0 ? ' is-gone' : ''}`}><Icon name="right" />Scroll to fly in</p>
      </div>
    </section>
  );
}
