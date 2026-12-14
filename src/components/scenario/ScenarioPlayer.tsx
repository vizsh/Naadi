'use client';
// The scenario player. A scenario is a real day in a small factory, played by the app itself: it
// switches to the scenario's setup, then drives the real pages (it navigates, scrolls, presses the
// real buttons) while a narrator tells the story. Three things keep it honest and easy to follow:
//
//  - a spotlight: the rest of the page dims and ink registration marks frame what the narrator is
//    talking about, gliding from one thing to the next;
//  - captions that follow the voice word by word (the clip's own playback position);
//  - the transparency rail: what NAADI computes at this beat, as tool calls and their results,
//    read from the model (lib/demo/scenarios.ts traceFor), with what is live and what is staged.
//
// Pages change behind a shutter that indexes like a card reader, so a scenario never shows a page
// loading. Act cards lay the hero's real fortnight out on the card clock; the ending adds up what
// was averted. The visitor's own setup, decisions and log are put back when it ends. Any click or
// key pauses (space resumes, arrows skip, Escape stops); the panel never leaves the screen.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { useNaadi } from '@/lib/store';
import { getModel } from '@/lib/model';
import { N_PAST } from '@/lib/model/core';
import { BASE_SCENARIO } from '@/lib/model/decide';
import { activeFault, activeSetup, activeShed, heroId, setActiveSetup, ORDERS, POWER_LABEL, KIT, WEAR, FLOOR } from '@/lib/model/setup';
import { useReducedMotion } from '@/lib/hooks';
import { getNarrator, type Clip } from '@/lib/demo/voice';
import STORIES from '@/lib/demo/stories.json';
import { SCENARIOS, SCEN_IDS, traceFor, type ActionId, type Beat, type Prov, type ScenId, type Trace } from '@/lib/demo/scenarios';
import { Icon } from '@/components/shell/Icons';
import { useUi } from '@/lib/ui-text';
import { START } from '@/components/tour/start';
import { SCENARIO, SNAP, type ScenarioPick } from './start';
import { ActCard, Impact, IntroCard } from './Cards';

type Line = { id: string; caption: string; hi?: { caption: string }; mr?: { caption: string } };
const captionsFor = (id: ScenId, lang: string): Record<string, string> => {
  const lines = (STORIES as unknown as { scenarios: Record<string, { lines: Line[] }> }).scenarios[id]?.lines ?? [];
  return Object.fromEntries(lines.map((l) => [l.id, lang === 'hi' ? l.hi?.caption ?? l.caption : lang === 'mr' ? l.mr?.caption ?? l.caption : l.caption]));
};

class Stopped extends Error {}
interface Target { el?: Element | null; rect?: () => DOMRect | null; tag?: string; pad?: number }
interface Ctx {
  go: (path: string) => Promise<void>;
  find: (sel: string, ms?: number) => Promise<HTMLElement>;
  focus: (t: Target | null) => void;
  point: (el: Element, dx?: number, dy?: number) => Promise<void>;
  press: (el: HTMLElement) => Promise<void>;
  scroll: (el: Element | number, offset?: number) => Promise<void>;
  wait: (ms: number) => Promise<void>;
  /** how long this beat's line lasts, at the current speed */
  clipMs: () => number;
  /** how far through its line the beat is, 0 to 1 */
  progress: () => number;
}

const desktop = () => window.matchMedia('(min-width: 1100px)').matches;
/** the hero's row in the card record: its label's height, across the whole record (labels and cards) */
const heroRow = (): DOMRect | null => {
  const lab = document.querySelector(`.view-floor .cards g.dd-label[data-m="${heroId()}"]`);
  const rec = lab?.closest('.dd');
  if (!lab || !rec) return null;
  const a = lab.getBoundingClientRect(), b = rec.getBoundingClientRect();
  return new DOMRect(b.left, a.top - 4, b.width, a.height + 8);
};
const caseRegion = async (c: Ctx, sel: string, tag: string, dx = 0, dy = 0) => {
  await c.go(`/machine/${heroId()}`);
  useNaadi.getState().setIndex(N_PAST - 1);
  const el = await c.find(`.view-case ${sel}`);
  await c.scroll(el, 96);
  c.focus({ el, tag });
  await c.point(el, dx, dy);
  return el;
};

/** What the app does at each kind of beat. Every press is a real button on a real page. */
const ACTIONS: Partial<Record<ActionId, (c: Ctx, tag: string, x: { sealed: () => void; inspect: boolean }) => Promise<void>>> = {
  setup: async (c, tag) => {
    await c.go('/floor');
    await c.scroll(0);
    const bar = await c.find('.setup-bar');
    c.focus({ el: bar, tag, pad: 6 });
    await c.point(bar, -0.28, 0);
  },
  floor: async (c, tag) => {
    await c.go('/floor');
    if (desktop()) { useNaadi.getState().setDrawer('half'); await c.wait(320); }
    const rec = await c.find('.view-floor .cards');
    await c.scroll(rec, 90);
    c.focus({ el: rec, tag });
    await c.wait(Math.min(2600, c.clipMs() * 0.25));
    c.focus({ rect: heroRow, tag });
    const lab = document.querySelector(`.view-floor .cards g.dd-label[data-m="${heroId()}"]`);
    if (lab) await c.point(lab, 0.1, 0);
  },
  replay: async (c, tag) => {
    await c.go('/floor');
    useNaadi.getState().setDrawer('closed');
    await c.wait(250);
    const shed = await c.find('.shed-wrap');
    await c.scroll(shed, 70);
    c.focus({ el: shed, tag, pad: 4 });
    const btn = await c.find('[data-tour="replay"]');
    await c.point(btn);
    await c.press(btn);
  },
  listen: async (c, tag) => {
    await c.go('/floor');
    const shed = await c.find('.shed-wrap');
    await c.scroll(shed, 70);
    c.focus({ el: shed, tag, pad: 4 });
    const btn = await c.find('[data-tour="listen"]');
    await c.point(btn);
    await c.press(btn);
    await c.find('.stetho', 8000);
    await c.wait(400);
    window.dispatchEvent(new CustomEvent('naadi:stethoscope', { detail: { id: heroId(), slow: true } }));
    await c.wait(Math.max(2600, c.clipMs() * 0.55));
    useNaadi.getState().setListening(false);
  },
  spectrum: async (c, tag) => { await caseRegion(c, '.region.spec', tag, 0.05, -0.05); },
  forecast: async (c, tag) => { await caseRegion(c, '.region.rul', tag, 0.1, 0); },
  causes: async (c, tag) => {
    const el = await caseRegion(c, '.region.why', tag, -0.2, -0.2);
    const top = el.querySelector('.post.is-top');
    if (top) { await c.wait(Math.min(1800, c.clipMs() * 0.2)); await c.point(top, -0.3, 0); }
  },
  windows: async (c, tag) => {
    const el = await caseRegion(c, '.region.cost', tag, -0.3, -0.3);
    const rows = [...el.querySelectorAll<HTMLElement>('.win:not(.win-head)')];
    const step = Math.min(2600, c.clipMs() / (rows.length + 1.6));
    for (const r of rows) { c.focus({ el: r, tag, pad: 6 }); await c.point(r, -0.32, 0); await c.wait(step); }
    const best = el.querySelector<HTMLElement>('.win.is-best');
    if (best) { c.focus({ el: best, tag, pad: 6 }); await c.point(best, -0.32, 0); }
  },
  agents: async (c, tag) => {
    await c.go('/agents');
    const run = await c.find('[data-tour="run-agents"]');
    await c.scroll(run, 140);
    c.focus({ el: document.querySelector('.agent-stage') ?? run, tag, pad: 6 });
    await c.point(run);
    await c.press(run);
  },
  approve: async (c, tag, x) => {
    await c.go('/agents');
    let gate = document.querySelector<HTMLElement>('[data-tour="approve"]');
    if (!gate) {
      const run = document.querySelector<HTMLElement>('[data-tour="run-agents"]');
      if (run && !document.querySelector('.agent-gate')) await c.press(run);
      gate = await c.find('[data-tour="approve"]', 16000).catch((e) => { if (e instanceof Stopped) throw e; return null; });
    }
    c.focus({ el: document.querySelector('.agent-gate') ?? gate, tag, pad: 8 });
    if (!gate) return;
    await c.point(gate);
    await c.wait(Math.max(0, c.clipMs() * 0.3 - 700));
    await c.press(gate);
    x.sealed();
  },
  repair: async (c, tag, x) => {
    await c.go('/repair');
    const grid = await c.find('.rp-grid');
    await c.scroll(grid, 90);
    c.focus({ el: grid, tag, pad: 4 });
    if (x.inspect) {
      const look = [...document.querySelectorAll<HTMLElement>('.rp-rail button')].find((b) => /inside the old bearing/i.test(b.textContent ?? ''));
      if (look) { await c.point(look); await c.press(look); }
      return;
    }
    const each = Math.min(1900, c.clipMs() / 4.2);
    for (let j = 0; j < 3; j++) {
      const next = document.querySelector<HTMLElement>('.rp-nav .btn.primary');
      if (!next) break;
      await c.point(next);
      await c.press(next);
      await c.wait(each);
    }
  },
};

type Mode = 'intro' | 'act' | 'page' | 'impact';
interface Now { id: ScenId; i: number; beat: Beat; mode: Mode }
const KEEP = ['setup', 'decision', 'log', 'repairs', 'scenario', 'useNote', 'drawer', 'index', 'selected', 'listening'] as const;

export function ScenarioPlayer() {
  const router = useRouter();
  const path = usePathname();
  const pathRef = useRef(path);
  useEffect(() => { pathRef.current = path; }, [path]);
  const reduced = useReducedMotion();
  const S = useUi().scen, D = useUi().demo;
  const lang = useNaadi((s) => s.lang);

  const [on, setOn] = useState(false);
  const [now, setNow] = useState<Now | null>(null);
  const [trace, setTrace] = useState<{ t: Trace | null; prov: Prov; key: string }>({ t: null, prov: 'live', key: '' });
  const [shut, setShut] = useState<string | null>(null);
  const [cur, setCur] = useState<{ x: number; y: number; down: boolean } | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [rail, setRail] = useState(true);
  const [ended, setEnded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [all, setAll] = useState(false);

  const abort = useRef<AbortController | null>(null);
  const pausedRef = useRef(false);
  const skipRef = useRef(false);
  const jumpRef = useRef<number | null>(null);
  const rateRef = useRef(1);
  const clipRef = useRef<Clip | null>(null);
  const clipMsRef = useRef(8000);
  const target = useRef<Target | null>(null);
  const snap = useRef<Record<string, unknown> | null>(null);
  const origin = useRef<string>('/');
  const allRef = useRef(false);
  const panel = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLElement>(null);
  const capRef = useRef<HTMLParagraphElement>(null);
  const traceRef = useRef<HTMLOListElement>(null);
  const playRef = useRef<(id: ScenId, from?: number) => Promise<void>>(async () => {});
  const nowRef = useRef<Now | null>(null);
  const endedRef = useRef(false);
  useEffect(() => { nowRef.current = now; endedRef.current = ended; }, [now, ended]);

  // ---------------------------------------------------------------- stop and restore
  const restoreState = useCallback((keepSetup: boolean) => {
    const s = snap.current;
    if (!s) return;
    const back = { ...s } as Record<string, unknown>;
    if (keepSetup) delete back.setup;
    useNaadi.setState(back as Partial<ReturnType<typeof useNaadi.getState>>);
    if (!keepSetup) setActiveSetup(s.setup as ReturnType<typeof activeSetup>);
    snap.current = null;
    try { sessionStorage.removeItem(SNAP); } catch { /* none */ }
  }, []);

  const stop = useCallback((how: 'close' | 'explore' | 'silent' = 'close') => {
    abort.current?.abort(); abort.current = null;
    getNarrator().stop();
    target.current = null;
    setOn(false); setNow(null); setCur(null); setShut(null); setEnded(false); setPaused(false); pausedRef.current = false; setAll(false); allRef.current = false;
    if (how === 'silent') return;
    restoreState(how === 'explore');
    if (how === 'close' && pathRef.current !== origin.current) router.push(origin.current);
  }, [restoreState, router]);

  const pause = useCallback((p: boolean) => {
    pausedRef.current = p;
    setPaused(p);
    if (p) getNarrator().pause(); else getNarrator().resume();
  }, []);

  /** Go to beat k of the playing scenario (skips the current line; after the ending, plays again from k). */
  const jump = useCallback((k: number) => {
    const n = nowRef.current;
    if (!n) return;
    const to = Math.max(0, Math.min(SCENARIOS[n.id].beats.length - 1, k));
    jumpRef.current = to;
    if (pausedRef.current) pause(false);
    skipRef.current = true;
    getNarrator().skip();
    if (endedRef.current) { setEnded(false); void playRef.current(n.id, to); }
  }, [pause]);
  const jumpBy = useCallback((d: number) => { const n = nowRef.current; if (n) jump(n.i + d); }, [jump]);

  // ---------------------------------------------------------------- the engine
  const play = useCallback(async (id: ScenId, from = 0) => {
    abort.current?.abort();
    const ac = new AbortController();
    abort.current = ac;
    const sig = ac.signal;
    const sc = SCENARIOS[id];
    const narrator = getNarrator();
    const st = useNaadi.getState();
    const lang0 = st.lang;
    // the visitor's own state, kept once per sitting and put back at the end
    if (!snap.current) {
      // a snapshot left by a scenario cut short by a reload is the visitor's real state, not this one
      let kept: Record<string, unknown> | null = null;
      try { kept = JSON.parse(sessionStorage.getItem(SNAP) ?? 'null'); } catch { /* none */ }
      snap.current = kept ?? Object.fromEntries(KEEP.map((k) => [k, st[k]]));
      origin.current = pathRef.current || '/';
      try { sessionStorage.setItem(SNAP, JSON.stringify(snap.current)); } catch { /* none */ }
    }
    // the scenario's world: its setup, the base switches, the worker's note in
    setActiveSetup(sc.setup);
    st.setSetup(sc.setup);
    st.setScenario(BASE_SCENARIO);
    st.setUseNote(true);
    st.setListening(false);
    // a phone starts with the rail folded away; the panel's ticker carries the latest line
    if (window.matchMedia('(max-width: 1179px)').matches) setRail(false);
    target.current = null;
    setOn(true); setEnded(false); setPaused(false); pausedRef.current = false; setBlocked(false); setShut(null);
    setNow({ id, i: from, beat: sc.beats[from], mode: sc.beats[from].do === 'open' ? 'intro' : sc.beats[from].do === 'act' ? 'act' : sc.beats[from].do === 'finale' ? 'impact' : 'page' });
    setLoading(true);
    await narrator.load(lang0 === 'hi' ? 'stories-hi' : 'stories');
    setLoading(false);
    if (sig.aborted) return;

    const live = () => { if (sig.aborted) throw new Stopped(); };
    const wait = async (ms: number) => {
      let left = ms;
      while (left > 0) {
        live();
        if (skipRef.current) return;
        const step = Math.min(left, 50);
        await new Promise((r) => window.setTimeout(r, step));
        if (!pausedRef.current) left -= step * rateRef.current;
      }
    };
    let shutAt = 0;
    const open = () => { if (shutAt) { shutAt = 0; setShut(null); } };
    const ctx: Ctx = {
      wait,
      clipMs: () => clipMsRef.current,
      progress: () => clipRef.current?.progress() ?? 0,
      go: async (to) => {
        live();
        if (pathRef.current === to) return;
        const where = to.startsWith('/machine') ? S.pages.machine : S.pages[to] ?? to;
        setCur(null);
        target.current = null;
        setShut(where); shutAt = performance.now();
        await wait(reduced ? 0 : 320);
        router.push(to);
        for (let i = 0; i < 120 && pathRef.current !== to; i++) await wait(80);
        await wait(380);
        // a page that never shows its target still opens after a while
        const t0 = shutAt;
        window.setTimeout(() => { if (shutAt === t0) open(); }, 5000);
      },
      find: async (sel, ms = 9000) => {
        for (let t = 0; t < ms; t += 120) {
          live();
          const el = document.querySelector<HTMLElement>(sel);
          if (el) return el;
          await wait(120);
        }
        open();
        throw new Error(`scenario: ${sel} not found`);
      },
      focus: (t) => { target.current = t; open(); },
      point: async (el, dx = 0, dy = 0) => {
        live();
        if (skipRef.current) return;
        open();
        const r = el.getBoundingClientRect();
        setCur({ x: r.left + r.width * (0.5 + dx), y: r.top + r.height * (0.5 + dy), down: false });
        await wait(reduced ? 60 : 700);
      },
      press: async (el) => {
        live();
        if (skipRef.current) return;
        setCur((p) => (p ? { ...p, down: true } : p));
        await wait(140);
        if (skipRef.current) return;
        el.click();
        setCur((p) => (p ? { ...p, down: false } : p));
        await wait(220);
      },
      scroll: async (el, offset = 80) => {
        live();
        const y = typeof el === 'number' ? el : el.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top: Math.max(0, y), behavior: reduced || shutAt ? 'auto' : 'smooth' });
        await wait(reduced || shutAt ? 60 : 760);
      },
    };

    try {
      for (let i = from; i < sc.beats.length;) {
        jumpRef.current = null;
        live();
        const b = sc.beats[i];
        skipRef.current = false;
        const mode: Mode = b.do === 'open' ? 'intro' : b.do === 'act' ? 'act' : b.do === 'finale' ? 'impact' : 'page';
        setNow({ id, i, beat: b, mode });
        if (mode !== 'page') { target.current = null; setCur(null); open(); }
        if (mode === 'impact') window.scrollTo({ top: 0 });
        const tr = traceFor(b.do, getModel());
        setTrace({ t: tr, prov: b.prov, key: `${id}.${b.id}` });
        // the line and the action start together; the beat ends when both are done
        const caption = captionsFor(id, useNaadi.getState().lang)[b.id] ?? '';
        const clip = narrator.play(`${id}.${b.id}`, caption);
        clipRef.current = clip;
        clipMsRef.current = (narrator.duration(`${id}.${b.id}`, caption) * 1000) / rateRef.current;
        const run = ACTIONS[b.do];
        const acts = run
          ? run(ctx, S.tags[b.do] ?? '', {
            inspect: id === 'stop',
            sealed: () => { const h = useNaadi.getState().log.at(-1)?.hash; setTrace({ t: traceFor('approve', getModel(), { hash: h }), prov: b.prov, key: `${id}.${b.id}.sealed` }); },
          }).catch((e) => { if (e instanceof Stopped) throw e; open(); /* a beat that cannot act here still tells its part */ })
          : Promise.resolve();
        window.setTimeout(() => { if (narrator.audible === false && !narrator.muted) setBlocked(true); }, 450);
        await Promise.all([clip.done, acts]);
        live();
        if (mode === 'act' && !reduced && jumpRef.current === null) await wait(350);
        i = jumpRef.current ?? i + 1;
      }
      clipRef.current = null;
      setEnded(true);
      // all three in a row: the next one starts after a moment on the ending
      const next = SCEN_IDS[SCEN_IDS.indexOf(id) + 1];
      if (allRef.current && next) { await wait(7000); void playRef.current(next); }
    } catch { /* stopped */ }
  }, [S, reduced, router]);

  useEffect(() => { playRef.current = play; }, [play]);
  // captions follow the language picked now, even mid-scenario; the voice stays the one it started in
  const nowId = now?.id;
  const caps = useMemo(() => (nowId ? captionsFor(nowId, lang) : {}), [nowId, lang]);

  // ---------------------------------------------------------------- starting and stopping
  useEffect(() => {
    const pick = (p: ScenarioPick) => {
      try { sessionStorage.removeItem('naadi-scenario'); } catch { /* none */ }
      allRef.current = p === 'all'; setAll(p === 'all');
      void playRef.current(p === 'all' ? 'rush' : p);
    };
    const onPick = (e: Event) => pick(((e as CustomEvent<{ id?: ScenarioPick }>).detail?.id ?? 'rush') as ScenarioPick);
    const onTour = () => { if (abort.current) stop('close'); };
    window.addEventListener(SCENARIO, onPick);
    window.addEventListener(START, onTour);
    let queued: string | null = null;
    try { queued = sessionStorage.getItem('naadi-scenario'); } catch { /* none */ }
    const t = queued ? window.setTimeout(() => pick((queued!.replace(/^now:/, '') || 'rush') as ScenarioPick), queued.startsWith('now:') ? 0 : 1200) : 0;
    return () => { window.removeEventListener(SCENARIO, onPick); window.removeEventListener(START, onTour); window.clearTimeout(t); };
  }, [stop]);

  useEffect(() => () => { abort.current?.abort(); }, []);

  // the shell steps aside, and on a wide screen the page makes room for the rail
  useEffect(() => {
    const b = document.body;
    if (on) b.setAttribute('data-scenario', rail ? 'rail' : 'on'); else b.removeAttribute('data-scenario');
    return () => b.removeAttribute('data-scenario');
  }, [on, rail]);

  // ---------------------------------------------------------------- captions and the trace follow the voice
  useEffect(() => {
    if (!on) return;
    let raf = 0;
    const tick = () => {
      const p = clipRef.current?.progress() ?? 0;
      const words = capRef.current?.querySelectorAll<HTMLElement>('span');
      if (words) { const n = Math.round(p * words.length * 1.04); words.forEach((w, j) => w.classList.toggle('is-said', j < n)); }
      const lines = traceRef.current?.querySelectorAll<HTMLElement>('li');
      if (lines) { const n = Math.min(lines.length, Math.floor(p * (lines.length + 0.6) + 0.7)); lines.forEach((l, j) => l.classList.toggle('is-on', j < n || ended)); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [on, now, trace, ended]);

  // ---------------------------------------------------------------- the keyboard path, and a click pauses
  useEffect(() => {
    if (!on) return;
    const inside = (n: EventTarget | null) => !!n && (panel.current?.contains(n as Node) || railRef.current?.contains(n as Node) || (n as Element).closest?.('.sc-impact, .sc-intro, .sc-act'));
    const key = (e: KeyboardEvent) => {
      if (!e.isTrusted || inside(e.target)) return;
      if (e.key === 'Escape') { e.preventDefault(); stop('close'); return; }
      if (e.key === ' ' || e.key === 'k') { e.preventDefault(); pause(!pausedRef.current); return; }
      if (e.key === 'ArrowRight') { e.preventDefault(); jumpBy(1); return; }
      if (e.key === 'ArrowLeft') { e.preventDefault(); jumpBy(-1); return; }
      pause(true);
    };
    const down = (e: PointerEvent) => { if (!e.isTrusted || inside(e.target)) return; if (!endedRef.current) pause(true); };
    window.addEventListener('keydown', key, true);
    window.addEventListener('pointerdown', down, true);
    return () => { window.removeEventListener('keydown', key, true); window.removeEventListener('pointerdown', down, true); };
  }, [on, stop, pause, jumpBy]);

  if (!on || !now) return null;
  const sc = SCENARIOS[now.id];
  const beats = sc.beats;
  const speed = (r: number) => { rateRef.current = r; setRate(r); getNarrator().setRate(r); clipMsRef.current = clipMsRef.current * (rate / r); };
  const caption = caps[now.beat.id] ?? '';
  const actN = beats.slice(0, now.i + 1).filter((b) => b.act).length;
  const nextId = SCEN_IDS[SCEN_IDS.indexOf(now.id) + 1] ?? null;
  const setup = activeSetup(), shed = activeShed(), fault = activeFault();

  const controls = (
    <div className="demo-controls">
      <button type="button" className="btn" onClick={() => jump(0)} title={D.restart} aria-label={D.restart}><Icon name="left" /><Icon name="left" /></button>
      <button type="button" className="btn" onClick={() => jumpBy(-1)} aria-label={D.back}><Icon name="left" />{D.back}</button>
      <button type="button" className="btn is-main" onClick={() => pause(!paused)} aria-pressed={paused}><Icon name={paused ? 'play' : 'pause'} />{paused ? D.resume : D.pause}</button>
      <button type="button" className="btn" onClick={() => jumpBy(1)} aria-label={D.next}>{D.next}<Icon name="right" /></button>
      <span className="demo-speed" role="group" aria-label={D.speed} title={D.speed}>
        {[0.75, 1, 1.25, 1.5].map((r) => <button type="button" key={r} aria-pressed={rate === r} onClick={() => speed(r)}>{r}×</button>)}
      </span>
      <button type="button" className="btn" aria-pressed={muted} onClick={() => { getNarrator().setMuted(!muted); setMuted(!muted); }}><Icon name="speaker" />{muted ? D.muted : D.sound}</button>
      <button type="button" className="btn" aria-pressed={rail} aria-controls="sc-rail" onClick={() => setRail(!rail)}><Icon name="eye" />{S.railBtn}</button>
      <button type="button" className="btn" onClick={() => stop('close')}><Icon name="stop" />{D.stop}</button>
    </div>
  );
  const timeline = (
    <div className="demo-timeline sc-timeline" role="group" aria-label={S.titles[now.id]}>
      {beats.map((b, k) => (
        <button type="button" key={b.id} className={`${k < now.i ? 'is-done' : k === now.i ? 'is-now' : ''}${b.act ? ' is-chapter' : ''}`} onClick={() => jump(k)}
          title={b.act ? `${S.act(b.act, 4)}: ${S.acts[now.id][b.act - 1]}` : S.tags[b.do] ?? b.id} aria-label={b.act ? S.acts[now.id][b.act - 1] : S.tags[b.do] ?? b.id} />
      ))}
    </div>
  );
  const rows = trace.t?.lines ?? [];

  return (
    <>
      {/* the letterbox, with the scenario's slate */}
      <div className="sc-frame" aria-hidden="true">
        <div className="sc-bar">
          <span className="mono">{S.scenario(sc.n, SCEN_IDS.length)} · {S.titles[now.id]}{actN ? ` · ${S.act(actN, 4)}` : ''}</span>
          <span className="mono sc-bar-live"><i />{S.live} · {shed.place}</span>
        </div>
        <div className="sc-bar is-bottom" />
      </div>

      <FocusFrame target={target} hidden={paused || now.mode !== 'page'} reduced={reduced} />

      {cur && !reduced && now.mode === 'page' && (
        <motion.div className="tour-cursor" aria-hidden="true" initial={false} animate={{ x: cur.x, y: cur.y, scale: cur.down ? 0.86 : 1 }} transition={{ type: 'spring', stiffness: 160, damping: 28, mass: 1 }}>
          <svg viewBox="0 0 24 24" width="24" height="24"><path d="M3 2.5 20 11l-7.2 1.8L9.5 20z" fill="#17191c" stroke="#f9faf6" strokeWidth="1.4" strokeLinejoin="round" /></svg>
        </motion.div>
      )}

      <div className={`sc-shutter${shut ? ' is-shut' : ''}${reduced ? ' is-still' : ''}`} aria-hidden="true">
        <div className="sc-shutter-in"><p>{S.going} · {shut ?? ''}</p><div className="sc-shutter-cards">{Array.from({ length: 14 }, (_, i) => <span key={i} style={{ '--i': i } as React.CSSProperties} />)}</div></div>
      </div>

      {now.mode === 'intro' && <IntroCard key={`intro-${now.id}`} id={now.id} reduced={reduced} />}
      {now.mode === 'act' && now.beat.act && now.beat.at && <ActCard key={`act-${now.id}-${now.beat.act}`} id={now.id} n={now.beat.act} at={now.beat.at} reduced={reduced} />}
      {now.mode === 'impact' && (
        <div className="sc-impact-wrap">
          <Impact key={`impact-${now.id}`} id={now.id} reduced={reduced} ended={ended} nextTitle={nextId ? S.titles[nextId] : null}
            onNext={() => { if (nextId) void play(nextId); }} onAgain={() => void play(now.id)} onExplore={() => stop('explore')} onClose={() => stop('close')} />
        </div>
      )}

      {/* what NAADI is doing: live tool calls, what is staged, the sum behind the number */}
      <aside id="sc-rail" ref={railRef} className={`sc-rail${rail ? ' is-open' : ''}`} aria-label={S.rail} aria-hidden={!rail}>
        <header className="sc-rail-head">
          <h2>{S.rail}</h2>
          <button type="button" className="sc-rail-x" onClick={() => setRail(false)} aria-label={S.railBtn}><Icon name="right" /></button>
        </header>
        {rows.length > 0 ? (
          <>
            <p className={`sc-prov is-${trace.prov}`}><span className="sc-prov-mark" aria-hidden="true" /><span><strong>{S.prov[trace.prov]}</strong><em>{S.provWhy[trace.prov]}</em></span></p>
            <ol className="sc-trace" ref={traceRef} key={trace.key}>
              {rows.map((l, j) => <li key={j}><code>{l.call}</code><span>{l.out}</span></li>)}
            </ol>
            {trace.t?.formula && <div className="sc-formula"><span>{S.formula}</span><code>{trace.t.formula}</code></div>}
          </>
        ) : (
          <ol className="sc-acts">
            {S.acts[now.id].map((a, k) => <li key={a} className={k + 1 < actN ? 'is-done' : k + 1 === actN ? 'is-now' : ''}><span className="mono">{String(k + 1).padStart(2, '0')}</span>{a}</li>)}
          </ol>
        )}
        <div className="sc-rail-setup">
          <h3>{S.setup}</h3>
          <dl>
            <div><dt>{S.cast.place}</dt><dd>{shed.label} · {shed.place}</dd></div>
            <div><dt>{S.cast.listening}</dt><dd>{KIT[setup.kit].label}</dd></div>
            <div><dt>{S.cast.power}</dt><dd>{POWER_LABEL[setup.power]}</dd></div>
            <div><dt>{S.cast.orders}</dt><dd>{ORDERS[setup.orders].label} · {WEAR[setup.wear].label} wear · {FLOOR[setup.floor].label} floor</dd></div>
          </dl>
          <p className="sc-rail-fault"><span className="mono">{fault.rule}</span> {fault.label}: injected into the synthetic shed. NAADI sees only the cards.</p>
        </div>
      </aside>

      <div className={`tour-panel is-film demo-panel sc-panel${rail ? ' has-rail' : ''}`} ref={panel} role="region" aria-label={S.titles[now.id]} aria-live="off">
        {timeline}
        <p className="demo-caption" ref={capRef} key={`${now.id}.${now.beat.id}`}>{caption.split(' ').filter(Boolean).map((w, k) => <span key={k}>{w} </span>)}</p>
        {!rail && rows.length > 0 && <p className="sc-ticker mono" aria-hidden="true"><b>{rows[rows.length - 1].call}</b> {rows[rows.length - 1].out}</p>}
        {loading && <p className="demo-paused">{S.ready}</p>}
        {blocked && !muted && <button type="button" className="demo-sound" onClick={() => { setBlocked(false); getNarrator().setMuted(false); }}>{D.blocked}</button>}
        {paused && <p className="demo-paused">{D.paused}</p>}
        {all && !ended && <p className="sc-all mono">{S.playAll} · {sc.n}/3</p>}
        {controls}
      </div>
    </>
  );
}

/** The spotlight: the page dims around what the narrator is talking about, and ink registration
 *  marks frame it. It glides between targets on a critically damped follow (no overshoot) and
 *  follows them as the page scrolls or settles; reduced motion jumps instead. */
function FocusFrame({ target, hidden, reduced }: { target: React.RefObject<Target | null>; hidden: boolean; reduced: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const tag = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0, last = performance.now();
    let cur: { x: number; y: number; w: number; h: number } | null = null;
    const tick = (t: number) => {
      const el = box.current;
      const dt = Math.min(64, t - last); last = t;
      const tg = target.current;
      const r = !tg || hidden ? null : tg.rect ? tg.rect() : tg.el && tg.el.isConnected ? tg.el.getBoundingClientRect() : null;
      if (el) {
        if (!r || r.width < 2) { el.classList.remove('is-on'); cur = null; }
        else {
          const pad = tg?.pad ?? 10;
          const bar = Math.round(window.innerHeight * 0.055) + 6;
          const top = Math.max(bar, r.top - pad), bottom = Math.min(window.innerHeight - bar, r.bottom + pad);
          const left = Math.max(4, r.left - pad), right = Math.min(window.innerWidth - 4, r.right + pad);
          const goal = { x: left, y: top, w: Math.max(24, right - left), h: Math.max(24, bottom - top) };
          if (!cur || reduced) cur = goal;
          else { const k = 1 - Math.exp(-dt / 95); cur = { x: cur.x + (goal.x - cur.x) * k, y: cur.y + (goal.y - cur.y) * k, w: cur.w + (goal.w - cur.w) * k, h: cur.h + (goal.h - cur.h) * k }; }
          el.style.transform = `translate(${cur.x}px, ${cur.y}px)`;
          el.style.width = `${cur.w}px`;
          el.style.height = `${cur.h}px`;
          el.classList.toggle('is-low', cur.y < bar + 30);
          el.classList.add('is-on');
          if (tag.current && tag.current.textContent !== (tg?.tag ?? '')) tag.current.textContent = tg?.tag ?? '';
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [hidden, reduced, target]);
  return <div className="sc-focus" ref={box} aria-hidden="true"><i /><i /><i /><i /><span className="sc-focus-tag" ref={tag} /></div>;
}
