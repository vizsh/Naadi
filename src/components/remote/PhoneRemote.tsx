'use client';
// On the paired phone: drive the shed screen (docs/23 §6). Each tap is a command to the screen's
// control channel; the phone changes nothing of its own. Approve shows the window and cost as the
// phone's own model works them out, and says plainly that the screen seals its own numbers.
import { useCallback, useSyncExternalStore } from 'react';
import { getSender, type ControlType, type SendSnap } from '@/lib/pair/pair';
import { getModel } from '@/lib/model';
import { costs } from '@/lib/model/decide';
import { inr } from '@/lib/model/core';
import { activeShed } from '@/lib/model/setup';
import type { CameraView } from '@/lib/model/sheds';
import { useNaadi } from '@/lib/store';
import { Icon } from '@/components/shell/Icons';
import { useUi } from '@/lib/ui-text';

const OFF: SendSnap = { on: false, id: null, sent: 0, pending: 0, error: null, lastAt: null };

export function PhoneRemote() {
  const s = getSender();
  const subscribe = useCallback((cb: () => void) => s.subscribe(cb), [s]);
  const snap = useSyncExternalStore(subscribe, () => s.snap, () => OFF);
  const scenario = useNaadi((x) => x.scenario);
  const R = useUi().remote;
  if (!snap.on) return null;
  const model = getModel();
  const L = model.loom;
  const best = L.rul ? costs(L.rul, scenario).best : null;
  const send = (type: ControlType, arg?: string) => { void s.send(type, arg); };
  const busy = snap.cmd?.state === 'sending';
  return (
    <section className="region remote" aria-labelledby="remote-h">
      <h2 id="remote-h">{R.h}</h2>
      <p className="sub">{R.sub}</p>
      <div className="remote-row">
        <h3>{R.machine}</h3>
        <div className="remote-btns">
          {model.machines.map((m) => <button key={m.id} type="button" className="btn-quiet" disabled={busy} onClick={() => send('select', m.id)}>{m.name}</button>)}
        </div>
      </div>
      <div className="remote-row">
        <h3>{R.camera}</h3>
        <div className="remote-btns">
          {(['shed', 'looms', 'utilities'] as CameraView[]).map((v) => <button key={v} type="button" className="btn-quiet" disabled={busy} onClick={() => send('camera', v)}>{activeShed().views[v].label}</button>)}
        </div>
      </div>
      <div className="remote-row">
        <h3>{R.listen}</h3>
        <div className="remote-btns">
          <button type="button" className="btn-quiet" disabled={busy} onClick={() => send('listen', 'on')}><Icon name="speaker" />{R.on}</button>
          <button type="button" className="btn-quiet" disabled={busy} onClick={() => send('listen', 'off')}>{R.off}</button>
        </div>
      </div>
      <div className="remote-row">
        <h3>{R.decide}</h3>
        {best ? (
          <>
            <p className="fine">{R.estimate(best.when, inr(best.E))}</p>
            <div className="remote-btns">
              <button type="button" className="btn primary" disabled={busy} onClick={() => send('approve')}>{R.approve}</button>
              <button type="button" className="btn" disabled={busy} onClick={() => send('undo')}>{R.undo}</button>
            </div>
          </>
        ) : <p className="fine">{R.none}</p>}
      </div>
      {snap.cmd && (
        <p className={`remote-state is-${snap.cmd.state}`} role="status">
          <span className="mono">{R.word[snap.cmd.type]}{snap.cmd.arg ? ` ${snap.cmd.arg}` : ''}</span> · {R.state[snap.cmd.state]}
        </p>
      )}
    </section>
  );
}
