'use client';
// The owner's decisions on this device: every approve, not now and undo, with the window and
// the expected cost at that moment. Kept in localStorage, so it survives reloads and no signal.
// Each entry is sealed onto a SHA-256 chain (lib/ledger.ts); the log re-checks every seal when it
// is shown and says whether anything was edited after it was written.
import { useEffect, useMemo, useState } from 'react';
import { useNaadi } from '@/lib/store';
import { selfTest, verify } from '@/lib/ledger';
import { Icon } from '@/components/shell/Icons';

const WORD = { approved: 'Approved', snoozed: 'Not now', open: 'Undone' } as const;

export function DecisionLog() {
  const log = useNaadi((s) => s.log);
  const clear = useNaadi((s) => s.clearLog);
  const check = useMemo(() => verify(log), [log]);
  const [hashOk, setHashOk] = useState<boolean | null>(null);
  useEffect(() => { void selfTest().then(setHashOk); }, []);

  if (!log.length) return <p className="fine">No decisions yet. Approvals and undos are kept on this device and sealed one onto the next, so they survive a reload or a lost signal and cannot be edited unnoticed.</p>;

  const download = () => {
    const blob = new Blob([JSON.stringify({ about: 'NAADI decision log. Each hash is SHA-256 over [prev, at, decision, window, expected, powerCut, partInStock, shed, machine] as JSON.', check, entries: log }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `naadi-decision-log-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <ol className="dlog">
        {[...log].reverse().slice(0, 6).map((e) => {
          const d = new Date(e.at);
          return (
            <li key={e.at}>
              <span className="mono">{d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} {d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })}</span>
              <b>{WORD[e.decision]}</b>
              <span>{e.window.split(',')[0]} · {e.expected}{!e.scenario.powerCut ? ' · power cut off' : ''}{!e.scenario.partInStock ? ' · part out of stock' : ''}</span>
              <span className="dlog-seal mono" title={e.hash ? `SHA-256 ${e.hash}\nover the previous seal ${e.prev}` : 'Written before entries were sealed'}>{e.hash ? `#${e.hash.slice(0, 8)}` : 'unsealed'}</span>
            </li>
          );
        })}
      </ol>
      <p className={`dlog-check${check.ok ? '' : ' is-broken'}`} role="status">
        <Icon name={check.ok ? 'check' : 'stop'} />
        {check.ok
          ? <span>Chain verified: {check.sealed} {check.sealed === 1 ? 'entry' : 'entries'}, each sealed over the one before{check.legacy ? `; ${check.legacy} older ${check.legacy === 1 ? 'entry was' : 'entries were'} written before sealing` : ''}.{hashOk === false ? ' This browser’s SHA-256 disagrees with the page’s; do not trust the check here.' : ''}</span>
          : <span>Broken at entry {(check.brokenAt ?? 0) + 1}: it was changed, removed or reordered after it was written.</span>}
      </p>
      <p className="fine">Kept on this device only. <button type="button" className="btn-quiet" onClick={download}>Download the log</button> <button type="button" className="btn-quiet" onClick={clear}>Clear the log</button></p>
    </>
  );
}
