'use client';
// One tooltip for the whole app. Values lead, labels follow; text only (never HTML).
// It stays inside the visual viewport, so a pinch-zoomed phone still sees all of it. A pinned
// or focused tip clears on Esc or scroll; a focused one is also read out by the live region.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { clearTip, TIP_ID, useTip } from '@/lib/store';

export function TipLayer() {
  const tip = useTip((s) => s.tip);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<[number, number]>([0, 0]);
  useLayoutEffect(() => {
    if (!tip || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const vv = window.visualViewport;
    const left = vv?.offsetLeft ?? 0, top = vv?.offsetTop ?? 0;
    const right = left + (vv?.width ?? window.innerWidth), bottom = top + (vv?.height ?? window.innerHeight);
    let x = tip.x + 14, y = tip.y + 16;
    if (x + r.width > right - 8) x = tip.x - r.width - 14;
    if (y + r.height > bottom - 8) y = tip.y - r.height - 12;
    x = Math.max(left + 8, Math.min(x, right - r.width - 8));
    y = Math.max(top + 8, Math.min(y, bottom - r.height - 8));
    setPos([Math.round(x), Math.round(y)]);
  }, [tip]);

  const sticky = !!tip && tip.source !== 'hover';
  useEffect(() => {
    if (!sticky) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') clearTip(); };
    // the first scroll after a pin clears it; a focused tip clears too, the chart keeps focus
    const scroll = () => clearTip();
    window.addEventListener('keydown', key);
    window.addEventListener('scroll', scroll, { passive: true, capture: true });
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('scroll', scroll, { capture: true }); };
  }, [sticky]);

  return (
    <>
      {tip && (
        <div ref={ref} id={TIP_ID} className={`tip${tip.source === 'pinned' ? ' is-pinned' : ''}`} role="tooltip" style={{ transform: `translate(${pos[0]}px, ${pos[1]}px)` }}>
          <strong>{tip.lead}</strong>
          {tip.lines.map((l, i) => (
            <span key={i}>{l}</span>
          ))}
        </div>
      )}
      <p className="sr-only" aria-live="polite">{tip?.source === 'focus' ? [tip.lead, ...tip.lines].join('. ') : ''}</p>
    </>
  );
}
