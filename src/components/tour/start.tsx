'use client';
// The few lines every page needs from the demo: the button that starts it and the flags a shared
// link sets. The demo itself (scenes, narration, captions) loads after first paint, in TourLazy.
import { useNaadi } from '@/lib/store';
import { Icon } from '@/components/shell/Icons';

export const START = 'naadi:tour';

if (typeof window !== 'undefined') {
  const q = new URLSearchParams(window.location.search);
  try {
    if (q.get('tour') === '1' || q.get('film') === '1' || q.get('demo') === '1') sessionStorage.setItem('naadi-tour', '1');
    if (q.get('loop') === '1') sessionStorage.setItem('naadi-tour-loop', '1');
  } catch { /* none */ }
}

/** The button that starts the demo, on the landing page and in the app. */
export function WatchItRun({ primary = false, label = 'Watch the demo' }: { primary?: boolean; label?: string }) {
  const go = () => {
    // the voice starts loading on the tap itself, so it is ready when the first scene speaks
    void import('@/lib/demo/voice').then((v) => v.getNarrator().load(useNaadi.getState().lang === 'hi' ? 'hi' : 'en'));
    window.dispatchEvent(new Event(START));
  };
  return <button type="button" className={`btn${primary ? ' primary' : ''}`} onClick={go}><Icon name="play" />{label}</button>;
}
