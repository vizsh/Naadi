// The features built from docs/23: the record drawer, the stethoscope, the sound layer, the
// command palette and the machine passport. Hindi and Marathi are in ./feat.hi.ts and ./feat.mr.ts.
const en = {
  drawer: {
    summary: (n: number, act: number, watch: number, card: number) => `${n} machines · ${act} act · ${watch} watch · card ${card}`,
    open: 'Open the card record', close: 'Close the card record', more: 'Show more of the record',
    hint: 'Drag, or press R',
  },
};
export type FeatText = typeof en;

export const FEAT = { en };
