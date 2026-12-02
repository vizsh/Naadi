// The features built from docs/23: the record drawer, the stethoscope, the sound layer, the
// command palette and the machine passport. Hindi and Marathi are in ./feat.hi.ts and ./feat.mr.ts.
const en = {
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
