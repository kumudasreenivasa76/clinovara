import React, { useEffect, useState } from 'react';
import { IconSearch, IconPlus, IconUpload, IconDownload, IconId, IconUsers, IconCalendarPlus, IconMessage, IconPencil, IconCheck, IconShieldLock } from '@tabler/icons-react';
import { get, post, patch, downloadFile } from '../lib/api.js';
import { fmtWhen, fmtDate, fullName, fmtPhone, fmtMoney, ago, LANG_NAME } from '../lib/format.js';
import { Card, Body, Pill, Avatar, Empty, usePoll, useAction, Modal, Field, Stat, Seg } from '../components/ui.jsx';
import PatientRecord from './PatientRecord.jsx';
import { navigate } from '../App.jsx';
import { IS_US, u, DIAL } from '../lib/region.js';

const HEARD = ['Google search', 'Google Maps', 'Friend or family', 'Instagram or Facebook', 'Walked past', 'Doctor referral', 'Other'];
export default function Patients({ hash, branch, locations }) {
  const params = new URLSearchParams(hash.split('?')[1] || '');
  const [q, setQ] = useState('');
  const { data, reload } = usePoll(() => get(`/api/patients?q=${encodeURIComponent(q)}${branch ? `&locationId=${branch}` : ''}`), [q, branch], 0);
  const settings = usePoll(() => get('/api/settings'), []);
  const [open, setOpen] = useState(params.get('id') || null);
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const list = data || [];
  return (
    <>
      <div className="page-head">
        <div><h1>Patients</h1><p>Everyone on file{branch ? u(' at this office', ' at this branch') : ''}, with {u('insurance', 'ABHA, insurance or scheme')}, language, and family links. Import from your existing PMS or EHR with a CSV.</p></div>
        <div className="row"><a className="btn" href="/api/patients/export.csv" download><IconDownload size={16} />Export CSV</a><button className="btn" onClick={() => setImporting(true)}><IconUpload size={16} />Import CSV</button><button className="btn primary" onClick={() => setCreating(true)}><IconPlus size={16} />Add patient</button></div>
      </div>
      <div className="grid four mb-16">
        <Stat value={list.length} label="Patients" />
        {IS_US ? <Stat value={list.filter((p) => p.insurance?.type && p.insurance.type !== 'self').length} label="With insurance on file" hint="PPO, HMO, Medicaid or Medicare" tone="accent" /> : <Stat value={list.filter((p) => p.abhaNumber).length} label="With ABHA ID" hint="Ayushman Bharat Health Account" tone="accent" />}
        <Stat value={list.filter((p) => p.insurance?.type && p.insurance.type !== 'self').length} label="Insurance or scheme on file" />
        <Stat value={list.filter((p) => p.nextRecallDue && p.nextRecallDue < new Date().toISOString().slice(0, 10) && !p.upcoming).length} label="Overdue for recall" tone="warn" />
      </div>
      <Card>
        <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--border)' }} className="row"><IconSearch size={16} className="faint" /><input className="input" style={{ padding: '6px 10px' }} placeholder="Search by name, mobile, ABHA, or date of birth" value={q} onChange={(e) => setQ(e.target.value)} autoFocus /></div>
        <table className="table">
          <thead><tr><th>Patient</th><th>Mobile</th><th>Branch</th><th>Language</th><th>{u('Insurance', 'Insurance / scheme')}</th>{!IS_US && <th>ABHA</th>}<th>Last visit</th><th>Next</th></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id} style={{ cursor: 'pointer' }} onClick={() => setOpen(p.id)}>
                <td style={{ minWidth: 190 }}><div className="row"><Avatar patient={p} /><div><div className="small strong">{fullName(p)}</div><div className="tiny muted">{p.dob}{p.gender ? ` · ${p.gender}` : ''}{p.family?.length ? ` · family of ${p.family.length + 1}` : ''}</div></div></div></td>
                <td className="small" style={{ whiteSpace: "nowrap" }}>{fmtPhone(p.phone)}</td>
                <td className="small muted">{locations.find((l) => l.id === p.locationId)?.name || '—'}</td>
                <td className="small">{LANG_NAME[p.preferredLanguage] || p.preferredLanguage}</td>
                <td className="small" style={{ minWidth: 130 }}>{p.insurance?.carrier ? <><Pill tone={p.insurance.verified ? 'good' : 'outline'}>{p.insurance.carrier}</Pill></> : <span className="muted">Self-pay</span>}</td>
                {!IS_US && <td className="small mono" style={{ whiteSpace: "nowrap" }}>{p.abhaNumber || <span className="faint">—</span>}</td>}
                <td className="small muted" style={{ whiteSpace: "nowrap" }}>{p.lastVisit ? fmtDate(p.lastVisit) : '—'}</td>
                <td className="small" style={{ whiteSpace: "nowrap" }}>{p.upcoming ? fmtWhen(p.upcoming.start) : p.nextRecallDue ? <span style={{ color: p.nextRecallDue < new Date().toISOString().slice(0, 10) ? 'var(--warn)' : undefined }}>Recall {fmtDate(p.nextRecallDue)}</span> : '—'}</td>
              </tr>
            ))}
            {list.length === 0 && <tr><td colSpan={8}><Empty icon={<IconUsers size={28} />}>No patients match.</Empty></td></tr>}
          </tbody>
        </table>
      </Card>
      {open && settings.data && <PatientProfile id={open} settings={settings.data} onClose={() => setOpen(null)} onChange={reload} />}
      {creating && settings.data && <PatientForm settings={settings.data} onClose={() => setCreating(false)} onDone={() => { setCreating(false); reload(); }} />}
      {importing && <ImportCsv onClose={() => setImporting(false)} onDone={() => { setImporting(false); reload(); }} />}
    </>
  );
}

const TYPE_LABEL = IS_US ? { private: 'PPO', pmjay: 'Medicaid / CHIP', cghs: 'Medicare Advantage', esic: 'Membership plan', corporate: 'HMO / DHMO', self: 'Self-pay' } : { private: 'Private / TPA', pmjay: 'PM-JAY', cghs: 'CGHS', esic: 'ESIC', corporate: 'Corporate', self: 'Self-pay' };


/** Where a message got to: delivered and read come back from WhatsApp / SMS; blocked means no consent. */
export function DeliveryPill({ c }) {
  const st = c.delivery === 'blocked' ? 'blocked' : c.deliveryStatus || c.delivery;
  const map = { read: ['good', 'Read'], delivered: ['good', 'Delivered'], sent: ['accent', 'Sent'], queued: ['outline', 'Sending'], failed: ['bad', 'Failed'], blocked: ['warn', 'Not sent: no consent'], simulated: ['outline', 'Not sent (no provider)'] };
  const [tone, label] = map[st] || ['outline', st || ''];
  return label ? <Pill tone={tone}>{label}</Pill> : null;
}

/** DPDP Act: what the patient agreed to, the record of each change, a copy of their data, and erasure. */
function PrivacyPanel({ p, onChanged, onErased }) {
  const [c, setC] = useState(null);
  const [run, busy] = useAction();
  const load = () => get(`/api/patients/${p.id}/consent`).then(setC).catch(() => {});
  useEffect(() => { load(); }, [p.id]); // eslint-disable-line
  if (!c) return null;
  const change = (purpose, granted) => run(async () => { await post(`/api/patients/${p.id}/consent`, { purpose, granted, source: 'staff', note: granted ? 'Patient agreed' : 'Patient asked to stop' }); load(); onChanged(); }, 'Consent updated');
  const erase = () => {
    if (!window.confirm(`Erase ${fullName(p)}'s personal details? Name, phone, email, forms and message text are removed. Visits, payments and clinical notes are kept, as the law requires. This cannot be undone.`)) return;
    run(async () => { await post(`/api/patients/${p.id}/erase`, { confirm: 'ERASE', reason: 'Patient request' }); onErased(); }, 'Personal details erased');
  };
  const row = (purpose) => (
    <div className="row between" key={purpose}>
      <div><div className="small strong">{c.purposes[purpose]}</div><div className="tiny muted">{purpose === 'marketing' ? 'Needs the patient’s clear yes.' : 'Allowed for care until the patient says STOP ALL.'}</div></div>
      <div className="row gap-6"><Pill tone={c.current[purpose] ? 'good' : 'warn'}>{c.current[purpose] ? 'Agreed' : 'No'}</Pill><button className="btn sm" disabled={busy} onClick={() => change(purpose, !c.current[purpose])}>{c.current[purpose] ? 'Record a no' : 'Record a yes'}</button></div>
    </div>
  );
  return (
    <div className="col gap-12">
      <Card soft><Body className="col gap-12">{row('reminders')}{row('marketing')}<div className="tiny muted">Patients can also reply STOP, STOP ALL or START on WhatsApp or SMS, in English or their own language.</div></Body></Card>
      <Card soft title="Consent history"><div className="list">{[...c.history].reverse().map((h) => <div className="list-item" key={h.id}><div className="grow small"><b>{h.purpose}</b>: {h.granted ? 'agreed' : 'withdrawn'} <span className="muted">· {h.source} · {h.by}{h.note ? ` · ${h.note}` : ''}</span></div><span className="tiny faint">{ago(h.at)}</span></div>)}{c.history.length === 0 && <Empty>No changes recorded yet.</Empty>}</div></Card>
      <div className="row gap-6"><button className="btn sm" disabled={busy} onClick={() => run(() => downloadFile(`/api/patients/${p.id}/export`, `patient-${p.id}.json`), 'Downloaded')}><IconDownload size={14} />Copy of their data</button><button className="btn sm ghost" disabled={busy || p.erasedAt} onClick={erase}><IconShieldLock size={14} />Erase personal details</button><span className="tiny muted">Owners and admins only.</span></div>
    </div>
  );
}

function PatientProfile({ id, settings, onClose, onChange }) {
  const [p, setP] = useState(null);
  const [editing, setEditing] = useState(false);
  const [ver, setVer] = useState(0);
  const load = () => get(`/api/patients/${id}`).then(setP).catch(() => {});
  useEffect(() => { load(); }, [id]); // eslint-disable-line
  return (
    <>
      <PatientRecord patientId={id} role="desk" reloadKey={ver} onClose={onClose} onChanged={onChange}
        actions={<>
          <button className="btn" title="Book" aria-label="Book" onClick={() => { onClose(); navigate(`#/schedule?patient=${id}`); }}><IconCalendarPlus size={18} /><span className="lbl">Book</span></button>
          <button className="btn" title="Message" aria-label="Message" onClick={() => { onClose(); navigate('#/messages'); }}><IconMessage size={18} /><span className="lbl">Message</span></button>
          <button className="btn" title="Edit details" aria-label="Edit details" disabled={!p} onClick={() => setEditing(true)}><IconPencil size={18} /><span className="lbl">Edit details</span></button>
        </>}
        extraTabs={[{ id: 'privacy', label: 'Consent & privacy', icon: IconShieldLock, render: ({ reload }) => (p ? <PrivacyPanel p={p} onChanged={() => { load(); reload(); }} onErased={() => { onChange(); onClose(); }} /> : null) }]} />
      {editing && p && <PatientForm settings={settings} patient={p} onClose={() => setEditing(false)} onDone={() => { setEditing(false); load(); setVer((v) => v + 1); onChange(); }} />}
    </>
  );
}

export function PatientForm({ settings, patient, onClose, onDone }) {
  const [f, setF] = useState(patient ? { ...patient, insurance: { ...patient.insurance } } : { firstName: '', lastName: '', dob: '', gender: '', phone: '', email: '', abhaNumber: '', abhaAddress: '', preferredLanguage: settings.locale?.defaultLanguage || 'en', locationId: settings.locations[0]?.id, city: 'Bengaluru', address: '', notes: '', insurance: { type: 'self', carrier: '', memberId: '', groupNumber: '', tpa: '' } });
  const [run, busy] = useAction();
  const set = (k, v) => setF({ ...f, [k]: v });
  const ins = (k, v) => setF({ ...f, insurance: { ...f.insurance, [k]: v } });
  return (
    <Modal title={patient ? 'Edit patient' : 'Add patient'} onClose={onClose} wide footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || !f.firstName || !f.lastName} onClick={() => run(async () => { if (patient) await patch(`/api/patients/${patient.id}`, f); else await post('/api/patients', f); onDone(); }, patient ? 'Patient updated' : 'Patient added')}><IconCheck size={16} />Save</button></>}>
      <div className="grid three">
        <Field label="First name"><input className="input" value={f.firstName} onChange={(e) => set('firstName', e.target.value)} autoFocus /></Field>
        <Field label="Last name"><input className="input" value={f.lastName} onChange={(e) => set('lastName', e.target.value)} /></Field>
        <Field label="Gender"><select className="input" value={f.gender || ''} onChange={(e) => set('gender', e.target.value)}><option value="">—</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select></Field>
        <Field label="Date of birth"><input className="input" type="date" value={f.dob || ''} onChange={(e) => set('dob', e.target.value)} /></Field>
        <Field label={`Mobile (+${DIAL})`}><input className="input" value={f.phone || ''} onChange={(e) => set('phone', e.target.value)} placeholder={u('512 555 0123', '98450 12345')} /></Field>
        <Field label="Email"><input className="input" value={f.email || ''} onChange={(e) => set('email', e.target.value)} /></Field>
        {!IS_US && <><Field label="ABHA number"><input className="input mono" value={f.abhaNumber || ''} onChange={(e) => set('abhaNumber', e.target.value)} placeholder="91-2345-6789-0123" /></Field>
        <Field label="ABHA address"><input className="input mono" value={f.abhaAddress || ''} onChange={(e) => set('abhaAddress', e.target.value)} placeholder="name@abdm" /></Field></>}
        <Field label="Preferred language"><select className="input" value={f.preferredLanguage || 'en'} onChange={(e) => set('preferredLanguage', e.target.value)}>{(settings.locale?.languages || []).map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}</select></Field>
        <Field label="Home branch"><select className="input" value={f.locationId || ''} onChange={(e) => set('locationId', e.target.value)}>{settings.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></Field>
        <Field label="City"><input className="input" value={f.city || ''} onChange={(e) => set('city', e.target.value)} /></Field>
        <Field label="Address"><input className="input" value={f.address || ''} onChange={(e) => set('address', e.target.value)} /></Field>
      </div>
      <div className="divider" />
      <div className="grid three">
        <Field label="Coverage"><select className="input" value={f.insurance?.type || 'self'} onChange={(e) => ins('type', e.target.value)}>{(settings.insuranceOptions || []).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></Field>
        {f.insurance?.type !== 'self' && <><Field label="Insurer / scheme name"><input className="input" value={f.insurance?.carrier || ''} onChange={(e) => ins('carrier', e.target.value)} /></Field><Field label="Policy / member ID"><input className="input" value={f.insurance?.memberId || ''} onChange={(e) => ins('memberId', e.target.value)} /></Field><Field label="TPA"><input className="input" value={f.insurance?.tpa || ''} onChange={(e) => ins('tpa', e.target.value)} /></Field><Field label="Group number"><input className="input" value={f.insurance?.groupNumber || ''} onChange={(e) => ins('groupNumber', e.target.value)} /></Field></>}
      </div>
      <Field label="How did they hear about us?"><select className="input" value={f.source || ''} onChange={(e) => set('source', e.target.value)}><option value="">Not recorded</option>{HEARD.map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Notes"><textarea className="input" value={f.notes || ''} onChange={(e) => set('notes', e.target.value)} /></Field>
    </Modal>
  );
}

function ImportCsv({ onClose, onDone }) {
  const [csv, setCsv] = useState('');
  const [result, setResult] = useState(null);
  const [run, busy] = useAction();
  return (
    <Modal title="Import patients from CSV" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Close</button><button className="btn primary" disabled={busy || !csv.trim()} onClick={() => run(async () => { const r = await post('/api/patients/import', { csv }); setResult(r); onDone(); }, 'Import finished')}><IconUpload size={16} />Import</button></>}>
      <div className="callout small">Export from your current software ({u('Dentrix, Open Dental, Eaglesoft, Curve, Excel…', 'Dentee, Carestack, Practo, Excel…')}) and paste or upload the CSV. Recognised columns: name or first/last name, mobile, DOB (dd/mm/yyyy or yyyy-mm-dd), gender, ABHA, insurer, policy no, TPA, branch, language, last visit, recall due, notes. Existing patients (same ABHA or mobile + name) are updated, not duplicated.</div>
      <label className="btn" style={{ alignSelf: 'flex-start' }}><IconUpload size={16} />Choose file<input type="file" accept=".csv,text/csv" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) f.text().then(setCsv); }} /></label>
      <textarea className="input mono" style={{ minHeight: 160 }} placeholder={'Name,Mobile,DOB,Insurer,Policy no,Branch\nRavi Kumar,9900011122,15/08/1985,Star Health,SH-1,Whitefield'} value={csv} onChange={(e) => setCsv(e.target.value)} />
      {result && <div className="callout small"><b>{result.created}</b> created, <b>{result.updated}</b> updated{result.errors.length ? <>, {result.errors.length} skipped: {result.errors.slice(0, 5).join('; ')}</> : ''}.</div>}
    </Modal>
  );
}
