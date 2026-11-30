'use client';
// The fault simulator: inject a fault and watch NAADI catch it. Pick a fault, drag its severity
// and the shaft speed; the 3D bearing shows what the fault physically is, the envelope spectrum
// is recomputed from the same physics NAADI runs on every card, and the signature match ranks
// the fault families by how far their tones rose over this machine's healthy baseline. Every
// number is the model's; the bearing is the active shed's, from its motor plate.
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { cursorFit, defectFactors, envelopeSpectrum, FAMILY_NAME, trueRpm, type Spectrum as Spec } from '@/lib/model/physics';
import { FAULTS, activeBearing, activeShed, type FaultId } from '@/lib/model/setup';
import { synth, play, stop as stopSound } from '@/lib/audio/synth';
import { useReducedMotion } from '@/lib/hooks';
import { Spectrum } from '@/components/case/Spectrum';
import { Icon } from '@/components/shell/Icons';
import type { SimBearing } from '@/lib/sim/bearing';

const KINDS: FaultId[] = ['or', 'ir', 'lub', 'unb', 'aln', 'lsn'];

/** Rise of a family's tones over the healthy baseline, in dB. */
function rise(spec: Spec, rpm: number, fam: (typeof FAULTS)[FaultId]['family']) {
  const base: Spec = { ...spec, now: spec.base };
  return cursorFit(spec, rpm, fam) - cursorFit(base, rpm, fam);
}

export function Simulator() {
  const shed = activeShed(), bearing = activeBearing();
  const [kind, setKind] = useState<FaultId>('or');
  const [sev, setSev] = useState(55);
  const [rpm, setRpm] = useState(trueRpm());
  const [sound, setSound] = useState<'now' | 'base' | null>(null);
  const reduced = useReducedMotion();
  const host = useRef<HTMLDivElement>(null);
  const bench = useRef<SimBearing | null>(null);
  const fault = FAULTS[kind];
  const s = sev / 100;

  const spec = useMemo(() => envelopeSpectrum(7, s, fault.family, rpm), [s, fault.family, rpm]);
  const ranks = useMemo(() => KINDS.map((k) => ({ k, label: FAULTS[k].label, rule: FAULTS[k].rule, db: rise(spec, rpm, FAULTS[k].family) }))
    .sort((a, b) => b.db - a.db), [spec, rpm]);
  const top = ranks[0];
  const state = top.db < 3 ? 'normal' : top.db < 8 ? 'watch' : 'act';

  useEffect(() => {
    let gone = false;
    (async () => {
      const { SimBearing } = await import('@/lib/sim/bearing');
      if (gone || !host.current) return;
      bench.current = new SimBearing(host.current, reduced);
    })();
    return () => { gone = true; bench.current?.dispose(); bench.current = null; };
  }, [reduced]);
  useEffect(() => { bench.current?.set({ family: fault.family, severity: s, rpm, ftf: defectFactors().FTF, balls: bearing.n }); });
  useEffect(() => () => stopSound(), []);

  const hear = async (k: 'now' | 'base') => {
    if (sound === k) { stopSound(); setSound(null); return; }
    setSound(k);
    await play(synth(k, 3.2, fault.family), () => setSound(null));
  };
  const fr = rpm / 60;
  const F = defectFactors();
  const tone = fault.family === 'bpfo' ? `BPFO ${(F.BPFO * fr).toFixed(1)} Hz` : fault.family === 'bpfi' ? `BPFI ${(F.BPFI * fr).toFixed(1)} Hz` : fault.family === 'shaft2' ? `2× ${(2 * fr).toFixed(1)} Hz` : fault.family === 'broadband' ? '150 to 390 Hz' : `1× ${fr.toFixed(1)} Hz`;

  return (
    <section className="view-sim" aria-labelledby="sim-title">
      <div className="region sim-head">
        <div>
          <h1 id="sim-title">Fault simulator</h1>
          <p className="sub">Inject a fault into {shed.label.toLowerCase()} motor’s {bearing.name} bearing and watch NAADI catch it. The spectrum is recomputed from the same physics NAADI reads on every card; the bars show which fault family’s tones rose over this machine’s healthy baseline.</p>
        </div>
      </div>
      <div className="sim-grid">
        <div className="region sim-controls">
          <fieldset className="sim-faults">
            <legend>Fault</legend>
            {KINDS.map((k) => (
              <button type="button" key={k} aria-pressed={kind === k} onClick={() => { setKind(k); stopSound(); setSound(null); }}>
                <strong>{FAULTS[k].label}</strong><span>{FAULTS[k].rule}</span>
              </button>
            ))}
          </fieldset>
          <label className="sim-range">
            <span>Severity <b className="mono">{sev}%</b></span>
            <input data-tour="sim-severity" type="range" min={0} max={100} step={1} value={sev} onChange={(e) => setSev(Number(e.target.value))} />
            <span className="sim-scale"><em>healthy</em><em>wearing</em><em>failing</em></span>
          </label>
          <label className="sim-range">
            <span>Shaft speed <b className="mono">{rpm.toLocaleString('en-IN')} rpm</b></span>
            <input type="range" min={Math.round(trueRpm() * 0.7)} max={Math.round(trueRpm() * 1.25)} step={1} value={rpm} onChange={(e) => setRpm(Number(e.target.value))} />
            <span className="sim-scale"><em>slower</em><em>{trueRpm().toLocaleString('en-IN')} on the plate</em><em>faster</em></span>
          </label>
          <div className="sim-hear">
            <button type="button" className="btn" aria-pressed={sound === 'now'} onClick={() => void hear('now')}><Icon name="speaker" />{sound === 'now' ? 'Stop' : 'Hear the fault'}</button>
            <button type="button" className="btn-quiet" aria-pressed={sound === 'base'} onClick={() => void hear('base')}>{sound === 'base' ? 'Stop' : 'Hear it healthy'}</button>
          </div>
          <div className={`sim-verdict is-${state}`} role="status" aria-live="polite">
            <p className="mono">NAADI reads</p>
            <h2>{state === 'normal' ? 'Inside its normal' : top.label}</h2>
            <p>{state === 'normal' ? 'No fault family’s tones stand above the healthy baseline yet. NAADI stays quiet.' : `${FAMILY_NAME[FAULTS[top.k].family]} stands ${top.db.toFixed(1)} dB over the baseline (rule ${top.rule}). ${state === 'act' ? 'Repair in the next window.' : 'Watch it.'}`}</p>
          </div>
        </div>
        <div className="region sim-stage-wrap">
          <div className="sim-stage">
            <div ref={host} className="sim-canvas" role="img" aria-label={`3D bearing ${bearing.name} with ${fault.label.toLowerCase()} at ${sev}% severity, turning 40 times slower than life`} />
            <p className="sim-chip mono">{bearing.name} · {tone} · shown 40× slower</p>
            {(fault.family === 'bpfo' || fault.family === 'bpfi') && <p className="sim-hint">The spall flashes each time a ball crosses it.</p>}
          </div>
          <div className="sim-match">
            <h3>Signature match</h3>
            <ul>
              {ranks.map((r) => (
                <li key={r.k} className={r.k === top.k && state !== 'normal' ? 'is-top' : ''}>
                  <span>{r.label}</span>
                  <span className="sim-bar"><i style={{ width: `${Math.max(0, Math.min(100, (r.db / 18) * 100))}%` }} /></span>
                  <b className="mono">{r.db > 0 ? '+' : ''}{r.db.toFixed(1)} dB</b>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      <div className="region sim-spec">
        <div className="region-head"><div>
          <h2>Envelope spectrum, live</h2>
          <p className="sub">What the drive-end accelerometer would hear after demodulation, against this machine’s healthy first week. The cursors sit where the physics puts the fault’s tones at this speed.</p>
        </div></div>
        <Spectrum spec={spec} rpm={rpm} callout={top.db >= 3} />
        <p className="fine">Synthetic signal from NAADI’s physics model. See the real case on the <Link className="link" href="/machine/L03">case file<Icon name="right" /></Link></p>
      </div>
    </section>
  );
}
