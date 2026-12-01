'use client';
// Pair a phone: the floor's second device. The screen asks the server for a pairing, shows its QR
// code, and the phone that scans it opens the Live Lab already paired. The phone learns its
// machine's normal on the device and sends each card it punches; they arrive here over the server
// (a stream, or polling when a stream cannot be held) and the phone becomes the floor's live machine.
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { getFollower, pairLink } from '@/lib/pair/pair';
import { usePaired } from '@/lib/lab/live';
import { Icon } from '@/components/shell/Icons';
import { useUi } from '@/lib/ui-text';

export function PairPhone() {
  const status = usePaired((s) => s.status, 'idle' as const);
  const id = usePaired((s) => s.device?.id ?? null, null);
  const key = usePaired((s) => s.key, null);
  const n = usePaired((s) => s.cards.length, 0);
  const storage = usePaired((s) => s.storage, null);
  const link = usePaired((s) => s.link, null);
  const error = usePaired((s) => s.error, null);
  const [qr, setQr] = useState('');
  // a phone that stops sending (locked screen, no signal, battery) goes quiet rather than erroring;
  // after 15 s without a card the banner says so, and the cards it sent stay on the floor
  const lastAt = usePaired((s) => s.cards[s.cards.length - 1]?.at ?? 0, 0);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (status !== 'live') return;
    const t = window.setInterval(() => setNow(Date.now()), 3000);
    return () => window.clearInterval(t);
  }, [status]);
  const quiet = status === 'live' && now > 0 && lastAt > 0 && now - lastAt > 15000;
  const F = useUi().fail;
  const url = id && key && typeof window !== 'undefined' ? pairLink(window.location.origin, id, key) : '';

  useEffect(() => { getFollower().resume(); }, []);
  useEffect(() => {
    if (!url) return;
    let gone = false;
    // a bitmap at whole-module scale: an SVG of hairline paths can drop rows when scaled, and a
    // camera then fails to read it
    QRCode.toDataURL(url, { margin: 0, scale: 8, errorCorrectionLevel: 'M', color: { dark: '#17191C', light: '#F9FAF6' } }).then((s) => { if (!gone) setQr(s); }).catch(() => {});
    return () => { gone = true; };
  }, [url]);

  const f = getFollower();
  const P = useUi().pair;
  const local = typeof window !== 'undefined' && /^(localhost|127\.|\[::1\])/.test(window.location.hostname);

  if (status === 'live') return (
    <div className="pair pair-live" role="status">
      <Icon name="phone" />
      <p><strong>{P.live(id ?? '', n, link === 'stream' ? P.streaming : P.polling, storage === 'upstash' ? P.shared : P.kept)}</strong>{quiet && <span className="pair-quiet"> {F.phoneGone}</span>}</p>
      <button type="button" className="btn-quiet" onClick={() => f.stop()}>{P.unpair}</button>
    </div>
  );

  if (status === 'waiting' && id) return (
    <div className="pair pair-open">
      {/* eslint-disable-next-line @next/next/no-img-element -- a data URL made on the device; nothing to optimise */}
      <div className="pair-qr">{qr && <img src={qr} alt="QR code that pairs a phone with this screen" width={144} height={144} />}</div>
      <div className="pair-steps">
        <h3>{P.scanH}</h3>
        <ol>
          <li>{P.s1}</li>
          <li>{P.s2a}<b>{P.mic}</b>{P.s2b}<b>{P.learn}</b>{P.s2c}</li>
          <li>{P.s3}</li>
        </ol>
        <p className="pair-meta">
          {P.code} <b className="mono">{id}</b> · {storage === 'upstash' ? P.shared : P.memory} · {P.waiting}
          {local && <> · {P.local}</>}
        </p>
        <p className="pair-meta">{P.privacy}</p>
        <div className="pair-actions">
          <a className="btn-quiet" href={url} target="_blank" rel="noreferrer">{P.openHere}<Icon name="right" /></a>
          <button type="button" className="btn-quiet" onClick={() => f.stop()}>{P.cancel}</button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="pair">
      <Icon name="phone" />
      <p>
        <strong>{P.idleH}</strong> {P.idleP}
        {error && <span className="pair-err" role="alert"> {error}</span>}
      </p>
      <button type="button" className="btn" disabled={status === 'pairing'} onClick={() => void f.pair()}>{status === 'pairing' ? P.pairing : P.pairBtn}</button>
    </div>
  );
}
