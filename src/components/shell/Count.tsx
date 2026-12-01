'use client';
// A number that arrives: counts from where it was to where it is, once when it scrolls into view
// and again whenever the model changes it (a what-if, a replay, an approval). Formatting is the
// caller's (rupees keep Indian grouping). Reduced motion shows the value at once. The text is
// always the real value for assistive tech and for copy and paste.
import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '@/lib/hooks';

export function Count({ value, format, className, duration = 0.9 }: { value: number; format: (v: number) => string; className?: string; duration?: number }) {
  const el = useRef<HTMLSpanElement>(null);
  const shown = useRef<number | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setInView(true); io.disconnect(); } }, { rootMargin: '0px 0px -10% 0px' });
    io.observe(node);
    return () => io.disconnect();
  }, []);
  const reduced = useReducedMotion();
  // a number already on screen when the page opens just shows its value: counting it from zero would
  // flash the real figure, then 0, then count. Only numbers scrolled into view later count up.
  useEffect(() => {
    const node = el.current;
    if (!node || shown.current !== null) return;
    const r = node.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) shown.current = value;
    // set once, at mount; later values are handled by the effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const node = el.current;
    if (!node || !inView) return;
    const from = shown.current ?? 0;
    if (reduced || from === value) { node.textContent = format(value); shown.current = value; return; }
    // ease-out over the duration, drawn per frame; a plain loop keeps the animation library off first load
    const ms = (shown.current === null ? duration : duration * 0.6) * 1000;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / ms), k = 1 - Math.pow(1 - t, 4);
      node.textContent = format(from + (value - from) * k);
      if (t < 1) raf = requestAnimationFrame(tick); else shown.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); shown.current = value; };
  }, [value, inView, reduced, format, duration]);
  return <span ref={el} className={className} aria-label={format(value)}>{format(value)}</span>;
}
