'use client';
// On a desktop the shed is the floor's first screen and the card record is a drawer over its
// lower edge: a handle with the whole floor in one line, pulled up to half or full height by
// drag, click or keyboard (Enter or Space on the handle, the arrow keys, R anywhere, Esc to
// close). Its state is kept on this device. Below 1100 px there is no drawer: the record is an
// ordinary region above the shed, as the phone layout has always had it.
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useNaadi, type Drawer } from '@/lib/store';
import { useUi } from '@/lib/ui-text';

const ORDER: Drawer[] = ['closed', 'half', 'full'];
const WIDE = '(min-width: 1100px)';
const subWide = (cb: () => void) => { const m = window.matchMedia(WIDE); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); };

export function RecordDrawer({ summary, children }: { summary: string; children: ReactNode }) {
  const state = useNaadi((s) => s.drawer);
  const set = useNaadi((s) => s.setDrawer);
  const D = useUi().drawer;
  const wide = useSyncExternalStore(subWide, () => window.matchMedia(WIDE).matches, () => false);
  const box = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ y: number; h: number } | null>(null);
  const [dy, setDy] = useState(0);

  const step = (d: number) => set(ORDER[Math.max(0, Math.min(2, ORDER.indexOf(state) + d))]);

  // R toggles from anywhere on the floor (not while typing); Esc closes it from inside
  useEffect(() => {
    if (!wide) return;
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
      if (e.key === 'r' || e.key === 'R') { e.preventDefault(); set(useNaadi.getState().drawer === 'closed' ? 'half' : 'closed'); }
      else if (e.key === 'Escape' && useNaadi.getState().drawer !== 'closed' && box.current?.contains(t)) { set('closed'); handle.current?.focus(); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [wide, set]);

  const onDown = (e: React.PointerEvent) => {
    if (!wide || !box.current) return;
    drag.current = { y: e.clientY, h: box.current.getBoundingClientRect().height };
    (e.target as Element).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => { if (drag.current) setDy(drag.current.y - e.clientY); };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    // a short move is a click: it steps; a real drag snaps to the nearest of the three heights
    if (Math.abs(dy) < 8) { setDy(0); step(state === 'full' ? -2 : 1); return; }
    const shed = box.current?.parentElement?.getBoundingClientRect().height ?? 600;
    const h = d.h + dy;
    setDy(0);
    set(h < shed * 0.25 ? 'closed' : h < shed * 0.7 ? 'half' : 'full');
  };

  return (
    <div ref={box} className={`drawer${dy ? ' is-dragging' : ''}`} data-state={state} style={dy ? { ['--drag' as string]: `${dy}px` } : undefined}>
      <button ref={handle} type="button" className="drawer-handle" aria-expanded={state !== 'closed'} aria-controls="record-body"
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { drag.current = null; setDy(0); }}
        onClick={(e) => { if (e.detail === 0) step(state === 'full' ? -2 : 1); /* keyboard Enter/Space; pointer clicks go through onUp */ }}
        onKeyDown={(e) => { if (e.key === 'ArrowUp') { e.preventDefault(); step(1); } else if (e.key === 'ArrowDown') { e.preventDefault(); step(-1); } }}>
        <span className="drawer-grip" aria-hidden="true" />
        <span className="drawer-sum"><span className="sr-only">{state === 'closed' ? D.open : state === 'half' ? D.more : D.close}: </span>{summary}</span>
        <span className="drawer-hint" aria-hidden="true">{D.hint}</span>
      </button>
      <div id="record-body" className="drawer-body" inert={wide && state === 'closed'}>{children}</div>
    </div>
  );
}
