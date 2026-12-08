'use client';
// The voice call (docs/33 §1): how an owner with a basic phone approves. NAADI rings, reads the
// decision aloud in the owner's language (the browser's own speech voice where it has one,
// captions always), and the keypad answers: 1 approves and seals the receipt like the Approve
// button, 2 snoozes, 9 repeats. Simulated in the browser, and labelled so.
import { useEffect, useRef, useState } from 'react';
import { inr } from '@/lib/model/core';
import type { Costs } from '@/lib/model/decide';
import { getModel } from '@/lib/model';
import { heroName } from '@/lib/model/setup';
import { useNaadi } from '@/lib/store';
import { useUi } from '@/lib/ui-text';
import { Icon } from '@/components/shell/Icons';

const VOICE: Record<string, string> = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN' };

export function CallSim({ cost }: { cost: Costs }) {
  const T = useUi().call;
  const lang = useNaadi((s) => s.lang);
  const decide = useNaadi((s) => s.decide);
  const [phase, setPhase] = useState<'idle' | 'ring' | 'talk' | 'end'>('idle');
  const [line, setLine] = useState(0);
  const [reply, setReply] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const r = getModel().loom.rul;
  const lines = T.script(heroName(lang), r ? r.p50.toFixed(0) : '—', cost.best.when, inr(cost.best.E), inr(cost.unplanned));

  const hush = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  };
  /** Say a line aloud when the browser can (a voice for the language, else captions only), then go on. */
  const say = (text: string, next?: () => void) => {
    const fallback = () => { timer.current = window.setTimeout(() => next?.(), Math.max(2200, text.length * 55)); };
    if (typeof speechSynthesis === 'undefined') return fallback();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = VOICE[lang];
    const v = speechSynthesis.getVoices().find((x) => x.lang.replace('_', '-').startsWith(VOICE[lang]) || x.lang.startsWith(lang));
    if (!v && lang !== 'en') return fallback();
    if (v) u.voice = v;
    u.rate = 0.95;
    u.onend = () => next?.();
    u.onerror = () => fallback();
    speechSynthesis.speak(u);
  };
  const read = (i: number) => {
    setLine(i);
    if (i < lines.length) say(lines[i], () => read(i + 1));
  };
  const answer = () => { setPhase('talk'); setReply(null); read(0); };
  const close = () => { hush(); setPhase('idle'); setReply(null); };
  const key = (k: '1' | '2' | '9') => {
    if (phase !== 'talk' || reply) return;
    hush();
    if (k === '9') { read(0); return; }
    const by = { name: T.by, device: 'ivr' };
    const text = k === '1' ? T.approved(cost.best.when) : T.later;
    decide(k === '1' ? 'approved' : 'snoozed', by);
    setReply(text);
    setLine(lines.length);
    say(text, () => setPhase('end'));
  };
  useEffect(() => () => hush(), []);
  useEffect(() => {
    if (phase === 'idle') return;
    dialog.current?.focus();
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === '1' || e.key === '2' || e.key === '9') key(e.key);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  return (
    <>
      <button type="button" className="btn" onClick={() => setPhase('ring')} title={T.ringHint}><Icon name="message" />{T.ring}</button>
      {phase !== 'idle' && (
        <div className="call-back" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
          <div ref={dialog} className="call" role="dialog" aria-modal="true" aria-labelledby="call-h" tabIndex={-1}>
            <p className="call-tag mono">{T.staged}</p>
            <p className="call-in">{phase === 'ring' ? T.incoming : T.speaking}</p>
            <h2 id="call-h">{T.from}</h2>
            {phase === 'ring' ? (
              <div className="call-row">
                <button type="button" className="btn primary" onClick={answer}>{T.answer}</button>
                <button type="button" className="btn" onClick={close}>{T.decline}</button>
              </div>
            ) : (
              <>
                <ol className="call-cap" aria-label={T.captions} aria-live="polite">
                  {lines.map((l, i) => <li key={i} className={i === line ? 'is-now' : i < line ? 'is-said' : ''}>{l}</li>)}
                  {reply && <li className="is-now is-reply">{reply}</li>}
                </ol>
                <div className="call-pad" role="group" aria-label="Keypad">
                  {([['1', T.press1], ['2', T.press2], ['9', T.press9]] as const).map(([k, label]) => (
                    <button key={k} type="button" disabled={!!reply} onClick={() => key(k)}><b>{k}</b><span>{label}</span></button>
                  ))}
                </div>
                <button type="button" className="btn call-end" onClick={close}>{T.end}</button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
