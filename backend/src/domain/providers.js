/**
 * Real outbound messaging. Credentials live in the server environment; each clinic's numbers, sender IDs and
 * approved template names live in its settings (integrations.messaging), so several clinics can share one account.
 *
 * WhatsApp Cloud API (Meta)     WHATSAPP_TOKEN, WHATSAPP_PHONE_ID (default number), WHATSAPP_APP_SECRET, WHATSAPP_VERIFY_TOKEN
 *   Inside 24 hours of the patient's last message the reply is free text. Outside it, Meta only delivers an approved
 *   template: the clinic's template for that message type, else its general template (body = the message).
 * SMS in India: MSG91           MSG91_AUTH_KEY (+ the clinic's DLT sender ID and DLT template / flow IDs; MSG91_OTP_TEMPLATE_ID for login codes)
 *   TRAI's DLT rules: every SMS must match a registered template, so each message type maps to a registered flow.
 * SMS elsewhere / fallback: Twilio   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM (number or MG… service SID)
 * Phone calls: Twilio Voice (see routes/telephony.js), same Twilio credentials.
 *
 * Template parameters are named; values come from the message's own facts (patient, appointment, clinic), and
 * `message` is the full text. Example clinic setting:
 *   whatsapp: { phoneNumberId: '1234', template: { name: 'clinic_update', params: ['firstName', 'practice', 'message'] },
 *               templates: { reminder: { name: 'appointment_reminder', params: ['firstName', 'visitType', 'when', 'location'] } } }
 *   sms: { provider: 'msg91', senderId: 'SMLCRE', templates: { reminder: { id: '6655aa…', params: ['firstName', 'when'] } } }
 */
import { HttpError } from '../lib.js';
import { REGION_DIAL } from '../region.js';

const env = (k) => process.env[k] || '';
export const messagingCfg = (db) => db?.settings?.integrations?.messaging || {};

/** Digits only with country code, e.g. 919845012345. National numbers get the clinic's default code. */
export const intl = (phone, dial = REGION_DIAL) => { const d = String(phone || '').replace(/\D/g, ''); return d.length > 10 ? d : `${dial}${d}`; };

/** The public https address providers call back on (status updates, voice turns). */
export function publicBase() {
  const u = env('CLINOVARA_PUBLIC_URL') || env('CLINOVARA_FRONTEND_URL');
  try { return u ? new URL(u).origin : ''; } catch { return ''; }
}

// ── which providers are on ──────────────────────────────────────────────────────────────────────────────────────
export const twilioReady = () => !!(env('TWILIO_ACCOUNT_SID') && env('TWILIO_AUTH_TOKEN'));
export const msg91Ready = () => !!env('MSG91_AUTH_KEY');
export function smsProvider(db) {
  const want = messagingCfg(db).sms?.provider || 'auto';
  if (want === 'msg91') return msg91Ready() ? 'msg91' : null;
  if (want === 'twilio') return twilioReady() && (messagingCfg(db).sms?.from || env('TWILIO_FROM')) ? 'twilio' : null;
  if (msg91Ready()) return 'msg91';
  if (twilioReady() && (messagingCfg(db).sms?.from || env('TWILIO_FROM'))) return 'twilio';
  return null;
}
export const smsReady = (db) => !!smsProvider(db);
export const whatsappPhoneId = (db) => messagingCfg(db).whatsapp?.phoneNumberId || env('WHATSAPP_PHONE_ID');
export const whatsappReady = (db) => !!(env('WHATSAPP_TOKEN') && whatsappPhoneId(db));

/** Meta language codes for a patient's preferred language. A clinic may override them per language. */
const WA_LANG = { en: 'en', hi: 'hi', kn: 'kn', ta: 'ta', te: 'te', ml: 'ml', mr: 'mr', bn: 'bn', gu: 'gu', pa: 'pa', ur: 'ur', or: 'or', es: 'es' };

/** Meta rejects template parameters with line breaks, tabs or long runs of spaces. */
const cleanParam = (v) => String(v ?? '').replace(/[\r\n\t]+/g, ' · ').replace(/ {4,}/g, '   ').trim().slice(0, 1000) || '-';

function templateFor(cfg, type) {
  const t = cfg?.templates?.[type] || cfg?.template || null;
  return t && (t.name || t.id) ? t : null;
}
const paramValues = (tpl, vars) => (tpl.params?.length ? tpl.params : ['message']).map((k) => cleanParam(vars[k]));

async function call(url, init, label) {
  let res;
  try { res = await fetch(url, init); } catch { throw new HttpError(502, `Could not reach ${label}. Try again in a moment.`); }
  const text = await res.text().catch(() => '');
  let json = null; try { json = JSON.parse(text); } catch { /* not json */ }
  if (!res.ok) {
    console.error(`[${label}] rejected`, res.status, text.slice(0, 300));
    const why = json?.error?.message || json?.message || `HTTP ${res.status}`;
    throw new HttpError(502, `${label} did not accept the message: ${why}`);
  }
  return json || {};
}

// ── WhatsApp ────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * Sends a WhatsApp message. `sessionOpen` = the patient wrote in the last 24 hours (free text allowed).
 * Returns { provider, messageId, template }. Throws { code: 'NO_TEMPLATE' } when a template is needed but none is set.
 */
export async function sendWhatsApp(db, toDigits, body, { type = 'custom', vars = {}, sessionOpen = false, lang = 'en' } = {}) {
  const cfg = messagingCfg(db).whatsapp || {};
  const url = `https://graph.facebook.com/v20.0/${whatsappPhoneId(db)}/messages`;
  const headers = { authorization: `Bearer ${env('WHATSAPP_TOKEN')}`, 'content-type': 'application/json' };
  let payload; let template = null;
  if (sessionOpen) {
    payload = { messaging_product: 'whatsapp', recipient_type: 'individual', to: toDigits, type: 'text', text: { preview_url: false, body: String(body).slice(0, 4096) } };
  } else {
    const tpl = templateFor(cfg, type);
    if (!tpl) { const e = new HttpError(409, 'No approved WhatsApp template is set for messages outside the 24-hour window'); e.code = 'NO_TEMPLATE'; throw e; }
    template = tpl.name;
    const code = cfg.languages?.[lang] || tpl.languages?.[lang] || WA_LANG[lang] || 'en';
    payload = { messaging_product: 'whatsapp', to: toDigits, type: 'template', template: { name: tpl.name, language: { code }, components: [{ type: 'body', parameters: paramValues(tpl, { ...vars, message: body }).map((text) => ({ type: 'text', text })) }] } };
  }
  const out = await call(url, { method: 'POST', headers, body: JSON.stringify(payload) }, 'WhatsApp');
  return { provider: 'whatsapp_cloud', messageId: out.messages?.[0]?.id || null, template };
}

// ── SMS ─────────────────────────────────────────────────────────────────────────────────────────────────────────
export async function sendSms(db, toDigits, body, { type = 'custom', vars = {} } = {}) {
  const p = smsProvider(db);
  if (p === 'msg91') return sendMsg91(db, toDigits, body, { type, vars });
  if (p === 'twilio') return sendTwilioSms(db, toDigits, body);
  throw new HttpError(503, 'No SMS provider is connected');
}

/** MSG91 Flow API: the flow is the DLT-registered template; its ##var1##… are filled from the template's params. */
async function sendMsg91(db, toDigits, body, { type, vars }) {
  const cfg = messagingCfg(db).sms || {};
  // Login codes are sent for the platform, not a clinic: their DLT template comes from MSG91_OTP_TEMPLATE_ID.
  const tpl = type === 'otp' ? (env('MSG91_OTP_TEMPLATE_ID') ? { id: env('MSG91_OTP_TEMPLATE_ID'), params: ['code'] } : null) : templateFor(cfg, type);
  if (!tpl?.id) { const e = new HttpError(409, `No DLT template is set for "${type}" SMS (India requires a registered template for every SMS)`); e.code = 'NO_TEMPLATE'; throw e; }
  const recipient = { mobiles: toDigits };
  paramValues(tpl, { ...vars, message: body }).forEach((v, i) => { recipient[`var${i + 1}`] = v.slice(0, 30 * 4); });
  const out = await call('https://control.msg91.com/api/v5/flow', { method: 'POST', headers: { authkey: env('MSG91_AUTH_KEY'), 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ template_id: tpl.id, short_url: '0', recipients: [recipient] }) }, 'MSG91');
  return { provider: 'msg91', messageId: out.message || out.request_id || null, template: tpl.id };
}

async function sendTwilioSms(db, toDigits, body) {
  const sid = env('TWILIO_ACCOUNT_SID'); const from = messagingCfg(db).sms?.from || env('TWILIO_FROM');
  const form = new URLSearchParams({ To: `+${toDigits}`, Body: body });
  form.set(from.startsWith('MG') ? 'MessagingServiceSid' : 'From', from);
  if (publicBase()) form.set('StatusCallback', `${publicBase()}/api/telephony/twilio/status`);
  const out = await call(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, { method: 'POST', headers: { authorization: `Basic ${Buffer.from(`${sid}:${env('TWILIO_AUTH_TOKEN')}`).toString('base64')}`, 'content-type': 'application/x-www-form-urlencoded' }, body: form }, 'Twilio');
  return { provider: 'twilio', messageId: out.sid || null, template: null };
}

/** What the clinic still has to set up for each channel — shown in Settings so gaps are visible. */
export function channelStatus(db) {
  const m = messagingCfg(db);
  return {
    whatsapp: { credentials: !!env('WHATSAPP_TOKEN'), phoneNumberId: !!whatsappPhoneId(db), webhookSecret: !!env('WHATSAPP_APP_SECRET'), verifyToken: !!env('WHATSAPP_VERIFY_TOKEN'), generalTemplate: !!templateFor(m.whatsapp, '__general__'), templates: Object.keys(m.whatsapp?.templates || {}) },
    sms: { provider: smsProvider(db), msg91: msg91Ready(), deliveryToken: !!env('MSG91_WEBHOOK_TOKEN'), twilio: twilioReady(), senderId: m.sms?.senderId || m.sms?.from || env('TWILIO_FROM') || '', dltTemplates: Object.keys(m.sms?.templates || {}), generalTemplate: !!m.sms?.template?.id },
    voice: { twilio: twilioReady(), number: m.voice?.number || '', forwardTo: m.voice?.forwardTo || '', publicUrl: publicBase() },
  };
}
