// The owner-facing surfaces: the floor, the decision, pairing a phone, the owner's note, the
// cluster, saved sessions, the rulebook and the setup row. English first; Hindi and Marathi follow
// the same shape, so a missing string is a type error.
const en = {
  pair: {
    scanH: 'Scan with the phone you will hold to the machine',
    s1: 'The phone opens the Live Lab, already paired with this screen.',
    s2a: 'On the phone: ', mic: 'Use the microphone', s2b: ', hold it against the running machine, then ', learn: 'Learn normal', s2c: '.',
    s3: 'Its cards arrive here, one every two seconds, and it stands on the floor as the live machine.',
    code: 'Pairing code', shared: 'shared store', memory: 'this server’s memory', waiting: 'waiting for the first card', local: 'on this PC the phone needs the PC’s network address, not localhost',
    privacy: 'Only eight holes, a distance and a state leave the phone for each card. The sound stays on the phone.',
    openHere: 'Open the phone’s page here', cancel: 'Cancel',
    idleH: 'Put a phone at a real machine.', idleP: 'Pair it and its cards arrive here over the server, from a second device, as you watch.',
    pairing: 'Pairing…', pairBtn: 'Pair a phone', unpair: 'Unpair',
    live: (id: string, n: number, link: string, store: string) => `Paired phone ${id} · ${n} cards received · ${link} · ${store}`,
    streaming: 'streaming', polling: 'polling every 2 s', kept: 'kept in this server’s memory',
    banner: 'Paired with a shed screen', bannerCode: 'code',
    bannerWait: 'Start the microphone and learn this machine’s normal; every card after that goes to the screen.',
    bannerSent: (n: number, waiting: number) => `${n} ${n === 1 ? 'card' : 'cards'} sent${waiting ? `, ${waiting} waiting` : ''}. Only the holes, distance and state leave the phone.`,
  },
  note: {
    live: (who: string, n: number) => `Phrased just now by ${who} from the facts · all ${n} numbers checked against them`,
    saved: (date: string) => `Phrased by a Lyzr agent on ${date}, saved with the app · numbers checked against the facts`,
    template: 'Template', notUsed: (who: string, why: string) => `Template · ${who} was not used: ${why}`,
    asking: (who: string) => `Asking ${who}…`, again: 'Phrase it again', live2: (who: string) => `Phrase live with ${who}`,
    noKey: 'With a Lyzr agent (LYZR_API_KEY, LYZR_AGENT_NOTE) or ANTHROPIC_API_KEY on the server, a language model can phrase this note in the owner’s language. It receives only the facts below and may not change a number.',
    facts: 'The facts the note is written from',
  },
  cluster: {
    title: (town: string, n: number, kind: string) => `${town}: ${n} ${kind}s, one technician`,
    sub: 'Every pin is a shed of its own, run through NAADI with its own fault or none, wear, power, floor, order book and sensor kit. The list is the technician’s week: the sheds where waiting costs most come first. Change the kind of shed in the setup row to see another town. Sheds, positions and readings are synthetic.',
    act: 'sheds to act on this week', watch: 'sheds to watch', saved: 'saved if every repair goes into its best window',
    loading: (town: string) => `Loading the map of ${town}…`, legend: ['Act this week', 'Watch', 'Nothing to repair'],
  },
  decide: {
    snoozed: (p: string) => `Snoozed. NAADI checks again at the next card, 18:00 today. Waiting until Sunday raises the chance it fails first to ${p}.`,
    undo: 'Undo', undoApproval: 'Undo approval', approved: 'Repair approved at 12:04. Two drafts wait on your phone.',
    whatsapp: 'WhatsApp to Laxmi Bearing House', draft: 'Draft', tech: 'Ramesh Patil, technician', held: 'Held',
    order: (part: string, by: string, place: string) => `“Namaskar. Need ${part} by ${by} for ${place}. Please confirm stock and rate.”`,
    satEve: 'Saturday evening', thuNoon: 'Thursday 12:00',
    slot: (when: string, hero: string) => `${when} held for ${hero}. Confirm on your phone to book.`,
  },
  log: {
    empty: 'No decisions yet. Approvals and undos are kept on this device and sealed one onto the next, so they survive a reload or a lost signal and cannot be edited unnoticed.',
    word: { approved: 'Approved', snoozed: 'Not now', open: 'Undone' } as Record<string, string>,
    cutOff: 'power cut off', noStock: 'part out of stock',
    ok: (n: number, legacy: number) => `Chain verified: ${n} ${n === 1 ? 'entry' : 'entries'}, each sealed over the one before${legacy ? `; ${legacy} older ${legacy === 1 ? 'entry was' : 'entries were'} written before sealing` : ''}.`,
    hashBad: ' This browser’s SHA-256 disagrees with the page’s; do not trust the check here.',
    broken: (i: number) => `Broken at entry ${i}: it was changed, removed or reordered after it was written.`,
    kept: 'Kept on this device only.', download: 'Download the log', clear: 'Clear the log',
    by: (name: string, device: string) => `asked from ${name} ${device}, sealed here`,
  },
  panel: {
    nothing: 'nothing to act on', keep: 'Nothing to repair.', keepRun: 'Keep running.',
    quiet: (hero: string, holes: number) => `In fourteen days ${hero} punched ${holes} isolated hole${holes === 1 ? '' : 's'}, about what the false-hole rate predicts, and the change-point test never fired. With no change there is no forecast, no ranking of causes and no bill, and no draft waits for your approval.`,
    record: (hero: string) => `Open ${hero}’s record`,
    past: (k: number) => `Replaying card ${k}. The decision below is for card 56, now.`,
  },
  sessions: {
    h: 'Saved on this device', sub: 'Every learned normal is kept with the cards it punched, in this browser only. Resume one to score the same machine again without learning: hold the phone in the same place.',
    reading: 'Reading saved sessions…', empty: 'Nothing saved yet. Learn a machine’s normal and its session is saved here, card by card.',
  },
  rules: {
    title: 'The rulebook', sub: 'Every fault NAADI can name: what it looks like in a spectrum, what it sounds like, which channels it punches, the evidence that moves it and what to do. Every diagnosis in the app cites one of these IDs.',
    evidence: 'Evidence and its weight', todo: 'What to do', source: (s: string) => `Source: ${s}. Likelihood ratios are expert-set and will be updated by each shed’s repair log.`,
  },
  floor: {
    hole: 'Hole: a channel left normal', caption: 'Machine state at card 56',
    gridH: 'Every machine, now', gridSub: (when: string) => `The last twelve cards of each machine as of ${when}, and what NAADI would do about it.`,
    punched: 'Punched · one card per 6 h', ahead: 'Ahead · blank cards, not yet punched',
    noDiag: 'No diagnosis yet: nothing has left this machine’s normal.', later: 'Inside its normal so far; the change comes later in the fortnight.',
    likely: 'Most likely', isolated: (n: number) => `${n} isolated hole${n > 1 ? 's' : ''} so far, about what a 1% false-hole rate predicts.`, noHoles: 'No holes so far this fortnight.',
    livePhone: 'A phone at the machine, sending over the server', liveYour: (src: string) => `Your ${src}`, mic: 'microphone', fan: 'synthesised fan',
    liveCount: (n: number) => `${n} cards · one every 2 s`, waitFirst: 'Waiting for the first card.', holesIn: 'Holes in', noLiveHoles: 'No holes: every channel inside the normal you taught it',
    lastDist: 'Last card’s distance', dist: 'Distance', against: (thr: string) => `against its own threshold of ${thr}`, openLab: 'Open the Live Lab',
    liveChip: 'Live machine on the floor', no3d: 'The 3D shed needs WebGL.', no3dP: 'The card record above carries the same data, card for card.',
    agents3d: 'The 3D agents need WebGL. The tape beside them carries every call and result.',
    rowsPerSix: 'one row per six hours',
  },
  setup: {
    another: 'Another fortnight', back: 'Back to the demo', done: 'Done', change: 'Change',
    note: (about: string, isDemo: boolean, seed: number) => `${about}. ${isDemo ? 'The original demo.' : `Fortnight ${seed}.`} Every reading is synthetic and rebuilt from these choices; the maths is the same.`,
  },
};
export type OwnerText = typeof en;

// Hindi and Marathi are in ./owner.hi.ts and ./owner.mr.ts, loaded only when chosen
export const OWNER = { en };
