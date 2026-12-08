import React, { useEffect, useState } from 'react';
import { IconDeviceTabletDown, IconX, IconShare2, IconDotsVertical } from '@tabler/icons-react';
import { appKind, isStandalone, isIOS, canPrompt, onInstallChange, promptInstall, appUrl } from '../lib/pwa.js';

const WORDS = {
  en: { save: 'Save on home screen', title: 'Put this screen on the tablet', ios1: 'Tap the Share button', ios2: 'Choose “Add to Home Screen”, then Add', and1: 'Tap the menu (three dots) at the top right', and2: 'Choose “Install app” or “Add to Home screen”', after: 'An icon appears on the home screen. Tap it to open this screen straight away, full screen.', close: 'Close' },
  hi: { save: 'होम स्क्रीन पर रखें', title: 'यह स्क्रीन टैबलेट पर रखें', ios1: 'शेयर बटन दबाएँ', ios2: '“Add to Home Screen” चुनें, फिर Add', and1: 'ऊपर दाईं ओर मेनू (तीन बिंदु) दबाएँ', and2: '“Install app” या “Add to Home screen” चुनें', after: 'होम स्क्रीन पर एक आइकन आ जाएगा। उसे दबाकर यह स्क्रीन सीधे खोलें।', close: 'बंद करें' },
  kn: { save: 'ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿ ಇಡಿ', title: 'ಈ ಸ್ಕ್ರೀನ್ ಅನ್ನು ಟ್ಯಾಬ್ಲೆಟ್‌ನಲ್ಲಿ ಇಡಿ', ios1: 'ಶೇರ್ ಬಟನ್ ಒತ್ತಿ', ios2: '“Add to Home Screen” ಆರಿಸಿ, ನಂತರ Add', and1: 'ಮೇಲಿನ ಬಲಭಾಗದ ಮೆನು (ಮೂರು ಚುಕ್ಕೆ) ಒತ್ತಿ', and2: '“Install app” ಅಥವಾ “Add to Home screen” ಆರಿಸಿ', after: 'ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿ ಐಕಾನ್ ಬರುತ್ತದೆ. ಅದನ್ನು ಒತ್ತಿ ಈ ಸ್ಕ್ರೀನ್ ನೇರವಾಗಿ ತೆರೆಯಿರಿ.', close: 'ಮುಚ್ಚಿ' },
};

/** "Save on home screen": hidden once the app is opened from its icon. Elsewhere it moves to the app's own address first. */
export default function InstallApp({ kind, lang = 'en', className = 'sd-tool' }) {
  const w = WORDS[lang] || WORDS.en;
  const [, force] = useState(0);
  const [help, setHelp] = useState(false);
  useEffect(() => onInstallChange(() => force((n) => n + 1)), []);
  if (isStandalone()) return null;
  const click = async () => {
    if (appKind() !== kind) { window.location.href = appUrl(kind); return; }
    if (canPrompt() && await promptInstall()) return;
    setHelp(true);
  };
  return (
    <>
      <button className={className} onClick={click} title={w.save}><IconDeviceTabletDown size={20} /><span>{w.save}</span></button>
      {help && (
        <div className="sd-tokenpop" role="dialog" aria-modal="true" onClick={() => setHelp(false)}>
          <div className="sd-install" onClick={(e) => e.stopPropagation()}>
            <button className="sd-install-x" onClick={() => setHelp(false)} aria-label={w.close}><IconX size={22} /></button>
            <img src={`/app/${kind}-192.png`} width="72" height="72" alt="" />
            <h2>{w.title}</h2>
            <ol>
              {isIOS()
                ? <><li><IconShare2 size={22} />{w.ios1}</li><li>{w.ios2}</li></>
                : <><li><IconDotsVertical size={22} />{w.and1}</li><li>{w.and2}</li></>}
            </ol>
            <p>{w.after}</p>
          </div>
        </div>
      )}
    </>
  );
}
