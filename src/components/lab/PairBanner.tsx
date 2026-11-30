'use client';
// On the phone: the strip that says this Live Lab is paired with a shed screen and is sending its
// cards there. The pairing arrives in the address (`/lab?pair=<id>.<key>`, from the screen's QR
// code); it is read when this module loads, before the setup bar rewrites the address.
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { getSender, type SendSnap } from '@/lib/pair/pair';
import { useLab } from '@/lib/lab/live';
import { Icon } from '@/components/shell/Icons';

const KEY = 'naadi-pair-code';
if (typeof window !== 'undefined') {
  const code = new URLSearchParams(window.location.search).get('pair');
  if (code) try { sessionStorage.setItem(KEY, code); } catch { /* private mode: pairing lasts this page only */ }
}

const OFF: SendSnap = { on: false, id: null, sent: 0, pending: 0, error: null, lastAt: null };

export function PairBanner() {
  const s = getSender();
  const subscribe = useCallback((cb: () => void) => s.subscribe(cb), [s]);
  const snap = useSyncExternalStore(subscribe, () => s.snap, () => OFF);
  const phase = useLab((x) => x.phase, 'idle');

  useEffect(() => {
    let code: string | null = null;
    try { code = sessionStorage.getItem(KEY); } catch { /* none */ }
    if (code) s.start(code);
  }, [s]);

  if (!snap.on && !snap.error) return null;
  const unpair = () => { try { sessionStorage.removeItem(KEY); } catch { /* none */ } s.stop(); };
  return (
    <div className={`region pair-banner${snap.error ? ' is-err' : ''}`} role="status">
      <Icon name="phone" />
      <p>
        {snap.on ? <><strong>Paired with a shed screen</strong> · code <span className="mono">{snap.id}</span> · </> : <strong>Not paired · </strong>}
        {snap.error ? snap.error
          : phase !== 'watching' ? 'Start the microphone and learn this machine’s normal; every card after that goes to the screen.'
          : `${snap.sent} ${snap.sent === 1 ? 'card' : 'cards'} sent${snap.pending ? `, ${snap.pending} waiting` : ''}. Only the holes, distance and state leave the phone.`}
      </p>
      <button type="button" className="btn-quiet" onClick={unpair}>Unpair</button>
    </div>
  );
}
