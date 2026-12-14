'use client';
// Watch the demo: NAADI presents itself, narrated. The real app drives itself (it navigates,
// scrolls, presses the real buttons and scrubs the real replays) while a narrator explains each
// feature through one example, Loom 03's failing bearing, and how to use it.
//
// Sync: each scene is one narration clip (lib/demo/voice.ts). The scene starts its clip and its
// actions together and ends when both are done; the captions follow the clip's playback position.
// The demo always plays the default setup, so every number said is the number on screen, and the
// visitor's own setup is restored afterwards. Any key or click pauses; the panel resumes, skips,
// mutes or stops. Start it from the landing page, `/?film=1` (or `/?tour=1`), or the `naadi:tour`
// event; `&loop=1` loops it for a kiosk. It never approves or sends anything.
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { useNaadi } from '@/lib/store';
import { N_PAST } from '@/lib/model/core';
import { DEFAULT_SETUP, heroId } from '@/lib/model/setup';
import { useReducedMotion } from '@/lib/hooks';
import { getNarrator, type Clip } from '@/lib/demo/voice';
import NARRATION from '@/lib/demo/narration.json';
import { Icon } from '@/components/shell/Icons';
import { FilmFinale } from './FilmFinale';
import { useUi } from '@/lib/ui-text';
import { START } from './start';

// the button and the link flags live in ./start, so pages need not load the demo to show them
export { WatchItRun } from './start';

type NLine = { id: string; caption: string; hi?: { caption: string }; mr?: { caption: string } };
/** The narration in the visitor's language: Hindi is spoken in Hindi; Marathi is subtitled over the English voice. */
const linesFor = (lang: string) => Object.fromEntries((NARRATION as { lines: NLine[] }).lines.map((l) => [l.id, lang === 'hi' ? l.hi?.caption ?? l.caption : lang === 'mr' ? l.mr?.caption ?? l.caption : l.caption]));
const CHAPTER_TITLES: Record<string, string[]> = {
  en: ['A powerloom shed, a fortnight', 'The shed', 'The warning', 'The evidence', 'The decision', 'The repair', 'Beyond one shed'],
  hi: ['एक पावरलूम शेड, एक पखवाड़ा', 'शेड', 'चेतावनी', 'सबूत', 'फ़ैसला', 'मरम्मत', 'एक शेड से आगे'],
  mr: ['एक पॉवरलूम शेड, एक पंधरवडा', 'शेड', 'इशारा', 'पुरावा', 'निर्णय', 'दुरुस्ती', 'एका शेडपलीकडे'],
};

class Stopped extends Error {}
interface Ctx {
  go: (path: string) => Promise<void>;
  find: (sel: string, ms?: number) => Promise<HTMLElement>;
  point: (el: Element, dx?: number, dy?: number) => Promise<void>;
  press: (el: HTMLElement) => Promise<void>;
  scroll: (el: Element | number, offset?: number) => Promise<void>;
  wait: (ms: number) => Promise<void>;
}
/** `path`: the page a scene plays on, so the demo can jump straight to it */
interface Scene { id: string; path?: string; chapter?: [number, string]; run?: (c: Ctx) => Promise<void>; finale?: true }

const SCENES = (): Scene[] => {
  const id = heroId();
  return [
    { id: 'open', chapter: [0, 'A powerloom shed, a fortnight'] },
    { id: 'home', path: '/', run: async (c) => { await c.go('/'); await c.scroll(0); await c.wait(1800); await c.scroll(window.innerHeight * 0.9, 0); } },
    { id: 'ch1', chapter: [1, 'The shed'] },
    { id: 'floor', path: '/floor', run: async (c) => { await c.go('/floor'); /* on a desktop the record is a drawer over the shed: pull it up first */ if (window.matchMedia('(min-width: 1100px)').matches) { useNaadi.getState().setDrawer('half'); await c.wait(300); } const rec = await c.find('.view-floor .cards'); await c.scroll(rec, 70); await c.point(rec, -0.25, -0.1); await c.wait(2600); const l = document.querySelector('.view-floor .legend'); if (l) await c.point(l, 0.1, 0); } },
    { id: 'ch2', chapter: [2, 'The warning'] },
    { id: 'replay', path: '/floor', run: async (c) => { useNaadi.getState().setDrawer('closed'); const btn = await c.find('[data-tour="replay"]'); await c.point(btn); await c.press(btn); } },
    { id: 'vibration', path: '/floor', run: async (c) => {
      const shed = await c.find('.shed-wrap'); await c.scroll(shed, 60);
      const vib = await c.find('[data-tour="mode-vibration"]'); await c.point(vib); await c.press(vib);
      await c.wait(5200);
      document.querySelector<HTMLElement>('[data-tour="mode-cards"]')?.click();
    } },
    // the stethoscope: the tour began with a click, so sound may play; it rests on the hero's
    // drive-end bearing, slowed ×20, for two seconds, then stops listening
    { id: 'listen', path: '/floor', run: async (c) => {
      const btn = await c.find('[data-tour="listen"]'); await c.point(btn); await c.press(btn);
      await c.find('.stetho', 8000);
      await c.wait(400);
      window.dispatchEvent(new CustomEvent('naadi:stethoscope', { detail: { id, slow: true } }));
      await c.wait(2000);
      useNaadi.getState().setListening(false);
    } },
    { id: 'ch3', chapter: [3, 'The evidence'] },
    { id: 'spectrum', path: `/machine/${id}`, run: async (c) => { await c.go(`/machine/${id}`); const spec = await c.find('.view-case .spec'); await c.scroll(spec, 70); await c.point(spec, 0, -0.05); } },
    { id: 'waterfall', path: `/machine/${id}`, run: async (c) => {
      const fall = await c.find('.view-case .fall'); await c.scroll(fall, 30);
      const set = useNaadi.getState().setIndex;
      for (let k = 8; k < N_PAST; k += 2) { set(k); await c.wait(190); }
      set(N_PAST - 1);
    } },
    { id: 'ch4', chapter: [4, 'The decision'] },
    { id: 'agents', path: '/agents', run: async (c) => { await c.go('/agents'); const run = await c.find('[data-tour="run-agents"]'); await c.scroll(run, 140); await c.point(run); await c.press(run); } },
    { id: 'gate', path: '/agents', run: async (c) => { if (!document.querySelector('[data-tour="approve"]')) { const run = document.querySelector<HTMLElement>('[data-tour="run-agents"]'); if (run) { await c.point(run); await c.press(run); } } const gate = await c.find('[data-tour="approve"]', 14000).catch((e) => { if (e instanceof Stopped) throw e; return null; }); if (gate) await c.point(gate); } },
    { id: 'ch5', chapter: [5, 'The repair'] },
    { id: 'repair', path: '/repair', run: async (c) => {
      await c.go('/repair'); const grid = await c.find('.rp-grid'); await c.scroll(grid, 90);
      for (let j = 0; j < 3; j++) { const next = document.querySelector<HTMLElement>('.rp-nav .btn.primary'); if (!next) break; await c.point(next); await c.press(next); await c.wait(1700); }
      const inspect = [...document.querySelectorAll<HTMLElement>('.rp-rail button')].find((b) => /inside the old bearing/i.test(b.textContent ?? ''));
      if (inspect) { await c.point(inspect); await c.press(inspect); }
    } },
    { id: 'simulate', path: '/simulate', run: async (c) => {
      await c.go('/simulate'); const stage = await c.find('.sim-grid'); await c.scroll(stage, 90);
      const sev = document.querySelector<HTMLInputElement>('[data-tour="sim-severity"]');
      if (sev) { await c.point(sev, 0.1, 0); for (let v = 10; v <= 90; v += 8) { setRange(sev, v); await c.wait(160); } }
    } },
    { id: 'ch6', chapter: [6, 'Beyond one shed'] },
    { id: 'cluster', path: '/cluster', run: async (c) => { await c.go('/cluster'); const map = await c.find('.cl-grid'); await c.scroll(map, 70); await c.point(map, 0.1, 0); } },
    { id: 'pair', path: '/floor', run: async (c) => { await c.go('/floor'); const pair = await c.find('.pair'); await c.scroll(pair, 220); await c.point(pair, 0.35, 0); } },
    { id: 'finale', finale: true },
  ];
};

/** Move a React-controlled range input the way a hand would, so its onChange fires. */
function setRange(el: HTMLInputElement, v: number) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  set?.call(el, String(v));
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

export function Tour() {
  const router = useRouter();
  const path = usePathname();
  const pathRef = useRef(path);
  useEffect(() => { pathRef.current = path; }, [path]);
  const reduced = useReducedMotion();
  const [on, setOn] = useState(false);
  const [scene, setScene] = useState<{ i: number; total: number; id: string } | null>(null);
  const [card, setCard] = useState<{ n: number; title: string } | null>(null);
  const [finale, setFinale] = useState(false);
  const [ended, setEnded] = useState(false);
  const [cur, setCur] = useState<{ x: number; y: number; down: boolean } | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [loop, setLoop] = useState(false);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [rate, setRate] = useState(1);
  const D = useUi().demo;
  const [LINES, setLines] = useState(() => linesFor('en'));
  const linesRef = useRef(LINES);
  useEffect(() => { linesRef.current = LINES; }, [LINES]);
  const rateRef = useRef(1);
  const jumpRef = useRef<number | null>(null);
  const abort = useRef<AbortController | null>(null);
  const pausedRef = useRef(false);
  const clipRef = useRef<Clip | null>(null);
  const skipRef = useRef(false);
  const restore = useRef<ReturnType<typeof useNaadi.getState>['setup'] | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const capRef = useRef<HTMLParagraphElement>(null);
  const startRef = useRef<() => Promise<void>>(async () => {});
  const loopRef = useRef(false);
  useEffect(() => { loopRef.current = loop; }, [loop]);

  const stop = useCallback(() => {
    abort.current?.abort(); abort.current = null;
    getNarrator().stop();
    setOn(false); setCur(null); setCard(null); setScene(null); setFinale(false); setEnded(false); setPaused(false); pausedRef.current = false;
    if (restore.current) { useNaadi.getState().setSetup(restore.current); restore.current = null; }
  }, []);

  const pause = useCallback((p: boolean) => {
    pausedRef.current = p;
    setPaused(p);
    if (p) getNarrator().pause(); else getNarrator().resume();
  }, []);

  const start = useCallback(async () => {
    abort.current?.abort();
    const ac = new AbortController();
    abort.current = ac;
    const sig = ac.signal;
    const narrator = getNarrator();
    const lang = useNaadi.getState().lang;
    setLines(linesFor(lang));
    // the frame, the opening card and the control panel are up from the first moment; the voice
    // finishes loading behind them
    const first = jumpRef.current ?? 0;
    const open = SCENES()[first];
    setScene({ i: first, total: SCENES().length, id: open.id });
    if (open.chapter) setCard({ n: open.chapter[0], title: (CHAPTER_TITLES[lang] ?? CHAPTER_TITLES.en)[open.chapter[0]] ?? open.chapter[1] });
    setOn(true); setFinale(false); setEnded(false); setPaused(false); pausedRef.current = false; setSoundBlocked(false);
    await narrator.load(lang === 'hi' ? 'hi' : 'en');
    if (sig.aborted) return;
    // the demo plays the default fortnight, so every number said is the one on screen
    const st = useNaadi.getState();
    restore.current ??= st.setup;
    st.setSetup(DEFAULT_SETUP);
    const live = () => { if (sig.aborted) throw new Stopped(); };
    // a wait that stands still while paused and ends early when the scene is skipped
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
    const ctx: Ctx = {
      wait,
      go: async (to) => {
        live();
        if (pathRef.current !== to) {
          router.push(to);
          for (let i = 0; i < 100 && pathRef.current !== to; i++) await wait(100);
          await wait(650);
        }
      },
      find: async (sel, ms = 9000) => {
        for (let t = 0; t < ms; t += 120) {
          live();
          const el = document.querySelector<HTMLElement>(sel);
          if (el) return el;
          await wait(120);
        }
        throw new Error(`demo: ${sel} not found`);
      },
      point: async (el, dx = 0, dy = 0) => {
        live();
        const r = el.getBoundingClientRect();
        setCur({ x: r.left + r.width * (0.5 + dx), y: r.top + r.height * (0.5 + dy), down: false });
        await wait(reduced ? 80 : 720);
      },
      press: async (el) => {
        live();
        setCur((p) => (p ? { ...p, down: true } : p));
        await wait(150);
        el.click();
        setCur((p) => (p ? { ...p, down: false } : p));
        await wait(220);
      },
      scroll: async (el, offset = 80) => {
        live();
        const y = typeof el === 'number' ? el : el.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top: Math.max(0, y), behavior: reduced ? 'auto' : 'smooth' });
        await wait(reduced ? 120 : 850);
      },
    };
    const scenes = SCENES();
    try {
      for (let i = jumpRef.current ?? 0; i < scenes.length;) {
        jumpRef.current = null;
        live();
        const s = scenes[i];
        skipRef.current = false;
        setScene({ i, total: scenes.length, id: s.id });
        setFinale(!!s.finale);
        // a scene opens on its own page, so the demo can start, skip or go back to any of them
        if (s.path && !s.chapter) { setCard(null); await ctx.go(s.path); }
        if (s.chapter) { setCur(null); setCard({ n: s.chapter[0], title: (CHAPTER_TITLES[lang] ?? CHAPTER_TITLES.en)[s.chapter[0]] ?? s.chapter[1] }); } else setCard(null);
        if (s.finale) { setCur(null); window.scrollTo({ top: 0 }); }
        // the line and the actions start together; the scene ends when both are done
        const clip = narrator.play(s.id, linesRef.current[s.id] ?? linesFor(lang)[s.id] ?? '');
        clipRef.current = clip;
        const acts = s.run ? s.run(ctx).catch((e) => { if (e instanceof Stopped) throw e; /* a scene that cannot act here just narrates */ }) : Promise.resolve();
        window.setTimeout(() => { if (narrator.audible === false && !narrator.muted) setSoundBlocked(true); }, 400);
        await Promise.all([clip.done, acts]);
        live();
        if (s.chapter && !reduced && jumpRef.current === null) { setCard(null); await wait(300); }
        i = jumpRef.current ?? i + 1;
      }
      clipRef.current = null;
      setCur(null);
      setEnded(true);
      if (loopRef.current) { await wait(14000); void startRef.current(); }
    } catch { /* stopped */ }
  }, [reduced, router]);

  useEffect(() => { startRef.current = start; }, [start]);
  // a scenario starting takes the stage: the demo steps aside
  useEffect(() => {
    const off = () => { if (abort.current) stop(); };
    window.addEventListener('naadi:scenario', off);
    return () => window.removeEventListener('naadi:scenario', off);
  }, [stop]);
  useEffect(() => {
    const h = () => void startRef.current();
    window.addEventListener(START, h);
    // a press that arrived while the demo was loading plays at once; a shared ?tour=1 link lets the page settle first
    let queued: string | null = null;
    try { queued = sessionStorage.getItem('naadi-tour'); if (sessionStorage.getItem('naadi-tour-loop') === '1') { loopRef.current = true; window.setTimeout(() => setLoop(true), 0); } } catch { /* none */ }
    const t = queued ? window.setTimeout(() => { try { sessionStorage.removeItem('naadi-tour'); } catch { /* none */ } h(); }, queued === 'now' ? 0 : 1200) : 0;
    return () => { window.removeEventListener(START, h); window.clearTimeout(t); };
  }, []);

  // captions follow the voice: words light up as the clip plays
  useEffect(() => {
    if (!on) return;
    let raf = 0;
    const tick = () => {
      const p = clipRef.current?.progress() ?? 0;
      const el = capRef.current;
      if (el) {
        const words = el.querySelectorAll<HTMLElement>('span');
        const n = Math.round(p * words.length * 1.04);
        words.forEach((w, j) => w.classList.toggle('is-said', j < n));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [on, scene]);

  // a key or a click outside the panel pauses (a kiosk loop ignores them)
  useEffect(() => {
    if (!on || ended || loop) return;
    const take = (e: Event) => { if (panel.current?.contains(e.target as Node) || !e.isTrusted) return; if (e.type === 'keydown' && (e as KeyboardEvent).key === 'Escape') { stop(); return; } pause(true); };
    window.addEventListener('keydown', take, true);
    window.addEventListener('pointerdown', take, true);
    return () => { window.removeEventListener('keydown', take, true); window.removeEventListener('pointerdown', take, true); };
  }, [on, ended, loop, stop, pause]);

  useEffect(() => () => { abort.current?.abort(); getNarrator().stop(); }, []);
  // the dock and the bottom nav step aside while the demo plays
  useEffect(() => { document.body.toggleAttribute('data-tour', on); return () => document.body.removeAttribute('data-tour'); }, [on]);

  if (!on) return null;
  const caption = scene ? LINES[scene.id] ?? '' : '';
  const jump = (k: number) => {
    if (!scene) return;
    jumpRef.current = Math.max(0, Math.min(scene.total - 1, k));
    if (pausedRef.current) pause(false);
    skipRef.current = true;
    getNarrator().skip();
  };
  const speed = (r: number) => { rateRef.current = r; setRate(r); getNarrator().setRate(r); };
  const list = SCENES();
  const controls = (
    <div className="demo-controls">
      <button type="button" className="btn" onClick={() => jump(0)} title={D.restart} aria-label={D.restart}><Icon name="left" /><Icon name="left" /></button>
      <button type="button" className="btn" onClick={() => jump((scene?.i ?? 0) - 1)} aria-label="Previous scene"><Icon name="left" />{D.back}</button>
      <button type="button" className="btn is-main" onClick={() => pause(!paused)} aria-pressed={paused}><Icon name={paused ? 'play' : 'pause'} />{paused ? D.resume : D.pause}</button>
      <button type="button" className="btn" onClick={() => jump((scene?.i ?? 0) + 1)} aria-label="Next scene">{D.next}<Icon name="right" /></button>
      <span className="demo-speed" role="group" aria-label={D.speed} title={D.speed}>
        {[0.75, 1, 1.25, 1.5].map((r) => <button type="button" key={r} aria-pressed={rate === r} onClick={() => speed(r)}>{r}×</button>)}
      </span>
      <button type="button" className="btn" aria-pressed={muted} onClick={() => { getNarrator().setMuted(!muted); setMuted(!muted); }}><Icon name="speaker" />{muted ? D.muted : D.sound}</button>
      <button type="button" className="btn" onClick={stop}><Icon name="stop" />{D.stop}</button>
    </div>
  );
  // the timeline: one segment per scene, chapters marked; click any to go there
  const progress = scene ? (
    <div className="demo-timeline" role="group" aria-label="Scenes">
      {list.map((sc, k) => (
        <button type="button" key={sc.id} className={`${k < scene.i ? 'is-done' : k === scene.i ? 'is-now' : ''}${sc.chapter ? ' is-chapter' : ''}`} onClick={() => jump(k)}
          title={sc.chapter ? `${sc.chapter[0] ? `Chapter ${sc.chapter[0]}: ` : ''}${sc.chapter[1]}` : sc.finale ? 'The ending' : sc.id} aria-label={sc.chapter ? sc.chapter[1] : sc.finale ? 'The ending' : `Scene: ${sc.id}`} />
      ))}
    </div>
  ) : null;

  if (finale) return (
    <div className="film-frame is-done">
      <FilmFinale reduced={reduced} onAgain={() => void start()} onClose={stop} />
      {!ended && <div className="demo-finale-bar" ref={panel}>{progress}<p className="demo-caption is-dark" ref={capRef}>{caption.split(' ').map((w, k) => <span key={k}>{w} </span>)}</p>{controls}</div>}
    </div>
  );

  return (
    <>
      <div className="film-frame" aria-hidden="true"><span className="film-bar" /><span className="film-bar is-bottom" /></div>
      <AnimatePresence>
        {card && (
          <motion.div key={card.title} className="film-card" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.45 }}>
            {card.n > 0 && <motion.p className="mono" initial={{ opacity: 0, y: reduced ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduced ? 0 : 0.15 }}>{D.chapter} {card.n}</motion.p>}
            <motion.h2 initial={{ opacity: 0, y: reduced ? 0 : 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduced ? 0 : 0.25, duration: reduced ? 0 : 0.6, ease: [0.2, 0, 0, 1] }}>{card.title}</motion.h2>
            {card.n === 0 && <motion.p className="film-card-sub" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : 0.6, duration: reduced ? 0 : 0.6 }}>{caption}</motion.p>}
          </motion.div>
        )}
      </AnimatePresence>
      {cur && !reduced && (
        <motion.div className="tour-cursor" aria-hidden="true" initial={false} animate={{ x: cur.x, y: cur.y, scale: cur.down ? 0.86 : 1 }} transition={{ type: 'spring', stiffness: 170, damping: 24, mass: 0.9 }}>
          <svg viewBox="0 0 24 24" width="24" height="24"><path d="M3 2.5 20 11l-7.2 1.8L9.5 20z" fill="#17191c" stroke="#f9faf6" strokeWidth="1.4" strokeLinejoin="round" /></svg>
        </motion.div>
      )}
      {/* the controls stay on top from the first card to the last, chapter cards included */}
      <div className={`tour-panel is-film demo-panel${card ? ' is-over-card' : ''}`} ref={panel} role="region" aria-label="NAADI demo" aria-live="off">
        {progress}
        {!card || card.n > 0 ? <p className="demo-caption" ref={capRef}>{(card ? '' : caption).split(' ').filter(Boolean).map((w, k) => <span key={k}>{w} </span>)}</p> : <p className="demo-caption" ref={capRef} />}
        {soundBlocked && !muted && <button type="button" className="demo-sound" onClick={() => { setSoundBlocked(false); getNarrator().setMuted(false); }}>{D.blocked}</button>}
        {paused && <p className="demo-paused">{D.paused}</p>}
        {controls}
      </div>
    </>
  );
}
