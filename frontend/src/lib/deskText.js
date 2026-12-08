/**
 * Words for the simple front desk screen, in the receptionist's own language, plus read-aloud.
 * Short, everyday words; every screen also uses an icon and a colour so it works for staff who read little.
 * Add a language by adding a key; missing words fall back to English.
 */
export const DESK_LANGS = [
  { code: 'en', label: 'English', short: 'EN', voice: 'en-IN' },
  { code: 'hi', label: 'हिन्दी', short: 'हिं', voice: 'hi-IN' },
  { code: 'kn', label: 'ಕನ್ನಡ', short: 'ಕ', voice: 'kn-IN' },
];

const T = {
  en: {
    today: 'Today', fullView: 'Full view', listen: 'Listen', back: 'Back', next: 'Next', done: 'Done', cancel: 'Cancel', close: 'Close', search: 'Search',
    stCalled: 'Called in', btnCall: 'Call', callAgain: 'Call again', callNext: 'Call next', nowWith: 'Now', nobodyIn: 'Free', waitingN: '{n} waiting', noOneWaiting: 'No one waiting', doctorsToday: 'Doctors', callAnnounce: 'Token {token}, please go to {doctor}.', jobArrive: 'Patient came', jobBook: 'Book', jobPay: 'Payment', jobCall: 'Call back',
    nowList: 'Today’s patients', nothingNow: 'No patients today yet.', nobodyDue: 'Everyone booked for today has come. For a walk-in, type the mobile number.', walkIn: 'Walk-in patient',
    stExpected: 'Coming', stWaiting: 'Waiting', stAttention: 'Needs help', stWithDoctor: 'With doctor', stPay: 'Take payment', stPaid: 'Paid', stNoShow: 'Did not come', stDone: 'Finished',
    btnArrived: 'Came', btnSendIn: 'Send to doctor', btnReady: 'Ready', btnFinished: 'Finished', btnPay: 'Take', btnReceipt: 'Send bill',
    minutes: 'min', waitingFor: 'waiting {n} min', waitingHours: 'waiting over {n} hours', token: 'Token', at: 'at', withDr: 'with',
    tokenGiven: '{name} has come. Token {token}.',
    formsPending: 'Forms not filled', insurancePending: 'Insurance to check',
    typePhone: 'Type mobile number', typePhoneHint: 'Last 4 digits are enough', noMatch: 'No patient with this number.', todayAppt: 'Appointment today',
    noApptToday: 'No appointment today', bookNow: 'Book now', newPatient: 'New patient', who: 'Which patient?',
    whatFor: 'What is the visit for?', whichDay: 'Which day?', whichTime: 'What time?', check: 'Check and book',
    tomorrow: 'Tomorrow', morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', noSlots: 'No free time on this day. Pick another day.',
    book: 'Book', booked: 'Booked', bookedMsg: '{name} is booked for {when}.', whatsappSent: 'The patient gets the details on WhatsApp.', cameNow: 'Patient is here now',
    name: 'Name', firstName: 'First name', lastName: 'Last name', mobile: 'Mobile', gender: 'Gender', male: 'Male', female: 'Female', other: 'Other', age: 'Age (years)', save: 'Save', saved: 'Saved',
    payWho: 'Who is paying?', nothingToCollect: 'Nothing to collect right now.', amount: 'Amount', changeAmount: 'Change amount', howPay: 'How did they pay?',
    upi: 'UPI', cash: 'Cash', card: 'Card', insurance: 'Insurance', gotMoney: 'Got {amount} by {mode}', paid: 'Payment saved', sendReceipt: 'Send bill on WhatsApp', receiptSent: 'Bill sent',
    callList: 'People to call back', noCalls: 'No one to call back.', callNow: 'Call', talked: 'Talked', noAnswer: 'No answer', messagesWaiting: '{n} WhatsApp messages waiting', openMessages: 'Open messages',
    missedCall: 'Missed call', reason: 'Reason', tries: 'tried {n} times',
    error: 'Something went wrong. Try again.', fee: 'Fee', doctor: 'Doctor', anyDoctor: 'Any doctor',
  },
  hi: {
    today: 'आज', fullView: 'पूरा व्यू', listen: 'सुनें', back: 'पीछे', next: 'आगे', done: 'हो गया', cancel: 'रद्द करें', close: 'बंद करें', search: 'खोजें',
    stCalled: 'बुलाया गया', btnCall: 'बुलाएँ', callAgain: 'फिर से बुलाएँ', callNext: 'अगला बुलाएँ', nowWith: 'अभी', nobodyIn: 'ख़ाली', waitingN: '{n} इंतज़ार में', noOneWaiting: 'कोई इंतज़ार में नहीं', doctorsToday: 'डॉक्टर', callAnnounce: 'टोकन {token}, कृपया {doctor} के पास जाएँ।', jobArrive: 'मरीज़ आया', jobBook: 'अपॉइंटमेंट', jobPay: 'पेमेंट', jobCall: 'वापस कॉल',
    nowList: 'आज के मरीज़', nothingNow: 'आज अभी कोई मरीज़ नहीं।', nobodyDue: 'आज के सभी बुक किए मरीज़ आ चुके हैं। बिना अपॉइंटमेंट वाले मरीज़ के लिए मोबाइल नंबर लिखें।', walkIn: 'बिना अपॉइंटमेंट मरीज़',
    stExpected: 'आने वाले', stWaiting: 'इंतज़ार में', stAttention: 'मदद चाहिए', stWithDoctor: 'डॉक्टर के पास', stPay: 'पेमेंट लें', stPaid: 'पेमेंट हो गया', stNoShow: 'नहीं आए', stDone: 'खत्म',
    btnArrived: 'आ गए', btnSendIn: 'डॉक्टर के पास भेजें', btnReady: 'तैयार', btnFinished: 'खत्म', btnPay: 'लें', btnReceipt: 'बिल भेजें',
    minutes: 'मिनट', waitingFor: '{n} मिनट से इंतज़ार', waitingHours: '{n} घंटे से ज़्यादा इंतज़ार', token: 'टोकन', at: 'समय', withDr: 'डॉक्टर',
    tokenGiven: '{name} आ गए हैं। टोकन {token}।',
    formsPending: 'फ़ॉर्म नहीं भरा', insurancePending: 'बीमा जाँचना है',
    typePhone: 'मोबाइल नंबर लिखें', typePhoneHint: 'आख़िरी 4 अंक काफ़ी हैं', noMatch: 'इस नंबर का कोई मरीज़ नहीं।', todayAppt: 'आज अपॉइंटमेंट है',
    noApptToday: 'आज अपॉइंटमेंट नहीं', bookNow: 'अभी बुक करें', newPatient: 'नया मरीज़', who: 'कौन सा मरीज़?',
    whatFor: 'किस काम के लिए?', whichDay: 'कौन सा दिन?', whichTime: 'कितने बजे?', check: 'देखें और बुक करें',
    tomorrow: 'कल', morning: 'सुबह', afternoon: 'दोपहर', evening: 'शाम', noSlots: 'इस दिन कोई समय ख़ाली नहीं। दूसरा दिन चुनें।',
    book: 'बुक करें', booked: 'बुक हो गया', bookedMsg: '{name} का अपॉइंटमेंट {when} को बुक हो गया।', whatsappSent: 'मरीज़ को WhatsApp पर जानकारी मिल जाएगी।', cameNow: 'मरीज़ अभी यहाँ है',
    name: 'नाम', firstName: 'पहला नाम', lastName: 'उपनाम', mobile: 'मोबाइल', gender: 'लिंग', male: 'पुरुष', female: 'महिला', other: 'अन्य', age: 'उम्र (साल)', save: 'सेव करें', saved: 'सेव हो गया',
    payWho: 'कौन पेमेंट कर रहा है?', nothingToCollect: 'अभी कोई पेमेंट बाकी नहीं।', amount: 'रकम', changeAmount: 'रकम बदलें', howPay: 'कैसे पेमेंट किया?',
    upi: 'UPI', cash: 'नकद', card: 'कार्ड', insurance: 'बीमा', gotMoney: '{mode} से {amount} मिले', paid: 'पेमेंट सेव हो गया', sendReceipt: 'WhatsApp पर बिल भेजें', receiptSent: 'बिल भेज दिया',
    callList: 'इन्हें वापस कॉल करें', noCalls: 'किसी को कॉल नहीं करना।', callNow: 'कॉल करें', talked: 'बात हो गई', noAnswer: 'फ़ोन नहीं उठाया', messagesWaiting: '{n} WhatsApp मैसेज बाकी', openMessages: 'मैसेज खोलें',
    missedCall: 'मिस्ड कॉल', reason: 'कारण', tries: '{n} बार कोशिश की',
    error: 'कुछ गड़बड़ हुई। फिर से कोशिश करें।', fee: 'फ़ीस', doctor: 'डॉक्टर', anyDoctor: 'कोई भी डॉक्टर',
  },
  kn: {
    today: 'ಇಂದು', fullView: 'ಪೂರ್ಣ ನೋಟ', listen: 'ಕೇಳಿ', back: 'ಹಿಂದೆ', next: 'ಮುಂದೆ', done: 'ಆಯಿತು', cancel: 'ರದ್ದು', close: 'ಮುಚ್ಚಿ', search: 'ಹುಡುಕಿ',
    stCalled: 'ಕರೆಯಲಾಗಿದೆ', btnCall: 'ಕರೆಯಿರಿ', callAgain: 'ಮತ್ತೆ ಕರೆಯಿರಿ', callNext: 'ಮುಂದಿನವರನ್ನು ಕರೆಯಿರಿ', nowWith: 'ಈಗ', nobodyIn: 'ಖಾಲಿ', waitingN: '{n} ಕಾಯುತ್ತಿದ್ದಾರೆ', noOneWaiting: 'ಯಾರೂ ಕಾಯುತ್ತಿಲ್ಲ', doctorsToday: 'ವೈದ್ಯರು', callAnnounce: 'ಟೋಕನ್ {token}, ದಯವಿಟ್ಟು {doctor} ಬಳಿ ಹೋಗಿ.', jobArrive: 'ರೋಗಿ ಬಂದರು', jobBook: 'ಅಪಾಯಿಂಟ್ಮೆಂಟ್', jobPay: 'ಪಾವತಿ', jobCall: 'ಮರಳಿ ಕರೆ',
    nowList: 'ಇಂದಿನ ರೋಗಿಗಳು', nothingNow: 'ಇಂದು ಇನ್ನೂ ರೋಗಿಗಳಿಲ್ಲ.', nobodyDue: 'ಇಂದು ಬುಕ್ ಮಾಡಿದ ಎಲ್ಲರೂ ಬಂದಿದ್ದಾರೆ. ಅಪಾಯಿಂಟ್ಮೆಂಟ್ ಇಲ್ಲದವರಿಗೆ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಟೈಪ್ ಮಾಡಿ.', walkIn: 'ಅಪಾಯಿಂಟ್ಮೆಂಟ್ ಇಲ್ಲದ ರೋಗಿ',
    stExpected: 'ಬರಲಿದ್ದಾರೆ', stWaiting: 'ಕಾಯುತ್ತಿದ್ದಾರೆ', stAttention: 'ಸಹಾಯ ಬೇಕು', stWithDoctor: 'ವೈದ್ಯರ ಬಳಿ', stPay: 'ಪಾವತಿ ಪಡೆಯಿರಿ', stPaid: 'ಪಾವತಿ ಆಗಿದೆ', stNoShow: 'ಬರಲಿಲ್ಲ', stDone: 'ಮುಗಿಯಿತು',
    btnArrived: 'ಬಂದರು', btnSendIn: 'ವೈದ್ಯರ ಬಳಿ ಕಳುಹಿಸಿ', btnReady: 'ಸಿದ್ಧ', btnFinished: 'ಮುಗಿಯಿತು', btnPay: 'ಪಡೆಯಿರಿ', btnReceipt: 'ಬಿಲ್ ಕಳುಹಿಸಿ',
    minutes: 'ನಿಮಿಷ', waitingFor: '{n} ನಿಮಿಷದಿಂದ ಕಾಯುತ್ತಿದ್ದಾರೆ', waitingHours: '{n} ಗಂಟೆಗಿಂತ ಹೆಚ್ಚು ಕಾಯುತ್ತಿದ್ದಾರೆ', token: 'ಟೋಕನ್', at: 'ಸಮಯ', withDr: 'ವೈದ್ಯರು',
    tokenGiven: '{name} ಬಂದಿದ್ದಾರೆ. ಟೋಕನ್ {token}.',
    formsPending: 'ಫಾರ್ಮ್ ತುಂಬಿಲ್ಲ', insurancePending: 'ವಿಮೆ ಪರಿಶೀಲಿಸಬೇಕು',
    typePhone: 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಟೈಪ್ ಮಾಡಿ', typePhoneHint: 'ಕೊನೆಯ 4 ಅಂಕಿಗಳು ಸಾಕು', noMatch: 'ಈ ಸಂಖ್ಯೆಯ ರೋಗಿ ಇಲ್ಲ.', todayAppt: 'ಇಂದು ಅಪಾಯಿಂಟ್ಮೆಂಟ್ ಇದೆ',
    noApptToday: 'ಇಂದು ಅಪಾಯಿಂಟ್ಮೆಂಟ್ ಇಲ್ಲ', bookNow: 'ಈಗ ಬುಕ್ ಮಾಡಿ', newPatient: 'ಹೊಸ ರೋಗಿ', who: 'ಯಾವ ರೋಗಿ?',
    whatFor: 'ಯಾವ ಕೆಲಸಕ್ಕೆ?', whichDay: 'ಯಾವ ದಿನ?', whichTime: 'ಎಷ್ಟು ಗಂಟೆಗೆ?', check: 'ನೋಡಿ ಮತ್ತು ಬುಕ್ ಮಾಡಿ',
    tomorrow: 'ನಾಳೆ', morning: 'ಬೆಳಿಗ್ಗೆ', afternoon: 'ಮಧ್ಯಾಹ್ನ', evening: 'ಸಂಜೆ', noSlots: 'ಈ ದಿನ ಸಮಯ ಖಾಲಿ ಇಲ್ಲ. ಬೇರೆ ದಿನ ಆರಿಸಿ.',
    book: 'ಬುಕ್ ಮಾಡಿ', booked: 'ಬುಕ್ ಆಯಿತು', bookedMsg: '{name} ಅವರಿಗೆ {when} ಬುಕ್ ಆಯಿತು.', whatsappSent: 'ರೋಗಿಗೆ WhatsApp ನಲ್ಲಿ ವಿವರ ಬರುತ್ತದೆ.', cameNow: 'ರೋಗಿ ಈಗ ಇಲ್ಲಿದ್ದಾರೆ',
    name: 'ಹೆಸರು', firstName: 'ಮೊದಲ ಹೆಸರು', lastName: 'ಉಪನಾಮ', mobile: 'ಮೊಬೈಲ್', gender: 'ಲಿಂಗ', male: 'ಗಂಡು', female: 'ಹೆಣ್ಣು', other: 'ಇತರೆ', age: 'ವಯಸ್ಸು (ವರ್ಷ)', save: 'ಉಳಿಸಿ', saved: 'ಉಳಿಸಲಾಗಿದೆ',
    payWho: 'ಯಾರು ಪಾವತಿಸುತ್ತಿದ್ದಾರೆ?', nothingToCollect: 'ಈಗ ಯಾವ ಪಾವತಿಯೂ ಬಾಕಿ ಇಲ್ಲ.', amount: 'ಮೊತ್ತ', changeAmount: 'ಮೊತ್ತ ಬದಲಿಸಿ', howPay: 'ಹೇಗೆ ಪಾವತಿಸಿದರು?',
    upi: 'UPI', cash: 'ನಗದು', card: 'ಕಾರ್ಡ್', insurance: 'ವಿಮೆ', gotMoney: '{mode} ಮೂಲಕ {amount} ಸಿಕ್ಕಿತು', paid: 'ಪಾವತಿ ಉಳಿಸಲಾಗಿದೆ', sendReceipt: 'WhatsApp ನಲ್ಲಿ ಬಿಲ್ ಕಳುಹಿಸಿ', receiptSent: 'ಬಿಲ್ ಕಳುಹಿಸಲಾಗಿದೆ',
    callList: 'ಇವರಿಗೆ ಮರಳಿ ಕರೆ ಮಾಡಿ', noCalls: 'ಯಾರಿಗೂ ಕರೆ ಮಾಡಬೇಕಿಲ್ಲ.', callNow: 'ಕರೆ ಮಾಡಿ', talked: 'ಮಾತಾಡಿದೆ', noAnswer: 'ಉತ್ತರ ಇಲ್ಲ', messagesWaiting: '{n} WhatsApp ಸಂದೇಶ ಬಾಕಿ', openMessages: 'ಸಂದೇಶ ತೆರೆಯಿರಿ',
    missedCall: 'ಮಿಸ್ಡ್ ಕಾಲ್', reason: 'ಕಾರಣ', tries: '{n} ಬಾರಿ ಪ್ರಯತ್ನಿಸಲಾಗಿದೆ',
    error: 'ಏನೋ ತಪ್ಪಾಯಿತು. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.', fee: 'ಶುಲ್ಕ', doctor: 'ವೈದ್ಯರು', anyDoctor: 'ಯಾವುದೇ ವೈದ್ಯರು',
  },
};

/** t('waitingFor', { n: 5 }) in the chosen language, English if a word is missing. */
export function deskT(lang) {
  const dict = T[lang] || T.en;
  return (key, vars = {}) => String(dict[key] ?? T.en[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}

const KEY = 'cv-desk-lang';
export const savedLang = (user) => { try { return localStorage.getItem(`${KEY}:${user || ''}`) || localStorage.getItem(KEY) || ''; } catch { return ''; } };
export const saveLang = (user, code) => { try { localStorage.setItem(`${KEY}:${user || ''}`, code); localStorage.setItem(KEY, code); } catch { /* private mode */ } };

/** Reads text aloud with the tablet's own voice for the language; falls back to any Indian or English voice. */
export function speak(text, lang = 'en') {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
  if (!synth || !text) return false;
  const want = DESK_LANGS.find((l) => l.code === lang)?.voice || 'en-IN';
  const voices = synth.getVoices();
  const voice = voices.find((v) => v.lang === want) || voices.find((v) => v.lang?.startsWith(want.slice(0, 2))) || null;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(String(text));
  u.lang = want; if (voice) u.voice = voice; u.rate = 0.92;
  synth.speak(u);
  return true;
}
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;
