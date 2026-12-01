'use client';
// The landing page: a fortnight in one scroll. Loom 03's punched-card record is pinned on the
// left, a row per six hours beside its degradation trace; scrolling fills it in row by row, and each chapter on the right is
// computed as of the card under the head: the card itself, learning normal, the change caught,
// the spectrum, the forecast, the ranked causes, the rupees, the agents and the owner.
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { getModel } from '@/lib/model';
import { CHANNELS, REPAIR_CARD } from '@/lib/model/shed';
import { N_PAST, cardLabel, gauss, inr, mulberry32, pct } from '@/lib/model/core';
import { asOf, evidenceAt, postAt, spectrumAt } from '@/lib/model/replay';
import { defectFactors } from '@/lib/model/physics';
import { activeFault, activeShed, heroName } from '@/lib/model/setup';
import { planRun } from '@/lib/agents/pipeline';
import { useMounted } from '@/lib/hooks';
import { useNaadi } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { useUi } from '@/lib/ui-text';
import { Icon, StatusIcon } from '@/components/shell/Icons';
import { RecordColumn } from './RecordColumn';
import { ChannelChain } from '@/components/case/ChannelChain';
import { WearForecast } from '@/components/case/WearForecast';
import { Spectrum } from '@/components/case/Spectrum';
import { Posterior } from '@/components/decide/Posterior';
import { EvidenceList } from '@/components/decide/EvidenceList';
import { CostWindows } from '@/components/decide/CostWindows';
import { DecisionActions } from '@/components/decide/DecisionActions';

const PAINT = { normal: '#6E7B86', watch: '#D99A00', act: '#C8372A', off: '#CDD1CA' } as const;
/** Chapters and the cards they span (0-based); scrolling through a chapter feeds those cards. */
const CHAPTERS = [
  { id: 'start', k: [N_PAST - 1, N_PAST - 1] },
  { id: 'card', k: [0, 9] },
  { id: 'normal', k: [9, 17] },
  { id: 'caught', k: [17, 25] },
  { id: 'spall', k: [25, 34] },
  { id: 'forecast', k: [34, 48] },
  { id: 'why', k: [48, 53] },
  { id: 'rupees', k: [53, 55] },
  { id: 'agents', k: [55, REPAIR_CARD] },
] as const;

export function Overview() {
  const model = getModel();
  const { loom, cost } = model;
  const { t } = useT();
  const fault = activeFault();
  const shed = activeShed();
  const S = useUi().story;
  const healthy = model.machines.filter((m) => !m.prof).length;
  const decision = useNaadi((s) => s.decision);
  const [k, setK] = useState(N_PAST - 1);
  const story = useRef<HTMLDivElement>(null);

  // scroll feeds the chain: the chapter crossing the reading line sets the card
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const line = window.innerHeight * 0.45;
      const secs = story.current?.querySelectorAll<HTMLElement>('[data-k0]') ?? [];
      // above the first chapter the record shows the whole fortnight, not an empty card 1
      let next = N_PAST - 1;
      for (const s of secs) {
        const r = s.getBoundingClientRect();
        const k0 = Number(s.dataset.k0), k1 = Number(s.dataset.k1);
        if (r.top <= line) next = r.bottom <= line ? k1 : Math.round(k0 + ((line - r.top) / r.height) * (k1 - k0));
      }
      setK(next);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(read); };
    read();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); cancelAnimationFrame(raf); };
  }, []);

  const kk = Math.min(k, N_PAST - 1);
  const at = asOf(loom, kk);

  return (
    <>
    <h1 className="sr-only">{t('nav.story')}</h1>
    <div className="story" ref={story}>
      <div className="story-reader">
        <RecordColumn m={loom} k={k} approved={decision === 'approved'} />
      </div>

      <div className="story-chapters">

        <Chapter ch={1} title={S.c1} lede={S.c1l(shed.noun)}>
          <BigCard k={kk} />
        </Chapter>

        <Chapter ch={2} title={S.c2} lede={S.c2l(shed.noun)}>
          <div className="story-two">
            <LearnNormalFigure />
            <p className="sub">{S.tail(healthy, model.machines.filter((m) => !m.prof).map((m) => m.cards.reduce((s, c) => s + c.n, 0)).join(', '))}</p>
          </div>
        </Chapter>

        {model.quiet ? (
          <>
            <Chapter ch={3} k={[17, 40]} title={S.q3} lede={S.q3l(heroName())}>
              <ChannelChain m={loom} approved={false} at={at} />
            </Chapter>
            <Chapter ch={4} k={[40, 55]} title={S.q4} lede={S.q4l(heroName(), loom.cards.reduce((n, c) => n + c.n, 0))}>
              <ul className="watchlist">
                {Object.keys(shed.others).map((id) => model.byId[id]).filter(Boolean).map((m) => (
                  <li key={m.id}>
                    <StatusIcon state={m.now.state} />
                    <Link href={`/machine/${m.id}`}>{m.name}</Link>
                    <p>{m.prof ? `${m.prof.label}, ${Math.round((m.prof.p ?? 0) * 100)}% · ${m.prof.rule}. ${m.prof.action}` : S.inside}</p>
                  </li>
                ))}
              </ul>
              <p className="fine">{S.chooseFault}</p>
            </Chapter>
          </>
        ) : (
          <>
            <Chapter ch={3} title={S.c3(loom.ph!.onset + 1, loom.ph!.alarm + 1)} lede={S.c3l}>
          <ChannelChain m={loom} approved={decision === 'approved'} at={at} />
            </Chapter>

            <Chapter ch={4} title={S.c4(!!fault.bearing)} lede={S.c4l(fault.why, fault.family === 'bpfo' ? (defectFactors().BPFO * model.measuredRpm / 60).toFixed(1) : '', shed.noun)}>
          <Spectrum spec={spectrumAt(loom, kk)} rpm={model.measuredRpm} callout={kk >= 24} />
            </Chapter>

            <Chapter ch={5} title={S.c5(kk + 1, at.rul ? at.rul.p50.toFixed(1) : null)} lede={S.c5l(shed.noun)}>
          <WearForecast m={loom} at={at} />
            </Chapter>

            <Chapter ch={6} title={S.c6} lede={S.c6l}>
          <div className="story-two">
            <Posterior rows={postAt(loom, kk)} limit={4} />
            <EvidenceList items={evidenceAt(loom, kk)} ids={evidenceAt(loom, kk).map((e) => e.id)} compact />
          </div>
            </Chapter>

            <Chapter ch={7} title={S.c7(!!fault.bearing)} lede={S.c7l(!!fault.bearing, shed.noun)}>
          <div className="story-two">
            <div className="receipts receipts--tight">
              <div className="receipt">
                <p className="receipt-title">{S.toFail}</p>
                <dl>
                  <dt>{S.lostH(inr(cost.perH))}</dt><dd>{inr(cost.parts.downtime)}</dd>
                  <dt>{S.rush}</dt><dd>{inr(cost.parts.part)}</dd>
                  <dt>{S.callout}</dt><dd>{inr(cost.parts.callout)}</dd>
                  <dt>{S.damage}</dt><dd>{inr(cost.parts.secondary)}</dd>
                </dl>
                <p className="receipt-total"><span>{S.breakdown}</span><b>{inr(cost.unplanned)}</b></p>
              </div>
              <div className="receipt receipt--good">
                <p className="receipt-title">{S.fixed}</p>
                <dl>
                  <dt>{fault.part[0].toUpperCase() + fault.part.slice(1)}</dt><dd>{inr(fault.price)}</dd>
                  <dt>{S.tech}</dt><dd>{inr(fault.labour)}</dd>
                  <dt>{S.idle}</dt><dd>₹0</dd>
                </dl>
                <p className="receipt-total"><span>{S.planned}</span><b>{inr(cost.best.E)}</b></p>
              </div>
            </div>
            <div><CostWindows cost={cost} compact /><p className="fine">{S.chance(pct(cost.best.F))}</p></div>
          </div>
            </Chapter>

            <Chapter ch={8} title={S.c8} lede={S.c8l}>
          <AgentStrip />
          <div className="story-decide">
            <DecisionActions cost={cost} showFine={false} />
            <Link className="link" href="/agents">{S.watchAgents}<Icon name="right" /></Link>
          </div>
            </Chapter>

          </>
        )}

        <section className="story-end" aria-label={S.ways}>
          <Link href="/floor" className="region door door--shed">
            <h2>{S.shed}</h2>
            <p className="sub">{S.shedSub(model.machines.length)}</p>
            <MiniRecord />
            <span className="link">{S.openShed}<Icon name="right" /></span>
          </Link>
          <div className="region door">
            <h2>{S.fan}</h2>
            <p className="sub">{S.fanSub}</p>
            <PhoneLink />
            <Link className="link" href="/lab">{S.labHere}<Icon name="right" /></Link>
          </div>
          <Link href="/model" className="region door">
            <h2>{S.trust}</h2>
            <p className="sub">{S.trustSub}</p>
            <span className="link">{S.readCard}<Icon name="right" /></span>
          </Link>
          <footer className="foot">
            <p>{S.foot} <a className="link" href="https://github.com/vizsh/Naadi"><Icon name="github" />{S.code}</a></p>
          </footer>
        </section>
      </div>
    </div>
  </>
  );
}

function Chapter({ ch, k, title, lede, children }: { ch: number; k?: readonly [number, number]; title: string; lede: string; children: React.ReactNode }) {
  const c = k ? { k } : CHAPTERS[ch];
  return (
    <section className="story-ch region" data-k0={c.k[0]} data-k1={c.k[1]} aria-label={title}>
      <h2>{title}</h2>
      <p className="sub">{lede}</p>
      <div className="story-fig">{children}</div>
    </section>
  );
}

/** The card under the head, large, with its eight positions named. */
function BigCard({ k }: { k: number }) {
  const { st } = useT();
  const S = useUi().story;
  const c = getModel().loom.cards[k];
  const fill = c.off ? PAINT.off : PAINT[c.state];
  return (
    <figure className="big-card">
      <svg viewBox="0 0 640 170" role="img" aria-label={`Card ${k + 1}: ${c.off ? 'machine off' : CHANNELS.filter((_, i) => c.holes[i]).map((x) => x.short).join(', ') || 'no holes'}`}>
        <rect x="10" y="20" width="620" height="74" fill={fill} />
        {CHANNELS.map((ch, j) => {
          const x = 52 + j * 76;
          return (
            <g key={ch.id}>
              {c.holes[j] ? <circle cx={x} cy="57" r="13" fill="#17191C" /> : <circle cx={x} cy="57" r="13" fill="none" stroke="#F9FAF6" strokeOpacity=".55" strokeDasharray="3 3" />}
              <text x={x} y="122" className="t-row" textAnchor="middle">{ch.short}</text>
              <text x={x} y="140" className="t-cap" textAnchor="middle">{c.holes[j] ? S.left : S.normal}</text>
            </g>
          );
        })}
      </svg>
      <figcaption><StatusIcon state={c.off ? 'off' : c.state} /> <b>{S.card(k + 1)}</b> · {cardLabel(k)} · {c.off ? S.off : `${st(c.state)}, ${S.degr} ${c.dS.toFixed(3)}`}</figcaption>
    </figure>
  );
}

function LearnNormalFigure() {
  const S = useUi().story;
  const pts = useMemo(() => {
    const r = mulberry32(5);
    return Array.from({ length: 90 }, () => { const a = gauss(r), b = gauss(r); return [a * 1.0 + b * 0.35, b * 0.62]; });
  }, []);
  const X = (v: number) => Math.round((150 + v * 40) * 100) / 100, Y = (v: number) => Math.round((96 - v * 40) * 100) / 100;
  return (
    <svg viewBox="0 0 300 190" className="step-fig step-fig--lg" role="img" aria-label="Normal readings form an ellipse; one reading falls outside and punches a hole">
      <ellipse cx={X(0)} cy={Y(0)} rx={2.9 * 40} ry={1.75 * 40} fill="none" stroke="#17191C" strokeDasharray="4 3" transform={`rotate(-12 ${X(0)} ${Y(0)})`} />
      {pts.map(([a, b], i) => <circle key={i} cx={X(a)} cy={Y(b)} r="2.6" fill="#6E7B86" />)}
      <circle cx={X(2.75)} cy={Y(1.8)} r="6" fill="#17191C" />
      <text x={X(2.75) - 10} y={Y(1.8) - 10} className="t-cap" textAnchor="end">{S.outside}</text>
    </svg>
  );
}

/** The run's ten calls as a strip of marks, gates last. */
function AgentStrip() {
  const model = getModel();
  const { scenario, useNote, decision } = useNaadi();
  const steps = planRun(model, { scenario, useNote, decision }).steps;
  return (
    <ol className="agent-strip">
      {steps.map((s, i) => (
        <li key={s.id + i} className={s.kind === 'gate' ? 'is-gate' : s.kind === 'human' ? 'is-human' : ''}>
          <b className="mono">{s.at.slice(3)}</b>
          <span>{s.agent}</span>
          <code>{s.call.split('(')[0].split(' ·')[0]}</code>
        </li>
      ))}
    </ol>
  );
}

function PhoneLink() {
  const mounted = useMounted();
  const [svg, setSvg] = useState<string>('');
  useEffect(() => {
    if (!mounted) return;
    QRCode.toString(`${window.location.origin}/lab`, { type: 'svg', margin: 0, color: { dark: '#17191C', light: '#F9FAF6' } }).then(setSvg).catch(() => {});
  }, [mounted]);
  return <div className="qr" aria-label="QR code that opens the Live Lab on a phone" dangerouslySetInnerHTML={{ __html: svg }} />;
}

function MiniRecord() {
  const { machines } = getModel();
  const from = N_PAST - 28;
  return (
    <svg viewBox={`0 0 ${28 * 9} ${machines.length * 10}`} className="mini-record" role="img" aria-label={`Seven days of cards for all ${machines.length} machines`}>
      {machines.map((m, i) => m.cards.slice(from).map((c, j) => (
        <g key={m.id + j}>
          <rect x={j * 9} y={i * 10} width="7" height="7" fill={c.off ? '#E9ECE4' : c.state === 'normal' ? '#E2E6DD' : PAINT[c.state]} />
          {c.n > 0 && !c.off && <circle cx={j * 9 + 3.5} cy={i * 10 + 3.5} r={c.n > 3 ? 2.4 : 1.6} fill="#17191C" />}
        </g>
      )))}
    </svg>
  );
}
