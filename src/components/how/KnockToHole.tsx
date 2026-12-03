'use client';
// From a knock to a hole (docs/23 §5): eight steps, each drawn from the one before. Steps 2 to 7
// are computed here, in the browser, by NAADI's own signal processing (envelopeSteps in
// lib/analyse/dsp.ts, the code that reads recordings on Your data) on a signal synthesised for this
// shed's bearing and speed. Step 8 is the model's own card. The page says plainly that the demo
// shed's spectra come from the model, not from this signal. Nothing here moves by itself except
// the bearing in step 1, which reduced motion stills.
import { useState } from 'react';
import { getModel } from '@/lib/model';
import { CHANNELS } from '@/lib/model/shed';
import { defectFactors, trueRpm } from '@/lib/model/physics';
import { activeBearing, heroName } from '@/lib/model/setup';
import { synth, knocks, play, stop, SAMPLE_RATE } from '@/lib/audio/synth';
import { envelopeSteps, toneHeight, ENV_DF } from '@/lib/analyse/dsp';
import { BearingSection } from '@/components/case/BearingSection';
import { useUi } from '@/lib/ui-text';
import { Icon } from '@/components/shell/Icons';

const SR = SAMPLE_RATE, N = 65536; // 1.49 s: a 0.67 Hz grid under the envelope spectrum
const WIN = Math.round(0.1 * SR); // the 100 ms shown in steps 3 to 5

/** A trace in ink, drawn as the min and max of each pixel column so no strike is lost. */
function Trace({ x, w = 640, h = 120, label, cursors = [], fmax }: { x: ArrayLike<number>; w?: number; h?: number; label: string; cursors?: number[]; fmax?: number }) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < x.length; i++) { lo = Math.min(lo, x[i]); hi = Math.max(hi, x[i]); }
  const y = (v: number) => (h - 4 - ((v - lo) / (hi - lo || 1)) * (h - 8)).toFixed(1);
  let d = '';
  const per = x.length / w;
  for (let c = 0; c < w; c++) {
    let a = Infinity, b = -Infinity;
    for (let i = Math.floor(c * per); i < Math.max(Math.floor((c + 1) * per), Math.floor(c * per) + 1) && i < x.length; i++) { a = Math.min(a, x[i]); b = Math.max(b, x[i]); }
    d += `${c ? 'L' : 'M'}${c} ${y(b)}L${c} ${y(a)}`;
  }
  return (
    <svg viewBox={`0 0 ${w} ${h + (fmax ? 18 : 0)}`} className="k2h-trace" role="img" aria-label={label}>
      {fmax && cursors.map((f, k) => <path key={k} d={`M${(f / fmax) * w} 0V${h}`} stroke="var(--act)" strokeDasharray={k ? '3 3' : undefined} strokeWidth="1" />)}
      <path d={d} fill="none" stroke="var(--ink)" strokeWidth="1" />
      {fmax && [0, 100, 200, 300, 400].filter((f) => f <= fmax).map((f) => <text key={f} x={(f / fmax) * w} y={h + 14} className="t-num" textAnchor={f ? 'middle' : 'start'}>{f}</text>)}
    </svg>
  );
}

const norm = (x: ArrayLike<number>) => { let p = 0; for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i])); const out = new Float32Array(x.length); for (let i = 0; i < x.length; i++) out[i] = (x[i] / (p || 1)) * 0.7; return out; };

export function KnockToHole() {
  const H = useUi().how;
  const [playing, setPlaying] = useState<string | null>(null);
  const model = getModel();
  const rpm = trueRpm(), F = defectFactors(), bpfo = (F.BPFO * rpm) / 60;
  // the signal, and NAADI's own processing of it; the healthy motor beside it for step 7
  const raw = synth('now', 1.6, 'bpfo');
  const st = envelopeSteps(raw, 0, N, SR);
  const base = envelopeSteps(synth('base', 1.6, 'bpfo'), 0, N, SR);
  // one strike: the first knock falls at 20 ms; 5 ms from just before it
  const strike = knocks('bpfo', 0.06, 1, rpm).slice(Math.round(0.0195 * SR), Math.round(0.0245 * SR));
  const top = Math.round(400 / ENV_DF);
  const spec = st.spectrum.slice(0, top + 1);
  let pk = Math.round(20 / ENV_DF);
  for (let g = pk; g <= top; g++) if (spec[g] > spec[pk]) pk = g;
  const peakHz = pk * ENV_DF;
  const db = toneHeight(st.spectrum, bpfo), dbBase = toneHeight(base.spectrum, bpfo);
  const card = model.loom.cards[model.loom.cards.length - 1];
  const env = CHANNELS.findIndex((c) => c.id === 'ENV');

  const hear = (id: string, x: ArrayLike<number>) => {
    if (playing === id) { stop(); setPlaying(null); return; }
    setPlaying(id);
    void play(norm(x), () => setPlaying((p) => (p === id ? null : p)));
  };
  const hearBtn = (id: string, x: ArrayLike<number>) => (
    <button type="button" className="btn-quiet" aria-pressed={playing === id} onClick={() => hear(id, x)}><Icon name="speaker" />{H.hear}</button>
  );
  const steps: { t: string; p: string; fig: React.ReactNode; hear?: React.ReactNode }[] = [
    { t: H.s1.t, p: H.s1.p(activeBearing().n, activeBearing().name), fig: <BearingSection rpm={rpm} severity={1} race="outer" /> },
    { t: H.s2.t, p: H.s2.p('3.2'), fig: <Trace x={strike} label={H.s2.t} /> },
    { t: H.s3.t, p: H.s3.p(100), fig: <Trace x={raw.slice(0, WIN)} label={`${H.s3.t}: ${H.raw}`} />, hear: hearBtn('raw', raw) },
    { t: H.s4.t, p: H.s4.p(), fig: <Trace x={st.banded.slice(0, WIN)} label={`${H.s4.t}: ${H.band}`} />, hear: hearBtn('band', st.banded) },
    { t: H.s5.t, p: H.s5.p(), fig: <Trace x={st.envelope.slice(0, WIN)} label={`${H.s5.t}: ${H.env}`} />, hear: hearBtn('env', st.envelope) },
    { t: H.s6.t, p: H.s6.p(peakHz.toFixed(1)), fig: <Trace x={spec} label={H.s6.t} fmax={400} /> },
    { t: H.s7.t, p: H.s7.p(bpfo.toFixed(1), db.toFixed(1), dbBase.toFixed(1)), fig: <Trace x={spec} label={H.s7.t} fmax={400} cursors={[1, 2, 3, 4].map((k) => k * bpfo)} /> },
    {
      t: H.s8.t, p: H.s8.p(card.k + 1),
      fig: (
        <svg viewBox="0 0 640 110" className="k2h-card" role="img" aria-label={`${heroName()} · ${H.s8.p(card.k + 1)}`}>
          <rect x="10" y="10" width="620" height="56" fill={card.state === 'act' ? 'var(--act)' : card.state === 'watch' ? 'var(--watch)' : '#6E7B86'} />
          {CHANNELS.map((c, j) => {
            const cx = 50 + j * 77;
            return (
              <g key={c.id}>
                {card.holes[j] ? <circle cx={cx} cy="38" r="11" fill="#17191C" /> : <circle cx={cx} cy="38" r="11" fill="none" stroke="#F9FAF6" strokeOpacity=".6" strokeDasharray="3 3" />}
                {j === env && <circle cx={cx} cy="38" r="17" fill="none" stroke="#F9FAF6" strokeWidth="2.5" />}
                <text x={cx} y="88" textAnchor="middle" className={j === env ? 't-row' : 't-cap'}>{c.short}</text>
              </g>
            );
          })}
        </svg>
      ),
    },
  ];
  return (
    <section className="view-k2h" aria-labelledby="how-title">
      <div className="region k2h-head">
        <h1 id="how-title">{H.title}</h1>
        <p className="sub">{H.note}</p>
      </div>
      <ol className="k2h-steps">
        {steps.map((s, i) => (
          <li key={i} className="region k2h-step">
            <p className="k2h-n mono">{H.step(i + 1)}</p>
            <h2>{s.t}</h2>
            <p className="sub">{s.p}</p>
            <div className="k2h-fig">{s.fig}</div>
            {s.hear}
          </li>
        ))}
      </ol>
    </section>
  );
}
