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

// ---------------------------------------------------------------- Hindi (spoken) and Marathi (subtitles)
// Machine-drafted; a native speaker should review before the app reaches owners. Numbers stay as
// digits: the Hindi voice reads them in Hindi, and they are the model's own.
const r0 = (x: number) => String(Math.round(x));
const HI: Record<string, string> = {
  open: `इचलकरंजी का एक पावरलूम शेड। नौ मशीनें, एक मालिक, और कोई मेंटेनेंस टीम नहीं। ${hero} की बेयरिंग लगभग ${r.p50.toFixed(1)} दिन में टूट सकती है, और तब ${r0(m.cost.unplanned)} रुपये का ख़र्च आएगा। शेड में अभी किसी को इसकी आवाज़ सुनाई नहीं देती।`,
  home: 'नाडी हर मशीन को पंद्रह सौ रुपये की क्लिप-ऑन किट से, या सिर्फ़ एक फ़ोन से सुनता है। यह हर मशीन का अपना सामान्य सीखता है, भौतिकी से बताता है कि क्या ख़राब है, और हर मरम्मत के समय की क़ीमत रुपयों में बताता है। फ़ैसला मालिक का होता है।',
  ch1: 'पहला अध्याय। शेड।',
  floor: 'यह शेड का फ़्लोर है। हर मशीन हर छह घंटे में एक कार्ड पंच करती है। छेद का मतलब है कि आठ में से कोई सिग्नल उस मशीन के अपने सामान्य से बाहर गया। स्लेटी ठीक है, पीला नज़र रखने के लिए, और लाल तुरंत कार्रवाई के लिए।',
  ch2: 'दूसरा अध्याय। चेतावनी।',
  replay: `रिप्ले दबाइए, और चौदह दिन कुछ सेकंड में चल जाते हैं। ${hero} को देखिए: कार्ड ${alarm + 1} से इसकी चेन गहरी होने लगती है, जबकि बाक़ी साफ़ रहती हैं। यही चेतावनी है, लगभग ${warn} दिन पहले।`,
  vibration: `थ्री-डी ट्विन वही कार्ड पढ़ता है। वाइब्रेशन व्यू में ${hero} हिलता है और लहरें बनाता है, क्योंकि उसका वेलोसिटी चैनल बार-बार सामान्य से बाहर जाता है। यहाँ कुछ भी अंदाज़ा नहीं है; सब कार्डों से बना है।`,
  ch3: 'तीसरा अध्याय। सबूत।',
  spectrum: `केस फ़ाइल खोलिए। एनवेलप स्पेक्ट्रम में ${bpfo.toFixed(1)} हर्ट्ज़ और उसके हार्मोनिक्स पर चोटियाँ हैं: यह आउटर रेस की बॉल पास फ़्रीक्वेंसी है, जो मोटर की प्लेट पर लिखे बेयरिंग नंबर से निकलती है। भौतिकी ख़राबी का नाम बताती है: आउटर रेस में ख़राबी, ${(p.p * 100).toFixed(1)} प्रतिशत संभावना।`,
  waterfall: 'यहाँ छप्पन कार्ड थ्री-डी में एक के ऊपर एक रखे हैं। रिप्ले के साथ ख़राबी की लकीर शोर से ऊपर उठती है, कार्ड-दर-कार्ड, ठीक अपने कर्सर पर।',
  ch4: 'चौथा अध्याय। फ़ैसला।',
  agents: 'अब एजेंट। सात एजेंट बारी-बारी से तय टूल चलाते हैं: कार्ड को अंक देते हैं, कारणों को क्रम में रखते हैं, ख़राबी का अनुमान लगाते हैं, डीलर का स्टॉक देखते हैं, और सबसे सस्ता समय चुनते हैं: गुरुवार, उन्नीस नवंबर, तय बिजली कटौती के दौरान।',
  gate: 'फिर वे मालिक के गेट पर रुक जाते हैं। डीलर का संदेश और मिस्त्री का समय तैयार है, पर मालिक की मंज़ूरी के बिना कुछ नहीं भेजा जाता। हर फ़ैसला एक ऐसे लॉग पर दर्ज होता है जिसे बदला नहीं जा सकता।',
  ch5: 'पाँचवाँ अध्याय। मरम्मत।',
  repair: 'मंज़ूरी के बाद मिस्त्री को थ्री-डी बेंच पर काम मिलता है: क्या करना है, कौन से औज़ार, और कितना समय, एक-एक कदम, हिंदी या मराठी में भी। जाँच के कदम पर वे दर्ज करते हैं कि पुरानी बेयरिंग में असल में क्या दिखा, और नाडी सीखता है कि वह सही था या नहीं।',
  simulate: 'और कोई भी भौतिकी को परख सकता है। फ़ॉल्ट सिम्युलेटर में ख़राबी डालिए, उसकी गंभीरता बढ़ाइए, और देखिए और सुनिए कि नाडी उसे कैसे पकड़ता है।',
  ch6: 'छठा अध्याय। एक शेड से आगे।',
  cluster: `पूरे इचलकरंजी में चौबीस शेड एक मिस्त्री के हफ़्ते में इस क्रम में रखे जाते हैं कि इंतज़ार कितना महँगा पड़ेगा: ${r0(stake)} रुपये दाँव पर।`,
  pair: 'और यह आज ही एक असली मशीन के साथ काम करता है। इस कोड से फ़ोन जोड़िए, उसे चलती मोटर से लगाइए, और उसके कार्ड यहाँ लाइव आते हैं।',
  finale: `वही पखवाड़ा, दो बार। नाडी के बिना बेयरिंग जाम हो जाती है: ${r0(m.cost.unplanned)} रुपये और ${COST.downtimeH} घंटे का लूम का समय। नाडी के साथ इसे गुरुवार, उन्नीस नवंबर को लगभग ${r0(m.cost.best.E)} रुपये में बदला जाता है, ${warn} दिन की चेतावनी के साथ। एक मशीन पर बचत: ${r0(m.cost.saving)} रुपये। नाडी: मशीन को टूटने से पहले सुनिए।`,
};
const MR: Record<string, string> = {
  open: `इचलकरंजीतील एक पॉवरलूम शेड. नऊ मशीन, एक मालक, आणि देखभाल टीम नाही. ${hero} ची बेअरिंग सुमारे ${r.p50.toFixed(1)} दिवसांत बिघडू शकते, आणि तेव्हा ${inr(m.cost.unplanned)} खर्च येईल. शेडमध्ये अजून कोणालाही ते ऐकू येत नाही.`,
  home: 'नाडी प्रत्येक मशीन ₹1,500 च्या क्लिप-ऑन किटने किंवा फक्त फोनने ऐकते. ती प्रत्येक मशीनचे स्वतःचे सामान्य शिकते, भौतिकशास्त्राने काय बिघडले ते सांगते, आणि प्रत्येक दुरुस्तीच्या वेळेची किंमत रुपयांत सांगते. निर्णय मालकाचा.',
  ch1: 'पहिला अध्याय. शेड.',
  floor: 'हा शेडचा फ्लोर आहे. प्रत्येक मशीन दर सहा तासांनी एक कार्ड पंच करते. छिद्र म्हणजे आठपैकी एखादा सिग्नल त्या मशीनच्या सामान्याबाहेर गेला. राखाडी ठीक, पिवळा लक्ष ठेवा, लाल त्वरित कारवाई.',
  ch2: 'दुसरा अध्याय. इशारा.',
  replay: `रिप्ले दाबा, आणि चौदा दिवस काही सेकंदांत चालतात. ${hero} पाहा: कार्ड ${alarm + 1} पासून त्याची साखळी गडद होऊ लागते, बाकी स्वच्छ राहतात. हाच इशारा, सुमारे ${warn} दिवस आधी.`,
  vibration: `थ्री-डी ट्विन तीच कार्डे वाचते. व्हायब्रेशन व्ह्यूमध्ये ${hero} हलते, कारण त्याचा वेलॉसिटी चॅनेल वारंवार सामान्याबाहेर जातो. काहीही अंदाजाने नाही; सर्व कार्डांवरून.`,
  ch3: 'तिसरा अध्याय. पुरावा.',
  spectrum: `केस फाइल उघडा. एन्व्हलप स्पेक्ट्रममध्ये ${bpfo.toFixed(1)} हर्ट्झ आणि त्याच्या हार्मोनिक्सवर शिखरे आहेत: आउटर रेसची बॉल पास फ्रिक्वेन्सी, मोटरच्या प्लेटवरील बेअरिंग नंबरवरून. भौतिकशास्त्र बिघाडाचे नाव सांगते: आउटर रेस बिघाड, ${(p.p * 100).toFixed(1)}% शक्यता.`,
  waterfall: 'येथे छप्पन कार्डे थ्री-डीमध्ये रचलेली आहेत. रिप्लेसोबत बिघाडाची रेषा आवाजातून वर येते, कार्ड-दर-कार्ड, अगदी तिच्या कर्सरवर.',
  ch4: 'चौथा अध्याय. निर्णय.',
  agents: 'आता एजंट. सात एजंट क्रमाने ठरलेली साधने चालवतात: कार्डला गुण, कारणांचा क्रम, बिघाडाचा अंदाज, डीलरचा स्टॉक, आणि सर्वात स्वस्त वेळ: गुरुवार, 19 नोव्हेंबर, नियोजित वीजकपातीत.',
  gate: 'मग ते मालकाच्या दारावर थांबतात. डीलरचा संदेश आणि मिस्त्रीची वेळ तयार आहे, पण मालकाच्या मंजुरीशिवाय काहीच पाठवले जात नाही. प्रत्येक निर्णय न बदलता येणाऱ्या लॉगवर नोंदवला जातो.',
  ch5: 'पाचवा अध्याय. दुरुस्ती.',
  repair: 'मंजुरीनंतर मिस्त्रीला थ्री-डी बेंचवर काम मिळते: काय करायचे, कोणती साधने, किती वेळ, एकेक पायरी, हिंदी किंवा मराठीतही. तपासणीच्या पायरीवर जुन्या बेअरिंगमध्ये खरोखर काय दिसले ते नोंदवतात, आणि नाडी शिकते की ती बरोबर होती का.',
  simulate: 'आणि कोणीही भौतिकशास्त्र तपासू शकतो. फॉल्ट सिम्युलेटरमध्ये बिघाड टाका, त्याची तीव्रता वाढवा, आणि नाडी तो कसा पकडते ते पाहा आणि ऐका.',
  ch6: 'सहावा अध्याय. एका शेडपलीकडे.',
  cluster: `संपूर्ण इचलकरंजीत चोवीस शेड एका मिस्त्रीच्या आठवड्यात, थांबणे किती महाग पडेल त्या क्रमाने: ${inr(stake)} पणाला.`,
  pair: 'आणि हे आजच खऱ्या मशीनसोबत चालते. या कोडने फोन जोडा, चालू मोटरला लावा, आणि त्याची कार्डे येथे लाइव्ह येतात.',
  finale: `तोच पंधरवडा, दोनदा. नाडीशिवाय बेअरिंग अडकते: ${inr(m.cost.unplanned)} आणि ${COST.downtimeH} तास लूमचा वेळ. नाडीसोबत ती गुरुवार, 19 नोव्हेंबरला सुमारे ${inr(m.cost.best.E)} मध्ये बदलली जाते, ${warn} दिवसांच्या इशाऱ्यासह. एका मशीनवर बचत: ${inr(m.cost.saving)}. नाडी: मशीन बिघडण्याआधी ऐका.`,
};
// the Hindi caption shows ₹ and grouping; the Hindi voice reads plain digits
const hiCaption = (t: string) => t.replace(/(\d{4,}) रुपये/g, (_, d) => `${inr(Number(d))}`);
const localized = lines.map((l) => ({ ...l, hi: { caption: hiCaption(HI[l.id]), speak: HI[l.id].replace(/नाडी/g, 'नाड़ी') }, mr: { caption: MR[l.id] } }));

const out = join(__dirname, '..', 'src', 'lib', 'demo', 'narration.json');
writeFileSync(out, JSON.stringify({ setup: DEFAULT_SETUP, lines: localized }, null, 1) + '\n');
console.log(`${lines.length} lines written to src/lib/demo/narration.json`);
for (const l of lines) console.log(`- ${l.id}: ${l.speak}`);
