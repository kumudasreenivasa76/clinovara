import React, { useEffect, useMemo, useRef, useState } from 'react';
import { IconArrowLeft, IconHeartbeat, IconStethoscope, IconSignature, IconCamera, IconFileText, IconClipboardText, IconPhoto, IconNotes, IconCalendarEvent, IconDental, IconMessage, IconAlertTriangle, IconPrinter, IconPencil, IconCheck, IconX, IconChevronDown, IconTrash, IconSend, IconLayoutGrid, IconClock } from '@tabler/icons-react';
import { get, post, patch, del } from '../lib/api.js';
import { fmtDate, fmtWhen, fmtTime, fmtPhone, fmtMoney, fullName, initials, ago, LANG_NAME } from '../lib/format.js';
import { Pill, Empty, useAction } from '../components/ui.jsx';
import { IS_US } from '../lib/region.js';

/**
 * The patient record, built for a tablet at the chair: big touch targets, one scrolling page per section,
 * and a dock at the bottom to add notes before or after treatment, take a consent signature or a photo.
 * Shared by the front desk (Patients) and the dentist (chart). Everything a clinic records here is optional.
 *
 * props: patientId, role ('desk' | 'doctor'), providerId, onClose,
 *        actions (header buttons), extraTabs [{ id, label, icon, render }], onChanged
 */
export default function PatientRecord({ patientId, role = 'desk', providerId, onClose, actions, extraTabs = [], onChanged, initialTab, reloadKey }) {
  const [rec, setRec] = useState(null);
  const [settings, setSettings] = useState(null);
  const [tab, setTab] = useState(initialTab || 'summary');
  const [sheet, setSheet] = useState(null); // { kind: 'note', phase, note? } | { kind: 'consent' } | { kind: 'photo' } | { kind: 'doc', doc }
  const load = () => get(`/api/patients/${patientId}/record`).then(setRec).catch(() => {});
  useEffect(() => { load(); }, [patientId, reloadKey]); // eslint-disable-line
  useEffect(() => { get('/api/settings').then(setSettings).catch(() => {}); }, []);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !sheet) onClose?.(); };
    window.addEventListener('keydown', onKey);
    document.body.classList.add('pr-lock');
    return () => { window.removeEventListener('keydown', onKey); document.body.classList.remove('pr-lock'); };
  }, [sheet, onClose]);
  const changed = () => { load(); onChanged?.(); };

  if (!rec) return <div className="pr-overlay"><div className="pr-loading"><div className="spin" /></div></div>;
  const p = rec.patient;
  const age = p.dob ? Math.floor((Date.now() - new Date(p.dob)) / (365.25 * 86400000)) : null;
  const tabs = [
    { id: 'summary', label: 'Summary', icon: IconLayoutGrid },
    { id: 'notes', label: 'Clinical notes', icon: IconNotes, count: rec.notes.length },
    { id: 'forms', label: 'Forms', icon: IconClipboardText, count: rec.packets.length },
    { id: 'documents', label: 'Documents', icon: IconFileText, count: rec.documents.length },
    { id: 'photos', label: 'Photos & X-rays', icon: IconPhoto, count: rec.imageCount },
    { id: 'visits', label: 'Visits', icon: IconCalendarEvent, count: rec.appointments.length },
    { id: 'treatment', label: 'Treatment', icon: IconDental, count: rec.plans.length },
    { id: 'messages', label: 'Messages', icon: IconMessage, count: rec.communications.length },
    ...extraTabs,
  ];
  const extra = extraTabs.find((x) => x.id === tab);

  return (
    <div className="pr-overlay" role="dialog" aria-modal="true" aria-label={`${fullName(p)} record`}>
      <header className="pr-head">
        <button className="pr-back" onClick={onClose} aria-label="Close record"><IconArrowLeft size={22} /></button>
        <div className="pr-avatar">{initials(p)}</div>
        <div className="pr-who">
          <div className="pr-name">{fullName(p)}</div>
          <div className="pr-meta">{[age != null ? `${age} yrs` : null, p.gender, fmtPhone(p.phone), LANG_NAME[p.preferredLanguage]].filter(Boolean).join(' · ')}</div>
        </div>
        <div className="pr-actions">{actions}</div>
      </header>
      {(rec.alerts.length > 0 || rec.today) && (
        <div className="pr-strip">
          {rec.today && <span className="pr-chip today"><IconClock size={14} />Today {fmtTime(rec.today.start)} · {rec.today.visitType}{rec.today.provider ? ` · ${rec.today.provider}` : ''}</span>}
          {rec.alerts.map((a, i) => <span key={i} className={`pr-chip ${a.level === 'high' ? 'bad' : a.level === 'medium' ? 'warn' : ''}`}>{a.level === 'high' && <IconAlertTriangle size={14} />}{a.text}</span>)}
        </div>
      )}
      <nav className="pr-tabs" aria-label="Record sections">
        {tabs.map((t) => <button key={t.id} className={`pr-tab ${tab === t.id ? 'on' : ''}`} onClick={() => setTab(t.id)}>{t.icon && <t.icon size={18} />}{t.label}{t.count ? <span className="pr-count">{t.count}</span> : null}</button>)}
      </nav>
      <main className="pr-body">
        {tab === 'summary' && <Summary rec={rec} role={role} onTab={setTab} onAdd={(phase) => setSheet({ kind: 'note', phase })} />}
        {tab === 'notes' && <Notes rec={rec} onAdd={(phase) => setSheet({ kind: 'note', phase })} onEdit={(note) => setSheet({ kind: 'note', phase: note.phase, note })} />}
        {tab === 'forms' && <Forms rec={rec} role={role} />}
        {tab === 'documents' && <Documents rec={rec} onOpen={(doc) => setSheet({ kind: 'doc', doc })} onConsent={() => setSheet({ kind: 'consent' })} />}
        {tab === 'photos' && <Photos patientId={patientId} onAdd={() => setSheet({ kind: 'photo' })} version={rec.imageCount} onChanged={changed} />}
        {tab === 'visits' && <Visits rec={rec} />}
        {tab === 'treatment' && <Treatment rec={rec} />}
        {tab === 'messages' && <Messages rec={rec} />}
        {extra && <div className="pr-extra">{extra.render({ reload: changed })}</div>}
      </main>
      <div className="pr-dock">
        <button className="pr-dock-btn" onClick={() => setSheet({ kind: 'note', phase: 'before' })}><IconHeartbeat size={22} /><span>Before treatment</span></button>
        <button className="pr-dock-btn" onClick={() => setSheet({ kind: 'note', phase: 'after' })}><IconStethoscope size={22} /><span>After treatment</span></button>
        <button className="pr-dock-btn" onClick={() => setSheet({ kind: 'consent' })}><IconSignature size={22} /><span>Consent</span></button>
        <button className="pr-dock-btn" onClick={() => setSheet({ kind: 'photo' })}><IconCamera size={22} /><span>Photo</span></button>
      </div>
      {sheet?.kind === 'note' && <NoteSheet rec={rec} settings={settings} role={role} phase={sheet.phase} note={sheet.note} onClose={() => setSheet(null)} onSaved={() => { setSheet(null); setTab('notes'); changed(); }} />}
      {sheet?.kind === 'consent' && <ConsentSheet rec={rec} providerId={providerId} settings={settings} onClose={() => setSheet(null)} onSaved={() => { setSheet(null); setTab('documents'); changed(); }} />}
      {sheet?.kind === 'photo' && <PhotoSheet patientId={patientId} onClose={() => setSheet(null)} onSaved={() => { setSheet(null); setTab('photos'); changed(); }} />}
      {sheet?.kind === 'doc' && <DocSheet doc={sheet.doc} patient={p} onClose={() => setSheet(null)} />}
    </div>
  );
}

/* ───────────── sections ───────────── */

function Section({ title, action, children }) {
  return <section className="pr-card"><div className="pr-card-head"><h3>{title}</h3>{action}</div><div className="pr-card-body">{children}</div></section>;
}
const Line = ({ k, children }) => <div className="pr-line"><span>{k}</span><b>{children || '—'}</b></div>;

function Summary({ rec, role, onTab, onAdd }) {
  const h = rec.health; const v = rec.lastVitals; const p = rec.patient;
  const next = rec.appointments.filter((a) => ['scheduled', 'confirmed'].includes(a.status) && a.start > new Date().toISOString()).sort((a, b) => a.start.localeCompare(b.start))[0];
  const last = rec.appointments.find((a) => a.status === 'completed');
  const openPlan = rec.plans.find((t) => t.status !== 'closed' && t.items.some((i) => ['recommended', 'accepted'].includes(i.status)));
  const latest = rec.notes.slice(0, 2);
  return (
    <div className="pr-grid">
      <Section title="Health" action={<button className="pr-link" onClick={() => onTab('forms')}>Forms</button>}>
        {h ? <>
          <Line k="Conditions">{(h.medicalHistory.conditions || []).join(', ') || 'None reported'}</Line>
          <Line k="Medicines">{h.medications.list}{h.medications.bloodThinners === 'yes' ? ' · on blood thinners' : ''}</Line>
          <Line k="Allergies">{h.allergies.list}{h.allergies.latex === 'yes' ? ' · latex' : ''}</Line>
          <Line k="Concern">{h.dentalConcerns.concerns}</Line>
          <div className="pr-foot">From the form, updated {ago(h.updatedAt)}</div>
        </> : <div className="pr-empty-line">No health form yet.</div>}
      </Section>
      <Section title="Latest vitals" action={<button className="pr-link" onClick={() => onAdd('before')}>Record</button>}>
        {v ? <>
          <div className="pr-vitals">
            <Vital label="BP" value={v.bpSys ? `${v.bpSys}/${v.bpDia || '–'}` : null} unit="mmHg" />
            <Vital label="Pulse" value={v.pulse} unit="bpm" />
            <Vital label="Sugar" value={v.sugar} unit="mg/dL" />
            <Vital label="SpO2" value={v.spo2} unit="%" />
          </div>
          {v.flags.map((f, i) => <div key={i} className={`pr-flag ${f.level}`}><IconAlertTriangle size={14} />{f.text}</div>)}
          <div className="pr-foot">Recorded {ago(v.at)}</div>
        </> : <div className="pr-empty-line">No vitals recorded. Tap Before treatment to add them.</div>}
      </Section>
      <Section title="Visits">
        <Line k="Next">{next ? `${fmtWhen(next.start)} · ${next.visitType || ''}` : 'Not booked'}</Line>
        <Line k="Last">{last ? `${fmtDate(last.start)} · ${last.visitType || ''}` : '—'}</Line>
        <Line k="Open treatment">{openPlan ? openPlan.items.filter((i) => ['recommended', 'accepted'].includes(i.status)).map((i) => i.procedure).join(', ') : 'None'}</Line>
        {role === 'desk' && <Line k="Total paid">{fmtMoney(rec.totalPaid) || '—'}</Line>}
      </Section>
      {role === 'desk' && <Section title="Insurance & contact">
        <Line k="Cover">{p.insurance?.type && p.insurance.type !== 'self' ? `${p.insurance.carrier || p.insurance.type}${p.insurance.verified ? ' · verified' : ''}` : 'Self-pay'}</Line>
        {p.insurance?.memberId && <Line k="Member ID">{p.insurance.memberId}</Line>}
        {p.abhaNumber && <Line k="ABHA">{p.abhaNumber}</Line>}
        <Line k="Email">{p.email}</Line>
        {rec.family.length > 0 && <Line k="Same phone as">{rec.family.map((f) => f.name).join(', ')}</Line>}
        {p.notes && <Line k="Notes">{p.notes}</Line>}
      </Section>}
      <Section title="Latest notes" action={<button className="pr-link" onClick={() => onTab('notes')}>All notes</button>}>
        {latest.length ? latest.map((n) => <NoteCard key={n.id} n={n} compact />) : <div className="pr-empty-line">No clinical notes yet.</div>}
      </Section>
    </div>
  );
}
const Vital = ({ label, value, unit }) => <div className="pr-vital"><div className="pr-vital-l">{label}</div><div className="pr-vital-v">{value ?? '—'}</div><div className="pr-vital-u">{value != null ? unit : ''}</div></div>;

const PHASE = { before: ['Before treatment', 'info'], after: ['After treatment', 'good'] };
function NoteCard({ n, compact, onEdit }) {
  const [label, tone] = PHASE[n.phase] || PHASE.after;
  const v = n.vitals;
  return (
    <article className={`pr-note ${compact ? 'compact' : ''}`}>
      <div className="pr-note-head">
        <Pill tone={tone}>{label}</Pill>
        <span className="pr-note-when">{fmtWhen(n.createdAt)} · {n.by || n.provider || 'Staff'}{n.fromVisit ? ' · visit notes' : ''}{n.edits?.length ? ` · edited ${ago(n.edits[n.edits.length - 1].at)}` : ''}</span>
        {onEdit && !n.fromVisit && <button className="pr-icon-btn" onClick={() => onEdit(n)} aria-label="Edit note"><IconPencil size={18} /></button>}
      </div>
      {v && <div className="pr-note-row"><b>Vitals</b><span>{[v.bpSys && `BP ${v.bpSys}/${v.bpDia || '–'}`, v.pulse && `pulse ${v.pulse}`, v.sugar && `sugar ${v.sugar}${v.sugarType ? ` (${v.sugarType.replace('_', ' ')})` : ''}`, v.spo2 && `SpO2 ${v.spo2}%`, v.temp && `${v.temp}°C`].filter(Boolean).join(' · ')}</span></div>}
      {n.flags?.map((f, i) => <div key={i} className={`pr-flag ${f.level}`}><IconAlertTriangle size={14} />{f.text}</div>)}
      {n.exam?.complaint && <div className="pr-note-row"><b>Complaint</b><span>{n.exam.complaint}</span></div>}
      {n.exam?.findings && <div className="pr-note-row"><b>Findings</b><span>{n.exam.findings}</span></div>}
      {n.exam?.diagnosis && <div className="pr-note-row"><b>Diagnosis</b><span>{n.exam.diagnosis}</span></div>}
      {n.exam?.teeth?.length > 0 && <div className="pr-note-row"><b>Teeth</b><span>{n.exam.teeth.join(', ')}</span></div>}
      {n.procedure?.done && <div className="pr-note-row"><b>Done</b><span>{n.procedure.done}{n.procedure.teeth?.length ? ` (teeth ${n.procedure.teeth.join(', ')})` : ''}</span></div>}
      {!compact && n.procedure?.anaesthesia && <div className="pr-note-row"><b>Anaesthesia</b><span>{n.procedure.anaesthesia}</span></div>}
      {!compact && n.procedure?.materials && <div className="pr-note-row"><b>Materials</b><span>{n.procedure.materials}</span></div>}
      {n.procedure?.complications && <div className="pr-note-row"><b>Complications</b><span>{n.procedure.complications}</span></div>}
      {n.advice?.advice && <div className="pr-note-row"><b>Advice</b><span>{n.advice.advice}</span></div>}
      {n.advice?.medicines && <div className="pr-note-row"><b>Medicines</b><span className="pre">{n.advice.medicines}</span></div>}
      {n.nextVisit && <div className="pr-note-row"><b>Next visit</b><span>{n.nextVisit.when}{n.nextVisit.note ? ` · ${n.nextVisit.note}` : ''}</span></div>}
      {n.general && <div className="pr-note-row"><b>Notes</b><span className="pre">{n.general}</span></div>}
      {n.adviceSentAt && <div className="pr-foot"><IconSend size={12} /> Aftercare sent to the patient {ago(n.adviceSentAt)}</div>}
    </article>
  );
}

function Notes({ rec, onAdd, onEdit }) {
  const [filter, setFilter] = useState('all');
  const list = rec.notes.filter((n) => filter === 'all' || n.phase === filter);
  return (
    <div className="pr-stack">
      <div className="pr-toolbar">
        <div className="pr-seg">{[['all', 'All'], ['before', 'Before'], ['after', 'After']].map(([v, l]) => <button key={v} className={filter === v ? 'on' : ''} onClick={() => setFilter(v)}>{l}</button>)}</div>
        <div className="pr-toolbar-r"><button className="pr-btn" onClick={() => onAdd('before')}><IconHeartbeat size={18} />Before</button><button className="pr-btn primary" onClick={() => onAdd('after')}><IconStethoscope size={18} />After</button></div>
      </div>
      {list.map((n) => <NoteCard key={n.id} n={n} onEdit={onEdit} />)}
      {list.length === 0 && <div className="pr-card"><Empty>No notes yet. Add vitals or exam findings before treatment, and what was done after.</Empty></div>}
    </div>
  );
}

const FORM_LABELS = {
  conditions: 'Conditions', surgeries: 'Surgeries', smoker: 'Tobacco', pregnant: 'Pregnant / nursing', notes: 'Notes', concerns: 'Concern', lastCleaning: 'Last cleaning', anxiety: 'Anxious', bleedingGums: 'Gums bleed',
  list: 'List', bloodThinners: 'Blood thinners', latex: 'Latex', type: 'Type', carrier: 'Insurer', memberId: 'Member ID', tpa: 'TPA', agreed: 'Agreed', signature: 'Signed by', signedAt: 'Signed',
};
const showVal = (v) => (Array.isArray(v) ? v.join(', ') : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v));
function Forms({ rec, role }) {
  const [open, setOpen] = useState(rec.packets[0]?.id || null);
  if (!rec.packets.length) return <div className="pr-card"><Empty>No forms yet. Forms are sent with each booking, or the patient can fill them at the kiosk.</Empty></div>;
  return (
    <div className="pr-stack">
      {rec.packets.map((k) => {
        const done = k.sections.filter((s) => s.complete).length; const isOpen = open === k.id;
        return (
          <section className="pr-card" key={k.id}>
            <button className="pr-acc" onClick={() => setOpen(isOpen ? null : k.id)} aria-expanded={isOpen}>
              <div className="grow"><div className="pr-acc-t">Forms for {k.start ? fmtWhen(k.start) : 'a visit'}</div><div className="pr-acc-s">{done} of {k.sections.length} sections complete · updated {ago(k.updatedAt)}</div></div>
              <Pill status={k.status} /><IconChevronDown size={20} className={isOpen ? 'rot' : ''} />
            </button>
            {isOpen && <div className="pr-card-body pr-form-grid">
              {k.sections.map((s) => {
                const rows = Object.entries(s.data || {}).filter(([, v]) => v !== '' && v != null && !(Array.isArray(v) && !v.length) && !(typeof v === 'string' && v.startsWith('data:')));
                return (
                  <div className="pr-form-sec" key={s.key}>
                    <div className="pr-form-h">{s.complete ? <IconCheck size={16} className="ok" /> : <span className="pr-dot" />}{s.label}</div>
                    {rows.length ? rows.map(([key, v]) => <div className="pr-line" key={key}><span>{FORM_LABELS[key] || key.replace(/([A-Z])/g, ' $1').toLowerCase()}</span><b>{key === 'signedAt' ? fmtWhen(v) : showVal(v)}</b></div>) : <div className="pr-empty-line">{s.complete ? 'Nothing to report' : 'Not filled yet'}</div>}
                  </div>
                );
              })}
              {role === 'desk' && <a className="pr-btn" href={`#/previsit?packet=${k.id}`}>Open in Pre-visit forms</a>}
            </div>}
          </section>
        );
      })}
    </div>
  );
}

const DOC_ICON = { consent: IconSignature, prescription: IconFileText, certificate: IconFileText, referral: IconFileText, estimate: IconFileText, instructions: IconFileText };
function Documents({ rec, onOpen, onConsent }) {
  return (
    <div className="pr-stack">
      <div className="pr-toolbar"><div className="pr-muted">Prescriptions, certificates, referrals, estimates and signed consents for this patient.</div><button className="pr-btn primary" onClick={onConsent}><IconSignature size={18} />Sign a consent</button></div>
      <div className="pr-tiles">
        {rec.documents.map((d) => { const I = DOC_ICON[d.kind] || IconFileText; return (
          <button className="pr-tile" key={d.id} onClick={() => onOpen(d)}>
            <div className="pr-tile-i"><I size={22} /></div>
            <div className="pr-tile-t">{d.title}</div>
            <div className="pr-tile-s">{fmtDate(d.createdAt)}{d.provider ? ` · ${d.provider}` : ''}</div>
            {d.signature ? <Pill tone="good">Signed by {d.signerName}</Pill> : d.sentAt ? <Pill tone="info">Sent to patient</Pill> : null}
          </button>
        ); })}
      </div>
      {rec.documents.length === 0 && <div className="pr-card"><Empty>No documents yet.</Empty></div>}
    </div>
  );
}

const IMG_KIND = { xray: 'X-ray', photo: 'Photo', scan: 'Scan', other: 'Other' };
function Photos({ patientId, onAdd, version, onChanged }) {
  const [data, setData] = useState(null);
  const [view, setView] = useState(null);
  const [run] = useAction();
  const load = () => get(`/api/doctor/images/${patientId}`).then(setData).catch(() => {});
  useEffect(() => { load(); }, [patientId, version]); // eslint-disable-line
  if (!data) return <div className="pr-card"><div className="skeleton" /></div>;
  const groups = [['before', 'Before treatment'], ['after', 'After treatment'], [null, 'Other']].map(([st, label]) => [label, data.images.filter((i) => (i.stage || null) === st)]).filter(([, l]) => l.length);
  return (
    <div className="pr-stack">
      <div className="pr-toolbar"><div className="pr-muted">Tap a picture to see it full size.</div><button className="pr-btn primary" onClick={onAdd}><IconCamera size={18} />Add photo or X-ray</button></div>
      {groups.map(([label, list]) => (
        <section className="pr-card" key={label}><div className="pr-card-head"><h3>{label}</h3></div>
          <div className="pr-photos">{list.map((im) => <button key={im.id} className="pr-photo" onClick={() => setView(im)}><img src={im.dataUrl} alt={im.title || IMG_KIND[im.kind]} /><span>{im.title || IMG_KIND[im.kind]}{im.tooth ? ` · ${im.tooth}` : ''}<em>{fmtDate(im.createdAt)}</em></span></button>)}</div>
        </section>
      ))}
      {data.images.length === 0 && <div className="pr-card"><Empty>No photos or X-rays yet.</Empty></div>}
      {view && <Sheet title={view.title || IMG_KIND[view.kind]} onClose={() => setView(null)} footer={<><button className="pr-btn danger" onClick={() => { if (!window.confirm('Delete this image?')) return; run(async () => { await del(`/api/doctor/images/${patientId}/${view.id}`); setView(null); await load(); onChanged(); }, 'Deleted'); }}><IconTrash size={18} />Delete</button><div className="grow" /><button className="pr-btn" onClick={() => setView(null)}>Close</button></>}>
        <img src={view.dataUrl} alt="" className="pr-full-img" />
        <div className="pr-muted">{IMG_KIND[view.kind]}{view.stage ? ` · ${view.stage} treatment` : ''}{view.tooth ? ` · tooth ${view.tooth}` : ''} · {fmtWhen(view.createdAt)} · {view.by}</div>
      </Sheet>}
    </div>
  );
}

function Visits({ rec }) {
  if (!rec.appointments.length) return <div className="pr-card"><Empty>No visits yet.</Empty></div>;
  return <div className="pr-card"><div className="pr-list">{rec.appointments.map((a) => (
    <div className="pr-row" key={a.id}><div className="pr-row-date"><b>{new Date(a.start).getDate()}</b><span>{new Date(a.start).toLocaleDateString(undefined, { month: 'short', year: '2-digit' })}</span></div>
      <div className="grow"><div className="pr-row-t">{a.visitType || 'Visit'}</div><div className="pr-row-s">{fmtTime(a.start)}{a.provider ? ` · ${a.provider}` : ''}{a.location ? ` · ${a.location}` : ''}{a.fee ? ` · ${fmtMoney(a.fee)}` : ''}</div>
        {rec.notes.filter((n) => n.appointmentId === a.id).map((n) => <div className="pr-row-n" key={n.id}>{PHASE[n.phase][0]}: {[n.exam?.complaint, n.procedure?.done, n.exam?.findings].filter(Boolean).join(' · ') || 'notes recorded'}</div>)}
      </div><Pill status={a.status} /></div>
  ))}</div></div>;
}

function Treatment({ rec }) {
  if (!rec.plans.length) return <div className="pr-card"><Empty>No treatment plans.</Empty></div>;
  return <div className="pr-stack">{rec.plans.map((tp) => (
    <section className="pr-card" key={tp.id}><div className="pr-card-head"><h3>By {tp.provider || tp.approvedBy || 'dentist'} · {fmtDate(tp.createdAt)}</h3>{tp.status === 'closed' ? <Pill tone="good">Closed</Pill> : tp.nextVisitScheduled ? <Pill tone="good">Next visit booked</Pill> : <Pill tone="warn">Not booked</Pill>}</div>
      <div className="pr-card-body">{tp.items.map((i) => <div className="pr-line" key={i.id}><span><Pill status={i.status} /> {i.procedure}{i.tooth ? ` (#${i.tooth})` : ''}</span><b>{i.estCost ? fmtMoney(i.estCost) : ''}</b></div>)}{tp.nextSteps && <div className="pr-foot">Next: {tp.nextSteps}</div>}</div>
    </section>
  ))}</div>;
}

function Messages({ rec }) {
  if (!rec.communications.length) return <div className="pr-card"><Empty>No messages yet.</Empty></div>;
  const ST = { read: ['good', 'Read'], delivered: ['good', 'Delivered'], sent: ['info', 'Sent'], failed: ['bad', 'Failed'], blocked: ['warn', 'Not sent: no consent'], simulated: ['outline', 'Not sent (no provider)'], queued: ['outline', 'Sending'] };
  return <div className="pr-card"><div className="pr-list">{rec.communications.map((c) => { const st = c.delivery === 'blocked' ? 'blocked' : c.deliveryStatus || c.delivery; const [tone, l] = ST[st] || ['outline', st]; return (
    <div className="pr-row" key={c.id}><div className="grow"><div className="pr-row-s"><b>{c.type.replace(/_/g, ' ')}</b> · {c.deliveredVia || c.channel} · {ago(c.sentAt)}</div><div className="pr-row-b">{c.body}</div>{c.deliveryError && <div className="pr-flag high">{c.deliveryError}</div>}</div>{l && <Pill tone={tone}>{l}</Pill>}</div>
  ); })}</div></div>;
}

/* ───────────── sheets ───────────── */

function Sheet({ title, subtitle, onClose, children, footer, tall }) {
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return (
    <div className="pr-sheet-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`pr-sheet ${tall ? 'tall' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="pr-grab" />
        <div className="pr-sheet-head"><div><h2>{title}</h2>{subtitle && <div className="pr-muted">{subtitle}</div>}</div><button className="pr-icon-btn" onClick={onClose} aria-label="Close"><IconX size={22} /></button></div>
        <div className="pr-sheet-body">{children}</div>
        {footer && <div className="pr-sheet-foot">{footer}</div>}
      </div>
    </div>
  );
}

const Chips = ({ options, value, onPick, multi }) => (
  <div className="pr-chips">{options.map((o) => { const on = multi ? (value || []).includes(o) : value === o; return <button type="button" key={o} className={`pr-chip-btn ${on ? 'on' : ''}`} onClick={() => onPick(o)}>{o}</button>; })}</div>
);
/** Adds a phrase to a text box (or removes it if it is already the last thing written). */
const appendTo = (text, phrase) => { const t = (text || '').trim(); if (t.split(/[,;\n]\s*/).map((x) => x.trim()).includes(phrase)) return t; return t ? `${t}${t.endsWith('.') ? ' ' : ', '}${phrase}` : phrase; };

/** FDI tooth picker: tap teeth to select. Adult by default, children's teeth one tap away. */
function TeethPicker({ value = [], onChange }) {
  const [kids, setKids] = useState(false);
  const rows = kids ? [[55, 54, 53, 52, 51, 61, 62, 63, 64, 65], [85, 84, 83, 82, 81, 71, 72, 73, 74, 75]] : [[18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28], [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38]];
  const toggle = (t) => { const s = String(t); onChange(value.includes(s) ? value.filter((x) => x !== s) : [...value, s]); };
  return (
    <div className="pr-teeth">
      {rows.map((row, i) => <div className="pr-teeth-row" key={i}>{row.map((t, j) => <button type="button" key={t} className={`pr-tooth ${value.includes(String(t)) ? 'on' : ''} ${j === row.length / 2 ? 'mid' : ''}`} onClick={() => toggle(t)}>{t}</button>)}</div>)}
      <div className="pr-teeth-foot"><button type="button" className="pr-link" onClick={() => setKids(!kids)}>{kids ? 'Adult teeth' : "Children's teeth"}</button>{value.length > 0 && <span className="pr-muted">Selected: {value.join(', ')} <button type="button" className="pr-link" onClick={() => onChange([])}>Clear</button></span>}</div>
    </div>
  );
}

const Num = ({ label, unit, value, onChange, step = 1, width }) => (
  <label className="pr-num" style={width ? { width } : undefined}><span>{label}</span><div><input inputMode="decimal" type="number" step={step} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />{unit && <em>{unit}</em>}</div></label>
);
const Text = ({ label, value, onChange, rows = 2, placeholder }) => (
  <label className="pr-field"><span>{label}</span><textarea rows={rows} value={value || ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} /></label>
);

const COMPLAINTS = ['Pain', 'Sensitivity', 'Swelling', 'Bleeding gums', 'Broken tooth', 'Loose tooth', 'Bad breath', 'Check-up', 'Cleaning', 'Wants to replace a missing tooth'];
const FINDINGS = ['Caries', 'Deep caries', 'Periapical lesion', 'Tender on percussion', 'Calculus', 'Gingivitis', 'Periodontitis', 'Mobility', 'Fractured tooth', 'Impacted tooth', 'Missing tooth'];
const ANAESTHESIA = ['None', 'Topical', 'Local infiltration', 'Nerve block (IANB)', 'Sedation'];
const COMPLICATIONS = ['None', 'Bleeding, controlled', 'Patient anxious, managed', 'Procedure not completed'];
const ADVICE = ['Do not eat for 1 hour', 'Avoid hot food and drinks today', 'Chew on the other side', 'Do not rinse or spit for 24 hours', 'Cold pack on the cheek if swollen', 'Soft diet for 2 days', 'Brush twice daily and floss', 'Avoid smoking for 48 hours'];
const MEDICINES = IS_US
  ? ['Ibuprofen 600 mg every 6 hours as needed, 3 days', 'Acetaminophen 500 mg every 6 hours as needed', 'Amoxicillin 500 mg three times a day, 5 days', 'Chlorhexidine 0.12% rinse twice a day, 7 days']
  : ['Paracetamol 650 mg SOS, 3 days', 'Ibuprofen 400 mg twice daily after food, 3 days', 'Amoxicillin 500 mg thrice daily, 5 days', 'Metronidazole 400 mg thrice daily, 5 days', 'Chlorhexidine 0.2% mouthwash twice daily, 7 days', 'Pantoprazole 40 mg before breakfast, 5 days'];
const NEXT = ['No follow-up needed', 'In 3 days', 'In 1 week', 'In 2 weeks', 'In 1 month', 'In 3 months', 'In 6 months'];

function PartBox({ isOpen, onToggle, label, icon: I, children }) {
  return (
    <section className={`pr-part ${isOpen ? 'open' : ''}`}>
      <button type="button" className="pr-part-head" onClick={onToggle} aria-expanded={isOpen}><I size={20} /><span>{label}</span><em>optional</em><IconChevronDown size={20} className={isOpen ? 'rot' : ''} /></button>
      {isOpen && <div className="pr-part-body">{children}</div>}
    </section>
  );
}

function NoteSheet({ rec, settings, phase: phase0, note, onClose, onSaved }) {
  const [phase, setPhase] = useState(phase0);
  const [f, setF] = useState(() => ({ vitals: note?.vitals || {}, exam: { teeth: [], ...(note?.exam || {}) }, procedure: { teeth: [], ...(note?.procedure || {}) }, advice: note?.advice || {}, nextVisit: note?.nextVisit || {}, general: note?.general || '' }));
  const [send, setSend] = useState(false);
  const [run, busy] = useAction();
  const set = (part, key, val) => setF((x) => ({ ...x, [part]: { ...x[part], [key]: val } }));
  const procs = useMemo(() => (settings?.procedures || []).filter((p) => p.active !== false).map((p) => p.name).slice(0, 14), [settings]);
  const before = phase === 'before';
  const parts = before ? [['vitals', 'Vitals', IconHeartbeat], ['exam', 'Complaint & exam', IconStethoscope], ['general', 'Other notes', IconNotes]] : [['procedure', 'What was done', IconDental], ['advice', 'Advice & medicines', IconFileText], ['nextVisit', 'Next visit', IconCalendarEvent], ['general', 'Other notes', IconNotes]];
  const [open, setOpen] = useState(() => new Set(note ? parts.map((p) => p[0]).filter((k) => (k === 'general' ? f.general : Object.values(f[k] || {}).some((v) => (Array.isArray(v) ? v.length : v)))) : [parts[0][0]]));
  useEffect(() => { if (!note) setOpen(new Set([parts[0][0]])); }, [phase]); // eslint-disable-line
  const toggle = (k) => setOpen((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const v = f.vitals;
  const live = [];
  if (v.bpSys >= 180 || v.bpDia >= 110) live.push(['high', 'Very high blood pressure: consider postponing elective treatment']);
  else if (v.bpSys >= 140 || v.bpDia >= 90) live.push(['medium', 'Blood pressure is raised']);
  if (v.sugar >= 250 || (v.sugar && v.sugar < 70)) live.push(['high', `Blood sugar ${v.sugar} mg/dL needs attention`]);
  if (v.spo2 && v.spo2 < 94) live.push(['high', 'Low oxygen saturation']);

  const allergies = rec.alerts.filter((a) => /allerg/i.test(a.text)).map((a) => a.text.replace(/^allerg(y|ies)\s*:\s*/i, '')).join(', ');
  const penConflict = /penicillin/i.test(allergies) && /amoxi|ampi|penicillin|augmentin|clavul/i.test(f.advice.medicines || '');
  const payload = () => {
    const keys = before ? ['vitals', 'exam', 'general'] : ['procedure', 'advice', 'nextVisit', 'general'];
    const out = { phase };
    for (const k of keys) out[k] = f[k];
    if (note) { for (const k of ['vitals', 'exam', 'procedure', 'advice', 'nextVisit', 'general']) if (!(k in out)) out[k] = note[k] ?? (k === 'general' ? '' : {}); }
    out.sendAdvice = !before && send;
    return out;
  };
  const save = () => run(async () => {
    const body = payload();
    if (note) await patch(`/api/patients/${rec.patient.id}/notes/${note.id}`, body); else await post(`/api/patients/${rec.patient.id}/notes`, body);
    onSaved();
  }, note ? 'Note updated' : before ? 'Saved before treatment' : 'Saved after treatment');

  const Part = PartBox;
  const pp = (k) => ({ k, isOpen: open.has(k), onToggle: () => toggle(k) });
  return (
    <Sheet tall title={note ? 'Edit note' : before ? 'Before treatment' : 'After treatment'} subtitle={`${fullName(rec.patient)}${rec.today ? ` · today ${fmtTime(rec.today.start)} ${rec.today.visitType || ''}` : ''} · fill in only what you need`} onClose={onClose}
      footer={<>
        {!before && (f.advice.advice || f.advice.medicines || f.nextVisit.when) && <label className="pr-check"><input type="checkbox" checked={send} onChange={(e) => setSend(e.target.checked)} />Send advice to the patient</label>}
        <div className="grow" />
        <button className="pr-btn" onClick={onClose}>Cancel</button>
        <button className="pr-btn primary big" disabled={busy} onClick={save}><IconCheck size={20} />{busy ? 'Saving…' : 'Save'}</button>
      </>}>
      {!note && <div className="pr-seg wide">{[['before', 'Before treatment'], ['after', 'After treatment']].map(([val, l]) => <button key={val} className={phase === val ? 'on' : ''} onClick={() => setPhase(val)}>{l}</button>)}</div>}
      {before ? <>
        <Part {...pp('vitals')} label="Vitals" icon={IconHeartbeat}>
          <div className="pr-num-row">
            <div className="pr-bp"><Num label="BP systolic" unit="" value={v.bpSys} onChange={(x) => set('vitals', 'bpSys', x)} /><span className="pr-slash">/</span><Num label="diastolic" unit="mmHg" value={v.bpDia} onChange={(x) => set('vitals', 'bpDia', x)} /></div>
            <Num label="Pulse" unit="bpm" value={v.pulse} onChange={(x) => set('vitals', 'pulse', x)} />
            <Num label="SpO2" unit="%" value={v.spo2} onChange={(x) => set('vitals', 'spo2', x)} />
          </div>
          <div className="pr-num-row">
            <Num label="Blood sugar" unit="mg/dL" value={v.sugar} onChange={(x) => set('vitals', 'sugar', x)} />
            <div className="pr-field"><span>Sugar reading</span><div className="pr-seg">{[['fasting', 'Fasting'], ['random', 'Random'], ['post_meal', 'After meal']].map(([val, l]) => <button key={val} type="button" className={v.sugarType === val ? 'on' : ''} onClick={() => set('vitals', 'sugarType', v.sugarType === val ? null : val)}>{l}</button>)}</div></div>
            <Num label="Temperature" unit="°C" step={0.1} value={v.temp} onChange={(x) => set('vitals', 'temp', x)} />
          </div>
          {live.map(([lvl, t]) => <div key={t} className={`pr-flag ${lvl}`}><IconAlertTriangle size={16} />{t}</div>)}
        </Part>
        <Part {...pp('exam')} label="Complaint & exam" icon={IconStethoscope}>
          <Text label="Chief complaint" value={f.exam.complaint} onChange={(x) => set('exam', 'complaint', x)} placeholder={rec.health?.dentalConcerns?.concerns ? `Form says: ${rec.health.dentalConcerns.concerns}` : 'What brings the patient in'} />
          <Chips options={COMPLAINTS} onPick={(o) => set('exam', 'complaint', appendTo(f.exam.complaint, o))} />
          <Text label="Examination findings" value={f.exam.findings} onChange={(x) => set('exam', 'findings', x)} rows={3} />
          <Chips options={FINDINGS} onPick={(o) => set('exam', 'findings', appendTo(f.exam.findings, o))} />
          <label className="pr-field"><span>Diagnosis</span><input value={f.exam.diagnosis || ''} onChange={(e) => set('exam', 'diagnosis', e.target.value)} placeholder="e.g. Irreversible pulpitis 36" /></label>
          <div className="pr-field"><span>Teeth involved</span><TeethPicker value={f.exam.teeth} onChange={(t) => set('exam', 'teeth', t)} /></div>
        </Part>
      </> : <>
        <Part {...pp('procedure')} label="What was done" icon={IconDental}>
          <Text label="Procedure" value={f.procedure.done} onChange={(x) => set('procedure', 'done', x)} rows={3} placeholder="e.g. RCT 36, access opening and working length" />
          {procs.length > 0 && <Chips options={procs} onPick={(o) => set('procedure', 'done', appendTo(f.procedure.done, o))} />}
          <div className="pr-field"><span>Teeth treated</span><TeethPicker value={f.procedure.teeth} onChange={(t) => set('procedure', 'teeth', t)} /></div>
          <div className="pr-field"><span>Anaesthesia</span><Chips options={ANAESTHESIA} value={f.procedure.anaesthesia} onPick={(o) => set('procedure', 'anaesthesia', f.procedure.anaesthesia === o ? '' : o)} /></div>
          <label className="pr-field"><span>Materials used</span><input value={f.procedure.materials || ''} onChange={(e) => set('procedure', 'materials', e.target.value)} placeholder="e.g. GIC, composite A2, MTA" /></label>
          <Text label="Complications" value={f.procedure.complications} onChange={(x) => set('procedure', 'complications', x)} />
          <Chips options={COMPLICATIONS} onPick={(o) => set('procedure', 'complications', o === 'None' ? 'None' : appendTo(f.procedure.complications === 'None' ? '' : f.procedure.complications, o))} />
        </Part>
        <Part {...pp('advice')} label="Advice & medicines" icon={IconFileText}>
          <Text label="Advice" value={f.advice.advice} onChange={(x) => set('advice', 'advice', x)} rows={3} />
          <Chips options={ADVICE} onPick={(o) => set('advice', 'advice', appendTo(f.advice.advice, o))} />
          <Text label="Medicines" value={f.advice.medicines} onChange={(x) => set('advice', 'medicines', x)} rows={3} placeholder="One per line" />
          <Chips options={MEDICINES} onPick={(o) => set('advice', 'medicines', (f.advice.medicines || '').split('\n').includes(o) ? f.advice.medicines : [(f.advice.medicines || '').trim(), o].filter(Boolean).join('\n'))} />
          {allergies && <div className="pr-flag high"><IconAlertTriangle size={16} />Allergies: {allergies}</div>}
          {penConflict && <div className="pr-flag high"><IconAlertTriangle size={16} />This patient is allergic to penicillin. Amoxicillin, ampicillin and co-amoxiclav are penicillins.</div>}
        </Part>
        <Part {...pp('nextVisit')} label="Next visit" icon={IconCalendarEvent}>
          <Chips options={NEXT} value={f.nextVisit.when} onPick={(o) => set('nextVisit', 'when', f.nextVisit.when === o ? '' : o)} />
          <label className="pr-field"><span>For</span><input value={f.nextVisit.note || ''} onChange={(e) => set('nextVisit', 'note', e.target.value)} placeholder="e.g. RCT sitting 2, suture removal" /></label>
          <div className="pr-muted">The front desk sees this on the patient's record and can book it.</div>
        </Part>
      </>}
      <Part {...pp('general')} label="Other notes" icon={IconNotes}>
        <Text label="Notes" value={f.general} onChange={(x) => setF((s) => ({ ...s, general: x }))} rows={3} />
      </Part>
    </Sheet>
  );
}

/** Finger signature on the tablet; returns a PNG data URL. */
function SignaturePad({ onChange }) {
  const ref = useRef(null); const drawing = useRef(false); const dirty = useRef(false);
  useEffect(() => {
    const c = ref.current; const ratio = window.devicePixelRatio || 1;
    const fit = () => { const r = c.getBoundingClientRect(); c.width = r.width * ratio; c.height = r.height * ratio; const g = c.getContext('2d'); g.scale(ratio, ratio); g.lineWidth = 2.4; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#101828'; dirty.current = false; onChange(null); };
    fit(); window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit);
  }, []); // eslint-disable-line
  const pos = (e) => { const r = ref.current.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const down = (e) => { e.preventDefault(); ref.current.setPointerCapture(e.pointerId); drawing.current = true; const g = ref.current.getContext('2d'); const [x, y] = pos(e); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.1, y + 0.1); g.stroke(); };
  const move = (e) => { if (!drawing.current) return; const g = ref.current.getContext('2d'); const [x, y] = pos(e); g.lineTo(x, y); g.stroke(); dirty.current = true; };
  const up = () => { if (!drawing.current) return; drawing.current = false; if (dirty.current) onChange(ref.current.toDataURL('image/png')); };
  const clear = () => { const c = ref.current; c.getContext('2d').clearRect(0, 0, c.width, c.height); dirty.current = false; onChange(null); };
  return <div className="pr-sign"><canvas ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up} /><div className="pr-sign-line">Sign here</div><button type="button" className="pr-link pr-sign-clear" onClick={clear}>Clear</button></div>;
}

function ConsentSheet({ rec, providerId, settings, onClose, onSaved }) {
  const [procedure, setProcedure] = useState(() => rec.plans.find((t) => t.status !== 'closed')?.items.find((i) => ['recommended', 'accepted'].includes(i.status))?.procedure || '');
  const [text, setText] = useState('');
  const [signerRole, setSignerRole] = useState('patient');
  const [signerName, setSignerName] = useState(fullName(rec.patient));
  const [sig, setSig] = useState(null);
  const [run, busy] = useAction();
  const procs = useMemo(() => (settings?.procedures || []).filter((p) => p.active !== false && p.category !== 'Diagnosis').map((p) => p.name).slice(0, 10), [settings]);
  useEffect(() => { const t = setTimeout(() => get(`/api/patients/${rec.patient.id}/consent-template?procedure=${encodeURIComponent(procedure)}${providerId ? `&providerId=${providerId}` : ''}`).then((r) => setText(r.text)).catch(() => {}), 250); return () => clearTimeout(t); }, [procedure]); // eslint-disable-line
  const save = () => run(async () => { await post(`/api/patients/${rec.patient.id}/signed-consent`, { procedure, text, signature: sig, signerName, signerRole }); onSaved(); }, 'Consent signed and saved');
  return (
    <Sheet tall title="Treatment consent" subtitle="Read it with the patient, then hand them the tablet to sign" onClose={onClose}
      footer={<><div className="grow" /><button className="pr-btn" onClick={onClose}>Cancel</button><button className="pr-btn primary big" disabled={busy || !sig || !text.trim()} onClick={save}><IconSignature size={20} />{busy ? 'Saving…' : 'Save signed consent'}</button></>}>
      <label className="pr-field"><span>Procedure</span><input value={procedure} onChange={(e) => setProcedure(e.target.value)} placeholder="e.g. Root canal treatment, tooth 36" /></label>
      {procs.length > 0 && <Chips options={procs} value={procedure} onPick={setProcedure} />}
      <label className="pr-field"><span>Consent</span><textarea className="pr-consent-text" rows={9} value={text} onChange={(e) => setText(e.target.value)} /></label>
      <div className="pr-num-row">
        <div className="pr-field"><span>Signed by</span><div className="pr-seg">{[['patient', 'Patient'], ['guardian', 'Parent / guardian']].map(([val, l]) => <button key={val} type="button" className={signerRole === val ? 'on' : ''} onClick={() => { setSignerRole(val); if (val === 'patient') setSignerName(fullName(rec.patient)); else setSignerName(''); }}>{l}</button>)}</div></div>
        <label className="pr-field grow"><span>Name</span><input value={signerName} onChange={(e) => setSignerName(e.target.value)} placeholder="Full name" /></label>
      </div>
      <SignaturePad onChange={setSig} />
    </Sheet>
  );
}

const shrink = (file, max = 1600) => new Promise((resolve, reject) => {
  const img = new Image(); const url = URL.createObjectURL(file);
  img.onload = () => { const s = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); let q = 0.85; let out = c.toDataURL('image/jpeg', q); while (out.length > 1_700_000 && q > 0.4) { q -= 0.15; out = c.toDataURL('image/jpeg', q); } resolve(out); };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read this image')); };
  img.src = url;
});

function PhotoSheet({ patientId, onClose, onSaved }) {
  const [kind, setKind] = useState('photo');
  const [stage, setStage] = useState('before');
  const [tooth, setTooth] = useState([]);
  const [title, setTitle] = useState('');
  const [preview, setPreview] = useState(null);
  const [run, busy] = useAction();
  const pick = (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; run(async () => setPreview(await shrink(file))); };
  const save = () => run(async () => { await post(`/api/doctor/images/${patientId}`, { dataUrl: preview, kind, stage: stage === 'other' ? null : stage, tooth: tooth.join(' '), title }); onSaved(); }, 'Saved');
  return (
    <Sheet tall title="Add a photo or X-ray" onClose={onClose}
      footer={<><div className="grow" /><button className="pr-btn" onClick={onClose}>Cancel</button><button className="pr-btn primary big" disabled={busy || !preview} onClick={save}><IconCheck size={20} />Save</button></>}>
      <div className="pr-num-row">
        <div className="pr-field"><span>Type</span><div className="pr-seg">{[['photo', 'Photo'], ['xray', 'X-ray'], ['scan', 'Scan']].map(([val, l]) => <button key={val} type="button" className={kind === val ? 'on' : ''} onClick={() => setKind(val)}>{l}</button>)}</div></div>
        <div className="pr-field"><span>When</span><div className="pr-seg">{[['before', 'Before'], ['after', 'After'], ['other', 'Other']].map(([val, l]) => <button key={val} type="button" className={stage === val ? 'on' : ''} onClick={() => setStage(val)}>{l}</button>)}</div></div>
      </div>
      {preview ? <div className="pr-preview"><img src={preview} alt="" /><button type="button" className="pr-link" onClick={() => setPreview(null)}>Retake</button></div> : (
        <div className="pr-capture">
          <label className="pr-capture-btn"><IconCamera size={30} /><span>Take a photo</span><input type="file" accept="image/*" capture="environment" hidden onChange={pick} /></label>
          <label className="pr-capture-btn"><IconPhoto size={30} /><span>Choose from gallery</span><input type="file" accept="image/*" hidden onChange={pick} /></label>
        </div>
      )}
      <label className="pr-field"><span>Title</span><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. IOPA before RCT" /></label>
      <div className="pr-field"><span>Tooth (optional)</span><TeethPicker value={tooth} onChange={setTooth} /></div>
    </Sheet>
  );
}

function DocSheet({ doc, patient, onClose }) {
  const print = () => {
    const w = window.open('', '_blank', 'width=800,height=1000'); if (!w) return;
    const esc = (s) => String(s || '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    w.document.write(`<!doctype html><title>${esc(doc.title)}</title><body style="font:15px/1.6 -apple-system,Segoe UI,Roboto,sans-serif;max-width:720px;margin:40px auto;padding:0 24px;color:#101828"><h2 style="margin:0 0 4px">${esc(doc.title)}</h2><div style="color:#667085;margin-bottom:24px">${esc(fullName(patient))} · ${esc(new Date(doc.createdAt).toLocaleDateString())}</div><div style="white-space:pre-wrap">${esc(doc.text)}</div>${doc.signature ? `<div style="margin-top:32px"><img src="${doc.signature}" style="height:90px;border-bottom:1px solid #98a2b3"><div style="color:#475467">${esc(doc.signerName)} (${esc(doc.signerRole)}) · signed ${esc(new Date(doc.signedAt).toLocaleString())}${doc.witness ? ` · witness ${esc(doc.witness)}` : ''}</div></div>` : ''}</body>`);
    w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
  };
  return (
    <Sheet tall title={doc.title} subtitle={`${fmtWhen(doc.createdAt)}${doc.provider ? ` · ${doc.provider}` : ''}${doc.createdBy ? ` · by ${doc.createdBy}` : ''}`} onClose={onClose}
      footer={<><div className="grow" /><button className="pr-btn" onClick={onClose}>Close</button><button className="pr-btn primary big" onClick={print}><IconPrinter size={20} />Print</button></>}>
      <div className="pr-doc">{doc.text}</div>
      {doc.signature && <div className="pr-doc-sig"><img src={doc.signature} alt="Signature" /><div className="pr-muted">{doc.signerName} ({doc.signerRole}) · signed {fmtWhen(doc.signedAt)}{doc.witness ? ` · witness ${doc.witness}` : ''}</div></div>}
    </Sheet>
  );
}
