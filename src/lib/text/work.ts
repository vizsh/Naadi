// The agents console and the repair bench's longer sentences.
const en = {
  agents: {
    title: 'Agents prepare. The owner decides.',
    subQuiet: 'Seven roles, each allowed only certain tools. This fortnight only the Sentinel has work, and that is the result.',
    sub: 'Seven roles, each allowed only certain tools. Each agent stands where its job is. Press Run and a punched card travels every handoff: the agent that acts rises, its call prints on the tape with what it read and returned. Nothing leaves the shed until the owner opens the gate.',
    toolCall: 'tool call', toolCalls: 'tool calls', outward: 'outward actions', madeUp: 'numbers made up by a language model', held: 'outward actions held at the gate',
    runFor: (hero: string) => `The run for ${hero}`,
    quietRun: (hero: string) => `The Sentinel scored card 56. Nothing on ${hero} has left its normal, so nothing was handed on.`,
    quietTape: (now: string, dS: string, holes: number) => `${now} Degradation ${dS}, under the watch level. ${holes} isolated hole${holes === 1 ? '' : 's'} in fourteen days; the change-point test never fired. Nothing for the Diagnostician, the Prognostician, the Planner or Procurement; nothing at the owner’s gate.`,
    nowHoles: (n: number) => (n ? `${n} isolated hole${n === 1 ? '' : 's'}, within the 1% false-hole rate.` : 'Every channel inside its normal.'),
    queue: 'Queue', ranked: 'Ranked by what waiting could cost.', watchOnly: 'watch only', atStake: (x: string) => `${x} at stake`,
    noteOnly: 'Machines at watch get a note, never an outward action.',
    others: (names: string, n: number) => `${names} ${n === 1 ? 'is' : 'are'} at watch: the agents note their actions but propose nothing outward.`,
    ghost: 'The run, before it runs: each call prints here in full as its agent acts, with what it read and what it returned.',
    gate: 'Owner’s gate', gateHeld: 'The WhatsApp to the dealer and the technician’s hold are ready and held. Approve to release them to your phone; nothing is sent until you tap send there.',
    whatIf: 'What if…', whatIfSub: 'Change a fact; the agents run again with it, in front of you.',
    cut: 'Thursday’s power cut is on', cutD: (noun: string) => `The ${noun} is idle 14:00–18:00 anyway`,
    stock: (part: string) => `The dealer has ${part} in stock`, stockD: 'Otherwise the second dealer needs 3 days',
    note: (who: string) => `Count ${who}’s voice note`, noteD: 'Weak evidence: likelihood ratio 1.8',
    windows: 'Repair windows', risk: (when: string, p: string) => `Risk of failing before ${when}: ${p}.`,
    outbox: 'Outbox', to: (dealer: string) => `WhatsApp to ${dealer}`, ready: 'Ready to send', held2: 'Held',
  },
  bench: {
    nothingH: 'Nothing to repair', nothingP: (hero: string) => `In this fortnight nothing on ${hero} has left its normal, so there is no job to walk through. Choose a fault in the setup row to rehearse its repair.`,
    backFloor: 'Back to the shed floor', setting: 'Setting out the bench…', no3d: '3D is not available on this device. Every step is written out beside the bench.',
    expects: { outer: 'a pit or flaking on the outer race, in the load zone at the bottom', inner: 'a pit or flaking on the inner race', dry: 'a dry, dark race with no grease film' } as Record<string, string>,
    expectLine: (what: string) => `NAADI expects ${what}. Record what is there, not what was expected.`,
    closedH: 'Job closed and sealed',
    closedP: (job: string, machine: string, min: number, planned: number) => `${job} on ${machine}: ${min} min against an estimate of ${planned} min. NAADI predicted `,
    asPlanned: '; the job was done as planned.', found: '; the mistri found ',
    verdict: { planned: 'Done as planned', yes: 'Prediction confirmed', no: 'Prediction not confirmed' },
    learnsH: 'What NAADI learns',
    learnsP: (n: number) => `Each cause’s prior, updated from the ${n} ${n === 1 ? 'repair' : 'repairs'} recorded on this device, counted on top of twenty repairs’ worth of the rulebook’s own belief. Shown, not yet applied to the model: feeding repair records back into the diagnosis is on the roadmap.`,
    cols: ['Cause', 'Found', 'Prior now', 'After these repairs'],
    nextH: 'Next', nextP: 'Teach NAADI the machine’s new normal with the kit back on its mark. The first cards should come back clean.',
    learnNew: 'Learn the new normal', backFloor2: 'Back to the floor', sealed: 'Sealed', overBefore: 'over the record before it.',
    logH: 'Repair records on this device', logP: 'What each job found against what NAADI predicted.',
    logOk: (n: number) => `Chain verified: ${n} ${n === 1 ? 'record' : 'records'}, each sealed over the one before.`, logBroken: (i: number) => `Broken at record ${i}: changed after it was written.`,
  },
};
export type WorkText = typeof en;

// Hindi and Marathi are in ./work.hi.ts and ./work.mr.ts, loaded only when chosen
export const WORK = { en };
