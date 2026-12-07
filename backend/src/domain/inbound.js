/**
 * Messages patients send on WhatsApp or SMS. They reach the same front-desk assistant as the website chat:
 * the patient is matched by phone number (a verified channel, unlike a website visitor), the reply goes back on the
 * channel they used, and STOP / START replies change their consent (see consent.js).
 */
import { id, nowIso, digits, fullName, log } from '../lib.js';
import { emit } from './webhooks.js';
import { consentCommand, applyConsentCommand } from './consent.js';
import { deliver } from './messaging.js';
import { processPatientMessage } from '../routes/conversations.js';
import { REGION_DIAL } from '../region.js';

const SEEN_MAX = 500;

/** Handles one inbound message. Returns { reply, conversation, duplicate }. The caller saves the store afterwards. */
export async function receiveMessage(db, { channel, from, text, name = '', providerMessageId = null, frontendBase = '' }) {
  // Providers retry webhooks; never answer the same message twice.
  db.inboundSeen ||= [];
  if (providerMessageId) {
    if (db.inboundSeen.includes(providerMessageId)) return { duplicate: true };
    db.inboundSeen.push(providerMessageId); if (db.inboundSeen.length > SEEN_MAX) db.inboundSeen.splice(0, db.inboundSeen.length - SEEN_MAX);
  }
  const cc = db.settings.locale?.phoneCountryCode || REGION_DIAL;
  const num = digits(from, cc);
  const matches = num ? db.patients.filter((p) => !p.erasedAt && digits(p.phone, cc) === num) : [];
  const patient = matches.length === 1 ? matches[0] : null;
  let conv = db.conversations.find((c) => c.status !== 'closed' && c.channel === channel && (patient ? c.patientId === patient.id : digits(c.contactPhone, cc) === num));
  if (!conv) {
    conv = { id: id('cnv'), patientId: patient?.id || null, candidates: matches.length > 1 ? matches.map((p) => p.id) : null, contactName: patient ? fullName(patient) : (String(name || '').slice(0, 80) || `+${cc} ${num}`), contactPhone: num, channel, status: 'ai', reason: '', createdAt: nowIso(), updatedAt: nowIso(), messages: [], assignedTo: null, unread: true, ai: {} };
    db.conversations.unshift(conv);
  }
  if (conv.status === 'closed') conv.status = 'ai';
  emit(db, 'message.received', { conversationId: conv.id, patientId: conv.patientId, channel, from: num });

  let reply = null;
  const cmd = consentCommand(text);
  if (cmd) {
    conv.messages.push({ id: id('msg'), from: 'patient', text, at: nowIso(), channel });
    if (patient) reply = applyConsentCommand(db, patient, cmd, { source: channel });
    else {
      // A number we cannot tie to one patient record: remember the request against the number itself.
      (db.optOuts ||= []).push({ id: id('opt'), phone: num, command: cmd, channel, at: nowIso() });
      log(db, 'consent', `${cmd === 'start' ? 'Opt-in' : 'Opt-out'} from +${cc} ${num} (${channel}), not matched to one patient`);
      reply = cmd === 'start' ? 'Thank you. You will receive messages from us again.' : 'You will not receive further messages from us. Reply START to undo.';
    }
    conv.messages.push({ id: id('msg'), from: 'ai', text: reply, at: nowIso(), intent: 'consent' });
    conv.updatedAt = nowIso(); conv.unread = false;
  } else {
    const aiMsg = await processPatientMessage(db, conv, text, { frontendBase });
    reply = aiMsg?.text || null; // null when staff have taken the conversation over: they answer from the inbox
  }

  if (reply) {
    const c = { id: id('cm'), patientId: patient?.id || null, type: cmd ? 'consent' : 'reply', channel, body: reply, sentAt: nowIso(), status: 'sent', by: 'Clinovara', conversationId: conv.id, delivery: 'simulated', lang: patient?.preferredLanguage || 'en' };
    db.communications.unshift(c);
    await deliver(db, c, { patient, phone: num });
  }
  return { reply, conversation: conv };
}

/** Applies a delivery update from a provider to the matching outgoing message. Returns true when one matched. */
export function applyStatus(db, { providerMessageId, status, error = '' }) {
  const c = db.communications.find((x) => x.providerMessageId && x.providerMessageId === providerMessageId);
  if (!c) return false;
  const s = { accepted: 'sent', queued: 'sent', sending: 'sent', sent: 'sent', delivered: 'delivered', read: 'read', undelivered: 'failed', failed: 'failed' }[status] || status;
  const rank = { sent: 1, delivered: 2, read: 3, failed: 4 };
  if ((rank[s] || 0) >= (rank[c.deliveryStatus] || 0)) { c.deliveryStatus = s; c.deliveryUpdatedAt = nowIso(); }
  if (s === 'failed') { c.delivery = 'failed'; c.deliveryError = error || 'The provider could not deliver this message'; }
  emit(db, 'message.status', { communicationId: c.id, patientId: c.patientId, status: s });
  return true;
}
