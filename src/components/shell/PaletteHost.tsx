'use client';
// Opens the command palette: Ctrl/⌘ + K, "/" when not typing, the header's Search button or the
// More sheet. Only this listener is in the first load; the palette itself loads on first open.
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useState } from 'react';
import { useUi } from '@/lib/ui-text';
import { Icon } from './Icons';

const Palette = dynamic(() => import('./Palette').then((m) => m.Palette), { ssr: false });
export const openPalette = () => window.dispatchEvent(new Event('naadi:palette'));

export function PaletteHost() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable;
      if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); setOpen(true); }
      else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); setOpen(true); }
    };
    const ev = () => setOpen(true);
    window.addEventListener('keydown', key);
    window.addEventListener('naadi:palette', ev);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('naadi:palette', ev); };
  }, []);
  const close = useCallback(() => setOpen(false), []);
  return open ? <Palette onClose={close} /> : null;
}

export function SearchButton({ className = 'btn-quiet' }: { className?: string }) {
  const P = useUi().palette;
  return (
    <button type="button" className={`${className} search-btn`} onClick={openPalette} aria-keyshortcuts="Control+K Meta+K /">
      <Icon name="search" /><span>{P.open}</span><kbd aria-hidden="true">Ctrl K</kbd>
    </button>
  );
}
