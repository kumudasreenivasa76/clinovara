import { Router } from 'express';
import crypto from 'node:crypto';
import { id, nowIso, bad, find, log } from '../lib.js';
import { EVENTS, emit, pending } from '../domain/webhooks.js';
import { resend, outboxSummary } from '../domain/ehr.js';
import { mailConfigured } from '../domain/mailer.js';
import { smsReady, whatsappReady, twilioReady, channelStatus } from '../domain/providers.js';
import { aiMode } from '../domain/frontDesk.js';

const r = Router();

/**
 * Clinic messaging settings, validated strictly: these values end up in provider request URLs and payloads
 * (with the server's credentials), so only the expected shapes and characters are kept.
 */
const ID = /^[0-9]{5,25}$/; const NAME = /^[a-z0-9_]{1,512}$/; const DLT = /^[A-Za-z0-9_-]{3,64}$/; const PHONE = /^\+?[0-9]{6,15}$/; const SENDER = /^[A-Za-z0-9]{3,11}$|^MG[0-9a-f]{32}$/;
const PARAM = /^[a-zA-Z]{1,24}$/;
const pick = (v, re) => (typeof v === 'string' && re.test(v.trim()) ? v.trim() : '');
const params = (list) => (Array.isArray(list) ? list.filter((x) => typeof x === 'string' && PARAM.test(x)).slice(0, 10) : []);
const tplMap = (obj, key, re) => Object.fromEntries(Object.entries(obj && typeof obj === 'object' ? obj : {}).filter(([k]) => /^[a-z_]{2,30}$/.test(k)).map(([k, t]) => [k, { [key]: pick(t?.[key], re), params: params(t?.params) }]).filter(([, t]) => t[key]).slice(0, 40));
export function cleanMessaging(m = {}) {
  const wa = m.whatsapp || {}; const sms = m.sms || {}; const voice = m.voice || {};
  return {
    provider: ['none', 'whatsapp', 'sms', 'both'].includes(m.provider) ? m.provider : 'none',
    whatsapp: {
      phoneNumberId: pick(wa.phoneNumberId, ID), number: pick(wa.number, PHONE),
      template: wa.template?.name && NAME.test(wa.template.name) ? { name: wa.template.name, params: params(wa.template.params) } : null,
      templates: tplMap(wa.templates, 'name', NAME),
      languages: Object.fromEntries(Object.entries(wa.languages || {}).filter(([k, v]) => /^[a-z]{2,3}$/.test(k) && /^[a-z]{2,3}(_[A-Z]{2})?$/.test(String(v)))),
    },
    sms: {
      provider: ['auto', 'msg91', 'twilio'].includes(sms.provider) ? sms.provider : 'auto',
      from: pick(sms.from, PHONE) || pick(sms.from, SENDER), senderId: pick(sms.senderId, SENDER), dltEntityId: pick(sms.dltEntityId, /^[0-9]{10,25}$/),
      template: sms.template?.id && DLT.test(sms.template.id) ? { id: sms.template.id, params: params(sms.template.params) } : null,
      templates: tplMap(sms.templates, 'id', DLT),
    },
    voice: { number: pick(voice.number, PHONE), forwardTo: pick(voice.forwardTo, PHONE) },
  };
}

const cfg = (db) => (db.settings.integrations ||= { apiKey: '', webhooks: [], messaging: { provider: 'none' }, ehr: {}, abdm: {} });

/** What is switched on. Provider credentials live in the server environment, never in clinic settings. */
r.get('/status', (req, res) => {
  const db = req.db; const c = cfg(db); const m = db.settings.marketing || {};
  res.json({
    server: { email: mailConfigured(), sms: smsReady(db), whatsapp: whatsappReady(db), voice: twilioReady(), ai: aiMode() === 'claude' },
    channels: channelStatus(db),
    clinic: { googleReview: !!m.googleReviewUrl, calendarFeeds: !!db.settings.calendarFeeds?.enabled || undefined, webhooks: c.webhooks.length, apiKey: !!c.apiKey },
    outbox: { simulated: db.communications.filter((x) => x.delivery === 'simulated').length, failed: db.communications.filter((x) => x.delivery === 'failed').length, sent: db.communications.filter((x) => x.delivery === 'sent').length },
  });
});

r.get('/', (req, res) => {
  const c = cfg(req.db);
  res.json({ ...c, apiKey: c.apiKey ? `${c.apiKey.slice(0, 6)}…${c.apiKey.slice(-4)}` : '', hasApiKey: !!c.apiKey, events: EVENTS, fhirBase: '/api/fhir', log: req.db.webhookLog.slice(0, 50) });
});

r.post('/api-key', (req, res) => {
  const c = cfg(req.db);
  c.apiKey = `clv_${crypto.randomBytes(24).toString('base64url')}`;
  log(req.db, 'settings', `${req.user} generated a new integration API key`);
  req.store.save();
  res.json({ apiKey: c.apiKey, note: 'Shown once. Send it as the x-api-key header on /api/fhir requests.' });
});
r.delete('/api-key', (req, res) => { cfg(req.db).apiKey = ''; req.store.save(); res.json({ ok: true }); });

r.put('/config', (req, res) => {
  const c = cfg(req.db); const b = req.body || {};
  if (b.messaging) c.messaging = cleanMessaging({ ...c.messaging, ...b.messaging });
  if (b.ehr) c.ehr = { ...c.ehr, ...b.ehr };
  if (b.abdm) c.abdm = { ...c.abdm, ...b.abdm };
  req.store.save();
  res.json(c);
});

r.post('/webhooks', (req, res) => {
  const c = cfg(req.db); const b = req.body || {};
  if (!/^https?:\/\//.test(b.url || '')) bad('Webhook URL must start with http:// or https://');
  const w = { id: id('wh'), url: b.url, events: Array.isArray(b.events) ? b.events.filter((e) => EVENTS.includes(e) && e !== 'test.ping') : [], secret: b.secret || crypto.randomBytes(16).toString('hex'), active: b.active !== false, name: b.name || '', createdAt: nowIso() };
  c.webhooks.push(w);
  req.store.save();
  res.status(201).json(w);
});
r.patch('/webhooks/:id', (req, res) => {
  const w = find(cfg(req.db).webhooks, req.params.id, 'Webhook');
  for (const k of ['url', 'name', 'secret', 'active']) if (req.body?.[k] !== undefined) w[k] = req.body[k];
  if (Array.isArray(req.body?.events)) w.events = req.body.events.filter((e) => EVENTS.includes(e));
  req.store.save();
  res.json(w);
});
r.delete('/webhooks/:id', (req, res) => { const c = cfg(req.db); c.webhooks = c.webhooks.filter((w) => w.id !== req.params.id); req.store.save(); res.json({ ok: true }); });
r.post('/webhooks/:id/test', async (req, res) => {
  const w = find(cfg(req.db).webhooks, req.params.id, 'Webhook');
  const before = req.db.webhookLog.length;
  emit({ ...req.db, settings: { ...req.db.settings, integrations: { ...cfg(req.db), webhooks: [w] } }, webhookLog: req.db.webhookLog }, 'test.ping', { message: 'Hello from Clinovara', at: nowIso() });
  await pending();
  req.store.save();
  res.json({ delivered: req.db.webhookLog.length > before ? req.db.webhookLog[0] : null });
});
r.get('/log', (req, res) => res.json(req.db.webhookLog.slice(0, Number(req.query.limit || 100))));

r.get('/ehr-outbox', (req, res) => res.json((req.db.ehrOutbox || []).slice(0, Number(req.query.limit || 100)).map(outboxSummary)));
r.post('/ehr-outbox/:id/resend', (req, res) => { const e = resend(req.db, req.params.id); if (!e) bad('Not found'); req.store.save(); res.json(outboxSummary(e)); });

export default r;
