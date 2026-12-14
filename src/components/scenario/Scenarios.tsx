'use client';
// The scenarios page: three days in three small factories, each played by the real app with a
// narrator, word-by-word captions and the transparency rail. The figures on each slate are the
// model's own for that scenario's setup, computed here as the page renders, never typed in.
import { useMemo } from 'react';
import { SCENARIOS, SCEN_IDS, scenarioFacts, type ScenId } from '@/lib/demo/scenarios';
import { inr } from '@/lib/model/core';
import { FAULTS, KIT, ORDERS, POWER_LABEL } from '@/lib/model/setup';
import { SHEDS } from '@/lib/model/sheds';
import { useUi } from '@/lib/ui-text';
import { Icon } from '@/components/shell/Icons';
import { MachineArt } from './drawings';
import { playScenario } from './start';

/** narration plus the act cards and page changes, rounded up (public/demo/stories/manifest.json) */
const MINUTES: Record<ScenId, number> = { rush: 3, phone: 3, stop: 3 };

export function Scenarios() {
  const S = useUi().scen;
  const facts = useMemo(() => Object.fromEntries(SCEN_IDS.map((id) => [id, scenarioFacts(id)])) as Record<ScenId, ReturnType<typeof scenarioFacts>>, []);
  return (
    <div className="scn-page">
      <header className="scn-head">
        <h1>{S.pageH}</h1>
        <p>{S.pageP}</p>
        <div className="scn-head-actions">
          <button type="button" className="btn primary" onClick={() => playScenario('all')}><Icon name="play" />{S.playAll}</button>
          <span className="scn-len">{S.minutes(SCEN_IDS.reduce((a, id) => a + MINUTES[id], 0))}</span>
        </div>
      </header>

      <ol className="scn-list">
        {SCEN_IDS.map((id) => {
          const sc = SCENARIOS[id], f = facts[id], shed = SHEDS[sc.setup.shed];
          return (
            <li key={id} className="scn">
              <div className="scn-art"><MachineArt shed={sc.setup.shed} /></div>
              <div className="scn-body">
                <h2><span className="scn-n mono" aria-hidden="true">{String(sc.n).padStart(2, '0')}</span>{S.titles[id]}</h2>
                <p className="scn-log">{S.loglines[id]}</p>
                <ul className="scn-chips" aria-label={S.setup}>
                  <li>{shed.label}</li>
                  <li>{FAULTS[sc.setup.fault].label}</li>
                  <li>{KIT[sc.setup.kit].label}</li>
                  <li>{POWER_LABEL[sc.setup.power]}</li>
                  <li>{ORDERS[sc.setup.orders].label}</li>
                </ul>
                <dl className="scn-figs">
                  <div className="is-big"><dt>{S.saved(shed.noun)}</dt><dd className="mono">{inr(f.saving)}</dd></div>
                  <div><dt>{S.warning}</dt><dd className="mono">{f.warn ? S.days(Math.round(f.warn)) : '—'}</dd></div>
                  <div><dt>{S.lostLabel}</dt><dd className="mono">{S.hours(16)} → {S.hours(f.lostH)}</dd></div>
                </dl>
                <p className="scn-lesson">{S.lesson[id]}</p>
                <div className="scn-actions">
                  <button type="button" className="btn primary" onClick={() => playScenario(id)}><Icon name="play" />{S.play}</button>
                  <span className="scn-len">{S.minutes(MINUTES[id])}</span>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="fine scn-fine">{S.honest}</p>
    </div>
  );
}
