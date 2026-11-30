'use client';
// The repair steps in Hindi or Marathi: translations saved with the app first, then this
// browser's own copies, then a live call for exactly the strings on screen (one call per step,
// remembered in localStorage). English when nothing is available, and the caller says so.
import { useEffect, useMemo, useState } from 'react';
import type { Lang } from '@/lib/model/core';
import SAVED from '@/data/lyzr/procedures.json';
import BUNDLED from '@/lib/i18n-steps.json';
import { sid } from './strings';

type Table = Record<string, string>;
// the translations that ship with the app come first, then any a Lyzr agent saved
const bundled = BUNDLED as Partial<Record<Lang, Table>>;
const lyzr = SAVED as Partial<Record<Lang, Table>>;
const saved: Partial<Record<Lang, Table>> = { hi: { ...lyzr.hi, ...bundled.hi }, mr: { ...lyzr.mr, ...bundled.mr } };
const LS = (lang: Lang) => `naadi-tr-${lang}`;
const read = (lang: Lang): Table => { try { return JSON.parse(localStorage.getItem(LS(lang)) ?? '{}'); } catch { return {}; } };

export function useTranslated(lang: Lang, strings: string[]) {
  const [local, setLocal] = useState<Table>({});
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'unavailable'>('idle');
  const key = strings.join('\u0001');

  useEffect(() => {
    if (lang === 'en') return;
    let gone = false;
    const mine = read(lang);
    const have = (s: string) => saved[lang]?.[sid(s)] ?? mine[sid(s)];
    const missing = strings.filter((s) => !have(s));
    const t = window.setTimeout(() => { if (!gone) { setLocal(mine); setStatus(missing.length ? 'loading' : 'done'); } }, 0);
    if (missing.length) {
      fetch('/api/translate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lang, strings: missing }) })
        .then((r) => r.json())
        .then((j: { translations?: Table }) => {
          if (gone) return;
          const next = { ...read(lang), ...(j.translations ?? {}) };
          try { localStorage.setItem(LS(lang), JSON.stringify(next)); } catch { /* full or private */ }
          setLocal(next);
          setStatus(missing.every((s) => next[sid(s)]) ? 'done' : 'unavailable');
        })
        .catch(() => { if (!gone) setStatus('unavailable'); });
    }
    return () => { gone = true; window.clearTimeout(t); };
    // `key` stands for the strings
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, key]);

  return useMemo(() => {
    const tr = (s: string) => (lang === 'en' ? s : saved[lang]?.[sid(s)] ?? local[sid(s)] ?? s);
    const complete = lang !== 'en' && strings.every((s) => saved[lang]?.[sid(s)] || local[sid(s)]);
    return { tr, complete, status: lang === 'en' ? 'done' : status };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, local, status, key]);
}
