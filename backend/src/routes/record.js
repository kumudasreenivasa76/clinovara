/**
 * The patient record as the front desk and the dentist both see it, on a tablet beside the chair:
 * health from the forms, clinical notes before and after treatment, forms, documents (prescriptions,
 * certificates, signed consents), photos and x-rays, visits, treatment and messages, in one call.
 *
 * Clinical notes (db.clinicalNotes) are optional in every part, so each clinic records what fits its workflow:
 *   before treatment: vitals, complaint and examination
 *   after treatment:  procedure notes, advice and medicines (optionally sent to the patient), next visit
 * Notes are never deleted; edits are kept as a history of who changed them and when.
 */
import { Router } from 'express';
import { id, nowIso, bad, find, log, fullName } from '../lib.js';
import { packetStatus, FORM_SECTIONS } from '../domain/visits.js';
import { sendCommunication } from '../domain/messaging.js';
import { alertsFor } from './doctor.js';
import { REGION_LOCALE } from '../region.js';

const r = Router();
const str = (v, max = 2000) => String(v ?? '').trim().slice(0, max);
const num = (v, lo, hi) => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? Math.round(n * 10) / 10 : null; };
const TOOTH = /^([1-4][1-8]|[5-8][1-5])$/;
const teethOf = (v) => [...new Set((Array.isArray(v) ? v : String(v || '').split(/[\s,]+/)).map((t) => String(t).trim()).filter((t) => TOOTH.test(t)))].slice(0, 32);
const provName = (db, pid) => db.settings.providers.find((x) => x.id === pid)?.name || null;

/** Keeps only the parts that were filled in. Returns null for a part left empty. */
function clean(b = {}) {
  const out = {};
  if (b.vitals) {
    const v = b.vitals;
    const vit = { bpSys: num(v.bpSys, 50, 260), bpDia: num(v.bpDia, 30, 160), pulse: num(v.pulse, 20, 220), sugar: num(v.sugar, 20, 700), sugarType: ['fasting', 'random', 'post_meal'].includes(v.sugarType) ? v.sugarType : null, spo2: num(v.spo2, 50, 100), temp: num(v.temp, 30, 45) };
    if (Object.entries(vit).some(([k, x]) => k !== 'sugarType' && x != null)) out.vitals = vit;
  }
  if (b.exam) {
    const e = { complaint: str(b.exam.complaint), findings: str(b.exam.findings), diagnosis: str(b.exam.diagnosis, 500), teeth: teethOf(b.exam.teeth) };
    if (e.complaint || e.findings || e.diagnosis || e.teeth.length) out.exam = e;
  }
  if (b.procedure) {
    const p = { done: str(b.procedure.done), teeth: teethOf(b.procedure.teeth), anaesthesia: str(b.procedure.anaesthesia, 120), materials: str(b.procedure.materials, 500), complications: str(b.procedure.complications, 1000) };
    if (p.done || p.teeth.length || p.anaesthesia || p.materials || p.complications) out.procedure = p;
  }
  if (b.advice) {
    const a = { advice: str(b.advice.advice), medicines: str(b.advice.medicines) };
    if (a.advice || a.medicines) out.advice = a;
  }
  if (b.nextVisit) {
    const n = { when: str(b.nextVisit.when, 60), note: str(b.nextVisit.note, 500) };
    if (n.when || n.note) out.nextVisit = n;
  }
  if (b.general) { const g = str(b.general, 4000); if (g) out.general = g; }
  return out;
}
const PARTS = ['vitals', 'exam', 'procedure', 'advice', 'nextVisit', 'general'];

/** Readings that need a second look before treatment (adult thresholds). */
export function vitalFlags(v) {
  if (!v) return [];
  const f = [];
  if (v.bpSys >= 180 || v.bpDia >= 110) f.push({ level: 'high', text: `BP ${v.bpSys || '?'}/${v.bpDia || '?'}: very high, consider postponing elective treatment` });
  else if (v.bpSys >= 140 || v.bpDia >= 90) f.push({ level: 'medium', text: `BP ${v.bpSys || '?'}/${v.bpDia || '?'}: raised` });
  else if (v.bpSys && v.bpSys < 90) f.push({ level: 'medium', text: `BP ${v.bpSys}/${v.bpDia || '?'}: low` });
  if (v.sugar >= 250 || (v.sugar >= 180 && v.sugarType === 'fasting')) f.push({ level: 'high', text: `Blood sugar ${v.sugar} mg/dL: high` });
  else if (v.sugar && v.sugar < 70) f.push({ level: 'high', text: `Blood sugar ${v.sugar} mg/dL: low` });
  if (v.spo2 && v.spo2 < 94) f.push({ level: 'high', text: `SpO2 ${v.spo2}%: low` });
  if (v.pulse && (v.pulse > 110 || v.pulse < 50)) f.push({ level: 'medium', text: `Pulse ${v.pulse}: ${v.pulse > 110 ? 'fast' : 'slow'}` });
  if (v.temp && v.temp >= 38) f.push({ level: 'medium', text: `Temperature ${v.temp}°C: fever` });
  return f;
}

/** Today's appointment for this patient, so a note made at the chair attaches to the visit without asking. */
function todaysAppointment(db, patientId) {
  const day = new Date().toLocaleDateString('en-CA', { timeZone: db.settings.locale?.timezone || undefined });
  return db.appointments.filter((a) => a.patientId === patientId && a.status !== 'cancelled' && new Date(a.start).toLocaleDateString('en-CA', { timeZone: db.settings.locale?.timezone || undefined }) === day).sort((a, b) => a.start.localeCompare(b.start))[0] || null;
}
const decorate = (db, n) => ({ ...n, provider: provName(db, n.providerId), flags: vitalFlags(n.vitals) });

r.get('/:id/record', (req, res) => {
  const db = req.db; const p = find(db.patients, req.params.id, 'Patient');
  const vt = (idv) => db.settings.visitTypes.find((v) => v.id === idv)?.name || null;
  const appointments = db.appointments.filter((a) => a.patientId === p.id).sort((a, b) => b.start.localeCompare(a.start)).map((a) => ({ id: a.id, start: a.start, status: a.status, visitType: vt(a.visitTypeId), provider: provName(db, a.providerId), location: (db.settings.locations || []).find((l) => l.id === a.locationId)?.name || null, fee: a.fee || null, paymentStatus: a.paymentStatus || null }));
  const packets = db.formPackets.filter((k) => k.patientId === p.id).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')).map((k) => ({ id: k.id, appointmentId: k.appointmentId, start: db.appointments.find((a) => a.id === k.appointmentId)?.start || null, status: packetStatus(k), updatedAt: k.updatedAt, sections: FORM_SECTIONS.map((s) => ({ key: s.key, label: s.label, complete: !!k.sections[s.key]?.complete, updatedAt: k.sections[s.key]?.updatedAt || null, data: k.sections[s.key]?.data || {} })) }));
  const latest = packets.find((k) => k.sections.some((s) => s.complete));
  const sec = (key) => latest?.sections.find((s) => s.key === key)?.data || {};
  const notes = (db.clinicalNotes || []).filter((n) => n.patientId === p.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((n) => decorate(db, n));
  // Older visit notes written at "Finish visit" show in the same timeline.
  const visitNotes = db.visits.filter((v) => v.patientId === p.id && v.doctorNotes && (v.doctorNotes.procedureDone || v.doctorNotes.findings || v.doctorNotes.advice || v.doctorNotes.medicines)).map((v) => {
    const a = db.appointments.find((x) => x.id === v.appointmentId); const d = v.doctorNotes;
    return { id: `visit_${v.id}`, fromVisit: true, phase: 'after', patientId: p.id, appointmentId: v.appointmentId, providerId: a?.providerId || null, provider: provName(db, a?.providerId), by: d.by || provName(db, a?.providerId), createdAt: d.updatedAt || v.completedAt || v.arrivedAt, procedure: d.procedureDone ? { done: d.procedureDone, teeth: [] } : undefined, exam: d.findings ? { findings: d.findings, teeth: [] } : undefined, advice: d.advice || d.medicines ? { advice: d.advice || '', medicines: d.medicines || '' } : undefined, flags: [] };
  });
  const lastVitals = notes.find((n) => n.vitals);
  res.json({
    patient: p,
    alerts: [...alertsFor(db, p), ...(lastVitals && Date.now() - new Date(lastVitals.createdAt) < 12 * 3600000 ? lastVitals.flags : [])],
    health: latest ? { updatedAt: latest.updatedAt, medicalHistory: sec('medicalHistory'), dentalConcerns: sec('dentalConcerns'), medications: sec('medications'), allergies: sec('allergies') } : null,
    lastVitals: lastVitals ? { at: lastVitals.createdAt, ...lastVitals.vitals, flags: lastVitals.flags } : null,
    today: (() => { const a = todaysAppointment(db, p.id); return a ? { appointmentId: a.id, start: a.start, visitType: vt(a.visitTypeId), provider: provName(db, a.providerId) } : null; })(),
    notes: [...notes, ...visitNotes].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
    packets,
    documents: db.documents.filter((d) => d.patientId === p.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((d) => ({ ...d, provider: provName(db, d.providerId) })),
    imageCount: db.images.filter((i) => i.patientId === p.id).length,
    appointments,
    plans: db.treatmentPlans.filter((t) => t.patientId === p.id).map((t) => ({ ...t, provider: provName(db, t.providerId) })),
    communications: db.communications.filter((c) => c.patientId === p.id).slice(0, 50),
    family: db.patients.filter((x) => x.id !== p.id && x.phone && x.phone === p.phone).map((x) => ({ id: x.id, name: fullName(x) })),
    totalPaid: db.appointments.filter((a) => a.patientId === p.id && a.paymentStatus === 'paid').reduce((s, a) => s + (a.paidAmount || 0), 0),
  });
});

function sendAdvice(db, patient, note, by) {
  const clinic = db.settings.practice?.name || 'the clinic';
  const parts = [`Hi ${patient.firstName}, here is your aftercare from ${clinic}.`];
  if (note.advice?.advice) parts.push(note.advice.advice);
  if (note.advice?.medicines) parts.push(`Medicines:\n${note.advice.medicines}`);
  if (note.nextVisit?.when) parts.push(`Next visit: ${note.nextVisit.when}${note.nextVisit.note ? ` (${note.nextVisit.note})` : ''}.`);
  parts.push('Call us if you have severe pain, swelling or bleeding that will not stop.');
  const c = sendCommunication(db, { patientId: patient.id, type: 'aftercare', body: parts.join('\n\n'), by, appointmentId: note.appointmentId });
  return c;
}

r.post('/:id/notes', (req, res) => {
  const db = req.db; const p = find(db.patients, req.params.id, 'Patient'); const b = req.body || {};
  const phase = b.phase === 'after' ? 'after' : 'before';
  const parts = clean(b);
  if (!Object.keys(parts).length) bad('Add at least one detail before saving');
  const appt = b.appointmentId ? find(db.appointments, b.appointmentId, 'Appointment') : todaysAppointment(db, p.id);
  if (appt && appt.patientId !== p.id) bad('That appointment belongs to another patient');
  const visit = appt ? db.visits.find((v) => v.appointmentId === appt.id) : null;
  db.clinicalNotes ||= [];
  const note = { id: id('cn'), patientId: p.id, phase, appointmentId: appt?.id || null, visitId: visit?.id || null, providerId: req.membership?.providerId || appt?.providerId || null, ...parts, createdAt: nowIso(), updatedAt: nowIso(), by: req.user, byRole: req.membership?.role || null, edits: [] };
  if (b.sendAdvice && (note.advice || note.nextVisit)) { const c = sendAdvice(db, p, note, req.user); note.adviceSentAt = nowIso(); note.adviceMessageId = c.id; }
  db.clinicalNotes.push(note);
  log(db, 'patient', `${req.user} added ${phase === 'before' ? 'before' : 'after'}-treatment notes for ${fullName(p)}`, { patientId: p.id });
  req.store.save();
  res.status(201).json(decorate(db, note));
});

r.patch('/:id/notes/:noteId', (req, res) => {
  const db = req.db; const p = find(db.patients, req.params.id, 'Patient'); const b = req.body || {};
  const note = (db.clinicalNotes || []).find((n) => n.id === req.params.noteId && n.patientId === p.id);
  if (!note) bad('Note not found');
  const parts = clean(b);
  const before = Object.fromEntries(PARTS.map((k) => [k, note[k]]));
  for (const k of PARTS) if (k in b) { if (parts[k] !== undefined) note[k] = parts[k]; else delete note[k]; }
  if (!PARTS.some((k) => note[k] !== undefined)) { Object.assign(note, before); bad('A note cannot be left empty'); }
  note.edits = [...(note.edits || []), { at: nowIso(), by: req.user }].slice(-50);
  note.updatedAt = nowIso();
  if (b.sendAdvice && (note.advice || note.nextVisit)) { const c = sendAdvice(db, p, note, req.user); note.adviceSentAt = nowIso(); note.adviceMessageId = c.id; }
  req.store.save();
  res.json(decorate(db, note));
});

/** Consent text for the procedure, ready to read to the patient and sign on the tablet. */
r.get('/:id/consent-template', (req, res) => {
  const db = req.db; const p = find(db.patients, req.params.id, 'Patient');
  const procedure = str(req.query.procedure, 200) || 'the proposed dental treatment';
  const dentist = provName(db, req.query.providerId || req.membership?.providerId || todaysAppointment(db, p.id)?.providerId) || 'The dentist';
  const clinic = db.settings.practice?.name || 'the clinic';
  const date = new Date().toLocaleDateString(REGION_LOCALE, { day: 'numeric', month: 'long', year: 'numeric' });
  res.json({ text: `I, ${fullName(p)}, agree to ${procedure} at ${clinic}.\n\n${dentist} has explained to me, in a language I understand, what the treatment involves, why it is advised, the expected benefits, the possible risks and side effects (such as pain, swelling, bleeding, infection or numbness), the alternatives including no treatment, and the estimated cost.\n\nI have had the chance to ask questions and they were answered. I understand I can change my mind before the treatment starts.\n\nDate: ${date}` });
});

r.post('/:id/signed-consent', (req, res) => {
  const db = req.db; const p = find(db.patients, req.params.id, 'Patient'); const b = req.body || {};
  const text = str(b.text, 6000); if (!text) bad('The consent text is empty');
  const signature = String(b.signature || '');
  if (!/^data:image\/png;base64,/.test(signature)) bad('Ask the patient to sign in the box');
  if (signature.length > 400_000) bad('The signature image is too large');
  const signerName = str(b.signerName, 120) || fullName(p);
  const signerRole = ['patient', 'guardian'].includes(b.signerRole) ? b.signerRole : 'patient';
  const appt = b.appointmentId ? find(db.appointments, b.appointmentId, 'Appointment') : todaysAppointment(db, p.id);
  const doc = { id: id('doc'), patientId: p.id, providerId: req.membership?.providerId || appt?.providerId || null, appointmentId: appt?.id || null, kind: 'consent', title: `Consent: ${str(b.procedure, 120) || 'treatment'}`, text, signature, signerName, signerRole, signedAt: nowIso(), witness: req.user, createdAt: nowIso(), createdBy: req.user, sentAt: null };
  db.documents.push(doc);
  log(db, 'patient', `${fullName(p)} signed a consent for ${str(b.procedure, 120) || 'treatment'} (witness ${req.user})`, { patientId: p.id });
  req.store.save();
  res.status(201).json(doc);
});

export default r;
