'use client';
// The command palette (docs/23 §7): go to any machine in any kind of shed, any view, rule or repair
// step, a worker's note, or an action, by typing in English, हिंदी or मराठी. It never approves a
// repair: "Go to the repair decision" only takes you there. A native <dialog>: focus stays inside,
// Esc closes, and focus returns to what opened it. Loaded on first open, with all three
// languages' text, so one search matches all of them at once.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useNaadi } from '@/lib/store';
import { useUi, type UiText } from '@/lib/ui-text';
import { HI } from '@/lib/text/hi';
import { MR } from '@/lib/text/mr';
import { translate } from '@/lib/i18n';
import { NAV, hrefOf } from '@/lib/nav';
import { RULES } from '@/lib/rulebook';
import { SHEDS, SHED_IDS, type ShedId } from '@/lib/model/sheds';
import { FAULTS, activeBearing, activeSetup, heroId } from '@/lib/model/setup';
import { procedureFor } from '@/lib/repair/procedures';
import { KIND_WORDS, SHED_WORDS, score } from '@/lib/search';
import { Icon } from './Icons';

type Group = 'action' | 'machine' | 'note' | 'view' | 'rule' | 'step';
interface Item { id: string; group: Group; label: string; hint?: string; terms: string[]; go: () => void }
const RECENT = 'naadi-palette-recent';
const ORDER: Group[] = ['action', 'machine', 'note', 'view', 'rule', 'step'];

export function Palette({ onClose }: { onClose: () => void }) {
  const P = useUi().palette;
  const EN = useUi();
  const router = useRouter();
  const lang = useNaadi((s) => s.lang);
  const dlg = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const finish = useRef<() => void>(() => {});
  const [at, setAt] = useState(0);
  const [recent] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(RECENT) ?? '[]'); } catch { return []; } });

  // the shed a machine belongs to becomes the setup before its page opens
  // a machine in another kind of shed: a full load with the shed in the address, which the app
  // reads before it renders (switching the setup first would race the setup bar's own address)
  const toMachine = (shed: ShedId, id: string) => {
    // a full load on purpose: the shed in the address is read before the page renders
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (useNaadi.getState().setup.shed !== shed) window.location.assign(`/machine/${id}?shed=${shed}`);
    else router.push(`/machine/${id}`);
  };
  const all = (pick: (t: UiText) => string) => [pick(EN), pick(HI), pick(MR)];

  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    const hero = heroId();
    const st = useNaadi.getState;
    const A = (k: keyof UiText['palette']['actions']) => all((t) => t.palette.actions[k]);
    out.push(
      { id: 'a:replay', group: 'action', label: P.actions.replay, terms: A('replay'), go: () => { router.push('/floor'); st().setIndex(0); window.setTimeout(() => document.querySelector<HTMLElement>('[data-tour="replay"]')?.click(), 700); } },
      { id: 'a:case', group: 'action', label: P.actions.case, terms: A('case'), go: () => router.push(`/machine/${hero}`) },
      // the palette's Enter or click is the gesture that lets the stethoscope's sound start
      { id: 'a:listen', group: 'action', label: P.actions.listen, terms: [...A('listen'), 'नाडी परीक्षा', 'stethoscope'], go: () => { router.push('/floor'); st().setListening(true); } },
      { id: 'a:passport', group: 'action', label: P.actions.passport, terms: [...A('passport'), 'print', 'passport'], go: () => router.push(`/machine/${hero}/passport`) },
      { id: 'a:approve', group: 'action', label: P.actions.approve, terms: [...A('approve'), 'approve', 'मंज़ूर', 'मंजूर', 'decision'], go: () => { router.push('/floor'); window.setTimeout(() => document.querySelector<HTMLElement>('.decision .actions .btn')?.focus(), 700); } },
      { id: 'a:drawer', group: 'action', label: P.actions.drawer, terms: A('drawer'), go: () => { router.push('/floor'); st().setDrawer('half'); } },
    );
    for (const shed of SHED_IDS) {
      const S = SHEDS[shed];
      const other = shed !== activeSetup().shed;
      for (const m of S.machines) {
        out.push({ id: `m:${shed}:${m.id}`, group: 'machine', label: m.name, hint: other ? P.otherShed(S.label.toLowerCase()) : S.label,
          terms: [m.name, m.id, m.tag, ...KIND_WORDS[m.kind], ...SHED_WORDS[shed], S.place], go: () => toMachine(shed, m.id) });
      }
      const n = S.note;
      out.push({ id: `n:${shed}`, group: 'note', label: `“${n.mr}”`, hint: `${P.note(n.who)} · ${S.label}`, terms: [n.mr, n.en, n.who, 'khat', 'knock'],
        go: () => toMachine(shed, S.hero) });
    }
    for (const n of NAV) out.push({ id: `v:${n.key}`, group: 'view', label: translate(lang, n.key), terms: [translate('en', n.key), translate('hi', n.key), translate('mr', n.key), n.key.split('.')[1]], go: () => router.push(hrefOf(n, hero)) });
    for (const r of RULES) {
      const f = Object.values(FAULTS).find((x) => x.rule === r.id);
      const names = f ? all((t) => t.faults[f.id] ?? '') : [];
      out.push({ id: `r:${r.id}`, group: 'rule', label: `${r.id} · ${r.name}`, terms: [r.id, r.name, r.family, r.signature, ...names], go: () => router.push(`/rulebook#${r.id}`) });
    }
    const proc = procedureFor(activeSetup().fault, activeBearing().name);
    proc?.steps.forEach((s, i) => out.push({ id: `s:${s.id}`, group: 'step', label: `${i + 1} · ${s.title}`, hint: proc.title, terms: [s.title, String(i + 1)], go: () => router.push(`/repair#step-${s.id}`) }));
    return out;
    // the lists are built for the setup and language the palette opened in
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const shown = useMemo(() => {
    if (!q.trim()) {
      const r = recent.map((id) => items.find((i) => i.id === id)).filter((x): x is Item => !!x);
      return r.length ? r : items.filter((i) => i.group === 'action');
    }
    return items.map((it, k) => ({ it, s: score(q, [it.label, ...it.terms]), k }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || ORDER.indexOf(a.it.group) - ORDER.indexOf(b.it.group) || a.k - b.k)
      .slice(0, 30).map((x) => x.it);
  }, [q, items, recent]);

  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    const back = document.activeElement as HTMLElement | null;
    d.showModal();
    input.current?.focus();
    let done = false;
    const closed = () => { if (done) return; done = true; onClose(); back?.focus?.(); };
    // Esc (cancel), a backdrop click or a choice all end here
    d.addEventListener('close', closed);
    d.addEventListener('cancel', closed);
    finish.current = closed;
    return () => { d.removeEventListener('close', closed); d.removeEventListener('cancel', closed); if (d.open) d.close(); };
  }, [onClose]);

  const choose = (it: Item | undefined) => {
    if (!it) return;
    try { localStorage.setItem(RECENT, JSON.stringify([it.id, ...recent.filter((x) => x !== it.id)].slice(0, 6))); } catch { /* private mode */ }
    dlg.current?.close();
    finish.current();
    it.go();
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setAt((a) => Math.min(shown.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((a) => Math.max(0, a - 1)); }
    else if (e.key === 'Home') { e.preventDefault(); setAt(0); }
    else if (e.key === 'End') { e.preventDefault(); setAt(shown.length - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(shown[at]); }
  };
  useEffect(() => { document.getElementById(`pal-${at}`)?.scrollIntoView({ block: 'nearest' }); }, [at]);

  return (
    <dialog ref={dlg} className="palette" aria-label={P.label} onClick={(e) => { if (e.target === dlg.current) dlg.current?.close(); }}>
      <div className="palette-in">
        <label className="palette-q">
          <Icon name="search" />
          <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} onKeyDown={onKey} placeholder={P.placeholder}
            role="combobox" aria-expanded="true" aria-controls="pal-list" aria-activedescendant={shown.length ? `pal-${at}` : undefined} aria-autocomplete="list" aria-label={P.label} />
        </label>
        {!q.trim() && recent.length > 0 && <p className="palette-head">{P.recent}</p>}
        <ul id="pal-list" role="listbox" aria-label={P.label} className="palette-list">
          {shown.map((it, k) => {
            const head = q.trim() && (k === 0 || shown[k - 1].group !== it.group) ? P.groups[it.group] : null;
            return (
              <li key={it.id} role="presentation">
                {head && <p className="palette-head" aria-hidden="true">{head}</p>}
                <div id={`pal-${k}`} role="option" aria-selected={k === at} className="palette-item" onMouseMove={() => setAt(k)} onClick={() => choose(it)}>
                  <span>{it.label}</span>{it.hint && <em>{it.hint}</em>}
                </div>
              </li>
            );
          })}
        </ul>
        {!shown.length && <p className="palette-empty" role="status">{P.empty}</p>}
        <p className="palette-keys" aria-hidden="true">{P.keys}</p>
      </div>
    </dialog>
  );
}
