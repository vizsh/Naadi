'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { getModel } from '@/lib/model';
import { NOTE_K, workerNote } from '@/lib/model/decide';
import { CHANNELS } from '@/lib/model/shed';
import { useNaadi } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { Icon } from '@/components/shell/Icons';
import { Boundary } from '@/components/shell/Boundary';
import { CardRecord } from '@/components/record/CardRecord';
import { ShedTwin } from '@/components/twin/ShedTwin';
import { Readout } from './Readout';
import { LiveBand, LiveReadout } from './LiveBand';
import { useFeedKind } from '@/lib/lab/live';
import { PairPhone } from './PairPhone';
import { ScrubBar } from './ScrubBar';
import { DecisionPanel } from './DecisionPanel';
import { MachineGrid } from './MachineGrid';
import { DecisionDock } from './DecisionDock';
import { RecordDrawer } from './RecordDrawer';
import { useUi } from '@/lib/ui-text';

export function FloorView() {
  const model = getModel();
  const { index, selected, decision, rpm, setIndex, select } = useNaadi();
  const { t, st } = useT();
  const Fl = useUi().floor;
  const [table, setTable] = useState(false);
  const live = useFeedKind();
  const router = useRouter();
  // on a phone a row in the record opens that machine's case; on a desktop it selects it in the shed
  const pickRow = (id: string) => { if (window.matchMedia('(max-width: 720px)').matches && model.byId[id]) router.push(`/machine/${id}`); else select(id); };
  const m = model.byId[selected] ?? model.loom;
  const D = useUi().drawer;
  const Li = useUi().listen;
  const listening = useNaadi((s) => s.listening);
  // while listening, the record marks when NAADI heard the change and when the worker did
  const marks = listening && model.loom.ph ? [{ k: model.loom.ph.alarm, label: Li.naadi(model.loom.ph.alarm + 1) }, { k: NOTE_K, label: Li.worker(workerNote().who, NOTE_K + 1), note: true }] : undefined;
  const states = model.machines.map((x) => x.cards[Math.min(index, x.cards.length - 1)]?.state ?? x.now.state);
  const summary = D.summary(model.machines.length, states.filter((s) => s === 'act').length, states.filter((s) => s === 'watch').length, Math.min(index, model.machines[0].cards.length - 1) + 1);
  return (
    <section className="view-floor" aria-labelledby="h-cards">
      <h1 className="sr-only">{t('nav.floor')}</h1>
      <div className="floor-main">
        {/* first on a phone (the record above the shed); a drawer over the shed on a desktop */}
      <RecordDrawer summary={summary}>
      <div className="region cards">
        <div className="region-head">
          <div>
            <h2 id="h-cards">{t('h.cards')}</h2>
            <p className="sub">{t('h.cards.sub')}</p>
          </div>
          <ul className="legend" aria-label="Legend">
            <li><svg className="sw" viewBox="0 0 10 10"><rect width="10" height="10" fill="#E2E6DD" /></svg>Normal card</li>
            <li><svg className="sw" viewBox="0 0 10 10"><rect width="10" height="10" fill="#E2E6DD" /><circle cx="5" cy="5" r="2.6" fill="#17191C" /></svg>{Fl.hole}</li>
            <li><svg className="sw" viewBox="0 0 10 10"><rect width="10" height="10" fill="var(--watch)" /></svg>Watch</li>
            <li><svg className="sw" viewBox="0 0 10 10"><rect width="10" height="10" fill="var(--act)" /></svg>Act</li>
            <li><svg className="sw" viewBox="0 0 10 10"><defs><pattern id="lg-h" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="3" fill="#E9ECE4" /><path d="M0 0v3" stroke="#9BA19A" strokeWidth="1" /></pattern></defs><rect width="10" height="10" fill="url(#lg-h)" /></svg>Machine off</li>
            <li><svg className="sw" viewBox="0 0 10 10"><rect x=".5" y=".5" width="9" height="9" fill="none" stroke="rgba(23,25,28,.4)" strokeDasharray="2 2" /></svg>Not yet punched</li>
          </ul>
          <button type="button" className="btn-quiet" aria-expanded={table} onClick={() => setTable(!table)}><Icon name="table" />Table</button>
        </div>
        <CardRecord machines={model.machines} index={index} selected={selected} approved={decision === 'approved'} rul={model.loom.rul} onSelect={pickRow} />
        {live && <LiveBand kind={live} selected={selected === 'LAB'} onSelect={() => select('LAB')} />}
        <PairPhone />
        {table && (
          <div className="table-wrap">
            <table>
              <caption className="sr-only">{Fl.caption}</caption>
              <thead><tr><th>Machine</th><th>Now</th><th>Holes, last 4 cards</th><th className="num">Degradation</th><th>Reading</th></tr></thead>
              <tbody>
                {model.machines.map((x) => {
                  const recent = [...new Set(x.cards.slice(-4).flatMap((c) => CHANNELS.filter((_, i) => c.holes[i]).map((ch) => ch.short)))];
                  return (
                    <tr key={x.id}>
                      <td>{x.name}</td><td>{st(x.now.state)}</td><td>{recent.length ? recent.join(', ') : 'None'}</td>
                      <td className="num">{x.now.dS.toFixed(3)}</td><td>{x.prof ? x.prof.label : 'Inside its normal'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </RecordDrawer>
        <Boundary name="Shed twin">
        <ShedTwin machines={model.machines} index={index} selected={selected} shaftHz={(rpm ?? model.measuredRpm) / 60} onSelect={select} live={live}>
          {live && selected === 'LAB' ? <LiveReadout kind={live} /> : <Readout m={m} index={index} />}
          <ScrubBar machines={model.machines} index={index} onIndex={setIndex} marks={marks} />
        </ShedTwin>
        </Boundary>
      </div>
      <div className="floor-grid">
        <MachineGrid machines={model.machines} index={index} selected={selected} onSelect={select} />
      </div>
      <DecisionPanel model={model} />
      <DecisionDock model={model} watch=".decision .actions" />
    </section>
  );
}
