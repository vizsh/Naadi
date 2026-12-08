'use client';
// The electricity the wear is costing (docs/33 §5). A dragging bearing or a misaligned drive makes
// the motor work harder. NAADI has no current clamp on this kit, so this is an estimate with every
// assumption on screen: the motor's plate rating, a load factor, the shed's hours and tariff (both
// editable), and an extra draw per fault at full severity, scaled by how far this machine has worn.
import { useState } from 'react';
import { inr } from '@/lib/model/core';
import type { Machine } from '@/lib/model/shed';
import { baseLevel } from '@/lib/model/replay';
import { activeSetup, activeShed, heroName, type FaultId } from '@/lib/model/setup';
import { useNaadi } from '@/lib/store';
import { useUi } from '@/lib/ui-text';

/** Extra motor power at full severity, per cent: field ranges for drag from each fault, kept low. */
const EXTRA: Record<FaultId, number> = { or: 2, ir: 2, lub: 3, unb: 2, aln: 4, lsn: 1.5, none: 0 };
const LOAD = 0.75, DAYS = 26, FAIL = 1;

export function PowerCost({ m }: { m: Machine }) {
  const T = useUi().power;
  const lang = useNaadi((s) => s.lang);
  const [tariff, setTariff] = useState(8);
  const [hours, setHours] = useState(16);
  const hp = Number(/([\d.]+)\s*hp/.exec(activeShed().motor)?.[1] ?? 2);
  const kw = hp * 0.746;
  const k = EXTRA[activeSetup().fault];
  // how far along the way to failure the wear is, on the log scale the forecast uses
  const base = baseLevel(m);
  const sev = m.prof ? Math.max(0, Math.min(1, Math.log(m.now.dS / base) / Math.log(FAIL / base))) : 0;
  const pct = k * sev;
  const kwh = kw * LOAD * hours * DAYS * (pct / 100);
  const rs = kwh * tariff;
  const name = heroName(lang);
  return (
    <div className="region power">
      <h2>{T.title}</h2>
      {pct > 0.05 ? (
        <>
          <p className="power-lead">{T.lead(name, `${pct.toFixed(1)}%`, kwh.toFixed(0), inr(rs))}</p>
          <p>{T.year(inr(rs * 12))}</p>
        </>
      ) : <p className="power-lead">{T.none(name)}</p>}
      <div className="power-in">
        <label><span>{T.tariff}</span><input type="number" min={1} max={30} step={0.5} value={tariff} onChange={(e) => setTariff(Math.max(1, Math.min(30, Number(e.target.value) || 8)))} /></label>
        <label><span>{T.hours}</span><input type="number" min={1} max={24} step={1} value={hours} onChange={(e) => setHours(Math.max(1, Math.min(24, Number(e.target.value) || 16)))} /></label>
      </div>
      <p className="fine">{T.how(kw.toFixed(2), `${LOAD * 100}%`, String(k), sev.toFixed(2))}</p>
      <p className="fine power-est">{T.est}</p>
    </div>
  );
}
