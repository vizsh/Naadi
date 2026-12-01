// What NAADI says when something stops: a panel, the 3D view, a page, the network.
const en = {
  fail: {
    panel: 'This panel stopped. The rest of NAADI still works.',
    retry: 'Retry',
    lost3d: 'The 3D view stopped: the phone needed the memory back.',
    reload3d: 'Reload 3D',
    pageH: 'Something stopped on this page',
    pageP: 'Your decisions and the log are kept on this device. Try again, or go back to the shed floor.',
    tryAgain: 'Try again', toFloor: 'Go to the shed floor',
    notFoundH: 'No such page',
    notFoundP: 'The link may be old. Everything NAADI shows starts from the shed floor.',
    loading: 'Reading the cards…',
    load3d: 'Load the 3D shed',
    still: 'A still of the shed. The 3D view is off to save data on this phone.',
    phoneGone: 'The phone stopped sending. Its last cards are kept; open the Live Lab on the phone to carry on.',
    offlineAnswer: 'No connection, so this is the answer NAADI keeps on the device.',
    no3d: 'This view needs WebGL, which this browser has turned off. The spectrum and numbers beside it carry the same result.',
  },
};
export type FailText = typeof en;

// needs native review: Hindi, machine-drafted
const hi: FailText = {
  fail: {
    panel: 'यह हिस्सा रुक गया। नाडी का बाक़ी सब चल रहा है।',
    retry: 'फिर से कोशिश करें',
    lost3d: '3D दृश्य रुक गया: फ़ोन को मेमोरी वापस चाहिए थी।',
    reload3d: '3D फिर से लोड करें',
    pageH: 'इस पन्ने पर कुछ रुक गया',
    pageP: 'आपके फ़ैसले और रिकॉर्ड इसी डिवाइस पर सुरक्षित हैं। फिर से कोशिश करें, या शेड पर लौटें।',
    tryAgain: 'फिर से कोशिश करें', toFloor: 'शेड पर जाएँ',
    notFoundH: 'ऐसा कोई पन्ना नहीं',
    notFoundP: 'लिंक पुराना हो सकता है। नाडी का सब कुछ शेड से शुरू होता है।',
    loading: 'कार्ड पढ़ रहा है…',
    load3d: '3D शेड लोड करें',
    still: 'शेड की तस्वीर। इस फ़ोन पर डेटा बचाने के लिए 3D बंद है।',
    phoneGone: 'फ़ोन ने भेजना बंद कर दिया। उसके आख़िरी कार्ड रखे हैं; जारी रखने के लिए फ़ोन पर लाइव लैब खोलें।',
    offlineAnswer: 'इंटरनेट नहीं है, इसलिए यह वह जवाब है जो नाडी डिवाइस पर रखता है।',
    no3d: 'इस दृश्य को WebGL चाहिए, जो इस ब्राउज़र में बंद है। बगल का स्पेक्ट्रम और अंक वही नतीजा बताते हैं।',
  },
};

// needs native review: Marathi, machine-drafted
const mr: FailText = {
  fail: {
    panel: 'हा भाग थांबला. नाडीचे बाकी सर्व चालू आहे.',
    retry: 'पुन्हा प्रयत्न करा',
    lost3d: '3D दृश्य थांबले: फोनला मेमरी परत हवी होती.',
    reload3d: '3D पुन्हा लोड करा',
    pageH: 'या पानावर काहीतरी थांबले',
    pageP: 'तुमचे निर्णय आणि नोंद याच डिव्हाइसवर सुरक्षित आहेत. पुन्हा प्रयत्न करा, किंवा शेडवर परत जा.',
    tryAgain: 'पुन्हा प्रयत्न करा', toFloor: 'शेडवर जा',
    notFoundH: 'असे कोणतेही पान नाही',
    notFoundP: 'दुवा जुना असू शकतो. नाडीतील सर्व काही शेडपासून सुरू होते.',
    loading: 'कार्डे वाचत आहे…',
    load3d: '3D शेड लोड करा',
    still: 'शेडचे चित्र. या फोनवर डेटा वाचवण्यासाठी 3D बंद आहे.',
    phoneGone: 'फोनने पाठवणे थांबवले. त्याची शेवटची कार्डे ठेवली आहेत; पुढे चालू ठेवण्यासाठी फोनवर लाइव्ह लॅब उघडा.',
    offlineAnswer: 'इंटरनेट नाही, म्हणून हे नाडी डिव्हाइसवर ठेवते ते उत्तर आहे.',
    no3d: 'या दृश्याला WebGL हवे, जे या ब्राउझरमध्ये बंद आहे. शेजारचा स्पेक्ट्रम आणि आकडे तोच निकाल सांगतात.',
  },
};

export const FAIL = { en, hi, mr };
