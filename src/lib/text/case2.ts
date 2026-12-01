// The rest of the case file: headings, the replay line, the bill's rows and the other machines.
const en = {
  cx: {
    status: (p: string, f7: string, save: string) => `${p ? `${p} · ` : ''}fails within 7 days: ${f7} · repairing Thursday saves ${save}`,
    replayAria: 'Replay this case card by card', replayAriaOther: 'Replay this record card by card',
    whyFreq: 'Why that frequency',
    bearSub: (kind: 'race' | 'dry' | 'other', name: string) => kind === 'race' ? `Below, a section through the ${name}, to scale, slowed 40 times; each tick on the strip is a ball crossing the defect.` : kind === 'dry' ? `Below, a section through the ${name}, slowed 40 times: no spall, but the dashed bands where the balls rub on dry races.` : 'Below, what the fault does to the machine, slowed 40 times, with the signal it makes at shaft rate on the strip.',
    hear: 'Hear it', fallH: 'Every card’s spectrum, stacked', legend: 'Legend',
    chainH: (name: string) => `${name}, channel by channel`,
    rulPast: (k: number) => `The forecast made from cards 1–${k}. The dotted line is what was recorded afterwards, which this forecast had not seen.`,
    rulPh: (k: number) => `Change detected at card ${k}; the growth fit waits for four cards clear of this machine’s normal band.`,
    rulNone: 'Nothing has left this machine’s normal yet, so there is nothing to forecast.',
    rulNow: 'Degradation index on a log scale, where steady exponential wear draws a straight line.',
    rulLeg: ['Measured', 'Recorded later', 'Median forecast', 'P10–P90 forecast'],
    today: (b: string, se: string, p50: string) => `Today’s fit, for comparison: b = ${b} ± ${se} per day, P50 ${p50} days.`,
    causes: (k: number | null) => `Ranked causes${k ? `, card ${k}` : ''}`,
    prior: (noun: string) => `Prior from ${noun}-motor failures, multiplied by each rule’s likelihood ratio, then normalised.`,
    noDiag: (k: number) => `No diagnosis yet on card ${k}: nothing has left this machine’s normal, so the ranking is the rulebook’s prior.`,
    evidence: (k: number | null) => `Evidence${k ? `, card ${k}` : ''}`,
    lost: (h: number, perH: string, margin: string, orders: string, wages: string) => `Lost output: ${h} h × ${perH}/h (margin ${margin}${orders ? `, ${orders} orders` : ''} + idle wages ${wages})`,
    rush: (part: string, price: string, pct: number) => `Rush part: ${part} at ${price} + ${pct}%`,
    callout: 'Emergency call-out',
    secondary: (pct: number, amt: string) => `Secondary damage: ${pct}% × ${amt} (shaft, housing)`,
    bill: 'Breakdown bill',
    planned: (part: string, labour: string) => `Planned bill: part ${part} + labour ${labour}`,
    kit: (orders: string, price: string, save: string, times: string) => `Orders: ${orders}. Listening with the clip-on kit (${price}): repairing in the best window saves ${save}, ${times} times what the kit cost.`,
    phone: (orders: string) => `Orders: ${orders}. Listening with a phone only: no kit to buy, but no motor current or housing temperature, and the bearing is heard through the air, so its tones stand lower.`,
    specH: (card: number) => `Envelope spectrum, card ${card}`,
    table: 'Table', speed: 'Shaft speed',
    tone: ['Tone', 'Hz', 'Now, dB over floor', 'Baseline, dB over floor'],
    degr: 'degradation', changeAt: (k: number) => `change detected at card ${k}`, ttf: (d: string) => `time to failure P50 ${d} d`,
    asKnown: (label: string) => `As known at the end of ${label}`, nowCard: 'Now, card 56',
    open: (name: string) => `Open ${name}`,
    isolated: (n: number) => `${n} isolated hole${n === 1 ? '' : 's'} in 14 days, inside the 1% false-hole budget`,
    wear: (rul: boolean): string => rul ? 'Wear and time to failure' : 'Wear',
    otherRul: (k: number, p50: string, p10: string, p90: string) => `Change detected at card ${k}; time to failure P50 ${p50} days (P10 ${p10}, P90 ${p90}).`,
    flat: 'Flat and well under the watch level: nothing is wearing faster than the machine’s own normal.',
    recommends: 'What NAADI recommends', nothing: 'Nothing to act on',
  },
};
export type CaseText2 = typeof en;

// Hindi and Marathi are in ./case2.hi.ts and ./case2.mr.ts, loaded only when chosen
export const CASE2 = { en };
