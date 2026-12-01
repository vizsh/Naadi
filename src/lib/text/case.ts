// The case file: one machine's evidence, forecast, costs and the agents' trace.
const en = {
  cs: {
    walk: 'Walk through the repair, step by step',
    fallSub: (k: number, fam: string) => `One ridge per six-hour card, the first at the back and card ${k} at the front in vermilion. Watch ${fam} rise out of the floor on its dashed cursors as the wear grows. Drag to turn the sheet; scrub the replay above to build it card by card.`,
    fallLeg: ['A card’s envelope spectrum', 'The card being read', 'Fault cursors, measured speed', 'Machine off'],
    chainSub: 'Each column is one card; each row is one of the eight channels NAADI scores. The coloured edge is the card’s state.',
    chainSubPlain: 'Each column is one card; each row is one of the eight channels NAADI scores.',
    phoneOnly: ' With a phone only, current and temperature have no sensor, so their rows stay grey.',
    wearH: (k: number | null) => `Wear and time to failure${k ? `, as known at card ${k}` : ''}`,
    fit: (n: number, from: number, b: string, se: string, p10: string, p50: string, p90: string) => `Growth rate fitted by least squares on ${n} cards from card ${from}, the first clear of this machine’s normal band: b = ${b} ± ${se} per day. Time to failure P10 ${p10} d · P50 ${p50} d · P90 ${p90} d. The fan widens the fit’s error for smoothing and adds a ±15% prior on how wear accelerates, as tuned on the `,
    modelCard: 'model card',
    curve: (b: string, a: string, z: string) => `Wear is speeding up: the forecast uses the slope at this card, ${b} per day, and a curvature of ${a} per day² (z = ${z}).`,
    noCurve: 'No significant curvature: wear is growing at a steady rate, so the forecast is a straight line on this chart.',
    noEvidence: 'None yet. A channel counts as evidence once it is punched on two of its last six cards.',
    voice: 'voice note',
    noteUsed: (en: string, without: string, withIt: string) => `“${en}.” Counted as evidence term e3, weak on purpose. Without it the leading cause was at ${without}%; with it, ${withIt}%.`,
    noteLater: (who: string, k: number) => `${who}’s voice note arrives on card ${k}.`,
    costH: 'What each repair window costs', costSub: 'Expected cost = chance it fails first × the breakdown bill, plus the planned bill otherwise.',
    pricedNow: 'Priced at card 56, today. The replay changes the evidence and the forecast above, not today’s bill.',
    formula: (u: string, p: string, n: string) => `E[cost of window t] = F(t) × ${u} + (1 − F(t)) × (${p} + lost output), with F(t) from ${n} Monte Carlo runs.`,
    traceH: 'How the agents got here', traceSub: 'Every number above came from a deterministic tool; the agents chose which tools to call and wrote the drafts. Nothing outward goes out without the owner.',
    whatIfs: 'Run the agents with what-ifs',
    specOff: (k: number, card: number) => `The machine was off on card ${k}; this is card ${card}, the last one scored. `,
    specSub: 'What the drive-end accelerometer heard after demodulation, against this machine’s own healthy first week.',
    specLeg: (card: number) => [`Card ${card}`, 'Baseline, first week', 'BPFO family at this speed', 'Other bearing tones'],
    useMeasured: 'Use the speed measured from the 1× peak', measured: 'measured',
    broad: (db: string) => `No single tone here: the band from 150 to 390 Hz stands ${db} dB above the first week, the hiss of balls rubbing instead of rolling.`,
    flat: (card: number, fam: string, db: string) => `On card ${card} the spectrum is flat at ${fam}: ${db} dB above the local floor. There is nothing for the physics to explain yet.`,
    onTones: (fam: string, db: string) => `At these cursors ${fam} stands ${db} dB above the local floor: the peaks sit exactly on the fault’s tones.`,
    miss: (db: string, rpm: string) => `Only ${db} dB at these cursors: at ${rpm} rpm the tones miss the measured peaks. Speed has to be right before the physics can speak.`,
    tonesCap: 'Bearing tones at the selected speed',
    noMachine: (id: string, shed: string) => `No ${id} in this ${shed}`,
    noMachineP: (place: string, names: string) => `${place} has ${names}. Change the shed in the bar above, or open the machine NAADI is following here.`,
    nothingShed: 'Nothing in this shed needs a repair', heroAct: (hero: string) => `${hero} is the one to act on`,
    leading: (label: string, p: number, rule: string) => `${label} is the leading cause at ${p}% under rule ${rule}. `,
    why: { cav: 'Cavitation shows as broadband sound above 2 kHz and a fluttering current, so the envelope spectrum is not the right lens here; the sound and current channels are.', belt: 'Belt slip shows at shaft rate and in the motor current, which is why the 1× and current channels carry its holes.', rotor: 'A cracked rotor bar shows in the motor current first, with sidebands at slip frequency round the supply line, which is why the current channel carries its holes.' },
    healthy: (holes: number, n: number) => `Every channel stayed inside its learned band, apart from ${holes} isolated hole${holes === 1 ? '' : 's'} over ${n} cards. The tail threshold is tuned for about 1% false holes per channel, so this is what healthy looks like.`,
  },
};
export type CaseText = typeof en;

// Hindi and Marathi are in ./case.hi.ts and ./case.mr.ts, loaded only when chosen
export const CASE = { en };
