'use client';
// The film page's stage: applies a setup from the address (so the simulator can send a fault
// here), then plays the scene asked for: the two fortnights (default) or the kit film.
import { useEffect, useState } from 'react';
import { useNaadi } from '@/lib/store';
import { setupFromQuery, setupKey } from '@/lib/model/setup';
import { Fortnights } from './Fortnights';
import { KitFilm } from './KitFilm';

export function FilmStage({ scene, only, loop, query }: { scene: string; only: 'without' | 'with' | null; loop: boolean; query: string }) {
  const [set, setSet] = useState(false);
  useEffect(() => {
    // after the saved state is read back, so it cannot overwrite the setup asked for here
    const apply = () => {
      const st = useNaadi.getState();
      const q = new URLSearchParams(query);
      const want = setupFromQuery(q, st.setup);
      if ([...q.keys()].some((k) => !['scene', 'only', 'loop'].includes(k)) && setupKey(want) !== setupKey(st.setup)) st.setSetup(want);
      // the stage plays once the setup is in place
      requestAnimationFrame(() => setSet(true));
    };
    if (useNaadi.persist.hasHydrated()) { apply(); return; }
    return useNaadi.persist.onFinishHydration(apply);
  }, [query]);
  if (!set) return <div className="f2" />;
  return scene === 'kit' ? <KitFilm loop={loop} /> : <Fortnights only={only} loop={loop} />;
}
