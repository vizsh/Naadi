'use client';
// A machine's passport: one A5 page to print and tape on the machine itself. Its nameplate,
// motor and bearing, the fortnight's card record in miniature, where it stands now and what the
// forecast says, the repairs recorded on this device, the decision log's last seal with its
// check, and a QR code back to its case file with this setup. In the owner's language; demo data
// says so, as everywhere else in NAADI.
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { getModel } from '@/lib/model';
import { CHANNELS } from '@/lib/model/shed';
import { inr } from '@/lib/model/core';
import { defectFactors } from '@/lib/model/physics';
import { activeBearing, activeShed, heroId, setupToQuery } from '@/lib/model/setup';
import { verify } from '@/lib/ledger';
import { useNaadi } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { useUi } from '@/lib/ui-text';
import { Icon, StatusIcon } from '@/components/shell/Icons';

const FILL = { normal: '#E2E6DD', watch: 'var(--watch)', act: 'var(--act)', off: '#CDD1CA' } as const;

export function Passport({ id }: { id: string }) {
  const model = getModel();
  const m = model.byId[id];
  const P = useUi().passport;
  const { t, st, lang } = useT();
  const setup = useNaadi((s) => s.setup);
  const log = useNaadi((s) => s.log);
  const repairs = useNaadi((s) => s.repairs);
  const [qr, setQr] = useState('');
  const shed = activeShed();
  const hero = id === heroId();
  const qs = setupToQuery(setup);
  const url = typeof window === 'undefined' ? '' : `${window.location.origin}/machine/${id}${qs ? `?${qs}` : ''}`;
  useEffect(() => {
    if (!url) return;
    let gone = false;
    QRCode.toDataURL(url, { margin: 0, scale: 6, errorCorrectionLevel: 'M', color: { dark: '#17191C', light: '#FFFFFF' } }).then((d) => { if (!gone) setQr(d); }).catch(() => {});
    return () => { gone = true; };
  }, [url]);
  const check = useMemo(() => verify(log), [log]);
  const mine = repairs.filter((r) => r.machine === id && r.shed === setup.shed);
  const decided = log.filter((e) => e.machine === id).length;
  const tip = log.length ? log[log.length - 1].hash : undefined;

  if (!m) return (
    <section className="region passport-missing">
      <h1>{P.title}</h1>
      <p className="sub">{id}</p>
      <Link className="link" href={`/machine/${id}`}>{P.back}<Icon name="right" /></Link>
    </section>
  );

  const date = (iso: string) => new Date(iso).toLocaleDateString(lang === 'en' ? 'en-IN' : lang === 'hi' ? 'hi-IN' : 'mr-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const r = m.rul;
  const n = m.cards.length;
  const cw = 7, ch = 6, top = 10;
  return (
    <article className="passport" aria-labelledby="pp-title">
      <div className="passport-tools">
        <Link className="link" href={`/machine/${id}`}><Icon name="left" />{P.back}</Link>
        <button type="button" className="btn primary" onClick={() => window.print()}><Icon name="table" />{P.print}</button>
      </div>
      <div className="passport-sheet">
        <header className="pp-head">
          <div>
            <p className="pp-kicker"><span lang="hi" className="deva">नाडी</span> NAADI · {P.title}</p>
            <h1 id="pp-title">{m.name} <span className="mono">{m.id}</span></h1>
            <p className="pp-plate">{m.nameplate}</p>
          </div>
          {qr && (
            <figure className="pp-qr" data-url={url}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a data URL made here; nothing to optimise */}
              <img src={qr} alt={P.scan} width={96} height={96} />
              <figcaption>{P.scan}</figcaption>
            </figure>
          )}
        </header>
        <dl className="pp-facts">
          <div><dt>{P.place}</dt><dd>{shed.label} · {shed.place}</dd></div>
          <div><dt>{P.motor}</dt><dd>{shed.motor}</dd></div>
          {hero && <div><dt>{P.de}</dt><dd className="mono">{activeBearing().name}</dd></div>}
          {hero && <div><dt>{P.nde}</dt><dd className="mono">{shed.bearing.nde}</dd></div>}
          {hero && <div><dt>{P.bpfo}</dt><dd className="mono">BPFO {(defectFactors().BPFO * model.measuredRpm / 60).toFixed(1)} Hz · {model.measuredRpm.toLocaleString('en-IN')} rpm</dd></div>}
        </dl>
        <section className="pp-record" aria-label={P.record(n)}>
          <h2>{P.record(n)}</h2>
          <svg viewBox={`0 0 ${n * cw} ${top + CHANNELS.length * ch + 2}`} role="img" aria-label={P.record(n)}>
            {m.cards.map((c, k) => (
              <g key={k}>
                <rect x={k * cw} y={0} width={cw - 1} height={top - 3} fill={c.off ? FILL.off : FILL[c.state]} />
                {CHANNELS.map((_, i) => (c.off ? null : c.holes[i]
                  ? <circle key={i} cx={k * cw + (cw - 1) / 2} cy={top + i * ch + ch / 2} r={1.9} fill="#17191C" />
                  : <rect key={i} x={k * cw + 1.5} y={top + i * ch + 1.5} width={cw - 4} height={ch - 3} fill="#E9ECE4" />))}
              </g>
            ))}
          </svg>
        </section>
        <section className="pp-now">
          <h2><StatusIcon state={m.now.state} /> {P.now}: {st(m.now.state)}</h2>
          {m.prof && r ? (
            <>
              <p><b>{m.prof.label}</b> · {m.prof.rule}</p>
              <p className="pp-num">{P.forecast(r.p10.toFixed(1), r.p50.toFixed(1), r.p90.toFixed(1))}</p>
              {hero && !model.quiet && <p>{P.best(model.cost.best.when, inr(model.cost.best.E))}</p>}
            </>
          ) : m.prof ? <p><b>{m.prof.label}</b> · {m.prof.rule} · {m.prof.action}</p> : <p>{P.inside}</p>}
        </section>
        <section className="pp-repairs">
          <h2>{P.repairs}</h2>
          {mine.length ? <ul>{mine.slice(-4).reverse().map((x) => <li key={x.at}>{P.repair(date(x.at), x.job, x.found, x.minutes)}{x.hash && <span className="mono"> · #{x.hash.slice(0, 8)}</span>}</li>)}</ul> : <p>{P.noRepairs}</p>}
        </section>
        <section className="pp-log">
          <h2>{P.log}</h2>
          {log.length ? (
            <p><Icon name={check.ok ? 'check' : 'stop'} /> {check.ok ? P.logOk(check.sealed) : P.logBroken}{decided ? ` · ${m.name}: ${decided}` : ''}{tip && <> · {P.tip} <span className="mono">#{tip.slice(0, 12)}</span></>}</p>
          ) : <p>{P.logEmpty}</p>}
        </section>
        <footer className="pp-foot"><span className="tag-demo">{t('demo')}</span> {P.demo}</footer>
      </div>
    </article>
  );
}
