'use client';
// The front door. A page of its own, not a room inside the app: a light bar, the 3D shed you fly
// into as you scroll, then the case in pictures and numbers: the problem, how NAADI works, what
// you can do in it, and the same fortnight with and without it. Two ways on, everywhere: watch the
// demo (the app runs itself, narrated) or open the app.
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'motion/react';
import { getModel } from '@/lib/model';
import { inr, N_PAST } from '@/lib/model/core';
import { COST } from '@/lib/model/decide';
import { activeShed, heroName } from '@/lib/model/setup';
import { useReducedMotion } from '@/lib/hooks';
import { HeroShed } from '@/components/home/HeroShed';
import { WatchItRun } from '@/components/tour/Tour';
import { Count } from '@/components/shell/Count';
import { Icon } from '@/components/shell/Icons';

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

const FEATURES = [
  { img: '/landing/floor.png', w: 2880, h: 1800, h3: 'The shed floor', p: 'Nine machines in 3D, their punched-card chains, and a fortnight you can replay.', href: '/floor' },
  { img: '/landing/waterfall.png', w: 2244, h: 840, h3: 'The case file', p: 'The envelope spectrum and a 3D waterfall where the fault rises card by card.', href: '/machine/L03' },
  { img: '/landing/floor-inspect.png', w: 2880, h: 1800, h3: 'Inside the motor', p: 'X-ray it, explode it, watch the balls cross the spall.', href: '/floor' },
  { img: '/landing/repair-bench.png', w: 1590, h: 870, h3: 'The repair, step by step', p: 'A 3D teardown for the mechanic that learns from what it finds.', href: '/repair' },
  { img: '/landing/agents-gate.png', w: 2880, h: 1800, h3: 'Agents, at the owner’s gate', p: 'Seven agents draft the order and hold the slot. Nothing is sent until the owner approves.', href: '/agents' },
  { img: '/landing/repair-inspect.png', w: 1590, h: 870, h3: 'The fault simulator', p: 'Inject a fault, drag its severity, and watch and hear NAADI catch it.', href: '/simulate' },
];

const rise = (i: number, reduced: boolean) => ({
  initial: { opacity: 0, y: reduced ? 0 : 18 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '0px 0px -12% 0px' },
  transition: { duration: reduced ? 0 : 0.55, delay: reduced ? 0 : i * 0.07, ease: [0.2, 0, 0, 1] as const },
});

export function Landing() {
  const m = getModel();
  const reduced = useReducedMotion();
  const r = m.loom.rul, alarm = m.loom.ph?.alarm ?? null;
  const warn = r && alarm !== null ? Math.round((N_PAST - 1 - alarm) / 4 + r.p50) : null;
  return (
    <div className="landing">
      <header className="ld-bar">
        <Link href="/" className="ld-brand" aria-label="NAADI home"><span className="deva">नाडी</span> NAADI</Link>
        <nav className="ld-nav" aria-label="On this page">
          <a href="#how">How it works</a><a href="#features">Inside</a><a href="#results">Results</a>
        </nav>
        <div className="ld-cta"><WatchItRun /><Link className="btn primary" href="/floor">Open the app<Icon name="right" /></Link></div>
      </header>

      <main id="main">
        <HeroShed />

        <section className="ld-sec ld-problem" aria-labelledby="ld-problem">
          <motion.h2 id="ld-problem" {...rise(0, reduced)}>Small factories lose days to breakdowns nobody hears coming.</motion.h2>
          <div className="ld-stats">
            {PROBLEM.map((s, i) => (
              <motion.a key={s.n} className="ld-stat" href={s.href} target="_blank" rel="noreferrer" {...rise(i + 1, reduced)}>
                <strong>{s.n}</strong><span>{s.t}</span><em>{s.src}</em>
              </motion.a>
            ))}
          </div>
        </section>

        <section className="ld-sec" id="how" aria-labelledby="ld-how">
          <motion.h2 id="ld-how" {...rise(0, reduced)}>How it works</motion.h2>
          <ol className="ld-steps">
            {STEPS.map((s, i) => (
              <motion.li key={s.h} {...rise(i + 1, reduced)}>
                <span className="ld-step-n mono">{String(i + 1).padStart(2, '0')}</span>
                <Icon name={s.icon} size={22} />
                <h3>{s.h}</h3><p>{s.p}</p>
              </motion.li>
            ))}
          </ol>
        </section>

        <section className="ld-sec" id="features" aria-labelledby="ld-features">
          <motion.h2 id="ld-features" {...rise(0, reduced)}>Step inside</motion.h2>
          <div className="ld-cards">
            {FEATURES.map((f, i) => (
              <motion.div key={f.h3} {...rise(i % 3, reduced)}>
                <Link className="ld-card" href={f.href}>
                  <span className="ld-card-img"><Image src={f.img} alt="" width={f.w} height={f.h} sizes="(max-width: 720px) 100vw, (max-width: 1200px) 50vw, 33vw" /></span>
                  <span className="ld-card-txt"><strong>{f.h3}</strong><span>{f.p}</span></span>
                  <Icon name="right" className="ld-card-go" />
                </Link>
              </motion.div>
            ))}
          </div>
        </section>

        {!m.quiet && r && (
          <section className="ld-sec ld-results" id="results" aria-labelledby="ld-results">
            <motion.h2 id="ld-results" {...rise(0, reduced)}>The same fortnight, twice</motion.h2>
            <motion.p className="ld-sub" {...rise(1, reduced)}>{heroName()}’s bearing in a {activeShed().label.toLowerCase()}, computed by NAADI’s model on synthetic data.</motion.p>
            <div className="ld-compare">
              {[
                ['What it costs', <Count key="a" value={m.cost.unplanned} format={inr} />, <Count key="b" value={m.cost.best.E} format={inr} />],
                ['Output lost', `${COST.downtimeH} h`, m.cost.best.lostH ? `${m.cost.best.lostH} h` : '0 h'],
                ['Warning', 'none', warn ? `${warn} days` : 'days'],
              ].map(([k, a, b], i) => (
                <motion.div key={k as string} className="ld-cmp" {...rise(i + 2, reduced)}>
                  <span className="ld-cmp-k">{k}</span>
                  <span className="ld-cmp-a"><em>without</em>{a}</span>
                  <span className="ld-cmp-b"><em>with NAADI</em>{b}</span>
                </motion.div>
              ))}
            </div>
            <motion.p className="ld-saved" {...rise(5, reduced)}>Saved on one machine: <strong><Count value={m.cost.saving} format={inr} /></strong></motion.p>
          </section>
        )}

        <section className="ld-end" aria-labelledby="ld-end">
          <h2 id="ld-end">Watch it run itself, then try it.</h2>
          <p>The demo drives the real app for you, narrated, in about four minutes. Everything you see is computed live in this browser.</p>
          <div className="ld-end-cta"><WatchItRun primary /><Link className="btn" href="/floor">Open the app<Icon name="right" /></Link><Link className="link" href="/story">Read the fortnight, card by card<Icon name="right" /></Link></div>
          <p className="fine">Synthetic demo data, labelled as such. No field results are claimed. <a href="https://github.com/vizsh/Naadi" target="_blank" rel="noreferrer">Source on GitHub</a>.</p>
        </section>
      </main>
    </div>
  );
}
