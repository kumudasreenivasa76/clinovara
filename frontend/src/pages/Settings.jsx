import React, { useEffect, useState } from 'react';
import { IconPlus, IconTrash, IconDownload, IconUpload, IconRefreshAlert, IconDeviceFloppy, IconKey, IconWebhook, IconPlugConnected, IconCopy, IconSend, IconLock, IconPhoneCall, IconLanguage, IconPlayerPlay } from '@tabler/icons-react';
import { get, put, post, patch, del, downloadFile } from '../lib/api.js';
import { TeamInvites } from './Onboarding.jsx';
import { Card, Body, Field, useAction, Seg, Pill, Empty, useToast } from '../components/ui.jsx';
import { ago } from '../lib/format.js';
import { CUR, DIAL, u, IS_US } from '../lib/region.js';

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DAY_LABEL = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

export default function Settings({ hash, me, session }) {
  const [s, setS] = useState(null);
  const [est, setEst] = useState(null);
  useEffect(() => { get('/api/estimates/visit-types').then(setEst).catch(() => {}); }, []);
  const [tab, setTab] = useState(new URLSearchParams((hash || '').split('?')[1] || '').get('tab') || 'practice');
  // A link such as #/settings?tab=team must switch the tab even when Settings is already open.
  useEffect(() => { const t = new URLSearchParams((hash || '').split('?')[1] || '').get('tab'); if (t) setTab(t); }, [hash]);
  const [run, busy] = useAction();
  const load = () => get('/api/settings').then(setS);
  useEffect(() => { load(); }, []);
  if (!s) return <div className="skeleton" />;
  const save = () => run(async () => { const { integrations, tenant, ...rest } = s; void integrations; void tenant; const next = await put('/api/settings', rest); setS(next); }, 'Settings saved');
  const up = (patchObj) => setS({ ...s, ...patchObj });
  const list = (key, idx, p) => up({ [key]: s[key].map((x, i) => (i === idx ? { ...x, ...p } : x)) });
  const remove = (key, idx) => up({ [key]: s[key].filter((_, i) => i !== idx) });
  const Hours = ({ hours, onChange }) => DAYS.map((d) => { const h = hours[d]; return (
    <div className="row" key={d}><span className="small" style={{ width: 90 }}>{DAY_LABEL[d]}</span><label className="check small"><input type="checkbox" checked={!!h} onChange={(e) => onChange({ ...hours, [d]: e.target.checked ? ['09:00', '19:00'] : null })} />Open</label>{h && <><input className="input" type="time" style={{ width: 120 }} value={h[0]} onChange={(e) => onChange({ ...hours, [d]: [e.target.value, h[1]] })} /><span className="muted">to</span><input className="input" type="time" style={{ width: 120 }} value={h[1]} onChange={(e) => onChange({ ...hours, [d]: [h[0], e.target.value] })} /></>}</div>
  ); });

  return (
    <>
      <div className="page-head">
        <div><h1>Settings</h1><p>Everything the AI front desk is allowed to say and do, your branches and dentists, prices, schemes, languages, and integrations.</p></div>
        {!['integrations', 'data', 'team', 'account'].includes(tab) && <button className="btn primary" disabled={busy} onClick={save}><IconDeviceFloppy size={16} />Save changes</button>}
      </div>
      <Seg value={tab} onChange={setTab} options={[{ value: 'practice', label: 'Practice' }, { value: 'branches', label: 'Branches' }, { value: 'visits', label: 'Visit types & dentists' }, { value: 'procedures', label: 'Procedures & fees' }, { value: 'faqs', label: 'Approved FAQs' }, { value: 'payments', label: 'Payments & schemes' }, { value: 'languages', label: 'Languages & templates' }, { value: 'rules', label: 'Rules & kiosk' }, { value: 'assistant', label: 'Virtual assistant' }, { value: 'team', label: 'Team' }, { value: 'integrations', label: 'Integrations' }, { value: 'data', label: 'Data' }, { value: 'account', label: 'My account' }]} />
      <div className="mt-16">
        {tab === 'practice' && (
          <div className="grid two">
            <Card title="Practice"><Body className="col">
              <Field label="Name"><input className="input" value={s.practice.name} onChange={(e) => up({ practice: { ...s.practice, name: e.target.value } })} /></Field>
              <Field label="Tagline"><input className="input" value={s.practice.tagline || ''} onChange={(e) => up({ practice: { ...s.practice, tagline: e.target.value } })} /></Field>
              <Field label="Phone"><input className="input" value={s.practice.phone} onChange={(e) => up({ practice: { ...s.practice, phone: e.target.value } })} /></Field>
              <Field label="WhatsApp number"><input className="input" value={s.practice.whatsapp || ''} onChange={(e) => up({ practice: { ...s.practice, whatsapp: e.target.value } })} /></Field>
              <Field label="Email"><input className="input" value={s.practice.email} onChange={(e) => up({ practice: { ...s.practice, email: e.target.value } })} /></Field>
              <Field label="Registration number (state dental council / clinic licence)"><input className="input" value={s.practice.registrationNumber || ''} onChange={(e) => up({ practice: { ...s.practice, registrationNumber: e.target.value } })} /></Field>
              <Field label="Scheduling grid (minutes)"><input className="input" type="number" value={s.practice.slotMinutes} onChange={(e) => up({ practice: { ...s.practice, slotMinutes: Number(e.target.value) || 15 } })} /></Field>
            </Body></Card>
            <Card title="Booking rules (online website, AI and desk)"><Body className="col">
              {(() => { const b = { bufferMin: 0, minLeadHours: 0, maxAdvanceDays: 60, onlineBooking: true, showFees: true, ...(s.practice.booking || {}) }; const set = (k, v) => up({ practice: { ...s.practice, booking: { ...b, [k]: v } } }); return (<>
                <label className="check small"><input type="checkbox" checked={b.onlineBooking} onChange={(e) => set('onlineBooking', e.target.checked)} />Patients can book on the clinic website</label>
                <label className="check small"><input type="checkbox" checked={b.showFees} onChange={(e) => set('showFees', e.target.checked)} />Show fees on the website</label>
                <Field label="Gap between appointments (minutes)" hint="Cleaning/turnaround time kept free after each visit"><input className="input" type="number" min="0" style={{ width: 100 }} value={b.bufferMin} onChange={(e) => set('bufferMin', Number(e.target.value) || 0)} /></Field>
                <Field label="Earliest online booking (hours from now)"><input className="input" type="number" min="0" style={{ width: 100 }} value={b.minLeadHours} onChange={(e) => set('minLeadHours', Number(e.target.value) || 0)} /></Field>
                <Field label="Furthest online booking (days ahead)"><input className="input" type="number" min="1" style={{ width: 100 }} value={b.maxAdvanceDays} onChange={(e) => set('maxAdvanceDays', Number(e.target.value) || 60)} /></Field>
                <div className="tiny muted">Website link: <span className="mono">#/book?t=&lt;your clinic code&gt;</span> (also in the sidebar under Patient-facing). Gap and per-dentist timings also apply to desk and AI bookings.</div>
              </>); })()}
            </Body></Card>
            <Card title="Default hours (branches can override)"><Body className="col"><Hours hours={s.practice.hours} onChange={(h) => up({ practice: { ...s.practice, hours: h } })} /></Body></Card>
          </div>
        )}
        {tab === 'branches' && (
          <Card title="Branches" actions={<button className="btn sm" onClick={() => up({ locations: [...s.locations, { id: `loc_${Date.now().toString(36)}`, name: 'New branch', address: '', phone: '', hours: s.practice.hours, chairs: 2, kioskCode: `K${s.locations.length + 1}` }] })}><IconPlus size={14} />Add branch</button>}>
            <Body className="col gap-16">
              <div className="callout small">One clinic or a chain: each branch has its own hours, chairs, kiosk code and token series. Dentists can work at several branches; the schedule never double-books them across branches.</div>
              {s.locations.map((l, i) => (
                <div className="card soft" style={{ padding: 12 }} key={l.id}>
                  <div className="grid three">
                    <Field label="Name"><input className="input" value={l.name} onChange={(e) => list('locations', i, { name: e.target.value })} /></Field>
                    <Field label="Phone"><input className="input" value={l.phone || ''} onChange={(e) => list('locations', i, { phone: e.target.value })} /></Field>
                    <div className="row"><Field label="Chairs"><input className="input" type="number" style={{ width: 80 }} value={l.chairs || 1} onChange={(e) => list('locations', i, { chairs: Number(e.target.value) })} /></Field><Field label="Kiosk code" hint={`Open #/kiosk?code=${l.kioskCode || ''} on the kiosk`}><input className="input mono" style={{ width: 110 }} value={l.kioskCode || ''} onChange={(e) => list('locations', i, { kioskCode: e.target.value.toUpperCase() })} /></Field></div>
                  </div>
                  <Field label="Address"><input className="input" value={l.address || ''} onChange={(e) => list('locations', i, { address: e.target.value })} /></Field>
                  <Field label="ABDM HFR ID (optional)"><input className="input mono" value={l.hfrId || ''} onChange={(e) => list('locations', i, { hfrId: e.target.value })} /></Field>
                  <details className="mt-8"><summary className="small muted" style={{ cursor: 'pointer' }}>Hours for this branch</summary><div className="col mt-8"><Hours hours={l.hours || s.practice.hours} onChange={(h) => list('locations', i, { hours: h })} /></div></details>
                  <div className="row mt-8" style={{ justifyContent: 'flex-end' }}><button className="btn sm ghost" disabled={s.locations.length === 1} onClick={() => remove('locations', i)}><IconTrash size={14} />Remove</button></div>
                </div>
              ))}
            </Body>
          </Card>
        )}
        {tab === 'branches' && (
          <Card title="Holidays (clinic closed)" className="mt-16"><Body className="col">
            <div className="tag-list">{(s.holidays || []).map((h, i) => <span key={i} className="pill outline">{h.date} · {h.name}<button className="btn ghost icon sm" style={{ padding: 0, marginLeft: 4 }} onClick={() => remove('holidays', i)}><IconTrash size={11} /></button></span>)}</div>
            <HolidayRow onAdd={(h) => up({ holidays: [...(s.holidays || []), h].sort((a, b) => a.date.localeCompare(b.date)) })} />
          </Body></Card>
        )}
        {tab === 'visits' && (
          <div className="grid two">
            <Card title="Visit types" actions={<button className="btn sm" onClick={() => up({ visitTypes: [...s.visitTypes, { id: `vt_${Date.now().toString(36)}`, name: 'New visit type', durationMin: 30, providerRole: 'Dentist', fee: 0, keywords: [] }] })}><IconPlus size={14} />Add</button>}>
              <Body className="col gap-16">
                {s.visitTypes.map((v, i) => (
                  <div className="card soft" style={{ padding: 12 }} key={v.id}>
                    <div className="grid two">
                      <Field label="Name"><input className="input" value={v.name} onChange={(e) => list('visitTypes', i, { name: e.target.value })} /></Field>
                      <div className="row"><Field label="Minutes"><input className="input" type="number" style={{ width: 80 }} value={v.durationMin} onChange={(e) => list('visitTypes', i, { durationMin: Number(e.target.value) })} /></Field><Field label={`Fee (${s.locale?.currencySymbol || CUR})`}><input className="input" type="number" style={{ width: 100 }} value={v.fee || 0} onChange={(e) => list('visitTypes', i, { fee: Number(e.target.value) })} /></Field><Field label="Who"><select className="input" value={v.providerRole || ''} onChange={(e) => list('visitTypes', i, { providerRole: e.target.value })}><option value="">Any</option><option>Dentist</option><option>Hygienist</option></select></Field></div>
                    </div>
                    {(() => { const sug = est?.suggestions?.find((x) => x.visitTypeId === v.id); return sug ? <div className={`callout small ${Math.abs(sug.delta) >= 10 ? 'warn' : ''}`}><b>AI estimate: {sug.suggested} min</b> <span className="muted">({sug.confidence} confidence)</span> — {sug.basis} {sug.action}{Math.abs(sug.delta) >= 5 && <button className="btn sm" style={{ marginLeft: 8 }} onClick={() => list('visitTypes', i, { durationMin: sug.suggested })}>Use {sug.suggested} min</button>}</div> : null; })()}
                    <Field label={u('Words patients use (English and Spanish, comma separated)', 'Words patients use (English, Hindi, Kannada, Hinglish — comma separated)')} hint="The AI maps these to this visit type."><input className="input" value={v.keywords.join(', ')} onChange={(e) => list('visitTypes', i, { keywords: e.target.value.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean) })} /></Field>
                    <label className="check small mt-8"><input type="checkbox" checked={v.onlineBookable !== false} onChange={(e) => list('visitTypes', i, { onlineBookable: e.target.checked })} />Patients can book this on the website</label>
                    <div className="row mt-8" style={{ justifyContent: 'flex-end' }}><button className="btn sm ghost" onClick={() => remove('visitTypes', i)}><IconTrash size={14} />Remove</button></div>
                  </div>
                ))}
              </Body>
            </Card>
            <Card title="Dentists & hygienists" actions={<button className="btn sm" onClick={() => up({ providers: [...s.providers, { id: `prov_${Date.now().toString(36)}`, name: 'Dr. New', role: 'Dentist', specialty: '', qualifications: '', locationIds: [s.locations[0]?.id].filter(Boolean), consultationFee: 500 }] })}><IconPlus size={14} />Add</button>}>
              <Body className="col gap-16">
                {s.providers.map((p, i) => (
                  <div className="card soft" style={{ padding: 12 }} key={p.id}>
                    <div className="grid two">
                      <Field label="Name"><input className="input" value={p.name} onChange={(e) => list('providers', i, { name: e.target.value })} /></Field>
                      <Field label="Role"><select className="input" value={p.role} onChange={(e) => list('providers', i, { role: e.target.value })}><option>Dentist</option><option>Hygienist</option></select></Field>
                      <Field label="Specialty"><input className="input" value={p.specialty || ''} onChange={(e) => list('providers', i, { specialty: e.target.value })} placeholder="Endodontist, Orthodontist, Oral surgeon…" /></Field>
                      <Field label="Qualifications"><input className="input" value={p.qualifications || ''} onChange={(e) => list('providers', i, { qualifications: e.target.value })} placeholder="BDS, MDS" /></Field>
                      <Field label="Dentist's share of fees collected (%)" hint="Used for the Earnings tab; the rest is the clinic's"><input className="input" type="number" min="0" max="100" value={p.revenueSharePct ?? 100} onChange={(e) => list('providers', i, { revenueSharePct: Math.min(100, Math.max(0, Number(e.target.value))) })} /></Field>
                      <Field label={`Consultation fee (${s.locale?.currencySymbol || CUR})`}><input className="input" type="number" value={p.consultationFee || 0} onChange={(e) => list('providers', i, { consultationFee: Number(e.target.value) })} /></Field>
                      <Field label="Works at"><div className="row wrap gap-6">{s.locations.map((l) => <label key={l.id} className="check small"><input type="checkbox" checked={(p.locationIds || []).includes(l.id)} onChange={(e) => list('providers', i, { locationIds: e.target.checked ? [...(p.locationIds || []), l.id] : (p.locationIds || []).filter((x) => x !== l.id) })} />{l.name}</label>)}</div></Field>
                    </div>
                    <details className="mt-8"><summary className="small muted" style={{ cursor: 'pointer' }}>Working days &amp; appointment length for {p.name}</summary><div className="col mt-8">
                      <div className="tiny muted">Narrows the branch hours for this person. Leave a day unticked for a day off.</div>
                      <Hours hours={DAYS.reduce((o, d) => ({ ...o, [d]: p.hours ? (p.hours[d] ?? null) : (s.practice.hours[d] || null) }), {})} onChange={(h) => list('providers', i, { hours: h })} />
                      <div className="row"><Field label="Slot step (minutes)" hint="Blank = clinic grid"><input className="input" type="number" min="5" style={{ width: 90 }} value={p.slotMinutes || ''} onChange={(e) => list('providers', i, { slotMinutes: Number(e.target.value) || undefined })} /></Field>{p.hours && <button className="btn sm ghost" onClick={() => list('providers', i, { hours: undefined })}>Use branch hours</button>}</div>
                    </div></details>
                    <details className="mt-8"><summary className="small muted" style={{ cursor: 'pointer' }}>Fee per visit type for {p.name}</summary><div className="col mt-8">
                      <div className="tiny muted">Blank = use the visit type's fee (or the consultation fee when that is 0).</div>
                      {s.visitTypes.filter((v) => !v.providerRole || v.providerRole === p.role).map((v) => <div className="row" key={v.id}><span className="small" style={{ flex: 1 }}>{v.name} <span className="muted">({v.fee ? `${s.locale?.currencySymbol || CUR}${v.fee}` : 'consultation fee'})</span></span><input className="input" type="number" min="0" style={{ width: 110 }} placeholder="default" value={p.feeOverrides?.[v.id] ?? ''} onChange={(e) => { const fo = { ...(p.feeOverrides || {}) }; if (e.target.value === '') delete fo[v.id]; else fo[v.id] = Number(e.target.value); list('providers', i, { feeOverrides: fo }); }} /></div>)}
                    </div></details>
                    <div className="row mt-8" style={{ justifyContent: 'flex-end' }}><button className="btn sm ghost" onClick={() => remove('providers', i)}><IconTrash size={14} />Remove</button></div>
                  </div>
                ))}
              </Body>
            </Card>
          </div>
        )}
        {tab === 'procedures' && <ProceduresTab s={s} up={up} list={list} remove={remove} />}
        {tab === 'faqs' && (
          <Card title="Approved FAQs" actions={<button className="btn sm" onClick={() => up({ faqs: [...s.faqs, { id: `faq_${Date.now().toString(36)}`, question: '', answer: '', keywords: [] }] })}><IconPlus size={14} />Add FAQ</button>}>
            <Body className="col gap-16">
              <div className="callout small">The AI only answers with these. Anything clinical, about medicines, billing disputes, records, or complaints is handed to staff regardless of what is here. Trigger words can be in English, Hindi, Kannada or Hinglish.</div>
              {s.faqs.map((f, i) => (
                <div className="card soft" style={{ padding: 12 }} key={f.id}>
                  <Field label="Question"><input className="input" value={f.question} onChange={(e) => list('faqs', i, { question: e.target.value })} /></Field>
                  <Field label="Approved answer"><textarea className="input" value={f.answer} onChange={(e) => list('faqs', i, { answer: e.target.value })} /></Field>
                  <Field label="Trigger words (comma separated)"><input className="input" value={(f.keywords || []).join(', ')} onChange={(e) => list('faqs', i, { keywords: e.target.value.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean) })} /></Field>
                  <div className="row mt-8" style={{ justifyContent: 'flex-end' }}><button className="btn sm ghost" onClick={() => remove('faqs', i)}><IconTrash size={14} />Remove</button></div>
                </div>
              ))}
              <Field label="Extra words that always send a conversation to staff (comma separated)"><input className="input" value={s.escalationKeywords.join(', ')} onChange={(e) => up({ escalationKeywords: e.target.value.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean) })} /></Field>
            </Body>
          </Card>
        )}
        {tab === 'payments' && (
          <div className="grid two">
            <Card title="Payment modes"><Body className="col">
              <Field label="Modes offered at the desk (comma separated)"><input className="input" value={(s.paymentModes || []).join(', ')} onChange={(e) => up({ paymentModes: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} /></Field>
              <Field label="Currency symbol"><input className="input" style={{ width: 80 }} value={s.locale?.currencySymbol || CUR} onChange={(e) => up({ locale: { ...s.locale, currencySymbol: e.target.value } })} /></Field>
              <Field label="Receipt number prefix"><input className="input" style={{ width: 120 }} value={s.billing?.receiptPrefix ?? 'RCP'} onChange={(e) => up({ billing: { ...s.billing, receiptPrefix: e.target.value } })} /></Field>
              <Field label={u('Tax on receipts (% included in the amount; 0 = none shown; dental services are usually exempt)', 'GST on receipts (% included in the amount; 0 = none shown)')}><input className="input" type="number" min="0" max="28" style={{ width: 100 }} value={s.billing?.gstRate ?? 0} onChange={(e) => up({ billing: { ...s.billing, gstRate: e.target.value } })} /></Field>
              <Field label="Receipt footer"><input className="input" value={s.billing?.footer ?? ''} onChange={(e) => up({ billing: { ...s.billing, footer: e.target.value } })} /></Field>
              <div className="tiny muted">Receipts are numbered "{s.billing?.receiptPrefix || 'RCP'}/FY/0001" {u('per calendar year', 'per Indian financial year')} and never reused. Whether GST applies to your services is a question for your accountant — leave 0 if unsure.</div>
              <div className="tiny muted">Fees come from the visit type, or the dentist's consultation fee when the visit type has none. Procedures use the treatment-plan estimate.</div>
            </Body></Card>
            <Card title="Insurance & schemes accepted" actions={<button className="btn sm" onClick={() => up({ insuranceOptions: [...(s.insuranceOptions || []), { id: `ins_${Date.now().toString(36)}`, label: 'New scheme', examples: '' }] })}><IconPlus size={14} />Add</button>}><Body className="col">
              {(s.insuranceOptions || []).map((o, i) => <div className="row" key={o.id}><input className="input" value={o.label} onChange={(e) => list('insuranceOptions', i, { label: e.target.value })} /><input className="input" placeholder="Examples shown to patients" value={o.examples || ''} onChange={(e) => list('insuranceOptions', i, { examples: e.target.value })} /><button className="btn sm ghost icon" disabled={o.id === 'self'} onClick={() => remove('insuranceOptions', i)}><IconTrash size={14} /></button></div>)}
              <div className="tiny muted">Shown on the pre-visit form and the kiosk. Empanelment details for the AI go in the insurance FAQ.</div>
            </Body></Card>
          </div>
        )}
        {tab === 'languages' && <LanguagesTab s={s} up={up} list={list} />}
        {tab === 'rules' && (
          <div className="grid two">
            <Card title="Scheduling & outreach rules"><Body className="col">
              <Field label="Cancellation notice (hours)"><input className="input" type="number" value={s.rules.cancelNoticeHours} onChange={(e) => up({ rules: { ...s.rules, cancelNoticeHours: Number(e.target.value) } })} /></Field>
              <Field label="Reminder times (hours before, comma separated)"><input className="input" value={s.rules.reminderHoursBefore.join(', ')} onChange={(e) => up({ rules: { ...s.rules, reminderHoursBefore: e.target.value.split(',').map((x) => Number(x.trim())).filter((n) => n > 0) } })} /></Field>
              <label className="check small"><input type="checkbox" checked={s.rules.waitlistAutoOffer} onChange={(e) => up({ rules: { ...s.rules, waitlistAutoOffer: e.target.checked } })} />Offer cancelled slots to the waitlist automatically</label>
              <Field label="Recall interval (months)"><input className="input" type="number" value={s.rules.recallIntervalMonths} onChange={(e) => up({ rules: { ...s.rules, recallIntervalMonths: Number(e.target.value) } })} /></Field>
              <Field label="Count an inquiry as unanswered after (minutes)"><input className="input" type="number" value={s.rules.unansweredMinutes} onChange={(e) => up({ rules: { ...s.rules, unansweredMinutes: Number(e.target.value) } })} /></Field>
              <label className="check small"><input type="checkbox" checked={s.rules.tokensPerLocation !== false} onChange={(e) => up({ rules: { ...s.rules, tokensPerLocation: e.target.checked } })} />Separate token series per branch (A01…, B01…)</label>
            </Body></Card>
            <Card title="After hours & missed appointments"><Body className="col">
              <label className="check small"><input type="checkbox" checked={s.afterHours?.enabled !== false} onChange={(e) => up({ afterHours: { ...(s.afterHours || {}), enabled: e.target.checked } })} />AI answers after hours (books, and takes messages for a morning callback)</label>
              <Field label="After-hours notice (English)" hint="{{opens}} becomes the next opening time"><textarea className="input" value={s.afterHours?.message?.en || ''} onChange={(e) => up({ afterHours: { ...(s.afterHours || {}), message: { ...(s.afterHours?.message || {}), en: e.target.value } } })} /></Field>
              <Field label={u('After-hours notice (Spanish)', 'After-hours notice (Hindi)')}><textarea className="input" value={s.afterHours?.message?.[IS_US ? 'es' : 'hi'] || ''} onChange={(e) => up({ afterHours: { ...(s.afterHours || {}), message: { ...(s.afterHours?.message || {}), [IS_US ? 'es' : 'hi']: e.target.value } } })} /></Field>
              <Field label="Emergency line"><input className="input" value={s.afterHours?.emergency || ''} onChange={(e) => up({ afterHours: { ...(s.afterHours || {}), emergency: e.target.value } })} /></Field>
              <Field label="Mark as no-show after (minutes past start, if not checked in)" hint="The patient is messaged to rebook and a callback is created"><input className="input" type="number" value={s.rules.noShowAfterMinutes ?? 20} onChange={(e) => up({ rules: { ...s.rules, noShowAfterMinutes: Number(e.target.value) } })} /></Field>
            </Body></Card>
            <Card title="Simple tablet screens"><Body className="col">
              <label className="check small"><input type="checkbox" checked={s.frontDesk?.simple !== false} onChange={(e) => up({ frontDesk: { ...(s.frontDesk || {}), simple: e.target.checked } })} />Open the simple front desk screen for front desk staff</label>
              <div className="tiny muted">Big buttons, pictures and few words, in English, Hindi or Kannada, with read-aloud.</div>
              <label className="check small"><input type="checkbox" checked={s.chairside?.simple !== false} onChange={(e) => up({ chairside: { ...(s.chairside || {}), simple: e.target.checked } })} />Open the chairside screen for dentists</label>
              <div className="tiny muted">The patient in the chair with their alerts, one tap to the record, prescription and Finish visit, and who is next.</div>
              <div className="tiny muted">Staff can always tap Full view for the complete system, and owners and admins always see it. Each screen can be saved on a tablet's home screen as its own app: open <span className="mono">/desk/</span> or <span className="mono">/chair/</span> on the tablet and tap Save on home screen.</div>
            </Body></Card>
            <Card title="Kiosk & consent"><Body className="col">
              <Field label="Kiosk privacy reset after inactivity (seconds)" hint="The session ends and the screen clears so the next patient never sees the previous one's details."><input className="input" type="number" value={s.rules.kioskResetSeconds} onChange={(e) => up({ rules: { ...s.rules, kioskResetSeconds: Number(e.target.value) } })} /></Field>
              <Field label="Consent text shown on forms and at the kiosk" hint={u('Includes HIPAA Notice of Privacy Practices wording by default.', 'Includes DPDP Act 2023 and ABDM consent wording by default.')}><textarea className="input" style={{ minHeight: 160 }} value={s.consentText} onChange={(e) => up({ consentText: e.target.value })} /></Field>
            </Body></Card>
          </div>
        )}
        {tab === 'assistant' && <AssistantTab s={s} up={up} />}
        {tab === 'team' && <TeamInvites providers={s.providers} />}
        {tab === 'account' && <AccountTab me={me} session={session} />}
        {tab === 'integrations' && <IntegrationsTab />}
        {tab === 'data' && <DataTab reload={load} />}
      </div>
    </>
  );
}

function LanguagesTab({ s, up, list }) {
  const langs = s.locale?.languages || [];
  const [lang, setLang] = useState('en');
  return (
    <div className="grid two">
      <Card title="Languages & channel"><Body className="col">
        <div className="callout small">Patients pick a language on the kiosk and the form. Templates below are sent in the patient's preferred language when a translation exists, otherwise in the default language.</div>
        <Field label="Languages offered (code: name, comma separated)"><input className="input" value={langs.map((l) => `${l.code}: ${l.name}`).join(', ')} onChange={(e) => up({ locale: { ...s.locale, languages: e.target.value.split(',').map((x) => { const [code, ...rest] = x.split(':'); return { code: code.trim(), name: rest.join(':').trim() || code.trim() }; }).filter((l) => l.code) } })} /></Field>
        <Field label="Default language"><select className="input" value={s.locale?.defaultLanguage || 'en'} onChange={(e) => up({ locale: { ...s.locale, defaultLanguage: e.target.value } })}>{langs.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}</select></Field>
        <Field label="Default channel for outbound messages"><select className="input" value={s.locale?.defaultChannel || 'whatsapp'} onChange={(e) => up({ locale: { ...s.locale, defaultChannel: e.target.value } })}><option value="whatsapp">WhatsApp</option><option value="sms">SMS</option></select></Field>
        <Field label="Country code for mobiles"><input className="input" style={{ width: 90 }} value={s.locale?.phoneCountryCode || DIAL} onChange={(e) => up({ locale: { ...s.locale, phoneCountryCode: e.target.value.replace(/\D/g, '') } })} /></Field>
      </Body></Card>
      <Card title="Message templates" actions={<Seg value={lang} onChange={setLang} options={langs.map((l) => ({ value: l.code, label: l.name }))} />}>
        <Body className="col gap-16">
          <div className="tiny muted">Placeholders: {'{{firstName}} {{practice}} {{visitType}} {{provider}} {{location}} {{when}} {{time}} {{formsLink}} {{treatment}} {{token}}'}</div>
          {s.templates.map((t, i) => { const body = typeof t.body === 'string' ? { en: t.body } : t.body; return (
            <div key={t.id} className="col gap-4">
              <div className="row between"><span className="small strong">{t.name}</span><Pill tone={body[lang] ? 'good' : 'warn'}>{body[lang] ? 'Translated' : `Falls back to ${(langs.find((l) => l.code === (s.locale?.defaultLanguage || 'en')) || {}).name || 'default'}`}</Pill></div>
              <textarea className="input" style={{ minHeight: 64 }} value={body[lang] || ''} placeholder={body.en} onChange={(e) => list('templates', i, { body: { ...body, [lang]: e.target.value } })} />
            </div>
          ); })}
        </Body>
      </Card>
    </div>
  );
}

function IntegrationsTab() {
  const [cfg, setCfg] = useState(null);
  const [feeds, setFeeds] = useState(null);
  const [outbox, setOutbox] = useState(null);
  const loadFeeds = () => get('/api/calendar/feeds').then(setFeeds).catch(() => {});
  const loadOutbox = () => get('/api/integrations/ehr-outbox').then(setOutbox).catch(() => {});
  useEffect(() => { loadFeeds(); loadOutbox(); }, []);
  const [newKey, setNewKey] = useState(null);
  const [hook, setHook] = useState({ name: '', url: '', events: [] });
  const [run, busy] = useAction();
  const toast = useToast();
  const [status, setStatus] = useState(null);
  const load = () => get('/api/integrations').then(setCfg).catch(() => {});
  useEffect(() => { load(); get('/api/integrations/status').then(setStatus).catch(() => {}); }, []);
  if (!cfg) return <div className="skeleton" />;
  const base = `${window.location.origin}/api/fhir`;
  const copy = (t) => { navigator.clipboard?.writeText(t); toast('Copied'); };
  return (
    <div className="col gap-16">
      <StatusBoard status={status} cfg={cfg} />
      <ChannelsCard cfg={cfg} status={status} onSaved={() => { load(); get('/api/integrations/status').then(setStatus).catch(() => {}); }} />
      <Card title="Calendar feeds (Google, Outlook, Apple)" actions={<div className="row gap-6">{feeds?.enabled && <button className="btn sm ghost" onClick={() => run(async () => { await post('/api/calendar/key', { disable: true }); loadFeeds(); }, 'Feeds disabled')}>Disable</button>}<button className="btn sm" disabled={busy} onClick={() => run(async () => { await post('/api/calendar/key'); loadFeeds(); }, feeds?.enabled ? 'Feed links rotated' : 'Feeds enabled')}>{feeds?.enabled ? 'Rotate links' : 'Enable feeds'}</button></div>}>
        <Body className="col">
          <div className="small muted">Each dentist gets a private subscription link. In Google Calendar: Other calendars → + → From URL. In Outlook: Add calendar → Subscribe from web. On iPhone: Settings → Calendar → Accounts → Add subscribed calendar. Appointments and leave blocks appear within 15 minutes; patients get add-to-calendar links in their confirmations.</div>
          {feeds?.enabled ? <div className="list card soft">{feeds.feeds.map((f) => <div className="list-item" key={f.providerId} style={{ padding: '8px 12px' }}><div className="grow"><div className="small strong">{f.name}</div><div className="tiny mono muted" style={{ wordBreak: 'break-all' }}>{f.url}</div></div><button className="btn sm ghost" onClick={() => copy(f.url)}><IconCopy size={12} />Copy</button></div>)}</div> : <div className="tiny muted">Feeds are off. Enable them to get a link per dentist. Anyone with a link can read that dentist's schedule, so rotate the links if one leaks.</div>}
        </Body>
      </Card>
      <Card title={<span className="row gap-6"><IconWebhook size={16} />Webhooks</span>}>
        <Body className="col gap-16">
          <div className="small muted">Push events to your EHR, billing, or analytics system in real time. Each delivery is a JSON POST signed with HMAC-SHA256 in the <span className="mono">x-clinovara-signature</span> header.</div>
          <div className="grid" style={{ gridTemplateColumns: '1fr 2fr auto' }}>
            <input className="input" placeholder="Name" value={hook.name} onChange={(e) => setHook({ ...hook, name: e.target.value })} />
            <input className="input mono" placeholder="https://your-system.example/clinovara" value={hook.url} onChange={(e) => setHook({ ...hook, url: e.target.value })} />
            <button className="btn primary" disabled={busy || !hook.url} onClick={() => run(async () => { await post('/api/integrations/webhooks', hook); setHook({ name: '', url: '', events: [] }); load(); }, 'Webhook added')}><IconPlus size={16} />Add</button>
          </div>
          <div className="tag-list">{cfg.events.filter((e) => e !== 'test.ping').map((e) => <button key={e} className={`btn sm ${hook.events.includes(e) ? 'primary' : ''}`} onClick={() => setHook({ ...hook, events: hook.events.includes(e) ? hook.events.filter((x) => x !== e) : [...hook.events, e] })}>{e}</button>)}<span className="tiny muted">No selection = all events</span></div>
          <div className="list card soft">
            {cfg.webhooks.map((w) => <div className="list-item" key={w.id}><div className="grow"><div className="small strong">{w.name || w.url}</div><div className="tiny muted mono">{w.url}</div><div className="tag-list mt-8" style={{ marginTop: 4 }}>{(w.events.length ? w.events : ['all events']).map((e) => <span key={e} className="pill outline" style={{ fontSize: 11 }}>{e}</span>)}</div></div><Pill tone={w.active ? 'good' : ''}>{w.active ? 'Active' : 'Paused'}</Pill><button className="btn sm" onClick={() => run(async () => { const r = await post(`/api/integrations/webhooks/${w.id}/test`); load(); return r; }, 'Test sent')}><IconSend size={13} />Test</button><button className="btn sm ghost" onClick={() => run(async () => { await patch(`/api/integrations/webhooks/${w.id}`, { active: !w.active }); load(); })}>{w.active ? 'Pause' : 'Resume'}</button><button className="btn sm ghost icon" onClick={() => run(async () => { await del(`/api/integrations/webhooks/${w.id}`); load(); }, 'Removed')}><IconTrash size={14} /></button></div>)}
            {cfg.webhooks.length === 0 && <Empty>No webhooks yet.</Empty>}
          </div>
          {cfg.log.length > 0 && <div><div className="small strong mb-8">Recent deliveries</div><table className="table"><thead><tr><th>Event</th><th>URL</th><th>Status</th><th>When</th></tr></thead><tbody>{cfg.log.slice(0, 10).map((l) => <tr key={l.id}><td className="mono small">{l.event}</td><td className="tiny muted truncate" style={{ maxWidth: 260 }}>{l.url}</td><td><Pill tone={l.status === 'delivered' ? 'good' : l.status === 'failed' ? 'bad' : ''}>{l.status}{l.responseCode ? ` ${l.responseCode}` : ''}{l.error ? ` · ${l.error}` : ''}</Pill></td><td className="tiny muted">{ago(l.at)}</td></tr>)}</tbody></table></div>}
        </Body>
      </Card>
      <details className="setup-card setup-more">
        <summary>Advanced: EHR, FHIR and ABDM (connect these when you are ready)</summary>
        <div className="col gap-16" style={{ paddingTop: 14 }}>
      <div className="grid two">
        <Card title={<span className="row gap-6"><IconKey size={16} />API access (FHIR R4)</span>}><Body className="col">
          <div className="small">Any EHR, HMIS or practice-management system can read and write Clinovara data over standard FHIR R4. Base URL: <span className="mono">{base}</span> <button className="btn sm ghost icon" onClick={() => copy(base)}><IconCopy size={12} /></button></div>
          <div className="tag-list">{['Patient', 'Practitioner', 'Location', 'Appointment', 'Encounter', 'Consent', 'QuestionnaireResponse', 'CarePlan', 'Communication'].map((r) => <a key={r} className="pill outline" href={`${base}/${r}`} target="_blank" rel="noreferrer">{r}</a>)}<a className="pill accent" href={`${base}/Bundle`} target="_blank" rel="noreferrer">Full Bundle export</a><a className="pill outline" href={`${base}/metadata`} target="_blank" rel="noreferrer">CapabilityStatement</a></div>
          <div className="tiny muted">Writes: POST /Patient (create or update by ABHA, id or mobile+DOB) and POST /Appointment. ABHA IDs are exported as NDHM identifiers, so ABDM HIP/HIU flows can map directly. Patient records include the {'{$everything}'} operation.</div>
          <div className="divider" />
          <div className="row between"><div className="small">API key: {cfg.hasApiKey ? <span className="mono">{cfg.apiKey}</span> : <Pill tone="warn">Not set — endpoints are open on this network</Pill>}</div><div className="row gap-6"><button className="btn sm" disabled={busy} onClick={() => run(async () => { const r = await post('/api/integrations/api-key'); setNewKey(r.apiKey); load(); }, 'New key generated')}>{cfg.hasApiKey ? 'Rotate key' : 'Generate key'}</button>{cfg.hasApiKey && <button className="btn sm ghost" onClick={() => run(async () => { await del('/api/integrations/api-key'); setNewKey(null); load(); }, 'Key removed')}>Remove</button>}</div></div>
          {newKey && <div className="callout small"><b>Copy this key now — it is shown once.</b><div className="row mt-8"><code className="mono" style={{ wordBreak: 'break-all' }}>{newKey}</code><button className="btn sm ghost icon" onClick={() => copy(newKey)}><IconCopy size={12} /></button></div><div className="tiny muted mt-8">Send it as the <span className="mono">x-api-key</span> header (or Bearer token) on every /api/fhir request.</div></div>}
        </Body></Card>
        <Card title={<span className="row gap-6"><IconPlugConnected size={16} />Connected systems</span>}><Body className="col">
          <Field label="EHR / practice software name"><input className="input" value={cfg.ehr?.name || ''} onChange={(e) => setCfg({ ...cfg, ehr: { ...cfg.ehr, name: e.target.value } })} placeholder="e.g. Dentee, Carestack, Practo Ray, custom HMIS" /></Field>
          <Field label="Their FHIR base URL (for future two-way sync)"><input className="input mono" value={cfg.ehr?.fhirBaseUrl || ''} onChange={(e) => setCfg({ ...cfg, ehr: { ...cfg.ehr, fhirBaseUrl: e.target.value } })} placeholder="https://ehr.example/fhir" /></Field>

          <div className="divider" />
          <label className="check small"><input type="checkbox" checked={!!cfg.abdm?.enabled} onChange={(e) => setCfg({ ...cfg, abdm: { ...cfg.abdm, enabled: e.target.checked } })} />Registered as an ABDM Health Information Provider (HIP)</label>
          <div className="grid two"><Field label="HIP ID"><input className="input mono" value={cfg.abdm?.hipId || ''} onChange={(e) => setCfg({ ...cfg, abdm: { ...cfg.abdm, hipId: e.target.value } })} /></Field><Field label="HIP name"><input className="input" value={cfg.abdm?.hipName || ''} onChange={(e) => setCfg({ ...cfg, abdm: { ...cfg.abdm, hipName: e.target.value } })} /></Field></div>
          <button className="btn primary" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() => run(async () => { await put('/api/integrations/config', { ehr: cfg.ehr, abdm: cfg.abdm }); load(); }, 'Integration settings saved')}><IconDeviceFloppy size={16} />Save</button>
          <div className="tiny muted">ABDM consent-manager flows are not wired in this build; these details are stored for when they are. WhatsApp, SMS and calls are set up in their own card above.</div>
        </Body></Card>
      </div>
      <Card title={<span className="row gap-6"><IconPlugConnected size={16} />EHR record queue</span>}>
        <Body className="col gap-16">
          <div className="small muted">Visit summaries and closed cases dentists send to the EHR, as a FHIR bundle (Patient, Encounter, CarePlan, and a visit summary document). Without an EHR base URL above, records queue here until one is connected.</div>
          <div className="list card soft">
            {(outbox || []).map((e) => (
              <div className="list-item" key={e.id}>
                <div className="grow small"><b>{e.reason || 'Export'}</b><span className="tiny muted"> · {e.resources?.join(', ')}{e.ehrName ? ` · ${e.ehrName}` : ''}</span><div className="tiny faint">{ago(e.at)}</div></div>
                <Pill tone={e.status === 'sent' ? 'good' : e.status === 'failed' ? 'bad' : e.status === 'sending' ? 'accent' : 'outline'}>{{ sent: 'Sent', failed: 'Failed', sending: 'Sending…', queued: 'Queued' }[e.status] || e.status}{e.responseCode ? ` ${e.responseCode}` : ''}</Pill>
                {e.status !== 'sent' && <button className="btn sm ghost" onClick={() => run(async () => { await post(`/api/integrations/ehr-outbox/${e.id}/resend`); loadOutbox(); }, 'Resent')}><IconSend size={13} />Resend</button>}
              </div>
            ))}
            {outbox && outbox.length === 0 && <Empty>Nothing sent yet. This fills up as dentists finish visits and close cases.</Empty>}
          </div>
        </Body>
      </Card>
        </div>
      </details>
    </div>
  );
}


/** Message types a clinic sends, for the template rows. */
const MSG_TYPES = [['reminder', 'Appointment reminder'], ['forms', 'Pre-visit form'], ['token', 'Check-in token'], ['recall', 'Recall'], ['missed_appointment', 'Missed appointment'], ['missed_call', 'Missed call'], ['receipt', 'Receipt'], ['waitlist', 'Waitlist offer'], ['treatment', 'Treatment follow-up'], ['aftercare', 'Aftercare'], ['marketing', 'Campaigns']];
const PARAM_HELP = 'firstName, lastName, practice, phone, visitType, provider, location, when, date, time, token, message';
const listOf = (v) => String(v || '').split(',').map((x) => x.trim()).filter(Boolean);

/** WhatsApp, SMS and phone calls: what is live, what is missing, and the clinic's own numbers and templates. */
function ChannelsCard({ cfg, status, onSaved }) {
  const [m, setM] = useState(() => JSON.parse(JSON.stringify(cfg.messaging || {})));
  const [run, busy] = useAction();
  const toast = useToast();
  const ch = status?.channels;
  const origin = window.location.origin;
  const set = (path, value) => setM((prev) => { const next = JSON.parse(JSON.stringify(prev)); let o = next; const keys = path.split('.'); keys.slice(0, -1).forEach((k) => { o[k] = o[k] && typeof o[k] === 'object' ? o[k] : {}; o = o[k]; }); o[keys.at(-1)] = value; return next; });
  const tplRow = (kind, type, label) => {
    const key = kind === 'whatsapp' ? 'name' : 'id';
    const t = m[kind]?.templates?.[type] || {};
    return <div className="grid" style={{ gridTemplateColumns: '170px 1fr 1fr', gap: 8 }} key={`${kind}-${type}`}>
      <span className="small" style={{ alignSelf: 'center' }}>{label}</span>
      <input className="input mono" placeholder={kind === 'whatsapp' ? 'template_name' : 'DLT template / flow ID'} value={t[key] || ''} onChange={(e) => set(`${kind}.templates.${type}`, { ...t, [key]: e.target.value.trim() })} />
      <input className="input mono" placeholder="firstName, when" value={(t.params || []).join(', ')} onChange={(e) => set(`${kind}.templates.${type}`, { ...t, params: listOf(e.target.value) })} />
    </div>;
  };
  const item = (ok, text) => <div className="row gap-6 small"><span className={`review-dot ${ok ? 'ok' : ''}`}>{ok ? '✓' : '–'}</span>{text}</div>;
  const hook = (label, path) => <div className="row between small" key={path}><span>{label}</span><span className="row gap-6"><code className="mono tiny">{origin}{path}</code><button className="btn sm ghost icon" onClick={() => { navigator.clipboard?.writeText(origin + path); toast('Copied'); }}><IconCopy size={12} /></button></span></div>;
  const save = () => run(async () => { await put('/api/integrations/config', { messaging: m }); onSaved(); }, 'Saved');
  return (
    <Card title={<span className="row gap-6"><IconPhoneCall size={16} />WhatsApp, SMS and calls</span>} actions={<button className="btn primary sm" disabled={busy} onClick={save}><IconDeviceFloppy size={14} />Save</button>}>
      <Body className="col gap-16">
        <div className="grid three">
          <div className="col gap-6"><b className="small">WhatsApp</b>
            {item(ch?.whatsapp.credentials, 'Meta access token on the server')}
            {item(ch?.whatsapp.webhookSecret && ch?.whatsapp.verifyToken, 'Webhook secret and verify token on the server')}
            {item(ch?.whatsapp.phoneNumberId, 'Your WhatsApp phone number ID')}
            {item(ch?.whatsapp.generalTemplate || ch?.whatsapp.templates.length, 'An approved template for messages outside 24 hours')}
          </div>
          <div className="col gap-6"><b className="small">SMS</b>
            {item(!!ch?.sms.provider, ch?.sms.provider ? `Provider: ${ch.sms.provider === 'msg91' ? 'MSG91' : 'Twilio'}` : 'MSG91 or Twilio keys on the server')}
            {item(!!ch?.sms.senderId, 'DLT sender ID (header) registered')}
            {item(ch?.sms.dltTemplates.length || ch?.sms.generalTemplate, 'DLT templates registered for your messages')}
            {ch?.sms.provider === 'msg91' && item(ch?.sms.deliveryToken, 'Delivery-report token on the server (MSG91_WEBHOOK_TOKEN)')}
          </div>
          <div className="col gap-6"><b className="small">Phone calls</b>
            {item(ch?.voice.twilio, 'Twilio keys on the server')}
            {item(!!ch?.voice.number, 'Your Twilio phone number')}
            {item(!!ch?.voice.forwardTo, 'A clinic number to put callers through to')}
            {item(!!ch?.voice.publicUrl, 'Public address set (CLINOVARA_PUBLIC_URL)')}
          </div>
        </div>
        <details className="setup-more"><summary className="small strong">Webhook addresses to paste into Meta, Twilio and MSG91</summary><div className="col gap-6" style={{ paddingTop: 8 }}>
          {hook('WhatsApp (Meta app → WhatsApp → Configuration)', '/api/telephony/whatsapp')}
          {hook('Twilio number → A call comes in', '/api/telephony/twilio/voice')}
          {hook('Twilio number → Call status changes', '/api/telephony/twilio/voice/status')}
          {hook('Twilio number → A message comes in', '/api/telephony/twilio/sms')}
          {hook('MSG91 → Webhook → SMS delivery report', '/api/telephony/msg91/dlr')}
          <div className="tiny muted">Meta and Twilio requests are checked against the provider's signature. MSG91 does not sign its webhooks, so in MSG91 add a header named <code className="mono">x-webhook-token</code> whose value is your MSG91_WEBHOOK_TOKEN; reports without it are refused.</div>
        </div></details>
        <div className="grid two">
          <Field label="WhatsApp phone number ID" hint="Meta app → WhatsApp → API setup"><input className="input mono" value={m.whatsapp?.phoneNumberId || ''} onChange={(e) => set('whatsapp.phoneNumberId', e.target.value.trim())} placeholder="1234567890123" /></Field>
          <Field label="General WhatsApp template" hint={`Used for any message outside 24 hours that has no template of its own. Parameters: ${PARAM_HELP}`}><div className="row gap-6"><input className="input mono" value={m.whatsapp?.template?.name || ''} onChange={(e) => set('whatsapp.template', { ...(m.whatsapp?.template || {}), name: e.target.value.trim() })} placeholder="clinic_update" /><input className="input mono" value={(m.whatsapp?.template?.params || []).join(', ')} onChange={(e) => set('whatsapp.template', { ...(m.whatsapp?.template || {}), params: listOf(e.target.value) })} placeholder="firstName, practice, message" /></div></Field>
        </div>
        <details className="setup-more"><summary className="small strong">WhatsApp templates per message (name and parameters, in order)</summary><div className="col gap-6" style={{ paddingTop: 8 }}>{MSG_TYPES.map(([t, l]) => tplRow('whatsapp', t, l))}</div></details>
        <div className="divider" />
        <div className="grid three">
          <Field label="SMS provider"><select className="input" value={m.sms?.provider || 'auto'} onChange={(e) => set('sms.provider', e.target.value)}><option value="auto">Automatic</option><option value="msg91">MSG91 (India, DLT)</option><option value="twilio">Twilio</option></select></Field>
          <Field label="DLT sender ID (header)" hint="6 letters, e.g. SMLCRE"><input className="input mono" value={m.sms?.senderId || ''} onChange={(e) => set('sms.senderId', e.target.value.trim())} /></Field>
          <Field label="DLT principal entity ID"><input className="input mono" value={m.sms?.dltEntityId || ''} onChange={(e) => set('sms.dltEntityId', e.target.value.trim())} /></Field>
        </div>
        <details className="setup-more"><summary className="small strong">DLT SMS templates per message (registered template or MSG91 flow ID, and its variables in order)</summary><div className="col gap-6" style={{ paddingTop: 8 }}>{MSG_TYPES.map(([t, l]) => tplRow('sms', t, l))}<div className="tiny muted">India requires every SMS to match a DLT-registered template. A message type without one is not sent by SMS.</div></div></details>
        <div className="divider" />
        <div className="grid two">
          <Field label="Your Twilio number (patients call and text this)"><input className="input mono" value={m.voice?.number || ''} onChange={(e) => { set('voice.number', e.target.value.trim()); set('sms.from', e.target.value.trim()); }} placeholder="+918041234567" /></Field>
          <Field label="Put callers through to" hint="When the assistant needs a person during opening hours"><input className="input mono" value={m.voice?.forwardTo || ''} onChange={(e) => set('voice.forwardTo', e.target.value.trim())} placeholder="+918041234500" /></Field>
        </div>
      </Body>
    </Card>
  );
}

function HolidayRow({ onAdd }) {
  const [d, setD] = useState(''); const [n, setN] = useState('');
  return <div className="row wrap"><input className="input" type="date" style={{ width: 160 }} value={d} onChange={(e) => setD(e.target.value)} /><input className="input" style={{ width: 220 }} placeholder="Diwali, Ugadi, Eid, Pongal…" value={n} onChange={(e) => setN(e.target.value)} /><button className="btn sm" disabled={!d || !n} onClick={() => { onAdd({ date: d, name: n }); setD(''); setN(''); }}><IconPlus size={14} />Add</button></div>;
}

function AccountTab({ me, session }) {
  const [f, setF] = useState({ name: me?.user?.name || '', phone: me?.user?.phone || '', currentPassword: '', newPassword: '' });
  const [run, busy] = useAction();
  return (
    <div className="grid two">
      <Card title="Profile"><Body className="col">
        <Field label="Name"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label={`Mobile (+${DIAL})`}><input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Email"><input className="input" value={me?.user?.email || ''} disabled /></Field>
        <button className="btn primary" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() => run(async () => { await patch('/api/auth/me', { name: f.name, phone: f.phone }); await session.refresh(); }, 'Profile saved')}><IconDeviceFloppy size={16} />Save</button>
      </Body></Card>
      <Card title="Password"><Body className="col">
        <Field label="Current password"><input className="input" type="password" value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} /></Field>
        <Field label="New password" hint="At least 8 characters"><input className="input" type="password" value={f.newPassword} onChange={(e) => setF({ ...f, newPassword: e.target.value })} /></Field>
        <button className="btn" style={{ alignSelf: 'flex-start' }} disabled={busy || f.newPassword.length < 8} onClick={() => run(async () => { await patch('/api/auth/me', { currentPassword: f.currentPassword, newPassword: f.newPassword }); setF({ ...f, currentPassword: '', newPassword: '' }); }, 'Password changed')}>Change password</button>
        <div className="tiny muted">Your clinics: {me?.memberships?.map((m) => `${m.name} (${m.role.replace('_', ' ')})`).join(', ')}</div>
      </Body></Card>
    </div>
  );
}

function DataTab({ reload }) {
  const [run] = useAction();
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="grid two">
      <Card title="Backup & migration"><Body className="col">
        <p className="small muted">Data lives in a JSON file on the backend. Export it for a backup, import a backup to replace everything, or export a FHIR Bundle to move to another system.</p>
        <div className="row wrap"><button className="btn" onClick={() => run(() => downloadFile('/api/admin/export'), null)}><IconDownload size={16} />Export JSON</button>
          <label className="btn"><IconUpload size={16} />Import JSON<input type="file" accept="application/json" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; f.text().then((t) => run(async () => { await post('/api/admin/import', JSON.parse(t)); reload(); }, 'Imported')); }} /></label>
          <button className="btn" onClick={() => run(() => downloadFile('/api/fhir/Bundle', `clinovara-fhir-bundle-${new Date().toISOString().slice(0, 10)}.json`), null)}><IconDownload size={16} />Export FHIR Bundle</button>
          <button className="btn" onClick={() => run(() => downloadFile('/api/patients/export.csv'), null)}><IconDownload size={16} />Patients CSV</button></div>
        <div className="tiny muted">{u('Under HIPAA patients may ask for a copy of their records;', 'Under the DPDP Act 2023 patients may ask for their data or its deletion;')} the patient record and FHIR $everything give you everything held about them.</div>
      </Body></Card>
      <Card title="Demo data"><Body className="col">
        <p className="small muted">Reset replaces all data with the SmileCare Dental demo set ({u('two offices in Austin, TX', 'two branches in Bengaluru')}, patients, today's appointments, conversations, plans). Integration settings are kept.</p>
        {!confirm ? <button className="btn danger" onClick={() => setConfirm(true)}><IconRefreshAlert size={16} />Reset to demo data</button> : <div className="row"><button className="btn danger" onClick={() => run(async () => { await post('/api/admin/reset'); setConfirm(false); reload(); }, 'Demo data restored')}>Yes, replace everything</button><button className="btn ghost" onClick={() => setConfirm(false)}>Cancel</button></div>}
      </Body></Card>
    </div>
  );
}

const CATEGORIES = ['Diagnosis', 'Preventive', 'Restorative', 'Endodontics', 'Prosthodontics', 'Cosmetic', 'Oral surgery', 'Implants', 'Orthodontics', 'Appliances', 'Pediatric', 'Periodontics', 'General'];

/** The clinic's fixed procedure and fee catalogue. Dentists pick from this list; how much room they have to change a price is set by the fee policy below. */
function ProceduresTab({ s, up, list, remove }) {
  const fees = s.fees || { mode: 'fixed', allowCustom: true, noteOnChange: true, quoteToPatients: true, quoteNote: '' };
  const setFees = (patchObj) => up({ fees: { ...fees, ...patchObj } });
  const sym = s.locale?.currencySymbol || CUR;
  const [cat, setCat] = useState('all');
  const [run, busy] = useAction();
  const [importReport, setImportReport] = useState(null);
  const procs = s.procedures || [];
  const shown = cat === 'all' ? procs : procs.filter((p) => p.category === cat);
  const importCsv = (file) => run(async () => {
    const csv = await file.text();
    const r = await post('/api/settings/procedures/import', { csv });
    up({ procedures: r.procedures }); // merge the imported catalogue only; any other unsaved edits on this page are kept
    setImportReport(r);
  }, 'Procedures imported');
  return (
    <div className="col gap-16">
      <Card title={<span className="row gap-6"><IconLock size={16} />Fee policy</span>}>
        <Body className="col">
          <div className="small muted">This decides how much room a dentist has when they recommend treatment during a visit. It applies to every procedure below.</div>
          <div className="row wrap gap-6">
            {[['fixed', 'Fixed the price below is used, always'], ['range', 'Range the dentist may quote between the min and max fee'], ['flexible', 'Flexible the dentist may quote any fee, with a note']].map(([v, l]) => (
              <button key={v} className={`btn ${fees.mode === v ? 'primary' : ''}`} onClick={() => setFees({ mode: v })}>{l}</button>
            ))}
          </div>
          <label className="check small"><input type="checkbox" checked={fees.allowCustom !== false} onChange={(e) => setFees({ allowCustom: e.target.checked })} />Dentists may add a procedure that is not in this list (with a note and a fee)</label>
          <label className="check small"><input type="checkbox" checked={fees.noteOnChange !== false} onChange={(e) => setFees({ noteOnChange: e.target.checked })} />Require a short note whenever a fee is changed from the catalogue price</label>
          <label className="check small"><input type="checkbox" checked={fees.quoteToPatients !== false} onChange={(e) => setFees({ quoteToPatients: e.target.checked })} />Let the AI front desk quote these fees to patients who ask how much something costs</label>
          <Field label="Note shown with any AI quote"><input className="input" value={fees.quoteNote || ''} onChange={(e) => setFees({ quoteNote: e.target.value })} /></Field>
        </Body>
      </Card>
      <Card title="Procedures & fees" actions={<div className="row gap-6">
        <select className="input sm" style={{ width: 160 }} value={cat} onChange={(e) => setCat(e.target.value)}><option value="all">All categories</option>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>
        <button className="btn sm" disabled={busy} onClick={() => run(() => downloadFile('/api/settings/procedures/export.csv'))}><IconDownload size={14} />Export CSV</button>
        <label className="btn sm"><IconUpload size={14} />Import CSV<input type="file" accept=".csv,text/csv" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) importCsv(f); e.target.value = ''; }} /></label>
        <button className="btn sm" onClick={() => up({ procedures: [...procs, { id: `pr_new_${Date.now().toString(36)}`, name: 'New procedure', category: cat === 'all' ? 'General' : cat, fee: 0, minFee: '', maxFee: '', durationMin: 30, keywords: [], aftercareId: null, quote: true, active: true }] })}><IconPlus size={14} />Add procedure</button>
      </div>}>
        {importReport && <div className={`callout small ${importReport.errors.length ? 'warn' : 'good'}`} style={{ margin: '12px 16px 0' }}>
          Imported: {importReport.created} added, {importReport.updated} updated{importReport.errors.length ? `, ${importReport.errors.length} skipped` : ''}.
          {importReport.errors.length > 0 && <div className="tiny mt-8">{importReport.errors.slice(0, 5).join(' · ')}{importReport.errors.length > 5 ? ` · +${importReport.errors.length - 5} more` : ''}</div>}
          <div className="tiny muted mt-8">Remember to click <b>Save changes</b> at the top to keep this.</div>
        </div>}
        <div className="tiny muted" style={{ padding: '12px 16px 0' }}>Export to edit fees for many procedures at once in a spreadsheet, then import the file back. Import matches rows by id, then by name; anything new is added. Columns: id, name, category, fee, minFee, maxFee, durationMin, keywords, aftercareId, quote, active.</div>
        <table className="table">
          <thead><tr><th>Procedure</th><th>Category</th><th>{fees.mode === 'fixed' ? 'Fee' : 'Fee (default)'}</th>{fees.mode !== 'fixed' && <><th>Min</th><th>Max</th></>}<th>Minutes</th><th>Words patients use</th><th /></tr></thead>
          <tbody>
            {procs.map((p, i) => { if (cat !== 'all' && p.category !== cat) return null; return (
              <tr key={p.id}>
                <td><input className="input" style={{ minWidth: 200 }} value={p.name} onChange={(e) => list('procedures', i, { name: e.target.value })} /></td>
                <td><select className="input" style={{ width: 140 }} value={p.category} onChange={(e) => list('procedures', i, { category: e.target.value })}>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></td>
                <td><div className="row gap-4"><span className="tiny muted">{sym}</span><input className="input" type="number" style={{ width: 90 }} value={p.fee} onChange={(e) => list('procedures', i, { fee: Number(e.target.value) })} /></div></td>
                {fees.mode !== 'fixed' && <>
                  <td><input className="input" type="number" style={{ width: 80 }} value={p.minFee ?? ''} onChange={(e) => list('procedures', i, { minFee: e.target.value === '' ? '' : Number(e.target.value) })} /></td>
                  <td><input className="input" type="number" style={{ width: 80 }} value={p.maxFee ?? ''} onChange={(e) => list('procedures', i, { maxFee: e.target.value === '' ? '' : Number(e.target.value) })} /></td>
                </>}
                <td><input className="input" type="number" style={{ width: 70 }} value={p.durationMin} onChange={(e) => list('procedures', i, { durationMin: Number(e.target.value) })} /></td>
                <td><input className="input" style={{ minWidth: 180 }} value={(p.keywords || []).join(', ')} onChange={(e) => list('procedures', i, { keywords: e.target.value.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean) })} /></td>
                <td><button className="btn sm ghost icon" onClick={() => remove('procedures', i)}><IconTrash size={14} /></button></td>
              </tr>
            ); })}
          </tbody>
        </table>
        {shown.length === 0 && <Empty>No procedures in this category yet.</Empty>}
      </Card>
      <div className="tiny muted">Dentists pick from this list when they finish a visit. Fees shown here also drive the AI front desk price answers and what the front desk quotes at the counter.</div>
    </div>
  );
}

/** Virtual assistant that answers calls, mainly after hours: enable it, decide when it answers, and try a call in any language. */
function AssistantTab({ s, up }) {
  const assistant = s.assistant || { enabled: true, answerWhen: 'closed', takeNotes: true };
  const setAssistant = (patchObj) => up({ assistant: { ...assistant, ...patchObj } });
  const [langs, setLangs] = useState(null);
  useEffect(() => { get('/api/calls/languages').then(setLangs).catch(() => {}); }, []);
  return (
    <div className="grid two">
      <Card title={<span className="row gap-6"><IconPhoneCall size={16} />Virtual assistant for calls</span>}>
        <Body className="col">
          <div className="small muted">Answers the phone, mainly after hours and at night: books, reschedules, cancels, and shares hours, address and fees. It never gives clinical advice, any symptom, medicine or diagnosis question is written down for the dentist, with the emergency line read out when needed.</div>
          <label className="check small"><input type="checkbox" checked={assistant.enabled !== false} onChange={(e) => setAssistant({ enabled: e.target.checked })} />Turn on the virtual assistant</label>
          <Field label="Answers calls"><select className="input" value={assistant.answerWhen || 'closed'} onChange={(e) => setAssistant({ answerWhen: e.target.value })} disabled={!assistant.enabled}><option value="closed">Only when the clinic is closed (after hours, nights, Sundays)</option><option value="always">Any time nobody at the front desk picks up</option></select></Field>
          <label className="check small"><input type="checkbox" checked={assistant.takeNotes !== false} onChange={(e) => setAssistant({ takeNotes: e.target.checked })} disabled={!assistant.enabled} />Write a summary and add a callback for anything it cannot finish</label>
          <div className="callout small">Connect your phone system to <span className="mono">POST /api/calls</span> to start a call, <span className="mono">/api/calls/:id/messages</span> for each caller turn, and <span className="mono">/api/calls/:id/end</span> to finish, the same shape as a WhatsApp message, so the booking rules are identical.</div>
        </Body>
      </Card>
      <Card title={<span className="row gap-6"><IconLanguage size={16} />Languages</span>}>
        <Body className="col">
          <div className="small muted">The assistant recognises the caller's language automatically, by script, or from common words when they type in Roman letters (Hinglish, Kanglish, Tanglish and similar). It replies in that language.</div>
          <div className="tag-list">{(langs || []).map((l) => <span key={l.code} className="pill outline">{l.native !== l.name ? `${l.name} (${l.native})` : l.name}</span>)}</div>
          {!langs && <div className="skeleton" style={{ height: 60 }} />}
          <div className="tiny muted">All 22 scheduled languages of India plus English are covered. A language without a built-in phrase set falls back to Hindi and English until Claude is connected, which then replies fluently in the caller's own language.</div>
        </Body>
      </Card>
      <TryACall enabled={assistant.enabled !== false} />
    </div>
  );
}

function TryACall({ enabled }) {
  const [call, setCall] = useState(null);
  const [transcript, setTranscript] = useState([]);
  const [text, setText] = useState('');
  const [phone, setPhone] = useState('98450 11002');
  const [run, busy] = useAction();
  const start = () => run(async () => {
    const r = await post('/api/calls', { phone, contactName: 'Test caller' });
    setCall(r.call); setTranscript([{ from: 'assistant', text: r.say }]);
  });
  const send = () => { if (!text.trim() || !call) return; const t = text; setText(''); run(async () => { setTranscript((x) => [...x, { from: 'caller', text: t }]); const r = await post(`/api/calls/${call.id}/messages`, { text: t }); setTranscript((x) => [...x, { from: 'assistant', text: r.say }]); }); };
  const end = () => run(async () => { const r = await post(`/api/calls/${call.id}/end`, {}); setTranscript((x) => [...x, { from: 'assistant', text: r.say }]); setCall(null); });
  return (
    <Card title={<span className="row gap-6"><IconPlayerPlay size={16} />Try a call</span>}>
      <Body className="col">
        <div className="small muted">Type as a patient calling in any language, Hindi, Kannada, Tamil, Hinglish, whatever your patients actually use, and see exactly what the assistant would say, including when it hands something to the dentist.</div>
        {!call ? (
          <div className="row"><input className="input" style={{ maxWidth: 220 }} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Caller's mobile" /><button className="btn primary" disabled={!enabled || busy} onClick={start}><IconPhoneCall size={16} />Start a test call</button>{!enabled && <span className="tiny muted">Turn the assistant on first.</span>}</div>
        ) : (
          <>
            <div className="list card soft" style={{ maxHeight: 260, overflowY: 'auto' }}>
              {transcript.map((t, i) => <div className="list-item" key={i} style={{ padding: '6px 12px' }}><span className={`pill ${t.from === 'assistant' ? 'accent' : 'outline'}`} style={{ minWidth: 70, textAlign: 'center' }}>{t.from === 'assistant' ? 'Assistant' : 'Caller'}</span><span className="small">{t.text}</span></div>)}
            </div>
            <div className="row"><input className="input" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder="e.g. mujhe kal cleaning ke liye appointment chahiye" autoFocus /><button className="btn primary" disabled={busy || !text.trim()} onClick={send}><IconSend size={16} /></button><button className="btn ghost" disabled={busy} onClick={end}>End call</button></div>
          </>
        )}
      </Body>
    </Card>
  );
}

const LIVE_ROWS = [
  ['email', 'Email', 'Verification codes, password resets and team invitations', 'Set RESEND_API_KEY and MAIL_FROM on the server'],
  ['whatsapp', 'WhatsApp', 'Reminders, recalls and two-way chat with patients', 'Set WHATSAPP_TOKEN, WHATSAPP_APP_SECRET and WHATSAPP_VERIFY_TOKEN on the server, then fill in WhatsApp below'],
  ['sms', 'SMS', 'Login codes and SMS reminders (DLT-registered in India)', 'Set MSG91_AUTH_KEY (India) or the TWILIO_* keys on the server, then add your DLT templates below'],
  ['voice', 'Phone calls', 'The AI answers your clinic number in the caller\'s language', 'Set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN on the server, then add your Twilio number below'],
  ['ai', 'Claude AI', 'Patient chat, marketing drafts and the staff assistant understand free-form questions (a rule engine runs without it)', 'Set ANTHROPIC_API_KEY on the server'],
];
/** Which connections are live, and exactly what turns the others on. */
function StatusBoard({ status, cfg }) {
  if (!status) return <div className="skeleton" />;
  const o = status.outbox;
  return (
    <Card title="Connections"><Body className="col gap-8">
      {LIVE_ROWS.map(([k, name, what, how]) => <div className="review-row" key={k}>
        <span className={`review-dot ${status.server[k] ? 'ok' : ''}`}>{status.server[k] ? '✓' : '–'}</span>
        <div className="grow"><div className="small strong">{name} <Pill tone={status.server[k] ? 'good' : 'warn'}>{status.server[k] ? 'Live' : 'Not connected'}</Pill></div><div className="tiny muted">{what}{status.server[k] ? '' : `. ${how}.`}</div></div>
      </div>)}
      <div className="review-row"><span className={`review-dot ${status.clinic.googleReview ? 'ok' : ''}`}>{status.clinic.googleReview ? '✓' : '–'}</span><div className="grow"><div className="small strong">Google reviews <Pill tone={status.clinic.googleReview ? 'good' : 'warn'}>{status.clinic.googleReview ? 'Link added' : 'No link yet'}</Pill></div><div className="tiny muted">Thank-you messages ask happy patients for a review. {status.clinic.googleReview ? '' : 'Add your Google review link under Marketing.'}</div></div></div>
      <div className="review-row"><span className={`review-dot ${status.clinic.webhooks ? 'ok' : ''}`}>{status.clinic.webhooks ? '✓' : '–'}</span><div className="grow"><div className="small strong">Webhooks <Pill tone={status.clinic.webhooks ? 'good' : 'outline'}>{status.clinic.webhooks ? `${status.clinic.webhooks} active` : 'None'}</Pill></div><div className="tiny muted">Send events to billing, analytics or automation tools such as Zapier. Add one below.</div></div></div>
      {(o.simulated > 0 || o.failed > 0) && <div className="callout small">{o.sent} messages delivered, {o.simulated} waiting in the outbox because no WhatsApp or SMS provider is connected{o.failed ? `, ${o.failed} failed` : ''}.</div>}
    </Body></Card>
  );
}
