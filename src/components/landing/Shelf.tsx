'use client';
// The landing page's way into the scenarios: three slates, each a small factory's day that the
// app plays by itself, narrated, with NAADI's working shown beside it. The figure on each is the
// model's own for that scenario's setup. A slate plays from anywhere on it; the button is the one
// stop for keyboards and screen readers.
import Link from 'next/link';
import { useMemo } from 'react';
import { SCENARIOS, SCEN_IDS, scenarioFacts, type ScenId } from '@/lib/demo/scenarios';
import { inr } from '@/lib/model/core';
import { SHEDS } from '@/lib/model/sheds';
import { MachineArt } from '@/components/scenario/drawings';
import { PlayScenario, playScenario } from '@/components/scenario/start';
import { Icon } from '@/components/shell/Icons';
import { useUi } from '@/lib/ui-text';

export function Shelf({ rise }: { rise: (i: number) => Record<string, unknown> }) {
  const S = useUi().scen;
  const facts = useMemo(() => Object.fromEntries(SCEN_IDS.map((id) => [id, scenarioFacts(id)])) as Record<ScenId, ReturnType<typeof scenarioFacts>>, []);
  return (
    <section className="ld-sec ld-shelf" id="scenarios" aria-labelledby="ld-shelf">
      <div className="ld-shelf-head">
        <h2 id="ld-shelf" {...rise(0)}>{S.ld.shelfH}</h2>
        <p {...rise(1)}>{S.ld.shelfP}</p>
        <div className="ld-shelf-act" {...rise(2)}>
          <PlayScenario id="all" primary label={S.ld.shelfAll} />
          <Link className="link" href="/scenarios">{S.ld.shelfMore}<Icon name="right" /></Link>
        </div>
      </div>
      <ol className="ld-shelf-list">
        {SCEN_IDS.map((id, i) => {
          const sc = SCENARIOS[id], f = facts[id], shed = SHEDS[sc.setup.shed];
          return (
            <li key={id} className="ld-slate" {...rise(i + 1)}>
              <span className="ld-slate-art"><MachineArt shed={sc.setup.shed} /></span>
              <div className="ld-slate-body">
                <h3 id={`ld-slate-${id}`}><span className="mono" aria-hidden="true">{String(sc.n).padStart(2, '0')}</span>{S.titles[id]}</h3>
                <p className="ld-slate-log">{S.loglines[id]}</p>
                <p className="ld-slate-fig"><b className="mono">{inr(f.saving)}</b><em>{S.saved(shed.noun)}</em></p>
                <button type="button" className="ld-slate-play" aria-describedby={`ld-slate-${id}`} onClick={() => playScenario(id)}>
                  <Icon name="play" />{S.play}<span className="ld-slate-len">{S.minutes(3)}</span>
                </button>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
