'use client';
// The owner's one decision, always within a thumb's reach on a phone. A bar fixed above the
// bottom nav with the machine, the window and the expected cost, and the same two actions as the
// decision panel, through the same store action, so the log and the ledger record it the same
// way. It steps aside while the panel's own buttons are on screen (no button twice), during the
// guided demo, and once a decision is made: a one-line confirmation with Undo, then it goes.
import { useEffect, useState } from 'react';
import type { NaadiModel } from '@/lib/model';
import { inr } from '@/lib/model/core';
import { heroName } from '@/lib/model/setup';
import { useNaadi } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { useUi } from '@/lib/ui-text';
import { Icon, StatusIcon } from '@/components/shell/Icons';

export function DecisionDock({ model, watch }: { model: NaadiModel; watch: string }) {
  const decision = useNaadi((s) => s.decision);
  const decide = useNaadi((s) => s.decide);
  const { t, lang } = useT();
  const D = useUi().dock;
  const [panelInView, setPanelInView] = useState(false);
  const [gone, setGone] = useState<string | null>(null);

  // the panel's own buttons on screen: the dock steps aside
  useEffect(() => {
    let io: IntersectionObserver | null = null;
    let tries = 0;
    const attach = () => {
      const el = document.querySelector(watch);
      if (!el) { if (tries++ < 20) window.setTimeout(attach, 250); return; }
      io = new IntersectionObserver(([e]) => setPanelInView(e.isIntersecting), { threshold: 0.6 });
      io.observe(el);
    };
    attach();
    return () => io?.disconnect();
  }, [watch]);

  // after a decision: the confirmation stays a few seconds or until the page is scrolled
  useEffect(() => {
    if (decision === 'open') return;
    const hide = () => setGone(decision);
    const t0 = window.setTimeout(hide, 5000);
    const y0 = window.scrollY;
    const onScroll = () => { if (Math.abs(window.scrollY - y0) > 80) hide(); };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.clearTimeout(t0); window.removeEventListener('scroll', onScroll); };
  }, [decision]);

  if (model.quiet || !model.loom.rul) return null;
  const open = decision === 'open';
  if (!open && gone === decision) return null;
  const best = model.cost.best;
  return (
    <div className={`dock${panelInView ? ' is-away' : ''}`} role="region" aria-label={t('h.decision')} aria-hidden={panelInView || undefined}>
      {open ? (
        <>
          <p className="dock-line"><StatusIcon state={model.loom.now.state} size={16} /><span>{D.line(heroName(lang), best.when.split(',')[0], inr(best.E))}</span></p>
          <div className="dock-actions">
            <button type="button" className="btn primary" tabIndex={panelInView ? -1 : 0} onClick={() => { setGone(null); decide('approved'); }}>{t('btn.approve')}</button>
            <button type="button" className="btn" tabIndex={panelInView ? -1 : 0} onClick={() => { setGone(null); decide('snoozed'); }}>{t('btn.snooze')}</button>
          </div>
        </>
      ) : (
        <>
          <p className="dock-line" role="status"><Icon name="check" size={16} /><span>{decision === 'approved' ? D.approved : D.snoozed}</span></p>
          <div className="dock-actions"><button type="button" className="btn" onClick={() => decide('open')}>{D.undo}</button></div>
        </>
      )}
    </div>
  );
}
