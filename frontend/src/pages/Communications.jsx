import React, { useEffect, useState } from 'react';
import { IconSend, IconBell, IconRepeat, IconHeartHandshake, IconPlayerPlay, IconTemplate, IconPencil, IconChartBar, IconDownload } from '@tabler/icons-react';
import { get, post, put, downloadFile } from '../lib/api.js';
import { fmtWhen, fullName, ago, fmtPhone, LANG_NAME } from '../lib/format.js';
import { Card, Body, Pill, Avatar, Empty, usePoll, useAction, Modal, Field, Seg, Stat } from '../components/ui.jsx';
import { PatientPicker } from './Schedule.jsx';
import { DeliveryPill } from './Patients.jsx';

const TYPE_TONE = { reminder: 'info', prep: 'accent', forms: 'accent', recall: 'warn', post_visit: 'good', waitlist: 'violet', treatment: 'warn', token: '', custom: '' };
const TYPE_LABEL = { reminder: 'Reminder', prep: 'Preparation', forms: 'Forms', recall: 'Recall', post_visit: 'Post-visit', waitlist: 'Waitlist offer', treatment: 'Treatment follow-up', token: 'Token', custom: 'Message' };

export default function Communications() {
  const due = usePoll(() => get('/api/communications/due'), [], 10000);
  const outbox = usePoll(() => get('/api/communications?limit=80'), [], 10000);
  const templates = usePoll(() => get('/api/communications/templates'), []);
  const settings = usePoll(() => get('/api/settings'), []);
  const [run, busy] = useAction();
  const [compose, setCompose] = useState(false);
  const [editTpl, setEditTpl] = useState(null);
  const [tplLang, setTplLang] = useState('en');
  const refresh = () => { due.reload(); outbox.reload(); };
  const runKind = (kind, msg) => run(async () => { const r = await post('/api/communications/run', { kind }); refresh(); return r; }, msg);
  const d = due.data;
  const langs = settings.data?.locale?.languages || [{ code: 'en', name: 'English' }];
  const status = usePoll(() => get('/api/integrations/status'), []);
  const live = status.data ? [status.data.server?.whatsapp && 'WhatsApp', status.data.server?.sms && 'SMS'].filter(Boolean) : null;

  return (
    <>
      <div className="page-head">
        <div><h1>Patient communication</h1><p>Practice-approved reminders, preparation instructions, recalls, tokens and post-visit check-ins, sent on WhatsApp in the patient's language. Replies land in the inbox and your team can take over any time.</p></div>
        <div className="row"><button className="btn" onClick={() => setCompose(true)}><IconPencil size={16} />Send a message</button><button className="btn primary" disabled={busy || !d} onClick={() => runKind('all', 'Outreach sent')}><IconPlayerPlay size={16} />Run all due outreach</button></div>
      </div>
      {live && <div className="callout info mb-16 small">{live.length ? `Sending through ${live.join(' and ')}. Every message is recorded in the outbox and in the patient's inbox thread, and its delivery status updates as the provider reports back.` : 'No WhatsApp or SMS provider is connected yet (Settings → Integrations). Messages are recorded in the outbox and in each patient\'s inbox thread, but nothing leaves the system until one is connected.'}</div>}
      <div className="grid three mb-16">
        <Card title={<span className="row gap-6"><IconBell size={16} />Reminders due</span>} actions={d?.reminders?.length > 0 && <button className="btn sm" onClick={() => runKind('reminders', 'Reminders sent')}>Send {d.reminders.length}</button>}>
          <div className="list">{(d?.reminders || []).map((r) => <div className="list-item" key={r.appointment.id + r.hoursBefore}><div className="grow"><div className="small strong">{fullName(r.appointment.patient)}</div><div className="tiny muted">{r.hoursBefore}h before · {fmtWhen(r.appointment.start)} · {r.appointment.visitType?.name} · {r.appointment.location?.name}</div></div></div>)}{d && d.reminders.length === 0 && <div className="empty small">Nothing due.</div>}</div>
        </Card>
        <Card title={<span className="row gap-6"><IconRepeat size={16} />Recalls due</span>} actions={d?.recalls?.length > 0 && <button className="btn sm" onClick={() => runKind('recalls', 'Recall messages sent')}>Send {d.recalls.length}</button>}>
          <div className="list">{(d?.recalls || []).map((r) => <div className="list-item" key={r.patient.id}><div className="grow"><div className="small strong">{fullName(r.patient)}</div><div className="tiny muted">Recall due {r.patient.nextRecallDue} · last visit {r.patient.lastVisit || 'unknown'}</div></div></div>)}{d && d.recalls.length === 0 && <div className="empty small">Everyone overdue has been contacted in the last 2 weeks or has a visit booked.</div>}</div>
        </Card>
        <Card title={<span className="row gap-6"><IconHeartHandshake size={16} />Post-visit check-ins</span>} actions={d?.postVisit?.length > 0 && <button className="btn sm" onClick={() => runKind('post_visit', 'Check-ins sent')}>Send {d.postVisit.length}</button>}>
          <div className="list">{(d?.postVisit || []).map((r) => <div className="list-item" key={r.appointment.id}><div className="grow"><div className="small strong">{fullName(r.appointment.patient)}</div><div className="tiny muted">{r.appointment.visitType?.name} · completed {ago(r.appointment.completedAt)}</div></div></div>)}{d && d.postVisit.length === 0 && <div className="empty small">Nothing due.</div>}</div>
        </Card>
      </div>
      <DeliveryReport />
      <div className="grid side">
        <Card title="Outbox">
          <div className="list" style={{ maxHeight: 560, overflow: 'auto' }}>
            {(outbox.data || []).map((c) => (
              <div className="list-item start" key={c.id}>
                <Avatar patient={c.patient} />
                <div className="grow">
                  <div className="row between"><div className="row gap-6 wrap"><span className="small strong">{fullName(c.patient)}</span><Pill tone={TYPE_TONE[c.type]}>{TYPE_LABEL[c.type] || c.type}</Pill><span className="tiny faint">{c.channel} · {c.by || 'Clinovara'}{c.lang && c.lang !== 'en' ? ` · ${LANG_NAME[c.lang] || c.lang}` : ''}</span><DeliveryPill c={c} /></div><span className="tiny faint">{ago(c.sentAt)}</span></div>
                  <div className="small muted" style={{ marginTop: 4 }}>{c.body}</div>
                  {(c.deliveryError || c.blockedReason) && <div className="tiny" style={{ color: 'var(--bad)', marginTop: 2 }}>{c.blockedReason ? `Not sent: ${c.blockedReason}` : c.deliveryError}</div>}
                </div>
              </div>
            ))}
            {outbox.data?.length === 0 && <Empty>No messages sent yet.</Empty>}
          </div>
        </Card>
        <Card title={<span className="row gap-6"><IconTemplate size={16} />Approved templates</span>} actions={<Seg value={tplLang} onChange={setTplLang} options={langs.map((l) => ({ value: l.code, label: l.name }))} />}>
          <div className="list">
            {(templates.data || []).map((t) => <div className="list-item clickable" key={t.id} onClick={() => setEditTpl({ ...t, lang: tplLang })}><div className="grow"><div className="row gap-6"><span className="small strong">{t.name}</span><Pill tone={TYPE_TONE[t.type]}>{TYPE_LABEL[t.type] || t.type}</Pill>{!t.body[tplLang] && <Pill tone="warn">no {langs.find((l) => l.code === tplLang)?.name}</Pill>}</div><div className="tiny muted truncate">{t.body[tplLang] || t.body.en}</div></div></div>)}
          </div>
        </Card>
      </div>
      {compose && <Compose templates={templates.data || []} langs={langs} onClose={() => setCompose(false)} onDone={() => { setCompose(false); refresh(); }} />}
      {editTpl && <Modal title={`${editTpl.name} · ${langs.find((l) => l.code === editTpl.lang)?.name}`} onClose={() => setEditTpl(null)} footer={<><button className="btn" onClick={() => setEditTpl(null)}>Cancel</button><button className="btn primary" onClick={() => run(async () => { await put(`/api/communications/templates/${editTpl.id}`, { body: { [editTpl.lang]: editTpl.body[editTpl.lang] || '' }, name: editTpl.name }); templates.reload(); setEditTpl(null); }, 'Template saved')}>Save</button></>}>
        <Field label="Name"><input className="input" value={editTpl.name} onChange={(e) => setEditTpl({ ...editTpl, name: e.target.value })} /></Field>
        <Field label="Message" hint="Placeholders: {{firstName}} {{practice}} {{visitType}} {{provider}} {{location}} {{when}} {{time}} {{formsLink}} {{treatment}} {{token}}"><textarea className="input" style={{ minHeight: 120 }} value={editTpl.body[editTpl.lang] || ''} placeholder={editTpl.body.en} onChange={(e) => setEditTpl({ ...editTpl, body: { ...editTpl.body, [editTpl.lang]: e.target.value } })} /></Field>
        {editTpl.lang !== 'en' && <div className="tiny muted">English version: {editTpl.body.en}</div>}
      </Modal>}
    </>
  );
}

function Compose({ templates, langs, onClose, onDone }) {
  const [patient, setPatient] = useState(null);
  const [templateId, setTemplateId] = useState('');
  const [body, setBody] = useState('');
  const [appointmentId, setAppointmentId] = useState('');
  const [lang, setLang] = useState('');
  const [channel, setChannel] = useState('');
  const [appts, setAppts] = useState([]);
  const [preview, setPreview] = useState('');
  const [run, busy] = useAction();
  useEffect(() => { if (patient) { get(`/api/appointments?patientId=${patient.id}`).then((a) => setAppts(a.filter((x) => ['scheduled', 'confirmed'].includes(x.status)))); setLang(patient.preferredLanguage || 'en'); } }, [patient]);
  useEffect(() => { if (!patient) return; post('/api/communications/preview', { patientId: patient.id, appointmentId: appointmentId || undefined, templateId: templateId || undefined, body: templateId ? undefined : body, lang: lang || undefined }).then((r) => setPreview(r.body)).catch(() => {}); }, [patient, templateId, body, appointmentId, lang]);
  return (
    <Modal title="Send a message" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || !patient || !preview.trim()} onClick={() => run(async () => { await post('/api/communications/send', { patientId: patient.id, templateId: templateId || undefined, body: templateId ? undefined : body, appointmentId: appointmentId || undefined, lang: lang || undefined, channel: channel || undefined }); onDone(); }, 'Message sent')}><IconSend size={16} />Send</button></>}>
      <Field label="Patient"><PatientPicker value={patient} onChange={setPatient} autoFocus /></Field>
      <div className="grid two">
        <Field label="Template"><select className="input" value={templateId} onChange={(e) => setTemplateId(e.target.value)}><option value="">Write my own</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>
        <Field label="About appointment"><select className="input" value={appointmentId} onChange={(e) => setAppointmentId(e.target.value)}><option value="">None</option>{appts.map((a) => <option key={a.id} value={a.id}>{fmtWhen(a.start)} · {a.visitType?.name}</option>)}</select></Field>
        <Field label="Language"><select className="input" value={lang} onChange={(e) => setLang(e.target.value)}>{langs.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}</select></Field>
        <Field label="Channel"><select className="input" value={channel} onChange={(e) => setChannel(e.target.value)}><option value="">Default (WhatsApp)</option><option value="whatsapp">WhatsApp</option><option value="sms">SMS</option></select></Field>
      </div>
      {!templateId && <Field label="Message"><textarea className="input" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Hi {{firstName}}, …" /></Field>}
      {patient && preview && <div className="callout small"><div className="tiny muted mb-8">Preview to {fmtPhone(patient.phone)}</div>{preview}</div>}
    </Modal>
  );
}

const CHANNEL_NAME = { whatsapp: 'WhatsApp', sms: 'SMS' };
const typeName = (t) => TYPE_LABEL[t] || (t.charAt(0).toUpperCase() + t.slice(1)).replace(/_/g, ' ');
const pct = (v) => (v == null ? '—' : `${v}%`);

/** Clinic-wide view of where messages got to: delivered, waiting, failed (and why), or never sent. */
function DeliveryReport() {
  const [days, setDays] = useState('30');
  const [channel, setChannel] = useState('all');
  const [run, busy] = useAction();
  const rep = usePoll(() => get(`/api/communications/report?days=${days}&channel=${channel}`), [days, channel], 15000);
  const r = rep.data; const t = r?.totals;
  const waiting = t ? t.sent + t.queued : 0;
  const reached = t ? t.read + t.delivered : 0;
  const finalCount = t ? reached + t.failed : 0;
  const notSent = t ? t.blocked + t.not_sent : 0;
  return (
    <div className="mb-16">
      <div className="row between wrap gap-8 mb-8">
        <div className="row gap-6"><IconChartBar size={16} /><b>Delivery report</b><span className="tiny muted">WhatsApp and SMS, as the providers report back</span></div>
        <div className="row gap-8 wrap">
          <Seg value={channel} onChange={setChannel} options={[{ value: 'all', label: 'All' }, { value: 'whatsapp', label: 'WhatsApp' }, { value: 'sms', label: 'SMS' }]} />
          <Seg value={days} onChange={setDays} options={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }]} />
          <button className="btn sm" disabled={busy} onClick={() => run(() => downloadFile(`/api/communications/report.csv?days=${days}&channel=${channel}`))}><IconDownload size={14} />CSV</button>
        </div>
      </div>
      <div className="grid four mb-16">
        <Stat value={pct(t?.rate)} label="Delivered" hint={t ? (finalCount ? `${reached} of ${finalCount} with a final report reached the phone` : 'No final reports yet') : ''} tone={t?.rate == null ? '' : t.rate >= 90 ? 'good' : t.rate >= 70 ? 'warn' : 'bad'} />
        <Stat value={t ? waiting : null} label="Waiting for a report" hint="Accepted by the provider, no final status yet" />
        <Stat value={t ? t.failed : null} label="Failed" hint={r?.reasons?.[0] ? `Most often: ${r.reasons[0].reason}` : 'None in this period'} tone={t?.failed ? 'bad' : 'good'} />
        <Stat value={t ? notSent : null} label="Not sent" hint={t ? `${t.blocked} no consent · ${t.not_sent} no provider connected` : ''} tone={notSent ? 'warn' : ''} />
      </div>
      <div className="grid two">
        <Card title="By message type">
          {r?.byType?.length ? (
            <table className="table"><thead><tr><th>Message</th><th>Sent</th><th>Delivered</th><th>Failed</th><th>Not sent</th></tr></thead>
              <tbody>{r.byType.map((x) => <tr key={x.type}><td><Pill tone={TYPE_TONE[x.type]}>{typeName(x.type)}</Pill></td><td>{x.total - x.blocked - x.not_sent}</td><td>{pct(x.rate)}</td><td style={{ color: x.failed ? 'var(--bad)' : undefined }}>{x.failed}</td><td>{x.blocked + x.not_sent}</td></tr>)}</tbody>
            </table>
          ) : <Body><Empty>No messages in this period.</Empty></Body>}
          {r && Object.keys(r.byChannel).length > 1 && <Body><div className="row gap-16 small muted">{Object.entries(r.byChannel).map(([k, v]) => <span key={k}><b>{CHANNEL_NAME[k] || k}</b>: {pct(v.rate)} delivered, {v.failed} failed</span>)}</div></Body>}
        </Card>
        <Card title="Failed messages">
          <Body className="col gap-12">
            {r?.reasons?.length > 0 && <div className="col gap-4">{r.reasons.map((x) => <div className="row between small" key={x.reason}><span>{x.reason}</span><b>{x.count}</b></div>)}</div>}
            <div className="list" style={{ maxHeight: 280, overflow: 'auto' }}>
              {(r?.failures || []).map((f) => <div className="list-item" key={f.id}><div className="grow"><div className="row gap-6 wrap"><span className="small strong">{f.patient?.name || 'Unknown patient'}</span><span className="tiny faint">{f.patient?.phone ? fmtPhone(f.patient.phone) : ''} · {typeName(f.type)} · {CHANNEL_NAME[f.channel] || f.channel} · {ago(f.sentAt)}</span></div><div className="tiny" style={{ color: 'var(--bad)' }}>{f.error}</div></div></div>)}
              {r && r.failures.length === 0 && <Empty>No failed messages in this period.</Empty>}
            </div>
          </Body>
        </Card>
      </div>
    </div>
  );
}
