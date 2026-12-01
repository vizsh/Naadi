'use client';
// The demo is the largest script in the app and nobody needs it to read the first screen. It loads
// when the browser is idle, or at once when someone presses Watch the demo or opens a ?tour=1 link;
// a press that arrives before it has loaded is queued and plays as soon as it mounts.
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { START } from './start';

const Tour = dynamic(() => import('./Tour').then((m) => m.Tour), { ssr: false });

export function TourLazy() {
  const [load, setLoad] = useState(false);
  useEffect(() => {
    let queued = false;
    try { queued = sessionStorage.getItem('naadi-tour') === '1'; } catch { /* none */ }
    const now = () => setLoad(true);
    const early = () => { try { sessionStorage.setItem('naadi-tour', '1'); } catch { /* none */ } now(); };
    window.addEventListener(START, early, { once: true });
    const idle = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 2500));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const id = queued ? (window.setTimeout(now, 0) as unknown as number) : idle(now, { timeout: 8000 });
    return () => { window.removeEventListener(START, early); cancel(id); };
  }, []);
  return load ? <Tour /> : null;
}
