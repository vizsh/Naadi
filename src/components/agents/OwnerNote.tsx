'use client';
// The note for the owner. Three sources, best first:
// - a phrasing saved once by a Lyzr agent (scripts/lyzr-prebake.ts), shown without any call;
// - a live phrasing by whichever provider the server has (a Lyzr agent, else Claude);
// - the template, which is always there.
// Every phrasing is checked here too: a number not in the facts and the template returns. The note
// says which wrote it, and the facts it was written from are one click away.
import { useEffect, useState } from 'react';
import { getModel } from '@/lib/model';
import { activeSetup, setupKey } from '@/lib/model/setup';
import { checkNumbers, ownerFacts, templateNote, type NarrateInput } from '@/lib/agents/facts';
import SAVED from '@/data/lyzr/notes.json';
import { noteKey } from '@/lib/ai/prompts';
import { Icon } from '@/components/shell/Icons';
import { useUi } from '@/lib/ui-text';

interface Phrased { key: string; text?: string; model?: string; numbers?: number; fallback?: string; unknown?: string[]; source?: 'lyzr' | 'claude' }
interface Saved { text: string; at: string }
const WHY: Record<string, string> = {
  'no-key': 'no AI provider is set up on the server',
  refusal: 'it declined',
  empty: 'no text came back',
  'unchecked-number': 'its draft used a number that is not in the facts',
  auth: 'the key was rejected',
  'rate-limit': 'rate limited',
  cap: 'today’s call budget is used up',
  network: 'could not reach the API',
  error: 'an error',
};
const NAME = { lyzr: 'a Lyzr agent', claude: 'Claude' } as const;

export function OwnerNote({ input }: { input: NarrateInput }) {
  const facts = ownerFacts(getModel(), input);
  const key = JSON.stringify(input);
  const saved = (SAVED as Record<string, Saved>)[noteKey(setupKey(activeSetup()), input)];
  const savedOk = saved && checkNumbers(saved.text, facts).ok ? saved : null;
  const [providers, setProviders] = useState<string[] | null>(null);
  const N = useUi().note;
  const [res, setRes] = useState<Phrased | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    fetch('/api/narrate').then((r) => (r.ok ? r.json() : { providers: [] })).then((j: { providers?: string[] }) => { if (live) setProviders(j.providers ?? []); }).catch(() => { if (live) setProviders([]); });
    return () => { live = false; };
  }, []);
  const ask = async () => {
    setBusy(key);
    try {
      const r = await fetch('/api/narrate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: key });
      const j = (await r.json()) as Omit<Phrased, 'key'>;
      setRes({ key, ...j });
    } catch {
      setRes({ key, fallback: 'network' });
    } finally {
      setBusy(null);
    }
  };
  // a phrasing belongs to the facts it was written from; change a switch and it falls back
  const shown = res && res.key === key ? res : null;
  const live = shown?.text && checkNumbers(shown.text, facts).ok ? shown : null;
  const reason = shown?.fallback ? (WHY[shown.fallback] ?? shown.fallback) : null;
  const text = live?.text ?? savedOk?.text ?? templateNote(facts, input.lang);
  const first = providers?.[0] as 'lyzr' | 'claude' | undefined;
  return (
    <div className="owner-box">
      <p className="owner-note" lang={input.lang}>{text}</p>
      <div className="narrator-row">
        <span className={`narrator-src${live || savedOk ? ' is-model' : ''}`}>
          {live
            ? <><Icon name="spark" />{N.live(NAME[live.source ?? 'claude'], live.numbers ?? 0)}</>
            : savedOk
              ? <><Icon name="spark" />{N.saved(new Date(savedOk.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }))}</>
              : reason ? <>{N.notUsed(first ? NAME[first] : 'the model', reason)}</> : <>{N.template}</>}
        </span>
        {!!providers?.length && (
          <button type="button" className="btn-quiet" disabled={busy === key} onClick={ask}>
            {busy === key ? N.asking(NAME[first!]) : live ? N.again : N.live2(first === 'lyzr' ? 'Lyzr' : 'Claude')}
          </button>
        )}
      </div>
      {providers && !providers.length && !savedOk && <p className="fine">{N.noKey}</p>}
      <details className="facts">
        <summary>{N.facts}</summary>
        <dl>
          {Object.entries(facts).map(([k, v]) => (
            <div key={k}><dt>{k.replace(/([A-Z])/g, ' $1').toLowerCase()}</dt><dd>{Array.isArray(v) ? v.join(' · ') : v}</dd></div>
          ))}
        </dl>
      </details>
    </div>
  );
}
