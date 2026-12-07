// WhatsApp, SMS (MSG91 / Twilio), phone calls (Twilio Voice), consent and patient rights.
// Provider APIs are never called: outgoing requests are captured, incoming webhooks are signed like the real ones.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import crypto from 'node:crypto';
import { createApp } from '../src/app.js';
import { createRegistry } from '../src/registry.js';
import { telephonyJobs } from '../src/routes/telephony.js';
import { sendCommunication } from '../src/domain/messaging.js';

process.env.CLINOVARA_AI = 'rules';

let app, registry, owner, frontDesk, sent, realFetch, savedEnv;
const ENV = { WHATSAPP_TOKEN: 'wa-token', WHATSAPP_APP_SECRET: 'meta-secret', WHATSAPP_VERIFY_TOKEN: 'verify-me', TWILIO_ACCOUNT_SID: 'ACtest', TWILIO_AUTH_TOKEN: 'twilio-token', MSG91_AUTH_KEY: '' };

async function http(method, path, { body, headers = {}, form = false, sign = null } = {}) {
  const server = app.listen(0); const port = server.address().port;
  try {
    const url = `http://127.0.0.1:${port}${path}`;
    let payload; const h = { ...headers };
    if (form) { payload = new URLSearchParams(body).toString(); h['content-type'] = 'application/x-www-form-urlencoded'; if (sign === 'twilio') h['x-twilio-signature'] = twilioSig(url, body); }
    else if (body !== undefined) { payload = typeof body === 'string' ? body : JSON.stringify(body); h['content-type'] = 'application/json'; if (sign === 'meta') h['x-hub-signature-256'] = `sha256=${crypto.createHmac('sha256', ENV.WHATSAPP_APP_SECRET).update(payload).digest('hex')}`; }
    const res = await realFetch(url, { method, headers: h, body: payload });
    const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { json = text; }
    return { status: res.status, body: json, text };
  } finally { server.close(); }
}
function twilioSig(url, params) {
  const tail = Object.keys(params).sort().map((k) => `${k}${params[k]}`).join('');
  return crypto.createHmac('sha1', ENV.TWILIO_AUTH_TOKEN).update(url + tail).digest('base64');
}
const staff = (t) => ({ authorization: `Bearer ${t}` });
const db = () => registry.tenantStore(registry.tenantBySlug('smilecare').id).db;
const waEvent = (value) => ({ object: 'whatsapp_business_account', entry: [{ id: 'WABA', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { phone_number_id: '111222333', display_phone_number: '918041234567' }, ...value } }] }] });
const waText = (from, text, id = `wamid.${crypto.randomUUID()}`) => waEvent({ contacts: [{ wa_id: from, profile: { name: 'Patient' } }], messages: [{ from, id, timestamp: '1', type: 'text', text: { body: text } }] });

beforeEach(async () => {
  savedEnv = { ...process.env };
  Object.assign(process.env, ENV);
  realFetch = global.fetch;
  sent = [];
  // Capture provider calls; let the test's own requests to the app through.
  global.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u.startsWith('http://127.0.0.1')) return realFetch(url, init);
    sent.push({ url: u, init, body: typeof init.body === 'string' ? (() => { try { return JSON.parse(init.body); } catch { return init.body; } })() : init.body });
    const id = u.includes('graph.facebook.com') ? { messages: [{ id: `wamid.out${sent.length}` }] } : u.includes('msg91') ? { type: 'success', message: `msg91-${sent.length}` } : { sid: `SM${sent.length}` };
    return new Response(JSON.stringify(id), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  registry = createRegistry({ memory: true });
  app = createApp({ registry, frontendBase: 'http://test/' });
  owner = (await http('POST', '/api/auth/demo', { body: { role: 'owner' } })).body.token;
  frontDesk = (await http('POST', '/api/auth/demo', { body: { role: 'front_desk' } })).body.token;
  await http('PUT', '/api/integrations/config', { headers: staff(owner), body: { messaging: { whatsapp: { phoneNumberId: '111222333' }, voice: { number: '+918041234567', forwardTo: '+918041234500' }, sms: { from: '+918041234567' } } } });
});
afterEach(() => { global.fetch = realFetch; process.env = savedEnv; });

describe('WhatsApp Cloud API', () => {
  it('answers Meta’s webhook check only with the right verify token', async () => {
    expect((await http('GET', '/api/telephony/whatsapp?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=12345')).text).toBe('12345');
    expect((await http('GET', '/api/telephony/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=12345')).status).toBe(403);
  });

  it('refuses messages without Meta’s signature', async () => {
    expect((await http('POST', '/api/telephony/whatsapp', { body: waText('919845011001', 'hi') })).status).toBe(401);
    expect((await http('POST', '/api/telephony/whatsapp', { body: waText('919845011001', 'hi'), headers: { 'x-hub-signature-256': 'sha256=deadbeef' } })).status).toBe(401);
  });

  it('answers a patient’s WhatsApp message with the assistant, in the same thread, as free text inside 24 hours', async () => {
    const res = await http('POST', '/api/telephony/whatsapp', { body: waText('919845011001', 'What are your timings?'), sign: 'meta' });
    expect(res.status).toBe(200);
    await telephonyJobs();
    const meera = db().patients.find((p) => p.phone === '9845011001');
    const conv = db().conversations.find((c) => c.patientId === meera.id && c.channel === 'whatsapp');
    expect(conv.messages.some((m) => m.from === 'patient' && m.text === 'What are your timings?')).toBe(true);
    const reply = conv.messages.filter((m) => m.from === 'ai').pop();
    expect(reply.text).toMatch(/9:00|open/i);
    const out = sent.find((s) => s.url.includes('graph.facebook.com/v20.0/111222333/messages'));
    expect(out.body.type).toBe('text'); expect(out.body.to).toBe('919845011001'); expect(out.body.text.body).toBe(reply.text);
    expect(db().communications.find((c) => c.body === reply.text).providerMessageId).toMatch(/^wamid\.out/);
  });

  it('ignores a retried webhook for the same message', async () => {
    const ev = waText('919845011001', 'What are your timings?', 'wamid.same');
    await http('POST', '/api/telephony/whatsapp', { body: ev, sign: 'meta' }); await telephonyJobs();
    await http('POST', '/api/telephony/whatsapp', { body: ev, sign: 'meta' }); await telephonyJobs();
    expect(sent.filter((s) => s.url.includes('graph.facebook.com')).length).toBe(1);
  });

  it('applies delivery updates (sent → delivered → read, or failed) to the message they belong to', async () => {
    await http('POST', '/api/telephony/whatsapp', { body: waText('919845011001', 'What are your timings?'), sign: 'meta' }); await telephonyJobs();
    const c = db().communications.find((x) => x.providerMessageId);
    for (const status of ['delivered', 'read', 'sent']) await http('POST', '/api/telephony/whatsapp', { body: waEvent({ statuses: [{ id: c.providerMessageId, status, recipient_id: '919845011001' }] }), sign: 'meta' });
    expect(db().communications.find((x) => x.id === c.id).deliveryStatus).toBe('read'); // a late "sent" does not move it back
  });

  it('honours STOP and START replies as consent changes, with a record of each', async () => {
    const meera = () => db().patients.find((p) => p.phone === '9845011001');
    expect(meera().marketingOptIn).toBe(true);
    await http('POST', '/api/telephony/whatsapp', { body: waText('919845011001', 'STOP'), sign: 'meta' }); await telephonyJobs();
    expect(meera().marketingOptIn).toBe(false);
    expect(meera().consentLog.at(-1)).toMatchObject({ purpose: 'marketing', granted: false, source: 'whatsapp', by: 'Patient' });
    expect(sent.at(-1).body.text.body).toMatch(/no longer get offers/);
    await http('POST', '/api/telephony/whatsapp', { body: waText('919845011001', 'बंद करें'), sign: 'meta' }); await telephonyJobs(); // Hindi works too
    await http('POST', '/api/telephony/whatsapp', { body: waText('919845011001', 'START'), sign: 'meta' }); await telephonyJobs();
    expect(meera().marketingOptIn).toBe(true); expect(meera().remindersOptOut).toBe(false);
  });

  it('uses the clinic’s approved templates outside 24 hours, and falls back to SMS when there is none', async () => {
    const d = db(); const p = d.patients.find((x) => x.phone === '9845011004'); // has not written on WhatsApp recently
    d.settings.integrations.messaging.whatsapp.templates = { reminder: { name: 'appointment_reminder', params: ['firstName', 'visitType', 'when'] } };
    const appt = d.appointments.find((a) => a.patientId === p.id && a.status !== 'cancelled');
    sendCommunication(d, { patientId: p.id, type: 'reminder', body: 'Reminder text', channel: 'whatsapp', appointmentId: appt.id });
    await new Promise((r) => setTimeout(r, 20));
    const tpl = sent.at(-1).body;
    expect(tpl.type).toBe('template'); expect(tpl.template.name).toBe('appointment_reminder');
    expect(tpl.template.components[0].parameters[0].text).toBe(p.firstName);
    expect(tpl.template.components[0].parameters[1].text).toBe(d.settings.visitTypes.find((v) => v.id === appt.visitTypeId).name);
    // A type with no template: SMS takes over (Twilio here).
    const c = sendCommunication(d, { patientId: p.id, type: 'treatment', body: 'Shall we book your crown?', channel: 'whatsapp' });
    await new Promise((r) => setTimeout(r, 20));
    expect(sent.at(-1).url).toMatch(/api\.twilio\.com/); expect(c.deliveredVia).toBe('sms'); expect(c.delivery).toBe('sent');
  });

  it('keeps clinic settings to safe values, so they cannot redirect provider requests', async () => {
    const r = await http('PUT', '/api/integrations/config', { headers: staff(owner), body: { messaging: { whatsapp: { phoneNumberId: '../../me?x=', template: { name: 'Bad Name!' } }, voice: { forwardTo: 'sip:evil' } } } });
    expect(r.body.messaging.whatsapp.phoneNumberId).toBe(''); expect(r.body.messaging.whatsapp.template).toBe(null); expect(r.body.messaging.voice.forwardTo).toBe('');
    expect((await http('PUT', '/api/integrations/config', { headers: staff(frontDesk), body: { messaging: {} } })).status).toBe(403);
  });
});

describe('SMS in India (MSG91 with DLT templates)', () => {
  it('sends each message type through its DLT-registered flow, and refuses types with no registered template', async () => {
    process.env.MSG91_AUTH_KEY = 'msg91-key';
    const d = db(); const p = d.patients.find((x) => x.phone === '9845011004');
    d.settings.integrations.messaging.sms = { provider: 'msg91', senderId: 'SMLCRE', templates: { recall: { id: '1207160000000000001', params: ['firstName', 'practice'] } } };
    sendCommunication(d, { patientId: p.id, type: 'recall', body: 'Time for your check-up', channel: 'sms' });
    await new Promise((r) => setTimeout(r, 20));
    const out = sent.at(-1);
    expect(out.url).toBe('https://control.msg91.com/api/v5/flow'); expect(out.init.headers.authkey).toBe('msg91-key');
    expect(out.body).toMatchObject({ template_id: '1207160000000000001', recipients: [{ mobiles: '919845011004', var1: p.firstName, var2: 'SmileCare Dental' }] });
    const c = sendCommunication(d, { patientId: p.id, type: 'treatment', body: 'x', channel: 'sms' });
    await new Promise((r) => setTimeout(r, 20));
    expect(c.delivery).toBe('failed'); expect(c.deliveryError).toMatch(/DLT template/);
  });

  it('takes MSG91 delivery reports only with the shared token, in any of MSG91\'s payload shapes', async () => {
    process.env.MSG91_AUTH_KEY = 'msg91-key'; process.env.MSG91_WEBHOOK_TOKEN = 'dlr-secret-123';
    const d = db(); const p = d.patients.find((x) => x.phone === '9845011004');
    d.settings.integrations.messaging.sms = { provider: 'msg91', senderId: 'SMLCRE', templates: { recall: { id: '1207160000000000001', params: ['firstName'] } } };
    const a = sendCommunication(d, { patientId: p.id, type: 'recall', body: 'Check-up', channel: 'sms' });
    const b = sendCommunication(d, { patientId: p.id, type: 'recall', body: 'Check-up again', channel: 'sms' });
    await new Promise((r) => setTimeout(r, 30));
    expect(a.providerMessageId).toMatch(/^msg91-/); expect(b.providerMessageId).toMatch(/^msg91-/);

    // v2: form body whose "data" field is a JSON array of requests, each with a report list
    const v2 = { data: JSON.stringify([{ senderId: 'SMLCRE', requestId: a.providerMessageId, report: [{ number: '919845011004', status: '1', desc: 'DELIVERED' }] }]) };
    expect((await http('POST', '/api/telephony/msg91/dlr', { body: v2, form: true })).status).toBe(401);
    expect((await http('POST', '/api/telephony/msg91/dlr', { body: v2, form: true, headers: { 'x-webhook-token': 'wrong' } })).status).toBe(401);
    expect(a.deliveryStatus).not.toBe('delivered');
    const ok = await http('POST', '/api/telephony/msg91/dlr', { body: v2, form: true, headers: { 'x-webhook-token': 'dlr-secret-123' } });
    expect(ok.status).toBe(200); expect(ok.body.updated).toBe(1); expect(a.deliveryStatus).toBe('delivered');

    // New webhook template: flat JSON, token on the URL; NDNC (9) is a failure with a readable reason
    const flat = { requestId: b.providerMessageId, status: '9', telNum: '919845011004', event: 'failed', failureReason: '' };
    expect((await http('POST', '/api/telephony/msg91/dlr?token=dlr-secret-123', { body: flat })).body.updated).toBe(1);
    expect(b.deliveryStatus).toBe('failed'); expect(b.delivery).toBe('failed'); expect(b.deliveryError).toMatch(/Do Not Disturb/);

    // A late "sent" never downgrades a delivered message; unknown request IDs are ignored
    await http('POST', '/api/telephony/msg91/dlr?token=dlr-secret-123', { body: [{ requestId: a.providerMessageId, status: '0' }, { requestId: 'nope', status: '1' }] });
    expect(a.deliveryStatus).toBe('delivered');

    // In production with no token configured, every report is refused
    delete process.env.MSG91_WEBHOOK_TOKEN; process.env.NODE_ENV = 'production';
    expect((await http('POST', '/api/telephony/msg91/dlr', { body: flat })).status).toBe(401);
  });

  it('reports delivery clinic-wide: rate, failures with reasons, per type and channel, and a CSV', async () => {
    process.env.MSG91_AUTH_KEY = 'msg91-key'; process.env.MSG91_WEBHOOK_TOKEN = 'tok';
    const d = db(); const p = d.patients.find((x) => x.phone === '9845011004');
    d.settings.integrations.messaging.sms = { provider: 'msg91', senderId: 'SMLCRE', templates: { recall: { id: '1207160000000000001', params: ['firstName'] } } };
    const [a, b, c] = [1, 2, 3].map((i) => sendCommunication(d, { patientId: p.id, type: 'recall', body: `Check-up ${i}`, channel: 'sms' }));
    await new Promise((r) => setTimeout(r, 30));
    const dlr = (body) => http('POST', '/api/telephony/msg91/dlr?token=tok', { body });
    await dlr({ requestId: a.providerMessageId, status: '1' });
    await dlr({ requestId: b.providerMessageId, status: '17' });
    const rep = (await http('GET', '/api/communications/report?days=7&channel=sms', { headers: staff(frontDesk) })).body;
    expect(rep.totals).toMatchObject({ total: 3, delivered: 1, failed: 1, sent: 1, rate: 50 }); // the one still waiting is not counted either way
    expect(rep.byChannel.sms.total).toBe(3);
    expect(rep.byType.find((x) => x.type === 'recall')).toMatchObject({ total: 3, failed: 1 });
    expect(rep.reasons[0]).toEqual({ reason: 'The number is blocked', count: 1 });
    expect(rep.failures[0]).toMatchObject({ id: b.id, channel: 'sms', patient: { id: p.id, phone: p.phone } });
    expect(c.deliveryStatus || c.delivery).toBe('sent');
    // the WhatsApp view of the same period leaves these SMS out
    const wa = (await http('GET', '/api/communications/report?days=7&channel=whatsapp', { headers: staff(owner) })).body;
    expect(wa.byChannel.sms).toBeUndefined(); expect(wa.failures.some((f) => f.id === b.id)).toBe(false);
    const csv = await http('GET', '/api/communications/report.csv?days=7&channel=sms', { headers: staff(owner) });
    expect(csv.status).toBe(200);
    const lines = csv.text.replace(/^\ufeff/, '').trim().split('\n');
    expect(lines[0]).toBe('sentAt,patient,phone,type,channel,status,provider,reason');
    expect(lines.length).toBe(4); expect(csv.text).toMatch(/,failed,msg91,The number is blocked/);
    expect(csv.text).not.toMatch(/Check-up/); // no message text in the export
    expect((await http('GET', '/api/communications/report')).status).toBe(401);
  });
});

describe('Phone calls (Twilio Voice)', () => {
  const call = (path, params, sign = 'twilio') => http('POST', `/api/telephony/twilio/voice${path}`, { body: { To: '+918041234567', ...params }, form: true, sign });

  it('refuses requests without Twilio’s signature', async () => {
    expect((await call('', { From: '+919845099999', CallSid: 'CA1' }, null)).status).toBe(401);
  });

  it('offers a language menu, then talks in the chosen language with speech recognition', async () => {
    const first = await call('', { From: '+919845099999', CallSid: 'CA2' });
    expect(first.text).toMatch(/<Gather input="dtmf"/); expect(first.text).toMatch(/हिंदी के लिए 2 दबाएँ/); expect(first.text).toMatch(/ಕನ್ನಡಕ್ಕಾಗಿ 3/);
    const callId = /call=(call_[^"&]+)/.exec(first.text)[1];
    const hindi = await call(`/lang?call=${callId}`, { Digits: '2' });
    expect(hindi.text).toMatch(/<Gather input="speech" language="hi-IN"/); expect(hindi.text).toMatch(/voice="Google\.hi-IN-Standard-A"/);
    const turn = await call(`/turn?call=${callId}`, { SpeechResult: 'mujhe kal cleaning ka appointment chahiye' });
    expect(turn.text).toMatch(/<Say language="hi-IN"/); expect(turn.text).toMatch(/<Gather input="speech"|<Hangup\/>/);
    const c = db().calls.find((x) => x.id === callId);
    expect(c.transcript.some((t) => t.from === 'caller' && /cleaning/.test(t.text))).toBe(true);
    await call('/status', { CallSid: 'CA2', CallStatus: 'completed' });
    expect(db().calls.find((x) => x.id === callId).status).toBe('ended');
  });

  it('goes straight to the conversation for a known patient, in their language', async () => {
    const res = await call('', { From: '+919845011003', CallSid: 'CA3' }); // Lakshmi prefers Kannada
    expect(res.text).toMatch(/<Gather input="speech" language="kn-IN"/);
  });

  it('ends politely after silence, filing a callback', async () => {
    const first = await call('', { From: '+919845099998', CallSid: 'CA4' });
    const callId = /call=(call_[^"&]+)/.exec(first.text)[1];
    await call(`/lang?call=${callId}`, { Digits: '1' });
    await call(`/turn?call=${callId}`, { SpeechResult: '' });
    const end = await call(`/turn?call=${callId}`, { SpeechResult: '' });
    expect(end.text).toMatch(/<Hangup\/>/);
    expect(db().calls.find((x) => x.id === callId).status).toBe('ended');
  });

  it('answers texts to the clinic number through Twilio SMS', async () => {
    const res = await http('POST', '/api/telephony/twilio/sms', { body: { To: '+918041234567', From: '+919845011001', Body: 'What are your timings?', MessageSid: 'SMin1' }, form: true, sign: 'twilio' });
    expect(res.status).toBe(200); expect(res.text).toMatch(/<Response><\/Response>/);
    await telephonyJobs();
    const out = sent.find((s) => s.url.includes('api.twilio.com'));
    expect(out).toBeTruthy(); expect(String(out.init.body)).toMatch(/To=%2B919845011001/);
  });
});

describe('Consent and patient rights (DPDP Act)', () => {
  it('does not send marketing to a patient who never agreed, and records the attempt as blocked', async () => {
    const d = db(); const p = d.patients.find((x) => x.phone === '9845011004');
    p.marketingOptIn = undefined; // never asked
    const c = sendCommunication(d, { patientId: p.id, type: 'marketing', body: 'Whitening offer', channel: 'whatsapp' });
    expect(c.delivery).toBe('blocked'); expect(c.blockedReason).toMatch(/not agreed/);
    const care = sendCommunication(d, { patientId: p.id, type: 'reminder', body: 'See you tomorrow', channel: 'sms' });
    expect(care.delivery).not.toBe('blocked'); // care messages still go
  });

  it('keeps a consent history that staff can add to, with who and how', async () => {
    const p = db().patients.find((x) => x.phone === '9845011004');
    const add = await http('POST', `/api/patients/${p.id}/consent`, { headers: staff(frontDesk), body: { purpose: 'marketing', granted: false, source: 'phone', note: 'Asked on the phone' } });
    expect(add.status).toBe(201);
    const hist = (await http('GET', `/api/patients/${p.id}/consent`, { headers: staff(frontDesk) })).body;
    expect(hist.current.marketing).toBe(false); expect(hist.history.at(-1)).toMatchObject({ source: 'phone', granted: false, by: 'Kavitha (Front desk)' });
  });

  it('lets only owners export or erase a patient; erasure removes identity but keeps legally required records', async () => {
    const p = db().patients.find((x) => x.phone === '9845011004');
    expect((await http('GET', `/api/patients/${p.id}/export`, { headers: staff(frontDesk) })).status).toBe(403);
    expect((await http('POST', `/api/patients/${p.id}/erase`, { headers: staff(frontDesk), body: { confirm: 'ERASE' } })).status).toBe(403);
    const exp = await http('GET', `/api/patients/${p.id}/export`, { headers: staff(owner) });
    expect(exp.body.patient.phone).toBe('9845011004'); expect(exp.body.appointments.length).toBeGreaterThan(0);
    expect((await http('POST', `/api/patients/${p.id}/erase`, { headers: staff(owner), body: {} })).status).toBe(400); // must confirm
    const er = await http('POST', `/api/patients/${p.id}/erase`, { headers: staff(owner), body: { confirm: 'ERASE', reason: 'Patient request by email' } });
    expect(er.status).toBe(200); expect(er.body.kept.length).toBe(3);
    const after = db().patients.find((x) => x.id === p.id);
    expect(after.phone).toBe(''); expect(after.firstName).toBe('Erased'); expect(after.erasedAt).toBeTruthy();
    expect(db().appointments.some((a) => a.patientId === p.id)).toBe(true); // payment and visit records are kept
  });
});

describe('Booking the right specialist', () => {
  it('offers children’s visits with the pediatric dentist and braces consults with the orthodontist', async () => {
    const kids = (await http('GET', '/api/availability?visitTypeId=vt_child&limit=6', { headers: staff(owner) })).body;
    expect(kids.length).toBeGreaterThan(0); expect(new Set(kids.map((s) => s.providerId))).toEqual(new Set(['prov_iyer']));
    const ortho = (await http('GET', '/api/availability?visitTypeId=vt_ortho&limit=6', { headers: staff(owner) })).body;
    expect(new Set(ortho.map((s) => s.providerId))).toEqual(new Set(['prov_khan']));
  });
});
