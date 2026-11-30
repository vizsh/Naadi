'use client';
// The film's ending: the same fortnight with and without NAADI, side by side, every number from
// the model. Rows arrive one by one and the rupees count up; the saving lands last, then the same
// across the cluster's 24 synthetic sheds. In a healthy fortnight it says NAADI stayed quiet.
import { useMemo } from 'react';
import { motion } from 'motion/react';
import { getModel } from '@/lib/model';
import { inr, N_PAST } from '@/lib/model/core';
import { COST } from '@/lib/model/decide';
import { activeSetup, activeShed, heroName } from '@/lib/model/setup';
import { buildCluster, TOWNS } from '@/lib/cluster';
import { Count } from '@/components/shell/Count';
import { Icon } from '@/components/shell/Icons';

const rise = (i: number, reduced: boolean) => ({ initial: { opacity: 0, y: reduced ? 0 : 14 }, animate: { opacity: 1, y: 0 }, transition: { delay: reduced ? 0 : 0.35 + i * 0.32, duration: reduced ? 0 : 0.5, ease: [0.2, 0, 0, 1] as const } });

export function FilmFinale({ reduced, onAgain, onClose }: { reduced: boolean; onAgain: () => void; onClose: () => void }) {
  const m = getModel();
  const shed = activeSetup().shed;
  const stake = useMemo(() => buildCluster(shed).reduce((a, s) => a + s.saving, 0), [shed]);
  const hero = heroName();
  const r = m.loom.rul;
  const alarm = m.loom.ph?.alarm ?? null;
  const warnDays = r && alarm !== null ? (N_PAST - 1 - alarm) / 4 + r.p50 : null;

  if (m.quiet || !r) return (
    <div className="film-finale" role="dialog" aria-label="The ending">
      <motion.h2 {...rise(0, reduced)}>A healthy fortnight, and NAADI said nothing.</motion.h2>
      <motion.p {...rise(1, reduced)} className="film-lead">No false alarm, no draft, no repair to pay for. Change the fault in the setup row and watch it again.</motion.p>
      <Actions onAgain={onAgain} onClose={onClose} />
    </div>
  );

  const rows: [string, React.ReactNode, React.ReactNode][] = [
    [`${hero}’s bearing`, 'Seizes at an unplanned time', <>Replaced {m.cost.best.when.replace(/,.*/, '')}</>],
    ['What it costs', <Count key="a" value={m.cost.unplanned} format={inr} />, <Count key="b" value={m.cost.best.E} format={inr} />],
    ['Output lost', <>{COST.downtimeH} h of {activeShed().noun} time</>, <>{m.cost.best.lostH ? `${m.cost.best.lostH} h` : 'None: done in the power cut'}</>],
    ['Warning', 'None: it just stops', <>{warnDays ? `About ${Math.round(warnDays)} days` : 'Days ahead'}</>],
    ['Who decides', 'The breakdown', 'The owner, on one screen'],
  ];
  return (
    <div className="film-finale" role="dialog" aria-label="The ending: without and with NAADI">
      <motion.p {...rise(0, reduced)} className="film-kicker mono">The same fortnight, twice</motion.p>
      <div className="film-split">
        <div className="film-head"><span /><motion.h3 {...rise(0, reduced)}>Without NAADI</motion.h3><motion.h3 {...rise(0, reduced)} className="is-with">With NAADI</motion.h3></div>
        {rows.map(([k, a, b], i) => (
          <motion.div key={k} className="film-row" {...rise(i + 1, reduced)}>
            <span>{k}</span><b className="is-without">{a}</b><b className="is-with">{b}</b>
          </motion.div>
        ))}
      </div>
      <motion.div className="film-saved" {...rise(rows.length + 1.5, reduced)}>
        <div><span>Saved on {hero}</span><strong><Count value={m.cost.saving} format={inr} /></strong></div>
        <div><span>Across {TOWNS[shed].town}’s 24 sheds, if every repair goes into its best window</span><strong><Count value={stake} format={inr} /></strong></div>
      </motion.div>
      <motion.p {...rise(rows.length + 2.5, reduced)} className="fine film-note">Synthetic demo data, computed live by NAADI’s model in this browser. No field results are claimed.</motion.p>
      <Actions onAgain={onAgain} onClose={onClose} />
    </div>
  );
}

function Actions({ onAgain, onClose }: { onAgain: () => void; onClose: () => void }) {
  return (
    <div className="film-actions">
      <button type="button" className="btn primary" onClick={onAgain}><Icon name="play" />Watch again</button>
      <button type="button" className="btn" onClick={onClose}>Explore it yourself<Icon name="right" /></button>
    </div>
  );
}
