// Writes the demo's narration, src/lib/demo/narration.json, from the model itself, so every
// number the narrator says is the number on screen (the demo always plays the default setup).
// Each line has a caption (what is shown) and a spoken form (rupees, hertz and part numbers in
// words, so the voice never stumbles on a symbol). Then scripts/demo-voice.py renders the audio.
//   npm run demo:script
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getModel } from '../src/lib/model';
import { DEFAULT_SETUP, heroName, setActiveSetup, activeShed } from '../src/lib/model/setup';
import { inr, N_PAST } from '../src/lib/model/core';
import { COST } from '../src/lib/model/decide';
import { defectFactors } from '../src/lib/model/physics';
import { buildCluster, TOWNS } from '../src/lib/cluster';

setActiveSetup(DEFAULT_SETUP);
const m = getModel();
const hero = heroName(), shed = activeShed(), town = TOWNS[DEFAULT_SETUP.shed].town;
const r = m.loom.rul!, alarm = m.loom.ph!.alarm;
const bpfo = (defectFactors().BPFO * m.measuredRpm) / 60;
const stake = buildCluster(DEFAULT_SETUP.shed).reduce((a, s) => a + s.saving, 0);
const warn = Math.round((N_PAST - 1 - alarm) / 4 + r.p50);
const when = m.cost.best.when.replace(/,.*/, '');

// ---------------------------------------------------------------- numbers, spoken (Indian system)
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function under100(n: number) { return n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ''); }
function under1000(n: number) { const h = Math.floor(n / 100), rest = n % 100; return [h ? `${ONES[h]} hundred` : '', rest ? under100(rest) : ''].filter(Boolean).join(' '); }
function words(n: number): string {
  n = Math.round(n);
  if (n === 0) return 'zero';
  const crore = Math.floor(n / 1e7), lakh = Math.floor((n % 1e7) / 1e5), thousand = Math.floor((n % 1e5) / 1e3), rest = n % 1000;
  return [crore ? `${under1000(crore)} crore` : '', lakh ? `${under100(lakh)} lakh` : '', thousand ? `${under100(thousand)} thousand` : '', rest ? under1000(rest) : ''].filter(Boolean).join(' ');
}
const rupees = (n: number) => `${words(n)} rupees`;
const dec = (x: number, d = 1) => { const [a, b] = x.toFixed(d).split('.'); return `${words(Number(a))} point ${b.split('').map((c) => ONES[Number(c)]).join(' ')}`; };
const p = m.post[0];
const DAYS: Record<string, string> = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
const MONTHS: Record<string, string> = { Nov: 'November', Dec: 'December', Oct: 'October' };
const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth'];
const ordinal = (n: number) => (n <= 20 ? ORD[n] : n % 10 === 0 ? `${TENS[n / 10]}ieth`.replace('yieth', 'ieth') : `${TENS[Math.floor(n / 10)]}-${ORD[n % 10]}`);
/** "Thu 19 Nov" said as "Thursday, the nineteenth of November". */
const sayDate = (d: string) => d.replace(/^(\w{3}) (\d+) (\w{3})$/, (_, a, b, c) => `${DAYS[a] ?? a}, the ${ordinal(Number(b))} of ${MONTHS[c] ?? c}`);
const whenSaid = sayDate(when);

interface Line { id: string; caption: string; speak: string }
const L = (id: string, caption: string, speak = caption): Line => ({ id, caption, speak });
const lines: Line[] = [
  L('open', `A ${shed.label.toLowerCase()} in ${town}. Nine machines, one owner, no maintenance team. ${hero} is about ${r.p50.toFixed(1)} days from a breakdown that would cost ${inr(m.cost.unplanned)}, and nobody on the floor can hear it yet.`,
    `A ${shed.label.toLowerCase()} in ${town}. Nine machines, one owner, and no maintenance team. ${hero} is about ${dec(r.p50)} days from a breakdown that would cost ${rupees(m.cost.unplanned)}. And nobody on the floor can hear it yet.`),
  L('home', 'NAADI listens to every machine with a ₹1,500 clip-on kit, or just a phone. It learns each machine’s own normal, explains what is wrong with physics, and prices every repair window in rupees. The owner decides.',
    'NAADI listens to every machine with a fifteen hundred rupee clip-on kit, or just a phone. It learns each machine’s own normal, explains what is wrong with physics, and prices every repair window in rupees. The owner decides.'),
  L('ch1', 'Chapter one. The shed.'),
  L('floor', 'This is the shed floor. Every machine punches a card every six hours. A hole means one of eight signals left that machine’s own normal. Grey is fine, amber is watch, vermilion is act.'),
  L('ch2', 'Chapter two. The warning.'),
  L('replay', `Press replay, and fourteen days run in seconds. Watch ${hero}: its chain starts to darken at card ${alarm + 1}, while the others stay clean. That is the warning, about ${warn} days ahead.`,
    `Press replay, and fourteen days run in seconds. Watch ${hero}. Its chain starts to darken at card ${words(alarm + 1)}, while the others stay clean. That is the warning, about ${words(warn)} days ahead.`),
  L('vibration', `The 3D twin reads the same cards. In vibration view, ${hero} shakes and ripples, because its velocity channel keeps leaving normal. Nothing here is guessed; it is drawn from the cards.`),
  L('ch3', 'Chapter three. The evidence.'),
  L('spectrum', `Open the case file. The envelope spectrum shows peaks at ${bpfo.toFixed(1)} hertz and its harmonics: the ball-pass frequency of the outer race, computed from the bearing number on the motor plate. The physics names the fault: ${p.name.toLowerCase()}, ${(p.p * 100).toFixed(1)}% likely.`,
    `Open the case file. The envelope spectrum shows peaks at ${dec(bpfo)} hertz, and its harmonics. That is the ball pass frequency of the outer race, computed from the bearing number on the motor plate. The physics names the fault: ${p.name.toLowerCase()}, ${dec(p.p * 100)} percent likely.`),
  L('waterfall', 'Here are all fifty-six cards, stacked in 3D. As the replay runs, the fault’s ridge rises out of the noise, card by card, exactly on its cursors.'),
  L('ch4', 'Chapter four. The decision.'),
  L('agents', `Now the agents. Seven of them call deterministic tools in turn: they score the card, rank the causes, forecast the failure, check the dealer’s stock, and find the cheapest window: ${when}, during the scheduled power cut.`,
    `Now the agents. Seven of them call deterministic tools in turn. They score the card, rank the causes, forecast the failure, check the dealer’s stock, and find the cheapest window: ${whenSaid}, during the scheduled power cut.`),
  L('gate', 'Then they stop at the owner’s gate. The dealer’s message and the technician’s slot are drafted, but nothing is sent until the owner approves. Every decision is sealed on a tamper-evident log.'),
  L('ch5', 'Chapter five. The repair.'),
  L('repair', 'After approval, the mechanic gets the job on a 3D bench: what to do, which tools, and how long, one step at a time, in Hindi or Marathi too. At the inspection step, they record what the old bearing really shows, and NAADI learns whether it was right.'),
  L('simulate', 'And anyone can test the physics. In the fault simulator, inject a fault, drag its severity, and watch and hear NAADI catch it.'),
  L('ch6', 'Chapter six. Beyond one shed.'),
  L('cluster', `Across ${town}, twenty-four sheds are ranked into one technician’s week by what waiting would cost: ${inr(stake)} at stake.`,
    `Across ${town}, twenty-four sheds are ranked into one technician’s week, by what waiting would cost. ${rupees(stake).replace(/^./, (c) => c.toUpperCase())} at stake.`),
  L('pair', 'And it works with a real machine today. Pair a phone from this code, hold it to a running motor, and its cards arrive here, live.'),
  L('finale', `The same fortnight, twice. Without NAADI, the bearing seizes: ${inr(m.cost.unplanned)} and ${COST.downtimeH} hours of loom time. With NAADI, it is replaced on ${when} for about ${inr(m.cost.best.E)}, with ${warn} days of warning. Saved on one machine: ${inr(m.cost.saving)}. NAADI: hear the machine before it breaks.`,
    `The same fortnight, twice. Without NAADI, the bearing seizes. ${rupees(m.cost.unplanned).replace(/^./, (c) => c.toUpperCase())}, and ${words(COST.downtimeH)} hours of loom time. With NAADI, it is replaced on ${whenSaid}, for about ${rupees(m.cost.best.E)}, with ${words(warn)} days of warning. Saved on one machine: ${rupees(m.cost.saving)}. NAADI. Hear the machine, before it breaks.`),
];

const out = join(__dirname, '..', 'src', 'lib', 'demo', 'narration.json');
writeFileSync(out, JSON.stringify({ setup: DEFAULT_SETUP, lines }, null, 1) + '\n');
console.log(`${lines.length} lines written to src/lib/demo/narration.json`);
for (const l of lines) console.log(`- ${l.id}: ${l.speak}`);
