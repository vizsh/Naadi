'use client';
// What a page says when it stops or does not exist: one line of what happened, one way back.
import Link from 'next/link';
import { useEffect } from 'react';
import { useUi } from '@/lib/ui-text';
import { Icon } from './Icons';

export function ErrorView({ error, retry }: { error?: unknown; retry?: () => void }) {
  const F = useUi().fail;
  useEffect(() => { if (error) console.error('Page stopped:', error); }, [error]);
  const missing = !retry;
  return (
    <section className="region page-fail" aria-labelledby="fail-title">
      <h1 id="fail-title">{missing ? F.notFoundH : F.pageH}</h1>
      <p className="sub">{missing ? F.notFoundP : F.pageP}</p>
      <div className="actions">
        {retry && <button type="button" className="btn primary" onClick={() => retry()}><Icon name="play" />{F.tryAgain}</button>}
        <Link className="btn" href="/floor">{F.toFloor}<Icon name="right" /></Link>
      </div>
    </section>
  );
}
