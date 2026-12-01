'use client';
// Keyboard reading for a chart: Tab onto it, then the arrow keys walk its points and the tip
// shows the value under the cursor, as the mouse would. Home and End jump to the ends, Shift
// moves ten points at a time. The tip is read out by TipLayer's live region.
import { useRef, type FocusEvent, type KeyboardEvent } from 'react';
import { clearTip, TIP_ID } from './store';

/** A pointer-like event at a point on an element, for a chart's own move handler. */
export function pointAt<E extends Element>(el: E, x: number, y?: number) {
  const r = el.getBoundingClientRect();
  return { currentTarget: el, target: el, clientX: r.left + x, clientY: r.top + (y ?? r.height / 2), pointerType: 'keyboard', type: 'keyboard', buttons: 0 } as unknown as React.PointerEvent<E>;
}

interface Opts<E extends Element> {
  label: string;
  /** How many points the arrow keys walk. */
  count: number;
  /** Where focus starts; the last point when not given. */
  start?: number;
  /** Show point i: usually the chart's move handler called with pointAt(). */
  show: (i: number, el: E) => void;
  /** Up and down, for a chart with a second axis (the waterfall's cards). */
  vertical?: (delta: number, el: E) => void;
  onLeave?: () => void;
}

export function useChartKeys<E extends Element = SVGSVGElement>({ label, count, start, show, vertical, onLeave }: Opts<E>) {
  const at = useRef<number | null>(null);
  const go = (i: number, el: E) => {
    const n = Math.max(0, Math.min(count - 1, i));
    at.current = n;
    show(n, el);
  };
  return {
    tabIndex: 0,
    role: 'group' as const,
    'aria-label': `${label}. Arrow keys read the values.`,
    'aria-describedby': TIP_ID,
    onFocus: (e: FocusEvent<E>) => {
      // only a keyboard focus opens the tip; a click or tap has its own
      if (!e.currentTarget.matches(':focus-visible')) return;
      go(at.current ?? start ?? count - 1, e.currentTarget);
    },
    onBlur: () => { clearTip(); onLeave?.(); },
    onKeyDown: (e: KeyboardEvent<E>) => {
      const step = e.shiftKey ? 10 : 1;
      const i = at.current ?? start ?? count - 1;
      const el = e.currentTarget;
      if (e.key === 'ArrowRight') go(i + step, el);
      else if (e.key === 'ArrowLeft') go(i - step, el);
      else if (e.key === 'Home') go(0, el);
      else if (e.key === 'End') go(count - 1, el);
      else if (vertical && e.key === 'ArrowUp') vertical(-step, el);
      else if (vertical && e.key === 'ArrowDown') vertical(step, el);
      else if (e.key === 'Escape') { clearTip(); onLeave?.(); return; }
      else return;
      e.preventDefault();
    },
  };
}
