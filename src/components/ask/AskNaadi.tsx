'use client';
// Ask NAADI: a help desk beside the case file and the repair bench. Questions are answered only
// from NAADI's rulebook, procedures, glossary and this machine's computed facts; each answer says
// who wrote it (a Lyzr agent, a saved answer, or the offline passage) and which passages it used.
// Suggested questions fit the page; the repair bench adds one about the step on screen.
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useNaadi } from '@/lib/store';
import { heroName, setupToQuery } from '@/lib/model/setup';
import { useReducedMotion } from '@/lib/hooks';
import { Icon } from '@/components/shell/Icons';
import { SUGGESTED } from '@/lib/ai/prompts';

interface Turn { q: string; text?: string; source?: 'saved' | 'lyzr' | 'offline'; passages?: { title: string; source: string }[]; reason?: string; error?: string }

const BY = { saved: 'Answered by a Lyzr agent, saved with the app', lyzr: 'Answered just now by a Lyzr agent', offline: 'From NAADI’s documents (no model)' } as const;
const WHY: Record<string, string> = { 'not-configured': 'no Lyzr agent is set up on the server', cap: 'today’s call budget is used up', 'unchecked-number': 'the model’s answer used a number not in NAADI’s documents', auth: 'the Lyzr key was rejected', 'rate-limit': 'rate limited', network: 'could not reach Lyzr' };

export function AskNaadi({ page, step }: { page: 'case' | 'repair'; step?: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const lang = useNaadi((s) => s.lang);
  const setup = useNaadi((s) => s.setup);
  const reduced = useReducedMotion();
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: reduced ? 'auto' : 'smooth' }); }, [turns, reduced]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open]);

  const ask = async (question: string) => {
    const text = question.trim();
    if (text.length < 3 || busy) return;
    setQ('');
    setBusy(true);
    setTurns((t) => [...t, { q: text }]);
    try {
      const r = await fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question: text, lang, setup: setupToQuery(setup) }) });
      const j = (await r.json()) as Turn & { error?: string };
      setTurns((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, ...j } : x)));
    } catch {
      setTurns((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, error: 'Could not reach the server.' } : x)));
    } finally {
      setBusy(false);
    }
  };

  const chips = [...(step ? [`Explain this step: ${step}`] : []), ...SUGGESTED[page](heroName())];
  return (
    <>
      <button type="button" className="ask-fab" aria-expanded={open} aria-controls="ask-sheet" onClick={() => setOpen(!open)}>
        <Icon name="message" />Ask NAADI
      </button>
      <AnimatePresence>
        {open && (
          <motion.aside id="ask-sheet" className="ask-sheet" role="dialog" aria-label="Ask NAADI"
            initial={{ opacity: 0, x: reduced ? 0 : 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: reduced ? 0 : 24 }} transition={{ duration: reduced ? 0 : 0.24, ease: [0.2, 0, 0, 1] }}>
            <header className="ask-head">
              <div><h2>Ask NAADI</h2><p>Answers only from NAADI&apos;s rulebook, procedures and this machine&apos;s facts.</p></div>
              <button type="button" className="btn-quiet" onClick={() => setOpen(false)} aria-label="Close Ask NAADI">Close</button>
            </header>
            <div className="ask-list" ref={list} aria-live="polite">
              {!turns.length && (
                <div className="ask-chips">
                  {chips.map((c) => <button type="button" key={c} onClick={() => void ask(c)}>{c}</button>)}
                </div>
              )}
              {turns.map((t, i) => (
                <div key={i} className="ask-turn">
                  <p className="ask-q">{t.q}</p>
                  {t.error ? <p className="ask-a is-err">{t.error}</p>
                    : !t.text ? <p className="ask-a is-busy">Reading NAADI&apos;s documents…</p>
                    : (
                      <div className="ask-a" lang={t.source === 'offline' ? 'en' : lang}>
                        <p>{t.text}</p>
                        <p className={`ask-by${t.source !== 'offline' ? ' is-model' : ''}`}>{t.source !== 'offline' && <Icon name="spark" />}{BY[t.source!]}{t.reason && t.source === 'offline' ? ` · ${WHY[t.reason] ?? t.reason}` : ''}{t.source !== 'offline' ? ' · numbers checked' : ''}</p>
                        {!!t.passages?.length && (
                          <details className="ask-src"><summary>From {t.passages.length} {t.passages.length === 1 ? 'passage' : 'passages'}</summary>
                            <ul>{t.passages.map((p) => <li key={p.title}><b>{p.source}</b> · {p.title}</li>)}</ul>
                          </details>
                        )}
                      </div>
                    )}
                </div>
              ))}
              {!!turns.length && !busy && (
                <div className="ask-chips is-more">{chips.filter((c) => !turns.some((t) => t.q === c)).slice(0, 3).map((c) => <button type="button" key={c} onClick={() => void ask(c)}>{c}</button>)}</div>
              )}
            </div>
            <form className="ask-form" onSubmit={(e) => { e.preventDefault(); void ask(q); }}>
              <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} maxLength={300} placeholder={lang === 'en' ? 'Ask about this machine or repair' : lang === 'hi' ? 'इस मशीन या मरम्मत के बारे में पूछें' : 'या मशीन किंवा दुरुस्तीबद्दल विचारा'} aria-label="Your question" />
              <button type="submit" className="btn primary" disabled={busy || q.trim().length < 3}>Ask</button>
            </form>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}
