import type { FeatText } from './feat';

// needs native review: Marathi, machine-drafted
const mr: FeatText = {
  drawer: {
    summary: (n, act, watch, card) => `${n} मशीन · ${act} कारवाई · ${watch} निगराणी · कार्ड ${card}`,
    open: 'कार्ड नोंद उघडा', close: 'कार्ड नोंद बंद करा', more: 'नोंद अधिक दाखवा',
    hint: 'ओढा, किंवा R दाबा',
  },
};

export { mr };
