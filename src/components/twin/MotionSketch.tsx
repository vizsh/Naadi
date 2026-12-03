'use client';
// कंपन in two dimensions: the motor from the side in ink (base, frame, drive-end bell, cowl,
// shaft and coupling), moving as lib/twin/motion.ts says, over a dashed ghost at rest. An end view
// shows the shaft's orbit. With `still` (reduced motion, or a printout) it does not move: arrows
// and hatching show which way and how far each part goes. Used on the simulator, and over the
// shed when motion is reduced.
import { useEffect, useState } from 'react';
import type { Family } from '@/lib/model/setup';
import { defectFactors } from '@/lib/model/physics';
import { LOOK, SLOW, motionAt, motionKind, motionRate } from '@/lib/twin/motion';
import { useUi } from '@/lib/ui-text';

const K = 1500; // px per metre of (already enlarged) displacement
const INK = '#17191C', GHOST = 'rgba(23,25,28,.32)';

export function MotionSketch({ family, sev, rpm, still = false }: { family: Family | null; sev: number; rpm: number; still?: boolean }) {
  const T = useUi().kampan;
  const [t, setT] = useState(0);
  useEffect(() => {
    if (still) return;
    let raf = 0;
    const t0 = performance.now();
    const loop = (now: number) => { setT((now - t0) / 1000); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [still]);
  const F = defectFactors();
  const kind = motionKind(family);
  const p = motionAt(family, still ? 0 : t, sev, rpm, F);
  const at = (v: [number, number, number]) => `translate(${(v[0] * K).toFixed(2)} ${(-v[1] * K).toFixed(2)})`;
  const rate = motionRate(kind, rpm, F);
  const look = LOOK[kind];
  const big = 10 + 28 * Math.max(0, Math.min(1, sev));
  const motor = (stroke: string, dash?: string) => (
    <g fill="none" stroke={stroke} strokeWidth="1.4" strokeDasharray={dash}>
      <rect x="84" y="118" width="170" height="9" />
      <rect x="96" y="48" width="140" height="70" />
      {[60, 70, 80, 90, 100, 108].map((y) => <path key={y} d={`M104 ${y}H228`} strokeWidth="0.7" />)}
      <rect x="150" y="34" width="34" height="14" />
      <rect x="236" y="54" width="28" height="58" />
    </g>
  );
  const bell = (stroke: string, dash?: string) => <rect x="80" y="56" width="16" height="54" fill="none" stroke={stroke} strokeWidth="1.4" strokeDasharray={dash} />;
  const shaft = (stroke: string, dash?: string) => (
    <g fill="none" stroke={stroke} strokeWidth="1.4" strokeDasharray={dash}>
      <rect x="44" y="80" width="36" height="7" />
      <rect x="30" y="68" width="14" height="31" />
    </g>
  );
  // the parts' places on the sketch, for the still view's arrows
  const spot = { bell: [88, 83], shaft: [44, 83], body: [168, 122] } as const;
  return (
    <figure className="msketch">
      <svg viewBox="0 0 330 150" role="img" aria-label={`${T.look[kind]}. ${still ? T.still : T.tag}`}>
        <defs>
          <pattern id="ms-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v4" stroke={INK} strokeWidth="1" /></pattern>
          <marker id="ms-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" fill={INK} /></marker>
        </defs>
        {/* the ghost: where everything is at rest */}
        {motor(GHOST, '3 3')}{bell(GHOST, '3 3')}{shaft(GHOST, '3 3')}
        <g transform={at(p.body)}>{motor(INK)}</g>
        <g transform={at(p.bell)}>{bell(INK)}</g>
        <g transform={at(p.shaft)}>{shaft(INK)}</g>
        {/* end view: the shaft's centre against its rest */}
        <g transform="translate(298 40)">
          <circle r="22" fill="none" stroke={GHOST} strokeDasharray="3 3" />
          <circle r="3" fill="none" stroke={GHOST} />
          <circle cx={(p.shaft[2] * K).toFixed(2)} cy={(-p.shaft[1] * K).toFixed(2)} r="3.2" fill={INK} />
        </g>
        {still && look && (
          <g>
            <circle cx={spot[look][0]} cy={spot[look][1]} r={big * 0.6} fill="url(#ms-hatch)" opacity="0.55" />
            {kind === 'rock'
              ? <path d={`M${spot.shaft[0] - big} ${spot.shaft[1] - 26}h${big * 2}`} stroke={INK} strokeWidth="1.6" markerStart="url(#ms-arrow)" markerEnd="url(#ms-arrow)" />
              : kind === 'orbit'
                ? <path d={`M${298 + big * 0.6} 40a${big * 0.6} ${big * 0.6} 0 1 1 -1 -1`} fill="none" stroke={INK} strokeWidth="1.6" markerEnd="url(#ms-arrow)" />
                : kind === 'rattle'
                  ? <path d={`M${spot.body[0]} ${spot.body[1] + 18}v${-big}`} stroke={INK} strokeWidth="1.6" markerEnd="url(#ms-arrow)" />
                  : <path d={`M${spot.bell[0] - 18} ${spot.bell[1] - big / 2}v${big}`} stroke={INK} strokeWidth="1.6" markerStart="url(#ms-arrow)" markerEnd="url(#ms-arrow)" />}
          </g>
        )}
      </svg>
      <figcaption>
        <b>{T.look[kind]}</b>
        {rate !== null && sev > 0 && <span>{T.rate(rate.toFixed(2), (rate * SLOW).toFixed(1))}</span>}
        <span className="msketch-tag">{still ? T.still : T.tag}</span>
      </figcaption>
    </figure>
  );
}
