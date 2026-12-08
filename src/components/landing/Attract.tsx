'use client';
// Attract mode (docs/31 C): when nobody has touched the landing page for 8 s, the 45-second film
// (the two fortnights, recorded from the app by scripts/record-film.mjs) plays over it, muted,
// looping, its captions part of the picture. Any key, click, touch, wheel or scroll hands control
// back; after that it waits 40 s before playing again. Never with reduced motion, never during the
// narrated demo, and never if the film file is missing.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useReducedMotion } from '@/lib/hooks';
import { useUi } from '@/lib/ui-text';

const FIRST = 8000, AGAIN = 40000;

export function Attract() {
  const reduced = useReducedMotion();
  const T = useUi().film;
  const [on, setOn] = useState(false);
  const shown = useRef(0);
  useEffect(() => {
    if (reduced) return;
    const q = new URLSearchParams(window.location.search);
    if (q.has('demo') || q.has('film') || q.has('tour') || q.get('attract') === '0') return;
    let timer = 0;
    const arm = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { if (!document.hidden) { shown.current++; setOn(true); } else arm(); }, shown.current ? AGAIN : FIRST);
    };
    const wake = () => { setOn(false); arm(); };
    const evs = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;
    evs.forEach((e) => window.addEventListener(e, wake, { passive: true }));
    arm();
    return () => { window.clearTimeout(timer); evs.forEach((e) => window.removeEventListener(e, wake)); };
  }, [reduced]);
  if (!on) return null;
  return (
    <div className="attract" role="dialog" aria-label={T.title}>
      <video src="/film/naadi-45s.mp4" poster="/film/naadi-45s.jpg" autoPlay muted loop playsInline onError={() => setOn(false)} />
      <p className="attract-bar">{T.attract} <Link href="/film" className="link">{T.attractOpen}</Link></p>
    </div>
  );
}
