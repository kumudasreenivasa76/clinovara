import { id, nowIso, log, fullName } from '../lib.js';
import { whatsappReady, smsReady, sendWhatsApp, sendSms, intl } from './providers.js';
import { emit } from './webhooks.js';
import { REGION_LOCALE, REGION_DIAL } from '../region.js';
import { messageAllowed } from './consent.js';

function fmtWhen(iso) {
  return new Date(iso).toLocaleString(REGION_LOCALE, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
function fmtTime(iso) { return new Date(iso).toLocaleTimeString(REGION_LOCALE, { hour: 'numeric', minute: '2-digit' }); }

/** Picks the template body in the patient's preferred language, falling back to English. */
export function templateBody(db, tpl, lang) {
  const b = tpl.body;
  if (typeof b === 'string') return b;
  return b[lang] || b[db.settings.locale?.defaultLanguage || 'en'] || b.en || Object.values(b)[0] || '';
}

export function renderTemplate(db, templateIdOrBody, ctx = {}) {
  const tpl = db.settings.templates.find((t) => t.id === templateIdOrBody);
  const lang = ctx.lang || ctx.patient?.preferredLanguage || db.settings.locale?.defaultLanguage || 'en';
  const body = tpl ? templateBody(db, tpl, lang) : (typeof templateIdOrBody === 'object' ? templateBody(db, { body: templateIdOrBody }, lang) : templateIdOrBody);
  const vars = {
    firstName: ctx.patient?.firstName || 'there',
    lastName: ctx.patient?.lastName || '',
    practice: db.settings.practice.name,
    phone: db.settings.practice.phone,
    visitType: ctx.visitType?.name || 'visit',
    provider: ctx.provider?.name || 'our team',
    location: ctx.location?.name || db.settings.locations?.[0]?.name || '',
    when: ctx.start ? fmtWhen(ctx.start) : '',
    time: ctx.start ? fmtTime(ctx.start) : '',
    formsLink: ctx.formsLink || '',
    treatment: ctx.treatment || 'treatment',
    token: ctx.token || '',
    amount: ctx.amount || '',
    opens: ctx.opens || '',
    calendarLink: ctx.calendarLink || '',
  };
  return body.replace(/\{\{(\w+)\}\}/g, (_, k) => (vars[k] ?? '')).replace(/(branch)\s+/gi, '$1'); // a location already named "Main branch" must not read "Main branch branch"
}

/**
 * Records an outbound message, checks the patient's consent, and hands it to WhatsApp / SMS when connected
 * (see deliver). Every message is kept in the outbox and in the patient's thread either way.
 */
export function sendCommunication(db, { patientId, type, body, channel, appointmentId = null, meta = {}, by = 'Clinovara' }) {
  const patient = db.patients.find((p) => p.id === patientId);
  const ch = channel || db.settings.locale?.defaultChannel || 'sms';
  const c = { id: id('cm'), patientId, type, channel: ch, body, sentAt: nowIso(), status: 'sent', appointmentId, meta, by, delivery: 'simulated', lang: patient?.preferredLanguage || 'en' };
  db.communications.unshift(c);
  // DPDP: nothing goes to a patient who has not agreed to this kind of message. The attempt stays in the outbox, marked.
  const allowed = messageAllowed(db, patient, type);
  if (!allowed.ok) { c.delivery = 'blocked'; c.status = 'blocked'; c.blockedReason = allowed.reason; emit(db, 'communication.sent', { communication: c }); return c; }
  deliver(db, c, { patient });
  if (patient) {
    let conv = db.conversations.find((x) => x.patientId === patientId && x.status !== 'closed');
    if (!conv) {
      conv = { id: id('cnv'), patientId, contactName: fullName(patient), contactPhone: patient.phone, channel: ch, status: 'ai', reason: typeLabel(type), createdAt: nowIso(), updatedAt: nowIso(), messages: [], assignedTo: null, unread: false };
      db.conversations.unshift(conv);
    }
    conv.messages.push({ id: id('msg'), from: by === 'Clinovara' ? 'ai' : 'staff', by, text: body, at: c.sentAt, intent: type, outbound: true });
    conv.updatedAt = c.sentAt;
    c.conversationId = conv.id;
  }
  emit(db, 'communication.sent', { communication: c });
  return c;
}

/** Did this phone number write to us on WhatsApp in the last 24 hours? Then free text is allowed (Meta's service window). */
export function whatsappSessionOpen(db, phone, now = Date.now()) {
  const cc = db.settings.locale?.phoneCountryCode || REGION_DIAL;
  const want = intl(phone, cc);
  return (db.conversations || []).some((c) => c.channel === 'whatsapp' && intl(c.contactPhone, cc) === want && (c.messages || []).some((m) => m.from === 'patient' && now - new Date(m.at).getTime() < 24 * 3600000));
}

/** Named values a provider template can use: the patient, the appointment and the clinic. */
export function templateVars(db, { patient, appointmentId }) {
  const a = appointmentId ? db.appointments.find((x) => x.id === appointmentId) : null;
  const vt = a && db.settings.visitTypes.find((v) => v.id === a.visitTypeId);
  const prov = a && db.settings.providers.find((p) => p.id === a.providerId);
  const loc = a && (db.settings.locations || []).find((l) => l.id === a.locationId);
  return {
    firstName: patient?.firstName || 'there', lastName: patient?.lastName || '', practice: db.settings.practice?.name || '', phone: db.settings.practice?.phone || '',
    visitType: vt?.name || '', provider: prov?.name || '', location: loc?.name || '', when: a ? fmtWhen(a.start) : '', time: a ? fmtTime(a.start) : '',
    date: a ? new Date(a.start).toLocaleDateString(REGION_LOCALE, { weekday: 'short', day: 'numeric', month: 'short' }) : '', token: a ? (db.visits || []).find((v) => v.appointmentId === a.id)?.token || '' : '',
  };
}

/**
 * Hands a recorded message to WhatsApp or SMS when a provider is connected; otherwise it stays in the outbox as
 * 'simulated'. WhatsApp outside the 24-hour window needs an approved template; if the clinic has none, the message
 * falls back to SMS when SMS is connected. Delivery updates (sent → delivered → read / failed) arrive later on
 * /api/telephony and are matched by providerMessageId.
 */
export function deliver(db, c, { patient = null, phone = null } = {}) {
  const to = phone || patient?.phone;
  const wantWa = c.channel === 'whatsapp' && whatsappReady(db);
  const wantSms = (c.channel === 'sms' || c.channel === 'whatsapp') && smsReady(db);
  if (!to || !(wantWa || (c.channel === 'sms' && wantSms))) return Promise.resolve(c);
  c.delivery = 'queued';
  const digits = intl(to, db.settings.locale?.phoneCountryCode || REGION_DIAL);
  const vars = { ...templateVars(db, { patient, appointmentId: c.appointmentId }), ...(c.meta?.vars || {}) };
  const lang = patient?.preferredLanguage || c.lang || db.settings.locale?.defaultLanguage || 'en';
  const ok = (r) => { c.delivery = 'sent'; c.provider = r.provider; c.providerMessageId = r.messageId; if (r.template) c.template = r.template; c.deliveredVia = r.provider === 'whatsapp_cloud' ? 'whatsapp' : 'sms'; return c; };
  const fail = (e) => { c.delivery = 'failed'; c.deliveryError = e.message; return c; };
  const viaSms = () => sendSms(db, digits, c.body, { type: c.type, vars }).then(ok, fail);
  if (!wantWa) return viaSms();
  return sendWhatsApp(db, digits, c.body, { type: c.type, vars, lang, sessionOpen: whatsappSessionOpen(db, to) })
    .then(ok, (e) => (e.code === 'NO_TEMPLATE' && wantSms ? viaSms().then((r) => { r.fallback = 'whatsapp needs a template; sent by SMS'; return r; }) : fail(e)));
}

export function typeLabel(type) {
  return { reminder: 'Appointment reminder', prep: 'Preparation instructions', forms: 'Pre-visit form', recall: 'Recall', post_visit: 'Post-visit check-in', waitlist: 'Waitlist offer', treatment: 'Treatment follow-up', token: 'Token', marketing: 'Campaign', thank_you: 'Thank-you', review_request: 'Review request', missed_call: 'Missed call', missed_appointment: 'Missed appointment', aftercare: 'Aftercare instructions', receipt: 'Payment receipt', custom: 'Message' }[type] || 'Message';
}

export function dueRecalls(db, now = nowIso()) {
  const today = now.slice(0, 10);
  return db.patients.filter((p) => {
    if (!p.nextRecallDue || p.nextRecallDue > today) return false;
    const upcoming = db.appointments.some((a) => a.patientId === p.id && ['scheduled', 'confirmed'].includes(a.status) && a.start > now);
    if (upcoming) return false;
    const recent = db.communications.find((c) => c.patientId === p.id && c.type === 'recall' && (new Date(now) - new Date(c.sentAt)) < 14 * 86400000);
    return !recent;
  });
}

export function duePostVisit(db, now = nowIso()) {
  return db.appointments.filter((a) => a.status === 'completed' && a.completedAt && (new Date(now) - new Date(a.completedAt)) < 3 * 86400000
    && !db.communications.some((c) => c.appointmentId === a.id && c.type === 'post_visit'));
}

export { log };

// ── delivery report ─────────────────────────────────────────────────────────────────────────────────────────────
/** One word for where a message got to, matching the pill in the patient's Messages tab. */
export function deliveryState(c) {
  if (c.delivery === 'blocked') return 'blocked';
  if (c.delivery === 'simulated') return 'not_sent';
  if (c.delivery === 'failed' || c.deliveryStatus === 'failed') return 'failed';
  return c.deliveryStatus || c.delivery || 'not_sent'; // read, delivered, sent, queued
}
const blank = () => ({ total: 0, read: 0, delivered: 0, sent: 0, queued: 0, failed: 0, blocked: 0, not_sent: 0 });
const tally = (t, s) => { t.total++; t[s] = (t[s] || 0) + 1; };
/** Delivered (or read) as a share of messages with a final report. Ones still waiting, blocked or never sent are left out. */
const rateOf = (t) => { const final = t.read + t.delivered + t.failed; return final ? Math.round(((t.read + t.delivered) / final) * 100) : null; };

/**
 * Clinic-wide delivery report for the last `days` days: totals, per channel (the channel actually used, after any
 * WhatsApp → SMS fallback), per message type, the common failure reasons, and the most recent failures.
 */
export function deliveryReport(db, { days = 30, channel = 'all' } = {}) {
  const d = Math.min(Math.max(Number(days) || 30, 1), 365);
  const since = new Date(Date.now() - d * 86400000).toISOString();
  const via = (c) => c.deliveredVia || c.channel || 'whatsapp';
  const list = (db.communications || []).filter((c) => c.sentAt >= since && (channel === 'all' || via(c) === channel));
  const totals = blank(); const byChannel = {}; const byType = {}; const reasons = {}; const failures = [];
  for (const c of list) {
    const s = deliveryState(c);
    tally(totals, s);
    tally(byChannel[via(c)] ||= blank(), s);
    tally(byType[c.type] ||= blank(), s);
    if (s === 'failed') {
      const why = c.deliveryError || 'The provider could not deliver this message';
      reasons[why] = (reasons[why] || 0) + 1;
      if (failures.length < 50) { const p = db.patients.find((x) => x.id === c.patientId); failures.push({ id: c.id, type: c.type, channel: via(c), sentAt: c.sentAt, error: why, patient: p ? { id: p.id, name: fullName(p), phone: p.phone } : null }); }
    }
  }
  const withRate = (t) => ({ ...t, rate: rateOf(t) });
  return {
    days: d, since, channel,
    totals: withRate(totals),
    byChannel: Object.fromEntries(Object.entries(byChannel).map(([k, t]) => [k, withRate(t)])),
    byType: Object.entries(byType).map(([type, t]) => ({ type, ...withRate(t) })).sort((a, b) => b.total - a.total),
    reasons: Object.entries(reasons).map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count).slice(0, 8),
    failures,
  };
}
