'use client';
// "Step inside": six real screens of the app in one viewer. Each screen is cropped to what matters
// and pinned with what to look at; the next one wipes in, column by column, like a card reader.
// It moves on by itself only while it is on screen, and holds while a pointer or the keyboard is
// on it, or when paused. A bar under the current tab shows how long it stays. Tabs, arrow keys
// and Home/End move by hand; reduced motion never advances it and shows each screen at once.
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/shell/Icons';
import { useReducedMotion } from '@/lib/hooks';
import { useUi } from '@/lib/ui-text';

interface Shot {
  img: string; w: number; h: number; href: string; route: string;
  /** the part of the screenshot shown, as fractions of it: x, y, width, height (always 16:10) */
  crop: [number, number, number, number];
  /** what to look at, as fractions of the screenshot, and which side the note sits */
  pins: [number, number, 'l' | 'r'][];
}

const SHOTS: Shot[] = [
  { img: '/landing/floor.png', w: 2880, h: 1800, href: '/floor', route: '/floor', crop: [0, 0.2, 0.66, 0.66], pins: [[0.056, 0.398, 'r'], [0.531, 0.356, 'l'], [0.372, 0.78, 'r']] },
  { img: '/landing/waterfall.png', w: 2244, h: 840, href: '/machine/L03', route: '/machine/L03', crop: [0.169, 0.016, 0.58, 0.968], pins: [[0.323, 0.745, 'r'], [0.463, 0.47, 'r']] },
  { img: '/landing/floor-inspect.png', w: 2880, h: 1800, href: '/floor', route: '/floor · inspect', crop: [0.2, 0.52, 0.48, 0.48], pins: [[0.583, 0.638, 'l'], [0.291, 0.817, 'r']] },
  { img: '/landing/repair-bench.png', w: 1590, h: 870, href: '/repair', route: '/repair', crop: [0, 0, 0.86, 0.982], pins: [[0.115, 0.043, 'r'], [0.368, 0.351, 'r']] },
  { img: '/landing/agents-gate.png', w: 2880, h: 1800, href: '/agents', route: '/agents', crop: [0.02, 0.1, 0.72, 0.72], pins: [[0.281, 0.309, 'r'], [0.401, 0.606, 'l']] },
  { img: '/landing/simulate.png', w: 1542, h: 844, href: '/simulate', route: '/simulate', crop: [0, 0, 0.875, 0.999], pins: [[0.134, 0.378, 'r'], [0.064, 0.579, 'r']] },
];
const DWELL = 6800;

export function Explorer() {
  const L = useUi().landing, X = useUi().scen.ld, D = useUi().demo;
  const reduced = useReducedMotion();
  const [on, setOn] = useState(0);
  const [prev, setPrev] = useState<number | null>(null);
  const [held, setHeld] = useState(false);
  const [hover, setHover] = useState(false);
  const [seen, setSeen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const go = (k: number, focus = false) => {
    const n = (k + SHOTS.length) % SHOTS.length;
    if (n === on) return;
    setPrev(on);
    setOn(n);
    if (focus) tabs.current[n]?.focus();
  };
  const key = (e: React.KeyboardEvent) => {
    const k = { ArrowDown: on + 1, ArrowRight: on + 1, ArrowUp: on - 1, ArrowLeft: on - 1, Home: 0, End: SHOTS.length - 1 }[e.key];
    if (k === undefined) return;
    e.preventDefault();
    go(k, true);
  };
  const running = !reduced && seen && !held && !hover;
  const s = SHOTS[on];

  return (
    <div
      ref={root}
      className={`ldx${running ? '' : ' is-held'}${reduced ? ' is-still' : ''}`}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHover(true); }}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setHover(false); }}
    >
      <div className="ldx-tabs" role="tablist" aria-label={L.insideH} aria-orientation="vertical" onKeyDown={key}>
        {SHOTS.map((x, i) => (
          <button
            key={x.img} type="button" role="tab" id={`ldx-tab-${i}`} aria-controls="ldx-panel" aria-selected={i === on} tabIndex={i === on ? 0 : -1}
            ref={(n) => { tabs.current[i] = n; }} className={`ldx-tab${i === on ? ' is-on' : ''}`} onClick={() => go(i)}
          >
            <span className="ldx-n mono" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
            <span className="ldx-tab-txt">
              <strong>{L.features[i][0]}</strong>
              <span className="ldx-tab-p"><span>{L.features[i][1]}</span></span>
            </span>
            {i === on && !reduced && <span key={`${on}`} className="ldx-prog" aria-hidden="true" style={{ animationDuration: `${DWELL}ms` }} onAnimationEnd={() => go(on + 1)} />}
          </button>
        ))}
      </div>

      <div className="ldx-view" id="ldx-panel" role="tabpanel" aria-labelledby={`ldx-tab-${on}`}>
        <div className="ldx-bezel">
          <div className="ldx-top" aria-hidden="true">
            <span className="mono">naadi{s.route}</span>
            <span className="mono">{String(on + 1).padStart(2, '0')} / {String(SHOTS.length).padStart(2, '0')}</span>
          </div>
          <div className="ldx-screen">
            {SHOTS.map((x, i) => {
              const [cx, cy, cw, ch] = x.crop;
              const cls = i === on ? ' is-on' : i === prev ? ' is-prev' : '';
              return (
                <div key={x.img} className={`ldx-shot${cls}`} aria-hidden={i !== on}>
                  <div className="ldx-crop" style={{ width: `${100 / cw}%`, left: `${(-cx / cw) * 100}%`, top: `${(-cy / ch) * 100}%`, transformOrigin: `${x.pins[0][0] * 100}% ${x.pins[0][1] * 100}%` }}>
                    <Image src={x.img} alt={i === on ? `${L.features[i][0]}: ${X.notes[i].join(' · ')}` : ''} width={x.w} height={x.h} sizes="(max-width: 900px) 100vw, 62vw" />
                    {x.pins.map(([px, py, side], j) => X.notes[i][j] ? (
                      <span key={j} className={`ldx-pin is-${side}`} style={{ left: `${px * 100}%`, top: `${py * 100}%`, '--j': j } as React.CSSProperties}>
                        <i aria-hidden="true">{j + 1}</i><b>{X.notes[i][j]}</b>
                      </span>
                    ) : null)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="ldx-cap">
          <div className="ldx-cap-txt">
            <p className="ldx-cap-p"><strong>{L.features[on][0]}</strong> {L.features[on][1]}</p>
            <ol className="ldx-notes">{X.notes[on].map((n) => <li key={n}>{n}</li>)}</ol>
          </div>
          <div className="ldx-cap-act">
            {!reduced && (
              <button type="button" className="btn ldx-hold" aria-pressed={held} onClick={() => setHeld(!held)}>
                <Icon name={held ? 'play' : 'pause'} />{held ? D.resume : D.pause}
              </button>
            )}
            <Link className="btn primary" href={s.href}>{X.openIt}<Icon name="right" /></Link>
          </div>
        </div>
      </div>
    </div>
  );
}
