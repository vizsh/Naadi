// The features built from docs/23: the record drawer, the stethoscope, the sound layer, the
// command palette and the machine passport. Hindi and Marathi are in ./feat.hi.ts and ./feat.mr.ts.
const en = {
  loom: {
    title: 'The week loom', open: 'See the week',
    sub: (name: string, n: number) => `The next twelve days as cloth: shifts are dense weave, the Sunday off is loose, a scheduled power cut is a gap. Each thread is one of ${n} futures NAADI simulated for ${name}; it knots where that future breaks down. Drag the repair card along the week.`,
    legend: { work: 'Shift', sunday: 'Sunday off', cut: 'Power cut', thread: 'One simulated future', knot: 'Breaks down' },
    card: 'Repair', slider: 'When to repair',
    risk: 'Chance it breaks down first', cost: 'Expected cost', lost: 'Output lost',
    hours: (h: number) => `${h} h`,
    sample: (k: number, n: number) => `${k} of these ${n} threads break down before the card`,
    part: (d: number) => `The part arrives in ${d} days: no repair before then.`,
    books: (when: string) => `Approve books the agents’ priced window: ${when}. This loom is for comparing; nothing is sent from here.`,
    live: (when: string, risk: string, cost: string, lost: string) => `Repair ${when}: ${risk} chance it breaks down first, expected ${cost}, ${lost} of output lost`,
    noForecast: 'Nothing is wearing out, so there are no futures to draw.',
  },
  kampan: {
    name: 'कंपन', toggle: 'Vibration ×400', tag: 'Motion ×400, slowed ×40: the shape from the fault’s physics, the size from the model’s severity',
    look: { knock: 'The drive-end housing knocks: check the bearing', 'knock-zone': 'The drive-end housing knocks, louder once a turn: check the bearing', orbit: 'The shaft swings in a circle: check the pulley’s balance', rock: 'The coupling rocks end to end: check the alignment', rattle: 'The base rattles on its bolts: check the foot bolts', shiver: 'The housing shivers: check the grease', still: 'Barely moving: inside its normal' },
    rate: (screen: string, real: string) => `${screen} a second on screen (${real} Hz in the machine, ÷ 40)`,
    still: 'A still diagram (reduced motion): arrows show which way and how far each part moves.',
    sim: 'How it moves',
  },
  passport: {
    title: 'Machine passport', print: 'Print', back: 'Back to the case file',
    place: 'Shed', motor: 'Motor', de: 'Drive-end bearing', nde: 'Non-drive-end bearing', bpfo: 'Outer-race tone at this speed',
    record: (n: number) => `The fortnight: ${n} cards, one every six hours`, now: 'Now',
    forecast: (p10: string, p50: string, p90: string) => `Time to failure: P10 ${p10} · P50 ${p50} · P90 ${p90} days`,
    best: (when: string, cost: string) => `Recommended: ${when}, about ${cost}`,
    inside: 'Inside its normal: nothing to repair.',
    repairs: 'Repairs on this device', noRepairs: 'No repair recorded on this device yet.',
    repair: (date: string, job: string, found: string, min: number) => `${date} · ${job} · found: ${found} · ${min} min`,
    log: 'Decision log', logOk: (n: number) => `${n} sealed entries, verified`, logBroken: 'Edited after it was sealed', logEmpty: 'No decision yet on this device.',
    tip: 'Last seal', scan: 'Scan to open this machine', demo: 'Every reading, name and price here is synthetic.',
  },
  palette: {
    open: 'Search', label: 'Go to anything', placeholder: 'A machine, a view, a rule, a step or an action',
    empty: 'Nothing matches. Try a machine (Loom 03), a rule (BPFO) or a word from a note.', recent: 'Recent',
    groups: { action: 'Do', machine: 'Machines', note: 'Notes from the floor', view: 'Views', rule: 'Rules', step: 'Repair steps' },
    actions: { replay: 'Replay the fortnight', case: 'Open the case file', listen: 'Listen to the shed', passport: 'Print the machine passport', approve: 'Go to the repair decision', drawer: 'Open the card record' },
    otherShed: (shed: string) => `switches to the ${shed}`,
    note: (who: string) => `${who}'s note`,
    keys: '↑↓ to move · Enter to go · Esc to close',
  },
  sound: { label: 'Interface sounds', on: 'Sounds on', off: 'Sounds off' },
  listen: {
    name: 'नाडी परीक्षा', listen: 'Listen', stop: 'Stop listening', demod: 'Demodulate', slow: 'Slow ×20', mute: 'Mute', unmute: 'Sound on',
    machines: 'Machines to listen to', chest: 'Stethoscope',
    hint: 'Move the stethoscope over a machine and hold still. Arrow keys pick a machine, Enter rests on it, D demodulates, S slows, Esc stops.',
    touch: 'Drag the stethoscope onto a machine and hold. Headphones give you direction.',
    what: {
      bpfo: (hz: string) => `impacts at ${hz} Hz: the outer race`,
      bpfi: (hz: string) => `impacts at ${hz} Hz: the inner race, swelling once a turn`,
      shaft1: (hz: string) => `a heavy beat once a turn (${hz} Hz): the heavy spot`,
      shaft2: (hz: string) => `a beat twice a turn (${hz} Hz): the shafts out of line`,
      harmonics: (hz: string) => `the mount knocking once a turn (${hz} Hz)`,
      broadband: () => 'a dry rub, no single tone',
    },
    normal: 'its normal hum', off: 'off on this card', quiet: 'nothing has left its normal yet',
    bearing: 'drive-end bearing', away: 'move onto the drive-end bearing to hear it clearly',
    synth: 'Synthesised from the model', slowed: 'slowed ×20, pitch kept', demodded: 'demodulated: hum removed',
    naadi: (k: number) => `NAADI heard it here · card ${k}`,
    worker: (who: string, k: number) => `${who} heard it here · card ${k}`,
    marks: 'Moments on the record',
  },
  drawer: {
    summary: (n: number, act: number, watch: number, card: number) => `${n} machines · ${act} act · ${watch} watch · card ${card}`,
    open: 'Open the card record', close: 'Close the card record', more: 'Show more of the record',
    hint: 'Drag, or press R',
  },
};
export type FeatText = typeof en;

export const FEAT = { en };
