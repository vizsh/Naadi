'use client';
// On the shed screen: acts on what the paired phone asks for (docs/23 §6). Commands arrive from
// lib/pair/pair.ts as `naadi:remote` events, once each and only while fresh. The phone never
// writes to this screen's state: this screen selects, moves its own camera, puts its own
// stethoscope on, and seals an approval or undo into its own decision log with the phone named.
// A line at the foot of the screen says what was done and from where.
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { getFollower, REMOTE_EVENT, type RemoteCommand } from '@/lib/pair/pair';
import { askCamera } from '@/lib/pair/camera';
// loaded with the shell: keeps a `?pair=` code before the setup bar rewrites the address
import '@/lib/pair/code';
import { useNaadi } from '@/lib/store';
import { getModel } from '@/lib/model';
import { activeShed } from '@/lib/model/setup';
import type { CameraView } from '@/lib/model/sheds';
import { useUi } from '@/lib/ui-text';

const VIEWS: CameraView[] = ['shed', 'looms', 'utilities'];

export function RemoteHandler() {
  const router = useRouter();
  const path = usePathname();
  const R = useUi().remote;
  const [note, setNote] = useState<{ text: string; key: number } | null>(null);

  // a pairing made earlier in this browser session keeps following on every page
  useEffect(() => { getFollower().resume(); }, []);

  useEffect(() => {
    const toFloor = () => { if (path !== '/floor') router.push('/floor'); };
    const on = (e: Event) => {
      const c = (e as CustomEvent<RemoteCommand>).detail;
      const st = useNaadi.getState();
      const who = R.from(c.by.name, c.by.device);
      let text: string | null = null;
      if (c.type === 'select' && c.arg && getModel().byId[c.arg]) {
        st.select(c.arg);
        toFloor();
        text = R.did.select(getModel().byId[c.arg].name, who);
      } else if (c.type === 'camera' && VIEWS.includes(c.arg as CameraView)) {
        toFloor();
        askCamera(c.arg as CameraView);
        text = R.did.camera(activeShed().views[c.arg as CameraView].label, who);
      } else if (c.type === 'listen' && (c.arg === 'on' || c.arg === 'off')) {
        st.setListening(c.arg === 'on');
        if (c.arg === 'on') toFloor();
        text = R.did.listen(c.arg === 'on', who);
      } else if (c.type === 'approve' || c.type === 'undo') {
        const want = c.type === 'approve' ? 'approved' : 'open';
        if (!getModel().loom.rul) text = R.did.nothing(who);
        else if (st.decision === want) text = R.did.already(who);
        else {
          st.decide(want, c.by);
          text = c.type === 'approve' ? R.did.approve(who) : R.did.undo(who);
        }
      }
      if (text) setNote({ text, key: c.seq });
    };
    window.addEventListener(REMOTE_EVENT, on);
    return () => window.removeEventListener(REMOTE_EVENT, on);
  }, [path, router, R]);

  // the line stays 8 s, then goes (the decision log keeps the record)
  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(null), 8000);
    return () => window.clearTimeout(t);
  }, [note]);

  return <p className={`remote-note${note ? ' is-on' : ''}`} role="status" aria-live="polite">{note?.text ?? ''}</p>;
}
