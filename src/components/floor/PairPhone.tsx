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

export function PairPhone() {
  const status = usePaired((s) => s.status, 'idle' as const);
  const id = usePaired((s) => s.device?.id ?? null, null);
  const key = usePaired((s) => s.key, null);
  const n = usePaired((s) => s.cards.length, 0);
  const storage = usePaired((s) => s.storage, null);
  const link = usePaired((s) => s.link, null);
  const error = usePaired((s) => s.error, null);
  const [qr, setQr] = useState('');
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
  const local = typeof window !== 'undefined' && /^(localhost|127\.|\[::1\])/.test(window.location.hostname);

  if (status === 'live') return (
    <div className="pair pair-live" role="status">
      <Icon name="phone" />
      <p><strong>Paired phone {id}</strong> · {n} cards received · {link === 'stream' ? 'streaming' : 'polling every 2 s'} · {storage === 'upstash' ? 'shared store' : 'kept in this server’s memory'}</p>
      <button type="button" className="btn-quiet" onClick={() => f.stop()}>Unpair</button>
    </div>
  );

  if (status === 'waiting' && id) return (
    <div className="pair pair-open">
      {/* eslint-disable-next-line @next/next/no-img-element -- a data URL made on the device; nothing to optimise */}
      <div className="pair-qr">{qr && <img src={qr} alt="QR code that pairs a phone with this screen" width={144} height={144} />}</div>
      <div className="pair-steps">
        <h3>Scan with the phone you will hold to the machine</h3>
        <ol>
          <li>The phone opens the Live Lab, already paired with this screen.</li>
          <li>On the phone: <b>Use the microphone</b>, hold it against the running machine, then <b>Learn normal</b>.</li>
          <li>Its cards arrive here, one every two seconds, and it stands on the floor as the live machine.</li>
        </ol>
        <p className="pair-meta">
          Pairing code <b className="mono">{id}</b> · {storage === 'upstash' ? 'shared store' : 'this server’s memory'} · waiting for the first card
          {local && <> · on this PC the phone needs the PC’s network address, not localhost</>}
        </p>
        <p className="pair-meta">Only eight holes, a distance and a state leave the phone for each card. The sound stays on the phone.</p>
        <div className="pair-actions">
          <a className="btn-quiet" href={url} target="_blank" rel="noreferrer">Open the phone’s page here<Icon name="right" /></a>
          <button type="button" className="btn-quiet" onClick={() => f.stop()}>Cancel</button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="pair">
      <Icon name="phone" />
      <p>
        <strong>Put a phone at a real machine.</strong> Pair it and its cards arrive here over the server, from a second device, as you watch.
        {error && <span className="pair-err" role="alert"> {error}</span>}
      </p>
      <button type="button" className="btn" disabled={status === 'pairing'} onClick={() => void f.pair()}>{status === 'pairing' ? 'Pairing…' : 'Pair a phone'}</button>
    </div>
  );
}
