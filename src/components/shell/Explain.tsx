'use client';
// "What am I looking at?" (docs/31 D): ink callouts over the page a judge is already on, like notes
// on an engineering drawing. Each note is tied to a part of the page; a dashed box marks the part,
// a numbered label says what it is. Recomputed on scroll and resize; Escape closes it.
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useUi } from '@/lib/ui-text';

type Key = keyof ReturnType<typeof useUi>['explain']['notes'];
const NOTES: [RegExp, [string, Key][]][] = [
  [/^\/floor/, [['.shed-wrap', 'twin'], ['[data-tour="listen"]', 'listen'], ['[data-tour="replay"]', 'replay'], ['.drawer-handle', 'record'], ['.dock-line', 'dock']]],
  [/^\/machine\/[^/]+$/, [['.region.case-replay', 'caseReplay'], ['.region.spec', 'spec'], ['.region.chain', 'chain'], ['.region.rul', 'rul'], ['.region.why', 'why'], ['.region.cost', 'cost']]],
  [/^\/agents/, [['.agents-queue', 'queue'], ['[data-tour="run-agents"]', 'run'], ['.switches', 'whatif'], ['.agents-out', 'outbox']]],
  [/^\/simulate/, [['.sim-faults', 'faults'], ['[data-tour="sim-severity"]', 'severity'], ['.sim-match', 'match']]],
  [/^\/lab/, [['.lab-controls', 'labControls'], ['.lab-score', 'labScore'], ['.lab-cards', 'labCards']]],
];

interface Placed { n: number; text: string; box: { x: number; y: number; w: number; h: number } }

export function Explain() {
  const path = usePathname();
  const E = useUi().explain;
  const [on, setOn] = useState(false);
  const [placed, setPlaced] = useState<Placed[]>([]);
  const list = NOTES.find(([re]) => re.test(path))?.[1] ?? null;

  useEffect(() => {
    if (!on || !list) return;
    let raf = 0;
    const place = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const out: Placed[] = [];
        for (const [sel, key] of list) {
          const el = [...document.querySelectorAll(sel)].find((e) => (e as HTMLElement).offsetParent !== null);
          if (!el) continue;
          const r = el.getBoundingClientRect();
          if (r.bottom < 40 || r.top > innerHeight - 40 || r.width < 4) continue;
          out.push({ n: out.length + 1, text: E.notes[key], box: { x: r.left, y: r.top, w: r.width, h: r.height } });
        }
        setPlaced(out);
      });
    };
    place();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOn(false); };
    window.addEventListener('scroll', place, { passive: true });
    window.addEventListener('resize', place);
    window.addEventListener('keydown', esc);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', place); window.removeEventListener('resize', place); window.removeEventListener('keydown', esc); };
  }, [on, list, E]);

  if (!list) return null;
  return (
    <>
      <button type="button" className={`explain-btn${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => setOn(!on)}>
        <span aria-hidden="true">?</span> {on ? E.close : E.open}
      </button>
      {on && (
        <div className="explain" role="note" aria-label={E.open}>
          {placed.map((p) => {
            // the label sits above the part when there is room, else inside its top edge
            const top = p.box.y > 120 ? p.box.y - 10 : p.box.y + 10;
            const left = Math.min(Math.max(12, p.box.x + 8), innerWidth - 332);
            return (
              <div key={p.n}>
                <span className="explain-box" style={{ left: p.box.x - 4, top: p.box.y - 4, width: p.box.w + 8, height: p.box.h + 8 }} />
                <p className={`explain-note${p.box.y > 120 ? ' is-above' : ''}`} style={{ left, top }}><b className="mono">{p.n}</b>{p.text}</p>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
