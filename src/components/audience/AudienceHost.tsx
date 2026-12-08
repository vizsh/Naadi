'use client';
// Audience mode, the big screen (docs/34): a room with a QR code, the live tally as phones vote,
// then the vote closes and the fortnight plays out the way the room chose (the /film scenes).
import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { FilmStage } from '@/components/film/FilmStage';
import { getModel } from '@/lib/model';
import { inr } from '@/lib/model/core';
import { heroName } from '@/lib/model/setup';
import { useNaadi } from '@/lib/store';
import { useUi } from '@/lib/ui-text';

type RoomPub = { id: string; open: boolean; round: number; result: 'approve' | 'ignore' | 'tie' | 'none' | null };
type Tally = { approve: number; ignore: number; total: number };
const SS = 'naadi-room-v1';

export function AudienceHost() {
  const T = useUi().aud;
  const lang = useNaadi((s) => s.lang);
  const [room, setRoom] = useState<RoomPub | null>(null);
  const [key, setKey] = useState<string | null>(null);
  const [tally, setTally] = useState<Tally>({ approve: 0, ignore: 0, total: 0 });
  const [qr, setQr] = useState<string | null>(null);
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [memory, setMemory] = useState(false);
  const m = getModel(), cost = m.cost, r = m.loom.rul;

  const start = useCallback(async () => {
    setErr(false);
    try {
      const saved = JSON.parse(sessionStorage.getItem(SS) ?? 'null') as { id: string; key: string } | null;
      if (saved) {
        const res = await fetch(`/api/v1/rooms/${saved.id}`, { cache: 'no-store' });
        if (res.ok) { const d = await res.json(); setRoom(d.room); setTally(d.tally); setKey(saved.key); return; }
      }
      const res = await fetch('/api/v1/rooms', { method: 'POST' });
      if (!res.ok) throw new Error(String(res.status));
      const d = await res.json();
      sessionStorage.setItem(SS, JSON.stringify({ id: d.room.id, key: d.key }));
      setRoom(d.room); setTally(d.tally); setKey(d.key); setMemory(d.storage === 'memory');
    } catch { setErr(true); }
  }, []);
  useEffect(() => { const id = window.setTimeout(() => { void start(); }, 0); return () => window.clearTimeout(id); }, [start]);

  const url = room ? `${typeof window !== 'undefined' ? window.location.origin : ''}/vote/${room.id}` : '';
  useEffect(() => {
    if (!url) return;
    let gone = false;
    QRCode.toDataURL(url, { margin: 1, width: 420, color: { dark: '#17191C', light: '#F9FAF6' } }).then((d) => { if (!gone) setQr(d); });
    return () => { gone = true; };
  }, [url]);
  // the tally, every 1.5 s while the vote is open
  useEffect(() => {
    if (!room?.open) return;
    const id = window.setInterval(async () => {
      try { const res = await fetch(`/api/v1/rooms/${room.id}`, { cache: 'no-store' }); if (res.ok) { const d = await res.json(); setTally(d.tally); } } catch { /* next tick */ }
    }, 1500);
    return () => window.clearInterval(id);
  }, [room?.id, room?.open]);

  const act = async (what: 'close' | 'reopen') => {
    if (!room || !key) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/rooms/${room.id}/${what}`, { method: 'POST', headers: { authorization: `Bearer ${key}` } });
      if (res.ok) { const d = await res.json(); setRoom(d.room); setTally(d.tally); } else setErr(true);
    } catch { setErr(true); } finally { setBusy(false); }
  };

  if (err && !room) return <main id="main" className="aud aud-msg"><p>{T.error}</p><button type="button" className="btn" onClick={() => void start()}>{T.retry}</button></main>;
  if (!room) return <main id="main" className="aud aud-msg"><p role="status">{T.opening}</p></main>;
  if (!room.open && room.result) {
    const only = room.result === 'approve' ? 'with' : room.result === 'ignore' ? 'without' : null;
    return (
      <main id="main" className="aud aud-played">
        <div className="aud-result" role="status">
          <b>{T.result[room.result]}</b> <span className="mono">{T.approveShort} {tally.approve} · {T.ignoreShort} {tally.ignore}</span>
          <button type="button" className="btn" disabled={busy} onClick={() => void act('reopen')}>{T.newRound}</button>
        </div>
        <FilmStage key={`${room.id}-${room.round}`} scene="" only={only} loop={false} query="" />
      </main>
    );
  }
  const pct = (n: number) => (tally.total ? Math.round((n / tally.total) * 100) : 0);
  return (
    <main id="main" className="aud">
      <div className="aud-left">
        <p className="aud-kicker mono">NAADI · {T.title}</p>
        <h1>{T.question(heroName(lang), r ? r.p50.toFixed(0) : '—')}</h1>
        <ul className="aud-opts">
          <li><b>A</b> {T.approve(cost.best.when, inr(cost.best.E))}</li>
          <li><b>B</b> {T.ignore(inr(cost.unplanned))}</li>
        </ul>
        <div className="aud-bars" aria-live="polite">
          {([['approve', T.approveShort], ['ignore', T.ignoreShort]] as const).map(([k, label]) => (
            <div key={k} className={`aud-bar is-${k}`}>
              <span>{label}</span>
              <span className="aud-track"><i style={{ width: `${pct(tally[k])}%` }} /></span>
              <span className="mono">{tally[k]}</span>
            </div>
          ))}
          <p className="mono aud-total"><span className="aud-dot" aria-hidden="true" /> {T.live} · {tally.total ? T.votes(tally.total) : T.waiting}</p>
        </div>
        <button type="button" className="btn primary aud-close" disabled={busy} onClick={() => void act('close')}>{T.close}</button>
        {memory && <p className="aud-warn">{T.memory}</p>}
        <p className="fine">{T.honest}</p>
      </div>
      <div className="aud-right">
        <p className="aud-scan">{T.scan}</p>
        {qr && <img src={qr} alt={T.scan} width={420} height={420} className="aud-qr" />}
        <p className="aud-url mono">{T.or(url.replace(/^https?:\/\//, ''))}</p>
        <p className="aud-code"><span>{T.code}</span> <b className="mono">{room.id.toUpperCase()}</b></p>
      </div>
    </main>
  );
}
