'use client';
// The scenario player loads when the browser is idle, or at once when a Play button is pressed or a
// ?scenario= link is opened; a press that arrives before it has loaded is kept and played on mount.
// Once the player is loaded it hears presses itself, so the queue stops listening.
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { useNaadi } from '@/lib/store';
import { setActiveSetup, type Setup } from '@/lib/model/setup';
import { SCENARIO, SNAP } from './start';

const Player = dynamic(() => import('./ScenarioPlayer').then((m) => m.ScenarioPlayer), { ssr: false });

export function ScenarioLazy() {
  const [load, setLoad] = useState(false);
  useEffect(() => {
    let queued = false;
    try { queued = !!sessionStorage.getItem('naadi-scenario'); } catch { /* none */ }
    // a scenario cut short by a reload: give the visitor their own setup, decisions and log back
    if (!queued) {
      try {
        const kept = JSON.parse(sessionStorage.getItem(SNAP) ?? 'null') as ({ setup?: Setup } & Record<string, unknown>) | null;
        if (kept?.setup) { setActiveSetup(kept.setup); useNaadi.setState(kept as never); }
        sessionStorage.removeItem(SNAP);
      } catch { /* none */ }
    }
    function early(e: Event) {
      const id = (e as CustomEvent<{ id?: string }>).detail?.id;
      try { if (id) sessionStorage.setItem('naadi-scenario', `now:${id}`); } catch { /* none */ }
      now();
    }
    function now() { window.removeEventListener(SCENARIO, early); setLoad(true); }
    window.addEventListener(SCENARIO, early, { once: true });
    const idle = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 3000));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const id = queued ? (window.setTimeout(now, 0) as unknown as number) : idle(now, { timeout: 9000 });
    return () => { window.removeEventListener(SCENARIO, early); cancel(id); };
  }, []);
  return load ? <Player /> : null;
}
