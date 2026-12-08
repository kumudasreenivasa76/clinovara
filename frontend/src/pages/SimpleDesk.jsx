import React, { useEffect, useMemo, useState } from 'react';
import {
  IconUserCheck, IconCalendarPlus, IconCash, IconPhoneCall, IconVolume, IconArrowLeft, IconLayoutGrid, IconBackspace,
  IconCheck, IconClock, IconStethoscope, IconHandStop, IconHourglass, IconUserX, IconCircleCheck, IconReceipt,
  IconBrandWhatsapp, IconPhone, IconPhoneOff, IconMoon, IconCalendarX, IconUserPlus, IconSun, IconSunset, IconSunrise,
  IconFileAlert, IconLogout, IconMessages, IconPencil, IconSpeakerphone, IconPlayerPlay,
} from '@tabler/icons-react';
import Logo from '../components/Logo.jsx';
import InstallApp from '../components/InstallApp.jsx';
import { get, post, patch } from '../lib/api.js';
import { fullName, fmtTime, fmtMoney, fmtPhone, minutesSince, todayKey, addDaysKey, getLocale, minutesOfDay } from '../lib/format.js';
import { useToast } from '../components/ui.jsx';
import { DESK_LANGS, deskT, savedLang, saveLang, speak, canSpeak } from '../lib/deskText.js';

/* The simple front desk: four big jobs, one list of today's patients, one obvious button per patient.
   Every state has a colour, an icon and a word, and every screen can be read aloud in the receptionist's language. */

const KIND = {
  help: { tone: 'bad', icon: IconHandStop, word: 'stAttention', rank: 0 },
  pay: { tone: 'violet', icon: IconCash, word: 'stPay', rank: 1 },
  waiting: { tone: 'warn', icon: IconHourglass, word: 'stWaiting', rank: 2 },
  coming: { tone: 'blue', icon: IconClock, word: 'stExpected', rank: 3 },
  called: { tone: 'teal', icon: IconSpeakerphone, word: 'stCalled', rank: 4 },
  doctor: { tone: 'teal', icon: IconStethoscope, word: 'stWithDoctor', rank: 4 },
  paid: { tone: 'good', icon: IconCircleCheck, word: 'stPaid', rank: 5 },
  done: { tone: 'good', icon: IconCircleCheck, word: 'stDone', rank: 5 },
  noshow: { tone: 'grey', icon: IconUserX, word: 'stNoShow', rank: 6 },
};
const unpaid = (r) => (r.appointment.fee || 0) > 0 && (r.appointment.paymentStatus || 'unpaid') === 'unpaid';
export function kindOf(r) {
  const s = r.stage;
  if (s === 'no_show') return 'noshow';
  if (r.visit?.helpRequested || s === 'needs_attention') return 'help';
  if (s === 'done') return unpaid(r) ? 'pay' : (r.appointment.paidAt ? 'paid' : 'done');
  if (s === 'called') return 'called';
  if (s === 'brought_back') return 'doctor';
  if (['arrived', 'checking_in', 'ready'].includes(s)) return 'waiting';
  return 'coming';
}
const digits = (x) => String(x || '').replace(/\D/g, '');
const phoneMatch = (phone, typed) => typed.length >= 3 && digits(phone).includes(typed);
/* Each doctor keeps one colour everywhere on the screen, so staff can match a patient to a doctor without reading. */
const DOC_COLORS = ['#0f766e', '#7c3aed', '#c2410c', '#be185d', '#1d4ed8', '#4d7c0f', '#a16207', '#0e7490'];
const MODE_WORD = { UPI: 'upi', Cash: 'cash', Card: 'card', 'Insurance / cashless': 'insurance', Insurance: 'insurance' };

export default function SimpleDesk({ me, branch, onFull, onLogout }) {
  const toast = useToast();
  const user = me?.user?.id || me?.user?.email || '';
  const [lang, setLang] = useState(() => savedLang(user) || 'en');
  const t = useMemo(() => deskT(lang), [lang]);
  const say = (text) => speak(text, lang);
  const [data, setData] = useState(null);
  const [settings, setSettings] = useState(null);
  const [callbacks, setCallbacks] = useState([]);
  const [chats, setChats] = useState(0);
  const [sheet, setSheet] = useState(null); // { job, ...preset }
  const [clock, setClock] = useState(new Date());
  const [busyId, setBusyId] = useState(null);
  const [token, setToken] = useState(null); // big token pop-up after arrival

  const load = async () => {
    const qs = branch ? `?locationId=${encodeURIComponent(branch)}` : '';
    try {
      const [a, cb, convs] = await Promise.all([get(`/api/arrivals${qs}`), get('/api/callbacks').catch(() => ({ items: [] })), get('/api/conversations').catch(() => [])]);
      setData(a); setCallbacks(cb.items || []);
      setChats(convs.filter((c) => c.status === 'needs_staff' || (c.unread && c.status !== 'closed')).length);
    } catch { /* keep the last list on a network blip */ }
  };
  useEffect(() => { load(); const i = setInterval(load, 6000); return () => clearInterval(i); }, [branch]); // eslint-disable-line
  useEffect(() => { get('/api/settings').then(setSettings).catch(() => {}); const c = setInterval(() => setClock(new Date()), 15000); return () => clearInterval(c); }, []);

  const pickLang = (code) => { setLang(code); saveLang(user, code); };
  const rows = useMemo(() => (data?.board || []).map((r) => ({ ...r, kind: kindOf(r) }))
    .sort((a, b) => KIND[a.kind].rank - KIND[b.kind].rank || a.appointment.start.localeCompare(b.appointment.start)), [data]);
  const count = (k) => rows.filter((r) => r.kind === k).length;
  const payRows = rows.filter((r) => r.kind === 'pay' || (['doctor', 'called'].includes(r.kind) && unpaid(r)));
  const docColor = (id) => { const i = (settings?.providers || []).findIndex((p) => p.id === id); return DOC_COLORS[(i < 0 ? 0 : i) % DOC_COLORS.length]; };
  // Doctors seeing patients today: who is with them now, how many wait, and a Call next button.
  const doctors = useMemo(() => {
    const map = new Map();
    for (const r of rows) {
      if (!r.provider || ['noshow'].includes(r.kind)) continue;
      const d = map.get(r.provider.id) || { provider: r.provider, now: null, waiting: 0, left: 0 };
      if (['called', 'doctor'].includes(r.kind) && (!d.now || (r.visit?.calledAt || '') > (d.now.visit?.calledAt || ''))) d.now = r;
      if (['waiting', 'help'].includes(r.kind)) d.waiting += 1;
      if (['waiting', 'help', 'coming'].includes(r.kind)) d.left += 1;
      map.set(r.provider.id, d);
    }
    const order = (id) => { const i = (settings?.providers || []).findIndex((p) => p.id === id); return i < 0 ? 99 : i; };
    return [...map.values()].filter((d) => d.now || d.left).sort((x, y) => order(x.provider.id) - order(y.provider.id) || x.provider.name.localeCompare(y.provider.name));
  }, [rows, settings]);

  const act = async (id, fn, okText) => {
    setBusyId(id);
    try { const out = await fn(); if (okText) toast(okText); await load(); return out; }
    catch (e) { toast(e.message || t('error'), 'error'); return undefined; }
    finally { setBusyId(null); }
  };
  const arrive = async (row) => {
    const v = await act(row.appointment.id, () => post(`/api/arrivals/${row.appointment.id}/arrive`));
    if (v?.token) { const name = row.patient?.firstName || ''; setToken({ token: v.token, name }); say(t('tokenGiven', { name, token: spellToken(v.token) })); }
    return v;
  };
  const announce = (tokenNo, doctorName) => say(t('callAnnounce', { token: spellToken(tokenNo), doctor: doctorName || t('doctor') }));
  const callIn = async (r) => { const v = await act(r.appointment.id, () => patch(`/api/arrivals/visits/${r.visit.id}`, { status: 'called' })); if (v) announce(r.visit.token, r.provider?.name); };
  const callNext = async (d) => {
    const out = await act(`doc:${d.provider.id}`, () => post('/api/arrivals/call-next', { providerId: d.provider.id, locationId: branch || undefined }));
    if (out?.called) announce(out.called.token, d.provider.name); else if (out) toast(t('noOneWaiting'));
  };
  const finish = (r) => act(r.appointment.id, () => patch(`/api/arrivals/visits/${r.visit.id}`, { status: 'done' }));
  const secondary = (r) => {
    if (r.kind === 'help') return { label: t('btnCall'), icon: IconSpeakerphone, run: () => callIn(r) };
    if (r.kind === 'called') return { label: t('btnFinished'), icon: IconCheck, run: () => finish(r) };
    return null;
  };
  const primary = (r) => {
    const v = r.visit;
    if (r.kind === 'coming') return { label: t('btnArrived'), icon: IconUserCheck, run: () => arrive(r) };
    if (r.kind === 'help') return { label: t('btnReady'), icon: IconCheck, run: () => act(r.appointment.id, () => patch(`/api/arrivals/visits/${v.id}`, v.helpRequested ? { resolveHelp: true, status: 'ready' } : { status: 'ready' })) };
    if (r.kind === 'waiting') return { label: t('btnCall'), icon: IconSpeakerphone, run: () => callIn(r) };
    if (r.kind === 'called') return { label: t('callAgain'), icon: IconSpeakerphone, soft: true, run: () => announce(v.token, r.provider?.name) };
    if (r.kind === 'doctor') return { label: t('btnFinished'), icon: IconCheck, soft: true, run: () => finish(r) };
    if (r.kind === 'pay') return { label: `${t('btnPay')} ${fmtMoney(r.appointment.fee)}`, icon: IconCash, run: () => setSheet({ job: 'pay', row: r }) };
    if (r.kind === 'paid') return { label: t('btnReceipt'), icon: IconBrandWhatsapp, soft: true, run: () => act(r.appointment.id, () => post(`/api/arrivals/${r.appointment.id}/receipt/send`), t('receiptSent')) };
    return null;
  };
  const sayRow = (r) => {
    const parts = [fullName(r.patient), t(KIND[r.kind].word)];
    if (r.provider?.name) parts.push(r.provider.name);
    if (r.visit?.token) parts.push(`${t('token')} ${spellToken(r.visit.token)}`);
    if (r.kind === 'coming') parts.push(`${t('at')} ${fmtTime(r.appointment.start)}`);
    if (r.kind === 'pay') parts.push(fmtMoney(r.appointment.fee));
    say(parts.join('. '));
  };

  const jobs = [
    { id: 'arrive', icon: IconUserCheck, label: t('jobArrive'), n: count('coming'), tone: 'blue' },
    { id: 'book', icon: IconCalendarPlus, label: t('jobBook'), n: null, tone: 'teal' },
    { id: 'pay', icon: IconCash, label: t('jobPay'), n: payRows.length, tone: 'violet' },
    { id: 'call', icon: IconPhoneCall, label: t('jobCall'), n: callbacks.length + chats, tone: 'warn' },
  ];
  const sheetProps = { t, say, lang, rows, settings, branch, toast, reload: load, close: () => setSheet(null) };

  return (
    <div className="sd" lang={lang}>
      <header className="sd-head">
        <div className="sd-brand"><div className="brand-mark"><Logo size={28} /></div><div><div className="sd-clinic">{settings?.practice?.name || me?.tenant?.name}</div><div className="sd-clock">{t('today')} · {fmtTime(clock.toISOString())}</div></div></div>
        <div className="sd-head-tools">
          <div className="sd-langs" role="group" aria-label="Language">
            {DESK_LANGS.map((l) => <button key={l.code} className={lang === l.code ? 'on' : ''} aria-pressed={lang === l.code} onClick={() => pickLang(l.code)} title={l.label}>{l.label}</button>)}
          </div>
          <InstallApp kind="desk" lang={lang} />
          <button className="sd-tool" onClick={() => onFull()}><IconLayoutGrid size={20} /><span>{t('fullView')}</span></button>
          {onLogout && <button className="sd-tool icon" onClick={onLogout} aria-label="Log out" title="Log out"><IconLogout size={20} /></button>}
        </div>
      </header>

      <section className="sd-jobs">
        {jobs.map((j) => (
          <button key={j.id} className={`sd-job tone-${j.tone}`} onClick={() => setSheet({ job: j.id })}>
            <j.icon size={44} stroke={1.6} />
            <span className="sd-job-label">{j.label}</span>
            {j.n > 0 && <span className="sd-job-n">{j.n}</span>}
          </button>
        ))}
      </section>

      {doctors.length > 0 && (
        <section className="sd-docs" aria-label={t('doctorsToday')}>
          {doctors.map((d) => (
            <div key={d.provider.id} className="sd-doc-card" style={{ '--dc': docColor(d.provider.id) }}>
              <div className="sd-doc-name"><IconStethoscope size={20} />{d.provider.name}</div>
              <div className="sd-doc-now">
                {d.now ? <><span className="sd-doc-k">{t('nowWith')}</span><b>{d.now.visit?.token}</b><span className="sd-doc-who">{d.now.patient?.firstName}</span></> : <span className="sd-doc-k">{t('nobodyIn')}</span>}
              </div>
              <div className="sd-doc-foot">
                <span className={`sd-doc-wait ${d.waiting ? 'on' : ''}`}><IconHourglass size={16} />{d.waiting ? t('waitingN', { n: d.waiting }) : t('noOneWaiting')}</span>
                <button className="sd-btn" disabled={!d.waiting || busyId === `doc:${d.provider.id}`} onClick={() => callNext(d)}><IconPlayerPlay size={20} />{t('callNext')}</button>
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="sd-list">
        <div className="sd-list-head"><h2>{t('nowList')} <span>{rows.filter((r) => !['done', 'paid', 'noshow'].includes(r.kind)).length}</span></h2>{canSpeak() && <SpeakBtn t={t} onClick={() => say(`${t('nowList')}. ${rows.filter((r) => r.kind !== 'done' && r.kind !== 'paid').slice(0, 6).map((r) => `${fullName(r.patient)}, ${t(KIND[r.kind].word)}`).join('. ')}`)} />}</div>
        {!data && <div className="sd-empty"><div className="spin" /></div>}
        {data && rows.length === 0 && <div className="sd-empty">{t('nothingNow')}</div>}
        <div className="sd-cards">
          {rows.map((r) => {
            const K = KIND[r.kind]; const p = primary(r); const p2 = secondary(r); const v = r.visit;
            return (
              <div key={r.appointment.id} className={`sd-card tone-${K.tone} ${['done', 'paid', 'noshow'].includes(r.kind) ? 'quiet' : ''}`}>
                <div className="sd-token">{v?.token || fmtTime(r.appointment.start)}</div>
                <div className="sd-card-main">
                  <div className="sd-name">{fullName(r.patient)}</div>
                  {r.provider?.name && <div className="sd-doc-chip" style={{ '--dc': docColor(r.provider.id) }}><IconStethoscope size={17} />{r.provider.name}</div>}
                  <div className="sd-state"><K.icon size={20} />{t(K.word)}{r.kind === 'waiting' && v?.arrivedAt ? <em>{waitText(t, minutesSince(v.arrivedAt))}</em> : null}</div>
                  <div className="sd-meta">
                    {v?.token && <span><IconClock size={15} />{fmtTime(r.appointment.start)}</span>}
                    {r.missing?.length > 0 && !['done', 'paid', 'noshow', 'doctor', 'called'].includes(r.kind) && <span className="warn"><IconFileAlert size={15} />{t('formsPending')}</span>}
                  </div>
                </div>
                <div className="sd-card-act">
                  {canSpeak() && <SpeakBtn t={t} small onClick={() => sayRow(r)} />}
                  {p2 && <button className="sd-btn soft" disabled={busyId === r.appointment.id} onClick={p2.run}><p2.icon size={22} />{p2.label}</button>}
                  {p && <button className={`sd-btn ${p.soft ? 'soft' : ''}`} disabled={busyId === r.appointment.id} onClick={p.run}><p.icon size={22} />{p.label}</button>}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {sheet?.job === 'arrive' && <ArriveSheet {...sheetProps} onArrive={async (row) => { const v = await arrive(row); if (v) setSheet(null); }} onBook={(patient) => setSheet({ job: 'book', patient, day: todayKey() })} />}
      {sheet?.job === 'book' && <BookSheet {...sheetProps} preset={sheet} onArrive={async (row) => { const v = await arrive(row); if (v) setSheet(null); }} />}
      {sheet?.job === 'pay' && <PaySheet {...sheetProps} payRows={payRows} preset={sheet.row} />}
      {sheet?.job === 'call' && <CallSheet {...sheetProps} callbacks={callbacks} chats={chats} onMessages={() => onFull('#/inbox')} />}
      {token && <TokenPop token={token} t={t} say={say} onClose={() => setToken(null)} />}
    </div>
  );
}

const waitText = (t, n) => (n >= 120 ? t('waitingHours', { n: Math.floor(n / 60) }) : t('waitingFor', { n }));

/** "A07" is read as "A 0 7" so the patient hears each character. */
const spellToken = (tk) => String(tk).split('').join(' ');

function SpeakBtn({ t, onClick, small }) {
  return <button className={`sd-speak ${small ? 'small' : ''}`} onClick={onClick} aria-label={t('listen')} title={t('listen')}><IconVolume size={small ? 20 : 22} />{!small && <span>{t('listen')}</span>}</button>;
}

function Sheet({ title, t, say, onBack, children, foot }) {
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') onBack(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onBack]);
  return (
    <div className="sd-sheet" role="dialog" aria-modal="true" aria-label={title}>
      <div className="sd-sheet-head">
        <button className="sd-back" onClick={onBack}><IconArrowLeft size={24} />{t('back')}</button>
        <h2>{title}</h2>
        {canSpeak() ? <SpeakBtn t={t} onClick={() => say(title)} /> : <span />}
      </div>
      <div className="sd-sheet-body">{children}</div>
      {foot && <div className="sd-sheet-foot">{foot}</div>}
    </div>
  );
}

function Keypad({ value, onChange, max = 10 }) {
  const press = (k) => { if (k === 'del') onChange(value.slice(0, -1)); else if (k === 'clr') onChange(''); else if (value.length < max) onChange(value + k); };
  return (
    <div className="sd-keypad">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clr', '0', 'del'].map((k) => (
        <button key={k} className={k.length > 1 ? 'fn' : ''} onClick={() => press(k)} aria-label={k === 'del' ? 'Delete' : k === 'clr' ? 'Clear' : k}>
          {k === 'del' ? <IconBackspace size={28} /> : k === 'clr' ? 'C' : k}
        </button>
      ))}
    </div>
  );
}

function PhoneBox({ t, value, onChange }) {
  return (
    <div className="sd-phonebox">
      <label className="sd-label"><IconPhone size={20} />{t('typePhone')}</label>
      <input className="sd-phone" inputMode="numeric" autoComplete="off" value={fmtPhone(value) || value} onChange={(e) => onChange(digits(e.target.value).slice(-10))} placeholder="98450 12345" aria-label={t('typePhone')} />
      <div className="sd-hint">{t('typePhoneHint')}</div>
    </div>
  );
}

/** Search people by mobile number: today's appointments first, then everyone on file. */
function usePatientSearch(typed) {
  const [found, setFound] = useState([]);
  useEffect(() => {
    if (typed.length < 4) { setFound([]); return undefined; }
    let alive = true;
    const h = setTimeout(() => get(`/api/patients?q=${encodeURIComponent(typed)}`).then((list) => alive && setFound(list.slice(0, 8))).catch(() => {}), 200);
    return () => { alive = false; clearTimeout(h); };
  }, [typed]);
  return found;
}

function ArriveSheet({ t, say, rows, close, onArrive, onBook }) {
  const [typed, setTyped] = useState('');
  const found = usePatientSearch(typed);
  const today = rows.filter((r) => r.kind === 'coming');
  const todayHits = typed.length >= 3 ? today.filter((r) => phoneMatch(r.patient?.phone, typed)) : today;
  const others = found.filter((p) => !rows.some((r) => r.patient?.id === p.id && r.kind === 'coming'));
  return (
    <Sheet title={t('jobArrive')} t={t} say={say} onBack={close}>
      <div className="sd-split">
        <div className="sd-split-l"><PhoneBox t={t} value={typed} onChange={setTyped} /><Keypad value={typed} onChange={setTyped} /></div>
        <div className="sd-split-r">
          {todayHits.map((r) => (
            <div className="sd-pick" key={r.appointment.id}>
              <div className="grow"><div className="sd-name">{fullName(r.patient)}</div><div className="sd-meta"><span><IconClock size={15} />{fmtTime(r.appointment.start)}</span><span><IconPhone size={15} />{fmtPhone(r.patient?.phone)}</span>{r.provider?.name && <span><IconStethoscope size={15} />{r.provider.name}</span>}</div></div>
              <button className="sd-btn big" onClick={() => onArrive(r)}><IconUserCheck size={24} />{t('btnArrived')}</button>
            </div>
          ))}
          {others.map((p) => (
            <div className="sd-pick muted" key={p.id}>
              <div className="grow"><div className="sd-name">{fullName(p)}</div><div className="sd-meta"><span><IconPhone size={15} />{fmtPhone(p.phone)}</span><span className="warn"><IconCalendarX size={15} />{t('noApptToday')}</span></div></div>
              <button className="sd-btn soft big" onClick={() => onBook(p)}><IconCalendarPlus size={24} />{t('bookNow')}</button>
            </div>
          ))}
          {typed.length >= 4 && !todayHits.length && !others.length && (
            <div className="sd-empty col"><div>{t('noMatch')}</div><button className="sd-btn big" onClick={() => onBook({ newPhone: typed })}><IconUserPlus size={24} />{t('newPatient')}</button></div>
          )}
          {typed.length < 3 && !today.length && <div className="sd-empty">{t('nobodyDue')}</div>}
          {typed.length < 4 && <button className="sd-btn soft big block" onClick={() => onBook(null)}><IconUserPlus size={24} />{t('walkIn')}</button>}
        </div>
      </div>
    </Sheet>
  );
}

const inSentence = (label, lang) => (lang === 'en' && /^(Today|Tomorrow)$/.test(label) ? label.toLowerCase() : label);
function dayLabel(t, key, lang) {
  const today = todayKey();
  if (key === today) return t('today');
  if (key === addDaysKey(today, 1)) return t('tomorrow');
  const loc = lang === 'hi' ? 'hi-IN' : lang === 'kn' ? 'kn-IN' : getLocale().dateLocale;
  return new Date(key + 'T12:00:00').toLocaleDateString(loc, { weekday: 'short', day: 'numeric', month: 'short' });
}

function BookSheet({ t, say, lang, settings, branch, toast, reload, close, preset, onArrive }) {
  const presetPatient = preset?.patient && !preset.patient.newPhone ? preset.patient : null; // null patient = walk-in: find or add them first
  const [step, setStep] = useState(presetPatient ? 'what' : (preset?.patient?.newPhone ? 'new' : 'who'));
  const [patient, setPatient] = useState(presetPatient);
  const [typed, setTyped] = useState('');
  const found = usePatientSearch(typed);
  const [np, setNp] = useState({ firstName: '', lastName: '', phone: preset?.patient?.newPhone || '', gender: '' });
  const [vt, setVt] = useState(null);
  const [day, setDay] = useState(preset?.day || todayKey());
  const [slots, setSlots] = useState(null);
  const [doc, setDoc] = useState('');
  const [slot, setSlot] = useState(null);
  const [booked, setBooked] = useState(null);
  const [busy, setBusy] = useState(false);
  const visitTypes = settings?.visitTypes || [];
  const days = Array.from({ length: 7 }, (_, i) => addDaysKey(todayKey(), i));

  useEffect(() => {
    if (step !== 'time' || !vt) return undefined;
    let alive = true; setSlots(null); setSlot(null);
    get(`/api/availability?date=${day}&visitTypeId=${vt.id}${branch ? `&locationId=${encodeURIComponent(branch)}` : ''}`).then((s) => alive && setSlots(s)).catch(() => alive && setSlots([]));
    return () => { alive = false; };
  }, [step, day, vt, branch]);

  const saveNew = async () => {
    setBusy(true);
    try { const p = await post('/api/patients', { ...np, phone: np.phone, gender: np.gender || undefined }); setPatient(p); setStep('what'); }
    catch (e) { toast(e.message || t('error'), 'error'); }
    finally { setBusy(false); }
  };
  const book = async () => {
    setBusy(true);
    try {
      const a = await post('/api/appointments', { patientId: patient.id, visitTypeId: vt.id, providerId: slot.providerId, locationId: slot.locationId, start: slot.start, source: 'staff' });
      setBooked(a); setStep('done'); reload();
      say(t('bookedMsg', { name: patient.firstName, when: `${inSentence(dayLabel(t, day, lang), lang)}, ${fmtTime(slot.start)}` }));
    } catch (e) { toast(e.message || t('error'), 'error'); }
    finally { setBusy(false); }
  };

  const titles = { who: t('who'), new: t('newPatient'), what: t('whatFor'), day: t('whichDay'), time: t('whichTime'), check: t('check'), done: t('booked') };
  const back = () => ({ who: close, new: () => setStep('who'), what: () => (presetPatient ? close() : setStep('who')), day: () => setStep('what'), time: () => setStep('day'), check: () => setStep('time'), done: close }[step])();
  const docs = [...new Map((slots || []).map((s) => [s.providerId, s.providerName])).entries()];
  const shown = (slots || []).filter((s) => !doc || s.providerId === doc);
  const byTime = [...new Map(shown.map((s) => [s.start, s])).values()];
  const part = (s) => { const m = minutesOfDay(s.start); return m < 12 * 60 ? 'morning' : m < 16 * 60 ? 'afternoon' : 'evening'; };
  const PART_ICON = { morning: IconSunrise, afternoon: IconSun, evening: IconSunset };
  const newOk = np.firstName.trim() && np.lastName.trim() && digits(np.phone).length >= 10;

  return (
    <Sheet title={titles[step]} t={t} say={say} onBack={back}>
      {patient && step !== 'who' && step !== 'new' && step !== 'done' && <div className="sd-chosen"><IconUserCheck size={20} />{fullName(patient)}{vt && step !== 'what' && <><span>·</span>{vt.name}</>}{step === 'time' || step === 'check' ? <><span>·</span>{dayLabel(t, day, lang)}</> : null}</div>}

      {step === 'who' && (
        <div className="sd-split">
          <div className="sd-split-l"><PhoneBox t={t} value={typed} onChange={setTyped} /><Keypad value={typed} onChange={setTyped} /></div>
          <div className="sd-split-r">
            {found.map((p) => <button key={p.id} className="sd-pick as-btn" onClick={() => { setPatient(p); setStep('what'); }}><div className="grow"><div className="sd-name">{fullName(p)}</div><div className="sd-meta"><span><IconPhone size={15} />{fmtPhone(p.phone)}</span>{p.upcoming && <span><IconCalendarPlus size={15} />{fmtTime(p.upcoming.start)}</span>}</div></div><IconCheck size={26} /></button>)}
            {typed.length >= 4 && !found.length && <div className="sd-empty">{t('noMatch')}</div>}
            <button className="sd-btn soft big block" onClick={() => { setNp((x) => ({ ...x, phone: typed.length >= 10 ? typed : x.phone })); setStep('new'); }}><IconUserPlus size={24} />{t('newPatient')}</button>
          </div>
        </div>
      )}

      {step === 'new' && (
        <div className="sd-form">
          <label className="sd-label">{t('firstName')}<input className="sd-input" value={np.firstName} onChange={(e) => setNp({ ...np, firstName: e.target.value })} autoFocus /></label>
          <label className="sd-label">{t('lastName')}<input className="sd-input" value={np.lastName} onChange={(e) => setNp({ ...np, lastName: e.target.value })} /></label>
          <label className="sd-label">{t('mobile')}<input className="sd-input" inputMode="numeric" value={np.phone} onChange={(e) => setNp({ ...np, phone: digits(e.target.value).slice(-10) })} placeholder="98450 12345" /></label>
          <div className="sd-label">{t('gender')}</div>
          <div className="sd-choices three">{[['male', t('male')], ['female', t('female')], ['other', t('other')]].map(([k, l]) => <button key={k} className={`sd-choice ${np.gender === k ? 'on' : ''}`} onClick={() => setNp({ ...np, gender: np.gender === k ? '' : k })}>{l}</button>)}</div>
          <button className="sd-btn big block" disabled={!newOk || busy} onClick={saveNew}><IconCheck size={24} />{t('save')}</button>
        </div>
      )}

      {step === 'what' && (
        <div className="sd-choices">
          {visitTypes.map((v) => <button key={v.id} className={`sd-choice tall ${vt?.id === v.id ? 'on' : ''}`} onClick={() => { setVt(v); setStep('day'); }}><span className="sd-choice-main">{v.name}</span><span className="sd-choice-sub"><IconClock size={15} />{v.durationMin} {t('minutes')}{v.fee ? <> · {fmtMoney(v.fee)}</> : null}</span></button>)}
        </div>
      )}

      {step === 'day' && (
        <div className="sd-choices">
          {days.map((d) => <button key={d} className={`sd-choice tall ${day === d ? 'on' : ''}`} onClick={() => { setDay(d); setDoc(''); setStep('time'); }}><span className="sd-choice-main">{dayLabel(t, d, lang)}</span>{d !== todayKey() && d !== addDaysKey(todayKey(), 1) ? null : <span className="sd-choice-sub">{new Date(d + 'T12:00:00').toLocaleDateString(getLocale().dateLocale, { day: 'numeric', month: 'short' })}</span>}</button>)}
        </div>
      )}

      {step === 'time' && (
        <div className="col gap-12">
          {docs.length > 1 && <div className="sd-chips"><button className={!doc ? 'on' : ''} onClick={() => setDoc('')}>{t('anyDoctor')}</button>{docs.map(([id, name]) => <button key={id} className={doc === id ? 'on' : ''} onClick={() => setDoc(id)}>{name}</button>)}</div>}
          {slots === null && <div className="sd-empty"><div className="spin" /></div>}
          {slots && !byTime.length && <div className="sd-empty col"><IconCalendarX size={36} /><div>{t('noSlots')}</div><button className="sd-btn soft big" onClick={() => setStep('day')}>{t('whichDay')}</button></div>}
          {['morning', 'afternoon', 'evening'].map((k) => { const list = byTime.filter((s) => part(s) === k); if (!list.length) return null; const I = PART_ICON[k]; return (
            <div key={k}>
              <div className="sd-part"><I size={20} />{t(k)}</div>
              <div className="sd-times">{list.map((s) => <button key={s.start} className={slot?.start === s.start ? 'on' : ''} onClick={() => { setSlot(s); setStep('check'); }}>{fmtTime(s.start)}</button>)}</div>
            </div>
          ); })}
        </div>
      )}

      {step === 'check' && slot && (
        <div className="sd-confirm">
          <div className="sd-confirm-row"><IconUserCheck size={26} /><div><div className="sd-k">{t('name')}</div><div className="sd-v">{fullName(patient)}</div></div></div>
          <div className="sd-confirm-row"><IconStethoscope size={26} /><div><div className="sd-k">{t('whatFor')}</div><div className="sd-v">{vt.name}{vt.fee ? ` · ${fmtMoney(vt.fee)}` : ''}</div></div></div>
          <div className="sd-confirm-row"><IconClock size={26} /><div><div className="sd-k">{t('whichTime')}</div><div className="sd-v">{dayLabel(t, day, lang)}, {fmtTime(slot.start)}</div></div></div>
          <div className="sd-confirm-row"><IconStethoscope size={26} /><div><div className="sd-k">{t('doctor')}</div><div className="sd-v">{slot.providerName}</div></div></div>
          <button className="sd-btn big block" disabled={busy} onClick={book}><IconCalendarPlus size={24} />{t('book')}</button>
        </div>
      )}

      {step === 'done' && booked && (
        <div className="sd-success">
          <IconCircleCheck size={84} stroke={1.4} />
          <div className="sd-success-title">{t('bookedMsg', { name: patient.firstName, when: `${inSentence(dayLabel(t, day, lang), lang)}, ${fmtTime(booked.start)}` })}</div>
          <div className="sd-hint"><IconBrandWhatsapp size={18} /> {t('whatsappSent')}</div>
          <div className="row gap-12 wrap center">
            {day === todayKey() && <button className="sd-btn big" onClick={() => onArrive({ appointment: booked, patient })}><IconUserCheck size={24} />{t('cameNow')}</button>}
            <button className="sd-btn soft big" onClick={close}>{t('done')}</button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

function PaySheet({ t, say, settings, toast, reload, close, payRows, preset }) {
  const [row, setRow] = useState(preset || null);
  const [amount, setAmount] = useState(String(preset?.appointment.fee || ''));
  const [editing, setEditing] = useState(false);
  const [mode, setMode] = useState(null);
  const [paidRow, setPaidRow] = useState(null);
  const [busy, setBusy] = useState(false);
  const modes = settings?.paymentModes?.length ? settings.paymentModes : ['UPI', 'Cash', 'Card'];
  const modeWord = (m) => (MODE_WORD[m] ? t(MODE_WORD[m]) : m);
  const pick = (r) => { setRow(r); setAmount(String(r.appointment.fee || '')); setMode(null); setEditing(false); };
  const save = async () => {
    setBusy(true);
    try {
      await post(`/api/arrivals/${row.appointment.id}/payment`, { amount: Number(amount) || 0, mode });
      setPaidRow(row); setRow(null); reload();
      say(t('gotMoney', { amount: fmtMoney(Number(amount)), mode: modeWord(mode) }));
    } catch (e) { toast(e.message || t('error'), 'error'); }
    finally { setBusy(false); }
  };
  const sendBill = async () => {
    setBusy(true);
    try { await post(`/api/arrivals/${paidRow.appointment.id}/receipt/send`); toast(t('receiptSent')); close(); }
    catch (e) { toast(e.message || t('error'), 'error'); }
    finally { setBusy(false); }
  };
  const title = paidRow ? t('paid') : row ? t('jobPay') : t('payWho');
  return (
    <Sheet title={title} t={t} say={say} onBack={() => (row && !preset ? setRow(null) : close())}>
      {paidRow && (
        <div className="sd-success">
          <IconCircleCheck size={84} stroke={1.4} />
          <div className="sd-success-title">{t('gotMoney', { amount: fmtMoney(Number(amount)), mode: modeWord(mode) })}</div>
          <div className="sd-hint">{fullName(paidRow.patient)}</div>
          <div className="row gap-12 wrap center">
            <button className="sd-btn big" disabled={busy} onClick={sendBill}><IconBrandWhatsapp size={24} />{t('sendReceipt')}</button>
            <button className="sd-btn soft big" onClick={close}>{t('done')}</button>
          </div>
        </div>
      )}
      {!paidRow && !row && (
        <div className="col gap-12">
          {payRows.map((r) => <button key={r.appointment.id} className="sd-pick as-btn" onClick={() => pick(r)}><div className="sd-token small">{r.visit?.token || ''}</div><div className="grow"><div className="sd-name">{fullName(r.patient)}</div><div className="sd-meta"><span><IconStethoscope size={15} />{r.visitType?.name}</span></div></div><div className="sd-amount">{fmtMoney(r.appointment.fee)}</div></button>)}
          {!payRows.length && <div className="sd-empty col"><IconCircleCheck size={40} /><div>{t('nothingToCollect')}</div></div>}
        </div>
      )}
      {!paidRow && row && (
        <div className="sd-pay">
          <div className="sd-pay-who">{fullName(row.patient)}{row.visit?.token ? <span className="sd-token small">{row.visit.token}</span> : null}</div>
          <div className="sd-pay-amount">{fmtMoney(Number(amount) || 0)}</div>
          {!editing ? <button className="sd-link" onClick={() => setEditing(true)}><IconPencil size={18} />{t('changeAmount')}</button> : <div className="sd-pay-edit"><Keypad value={amount} onChange={setAmount} max={7} /><button className="sd-btn soft" onClick={() => setEditing(false)}><IconCheck size={20} />{t('done')}</button></div>}
          <div className="sd-label center">{t('howPay')}</div>
          <div className="sd-choices">{modes.map((m) => <button key={m} className={`sd-choice tall ${mode === m ? 'on' : ''}`} onClick={() => setMode(m)}><span className="sd-choice-main">{modeWord(m)}</span>{modeWord(m) !== m && <span className="sd-choice-sub">{m}</span>}</button>)}</div>
          <button className="sd-btn big block good" disabled={!mode || busy || !(Number(amount) >= 0)} onClick={save}><IconReceipt size={24} />{mode ? t('gotMoney', { amount: fmtMoney(Number(amount) || 0), mode: modeWord(mode) }) : t('howPay')}</button>
        </div>
      )}
    </Sheet>
  );
}

const CB_ICON = { missed_call: IconPhoneOff, after_hours: IconMoon, no_show: IconCalendarX, lab_case: IconCalendarX };
function CallSheet({ t, say, callbacks, chats, toast, reload, close, onMessages }) {
  const [busy, setBusy] = useState(null);
  const run = async (id, fn) => { setBusy(id); try { await fn(); await reload(); } catch (e) { toast(e.message || t('error'), 'error'); } finally { setBusy(null); } };
  const list = [...callbacks].sort((a, b) => (a.priority === 'high' ? 0 : 1) - (b.priority === 'high' ? 0 : 1) || a.createdAt.localeCompare(b.createdAt));
  return (
    <Sheet title={t('callList')} t={t} say={say} onBack={close}>
      {chats > 0 && <button className="sd-pick as-btn tone-violet" onClick={onMessages}><IconMessages size={30} /><div className="grow sd-name">{t('messagesWaiting', { n: chats })}</div><span className="sd-btn soft">{t('openMessages')}</span></button>}
      <div className="col gap-12">
        {list.map((c) => { const I = CB_ICON[c.source] || IconPhoneCall; const phone = c.contactPhone || c.patient?.phone; return (
          <div key={c.id} className={`sd-pick ${c.priority === 'high' ? 'urgent' : ''}`}>
            <I size={30} className="sd-cb-icon" />
            <div className="grow">
              <div className="sd-name">{c.contactName || fullName(c.patient) || fmtPhone(phone)}</div>
              <div className="sd-meta"><span><IconPhone size={15} />{fmtPhone(phone)}</span>{c.attempts?.length > 0 && <span>{t('tries', { n: c.attempts.length })}</span>}</div>
              {c.reason && <div className="sd-reason">{c.reason}</div>}
            </div>
            <div className="sd-cb-acts">
              {phone && <a className="sd-btn big" href={`tel:${digits(phone)}`}><IconPhone size={24} />{t('callNow')}</a>}
              <div className="row gap-8">
                <button className="sd-btn soft" disabled={busy === c.id} onClick={() => run(c.id, () => post(`/api/callbacks/${c.id}/done`, { note: '' }))}><IconCheck size={20} />{t('talked')}</button>
                <button className="sd-btn soft" disabled={busy === c.id} onClick={() => run(c.id, () => post(`/api/callbacks/${c.id}/attempt`, { outcome: 'no answer', note: '' }))}><IconPhoneOff size={20} />{t('noAnswer')}</button>
              </div>
            </div>
          </div>
        ); })}
        {!list.length && <div className="sd-empty col"><IconCircleCheck size={40} /><div>{t('noCalls')}</div></div>}
      </div>
    </Sheet>
  );
}

function TokenPop({ token, t, say, onClose }) {
  useEffect(() => { const h = setTimeout(onClose, 12000); return () => clearTimeout(h); }, []); // eslint-disable-line
  return (
    <div className="sd-tokenpop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="sd-tokenpop-card" onClick={(e) => e.stopPropagation()}>
        <IconCircleCheck size={56} stroke={1.4} />
        <div className="sd-tokenpop-name">{token.name}</div>
        <div className="sd-k">{t('token')}</div>
        <div className="sd-tokenpop-token">{token.token}</div>
        <div className="row gap-12 center">
          {canSpeak() && <SpeakBtn t={t} onClick={() => say(t('tokenGiven', { name: token.name, token: spellToken(token.token) }))} />}
          <button className="sd-btn big" onClick={onClose}><IconCheck size={24} />{t('done')}</button>
        </div>
      </div>
    </div>
  );
}
