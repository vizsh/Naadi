'use client';
// Audience mode, a phone (docs/34): the decision in one card and two big buttons. One vote per
// phone (a random id kept here), changeable until the host closes the vote.
import { useCallback, useEffect, useState } from 'react';
import { getModel } from '@/lib/model';
import { inr } from '@/lib/model/core';
import { heroName } from '@/lib/model/setup';
import { useNaadi } from '@/lib/store';
import { useUi } from '@/lib/ui-text';

type Choice = 'approve' | 'ignore';
type RoomPub = { id: string; open: boolean; result: 'approve' | 'ignore' | 'tie' | 'none' | null };
const VK = 'naadi-voter-v1';
function voterId() {
  let v = localStorage.getItem(VK);
  if (!v || !/^[a-f0-9]{32}$/.test(v)) {
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    v = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(VK, v);
  }
  return v;
}

export function VotePhone({ id }: { id: string }) {
  const T = useUi().aud;
  const lang = useNaadi((s) => s.lang);
  const [room, setRoom] = useState<RoomPub | null>(null);
  const [mine, setMine] = useState<Choice | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'gone' | 'error'>('loading');
  const [busy, setBusy] = useState(false);
  const m = getModel(), cost = m.cost, r = m.loom.rul;

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/rooms/${id}?voter=${voterId()}`, { cache: 'no-store' });
      if (res.status === 404) { setState('gone'); return; }
      if (!res.ok) throw new Error();
      const d = await res.json();
      setRoom(d.room); setMine(d.mine); setState('ok');
    } catch { setState((s) => (s === 'ok' ? s : 'error')); }
  }, [id]);
  useEffect(() => {
    const first = window.setTimeout(() => { void refresh(); }, 0);
    const t = window.setInterval(() => { void refresh(); }, 2000);
    return () => { window.clearTimeout(first); window.clearInterval(t); };
  }, [refresh]);

  const vote = async (c: Choice) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/rooms/${id}/vote`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ voter: voterId(), choice: c }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok) { setMine(d.mine); setRoom(d.room); }
      else if (res.status === 409 && d.room) setRoom(d.room);
      else if (res.status === 404) setState('gone');
    } catch { setState('error'); } finally { setBusy(false); }
  };
  const label = (c: Choice) => (c === 'approve' ? T.approveShort : T.ignoreShort);

  if (state === 'gone') return <main id="main" className="vote"><p className="vote-msg">{T.gone}</p></main>;
  if (state === 'loading') return <main id="main" className="vote"><p className="vote-msg" role="status">…</p></main>;
  return (
    <main id="main" className="vote">
      <p className="aud-kicker mono">NAADI · {T.title} · {id.toUpperCase()}</p>
      <h1>{T.question(heroName(lang), r ? r.p50.toFixed(0) : '—')}</h1>
      {state === 'error' && <p className="vote-msg">{T.error}</p>}
      {room && !room.open ? (
        <p className="vote-msg" role="status"><b>{room.result && room.result !== 'none' && room.result !== 'tie' ? T.chose(label(room.result)) : room.result ? T.result[room.result] : ''}</b><br />{T.closed}</p>
      ) : (
        <>
          <div className="vote-btns">
            <button type="button" className={`vote-btn is-approve${mine === 'approve' ? ' is-mine' : ''}`} aria-pressed={mine === 'approve'} disabled={busy} onClick={() => void vote('approve')}>
              <b>A · {T.approveShort}</b><span>{cost.best.when} · {inr(cost.best.E)}</span>
            </button>
            <button type="button" className={`vote-btn is-ignore${mine === 'ignore' ? ' is-mine' : ''}`} aria-pressed={mine === 'ignore'} disabled={busy} onClick={() => void vote('ignore')}>
              <b>B · {T.ignoreShort}</b><span>{T.ifFails(inr(cost.unplanned))}</span>
            </button>
          </div>
          {mine && <p className="vote-msg" role="status">{T.yourVote(label(mine))}</p>}
        </>
      )}
      <p className="fine">{T.honest}</p>
    </main>
  );
}
