/**
 * Webhooks the providers call: WhatsApp Cloud API (Meta), Twilio (SMS and voice) and MSG91 (India SMS delivery reports).
 *
 * Security: nothing here is trusted until the provider's signature checks out —
 *   Meta signs the raw body with the app secret (X-Hub-Signature-256, HMAC-SHA256),
 *   Twilio signs the URL plus form fields with the auth token (X-Twilio-Signature, HMAC-SHA1),
 *   MSG91 does not sign, so its URL must carry the shared MSG91_WEBHOOK_TOKEN (header x-webhook-token or ?token=).
 * In production a missing secret refuses the request; locally (no secret) requests are accepted for testing.
 *
 * Which clinic: by the number the patient contacted — the clinic's WhatsApp phone number ID or its Twilio number in
 * Settings → Integrations → Messaging. CLINOVARA_DEFAULT_CLINIC (a clinic slug) catches a shared default number.
 *
 * Voice: Twilio answers, plays a language menu built from the clinic's languages (English, हिन्दी, ಕನ್ನಡ, …),
 * then listens with speech recognition in that language (en-IN, hi-IN, kn-IN, ta-IN, te-IN, ml-IN, mr-IN, bn-IN,
 * gu-IN), and each sentence goes to the same assistant as calls and chats (domain/assistant.js). When the assistant
 * needs a person and the clinic is open, the call is put through to the clinic's own number (voice.forwardTo).
 */
import { Router } from 'express';
import crypto from 'node:crypto';
import { HttpError } from '../lib.js';
import { useTimezone } from '../lib.js';
import { receiveMessage, applyStatus } from '../domain/inbound.js';
import { startCall, callerSays, endCall, phrase, assistantSettings, LANG } from '../domain/assistant.js';
import { isOpen, nextOpening, fmtOpening } from '../domain/hours.js';
import { publicBase } from '../domain/providers.js';
import { REGION_DIAL } from '../region.js';

const r = Router();
const env = (k) => process.env[k] || '';
const isProd = () => process.env.NODE_ENV === 'production';
const digitsOnly = (s) => String(s || '').replace(/\D/g, '');
const safeEqual = (a, b) => { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

// Background work started by webhooks (they must answer the provider quickly). Tests wait on this.
let jobs = [];
export const telephonyJobs = () => Promise.allSettled(jobs.splice(0));
const later = (fn) => { const p = Promise.resolve().then(fn).catch((e) => console.error('[telephony]', e.message)); jobs.push(p); return p; };

// ── signatures ──────────────────────────────────────────────────────────────────────────────────────────────────
export function metaSignatureOk(req) {
  const secret = env('WHATSAPP_APP_SECRET');
  if (!secret) return !isProd();
  const sig = String(req.get('x-hub-signature-256') || '');
  const want = `sha256=${crypto.createHmac('sha256', secret).update(req.rawBody || Buffer.from('')).digest('hex')}`;
  return sig.length === want.length && safeEqual(sig, want);
}

/** Twilio signs the exact URL it called; behind a proxy that is the public address, so try the likely ones. */
export function twilioSignatureOk(req) {
  const token = env('TWILIO_AUTH_TOKEN');
  if (!token) return !isProd();
  const sig = String(req.get('x-twilio-signature') || '');
  if (!sig) return false;
  const params = req.body && typeof req.body === 'object' ? req.body : {};
  const tail = Object.keys(params).sort().map((k) => `${k}${params[k]}`).join('');
  const bases = new Set([env('TWILIO_WEBHOOK_BASE'), publicBase(), `${req.get('x-forwarded-proto') || req.protocol}://${req.get('x-forwarded-host') || req.get('host')}`].filter(Boolean).map((b) => b.replace(/\/$/, '')));
  for (const base of bases) {
    const want = crypto.createHmac('sha1', token).update(`${base}${req.originalUrl}${tail}`).digest('base64');
    if (safeEqual(sig, want)) return true;
  }
  return false;
}

// ── which clinic ────────────────────────────────────────────────────────────────────────────────────────────────
function clinicBy(req, match) {
  const reg = req.registry;
  const hit = reg.findTenant((db) => match(db.settings.integrations?.messaging || {}));
  const tenant = hit?.tenant || (env('CLINOVARA_DEFAULT_CLINIC') ? reg.tenantBySlug(env('CLINOVARA_DEFAULT_CLINIC')) : null);
  if (!tenant) return null;
  const store = reg.tenantStore(tenant.id);
  useTimezone(store.db.settings?.locale?.timezone);
  return { tenant, store, db: store.db };
}
const byWhatsAppId = (req, phoneNumberId) => clinicBy(req, (m) => m.whatsapp?.phoneNumberId && m.whatsapp.phoneNumberId === phoneNumberId);
const byTwilioNumber = (req, to) => { const d = digitsOnly(to); return clinicBy(req, (m) => [m.voice?.number, m.sms?.from].some((n) => n && digitsOnly(n) === d)); };

// ── WhatsApp Cloud API ──────────────────────────────────────────────────────────────────────────────────────────
// Meta's one-time check when the webhook URL is saved in the app dashboard.
r.get('/whatsapp', (req, res) => {
  const want = env('WHATSAPP_VERIFY_TOKEN');
  if (req.query['hub.mode'] === 'subscribe' && want && safeEqual(String(req.query['hub.verify_token'] || ''), want)) return res.type('text/plain').send(String(req.query['hub.challenge'] || ''));
  res.sendStatus(403);
});

r.post('/whatsapp', (req, res) => {
  if (!metaSignatureOk(req)) return res.sendStatus(401);
  res.sendStatus(200); // answer at once; Meta retries slow webhooks
  const entries = Array.isArray(req.body?.entry) ? req.body.entry : [];
  for (const entry of entries) for (const change of entry.changes || []) {
    const v = change.value || {};
    const clinic = byWhatsAppId(req, v.metadata?.phone_number_id);
    if (!clinic) { console.warn('[whatsapp] message for an unknown phone number id', v.metadata?.phone_number_id); continue; }
    for (const st of v.statuses || []) { applyStatus(clinic.db, { providerMessageId: st.id, status: st.status, error: st.errors?.[0]?.title || st.errors?.[0]?.message }); clinic.store.save(); }
    for (const m of v.messages || []) {
      const name = (v.contacts || []).find((c) => c.wa_id === m.from)?.profile?.name || '';
      const text = m.type === 'text' ? m.text?.body : m.type === 'button' ? m.button?.text : m.type === 'interactive' ? (m.interactive?.button_reply?.title || m.interactive?.list_reply?.title) : `[${m.type} message]`;
      if (!text) continue;
      later(async () => { await receiveMessage(clinic.db, { channel: 'whatsapp', from: m.from, text, name, providerMessageId: m.id, frontendBase: req.frontendBase }); clinic.store.save(); });
    }
  }
});

// ── Twilio SMS ──────────────────────────────────────────────────────────────────────────────────────────────────
const twiml = (inner = '') => `<?xml version="1.0" encoding="UTF-8"?><Response>${inner}</Response>`;
const xml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function requireTwilio(req, res, next) { if (!twilioSignatureOk(req)) return res.status(401).type('text/plain').send('Bad signature'); next(); }

r.post('/twilio/sms', requireTwilio, (req, res) => {
  const b = req.body || {};
  const clinic = byTwilioNumber(req, b.To);
  res.type('text/xml').send(twiml()); // the reply is sent through the API once the assistant has answered
  if (!clinic || !b.Body) return;
  later(async () => { await receiveMessage(clinic.db, { channel: 'sms', from: b.From, text: String(b.Body).slice(0, 1600), providerMessageId: b.MessageSid, frontendBase: req.frontendBase }); clinic.store.save(); });
});

r.post('/twilio/status', requireTwilio, (req, res) => {
  const b = req.body || {};
  const sid = b.MessageSid || b.SmsSid;
  const hit = sid && req.registry.findTenant((db) => db.communications.some((c) => c.providerMessageId === sid));
  if (hit) { const store = req.registry.tenantStore(hit.tenant.id); applyStatus(store.db, { providerMessageId: sid, status: b.MessageStatus || b.SmsStatus, error: b.ErrorCode ? `Twilio error ${b.ErrorCode}` : '' }); store.save(); }
  res.sendStatus(204);
});

// ── MSG91 delivery reports (India SMS) ─────────────────────────────────────────────────────────────────────────
// MSG91 does not sign webhooks, so the URL carries a shared secret: either the custom header "x-webhook-token"
// (set in MSG91 → Webhook → headers) or ?token= on the URL. It must equal MSG91_WEBHOOK_TOKEN.
export function msg91TokenOk(req) {
  const want = env('MSG91_WEBHOOK_TOKEN');
  if (!want) return !isProd();
  const got = String(req.get('x-webhook-token') || req.query.token || '');
  return !!got && safeEqual(got, want);
}

// MSG91 status codes: 0 sent, 1 delivered, 2 failed, 9 NDNC (promotional to a DND number), 16/25/26 rejected,
// 17 blocked number, 20 country blocked. Pending messages get no report.
const MSG91_STATUS = { 0: 'sent', 1: 'delivered', 2: 'failed', 9: 'failed', 16: 'failed', 17: 'failed', 20: 'failed', 25: 'failed', 26: 'failed' };
const MSG91_REASON = { 9: 'The number is on the Do Not Disturb list (promotional SMS)', 16: 'Rejected by the operator', 17: 'The number is blocked', 20: 'Country code blocked', 25: 'Rejected by the operator', 26: 'Rejected by the operator' };
const EVENT_STATUS = { sent: 'sent', delivered: 'delivered', failed: 'failed', rejected: 'failed', undelivered: 'failed', blocked: 'failed' };

/**
 * Accepts every MSG91 report shape and returns [{ requestId, status, error }]:
 *   v2 (form or JSON): data = '[{"requestId":"…","report":[{"number":"91…","status":"1","desc":"DELIVERED"}]}]'
 *   v3 / new webhook (JSON, one object or an array): { requestId, status: "1", telNum, event: "delivered", failureReason }
 */
export function parseMsg91Reports(body) {
  let items = body;
  if (items && typeof items === 'object' && !Array.isArray(items) && items.data !== undefined && !items.requestId) items = items.data;
  if (typeof items === 'string') { try { items = JSON.parse(items); } catch { return []; } }
  if (!Array.isArray(items)) items = items ? [items] : [];
  const out = [];
  const one = (requestId, x) => {
    if (!requestId) return;
    const code = String(x.status ?? '').trim();
    const word = String(x.event || x.eventName || x.desc || '').toLowerCase();
    const status = MSG91_STATUS[code] || EVENT_STATUS[word] || null;
    if (!status) return;
    const error = status === 'failed' ? String(x.failureReason || x.failedReason || MSG91_REASON[code] || x.desc || '').slice(0, 200) : '';
    out.push({ requestId: String(requestId), status, error });
  };
  for (const it of items) {
    if (!it || typeof it !== 'object') continue;
    if (Array.isArray(it.report)) for (const rep of it.report) one(it.requestId, rep || {});
    else one(it.requestId, it);
  }
  return out.slice(0, 1000);
}

r.post('/msg91/dlr', (req, res) => {
  if (!msg91TokenOk(req)) return res.sendStatus(401);
  let updated = 0;
  for (const rep of parseMsg91Reports(req.body)) {
    const hit = req.registry.findTenant((db) => db.communications.some((c) => c.providerMessageId === rep.requestId));
    if (!hit) continue;
    const store = req.registry.tenantStore(hit.tenant.id);
    if (applyStatus(store.db, { providerMessageId: rep.requestId, status: rep.status, error: rep.error })) { store.save(); updated++; }
  }
  res.json({ ok: true, updated });
});

// ── Twilio Voice ────────────────────────────────────────────────────────────────────────────────────────────────
/** Speech-recognition language and the Twilio (Google) voice used to speak, per language. */
const VOICES = {
  en: ['en-IN', 'Google.en-IN-Standard-A'], hi: ['hi-IN', 'Google.hi-IN-Standard-A'], kn: ['kn-IN', 'Google.kn-IN-Standard-A'], ta: ['ta-IN', 'Google.ta-IN-Standard-A'],
  te: ['te-IN', 'Google.te-IN-Standard-A'], ml: ['ml-IN', 'Google.ml-IN-Standard-A'], mr: ['mr-IN', 'Google.mr-IN-Standard-A'], bn: ['bn-IN', 'Google.bn-IN-Standard-A'],
  gu: ['gu-IN', 'Google.gu-IN-Standard-A'], pa: ['pa-IN', 'Google.pa-IN-Standard-A'], es: ['es-US', 'Google.es-US-Standard-A'],
};
const usClinic = (db) => db.settings.locale?.country === 'US';
const voiceOf = (db, lang) => (lang === 'en' && usClinic(db) ? ['en-US', 'Google.en-US-Standard-C'] : VOICES[lang] || VOICES.en);
const MENU = { en: 'For English, press {{n}}.', hi: 'हिंदी के लिए {{n}} दबाएँ।', kn: 'ಕನ್ನಡಕ್ಕಾಗಿ {{n}} ಒತ್ತಿ.', ta: 'தமிழுக்கு {{n}} அழுத்தவும்.', te: 'తెలుగు కోసం {{n}} నొక్కండి.', ml: 'മലയാളത്തിന് {{n}} അമർത്തുക.', mr: 'मराठीसाठी {{n}} दाबा.', bn: 'বাংলার জন্য {{n}} টিপুন।', gu: 'ગુજરાતી માટે {{n}} દબાવો.', pa: 'ਪੰਜਾਬੀ ਲਈ {{n}} ਦਬਾਓ।', es: 'Para español, oprima {{n}}.' };
const STILL_THERE = { en: 'Sorry, I did not catch that. Could you say it again?', hi: 'माफ़ कीजिए, मैं सुन नहीं पाई। क्या आप फिर से बता सकते हैं?', kn: 'ಕ್ಷಮಿಸಿ, ನನಗೆ ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಹೇಳುತ್ತೀರಾ?' };
const CONNECTING = { en: 'Let me put you through to our team now.', hi: 'मैं आपको अभी हमारी टीम से जोड़ रही हूँ।', kn: 'ನಿಮ್ಮನ್ನು ಈಗ ನಮ್ಮ ತಂಡಕ್ಕೆ ಸಂಪರ್ಕಿಸುತ್ತಿದ್ದೇನೆ.' };

/** What the assistant wrote for a chat, made speakable: no emoji, "say" instead of "reply", one line per option. */
function speakable(text) {
  return String(text || '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}✅]/gu, '').replace(/Reply with the number( that works)?\.?/gi, 'Please say the number that works for you.').replace(/Reply ([A-Z]{1,6}) /g, 'Say $1 ').replace(/\n+/g, '. ').replace(/\s{2,}/g, ' ').trim().slice(0, 3500);
}
const say = (db, lang, text) => { const [code, voice] = voiceOf(db, lang); return `<Say language="${code}" voice="${voice}">${xml(speakable(text))}</Say>`; };
const base = (req) => `${req.baseUrl}/twilio/voice`;
function gather(req, db, call, text) {
  const [code] = voiceOf(db, call.language);
  return `<Gather input="speech" language="${code}" speechTimeout="auto" action="${base(req)}/turn?call=${call.id}" method="POST">${say(db, call.language, text)}</Gather><Redirect method="POST">${base(req)}/turn?call=${call.id}&amp;silent=1</Redirect>`;
}
const callOf = (db, idv) => (db.calls || []).find((c) => c.id === idv);
const clinicLangs = (db) => [...new Set(['en', ...(db.settings.locale?.languages || []).map((l) => l.code)])].filter((c) => VOICES[c]).slice(0, 9);
const forwardTo = (db) => db.settings.integrations?.messaging?.voice?.forwardTo || '';

r.post('/twilio/voice', requireTwilio, (req, res) => {
  const b = req.body || {};
  const clinic = byTwilioNumber(req, b.To);
  res.type('text/xml');
  if (!clinic) return res.send(twiml('<Say>Sorry, this number is not set up yet.</Say><Hangup/>'));
  const { db, store } = clinic;
  if (!assistantSettings(db).enabled) return res.send(twiml(forwardTo(db) ? `<Dial>${xml(forwardTo(db))}</Dial>` : '<Hangup/>'));
  const cc = db.settings.locale?.phoneCountryCode || REGION_DIAL;
  const from = digitsOnly(b.From); const national = from.startsWith(cc) && from.length > 10 ? from.slice(cc.length) : from;
  const { call, patient } = startCall(db, { phone: national, externalId: b.CallSid || null });
  store.save();
  const langs = clinicLangs(db);
  // A known patient with a preferred language, or a one-language clinic, goes straight to the conversation.
  if (patient?.preferredLanguage && VOICES[patient.preferredLanguage] || langs.length < 2) return res.send(twiml(gather(req, db, call, call.transcript[0]?.text || '')));
  const menu = langs.map((l, i) => say(db, l, MENU[l].replace('{{n}}', String(i + 1)))).join('');
  res.send(twiml(`<Gather input="dtmf" numDigits="1" timeout="6" action="${base(req)}/lang?call=${call.id}" method="POST">${menu}</Gather><Redirect method="POST">${base(req)}/lang?call=${call.id}</Redirect>`));
});

r.post('/twilio/voice/lang', requireTwilio, (req, res) => {
  const clinic = byTwilioNumber(req, req.body?.To);
  const call = clinic && callOf(clinic.db, req.query.call);
  res.type('text/xml');
  if (!call) return res.send(twiml('<Hangup/>'));
  const langs = clinicLangs(clinic.db);
  const pick = langs[Number(req.body?.Digits) - 1];
  if (pick) call.language = pick;
  const opening = nextOpening(clinic.db);
  const greeting = phrase(clinic.db, call.language, isOpen(clinic.db) ? 'greetingOpen' : 'greetingClosed', { clinic: clinic.db.settings.practice.name, opens: opening ? fmtOpening(opening.at) : 'soon' });
  clinic.store.save();
  res.send(twiml(gather(req, clinic.db, call, greeting)));
});

r.post('/twilio/voice/turn', requireTwilio, async (req, res) => {
  const clinic = byTwilioNumber(req, req.body?.To);
  const call = clinic && callOf(clinic.db, req.query.call);
  res.type('text/xml');
  if (!call || call.status === 'ended') return res.send(twiml('<Hangup/>'));
  const { db, store } = clinic;
  const heard = String(req.body?.SpeechResult || '').trim();
  if (!heard) {
    call.silences = (call.silences || 0) + 1;
    if (call.silences >= 2) { const { say: bye } = endCall(db, call, { by: 'Phone', reason: 'no speech' }); store.save(); return res.send(twiml(`${say(db, call.language, bye)}<Hangup/>`)); }
    store.save();
    return res.send(twiml(gather(req, db, call, STILL_THERE[call.language] || STILL_THERE.en)));
  }
  call.silences = 0;
  const out = await callerSays(db, call, heard, { frontendBase: req.frontendBase });
  if (out.escalated && forwardTo(db) && isOpen(db)) {
    endCall(db, call, { by: 'Phone', reason: 'transferred' });
    store.save();
    return res.send(twiml(`${say(db, call.language, `${out.say} ${CONNECTING[call.language] || CONNECTING.en}`)}<Dial callerId="${xml(req.body?.To || '')}">${xml(forwardTo(db))}</Dial>`));
  }
  if (out.suggestHangup) {
    const { say: bye } = endCall(db, call, { by: 'Phone', reason: 'completed' });
    store.save();
    return res.send(twiml(`${say(db, call.language, `${out.say} ${bye}`)}<Hangup/>`));
  }
  store.save();
  res.send(twiml(gather(req, db, call, out.say)));
});

// Twilio tells us when the caller hangs up, so the call is summarised and any callback is filed.
r.post('/twilio/voice/status', requireTwilio, (req, res) => {
  const b = req.body || {};
  const sid = b.CallSid;
  const hit = sid && req.registry.findTenant((db) => (db.calls || []).some((c) => c.externalId === sid));
  if (hit && ['completed', 'busy', 'no-answer', 'failed', 'canceled'].includes(b.CallStatus)) {
    const store = req.registry.tenantStore(hit.tenant.id);
    const call = store.db.calls.find((c) => c.externalId === sid);
    if (call.status !== 'ended') { endCall(store.db, call, { by: 'Phone', reason: b.CallStatus === 'completed' ? 'hangup' : b.CallStatus }); store.save(); }
  }
  res.sendStatus(204);
});

r.use((err, req, res, next) => { console.error('[telephony]', err.message); if (res.headersSent) return next(err); res.status(err instanceof HttpError ? err.status : 500).type('text/xml').send(twiml()); });

export default r;
