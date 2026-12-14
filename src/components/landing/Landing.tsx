'use client';
// The front door. A page of its own, not a room inside the app: a light bar, the 3D shed you fly
// into as you scroll, then the case in pictures and numbers: the problem, how NAADI works, six
// real screens of it (Explorer), the same fortnight with and without it as an instrument that runs
// (Fortnight), and three scenarios the app plays by itself (Shelf). Two ways on, everywhere: watch
// it run (the demo or a scenario, narrated) or open the app.
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { getModel } from '@/lib/model';
import { activeShed, heroName } from '@/lib/model/setup';
import { HeroShed } from '@/components/home/HeroShed';
import { WatchItRun } from '@/components/tour/start';
import { Attract } from './Attract';
import { Doors } from './Doors';
import { Explorer } from './Explorer';
import { Fortnight } from './Fortnight';
import { Shelf } from './Shelf';
import { Icon } from '@/components/shell/Icons';
import { useUi } from '@/lib/ui-text';
import { useNaadi } from '@/lib/store';
import type { Lang } from '@/lib/model/core';

const LANGS: [Lang, string][] = [['en', 'EN'], ['hi', 'हिं'], ['mr', 'मरा']];

const PROBLEM = [
  { n: '41–51%', t: 'of electric-motor failures start in a bearing', src: 'EPRI and IEEE surveys', href: 'https://reliamag.com/topics/guides/electric-motor-failure-statistics' },
  { n: '~16%', t: 'of premature bearing failures come from how the last one was fitted', src: 'SKF', href: 'https://reliamag.com/topics/guides/bearing-failure-cause-statistics' },
  { n: '~10%', t: 'of the MSME workforce has formal vocational training', src: 'KPMG and CII', href: 'https://www.peoplematters.in/article/leadership/why-indias-msmes-struggle-to-turn-skills-into-productivity-kpmg-answers-48707' },
];

const STEPS = [
  { icon: 'mic', h: 'Listen', p: 'A ₹1,500 clip-on kit, or just a phone, on the motor.' },
  { icon: 'table', h: 'Learn normal', p: 'Each machine punches a card every six hours. A hole is a signal leaving its own normal.' },
  { icon: 'spark', h: 'Explain', p: 'Physics from the bearing number names the fault and says how long is left.' },
  { icon: 'check', h: 'Decide', p: 'Every repair window priced in rupees. Agents prepare; the owner approves.' },
];

// Each block rises once as it scrolls in, a step after the one before (CSS in hifi.css). The page
// renders everything visible; only once the script runs are blocks below the fold held back, so
// nothing is hidden without JavaScript, and reduced motion shows them at once.
const rise = (i: number) => ({ 'data-rise': '', style: { '--i': i } as React.CSSProperties });

function useReveal() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }, { rootMargin: '0px 0px -12% 0px' });
    el.querySelectorAll('[data-rise]').forEach((n) => io.observe(n));
    el.classList.add('can-reveal');
    return () => io.disconnect();
  }, []);
  return root;
}

export function Landing() {
  const m = getModel();
  const L = useUi().landing, D = useUi().viz.doors, X = useUi().scen.ld;
  const root = useReveal();
  const lang = useNaadi((x) => x.lang);
  const setLang = useNaadi((x) => x.setLang);
  const r = m.loom.rul;
  return (
    <div className="landing" lang={lang} ref={root}>
      <header className="ld-bar">
        <Link href="/" className="ld-brand" aria-label="NAADI home"><span className="deva">नाडी</span> <span className="ld-latin">NAADI</span></Link>
        <nav className="ld-nav" aria-label="On this page">
          <a href="#how">{L.how}</a><a href="#features">{L.inside}</a><a href="#results">{L.results}</a><a href="#scenarios">{X.nav}</a><a href="#try">{D.nav}</a>
        </nav>
        <div className="ld-cta">
          <div className="seg lang ld-lang" role="group" aria-label="Language">
            {LANGS.map(([id, label]) => <button key={id} type="button" lang={id} aria-pressed={lang === id} onClick={() => setLang(id)}>{label}</button>)}
          </div>
          <WatchItRun label={L.watch} /><Link className="btn primary" href="/floor">{L.open}<Icon name="right" /></Link>
        </div>
      </header>

      <main id="main">
        <HeroShed />

        <section className="ld-sec ld-problem" aria-labelledby="ld-problem">
          <h2 id="ld-problem" {...rise(0)}>{L.problemH}</h2>
          <div className="ld-stats">
            {PROBLEM.map((s, i) => (
              <a key={s.n} className="ld-stat" href={s.href} target="_blank" rel="noreferrer" {...rise(i + 1)}>
                <strong>{s.n}</strong><span>{L.problem[i]}</span><em>{s.src}</em>
              </a>
            ))}
          </div>
        </section>

        <section className="ld-sec" id="how" aria-labelledby="ld-how">
          <h2 id="ld-how" {...rise(0)}>{L.howH}</h2>
          <ol className="ld-steps">
            {STEPS.map((s, i) => (
              <li key={s.h} {...rise(i + 1)}>
                <span className="ld-step-n mono">{String(i + 1).padStart(2, '0')}</span>
                <Icon name={s.icon} size={22} />
                <h3>{L.steps[i][0]}</h3><p>{L.steps[i][1]}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="ld-sec" id="features" aria-labelledby="ld-features">
          <h2 id="ld-features" {...rise(0)}>{L.insideH}</h2>
          <p className="ld-sub" {...rise(1)}>{X.explorerP}</p>
          <div {...rise(2)}><Explorer /></div>
        </section>

        {!m.quiet && r && (
          <section className="ld-sec ld-results" id="results" aria-labelledby="ld-results">
            <h2 id="ld-results" {...rise(0)}>{L.resultsH}</h2>
            <p className="ld-sub" {...rise(1)}>{L.resultsSub(heroName(), activeShed().label.toLowerCase())}</p>
            <div {...rise(2)}><Fortnight /></div>
          </section>
        )}

        <Shelf rise={rise} />

        <Doors />

        <section className="ld-end" aria-labelledby="ld-end">
          <h2 id="ld-end">{L.endH}</h2>
          <p>{L.endP}</p>
          <div className="ld-end-cta"><WatchItRun primary label={L.watch} /><Link className="btn" href="/floor">{L.open}<Icon name="right" /></Link><Link className="link" href="/story">{L.story}<Icon name="right" /></Link></div>
          <p className="fine">{L.fine} <a href="https://github.com/vizsh/Naadi" target="_blank" rel="noreferrer">{L.source}</a>.</p>
        </section>
      </main>
      <Attract />
    </div>
  );
}
