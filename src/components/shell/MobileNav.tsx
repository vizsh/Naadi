'use client';
// The phone's navigation: four views a thumb reaches without looking (floor, case, agents, repair)
// and More, a bottom sheet with the rest and the language switch. A native <dialog> traps focus
// and closes on Esc; a tap on the backdrop or a swipe down closes it too, and focus goes back to
// More. Hidden above 720px, where the header's tabs do this job.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { NAV, hrefOf } from '@/lib/nav';
import { useNaadi } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { SHEDS } from '@/lib/model/sheds';
import type { Lang } from '@/lib/model/core';
import { Icon } from './Icons';
import { SoundSwitch } from './Sound';
import { openPalette } from './PaletteHost';
import { useUi } from '@/lib/ui-text';

const ICON: Record<string, string> = { 'nav.scenarios': 'play', 'nav.floor': 'table', 'nav.case': 'eye', 'nav.agents': 'person', 'nav.repair': 'wrench' };
const LANGS: [Lang, string][] = [['en', 'EN'], ['hi', 'हिं'], ['mr', 'मरा']];

export function MobileNav() {
  const path = usePathname() || '/';
  const { t, lang } = useT();
  const Pal = useUi().palette;
  const setLang = useNaadi((s) => s.setLang);
  const hero = SHEDS[useNaadi((s) => s.setup.shed)].hero;
  const sheet = useRef<HTMLDialogElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const drag = useRef<number | null>(null);
  const [dy, setDy] = useState(0);
  const primary = NAV.filter((n) => n.primary);
  const rest = NAV.filter((n) => !n.primary);
  const inMore = rest.some((n) => n.match(path));

  const close = () => { sheet.current?.close(); setDy(0); };
  // a new page closes the sheet
  useEffect(() => { sheet.current?.close(); }, [path]);
  useEffect(() => {
    const d = sheet.current;
    if (!d) return;
    const back = () => more.current?.focus();
    d.addEventListener('close', back);
    return () => d.removeEventListener('close', back);
  }, []);

  return (
    <>
      <nav className="mnav" aria-label={t('nav.views')}>
        {primary.map((n) => (
          <Link key={n.key} href={hrefOf(n, hero)} aria-current={n.match(path) ? 'page' : undefined}>
            <Icon name={ICON[n.key] ?? 'right'} size={20} /><span>{t(n.key)}</span>
          </Link>
        ))}
        <button type="button" ref={more} aria-haspopup="dialog" aria-current={inMore ? 'page' : undefined} onClick={() => sheet.current?.showModal()}>
          <Icon name="explode" size={20} /><span>{t('nav.more')}</span>
        </button>
      </nav>
      <dialog
        ref={sheet}
        className="msheet"
        aria-label={t('nav.more')}
        style={dy ? { transform: `translateY(${dy}px)` } : undefined}
        onClick={(e) => { if (e.target === sheet.current) close(); }}
        onPointerDown={(e) => { if ((e.target as HTMLElement).closest('.msheet-grip')) drag.current = e.clientY; }}
        onPointerMove={(e) => { if (drag.current !== null) setDy(Math.max(0, e.clientY - drag.current)); }}
        onPointerUp={() => { if (drag.current !== null && dy > 70) close(); else setDy(0); drag.current = null; }}
      >
        <div className="msheet-grip" aria-hidden="true"><span /></div>
        <ul className="msheet-list">
          {rest.map((n) => (
            <li key={n.key}><Link href={hrefOf(n, hero)} aria-current={n.match(path) ? 'page' : undefined} onClick={close}>{t(n.key)}<Icon name="right" /></Link></li>
          ))}
        </ul>
        <div className="seg lang msheet-lang" role="group" aria-label={t('nav.language')}>
          {LANGS.map(([id, label]) => <button key={id} type="button" lang={id} aria-pressed={lang === id} onClick={() => setLang(id)}>{label}</button>)}
        </div>
        <button type="button" className="btn msheet-search" onClick={() => { close(); window.setTimeout(openPalette, 50); }}><Icon name="search" />{Pal.open}</button>
        <SoundSwitch className="btn" />
        <button type="button" className="btn msheet-close" onClick={close}>{t('nav.close')}</button>
      </dialog>
    </>
  );
}
