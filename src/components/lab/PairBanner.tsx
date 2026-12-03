'use client';
// On the phone: the strip that says this Live Lab is paired with a shed screen and is sending its
// cards there. The pairing arrives in the address (`/lab?pair=<id>.<key>`, from the screen's QR
// code); lib/pair/code.ts keeps it for the browser session.
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { getSender, type SendSnap } from '@/lib/pair/pair';
import { forgetPairCode, pairCode } from '@/lib/pair/code';
import { useLab } from '@/lib/lab/live';
import { Icon } from '@/components/shell/Icons';
import { useUi } from '@/lib/ui-text';


const OFF: SendSnap = { on: false, id: null, sent: 0, pending: 0, error: null, lastAt: null };

export function PairBanner() {
  const s = getSender();
  const subscribe = useCallback((cb: () => void) => s.subscribe(cb), [s]);
  const snap = useSyncExternalStore(subscribe, () => s.snap, () => OFF);
  const phase = useLab((x) => x.phase, 'idle');
  const P = useUi().pair;

  useEffect(() => {
    const code = pairCode();
    if (code) s.start(code);
  }, [s]);

  if (!snap.on && !snap.error) return null;
  const unpair = () => { forgetPairCode(); s.stop(); };
  return (
    <div className={`region pair-banner${snap.error ? ' is-err' : ''}`} role="status">
      <Icon name="phone" />
      <p>
        {snap.on ? <><strong>{P.banner}</strong> · {P.bannerCode} <span className="mono">{snap.id}</span> · </> : <strong>Not paired · </strong>}
        {snap.error ? snap.error
          : phase !== 'watching' ? P.bannerWait
          : P.bannerSent(snap.sent, snap.pending)}
      </p>
      <button type="button" className="btn-quiet" onClick={unpair}>{P.unpair}</button>
    </div>
  );
}
