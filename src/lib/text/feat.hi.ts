import type { FeatText } from './feat';

// needs native review: Hindi, machine-drafted
const hi: FeatText = {
  drawer: {
    summary: (n, act, watch, card) => `${n} मशीनें · ${act} कार्रवाई · ${watch} निगरानी · कार्ड ${card}`,
    open: 'कार्ड रिकॉर्ड खोलें', close: 'कार्ड रिकॉर्ड बंद करें', more: 'रिकॉर्ड और दिखाएँ',
    hint: 'खींचें, या R दबाएँ',
  },
};

export { hi };
