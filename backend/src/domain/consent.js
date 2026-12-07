/**
 * Patient consent, as the Digital Personal Data Protection Act, 2023 expects it:
 *   - consent is per purpose, and every grant or withdrawal is kept (who, when, how) so the clinic can show it,
 *   - withdrawing is as easy as giving: a patient can reply STOP (or the same in Hindi, Kannada, Tamil, Telugu,
 *     Malayalam, Marathi, Bengali, Gujarati) on WhatsApp or SMS, and START to come back,
 *   - every outgoing message is checked here first, so no screen or job can message someone who said no.
 *
 * Purposes:
 *   reminders — appointment reminders, recalls, forms, tokens, receipts, aftercare and replies (care-related; allowed until STOP ALL)
 *   marketing — offers, greetings, review requests, birthday wishes and campaigns (needs an explicit yes)
 * STOP withdraws marketing; STOP ALL withdraws reminders too (the clinic can still answer a message the patient sends).
 */
import { id, nowIso, log } from '../lib.js';
import { emit } from './webhooks.js';

export const PURPOSES = {
  reminders: 'Appointment reminders, recalls, forms, receipts and aftercare',
  marketing: 'Offers, greetings, review requests and campaigns',
};

/** Message types sent for marketing purposes; everything else is care-related. */
// Recalls, post-visit thank-yous and welcome notes are about the patient's own care, so they follow the reminders purpose.
export const MARKETING_TYPES = new Set(['marketing', 'campaign', 'offer', 'festival', 'birthday', 'review', 'reactivation', 'referral']);

const STOP = ['stop', 'unsubscribe', 'opt out', 'optout', 'cancel messages', 'no more messages', 'बंद करें', 'बंद करो', 'रोकें', 'मत भेजें', 'ನಿಲ್ಲಿಸಿ', 'நிறுத்து', 'ఆపండి', 'നിർത്തുക', 'थांबवा', 'বন্ধ করুন', 'બંધ કરો'];
const START = ['start', 'unstop', 'subscribe', 'resume', 'शुरू करें', 'चालू करें', 'ಪ್ರಾರಂಭಿಸಿ', 'தொடங்கு', 'ప్రారంభించండి', 'ആരംഭിക്കുക', 'सुरू करा', 'শুরু করুন', 'શરૂ કરો'];

/** Recognises an opt-out / opt-in reply. Only short messages count, so "please don't stop my treatment" is not an opt-out. */
export function consentCommand(text) {
  const t = String(text || '').trim().toLowerCase().replace(/[.!।]+$/, '');
  if (!t || t.length > 24) return null;
  if (/^stop\s*all$/.test(t) || t === 'stopall') return 'stop_all';
  if (STOP.includes(t)) return 'stop';
  if (START.includes(t)) return 'start';
  return null;
}

/**
 * Current state of one purpose for a patient. Care messages are allowed until the patient says STOP ALL (they gave
 * their number to be looked after). Marketing needs an explicit yes: a patient never asked counts as no.
 */
export function hasConsent(patient, purpose) {
  if (!patient) return false;
  if (purpose === 'marketing') return patient.marketingOptIn === true;
  if (purpose === 'reminders') return patient.remindersOptOut !== true;
  return false;
}

/** Records a grant or withdrawal and applies it. Returns the log entry. */
export function recordConsent(db, patient, { purpose, granted, source = 'staff', by = 'Staff', note = '' }) {
  if (!PURPOSES[purpose]) throw new Error(`Unknown consent purpose: ${purpose}`);
  const at = nowIso();
  const entry = { id: id('cns'), purpose, granted: !!granted, source, by, at, note: String(note || '').slice(0, 200) };
  (patient.consentLog ||= []).push(entry);
  if (purpose === 'marketing') { patient.marketingOptIn = !!granted; patient.marketingOptChangedAt = at; }
  if (purpose === 'reminders') { patient.remindersOptOut = !granted; patient.remindersOptChangedAt = at; }
  log(db, 'consent', `${by}: ${granted ? 'consent given' : 'consent withdrawn'} for ${purpose} (${source})`, { patientId: patient.id });
  emit(db, 'consent.changed', { patientId: patient.id, purpose, granted: !!granted, source, at });
  return entry;
}

/** Applies a STOP / STOP ALL / START reply from a patient. Returns the confirmation to send back, or null. */
export function applyConsentCommand(db, patient, cmd, { source }) {
  if (!patient || !cmd) return null;
  const name = db.settings.practice?.name || 'the clinic';
  if (cmd === 'stop') { recordConsent(db, patient, { purpose: 'marketing', granted: false, source, by: 'Patient' }); return `You will no longer get offers or greetings from ${name}. Appointment reminders continue; reply STOP ALL to stop those too, or START to undo.`; }
  if (cmd === 'stop_all') { recordConsent(db, patient, { purpose: 'marketing', granted: false, source, by: 'Patient' }); recordConsent(db, patient, { purpose: 'reminders', granted: false, source, by: 'Patient' }); return `You will no longer get messages from ${name}, except replies when you write to us. Reply START to undo.`; }
  if (cmd === 'start') { recordConsent(db, patient, { purpose: 'reminders', granted: true, source, by: 'Patient' }); recordConsent(db, patient, { purpose: 'marketing', granted: true, source, by: 'Patient' }); return `Welcome back. ${name} will send your reminders and updates again. Reply STOP any time.`; }
  return null;
}

/**
 * May this message go to this patient? A reply within 24 hours of the patient's own message is always allowed
 * (they started the conversation); otherwise the purpose of the message must have consent.
 */
export function messageAllowed(db, patient, type, { now = nowIso() } = {}) {
  if (!patient) return { ok: true };
  const purpose = MARKETING_TYPES.has(type) ? 'marketing' : 'reminders';
  if (hasConsent(patient, purpose)) return { ok: true, purpose };
  if (purpose === 'reminders' && repliedWithin24h(db, patient, now)) return { ok: true, purpose, reason: 'reply to the patient' };
  return { ok: false, purpose, reason: purpose === 'marketing' ? 'Patient has not agreed to marketing messages' : 'Patient asked not to receive messages (STOP ALL)' };
}

function repliedWithin24h(db, patient, now) {
  const since = new Date(now).getTime() - 24 * 3600000;
  return db.conversations.some((c) => c.patientId === patient.id && (c.messages || []).some((m) => m.from === 'patient' && new Date(m.at).getTime() >= since));
}

/**
 * Right to erasure: removes what identifies the patient while keeping the records the clinic must retain by law
 * (clinical notes and payment records), now linked to an anonymous record. Returns what was erased and kept.
 */
export function erasePatient(db, patient, { by = 'Staff', reason = '' } = {}) {
  const at = nowIso();
  const pid = patient.id;
  for (const k of ['email', 'phone', 'dob', 'address', 'city', 'abhaNumber', 'abhaAddress', 'notes', 'photo']) if (k in patient) patient[k] = '';
  patient.firstName = 'Erased'; patient.lastName = 'patient'; patient.tags = []; patient.familyIds = [];
  patient.insurance = { type: 'self', carrier: '', memberId: '', groupNumber: '', tpa: '', cardScannedAt: null, verified: false };
  patient.marketingOptIn = false; patient.remindersOptOut = true;
  patient.erasedAt = at; patient.erasedBy = by;
  let messages = 0; let comms = 0; let forms = 0;
  for (const c of db.conversations) if (c.patientId === pid) { c.contactName = 'Erased patient'; c.contactPhone = ''; for (const m of c.messages || []) { m.text = '[erased]'; messages += 1; } }
  for (const c of db.communications) if (c.patientId === pid) { c.body = '[erased]'; comms += 1; }
  for (const p of db.formPackets || []) if (p.patientId === pid) { for (const s of Object.values(p.sections || {})) s.data = {}; forms += 1; }
  for (const k of db.calls || []) if (k.patientId === pid) { k.transcript = []; k.contactName = 'Erased patient'; k.phone = ''; if (k.notes) { k.notes.summary = '[erased]'; k.notes.clinicalQuestion = ''; } }
  (patient.consentLog ||= []).push({ id: id('cns'), purpose: 'erasure', granted: false, source: 'staff', by, at, note: String(reason || 'Patient asked for erasure').slice(0, 200) });
  log(db, 'privacy', `${by} erased the personal details of a patient on request`, { patientId: pid });
  emit(db, 'patient.erased', { patientId: pid, at });
  return {
    erased: { profile: true, messages, communications: comms, forms },
    kept: ['Appointments and payments (needed for tax and accounting records)', 'Clinical notes and treatment plans (dental records must be retained)', 'The consent history (proof of what the patient agreed to)'],
  };
}

/** Everything held about one patient, for a copy-of-my-data request. */
export function exportPatient(db, patient) {
  const pid = patient.id;
  return {
    exportedAt: nowIso(),
    clinic: db.settings.practice?.name,
    patient,
    appointments: db.appointments.filter((a) => a.patientId === pid),
    treatmentPlans: (db.treatmentPlans || []).filter((t) => t.patientId === pid),
    forms: (db.formPackets || []).filter((p) => p.patientId === pid).map((p) => ({ id: p.id, status: p.status, sections: p.sections })),
    messages: db.conversations.filter((c) => c.patientId === pid).map((c) => ({ channel: c.channel, messages: c.messages })),
    communications: db.communications.filter((c) => c.patientId === pid),
    visits: (db.visits || []).filter((v) => v.patientId === pid),
    clinicalNotes: (db.clinicalNotes || []).filter((n) => n.patientId === pid),
    documents: (db.documents || []).filter((d) => d.patientId === pid),
    consentHistory: patient.consentLog || [],
  };
}
