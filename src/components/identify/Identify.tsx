'use client';
// Name that sound (docs/33 §10): five seconds of a machine through the microphone, or a rulebook
// sound played aloud, scored against every fault in the rulebook (lib/analyse/fingerprint.ts).
// A similarity from one clip, not a diagnosis; the page says so beside the result.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { fingerprint, rank, QUIET, type Match } from '@/lib/analyse/fingerprint';
import { RULES, ruleSound } from '@/lib/rulebook';
import { play, stop as stopSound } from '@/lib/audio/synth';
import { Icon } from '@/components/shell/Icons';
import { useUi } from '@/lib/ui-text';

const SECONDS = 5;
const RULEBOOK_RPM = 1437; // the rulebook's sounds are made at this shaft speed

export function Identify() {
  const T = useUi().identify;
  const [rpm, setRpm] = useState(1440);
  const [left, setLeft] = useState<number | null>(null);
  const [err, setErr] = useState(false);
  const [res, setRes] = useState<{ src: string; ranked: Match[] } | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  useEffect(() => () => { stopRef.current?.(); stopSound(); }, []);

  const score = (x: Float32Array, sr: number, src: string, at = rpm) => setRes({ src, ranked: rank(fingerprint(x, sr, at)) });

  const listen = async () => {
    setErr(false); setRes(null); stopSound();
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch { setErr(true); return; }
    const { audio } = await import('@/lib/audio/context');
    const { ctx } = audio();
    if (ctx.state === 'suspended') await ctx.resume();
    const src = ctx.createMediaStreamSource(stream);
    // a ScriptProcessor is enough for five seconds and works on every browser that has a mic
    const node = ctx.createScriptProcessor(4096, 1, 1);
    const mute = ctx.createGain();
    mute.gain.value = 0;
    const chunks: Float32Array[] = [];
    node.onaudioprocess = (e) => chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
    src.connect(node).connect(mute).connect(ctx.destination);
    const t0 = performance.now();
    setLeft(SECONDS);
    const tick = window.setInterval(() => setLeft(Math.max(0, SECONDS - Math.floor((performance.now() - t0) / 1000))), 200);
    const done = () => {
      window.clearInterval(tick);
      node.disconnect(); src.disconnect(); mute.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      stopRef.current = null;
      setLeft(null);
    };
    stopRef.current = done;
    window.setTimeout(() => {
      if (stopRef.current !== done) return;
      done();
      const n = chunks.reduce((a, c) => a + c.length, 0), x = new Float32Array(n);
      let o = 0;
      for (const c of chunks) { x.set(c, o); o += c.length; }
      score(x, ctx.sampleRate, T.mic);
    }, SECONDS * 1000);
  };

  const sample = (id: string) => {
    const r = RULES.find((x) => x.id === id)!;
    const { data, rate } = ruleSound(r);
    setRpm(RULEBOOK_RPM);
    play(data, undefined, rate);
    score(data, rate, `${r.name} (${r.id})`, RULEBOOK_RPM);
  };

  const top = res?.ranked[0];
  const quiet = !top || top.score < QUIET;
  return (
    <section className="view-id" aria-labelledby="id-title">
      <div className="region">
        <h1 id="id-title">{T.title}</h1>
        <p className="sub">{T.sub}</p>
      </div>
      <div className="id-grid">
        <div className="region id-in">
          <button type="button" className={`id-mic${left !== null ? ' is-on' : ''}`} onClick={left !== null ? () => stopRef.current?.() : listen} aria-live="polite">
            <span className="id-ring" style={{ ['--k' as string]: left ?? SECONDS }} aria-hidden="true">{Array.from({ length: SECONDS }, (_, i) => <i key={i} className={left !== null && i < SECONDS - left ? 'is-done' : ''} />)}</span>
            <Icon name="speaker" />
            <b>{left !== null ? T.listening(left) : res ? T.again : T.listen}</b>
          </button>
          {err && <p className="id-err" role="alert">{T.deny}</p>}
          <label className="id-rpm">
            <span>{T.rpm}</span>
            <input type="number" inputMode="numeric" min={60} max={6000} step={10} value={rpm} onChange={(e) => setRpm(Math.max(60, Math.min(6000, Number(e.target.value) || 1440)))} />
            <small>{T.rpmHint}</small>
          </label>
          <fieldset className="id-samples">
            <legend>{T.samples}</legend>
            <div>{RULES.map((r) => <button key={r.id} type="button" className="btn-quiet" onClick={() => sample(r.id)}><Icon name="speaker" />{r.name}</button>)}</div>
            <p className="fine">{T.samplesHint}</p>
          </fieldset>
        </div>
        <div className="region id-out" aria-live="polite">
          {res ? (
            <>
              <p className="id-src mono">{T.heard(res.src)}</p>
              <h2>{quiet ? T.quiet : T.result}</h2>
              {!quiet && top && (
                <p className="id-top"><b>{top.name}</b> <span className="mono">{Math.round(top.score * 100)}% {T.match}</span> <Link href={`/rulebook#${top.id}`}>{T.open} →</Link></p>
              )}
              <ol className="id-bars">
                {res.ranked.slice(0, 6).map((m, i) => (
                  <li key={m.id} className={i === 0 && !quiet ? 'is-top' : ''}>
                    <span>{m.name}</span>
                    <span className="id-bar" aria-hidden="true"><i style={{ width: `${Math.round(m.score * 100)}%` }} /></span>
                    <span className="mono">{Math.round(m.score * 100)}%</span>
                    <small>{m.why}</small>
                  </li>
                ))}
              </ol>
            </>
          ) : <p className="id-empty">{T.sub}</p>}
          <p className="fine id-honest">{T.honest}</p>
        </div>
      </div>
    </section>
  );
}
