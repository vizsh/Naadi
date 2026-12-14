'use client';
// The interface text of the landing page, the demo, the repair bench, the simulator and Ask NAADI,
// in English, Hindi and Marathi. One typed shape per language, so a missing string is a type error.
// Hindi and Marathi are machine-drafted and need a native speaker's review (docs/08). Numbers and
// part names come from the model and are dropped in through {placeholders}.
import { useEffect, useSyncExternalStore } from 'react';
import { useNaadi } from './store';
import type { Lang } from './model/core';
import { OWNER } from './text/owner';
import { WORK } from './text/work';
import { CASE } from './text/case';
import { CASE2 } from './text/case2';
import { STORY } from './text/story';
import { LAB } from './text/lab';
import { ANALYSE } from './text/analyse';
import { MODEL } from './text/model';
import { FAIL } from './text/fail';
import { FEAT } from './text/feat';
import { SCEN } from './text/scen';

const en0 = {
  landing: {
    how: 'How it works', inside: 'Inside', results: 'Results', watch: 'Watch the demo', open: 'Open the app',
    heroH: (noun: string, quiet: boolean) => (quiet ? `Your ${noun} is fine, and NAADI says so.` : `Your ${noun} has been telling you for weeks.`),
    heroP: 'NAADI listens to every machine in a small factory, learns each one’s own normal, and punches a card every six hours. When the cards darken it says what is wrong, how long is left and what each repair window costs. The owner decides.',
    scroll: 'Scroll to fly in',
    problemH: 'Small factories lose days to breakdowns nobody hears coming.',
    problem: ['of electric-motor failures start in a bearing', 'of premature bearing failures come from how the last one was fitted', 'of the MSME workforce has formal vocational training'],
    howH: 'How it works',
    steps: [['Listen', 'A ₹1,500 clip-on kit, or just a phone, on the motor.'], ['Learn normal', 'Each machine punches a card every six hours. A hole is a signal leaving its own normal.'], ['Explain', 'Physics from the bearing number names the fault and says how long is left.'], ['Decide', 'Every repair window priced in rupees. Agents prepare; the owner approves.']],
    insideH: 'Step inside',
    features: [['The shed floor', 'Nine machines in 3D, their punched-card chains, and a fortnight you can replay.'], ['The case file', 'The envelope spectrum and a 3D waterfall where the fault rises card by card.'], ['Inside the motor', 'X-ray it, explode it, watch the balls cross the spall.'], ['The repair, step by step', 'A 3D teardown for the mechanic that learns from what it finds.'], ['Agents, at the owner’s gate', 'Seven agents draft the order and hold the slot. Nothing is sent until the owner approves.'], ['The fault simulator', 'Inject a fault, drag its severity, and watch and hear NAADI catch it.']],
    resultsH: 'The same fortnight, twice',
    resultsSub: (hero: string, shed: string) => `${hero}’s bearing in a ${shed}, computed by NAADI’s model on synthetic data.`,
    rows: ['What it costs', 'Output lost', 'Warning'], without: 'without', with: 'with NAADI', none: 'none', days: (n: number) => `${n} days`,
    saved: 'Saved on one machine, in one fortnight',
    endH: 'Watch it run itself, then try it.',
    endP: 'The demo drives the real app for you, narrated, in about four minutes. Everything you see is computed live in this browser.',
    story: 'Read the fortnight, card by card', fine: 'Synthetic demo data, labelled as such. No field results are claimed.', source: 'Source on GitHub',
  },
  demo: { pause: 'Pause', resume: 'Resume', back: 'Back', next: 'Next', sound: 'Sound', muted: 'Muted', stop: 'Stop', restart: 'Restart from the start', speed: 'Speed', chapter: 'Chapter', paused: 'Paused · you have control. Resume to continue, or explore and stop.', blocked: 'Sound is blocked by the browser · click in this panel to allow it', kiosk: 'Kiosk: plays on a loop' },
  dock: { line: (hero: string, when: string, cost: string) => `Repair ${hero} · ${when} · ${cost}`, approved: 'Repair approved · the drafts wait on your phone', snoozed: 'Not now · NAADI checks again at the next card', undo: 'Undo' },
  finale: {
    kicker: 'The same fortnight, twice', without: 'Without NAADI', with: 'With NAADI',
    bearing: (hero: string) => `${hero}’s bearing`, seizes: 'Seizes at an unplanned time', replaced: (when: string) => `Replaced ${when}`,
    cost: 'What it costs', lost: 'Output lost', lostWithout: (h: number, noun: string) => `${h} h of ${noun} time`, lostWith: (h: number) => (h ? `${h} h` : 'None: done in the power cut'),
    warning: 'Warning', noWarning: 'None: it just stops', warnDays: (n: number) => `About ${n} days`,
    who: 'Who decides', whoWithout: 'The breakdown', whoWith: 'The owner, on one screen',
    savedOn: (hero: string) => `Saved on ${hero}`, across: (town: string) => `Across ${town}’s 24 sheds, if every repair goes into its best window`,
    note: 'Synthetic demo data, computed live by NAADI’s model in this browser. No field results are claimed.',
    again: 'Watch again', explore: 'Explore it yourself', quietH: 'A healthy fortnight, and NAADI said nothing.', quietP: 'No false alarm, no draft, no repair to pay for. Change the fault in the setup row and watch it again.',
  },
  repair: {
    caseFile: 'Case file', rehearsal: 'A rehearsal: the owner has not approved this repair yet.', gate: 'The owner’s gate',
    approved: (when: string, cost: string) => `Approved by the owner, for ${when}: about ${cost} expected.`,
    steps: 'steps', estimate: 'estimate', ofWindow: (h: number) => `of a ${h}-hour window`,
    stepOf: (i: number, n: number) => `Step ${i} of ${n}`, est: (m: number) => `estimate ${m} min`, onStep: 'on this step',
    safety: 'Safety.', why: 'Why.', back: 'Back', next: 'Done, next', close: 'Close the job', recordFirst: 'Record the finding first', closed: 'Job closed',
    read: 'Read aloud', reading: 'Reading aloud', arrows: 'Arrow keys move between steps. Generic workshop practice; the motor’s own manual comes first.',
    found: 'What did you find?', hint: 'Outlined in vermilion: what this step works on · drag to turn · scroll to zoom',
    findings: { outer: 'Pit or flaking on the outer race', inner: 'Pit or flaking on the inner race', dry: 'Dry, dark or blued: no grease film', nothing: 'Nothing visible' } as Record<string, string>,
    sizes: { pin: 'Pinhead, under 1 mm', small: '1 to 3 mm', large: 'Over 3 mm' } as Record<string, string>,
    match: 'Found what NAADI predicted.', nothingFound: 'Nothing visible: NAADI may have been early, or the damage is under the surface. Record it all the same.', other: 'Found something other than NAADI predicted: this is exactly the record that corrects it.',
    translated: 'Translated draft; numbers kept as in English. Check with a native speaker.', translating: 'Translating this step…', english: 'Shown in English: no translation of this step yet.',
  },
  sim: {
    title: 'Fault simulator', sub: (shed: string, bearing: string) => `Inject a fault into the ${shed} motor’s ${bearing} bearing and watch NAADI catch it. The spectrum is recomputed from the same physics NAADI reads on every card; the bars show which fault family’s tones rose over this machine’s healthy baseline.`,
    fault: 'Fault', severity: 'Severity', scale: ['healthy', 'wearing', 'failing'], speed: 'Shaft speed', slower: 'slower', onPlate: (rpm: string) => `${rpm} on the plate`, faster: 'faster',
    hear: 'Hear the fault', hearHealthy: 'Hear it healthy', stop: 'Stop', reads: 'NAADI reads', normal: 'Inside its normal', normalP: 'No fault family’s tones stand above the healthy baseline yet. NAADI stays quiet.',
    stands: (fam: string, db: string, rule: string) => `${fam} stands ${db} dB over the baseline (rule ${rule}).`, act: 'Repair in the next window.', watch: 'Watch it.',
    slow: 'shown 40× slower', flash: 'The spall flashes each time a ball crosses it.', match: 'Signature match',
    specH: 'Envelope spectrum, live', specP: 'What the drive-end accelerometer would hear after demodulation, against this machine’s healthy first week. The cursors sit where the physics puts the fault’s tones at this speed.',
    synthetic: 'Synthetic signal from NAADI’s physics model. See the real case on the', caseFile: 'case file',
  },
  ask: { button: 'Ask NAADI', title: 'Ask NAADI', sub: 'Answers only from NAADI’s rulebook, procedures and this machine’s facts.', close: 'Close', ask: 'Ask', reading: 'Reading NAADI’s documents…', from: (n: number) => `From ${n} ${n === 1 ? 'passage' : 'passages'}`, checked: 'numbers checked', saved: 'Answered by a Lyzr agent, saved with the app', lyzr: 'Answered just now by a Lyzr agent', offline: 'From NAADI’s documents (no model)' },
  faults: { or: 'Bearing outer-race defect', ir: 'Bearing inner-race defect', lub: 'Lubrication starvation', unb: 'Unbalance', aln: 'Belt or shaft misalignment', lsn: 'Mechanical looseness', none: 'Nothing: a healthy fortnight' } as Record<string, string>,
};
export type Base = typeof en0;

// each surface's section is composed in, so the whole shape stays one type per language
const en = { ...en0, ...OWNER.en, ...WORK.en, ...CASE.en, ...CASE2.en, ...STORY.en, ...LAB.en, ...ANALYSE.en, ...MODEL.en, ...FAIL.en, ...FEAT.en, ...SCEN.en };
export type UiText = typeof en;

// Hindi and Marathi load on demand (./text/hi.ts, ./text/mr.ts): a visitor reading English never
// downloads them. Until a chosen language has arrived the page stays in English for that moment,
// as it does on the server's first paint.
const loaded: Partial<Record<Lang, UiText>> = { en };
const pending: Partial<Record<Lang, Promise<void>>> = {};
const listeners = new Set<() => void>();
export function loadLang(l: Lang): Promise<void> {
  if (loaded[l]) return Promise.resolve();
  pending[l] ??= (l === 'hi' ? import('./text/hi').then((m) => m.HI) : import('./text/mr').then((m) => m.MR))
    .then((t) => { loaded[l] = t; listeners.forEach((f) => f()); })
    .catch(() => { delete pending[l]; });
  return pending[l]!;
}
const sub = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

/** The interface text in the visitor's language. */
export function useUi(): UiText {
  const lang = useNaadi((s) => s.lang);
  const text = useSyncExternalStore(sub, () => loaded[lang] ?? en, () => en);
  useEffect(() => { if (!loaded[lang]) void loadLang(lang); }, [lang]);
  return text;
}
