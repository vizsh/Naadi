'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { NAV, hrefOf } from '@/lib/nav';
import { usePathname } from 'next/navigation';
import { useNaadi } from '@/lib/store';
import { useT } from '@/lib/i18n';
import type { Lang } from '@/lib/model/core';
import { SHEDS } from '@/lib/model/sheds';
import { Icon, StatusIcon } from './Icons';
import { stopLive, useLab, useFeedKind, useFeedCards } from '@/lib/lab/live';
import { getFollower } from '@/lib/pair/pair';
import { NetStatus } from './Offline';
import { SoundSwitch } from './Sound';
import { SearchButton } from './PaletteHost';
import { useUi } from '@/lib/ui-text';

const LANGS: { id: Lang; label: string }[] = [
  { id: 'en', label: 'EN' },
  { id: 'hi', label: 'हिं' },
  { id: 'mr', label: 'मरा' },
];

/** While the Live Lab's machine is on the floor, the header says so and offers to stop it. */
function LiveChip({ onLab }: { onLab: boolean }) {
  const live = useFeedKind();
  const cards = useFeedCards(live);
  const state = cards[cards.length - 1]?.state ?? 'normal';
  const source = useLab((s) => s.source, null);
  const Fl = useUi().floor;
  if (!live) return null;
  if (live === 'phone') return (
    <span className="live-chip">
      <StatusIcon state={state} size={13} />
      <Link href="/floor">Live · paired phone</Link>
      <button type="button" onClick={() => getFollower().stop()} aria-label="Stop following the paired phone">Stop</button>
    </span>
  );
  return (
    <span className="live-chip">
      <StatusIcon state={state} size={13} />
      {onLab ? <span>{Fl.liveChip}</span> : <Link href="/lab">Live · {source === 'mic' ? 'microphone' : 'synthesised fan'}</Link>}
      <button type="button" onClick={stopLive} aria-label="Stop the live machine and release the sensor">Stop</button>
    </span>
  );
}

export function Header() {
  const path = usePathname() || '/';
  const { t, lang } = useT();
  const setLang = useNaadi((s) => s.setLang);
  const shed = SHEDS[useNaadi((s) => s.setup.shed)];
  // when the tabs do not fit, faded edges and arrows say there is more, instead of a hidden scroll
  const tabs = useRef<HTMLElement>(null);
  const [edge, setEdge] = useState({ l: false, r: false });
  const measure = () => {
    const n = tabs.current;
    if (!n) return;
    const l = n.scrollLeft > 2, r = n.scrollLeft + n.clientWidth < n.scrollWidth - 2;
    setEdge((e) => (e.l === l && e.r === r ? e : { l, r }));
  };
  const nudge = (d: number) => tabs.current?.scrollBy({ left: d * 220, behavior: 'smooth' });
  useEffect(() => {
    const n = tabs.current;
    if (!n) return;
    const ro = new ResizeObserver(measure);
    ro.observe(n);
    return () => ro.disconnect();
  }, []);
  // keep the current view's tab in sight
  useEffect(() => { tabs.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [path]);
  return (
    <header className="bar" lang={lang}>
      {/* the visible words are the link's name (WCAG 2.5.3); where it goes follows for screen readers */}
      <Link className="brand" href="/">
        <span className="brand-deva" lang="hi">नाडी</span>
        <span className="brand-latn">NAADI</span>
        <span className="sr-only">, {t('nav.home')}</span>
      </Link>
      <div className="site">
        <strong>{shed.place}</strong>
        <span className="chip">{t('demo')}</span>
      </div>
      <div className={`tabs-wrap${edge.l ? ' fade-l' : ''}${edge.r ? ' fade-r' : ''}`}>
        {edge.l && <button type="button" className="tabs-arrow is-l" aria-label={t('nav.earlier')} onClick={() => nudge(-1)}><Icon name="left" /></button>}
        <nav className="tabs" aria-label={t('nav.views')} ref={tabs} onScroll={measure}>
          {NAV.map((n) => (
            <Link key={n.href} href={hrefOf(n, shed.hero)} aria-current={n.match(path) ? 'page' : undefined}>
              {t(n.key)}
            </Link>
          ))}
        </nav>
        {edge.r && <button type="button" className="tabs-arrow is-r" aria-label={t('nav.later')} onClick={() => nudge(1)}><Icon name="right" /></button>}
      </div>
      <div className="bar-end">
        <SearchButton />
        <LiveChip onLab={path.startsWith('/lab')} />
        <NetStatus />
        <SoundSwitch />
        <div className="seg lang" role="group" aria-label="Language">
          {LANGS.map((l) => (
            <button key={l.id} type="button" lang={l.id} aria-pressed={lang === l.id} onClick={() => setLang(l.id)}>
              {l.label}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}
