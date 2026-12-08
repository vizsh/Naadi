'use client';
// The owner's only outward action. Approving prepares drafts; nothing is sent from here.
import { pct } from '@/lib/model/core';
import type { Costs } from '@/lib/model/decide';
import { useNaadi } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { Icon } from '@/components/shell/Icons';
import { useUi } from '@/lib/ui-text';
import { CallSim } from './CallSim';
import { activeBearing, activeFault, activeShed, heroName } from '@/lib/model/setup';

export function DecisionActions({ cost, showFine = true }: { cost: Costs; showFine?: boolean }) {
  const decision = useNaadi((s) => s.decision);
  const decide = useNaadi((s) => s.decide);
  const { t } = useT();
  const X = useUi().decide;
  const sun = cost.windows.find((w) => w.id === 'sun')!;
  if (decision === 'open') {
    return (
      <>
        <div className="actions">
          <button type="button" className="btn primary" onClick={() => decide('approved')}>{t('btn.approve')}</button>
          <button type="button" className="btn" onClick={() => decide('snoozed')}>{t('btn.snooze')}</button>
          <CallSim cost={cost} />
        </div>
        {showFine && <p className="fine">{t('dec.fine')}</p>}
      </>
    );
  }
  if (decision === 'snoozed') {
    return (
      <div className="outcome step-in">
        <p>{X.snoozed(pct(sun.F))}</p>
        <button type="button" className="btn-quiet" onClick={() => decide('open')}>{X.undo}</button>
      </div>
    );
  }
  return (
    <div className="outcome step-in">
      <p className="done"><Icon name="check" /> {X.approved}</p>
      <div className="draft">
        <div className="draft-head"><Icon name="message" /> {X.whatsapp} <span>{X.draft}</span></div>
        <p>{X.order(activeFault().bearing ? `2 × ${activeBearing().name}` : activeFault().part, cost.best.id === 'sun' ? X.satEve : X.thuNoon, activeShed().place)}</p>
      </div>
      <div className="draft">
        <div className="draft-head"><Icon name="person" /> {X.tech} <span>{X.held}</span></div>
        <p>{X.slot(cost.best.when, heroName())}</p>
      </div>
      <button type="button" className="btn-quiet" onClick={() => decide('open')}>{X.undoApproval}</button>
    </div>
  );
}
