// Writes the scenarios' narration, src/lib/demo/stories.json, from the model itself: each scenario
// is computed under its own setup, so every number the narrator says is the number on screen and
// in the transparency rail. Each line has a caption (what is shown) and a spoken form (rupees,
// hertz and decimals in words); Hindi is spoken in Hindi, Marathi is subtitled. Then
// `npm run demo:voice -- --book stories` (and `--lang hi`) renders the audio.
//   npm run story:script
// The checks at the bottom of each scenario stop the script if the model ever stops supporting
// what the story claims (for example, that the bearing will not last until Sunday).
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getModel } from '../src/lib/model';
import { setActiveSetup, heroName, activeBearing } from '../src/lib/model/setup';
import { inr, N_PAST } from '../src/lib/model/core';
import { SCENARIOS, SCEN_IDS, factsOf, type ScenId } from '../src/lib/demo/scenarios';

// ---------------------------------------------------------------- numbers, spoken (Indian system)
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const under100 = (n: number) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ''));
const under1000 = (n: number) => { const h = Math.floor(n / 100), rest = n % 100; return [h ? `${ONES[h]} hundred` : '', rest ? under100(rest) : ''].filter(Boolean).join(' '); };
function words(n: number): string {
  n = Math.round(n);
  if (n === 0) return 'zero';
  const lakh = Math.floor(n / 1e5), thousand = Math.floor((n % 1e5) / 1e3), rest = n % 1000;
  return [lakh ? `${under100(lakh)} lakh` : '', thousand ? `${under100(thousand)} thousand` : '', rest ? under1000(rest) : ''].filter(Boolean).join(' ');
}
const rupees = (n: number) => `${words(n)} rupees`;
const dec = (x: number) => { const [a, b] = x.toFixed(1).split('.'); return `${words(Number(a))} point ${ONES[Number(b)]}`; };
const pctSay = (p: number) => `${dec(p * 100)} percent`;
const pct1 = (p: number) => (p * 100).toFixed(1);
const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
/** "6205-2RS" said as "six two oh five" */
const bearingSay = (name: string) => name.replace(/-.*$/, '').split('').map((c) => (c === '0' ? 'oh' : ONES[Number(c)])).join(' ');
/** Hindi captions show ₹ and grouping; the Hindi voice reads plain digits and रुपये */
const hiCap = (t: string) => t.replace(/(\d{4,}) रुपये/g, (_, d) => inr(Number(d)));
const hiSpeak = (t: string) => t.replace(/नाडी/g, 'नाड़ी').replace(/(\S+) 0(\d)\b/g, '$1 $2');

interface Line { id: string; caption: string; speak: string; hi: { caption: string; speak: string }; mr: { caption: string } }
const out: Record<string, { setup: unknown; lines: Line[] }> = {};

for (const id of SCEN_IDS) {
  const sc = SCENARIOS[id];
  setActiveSetup(sc.setup);
  const m = getModel();
  const F = factsOf(m);
  const r = F.r!;
  const alarm = F.alarm!;
  const W = Object.fromEntries(m.cost.windows.map((w) => [w.id, w])) as Record<'now' | 'thu' | 'sun' | 'rtf', (typeof m.cost.windows)[number]>;
  const first = sc.owner.split(' ')[0];
  const daysAgo = Math.round((N_PAST - 1 - alarm) / 4);
  const warn = Math.round(F.warn!);
  const hero = F.hero, heroHi = heroName('hi'), heroMr = heroName('mr');
  const b = activeBearing().name.replace(/-.*$/, '');
  const firstAct = m.loom.cards.findIndex((c) => c.state === 'act');
  const T = {
    unplanned: inr(F.unplanned), best: inr(F.best.E), saving: inr(F.saving),
    now: inr(W.now.E), thu: inr(W.thu.E), sun: inr(W.sun.E),
  };
  const R = { unplanned: Math.round(F.unplanned), best: Math.round(F.best.E), saving: Math.round(F.saving), now: Math.round(W.now.E), thu: Math.round(W.thu.E), sun: Math.round(W.sun.E) };
  const L: Record<string, [string, string, string, string]> = {}; // en caption, en speak, hi, mr
  const say = (k: string, en: string, enSpeak: string | null, hi: string, mr: string) => { L[k] = [en, enSpeak ?? en, hi, mr]; };

  if (id === 'rush') {
    if (!(W.sun.F > 0.9)) throw new Error('rush: the story says the bearing will not last until Sunday');
    if (F.best.id !== 'thu') throw new Error('rush: the story says Thursday’s power cut is the window');
    say('open', `${F.town}, Tuesday noon. ${sc.owner} runs nine machines and no maintenance team. A wedding-season order is due on Saturday, so every hour a loom stands still now costs a late-delivery penalty on top of the lost cloth.`, null,
      `इचलकरंजी, मंगलवार दोपहर। अनिल माने नौ मशीनें चलाते हैं, बिना किसी मेंटेनेंस टीम के। शादी के सीज़न का एक ऑर्डर शनिवार को देना है, इसलिए अभी लूम का हर रुका हुआ घंटा, कपड़े के नुकसान के ऊपर देरी का जुर्माना भी लाता है।`,
      `इचलकरंजी, मंगळवार दुपार. अनिल माने नऊ मशीन चालवतात, देखभाल टीमशिवाय. लग्नसराईची एक ऑर्डर शनिवारी द्यायची आहे, म्हणून आता लूम थांबलेला प्रत्येक तास कापडाच्या नुकसानावर उशिराचा दंडही आणतो.`);
    say('a1', 'Act one. The warning: Monday, the ninth of November.', null, 'पहला अंक। चेतावनी: सोमवार, नौ नवंबर।', 'पहिला अंक. इशारा: सोमवार, 9 नोव्हेंबर.');
    say('floor', `Every machine here punches a card every six hours, and a hole means a signal has left that machine’s own normal. ${hero} started punching holes ${daysAgo} days ago, at card ${alarm + 1}, long before anyone on the floor could hear a thing.`,
      `Every machine here punches a card every six hours, and a hole means a signal has left that machine’s own normal. ${hero} started punching holes ${words(daysAgo)} days ago, at card ${words(alarm + 1)}, long before anyone on the floor could hear a thing.`,
      `यहाँ हर मशीन हर छह घंटे में एक कार्ड पंच करती है, और छेद का मतलब है कि कोई सिग्नल उस मशीन के अपने सामान्य से बाहर गया। ${heroHi} ने ${daysAgo} दिन पहले, कार्ड ${alarm + 1} पर, छेद पंच करना शुरू किया, शेड में किसी को कुछ सुनाई देने से बहुत पहले।`,
      `इथे प्रत्येक मशीन दर सहा तासांनी एक कार्ड पंच करते, आणि छिद्र म्हणजे एखादा सिग्नल त्या मशीनच्या स्वतःच्या सामान्याबाहेर गेला. ${heroMr} ने ${daysAgo} दिवसांपूर्वी, कार्ड ${alarm + 1} वर, छिद्रे पंच करायला सुरुवात केली, शेडमध्ये कुणालाही काही ऐकू येण्याच्या खूप आधी.`);
    say('replay', `Replay the fortnight. The other looms stay blank while ${hero} turns amber, then vermilion. Run hard for the rush order, its drive-end bearing is wearing fast.`, null,
      `पखवाड़े का रिप्ले देखिए। बाक़ी लूम साफ़ रहते हैं, जबकि ${heroHi} पहले पीला, फिर लाल होता है। रश ऑर्डर के लिए ज़ोर से चलने से इसकी ड्राइव-एंड बेयरिंग तेज़ी से घिस रही है।`,
      `पंधरवड्याचा रिप्ले पाहा. बाकी लूम स्वच्छ राहतात, तर ${heroMr} आधी पिवळा, मग लाल होतो. रश ऑर्डरसाठी जोरात चालल्याने त्याची ड्राइव्ह-एंड बेअरिंग वेगाने झिजते आहे.`);
    say('listen', `Put the stethoscope on that bearing, slowed twenty times. The ringing is a ball striking a crack in the outer race, about ${Math.round(F.bpfo)} times a second.`,
      `Put the stethoscope on that bearing, slowed twenty times. The ringing is a ball striking a crack in the outer race, about ${words(Math.round(F.bpfo))} times a second.`,
      `उस बेयरिंग पर स्टेथोस्कोप रखिए, बीस गुना धीमा। यह खनक एक बॉल की है जो आउटर रेस की दरार से टकराती है, सेकंड में लगभग ${Math.round(F.bpfo)} बार।`,
      `त्या बेअरिंगवर स्टेथोस्कोप ठेवा, वीस पट हळू. ही किणकिण म्हणजे आउटर रेसच्या भेगेवर आदळणारा बॉल, सेकंदाला सुमारे ${Math.round(F.bpfo)} वेळा.`);
    say('a2', 'Act two. The evidence.', null, 'दूसरा अंक। सबूत।', 'दुसरा अंक. पुरावा.');
    say('spectrum', `NAADI does not guess. The envelope spectrum peaks at ${F.bpfo.toFixed(1)} Hz and its harmonics: the outer-race ball-pass frequency of the ${b} bearing on the motor plate. Outer-race defect, ${pct1(F.top.p)}% likely.`,
      `NAADI does not guess. The envelope spectrum peaks at ${dec(F.bpfo)} hertz, and its harmonics: the outer race ball pass frequency of the ${bearingSay(b)} bearing on the motor plate. Outer race defect, ${pctSay(F.top.p)} likely.`,
      `नाडी अंदाज़ा नहीं लगाता। एनवेलप स्पेक्ट्रम ${F.bpfo.toFixed(1)} हर्ट्ज़ और उसके हार्मोनिक्स पर चोटी दिखाता है: मोटर की प्लेट पर लिखी ${b} बेयरिंग की आउटर रेस बॉल पास फ़्रीक्वेंसी। आउटर रेस में ख़राबी, ${pct1(F.top.p)} प्रतिशत संभावना।`,
      `नाडी अंदाज लावत नाही. एन्व्हलप स्पेक्ट्रम ${F.bpfo.toFixed(1)} Hz आणि त्याच्या हार्मोनिक्सवर शिखरे दाखवतो: मोटरच्या प्लेटवरील ${b} बेअरिंगची आउटर रेस बॉल पास फ्रिक्वेन्सी. आउटर रेस बिघाड, ${pct1(F.top.p)}% शक्यता.`);
    say('forecast', `How long is left? About ${r.p50.toFixed(1)} days, most likely between ${r.p10.toFixed(1)} and ${r.p90.toFixed(1)}. That rules out the obvious plan: the bearing will not last until Sunday’s weekly off.`,
      `How long is left? About ${dec(r.p50)} days, most likely between ${dec(r.p10)} and ${dec(r.p90)}. That rules out the obvious plan. The bearing will not last until Sunday’s weekly off.`,
      `कितना समय बचा है? लगभग ${r.p50.toFixed(1)} दिन, ज़्यादातर ${r.p10.toFixed(1)} से ${r.p90.toFixed(1)} के बीच। इससे सीधी योजना ख़त्म हो जाती है: बेयरिंग रविवार की साप्ताहिक छुट्टी तक नहीं चलेगी।`,
      `किती वेळ उरला? सुमारे ${r.p50.toFixed(1)} दिवस, बहुधा ${r.p10.toFixed(1)} ते ${r.p90.toFixed(1)} दरम्यान. त्यामुळे सरळ योजना बाद होते: बेअरिंग रविवारच्या साप्ताहिक सुट्टीपर्यंत टिकणार नाही.`);
    say('a3', 'Act three. The decision.', null, 'तीसरा अंक। फ़ैसला।', 'तिसरा अंक. निर्णय.');
    say('windows', `So NAADI prices every window in rupees. Stop now: ${T.now}, four hours of a rush order lost. Wait for Sunday: ${T.sun}, because it fails first. Thursday’s scheduled power cut: ${T.thu}, while the looms stand idle anyway.`,
      `So NAADI prices every window in rupees. Stop now: ${rupees(R.now)}, four hours of a rush order lost. Wait for Sunday: ${rupees(R.sun)}, because it fails first. Thursday’s scheduled power cut: ${rupees(R.thu)}, while the looms stand idle anyway.`,
      `इसलिए नाडी हर समय की क़ीमत रुपयों में बताता है। अभी रोकें: ${R.now} रुपये, रश ऑर्डर के चार घंटे गए। रविवार तक रुकें: ${R.sun} रुपये, क्योंकि उससे पहले टूट जाएगी। गुरुवार की तय बिजली कटौती: ${R.thu} रुपये, जब लूम वैसे भी बंद रहते हैं।`,
      `म्हणून नाडी प्रत्येक वेळेची किंमत रुपयांत सांगते. आता थांबवा: ${T.now}, रश ऑर्डरचे चार तास गेले. रविवारपर्यंत थांबा: ${T.sun}, कारण त्याआधीच बिघडेल. गुरुवारची नियोजित वीजकपात: ${T.thu}, जेव्हा लूम तसेही बंद असतात.`);
    say('agents', 'Seven agents do the legwork. They confirm Laxmi Bearing House has the bearing in stock, hold Ramesh Patil’s Thursday slot and draft the WhatsApp order. Then they stop at the owner’s gate.', null,
      'सात एजेंट भागदौड़ करते हैं। वे पक्का करते हैं कि लक्ष्मी बेयरिंग हाउस में बेयरिंग स्टॉक में है, रमेश पाटिल का गुरुवार का समय रोकते हैं, और व्हाट्सऐप ऑर्डर तैयार करते हैं। फिर वे मालिक के गेट पर रुक जाते हैं।',
      'सात एजंट धावपळ करतात. लक्ष्मी बेअरिंग हाऊसमध्ये बेअरिंग स्टॉकमध्ये आहे याची खात्री करतात, रमेश पाटील यांची गुरुवारची वेळ राखून ठेवतात, आणि व्हॉट्सॲप ऑर्डर तयार करतात. मग ते मालकाच्या दारावर थांबतात.');
    say('approve', `${first} reads one line and taps approve. Only now can anything be sent, and the decision is sealed on a tamper-evident log.`, null,
      'अनिल एक लाइन पढ़ते हैं और अप्रूव दबाते हैं। अब जाकर ही कुछ भेजा जा सकता है, और फ़ैसला एक ऐसे लॉग पर दर्ज होता है जिसे बदला नहीं जा सकता।',
      'अनिल एक ओळ वाचतात आणि मंजूर दाबतात. आता कुठे काही पाठवता येते, आणि निर्णय न बदलता येणाऱ्या लॉगवर नोंदवला जातो.');
    say('a4', 'Act four. The repair: Thursday, the nineteenth of November.', null, 'चौथा अंक। मरम्मत: गुरुवार, उन्नीस नवंबर।', 'चौथा अंक. दुरुस्ती: गुरुवार, 19 नोव्हेंबर.');
    say('repair', `Thursday, two o’clock: the power goes off on schedule. Ramesh follows the bench step by step and has the new bearing in before it comes back. ${hero} never stops in a working hour.`, null,
      `गुरुवार दोपहर दो बजे, तय समय पर बिजली जाती है। रमेश बेंच पर एक-एक कदम चलते हैं और बिजली लौटने से पहले नई बेयरिंग लगा देते हैं। ${heroHi} काम के किसी घंटे में नहीं रुकता।`,
      `गुरुवारी दुपारी दोन वाजता ठरल्याप्रमाणे वीज जाते. रमेश बेंचवर एकेक पायरी करतात आणि वीज परत येण्याआधी नवी बेअरिंग बसवतात. ${heroMr} कामाच्या एकाही तासात थांबत नाही.`);
    say('finale', `Without NAADI, the bearing seizes in the middle of the order: ${T.unplanned} and sixteen hours of loom time. With NAADI: ${T.best}, ${warn} days of warning, and the order ships on time. Saved on one loom: ${T.saving}.`,
      `Without NAADI, the bearing seizes in the middle of the order: ${rupees(R.unplanned)}, and sixteen hours of loom time. With NAADI: ${rupees(R.best)}, ${words(warn)} days of warning, and the order ships on time. Saved on one loom: ${rupees(R.saving)}.`,
      `नाडी के बिना, ऑर्डर के बीच में बेयरिंग जाम हो जाती है: ${R.unplanned} रुपये और सोलह घंटे का लूम का समय। नाडी के साथ: ${R.best} रुपये, ${warn} दिन की चेतावनी, और ऑर्डर समय पर जाता है। एक लूम पर बचत: ${R.saving} रुपये।`,
      `नाडीशिवाय ऑर्डरच्या मध्येच बेअरिंग अडकते: ${T.unplanned} आणि सोळा तास लूमचा वेळ. नाडीसोबत: ${T.best}, ${warn} दिवसांचा इशारा, आणि ऑर्डर वेळेवर जाते. एका लूमवर बचत: ${T.saving}.`);
  }

  if (id === 'phone') {
    if (F.best.id !== 'thu') throw new Error('phone: the story says Thursday’s power cut is the window');
    if (F.top.id !== 'ALN-02') throw new Error('phone: the story says misalignment leads');
    const p1 = pct1(F.post[0].p), p2 = pct1(F.post[1].p);
    say('open', `${F.town}. ${sc.owner} runs a flour mill with six chakkis, in a room so loud you cannot hear yourself think. She has no sensor kit and no maintenance team. She has a phone.`, null,
      'अमरावती। फ़रीदा शेख़ छह चक्कियों वाली आटा चक्की चलाती हैं, ऐसे कमरे में जहाँ इतना शोर है कि अपनी आवाज़ भी सुनाई न दे। उनके पास न सेंसर किट है, न मेंटेनेंस टीम। उनके पास एक फ़ोन है।',
      'अमरावती. फरीदा शेख सहा चक्क्यांची पिठाची गिरणी चालवतात, अशा खोलीत जिथे इतका आवाज आहे की स्वतःचे बोलणेही ऐकू येत नाही. त्यांच्याकडे सेन्सर किट नाही, देखभाल टीम नाही. त्यांच्याकडे एक फोन आहे.');
    say('a1', 'Act one. Listening with a phone: Monday, the ninth of November.', null, 'पहला अंक। फ़ोन से सुनना: सोमवार, नौ नवंबर।', 'पहिला अंक. फोनने ऐकणे: सोमवार, 9 नोव्हेंबर.');
    say('setup', 'Propped against the chakki, a phone’s microphone and accelerometer give NAADI six of its eight signals. It cannot read motor current or temperature, and NAADI says so on every card.', null,
      'चक्की से टिका एक फ़ोन, अपने माइक्रोफ़ोन और एक्सेलेरोमीटर से नाडी को आठ में से छह सिग्नल देता है। वह मोटर का करंट या तापमान नहीं पढ़ सकता, और नाडी यह हर कार्ड पर बताता है।',
      'चक्कीला टेकवलेला फोन, मायक्रोफोन आणि ॲक्सेलेरोमीटरने नाडीला आठपैकी सहा सिग्नल देतो. तो मोटरचा करंट किंवा तापमान वाचू शकत नाही, आणि नाडी हे प्रत्येक कार्डवर सांगते.');
    say('floor', `The cards still learn each chakki’s own normal, din and all. ${hero} began punching holes ${daysAgo} days ago and has kept on, card after card.`,
      `The cards still learn each chakki’s own normal, din and all. ${hero} began punching holes ${words(daysAgo)} days ago, and has kept on, card after card.`,
      `कार्ड फिर भी हर चक्की का अपना सामान्य सीखते हैं, शोर के साथ। ${heroHi} ने ${daysAgo} दिन पहले छेद पंच करना शुरू किया, और कार्ड-दर-कार्ड करता रहा।`,
      `कार्डे तरीही प्रत्येक चक्कीचे स्वतःचे सामान्य शिकतात, गोंगाटासकट. ${heroMr} ने ${daysAgo} दिवसांपूर्वी छिद्रे पंच करायला सुरुवात केली, आणि कार्ड-दर-कार्ड करत राहिली.`);
    say('replay', `In the replay, the noise punches a stray hole into every machine now and then. Only ${hero} keeps punching them. That is the difference between noise and a fault.`, null,
      `रिप्ले में शोर कभी-कभी हर मशीन में एक भटका हुआ छेद कर देता है। सिर्फ़ ${heroHi} लगातार छेद करता है। शोर और ख़राबी में यही फ़र्क़ है।`,
      `रिप्लेमध्ये गोंगाट अधूनमधून प्रत्येक मशीनमध्ये एखादे भरकटलेले छिद्र करतो. फक्त ${heroMr} सतत छिद्रे करते. गोंगाट आणि बिघाड यातला हाच फरक.`);
    say('a2', 'Act two. How sure is it?', null, 'दूसरा अंक। यह कितना पक्का है?', 'दुसरा अंक. हे किती खात्रीचे?');
    say('spectrum', 'The energy sits at twice the shaft speed, not at the bearing tones. Shafts that meet at an angle flex twice a turn: the belt drive is out of line.', null,
      'ऊर्जा शाफ़्ट की गति के दुगने पर है, बेयरिंग की आवाज़ों पर नहीं। तिरछे मिलते शाफ़्ट हर चक्कर में दो बार मुड़ते हैं: बेल्ट ड्राइव सीध में नहीं है।',
      'ऊर्जा शाफ्टच्या वेगाच्या दुप्पट आहे, बेअरिंगच्या सुरांवर नाही. तिरके जुळलेले शाफ्ट प्रत्येक फेऱ्यात दोनदा वाकतात: बेल्ट ड्राइव्ह सरळ रेषेत नाही.');
    say('causes', `And NAADI shows how sure it is: misalignment, ${p1}%; looseness, ${p2}%. Lower than with a kit, because two signals are missing, and it never hides that.`,
      `And NAADI shows how sure it is: misalignment, ${pctSay(F.post[0].p)}; looseness, ${pctSay(F.post[1].p)}. Lower than with a kit, because two signals are missing. And it never hides that.`,
      `और नाडी बताता है कि वह कितना पक्का है: मिसअलाइनमेंट, ${p1} प्रतिशत; ढीलापन, ${p2} प्रतिशत। किट से कम, क्योंकि दो सिग्नल नहीं हैं, और नाडी यह कभी नहीं छिपाता।`,
      `आणि नाडी सांगते की ती किती खात्रीने बोलते: मिसअलाइनमेंट, ${p1}%; सैलपणा, ${p2}%. किटपेक्षा कमी, कारण दोन सिग्नल नाहीत, आणि नाडी हे कधीच लपवत नाही.`);
    say('a3', 'Act three. The cheapest day.', null, 'तीसरा अंक। सबसे सस्ता दिन।', 'तिसरा अंक. सर्वात स्वस्त दिवस.');
    say('windows', `With about ${r.p50.toFixed(1)} days left, there is time to choose. Thursday’s power cut: ${T.thu}. Sunday’s day off: ${T.sun}. Stopping today: ${T.now}. A breakdown: ${T.unplanned}.`,
      `With about ${dec(r.p50)} days left, there is time to choose. Thursday’s power cut: ${rupees(R.thu)}. Sunday’s day off: ${rupees(R.sun)}. Stopping today: ${rupees(R.now)}. A breakdown: ${rupees(R.unplanned)}.`,
      `लगभग ${r.p50.toFixed(1)} दिन बचे हैं, तो चुनने का समय है। गुरुवार की बिजली कटौती: ${R.thu} रुपये। रविवार की छुट्टी: ${R.sun} रुपये। आज रोकना: ${R.now} रुपये। ब्रेकडाउन: ${R.unplanned} रुपये।`,
      `सुमारे ${r.p50.toFixed(1)} दिवस उरलेत, म्हणून निवडायला वेळ आहे. गुरुवारची वीजकपात: ${T.thu}. रविवारची सुट्टी: ${T.sun}. आज थांबवणे: ${T.now}. बिघाड: ${T.unplanned}.`);
    say('agents', `The agents draft the order for shims and a new belt, and hold the technician’s Thursday slot. Nothing moves without ${first}.`, null,
      'एजेंट शिम और नई बेल्ट का ऑर्डर तैयार करते हैं, और मिस्त्री का गुरुवार का समय रोकते हैं। फ़रीदा के बिना कुछ नहीं हिलता।',
      'एजंट शिम आणि नव्या बेल्टची ऑर्डर तयार करतात, आणि मिस्त्रीची गुरुवारची वेळ राखून ठेवतात. फरीदा यांच्याशिवाय काहीच हलत नाही.');
    say('approve', 'She approves it from the same phone that has been listening.', null,
      'वे उसी फ़ोन से अप्रूव करती हैं जो सुन रहा था।', 'ज्या फोनने ऐकले, त्याच फोनवरून त्या मंजुरी देतात.');
    say('a4', 'Act four. The repair: Thursday, the nineteenth of November.', null, 'चौथा अंक। मरम्मत: गुरुवार, उन्नीस नवंबर।', 'चौथा अंक. दुरुस्ती: गुरुवार, 19 नोव्हेंबर.');
    say('repair', `The technician realigns the motor against a straightedge and fits the new belt. When he records what he found, NAADI learns whether its ${p1}% was right.`,
      `The technician realigns the motor against a straightedge, and fits the new belt. When he records what he found, NAADI learns whether its ${pctSay(F.post[0].p)} was right.`,
      `मिस्त्री सीधी पट्टी से मोटर को सीध में लाते हैं और नई बेल्ट लगाते हैं। जब वे दर्ज करते हैं कि क्या मिला, नाडी सीखता है कि उसका ${p1} प्रतिशत सही था या नहीं।`,
      `मिस्त्री सरळ पट्टीने मोटर सरळ रेषेत आणतात आणि नवा बेल्ट बसवतात. त्यांना काय सापडले ते नोंदवल्यावर, नाडी शिकते की तिचे ${p1}% बरोबर होते का.`);
    say('finale', `Not a rupee spent on hardware. Without NAADI: a breakdown in the busy season, ${T.unplanned} and sixteen hours of milling lost. With NAADI: ${T.best} on Thursday. Saved on one chakki: ${T.saving}.`,
      `Not a rupee spent on hardware. Without NAADI: a breakdown in the busy season, ${rupees(R.unplanned)}, and sixteen hours of milling lost. With NAADI: ${rupees(R.best)} on Thursday. Saved on one chakki: ${rupees(R.saving)}.`,
      `हार्डवेयर पर एक रुपया भी नहीं। नाडी के बिना: व्यस्त सीज़न में ब्रेकडाउन, ${R.unplanned} रुपये और सोलह घंटे की पिसाई गई। नाडी के साथ: गुरुवार को ${R.best} रुपये। एक चक्की पर बचत: ${R.saving} रुपये।`,
      `हार्डवेअरवर एक रुपयाही खर्च नाही. नाडीशिवाय: गर्दीच्या हंगामात बिघाड, ${T.unplanned} आणि सोळा तासांचे दळण गेले. नाडीसोबत: गुरुवारी ${T.best}. एका चक्कीवर बचत: ${T.saving}.`);
  }

  if (id === 'stop') {
    if (F.best.id !== 'now') throw new Error('stop: the story says stopping today is the cheapest');
    if (F.top.id !== 'BRG-LUB-02') throw new Error('stop: the story says lubrication starvation leads');
    const firstWatch = m.loom.cards.findIndex((c) => c.state === 'watch');
    if (!(firstWatch > alarm && firstAct > firstWatch)) throw new Error('stop: the story says holes came first, then amber, then vermilion');
    const wAgo = Math.floor((N_PAST - 1 - firstWatch) / 4), aAgo = Math.floor((N_PAST - 1 - firstAct) / 4);
    const thuF = Math.round(W.thu.F * 100);
    say('open', `A lift-irrigation scheme near ${F.town}. Eight pumps lift water for the rabi crop. ${sc.owner} runs them on a rural feeder that cuts out without warning, so there is never a free hour to plan a repair.`, null,
      'यवतमाल के पास एक लिफ़्ट सिंचाई योजना। आठ पंप रबी की फ़सल के लिए पानी उठाते हैं। गणेश पवार उन्हें एक ग्रामीण फ़ीडर पर चलाते हैं जिसकी बिजली बिना बताए जाती है, इसलिए मरम्मत की योजना के लिए कोई ख़ाली घंटा नहीं मिलता।',
      'यवतमाळजवळची एक उपसा सिंचन योजना. आठ पंप रब्बी पिकासाठी पाणी उचलतात. गणेश पवार ते एका ग्रामीण फीडरवर चालवतात ज्याची वीज न सांगता जाते, त्यामुळे दुरुस्तीच्या नियोजनासाठी एकही मोकळा तास मिळत नाही.');
    say('a1', 'Act one. A week of watching: Monday, the ninth of November.', null, 'पहला अंक। एक हफ़्ते की निगरानी: सोमवार, नौ नवंबर।', 'पहिला अंक. आठवडाभर लक्ष: सोमवार, 9 नोव्हेंबर.');
    say('floor', `${hero} began leaving its own normal ${daysAgo} days ago: running warm first, then hissing. Nothing to stop for yet. NAADI kept checking it every six hours, while ${first} kept the water moving.`,
      `${hero} began leaving its own normal ${words(daysAgo)} days ago: running warm first, then hissing. Nothing to stop for yet. NAADI kept checking it every six hours, while ${first} kept the water moving.`,
      `${heroHi} ${daysAgo} दिन पहले अपने सामान्य से बाहर जाने लगा: पहले गरम चलना, फिर सिसकारी। अभी रोकने की बात नहीं थी। गणेश पानी चालू रखते रहे, और नाडी हर छह घंटे में इसे जाँचता रहा।`,
      `${heroMr} ${daysAgo} दिवसांपूर्वी स्वतःच्या सामान्याबाहेर जाऊ लागला: आधी गरम चालणे, मग फुसफुस. अजून थांबवण्याची वेळ नव्हती. गणेश पाणी चालू ठेवत राहिले, आणि नाडी दर सहा तासांनी तपासत राहिली.`);
    say('replay', `Then the replay shows the turn: amber ${wAgo} days ago, vermilion ${aAgo} days ago, and it has not let go since. The wear is speeding up.`,
      `Then the replay shows the turn: amber ${words(wAgo)} days ago, vermilion ${words(aAgo)} days ago, and it has not let go since. The wear is speeding up.`,
      `फिर रिप्ले मोड़ दिखाता है: ${wAgo} दिन पहले पीला, ${aAgo} दिन पहले लाल, और तब से छूटा नहीं। घिसाव तेज़ हो रहा है।`,
      `मग रिप्ले वळण दाखवतो: ${wAgo} दिवसांपूर्वी पिवळा, ${aAgo} दिवसांपूर्वी लाल, आणि तेव्हापासून सुटलेला नाही. झीज वेगावते आहे.`);
    say('listen', 'Through the stethoscope there is no single ringing tone, only a hiss across the whole high band. That is metal rubbing without a film of grease.', null,
      'स्टेथोस्कोप में कोई एक खनकती आवाज़ नहीं, बस पूरे ऊँचे बैंड में एक सिसकारी। यह ग्रीस की परत के बिना धातु का रगड़ना है।',
      'स्टेथोस्कोपमध्ये एकही किणकिणता सूर नाही, फक्त संपूर्ण उच्च बँडमध्ये फुसफुस. ग्रीसच्या थराशिवाय धातू घासला जातो आहे.');
    say('a2', 'Act two. The forecast falls.', null, 'दूसरा अंक। अनुमान गिरता है।', 'दुसरा अंक. अंदाज कोसळतो.');
    say('forecast', `The forecast has dropped to about ${r.p50.toFixed(1)} days, most likely between ${r.p10.toFixed(1)} and ${r.p90.toFixed(1)}. Wear that bends upward like this does not wait for a convenient day.`,
      `The forecast has dropped to about ${dec(r.p50)} days, most likely between ${dec(r.p10)} and ${dec(r.p90)}. Wear that bends upward like this does not wait for a convenient day.`,
      `अनुमान गिरकर लगभग ${r.p50.toFixed(1)} दिन रह गया है, ज़्यादातर ${r.p10.toFixed(1)} से ${r.p90.toFixed(1)} के बीच। इस तरह ऊपर मुड़ता घिसाव किसी सुविधाजनक दिन का इंतज़ार नहीं करता।`,
      `अंदाज घसरून सुमारे ${r.p50.toFixed(1)} दिवसांवर आला आहे, बहुधा ${r.p10.toFixed(1)} ते ${r.p90.toFixed(1)} दरम्यान. अशी वर वळणारी झीज सोयीच्या दिवसाची वाट पाहत नाही.`);
    say('causes', `The cause: lubrication starvation, ${pct1(F.top.p)}% likely. Heat came first, then the hiss: the order in which a dry bearing gives itself away.`,
      `The cause: lubrication starvation, ${pctSay(F.top.p)} likely. Heat came first, then the hiss: the order in which a dry bearing gives itself away.`,
      `कारण: लुब्रिकेशन की कमी, ${pct1(F.top.p)} प्रतिशत संभावना। पहले गर्मी आई, फिर सिसकारी: सूखी बेयरिंग इसी क्रम में ख़ुद को ज़ाहिर करती है।`,
      `कारण: वंगणाचा अभाव, ${pct1(F.top.p)}% शक्यता. आधी उष्णता, मग फुसफुस: कोरडी बेअरिंग याच क्रमाने स्वतःला उघड करते.`);
    say('a3', 'Act three. Stop it now.', null, 'तीसरा अंक। अभी रोकिए।', 'तिसरा अंक. आत्ताच थांबवा.');
    say('windows', `With no scheduled power cut, NAADI prices the honest options. Stop now: four hours of pumping lost, ${T.now}. Wait for Thursday: ${thuF}% likely to fail first, ${T.thu}. Run to failure: ${T.unplanned}.`,
      `With no scheduled power cut, NAADI prices the honest options. Stop now: four hours of pumping lost, ${rupees(R.now)}. Wait for Thursday: ${words(thuF)} percent likely to fail first, ${rupees(R.thu)}. Run to failure: ${rupees(R.unplanned)}.`,
      `कोई तय बिजली कटौती नहीं है, तो नाडी ईमानदार विकल्पों की क़ीमत बताता है। अभी रोकें: चार घंटे की सिंचाई गई, ${R.now} रुपये। गुरुवार तक रुकें: ${thuF} प्रतिशत संभावना कि पहले टूट जाए, ${R.thu} रुपये। टूटने तक चलाएँ: ${R.unplanned} रुपये।`,
      `नियोजित वीजकपात नाही, म्हणून नाडी प्रामाणिक पर्यायांची किंमत सांगते. आता थांबवा: चार तासांचे पाणी गेले, ${T.now}. गुरुवारपर्यंत थांबा: आधी बिघडण्याची ${thuF}% शक्यता, ${T.thu}. बिघडेपर्यंत चालवा: ${T.unplanned}.`);
    say('agents', 'Sometimes the cheapest answer is the uncomfortable one. The agents hold the technician for this afternoon and draft the order for the part.', null,
      'कभी-कभी सबसे सस्ता जवाब असहज होता है। एजेंट आज दोपहर के लिए मिस्त्री को रोकते हैं और पुर्ज़े का ऑर्डर तैयार करते हैं।',
      'कधी कधी सर्वात स्वस्त उत्तर अवघड असते. एजंट आज दुपारसाठी मिस्त्री राखून ठेवतात आणि भागाची ऑर्डर तयार करतात.');
    say('approve', `${first} approves. The pump stops for four hours today instead of sixteen later.`, null,
      'गणेश अप्रूव करते हैं। पंप बाद में सोलह घंटे के बजाय आज चार घंटे रुकता है।', 'गणेश मंजुरी देतात. पंप नंतर सोळा तासांऐवजी आज चार तास थांबतो.');
    say('a4', 'Act four. The repair: this afternoon.', null, 'चौथा अंक। मरम्मत: आज दोपहर।', 'चौथा अंक. दुरुस्ती: आज दुपारी.');
    say('repair', 'On the bench, the technician opens the bearing up: dry and dull, but not yet cracked. A day later, it would have seized.', null,
      'बेंच पर मिस्त्री बेयरिंग खोलते हैं: सूखी और फीकी, पर अभी दरार नहीं। एक दिन बाद यह जाम हो जाती।',
      'बेंचवर मिस्त्री बेअरिंग उघडतात: कोरडी आणि निस्तेज, पण अजून भेग नाही. एका दिवसानंतर ती अडकली असती.');
    say('finale', `Without NAADI, ${hero} seizes within two days: ${T.unplanned} and sixteen hours without water in the middle of sowing. With NAADI: a four-hour stop today, for ${T.best}. Saved on one pump: ${T.saving}.`,
      `Without NAADI, ${hero} seizes within two days: ${rupees(R.unplanned)}, and sixteen hours without water in the middle of sowing. With NAADI: a four hour stop today, for ${rupees(R.best)}. Saved on one pump: ${rupees(R.saving)}.`,
      `नाडी के बिना, ${heroHi} दो दिन में जाम हो जाता: ${R.unplanned} रुपये और बुआई के बीच सोलह घंटे बिना पानी। नाडी के साथ: आज चार घंटे का ठहराव, ${R.best} रुपये में। एक पंप पर बचत: ${R.saving} रुपये।`,
      `नाडीशिवाय ${heroMr} दोन दिवसांत अडकतो: ${T.unplanned} आणि पेरणीच्या मध्यात सोळा तास पाण्याविना. नाडीसोबत: आज चार तासांचा थांबा, ${T.best}. एका पंपावर बचत: ${T.saving}.`);
  }

  const lines: Line[] = sc.beats.map((bt) => {
    const l = L[bt.id];
    if (!l) throw new Error(`${id}: no line for beat ${bt.id}`);
    const [en, enSpeak, hi, mr] = l;
    return { id: bt.id, caption: en, speak: cap(enSpeak), hi: { caption: hiCap(hi), speak: hiSpeak(hi) }, mr: { caption: mr } };
  });
  out[id] = { setup: sc.setup, lines };
  console.log(`\n${id}: ${lines.length} lines · ${hero} · best ${F.best.id} · saved ${T.saving}`);
  for (const l of lines) console.log(`- ${l.id}: ${l.speak}`);
}

writeFileSync(join(__dirname, '..', 'src', 'lib', 'demo', 'stories.json'), JSON.stringify({ scenarios: out }, null, 1) + '\n');
console.log('\nwritten to src/lib/demo/stories.json');

export type { ScenId };
