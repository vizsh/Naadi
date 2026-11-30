'use client';
// *Watch it run*: NAADI demonstrates itself. The tour drives the real app (it navigates, scrolls,
// presses the real buttons and scrubs the real replay) with a visible cursor and a caption for
// each step. Nothing is recorded or faked: every number on screen is the model's, live. Any key,
// click or touch outside the caption hands control back. Start it from the landing page, from
// `/?tour=1`, or with the `naadi:tour` event. Under reduced motion the cursor stays hidden and
// scrolling jumps instead of gliding. The tour never approves or sends anything on its own.
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { useNaadi } from '@/lib/store';
import { N_PAST } from '@/lib/model/core';
import { getModel } from '@/lib/model';
import { heroId, heroName } from '@/lib/model/setup';
import { useReducedMotion } from '@/lib/hooks';
import { Icon } from '@/components/shell/Icons';

const START = 'naadi:tour';
if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tour') === '1') {
  try { sessionStorage.setItem('naadi-tour', '1'); } catch { /* none */ }
}

/** The landing page's button. */
export function WatchItRun() {
  return <button type="button" className="btn" onClick={() => window.dispatchEvent(new Event(START))}><Icon name="eye" />Watch it run · 2 min</button>;
}

class Stopped extends Error {}
interface Ctx {
  go: (path: string) => Promise<void>;
  find: (sel: string, ms?: number) => Promise<HTMLElement>;
  point: (el: Element, dx?: number, dy?: number) => Promise<void>;
  press: (el: HTMLElement) => Promise<void>;
  scroll: (el: Element | number, offset?: number) => Promise<void>;
  wait: (ms: number) => Promise<void>;
  say: (title: string, body: string) => void;
}
interface Step { run: (c: Ctx) => Promise<void> }

const STEPS = (): Step[] => {
  const m = getModel();
  const hero = heroName(), id = heroId();
  return [
    { run: async (c) => {
      await c.go('/');
      c.say('NAADI, running itself', 'For the next two minutes NAADI drives itself: every page, button and number is the real app, computed in this browser. Press any key, click or tap to take over.');
      await c.scroll(0);
      await c.wait(4200);
    } },
    { run: async (c) => {
      await c.go('/floor');
      const rec = await c.find('.view-floor .cards');
      await c.scroll(rec, 70);
      c.say('The shed floor', 'Every machine punches a card every six hours. A hole means a signal left that machine’s own learned normal; amber is watch, vermilion is act.');
      await c.point(rec, -0.3, -0.1);
      await c.wait(3600);
    } },
    { run: async (c) => {
      const btn = await c.find('[data-tour="replay"]');
      c.say('Replay the fortnight', `Fourteen days in a few seconds: watch ${hero}’s chain darken while the others stay clean.`);
      await c.point(btn);
      await c.press(btn);
      await c.wait(6200);
    } },
    { run: async (c) => {
      const shed = await c.find('.shed-wrap');
      await c.scroll(shed, 60);
      const vib = await c.find('[data-tour="mode-vibration"]');
      c.say('The twin, read from the cards', 'Vibration view: ripples and shake grow with how often each machine’s velocity channel left normal. Read from the cards, not a measured mm/s.');
      await c.point(vib);
      await c.press(vib);
      await c.wait(4200);
      const cards = document.querySelector<HTMLElement>('[data-tour="mode-cards"]');
      if (cards) cards.click();
    } },
    { run: async (c) => {
      await c.go(`/machine/${id}`);
      const spec = await c.find('.view-case .spec');
      await c.scroll(spec, 70);
      c.say('Why that frequency', m.quiet ? 'In a healthy fortnight the spectrum stays flat and NAADI says nothing.' : `The envelope spectrum puts the peaks exactly on the bearing’s fault frequencies, computed from the number on the motor’s plate.`);
      await c.point(spec, 0, -0.05);
      await c.wait(4400);
    } },
    { run: async (c) => {
      const fall = document.querySelector('.view-case .fall');
      if (!fall) return;
      await c.scroll(fall, 30);
      c.say('Every card’s spectrum, stacked', 'The case file replays itself from card 8: the fault’s ridge rises out of the floor on its own cursors, one six-hour card at a time.');
      const set = useNaadi.getState().setIndex;
      for (let k = 8; k < N_PAST; k += 2) { set(k); await c.wait(170); }
      set(N_PAST - 1);
      await c.wait(2600);
    } },
    { run: async (c) => {
      await c.go('/agents');
      const run = await c.find('[data-tour="run-agents"]');
      await c.scroll(run, 140);
      c.say('The agents prepare; the owner decides', 'Seven agents call deterministic tools in turn. The tape prints what each call read and returned. They draft the dealer’s message and hold the technician’s slot, and send nothing.');
      await c.point(run);
      await c.press(run);
      await c.wait(7000);
    } },
    { run: async (c) => {
      // the run takes a few seconds more to reach the gate
      const gate = await c.find('[data-tour="approve"]', 12000).catch((e) => { if (e instanceof Stopped) throw e; return null; });
      c.say('The owner’s gate', gate ? 'Both drafts wait here until the owner presses Approve. The tour will not press it for you: approvals are the owner’s, and each one is sealed onto the decision log.' : 'Nothing leaves the shed until the owner approves; each approval is sealed onto the decision log.');
      if (gate) await c.point(gate);
      await c.wait(5200);
    } },
    { run: async (c) => {
      if (m.quiet) return;
      await c.go('/repair');
      const grid = await c.find('.rp-grid');
      await c.scroll(grid, 90);
      c.say('The repair, step by step', 'After approval, the mistri gets the job on a 3D bench: what to do, the tools and the time, one step at a time. At the inspection step they record what the old bearing shows, and NAADI learns whether it was right.');
      for (let j = 0; j < 4; j++) {
        const next = document.querySelector<HTMLElement>('.rp-nav .btn.primary');
        if (!next) break;
        await c.point(next);
        await c.press(next);
        await c.wait(1500);
      }
      const rail = document.querySelectorAll<HTMLElement>('.rp-rail button');
      const inspect = [...rail].find((b) => /inside the old bearing/i.test(b.textContent ?? ''));
      if (inspect) { await c.point(inspect); await c.press(inspect); await c.wait(3200); }
    } },
    { run: async (c) => {
      await c.go('/cluster');
      const map = await c.find('.cl-grid');
      await c.scroll(map, 70);
      c.say('A whole town of sheds', 'Twenty-four synthetic sheds of the same kind, each a full NAADI run, ranked into one technician’s week by what waiting would cost.');
      await c.point(map, 0.1, 0);
      await c.wait(4800);
    } },
    { run: async (c) => {
      await c.go('/floor');
      const pair = await c.find('.pair');
      await c.scroll(pair, 220);
      c.say('Now try it with a real machine', 'Pair a phone here and hold it to a running fan or motor: its cards arrive on this floor over the server, live. Or open the Live Lab on this device.');
      await c.point(pair, 0.35, 0);
      await c.wait(5200);
    } },
  ];
};

export function Tour() {
  const router = useRouter();
  const path = usePathname();
  const pathRef = useRef(path);
  useEffect(() => { pathRef.current = path; }, [path]);
  const reduced = useReducedMotion();
  const [on, setOn] = useState(false);
  const [step, setStep] = useState(0);
  const [total, setTotal] = useState(0);
  const [cap, setCap] = useState<{ title: string; body: string } | null>(null);
  const [cur, setCur] = useState<{ x: number; y: number; down: boolean } | null>(null);
  const [done, setDone] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const panel = useRef<HTMLDivElement>(null);

  const stop = useCallback(() => { abort.current?.abort(); abort.current = null; setOn(false); setCur(null); setCap(null); }, []);

  const start = useCallback(async () => {
    abort.current?.abort();
    const ac = new AbortController();
    abort.current = ac;
    const sig = ac.signal;
    setOn(true); setDone(false); setStep(0);
    const live = () => { if (sig.aborted) throw new Stopped(); };
    const wait = (ms: number) => new Promise<void>((res, rej) => {
      const t = window.setTimeout(res, ms);
      sig.addEventListener('abort', () => { window.clearTimeout(t); rej(new Stopped()); }, { once: true });
    });
    const ctx: Ctx = {
      wait,
      go: async (to) => {
        live();
        if (pathRef.current !== to) {
          router.push(to);
          for (let i = 0; i < 80 && pathRef.current !== to; i++) await wait(100);
          await wait(700);
        }
      },
      find: async (sel, ms = 9000) => {
        for (let t = 0; t < ms; t += 150) {
          live();
          const el = document.querySelector<HTMLElement>(sel);
          if (el) return el;
          await wait(150);
        }
        throw new Error(`tour: ${sel} not found`);
      },
      point: async (el, dx = 0, dy = 0) => {
        live();
        const r = el.getBoundingClientRect();
        setCur({ x: r.left + r.width * (0.5 + dx), y: r.top + r.height * (0.5 + dy), down: false });
        await wait(reduced ? 80 : 760);
      },
      press: async (el) => {
        live();
        setCur((p) => (p ? { ...p, down: true } : p));
        await wait(160);
        el.click();
        setCur((p) => (p ? { ...p, down: false } : p));
        await wait(240);
      },
      scroll: async (el, offset = 80) => {
        live();
        const y = typeof el === 'number' ? el : el.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top: Math.max(0, y), behavior: reduced ? 'auto' : 'smooth' });
        await wait(reduced ? 120 : 900);
      },
      say: (title, body) => { live(); setCap({ title, body }); },
    };
    const steps = STEPS();
    setTotal(steps.length);
    try {
      for (let i = 0; i < steps.length; i++) {
        live();
        setStep(i);
        try { await steps[i].run(ctx); } catch (err) { if (err instanceof Stopped) throw err; /* a step that cannot run here is skipped */ }
      }
      setCur(null);
      setCap({ title: 'That was NAADI', body: 'Every number came from the model running in this browser, on synthetic data labelled as such. Change the shed, the fault or the fortnight in the setup row and it all rebuilds.' });
      setDone(true);
    } catch { /* stopped by the visitor */ }
  }, [reduced, router]);

  // start from the landing button, the `naadi:tour` event, or `/?tour=1` (registered once; the
  // latest `start` is read through a ref, so a re-render cannot drop a queued start)
  const startRef = useRef(start);
  useEffect(() => { startRef.current = start; }, [start]);
  useEffect(() => {
    const h = () => void startRef.current();
    window.addEventListener(START, h);
    let queued = false;
    try { queued = sessionStorage.getItem('naadi-tour') === '1'; } catch { /* none */ }
    // the flag is cleared only when the tour actually starts (an effect may run twice in development)
    const t = queued ? window.setTimeout(() => { try { sessionStorage.removeItem('naadi-tour'); } catch { /* none */ } h(); }, 1200) : 0;
    return () => { window.removeEventListener(START, h); window.clearTimeout(t); };
  }, []);

  // any key, click or touch outside the caption hands control back
  useEffect(() => {
    if (!on || done) return;
    const take = (e: Event) => { if (panel.current?.contains(e.target as Node)) return; if (e.isTrusted) stop(); };
    window.addEventListener('keydown', take, true);
    window.addEventListener('pointerdown', take, true);
    window.addEventListener('wheel', take, { capture: true, passive: true });
    window.addEventListener('touchstart', take, { capture: true, passive: true });
    return () => {
      window.removeEventListener('keydown', take, true);
      window.removeEventListener('pointerdown', take, true);
      window.removeEventListener('wheel', take, true);
      window.removeEventListener('touchstart', take, true);
    };
  }, [on, done, stop]);

  useEffect(() => () => abort.current?.abort(), []);

  if (!on) return null;
  return (
    <>
      {cur && !reduced && (
        <motion.div className="tour-cursor" aria-hidden="true" initial={false}
          animate={{ x: cur.x, y: cur.y, scale: cur.down ? 0.86 : 1 }}
          transition={{ type: 'spring', stiffness: 170, damping: 24, mass: 0.9 }}>
          <svg viewBox="0 0 24 24" width="24" height="24"><path d="M3 2.5 20 11l-7.2 1.8L9.5 20z" fill="#17191c" stroke="#f9faf6" strokeWidth="1.4" strokeLinejoin="round" /></svg>
        </motion.div>
      )}
      <div className="tour-panel" ref={panel} role="dialog" aria-modal="false" aria-label="NAADI demonstrating itself" aria-live="polite">
        <div className="tour-progress" aria-hidden="true">{Array.from({ length: total }, (_, i) => <span key={i} className={i < step || done ? 'is-done' : i === step ? 'is-now' : ''} />)}</div>
        <AnimatePresence mode="wait" initial={false}>
          {cap && (
            <motion.div key={cap.title} className="tour-cap" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: reduced ? 0 : 0.24, ease: [0.2, 0, 0, 1] }}>
              <p className="tour-step mono">{done ? 'Done' : `${step + 1} of ${total}`}</p>
              <h2>{cap.title}</h2>
              <p>{cap.body}</p>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="tour-actions">
          {done
            ? <><button type="button" className="btn primary" onClick={() => void start()}><Icon name="play" />Watch again</button><button type="button" className="btn" onClick={stop}>Close</button></>
            : <><span className="tour-hint">Any key or click takes over</span><button type="button" className="btn" onClick={stop}><Icon name="stop" />Stop</button></>}
        </div>
      </div>
    </>
  );
}
