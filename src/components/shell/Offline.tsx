'use client';
// Works on a bad day. Persistence restores the owner's decision, the what-ifs, the language and
// the decision log from this device after the first render, and registers the service worker.
// The worker keeps what the owner opens; after load the page asks it to keep this page and this
// shed's models (not under Save-Data), and "Save NAADI for offline" fetches the rest on request.
// NetStatus tells the truth about both.
import { useEffect, useSyncExternalStore } from 'react';
import { useNaadi } from '@/lib/store';
import { activeShed, setupFromQuery } from '@/lib/model/setup';
import { lowEnd, saveData } from '@/lib/device';
import { loadLang, useUi } from '@/lib/ui-text';
import { useT } from '@/lib/i18n';
import { Icon } from './Icons';

type Sw = 'none' | 'installing' | 'ready' | 'saving' | 'saved';
let swState: Sw = 'none';
let swProgress: [number, number] = [0, 0];
const swListeners = new Set<() => void>();
const setSw = (s: Sw) => { swState = s; swListeners.forEach((f) => f()); };
const SAVED = 'naadi-saved-all';

/** The models this page's shed draws: its machine kinds, the motor, and the people unless the phone is light. */
function shedModels() {
  const kinds = [...new Set(activeShed().machines.map((m) => m.kind))];
  return [...kinds, 'motor', ...(lowEnd() ? [] : ['worker_weaver', 'worker_mechanic'])].map((k) => `/models/${k}.glb`);
}

function onWorkerMessage(e: MessageEvent) {
  const d = e.data ?? {};
  if (d.type === 'warmed' && swState === 'installing') setSw('ready');
  else if (d.type === 'saving') { swProgress = [d.done, d.total]; setSw('saving'); }
  else if (d.type === 'saved') { try { localStorage.setItem(SAVED, VERSION_TAG); } catch { /* private mode */ } setSw('saved'); }
}
// the worker's cache version: a new worker starts from an empty cache, so "saved" is per version
const VERSION_TAG = 'naadi-v7';

export function saveAllForOffline() {
  const sw = navigator.serviceWorker?.controller;
  if (!sw) return;
  swProgress = [0, 0];
  setSw('saving');
  sw.postMessage({ type: 'save-all' });
}

export function Persistence() {
  // <html lang> follows the chosen language once the saved state is read, so screen readers
  // and the browser's hyphenation use Hindi or Marathi rules; the server always sends "en"
  useEffect(() => {
    const apply = (l: string) => { document.documentElement.lang = l; };
    apply(useNaadi.getState().lang);
    return useNaadi.subscribe((s, prev) => { if (s.lang !== prev.lang) apply(s.lang); });
  }, []);
  useEffect(() => {
    // the device's saved state first, then a setup in the address bar wins (a shared link)
    const q = new URLSearchParams(window.location.search); // read before the bar rewrites the address
    void Promise.resolve(useNaadi.persist.rehydrate()).then(() => {
      // a Hindi or Marathi reader's text starts downloading the moment their choice is known
      const l = useNaadi.getState().lang;
      if (l !== 'en') void loadLang(l);
      if (['shed', 'fault', 'wear', 'power', 'floor', 'orders', 'kit', 'seed'].some((k) => q.has(k))) useNaadi.getState().setSetup(setupFromQuery(q));
    });
    // the service worker only in production builds: in development it would cache stale code
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    setSw('installing');
    navigator.serviceWorker.addEventListener('message', onWorkerMessage);
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        let all = false;
        try { all = localStorage.getItem(SAVED) === VERSION_TAG; } catch { /* private mode */ }
        if (all) return setSw('saved');
        // after the page has loaded, so the copy never competes with what the owner is reading
        const warm = () => reg.active?.postMessage({ type: 'warm', route: window.location.pathname, models: shedModels(), saveData: saveData() });
        if (document.readyState === 'complete') warm(); else window.addEventListener('load', warm, { once: true });
        // a worker that answers nothing still keeps pages as they are visited
        window.setTimeout(() => { if (swState === 'installing') setSw('ready'); }, 20000);
      })
      .catch((err) => { console.error('Offline cache unavailable:', err); setSw('none'); });
  }, []);
  return null;
}

const subOnline = (cb: () => void) => { window.addEventListener('online', cb); window.addEventListener('offline', cb); return () => { window.removeEventListener('online', cb); window.removeEventListener('offline', cb); }; };
const subSw = (cb: () => void) => { swListeners.add(cb); return () => { swListeners.delete(cb); }; };

export function NetStatus() {
  const { t } = useT();
  const F = useUi().fail;
  const online = useSyncExternalStore(subOnline, () => navigator.onLine, () => true);
  const sw = useSyncExternalStore(subSw, () => swState, () => 'none' as Sw);
  const text = !online ? t('net.offline')
    : sw === 'saved' ? F.savedAll
    : sw === 'saving' ? F.savingAll(swProgress[0], swProgress[1] || 31)
    : sw === 'ready' ? t('net.ready') : sw === 'installing' ? t('net.saving') : t('net.online');
  return (
    <span className={`sync${online ? '' : ' is-offline'}`} role="status">
      <Icon name="synced" />
      {text}
      {online && sw === 'ready' && <button type="button" className="btn-quiet sync-save" onClick={saveAllForOffline}>{F.saveAll}</button>}
    </span>
  );
}
