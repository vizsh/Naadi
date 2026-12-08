'use client';
// The kit film (docs/31 G), 15 s: the hero's motor x-rayed, the kit dropping onto the drive-end
// bell, then cards punched from the model's own last cards flying straight to the owner's phone.
// The link is drawn straight (no gateway) and the page says so.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { ShedEngine } from '@/lib/twin/engine';
import { getModel } from '@/lib/model';
import { heroId, heroName } from '@/lib/model/setup';
import { useReducedMotion } from '@/lib/hooks';
import { lowEnd } from '@/lib/device';
import { useUi } from '@/lib/ui-text';
import { useNaadi } from '@/lib/store';
import { Icon } from '@/components/shell/Icons';

const TOTAL = 15, FIRST = 8, EVERY = 0.9, N = 6;
type Card = { k: number; holes: boolean[]; state: string };

function Punched({ c }: { c: Card }) {
  return <span className={`kf-card is-${c.state}`}>{c.holes.map((h, i) => <i key={i} className={h ? 'is-hole' : ''} />)}</span>;
}

export function KitFilm({ loop }: { loop: boolean }) {
  const T = useUi().film;
  const lang = useNaadi((s) => s.lang);
  const reduced = useReducedMotion();
  const m = getModel();
  const hero = heroId();
  const cards: Card[] = m.byId[hero].cards.slice(-N);
  const host = useRef<HTMLDivElement | null>(null);
  const stage = useRef<HTMLDivElement | null>(null);
  const engine = useRef<ShedEngine | null>(null);
  const fired = useRef(new Set<string>());
  const [ready, setReady] = useState(false);
  const [t, setT] = useState(0);
  const [run, setRun] = useState(0);
  const [from, setFrom] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const phone = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let gone = false, made: ShedEngine | null = null;
    (async () => {
      const { ShedEngine } = await import('@/lib/twin/engine');
      if (gone || !host.current) return;
      made = new ShedEngine(host.current, { machines: m.machines, quality: lowEnd() ? 'low' : 'high', reducedMotion: reduced, onSelect: () => {}, onHover: () => {} });
      engine.current = made;
      setReady(true);
    })().catch((err) => console.error('3D shed unavailable:', err));
    return () => { gone = true; made?.dispose(); engine.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready) return;
    let raf = 0;
    const t0 = performance.now();
    const once = (k: string, f: () => void) => { if (!fired.current.has(k)) { fired.current.add(k); f(); } };
    const tick = (now: number) => {
      const e = engine.current;
      const tt = (now - t0) / 1000;
      if (e) {
        once('a', () => { e.inspect(null); e.view('looms', true); });
        if (tt > 0.5) once('b', () => e.select(hero, true));
        if (tt > 2.5) once('c', () => e.inspect(hero));
        if (tt > 4.5) once('d', () => e.showKitGuide('kit'));
        if (tt > FIRST - 0.3) once('e', () => {
          // where the cards leave from: the drive-end bell on the screen, in the stage's pixels
          const f = e.focusOf(hero), p = f ? e.toScreen(f.de) : null;
          const hr = host.current?.getBoundingClientRect(), sr = stage.current?.getBoundingClientRect();
          const pr = phone.current?.getBoundingClientRect();
          if (p && hr && sr && pr) { const x = p.x + hr.left - sr.left, y = p.y + hr.top - sr.top; setFrom({ x, y, dx: pr.left - sr.left + 24 - x, dy: pr.top - sr.top + 56 - y }); }
        });
      }
      setT(tt);
      if (tt >= TOTAL) { if (loop) { fired.current.clear(); window.setTimeout(() => setRun((n) => n + 1), 2000); } return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, run]);

  const sent = Math.max(0, Math.min(N, Math.floor((t - FIRST) / EVERY) + 1));
  const caption = t < 4.5 ? T.kit1 : t < FIRST ? T.kit2 : t < FIRST + N * EVERY ? T.kit3 : T.kit4(heroName(lang));
  return (
    <section className="kf" ref={stage} aria-label={T.kitTitle}>
      <header className="f2-top">
        <Link href="/" className="f2-brand"><span lang="hi">नाडी</span> NAADI</Link>
        <p className="f2-title">{T.kitTitle}</p>
        <span />
      </header>
      <div className="kf-shed" ref={host} />
      <div className="kf-phone" ref={phone} aria-label={T.phoneCards}>
        <p className="f2-phone-from"><Icon name="phone" /> {T.phoneCards}</p>
        <ol>{cards.slice(0, sent).reverse().map((c) => <li key={c.k}><span className="mono">#{c.k + 1}</span><Punched c={c} /></li>)}</ol>
      </div>
      {/* the card in flight: leaves the bell, steps across to the phone */}
      {from && sent > 0 && sent <= N && t < FIRST + N * EVERY && (
        <span key={sent} className="kf-fly" style={{ left: from.x, top: from.y, '--dx': `${from.dx}px`, '--dy': `${from.dy}px` } as React.CSSProperties}><Punched c={cards[sent - 1]} /></span>
      )}
      <p className="f2-cap kf-cap">{caption}</p>
      <footer className="f2-foot"><p className="fine">{T.stagedKit}</p></footer>
    </section>
  );
}
