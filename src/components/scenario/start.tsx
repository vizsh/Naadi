'use client';
// What every page needs to start a scenario: the event, the button, and the link flag. The player
// itself (scenes, voice, captions, the transparency rail) loads after first paint, in ScenarioLazy.
// `?scenario=rush|phone|stop|all` in a link plays one on arrival.
import { useNaadi } from '@/lib/store';
import { Icon } from '@/components/shell/Icons';

export const SCENARIO = 'naadi:scenario';
/** the visitor's own state while a scenario borrows the app, kept for this tab so a reload mid-way still gets it back */
export const SNAP = 'naadi-scenario-snap';
export type ScenarioPick = 'rush' | 'phone' | 'stop' | 'all';
const IDS = ['rush', 'phone', 'stop', 'all'];

if (typeof window !== 'undefined') {
  try {
    const s = new URLSearchParams(window.location.search).get('scenario');
    if (s && IDS.includes(s)) sessionStorage.setItem('naadi-scenario', s);
  } catch { /* none */ }
}

/** Start a scenario (or all three in a row). The voice starts loading on the tap itself. */
export function playScenario(id: ScenarioPick) {
  void import('@/lib/demo/voice').then((v) => v.getNarrator().load(useNaadi.getState().lang === 'hi' ? 'stories-hi' : 'stories'));
  window.dispatchEvent(new CustomEvent(SCENARIO, { detail: { id } }));
}

export function PlayScenario({ id, label, primary = false, className = '' }: { id: ScenarioPick; label: string; primary?: boolean; className?: string }) {
  return (
    <button type="button" className={`btn${primary ? ' primary' : ''}${className ? ` ${className}` : ''}`} onClick={() => playScenario(id)}>
      <Icon name="play" />{label}
    </button>
  );
}
