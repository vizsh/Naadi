'use client';
// The interface text of the landing page, the demo, the repair bench, the simulator and Ask NAADI,
// in English, Hindi and Marathi. One typed shape per language, so a missing string is a type error.
// Hindi and Marathi are machine-drafted and need a native speaker's review (docs/08). Numbers and
// part names come from the model and are dropped in through {placeholders}.
import { useNaadi } from './store';
import type { Lang } from './model/core';
import { OWNER } from './text/owner';
import { WORK } from './text/work';
import { CASE } from './text/case';
import { CASE2 } from './text/case2';
import { STORY } from './text/story';
import { LAB } from './text/lab';
import { ANALYSE } from './text/analyse';
import { MODEL } from './text/model';
import { FAIL } from './text/fail';

const en0 = {
  landing: {
    how: 'How it works', inside: 'Inside', results: 'Results', watch: 'Watch the demo', open: 'Open the app',
    heroH: (noun: string, quiet: boolean) => (quiet ? `Your ${noun} is fine, and NAADI says so.` : `Your ${noun} has been telling you for weeks.`),
    heroP: 'NAADI listens to every machine in a small factory, learns each one’s own normal, and punches a card every six hours. When the cards darken it says what is wrong, how long is left and what each repair window costs. The owner decides.',
    scroll: 'Scroll to fly in',
    problemH: 'Small factories lose days to breakdowns nobody hears coming.',
    problem: ['of electric-motor failures start in a bearing', 'of premature bearing failures come from how the last one was fitted', 'of the MSME workforce has formal vocational training'],
    howH: 'How it works',
    steps: [['Listen', 'A ₹1,500 clip-on kit, or just a phone, on the motor.'], ['Learn normal', 'Each machine punches a card every six hours. A hole is a signal leaving its own normal.'], ['Explain', 'Physics from the bearing number names the fault and says how long is left.'], ['Decide', 'Every repair window priced in rupees. Agents prepare; the owner approves.']],
    insideH: 'Step inside',
    features: [['The shed floor', 'Nine machines in 3D, their punched-card chains, and a fortnight you can replay.'], ['The case file', 'The envelope spectrum and a 3D waterfall where the fault rises card by card.'], ['Inside the motor', 'X-ray it, explode it, watch the balls cross the spall.'], ['The repair, step by step', 'A 3D teardown for the mechanic that learns from what it finds.'], ['Agents, at the owner’s gate', 'Seven agents draft the order and hold the slot. Nothing is sent until the owner approves.'], ['The fault simulator', 'Inject a fault, drag its severity, and watch and hear NAADI catch it.']],
    resultsH: 'The same fortnight, twice',
    resultsSub: (hero: string, shed: string) => `${hero}’s bearing in a ${shed}, computed by NAADI’s model on synthetic data.`,
    rows: ['What it costs', 'Output lost', 'Warning'], without: 'without', with: 'with NAADI', none: 'none', days: (n: number) => `${n} days`,
    saved: 'Saved on one machine, in one fortnight',
    endH: 'Watch it run itself, then try it.',
    endP: 'The demo drives the real app for you, narrated, in about four minutes. Everything you see is computed live in this browser.',
    story: 'Read the fortnight, card by card', fine: 'Synthetic demo data, labelled as such. No field results are claimed.', source: 'Source on GitHub',
  },
  demo: { pause: 'Pause', resume: 'Resume', back: 'Back', next: 'Next', sound: 'Sound', muted: 'Muted', stop: 'Stop', restart: 'Restart from the start', speed: 'Speed', chapter: 'Chapter', paused: 'Paused · you have control. Resume to continue, or explore and stop.', blocked: 'Sound is blocked by the browser · click in this panel to allow it', kiosk: 'Kiosk: plays on a loop' },
  dock: { line: (hero: string, when: string, cost: string) => `Repair ${hero} · ${when} · ${cost}`, approved: 'Repair approved · the drafts wait on your phone', snoozed: 'Not now · NAADI checks again at the next card', undo: 'Undo' },
  finale: {
    kicker: 'The same fortnight, twice', without: 'Without NAADI', with: 'With NAADI',
    bearing: (hero: string) => `${hero}’s bearing`, seizes: 'Seizes at an unplanned time', replaced: (when: string) => `Replaced ${when}`,
    cost: 'What it costs', lost: 'Output lost', lostWithout: (h: number, noun: string) => `${h} h of ${noun} time`, lostWith: (h: number) => (h ? `${h} h` : 'None: done in the power cut'),
    warning: 'Warning', noWarning: 'None: it just stops', warnDays: (n: number) => `About ${n} days`,
    who: 'Who decides', whoWithout: 'The breakdown', whoWith: 'The owner, on one screen',
    savedOn: (hero: string) => `Saved on ${hero}`, across: (town: string) => `Across ${town}’s 24 sheds, if every repair goes into its best window`,
    note: 'Synthetic demo data, computed live by NAADI’s model in this browser. No field results are claimed.',
    again: 'Watch again', explore: 'Explore it yourself', quietH: 'A healthy fortnight, and NAADI said nothing.', quietP: 'No false alarm, no draft, no repair to pay for. Change the fault in the setup row and watch it again.',
  },
  repair: {
    caseFile: 'Case file', rehearsal: 'A rehearsal: the owner has not approved this repair yet.', gate: 'The owner’s gate',
    approved: (when: string, cost: string) => `Approved by the owner, for ${when}: about ${cost} expected.`,
    steps: 'steps', estimate: 'estimate', ofWindow: (h: number) => `of a ${h}-hour window`,
    stepOf: (i: number, n: number) => `Step ${i} of ${n}`, est: (m: number) => `estimate ${m} min`, onStep: 'on this step',
    safety: 'Safety.', why: 'Why.', back: 'Back', next: 'Done, next', close: 'Close the job', recordFirst: 'Record the finding first', closed: 'Job closed',
    read: 'Read aloud', reading: 'Reading aloud', arrows: 'Arrow keys move between steps. Generic workshop practice; the motor’s own manual comes first.',
    found: 'What did you find?', hint: 'Outlined in vermilion: what this step works on · drag to turn · scroll to zoom',
    findings: { outer: 'Pit or flaking on the outer race', inner: 'Pit or flaking on the inner race', dry: 'Dry, dark or blued: no grease film', nothing: 'Nothing visible' } as Record<string, string>,
    sizes: { pin: 'Pinhead, under 1 mm', small: '1 to 3 mm', large: 'Over 3 mm' } as Record<string, string>,
    match: 'Found what NAADI predicted.', nothingFound: 'Nothing visible: NAADI may have been early, or the damage is under the surface. Record it all the same.', other: 'Found something other than NAADI predicted: this is exactly the record that corrects it.',
    translated: 'Translated draft; numbers kept as in English. Check with a native speaker.', translating: 'Translating this step…', english: 'Shown in English: no translation of this step yet.',
  },
  sim: {
    title: 'Fault simulator', sub: (shed: string, bearing: string) => `Inject a fault into the ${shed} motor’s ${bearing} bearing and watch NAADI catch it. The spectrum is recomputed from the same physics NAADI reads on every card; the bars show which fault family’s tones rose over this machine’s healthy baseline.`,
    fault: 'Fault', severity: 'Severity', scale: ['healthy', 'wearing', 'failing'], speed: 'Shaft speed', slower: 'slower', onPlate: (rpm: string) => `${rpm} on the plate`, faster: 'faster',
    hear: 'Hear the fault', hearHealthy: 'Hear it healthy', stop: 'Stop', reads: 'NAADI reads', normal: 'Inside its normal', normalP: 'No fault family’s tones stand above the healthy baseline yet. NAADI stays quiet.',
    stands: (fam: string, db: string, rule: string) => `${fam} stands ${db} dB over the baseline (rule ${rule}).`, act: 'Repair in the next window.', watch: 'Watch it.',
    slow: 'shown 40× slower', flash: 'The spall flashes each time a ball crosses it.', match: 'Signature match',
    specH: 'Envelope spectrum, live', specP: 'What the drive-end accelerometer would hear after demodulation, against this machine’s healthy first week. The cursors sit where the physics puts the fault’s tones at this speed.',
    synthetic: 'Synthetic signal from NAADI’s physics model. See the real case on the', caseFile: 'case file',
  },
  ask: { button: 'Ask NAADI', title: 'Ask NAADI', sub: 'Answers only from NAADI’s rulebook, procedures and this machine’s facts.', close: 'Close', ask: 'Ask', reading: 'Reading NAADI’s documents…', from: (n: number) => `From ${n} ${n === 1 ? 'passage' : 'passages'}`, checked: 'numbers checked', saved: 'Answered by a Lyzr agent, saved with the app', lyzr: 'Answered just now by a Lyzr agent', offline: 'From NAADI’s documents (no model)' },
  faults: { or: 'Bearing outer-race defect', ir: 'Bearing inner-race defect', lub: 'Lubrication starvation', unb: 'Unbalance', aln: 'Belt or shaft misalignment', lsn: 'Mechanical looseness', none: 'Nothing: a healthy fortnight' } as Record<string, string>,
};
type Base = typeof en0;

const hi0: Base = {
  landing: {
    how: 'यह कैसे काम करता है', inside: 'अंदर', results: 'नतीजे', watch: 'डेमो देखें', open: 'ऐप खोलें',
    heroH: (noun, quiet) => (quiet ? 'आपकी मशीनें ठीक हैं, और नाडी यही बताता है।' : `आपका ${noun === 'loom' ? 'लूम' : noun === 'chakki' ? 'चक्की' : 'पंप'} हफ़्तों से आपको बता रहा है।`),
    heroP: 'नाडी छोटे कारख़ाने की हर मशीन को सुनता है, हर एक का अपना सामान्य सीखता है, और हर छह घंटे में एक कार्ड पंच करता है। जब कार्ड गहरे होने लगते हैं, तो यह बताता है कि क्या ख़राब है, कितना समय बचा है, और हर मरम्मत के समय का ख़र्च क्या है। फ़ैसला मालिक का।',
    scroll: 'अंदर जाने के लिए स्क्रॉल करें',
    problemH: 'छोटे कारख़ाने उन ख़राबियों में दिन गँवाते हैं जिन्हें कोई आते नहीं सुनता।',
    problem: ['बिजली की मोटर की ख़राबियाँ बेयरिंग से शुरू होती हैं', 'जल्दी ख़राब होने वाली बेयरिंग पिछली बार ग़लत लगाने से ख़राब होती हैं', 'MSME कर्मचारियों के पास औपचारिक व्यावसायिक प्रशिक्षण है'],
    howH: 'यह कैसे काम करता है',
    steps: [['सुनना', 'मोटर पर ₹1,500 की क्लिप-ऑन किट, या सिर्फ़ एक फ़ोन।'], ['सामान्य सीखना', 'हर मशीन हर छह घंटे में एक कार्ड पंच करती है। छेद यानी कोई सिग्नल अपने सामान्य से बाहर गया।'], ['समझाना', 'बेयरिंग नंबर से भौतिकी ख़राबी का नाम और बचा समय बताती है।'], ['फ़ैसला', 'हर मरम्मत का समय रुपयों में। एजेंट तैयारी करते हैं; मालिक मंज़ूरी देता है।']],
    insideH: 'अंदर चलिए',
    features: [['शेड का फ़्लोर', 'थ्री-डी में नौ मशीनें, उनकी कार्ड-चेन, और पखवाड़ा जिसे दोबारा चला सकते हैं।'], ['केस फ़ाइल', 'एनवेलप स्पेक्ट्रम और थ्री-डी वॉटरफ़ॉल, जहाँ ख़राबी कार्ड-दर-कार्ड उभरती है।'], ['मोटर के अंदर', 'एक्स-रे कीजिए, खोलकर देखिए, गेंदों को स्पॉल पार करते देखिए।'], ['मरम्मत, कदम-दर-कदम', 'मिस्त्री के लिए थ्री-डी में खोलना, जो मिली चीज़ से सीखता है।'], ['एजेंट, मालिक के गेट पर', 'सात एजेंट ऑर्डर का मसौदा बनाते और समय रोकते हैं। मालिक की मंज़ूरी तक कुछ नहीं भेजा जाता।'], ['फ़ॉल्ट सिम्युलेटर', 'ख़राबी डालिए, गंभीरता बढ़ाइए, और नाडी को पकड़ते देखिए और सुनिए।']],
    resultsH: 'वही पखवाड़ा, दो बार',
    resultsSub: (hero) => `${hero} की बेयरिंग, नाडी के मॉडल से सिंथेटिक डेटा पर गणना।`,
    rows: ['ख़र्च', 'उत्पादन का नुक़सान', 'चेतावनी'], without: 'बिना', with: 'नाडी के साथ', none: 'कोई नहीं', days: (n) => `${n} दिन`,
    saved: 'एक मशीन पर, एक पखवाड़े में बचत',
    endH: 'इसे ख़ुद चलते देखिए, फिर आज़माइए।',
    endP: 'डेमो असली ऐप को आपके लिए चलाता है, आवाज़ के साथ, लगभग चार मिनट में। जो दिखता है वह इसी ब्राउज़र में अभी गणना होता है।',
    story: 'पखवाड़ा, कार्ड-दर-कार्ड पढ़ें', fine: 'सिंथेटिक डेमो डेटा, जैसा लिखा है। कोई फ़ील्ड नतीजे का दावा नहीं।', source: 'GitHub पर स्रोत',
  },
  demo: { pause: 'रोकें', resume: 'जारी रखें', back: 'पीछे', next: 'आगे', sound: 'आवाज़', muted: 'आवाज़ बंद', stop: 'बंद करें', restart: 'शुरू से', speed: 'गति', chapter: 'अध्याय', paused: 'रुका हुआ · नियंत्रण आपके पास है। जारी रखें, या ख़ुद देखें और बंद करें।', blocked: 'ब्राउज़र ने आवाज़ रोकी है · अनुमति देने के लिए इस पैनल में क्लिक करें', kiosk: 'कियॉस्क: बार-बार चलता है' },
  dock: { line: (hero, when, cost) => `${hero} की मरम्मत · ${when} · ${cost}`, approved: 'मरम्मत मंज़ूर · मसौदे आपके फ़ोन पर हैं', snoozed: 'अभी नहीं · नाडी अगले कार्ड पर फिर देखेगा', undo: 'वापस लें' },
  finale: {
    kicker: 'वही पखवाड़ा, दो बार', without: 'नाडी के बिना', with: 'नाडी के साथ',
    bearing: (hero) => `${hero} की बेयरिंग`, seizes: 'अचानक जाम हो जाती है', replaced: (when) => `${when} को बदली गई`,
    cost: 'ख़र्च', lost: 'उत्पादन का नुक़सान', lostWithout: (h) => `${h} घंटे`, lostWith: (h) => (h ? `${h} घंटे` : 'कुछ नहीं: बिजली कटौती में हुआ'),
    warning: 'चेतावनी', noWarning: 'कोई नहीं: बस रुक जाती है', warnDays: (n) => `लगभग ${n} दिन`,
    who: 'फ़ैसला कौन करता है', whoWithout: 'ख़राबी', whoWith: 'मालिक, एक स्क्रीन पर',
    savedOn: (hero) => `${hero} पर बचत`, across: (town) => `${town} के 24 शेडों में, अगर हर मरम्मत सबसे अच्छे समय पर हो`,
    note: 'सिंथेटिक डेमो डेटा, इसी ब्राउज़र में नाडी के मॉडल से गणना। कोई फ़ील्ड नतीजे का दावा नहीं।',
    again: 'फिर से देखें', explore: 'ख़ुद देखें', quietH: 'एक स्वस्थ पखवाड़ा, और नाडी ने कुछ नहीं कहा।', quietP: 'कोई झूठी चेतावनी नहीं, कोई मसौदा नहीं, कोई ख़र्च नहीं।',
  },
  repair: {
    caseFile: 'केस फ़ाइल', rehearsal: 'अभ्यास: मालिक ने अभी यह मरम्मत मंज़ूर नहीं की है।', gate: 'मालिक का गेट',
    approved: (when, cost) => `मालिक ने ${when} के लिए मंज़ूर किया: अनुमानित ${cost}।`,
    steps: 'कदम', estimate: 'अनुमान', ofWindow: (h) => `${h} घंटे के समय का`,
    stepOf: (i, n) => `कदम ${i} / ${n}`, est: (m) => `अनुमान ${m} मिनट`, onStep: 'इस कदम पर',
    safety: 'सुरक्षा।', why: 'क्यों।', back: 'पीछे', next: 'हो गया, आगे', close: 'काम बंद करें', recordFirst: 'पहले जो मिला वह दर्ज करें', closed: 'काम बंद',
    read: 'पढ़कर सुनाएँ', reading: 'सुना रहा है', arrows: 'तीर कुंजियों से कदम बदलें। सामान्य वर्कशॉप तरीक़ा; मोटर का अपना मैनुअल पहले।',
    found: 'आपको क्या मिला?', hint: 'लाल रेखा: इस कदम में जिस पर काम है · घुमाने के लिए खींचें · ज़ूम के लिए स्क्रॉल',
    findings: { outer: 'आउटर रेस पर गड्ढा या पपड़ी', inner: 'इनर रेस पर गड्ढा या पपड़ी', dry: 'सूखा, काला या नीला: ग्रीस नहीं', nothing: 'कुछ नहीं दिखा' },
    sizes: { pin: 'पिन जितना, 1 मिमी से कम', small: '1 से 3 मिमी', large: '3 मिमी से ज़्यादा' },
    match: 'वही मिला जो नाडी ने बताया था।', nothingFound: 'कुछ नहीं दिखा: शायद नाडी जल्दी था, या नुक़सान सतह के नीचे है। फिर भी दर्ज करें।', other: 'नाडी के अनुमान से अलग कुछ मिला: यही रिकॉर्ड इसे सुधारता है।',
    translated: 'अनुवाद का मसौदा; अंक अंग्रेज़ी जैसे ही। किसी मूल वक्ता से जाँचें।', translating: 'इस कदम का अनुवाद हो रहा है…', english: 'अंग्रेज़ी में: इस कदम का अनुवाद अभी नहीं है।',
  },
  sim: {
    title: 'फ़ॉल्ट सिम्युलेटर', sub: (shed, bearing) => `मोटर की ${bearing} बेयरिंग में ख़राबी डालिए और नाडी को पकड़ते देखिए। स्पेक्ट्रम उसी भौतिकी से बनता है जो नाडी हर कार्ड पर पढ़ता है; पट्टियाँ दिखाती हैं कि किस ख़राबी की आवाज़ स्वस्थ स्तर से ऊपर उठी।`,
    fault: 'ख़राबी', severity: 'गंभीरता', scale: ['स्वस्थ', 'घिस रही', 'टूटने को'], speed: 'शाफ़्ट की गति', slower: 'धीमी', onPlate: (rpm) => `प्लेट पर ${rpm}`, faster: 'तेज़',
    hear: 'ख़राबी सुनें', hearHealthy: 'स्वस्थ सुनें', stop: 'रोकें', reads: 'नाडी पढ़ता है', normal: 'सामान्य के भीतर', normalP: 'कोई ख़राबी स्वस्थ स्तर से ऊपर नहीं। नाडी चुप है।',
    stands: (fam, db, rule) => `${fam} स्वस्थ स्तर से ${db} dB ऊपर (नियम ${rule})।`, act: 'अगले समय में मरम्मत करें।', watch: 'नज़र रखें।',
    slow: '40 गुना धीमा', flash: 'हर बार गेंद के स्पॉल पार करने पर वह चमकता है।', match: 'पहचान का मिलान',
    specH: 'एनवेलप स्पेक्ट्रम, लाइव', specP: 'डीमॉड्यूलेशन के बाद ड्राइव-एंड एक्सेलेरोमीटर क्या सुनेगा, इस मशीन के स्वस्थ पहले हफ़्ते के मुक़ाबले।',
    synthetic: 'नाडी के भौतिकी मॉडल से सिंथेटिक सिग्नल। असली मामला देखें:', caseFile: 'केस फ़ाइल',
  },
  ask: { button: 'नाडी से पूछें', title: 'नाडी से पूछें', sub: 'जवाब सिर्फ़ नाडी की नियमावली, प्रक्रियाओं और इस मशीन के तथ्यों से।', close: 'बंद', ask: 'पूछें', reading: 'नाडी के दस्तावेज़ पढ़ रहा है…', from: (n) => `${n} अंशों से`, checked: 'अंक जाँचे गए', saved: 'Lyzr एजेंट का जवाब, ऐप में सहेजा', lyzr: 'अभी Lyzr एजेंट का जवाब', offline: 'नाडी के दस्तावेज़ों से (बिना मॉडल)' },
  faults: { or: 'बेयरिंग आउटर रेस ख़राबी', ir: 'बेयरिंग इनर रेस ख़राबी', lub: 'ग्रीस की कमी', unb: 'असंतुलन', aln: 'बेल्ट या शाफ़्ट का टेढ़ापन', lsn: 'ढीलापन', none: 'कुछ नहीं: स्वस्थ पखवाड़ा' },
};

const mr0: Base = {
  landing: {
    how: 'हे कसे चालते', inside: 'आत', results: 'परिणाम', watch: 'डेमो पाहा', open: 'ॲप उघडा',
    heroH: (noun, quiet) => (quiet ? 'तुमच्या मशीन ठीक आहेत, आणि नाडी तेच सांगते.' : `तुमचा ${noun === 'loom' ? 'लूम' : noun === 'chakki' ? 'चक्की' : 'पंप'} आठवड्यांपासून तुम्हाला सांगत आहे.`),
    heroP: 'नाडी लहान कारखान्यातील प्रत्येक मशीन ऐकते, प्रत्येकाचे स्वतःचे सामान्य शिकते, आणि दर सहा तासांनी एक कार्ड पंच करते. कार्डे गडद होऊ लागली की काय बिघडले, किती वेळ उरला आणि प्रत्येक दुरुस्तीच्या वेळेचा खर्च किती ते सांगते. निर्णय मालकाचा.',
    scroll: 'आत जाण्यासाठी स्क्रोल करा',
    problemH: 'लहान कारखाने कोणालाही ऐकू न येणाऱ्या बिघाडांत दिवस गमावतात.',
    problem: ['विजेच्या मोटरचे बिघाड बेअरिंगपासून सुरू होतात', 'लवकर बिघडणाऱ्या बेअरिंग मागच्या वेळी चुकीच्या बसवल्याने बिघडतात', 'MSME कामगारांकडे औपचारिक व्यावसायिक प्रशिक्षण आहे'],
    howH: 'हे कसे चालते',
    steps: [['ऐकणे', 'मोटरवर ₹1,500 ची क्लिप-ऑन किट, किंवा फक्त फोन.'], ['सामान्य शिकणे', 'प्रत्येक मशीन दर सहा तासांनी एक कार्ड पंच करते. छिद्र म्हणजे सिग्नल सामान्याबाहेर गेला.'], ['समजावणे', 'बेअरिंग नंबरवरून भौतिकशास्त्र बिघाडाचे नाव आणि उरलेला वेळ सांगते.'], ['निर्णय', 'प्रत्येक दुरुस्तीची वेळ रुपयांत. एजंट तयारी करतात; मालक मंजुरी देतो.']],
    insideH: 'आत चला',
    features: [['शेडचा फ्लोर', 'थ्री-डीमध्ये नऊ मशीन, त्यांच्या कार्ड-साखळ्या, आणि पुन्हा चालवता येणारा पंधरवडा.'], ['केस फाइल', 'एन्व्हलप स्पेक्ट्रम आणि थ्री-डी वॉटरफॉल, जिथे बिघाड कार्ड-दर-कार्ड उमटतो.'], ['मोटरच्या आत', 'एक्स-रे करा, उघडून पाहा, चेंडू स्पॉल ओलांडताना पाहा.'], ['दुरुस्ती, पायरी-पायरीने', 'मिस्त्रीसाठी थ्री-डीमध्ये उघडणे, जे सापडलेल्या गोष्टीतून शिकते.'], ['एजंट, मालकाच्या दारावर', 'सात एजंट ऑर्डरचा मसुदा करतात आणि वेळ राखतात. मालकाच्या मंजुरीपर्यंत काहीच पाठवले जात नाही.'], ['फॉल्ट सिम्युलेटर', 'बिघाड टाका, तीव्रता वाढवा, आणि नाडी तो पकडताना पाहा आणि ऐका.']],
    resultsH: 'तोच पंधरवडा, दोनदा',
    resultsSub: (hero) => `${hero} ची बेअरिंग, नाडीच्या मॉडेलने सिंथेटिक डेटावर गणना.`,
    rows: ['खर्च', 'उत्पादनाचे नुकसान', 'इशारा'], without: 'शिवाय', with: 'नाडीसोबत', none: 'काहीच नाही', days: (n) => `${n} दिवस`,
    saved: 'एका मशीनवर, एका पंधरवड्यात बचत',
    endH: 'ते स्वतः चालताना पाहा, मग वापरून पाहा.',
    endP: 'डेमो खरे ॲप तुमच्यासाठी चालवतो, आवाजासह, सुमारे चार मिनिटांत. दिसणारे सर्व याच ब्राउझरमध्ये आत्ता मोजले जाते.',
    story: 'पंधरवडा, कार्ड-दर-कार्ड वाचा', fine: 'सिंथेटिक डेमो डेटा, तसे लिहिलेले. प्रत्यक्ष निकालांचा दावा नाही.', source: 'GitHub वर स्रोत',
  },
  demo: { pause: 'थांबवा', resume: 'पुढे चालू', back: 'मागे', next: 'पुढे', sound: 'आवाज', muted: 'आवाज बंद', stop: 'बंद करा', restart: 'सुरुवातीपासून', speed: 'वेग', chapter: 'अध्याय', paused: 'थांबले · नियंत्रण तुमच्याकडे. पुढे चालू करा, किंवा स्वतः पाहा आणि बंद करा.', blocked: 'ब्राउझरने आवाज थांबवला आहे · परवानगीसाठी या पॅनेलमध्ये क्लिक करा', kiosk: 'कियॉस्क: पुन्हा पुन्हा चालते' },
  dock: { line: (hero, when, cost) => `${hero} ची दुरुस्ती · ${when} · ${cost}`, approved: 'दुरुस्ती मंजूर · मसुदे तुमच्या फोनवर आहेत', snoozed: 'आत्ता नाही · नाडी पुढच्या कार्डवर पुन्हा पाहील', undo: 'मागे घ्या' },
  finale: {
    kicker: 'तोच पंधरवडा, दोनदा', without: 'नाडीशिवाय', with: 'नाडीसोबत',
    bearing: (hero) => `${hero} ची बेअरिंग`, seizes: 'अचानक अडकते', replaced: (when) => `${when} रोजी बदलली`,
    cost: 'खर्च', lost: 'उत्पादनाचे नुकसान', lostWithout: (h) => `${h} तास`, lostWith: (h) => (h ? `${h} तास` : 'काहीच नाही: वीजकपातीत केले'),
    warning: 'इशारा', noWarning: 'काहीच नाही: सरळ थांबते', warnDays: (n) => `सुमारे ${n} दिवस`,
    who: 'निर्णय कोण घेतो', whoWithout: 'बिघाड', whoWith: 'मालक, एका स्क्रीनवर',
    savedOn: (hero) => `${hero} वर बचत`, across: (town) => `${town} मधील 24 शेडमध्ये, प्रत्येक दुरुस्ती सर्वोत्तम वेळी झाल्यास`,
    note: 'सिंथेटिक डेमो डेटा, याच ब्राउझरमध्ये नाडीच्या मॉडेलने मोजलेला. प्रत्यक्ष निकालांचा दावा नाही.',
    again: 'पुन्हा पाहा', explore: 'स्वतः पाहा', quietH: 'एक निरोगी पंधरवडा, आणि नाडी काहीच बोलली नाही.', quietP: 'खोटा इशारा नाही, मसुदा नाही, खर्च नाही.',
  },
  repair: {
    caseFile: 'केस फाइल', rehearsal: 'सराव: मालकाने ही दुरुस्ती अजून मंजूर केलेली नाही.', gate: 'मालकाचे दार',
    approved: (when, cost) => `मालकाने ${when} साठी मंजूर केले: अपेक्षित ${cost}.`,
    steps: 'पायऱ्या', estimate: 'अंदाज', ofWindow: (h) => `${h} तासांच्या वेळेपैकी`,
    stepOf: (i, n) => `पायरी ${i} / ${n}`, est: (m) => `अंदाज ${m} मिनिटे`, onStep: 'या पायरीवर',
    safety: 'सुरक्षा.', why: 'का.', back: 'मागे', next: 'झाले, पुढे', close: 'काम बंद करा', recordFirst: 'आधी काय सापडले ते नोंदवा', closed: 'काम बंद',
    read: 'वाचून दाखवा', reading: 'वाचत आहे', arrows: 'बाण कळांनी पायऱ्या बदला. सामान्य वर्कशॉप पद्धत; मोटरचे स्वतःचे मॅन्युअल आधी.',
    found: 'तुम्हाला काय सापडले?', hint: 'लाल रेषा: या पायरीत ज्यावर काम आहे · फिरवण्यासाठी ओढा · झूमसाठी स्क्रोल',
    findings: { outer: 'आउटर रेसवर खड्डा किंवा पापुद्रा', inner: 'इनर रेसवर खड्डा किंवा पापुद्रा', dry: 'कोरडे, काळे किंवा निळसर: ग्रीस नाही', nothing: 'काहीच दिसले नाही' },
    sizes: { pin: 'टाचणीएवढे, 1 मिमीपेक्षा कमी', small: '1 ते 3 मिमी', large: '3 मिमीपेक्षा जास्त' },
    match: 'नाडीने सांगितले तेच सापडले.', nothingFound: 'काहीच दिसले नाही: कदाचित नाडी लवकर होती, किंवा नुकसान पृष्ठभागाखाली आहे. तरीही नोंदवा.', other: 'नाडीच्या अंदाजापेक्षा वेगळे सापडले: हीच नोंद ती सुधारते.',
    translated: 'भाषांतराचा मसुदा; आकडे इंग्रजीप्रमाणेच. मूळ भाषकाकडून तपासा.', translating: 'या पायरीचे भाषांतर होत आहे…', english: 'इंग्रजीत: या पायरीचे भाषांतर अजून नाही.',
  },
  sim: {
    title: 'फॉल्ट सिम्युलेटर', sub: (shed, bearing) => `मोटरच्या ${bearing} बेअरिंगमध्ये बिघाड टाका आणि नाडी तो पकडताना पाहा. स्पेक्ट्रम त्याच भौतिकशास्त्राने बनतो जे नाडी प्रत्येक कार्डवर वाचते; पट्ट्या दाखवतात की कोणत्या बिघाडाचा सूर निरोगी पातळीपेक्षा वर गेला.`,
    fault: 'बिघाड', severity: 'तीव्रता', scale: ['निरोगी', 'झिजत आहे', 'बिघडणार'], speed: 'शाफ्टचा वेग', slower: 'हळू', onPlate: (rpm) => `प्लेटवर ${rpm}`, faster: 'जलद',
    hear: 'बिघाड ऐका', hearHealthy: 'निरोगी ऐका', stop: 'थांबवा', reads: 'नाडी वाचते', normal: 'सामान्याच्या आत', normalP: 'कोणताही बिघाड निरोगी पातळीपेक्षा वर नाही. नाडी शांत आहे.',
    stands: (fam, db, rule) => `${fam} निरोगी पातळीपेक्षा ${db} dB वर (नियम ${rule}).`, act: 'पुढच्या वेळेत दुरुस्ती करा.', watch: 'लक्ष ठेवा.',
    slow: '40 पट हळू', flash: 'प्रत्येक वेळी चेंडू स्पॉल ओलांडताना तो चमकतो.', match: 'ओळख जुळणी',
    specH: 'एन्व्हलप स्पेक्ट्रम, लाइव्ह', specP: 'डीमॉड्युलेशननंतर ड्राइव्ह-एंड ॲक्सेलेरोमीटर काय ऐकेल, या मशीनच्या निरोगी पहिल्या आठवड्याच्या तुलनेत.',
    synthetic: 'नाडीच्या भौतिक मॉडेलचा सिंथेटिक सिग्नल. खरे प्रकरण पाहा:', caseFile: 'केस फाइल',
  },
  ask: { button: 'नाडीला विचारा', title: 'नाडीला विचारा', sub: 'उत्तरे फक्त नाडीच्या नियमावली, पद्धती आणि या मशीनच्या तथ्यांतून.', close: 'बंद', ask: 'विचारा', reading: 'नाडीची कागदपत्रे वाचत आहे…', from: (n) => `${n} उताऱ्यांतून`, checked: 'आकडे तपासले', saved: 'Lyzr एजंटचे उत्तर, ॲपमध्ये जतन', lyzr: 'आत्ताच Lyzr एजंटचे उत्तर', offline: 'नाडीच्या कागदपत्रांतून (मॉडेलशिवाय)' },
  faults: { or: 'बेअरिंग आउटर रेस बिघाड', ir: 'बेअरिंग इनर रेस बिघाड', lub: 'ग्रीसची कमतरता', unb: 'असंतुलन', aln: 'बेल्ट किंवा शाफ्टचा वाकडेपणा', lsn: 'सैलपणा', none: 'काहीच नाही: निरोगी पंधरवडा' },
};

// each surface's section is composed in, so the whole shape stays one type per language
const en = { ...en0, ...OWNER.en, ...WORK.en, ...CASE.en, ...CASE2.en, ...STORY.en, ...LAB.en, ...ANALYSE.en, ...MODEL.en, ...FAIL.en };
export type UiText = typeof en;
const hi: UiText = { ...hi0, ...OWNER.hi, ...WORK.hi, ...CASE.hi, ...CASE2.hi, ...STORY.hi, ...LAB.hi, ...ANALYSE.hi, ...MODEL.hi, ...FAIL.hi };
const mr: UiText = { ...mr0, ...OWNER.mr, ...WORK.mr, ...CASE.mr, ...CASE2.mr, ...STORY.mr, ...LAB.mr, ...ANALYSE.mr, ...MODEL.mr, ...FAIL.mr };

export const UI: Record<Lang, UiText> = { en, hi, mr };
/** The interface text in the visitor's language. */
export function useUi(): UiText { return UI[useNaadi((s) => s.lang)]; }
