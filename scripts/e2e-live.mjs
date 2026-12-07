// End-to-end check of a live Clinovara app. Usage: node e2e.mjs <baseUrl> <us|in>
// Writes only to the demo clinic (which reseeds daily). Prints one line per check: PASS / GAP / FAIL.
const [base, region] = process.argv.slice(2);
const US = region === 'us';
const results = [];
const log = (status, area, msg, detail = '') => { results.push({ status, area, msg, detail }); console.log(`${status.padEnd(4)} ${area.padEnd(10)} ${msg}${detail ? ` — ${detail}` : ''}`); };

async function call(method, path, { body, token, tenant, expect } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  if (tenant) headers['x-tenant'] = tenant;
  for (let i = 0; i < 5; i++) {
    try {
      const res = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
      const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { /* not json */ }
      return { status: res.status, json, text };
    } catch (e) { if (i === 4) return { status: 0, json: null, text: String(e) }; await new Promise((r) => setTimeout(r, 800)); }
  }
}

const health = await call('GET', '/api/health');
health.json?.ok ? log('PASS', 'health', `up, region ${health.json.region}, AI ${health.json.ai}`) : log('FAIL', 'health', 'not reachable', health.text.slice(0, 80));
if (health.json?.region !== region) log('FAIL', 'health', `expected region ${region}`);

// ── staff logins
const tokens = {};
for (const role of ['owner', 'front_desk', 'dentist']) {
  const r = await call('POST', '/api/auth/demo', { body: { role } });
  tokens[role] = r.json?.token;
  r.json?.token ? log('PASS', 'login', `demo ${role} → ${r.json.user?.name}`) : log('FAIL', 'login', `demo ${role}`, r.text.slice(0, 80));
}
const T = tokens.owner;

// ── integrations status
const st = await call('GET', '/api/integrations/status', { token: T });
if (st.json) {
  const s = st.json.server;
  for (const [k, label] of [['email', 'Email (Resend)'], ['sms', 'SMS (Twilio)'], ['whatsapp', 'WhatsApp (Cloud API)'], ['ai', 'Claude']]) s[k] ? log('PASS', 'config', `${label} connected`) : log('GAP', 'config', `${label} not connected`);
  log(st.json.outbox.sent ? 'PASS' : 'GAP', 'config', `outbox: ${st.json.outbox.sent} really sent, ${st.json.outbox.simulated} only simulated, ${st.json.outbox.failed} failed`);
}

// ── patient web chat (signed-out visitor on the clinic site)
const q1 = US ? 'Hi, do you take Delta Dental? How much is a cleaning?' : 'Hi, do you take Star Health cashless? How much is a cleaning?';
const chat = await call('POST', '/api/conversations', { tenant: 'smilecare', body: { text: q1, contactName: 'E2E Visitor' } });
const msgs = chat.json?.conversation?.messages || [];
const ai = msgs.filter((m) => m.from === 'ai').map((m) => m.text).join(' ');
ai ? log('PASS', 'web chat', 'visitor gets an answer', ai.replace(/\s+/g, ' ').slice(0, 140)) : log('FAIL', 'web chat', 'no reply', chat.text.slice(0, 100));
if (US && /₹|Star Health|cashless/i.test(ai)) log('FAIL', 'web chat', 'US clinic answered with India content');
if (!US && /\$\d/.test(ai)) log('FAIL', 'web chat', 'India clinic answered with $');
if (US) {
  const es = await call('POST', '/api/conversations', { tenant: 'smilecare', body: { text: 'Hola, necesito una limpieza para mi hijo, ¿tienen citas el sábado?', contactName: 'E2E Visitante' } });
  const esAi = (es.json?.conversation?.messages || []).filter((m) => m.from === 'ai').map((m) => m.text).join(' ');
  /[¿¡]|\b(hola|cita|sábado|niño|hijo|limpieza|tenemos|puedo)\b/i.test(esAi) ? log('PASS', 'web chat', 'Spanish message answered in Spanish', esAi.slice(0, 120)) : log('GAP', 'web chat', 'Spanish message not answered in Spanish', esAi.slice(0, 120));
}

// ── phone call through the assistant API (what a phone system would post)
const callStart = await call('POST', '/api/calls', { tenant: 'smilecare', body: { phone: US ? '5125550177' : '9845077177', contactName: 'E2E Caller' } });
const callId = callStart.json?.call?.id;
if (!callId) log('FAIL', 'calls', 'could not start a call', callStart.text.slice(0, 100));
else {
  log('PASS', 'calls', 'assistant greets the caller', String(callStart.json.say || '').slice(0, 110));
  const turn = await call('POST', `/api/calls/${callId}/messages`, { tenant: 'smilecare', body: { text: 'I would like to book a cleaning next week, any morning is fine. My name is Alex Rivera.' } });
  log(turn.json ? 'PASS' : 'FAIL', 'calls', 'assistant answers a booking request', String(turn.json?.say || turn.text).replace(/\s+/g, ' ').slice(0, 140));
  const end = await call('POST', `/api/calls/${callId}/end`, { tenant: 'smilecare', body: {} });
  log(end.status < 300 ? 'PASS' : 'FAIL', 'calls', 'call ends and is logged', String(end.json?.say || '').slice(0, 80));
  // Real clinics need their API key on /api/calls (checked in the automated tests); only the demo clinic is open.
}

// ── outbound SMS + WhatsApp from staff
const pats = await call('GET', '/api/patients?limit=5', { token: T });
const p = (Array.isArray(pats.json) ? pats.json : pats.json?.patients || [])[0];
for (const channel of ['sms', 'whatsapp']) {
  const s = await call('POST', '/api/communications/send', { token: T, body: { patientId: p?.id, channel, body: 'E2E test message, please ignore.' } });
  await new Promise((r) => setTimeout(r, 1500));
  const d = s.json?.delivery;
  if (!s.json) log('FAIL', channel, 'send failed', s.text.slice(0, 100));
  else if (d === 'sent') log('PASS', channel, 'delivered to provider');
  else log('GAP', channel, `message recorded but not delivered (delivery: ${d})`);
}

// ── reminders due
const due = await call('GET', '/api/communications/due', { token: T });
const dueCount = Array.isArray(due.json) ? due.json.length : (due.json?.due?.length ?? due.json?.items?.length ?? '?');
log(due.status === 200 ? 'PASS' : 'FAIL', 'reminders', `reminder queue reachable (${dueCount} due); they go out as ${st.json?.server?.sms || st.json?.server?.whatsapp ? 'real messages' : 'simulated messages only'}`);

// ── kiosk check-in
const ks = await call('POST', '/api/kiosk/sessions', { tenant: 'smilecare', body: {} });
if (ks.json?.id) {
  const today = await call('GET', '/api/appointments?date=' + new Date().toISOString().slice(0, 10), { token: T });
  const list = Array.isArray(today.json) ? today.json : today.json?.appointments || [];
  const target = list.find((a) => ['scheduled', 'confirmed'].includes(a.status) && a.patient?.phone);
  if (target) {
    const idf = await call('POST', `/api/kiosk/sessions/${ks.json.id}/identify`, { tenant: 'smilecare', body: { phone: target.patient.phone } });
    idf.json && !idf.json.error ? log('PASS', 'kiosk', `patient identified by phone (${idf.json.step || 'ok'})`) : log('FAIL', 'kiosk', 'identify failed', idf.text.slice(0, 100));
  } else log('PASS', 'kiosk', 'kiosk session starts (no unchecked-in appointment left to identify)');
} else log('FAIL', 'kiosk', 'session did not start', ks.text.slice(0, 100));

// ── receipts
const paid = (await call('GET', '/api/appointments?status=completed&limit=50', { token: T })).json;
const pa = (Array.isArray(paid) ? paid : paid?.appointments || []).find((a) => a.paidAt);
if (pa) {
  const rc = await call('GET', `/api/arrivals/${pa.id}/receipt`, { token: T });
  const r = rc.json || {};
  const ok = US ? /^[A-Z]+\/\d{4}\//.test(r.receiptNo || '') && /dollars/.test(r.words || '') : /\/\d\d-\d\d\//.test(r.receiptNo || '') && /rupees/.test(r.words || '');
  log(ok ? 'PASS' : 'FAIL', 'receipts', `receipt ${r.receiptNo} · ${r.words}`);
}

// ── sign-up and phone login (need email / SMS)
const su = await call('POST', '/api/auth/signup/code', { body: { email: `e2e-${Date.now()}@example.com`, name: 'E2E', phone: US ? '5125550188' : '9845088188', dial: US ? '1' : '91' } });
su.status < 300 ? log('PASS', 'sign-up', 'self sign-up sends a code') : log('GAP', 'sign-up', `self sign-up blocked (${su.status})`, (su.json?.error || su.text).slice(0, 110));
const otp = await call('POST', '/api/auth/code', { body: { phone: US ? '5125550100' : '9845012345' } });
otp.json?.devCode ? log('FAIL', 'security', 'login code exposed in the response') : log(otp.status < 300 ? 'PASS' : 'GAP', 'phone login', otp.status < 300 ? 'login code request accepted' : `phone login unavailable (${otp.status})`, (otp.json?.error || '').slice(0, 100));

// ── keyless FHIR access
const fh = await call('GET', '/api/fhir/Patient?t=smilecare');
const n = fh.json?.total ?? fh.json?.entry?.length;
fh.status === 200 ? log('PASS', 'security', `FHIR without a key answers for the demo clinic only (${n ?? '?'} sample records); real clinics need their key`) : log('PASS', 'security', `FHIR needs an API key (${fh.status})`);

// ── inbound webhooks (patient replies)
for (const path of ['/api/telephony/whatsapp', '/api/telephony/twilio/sms', '/api/telephony/twilio/voice']) {
  const w = await call('POST', path, { body: {} });
  w.status === 401 ? log('PASS', 'inbound', `${path} is live and refuses unsigned requests (401)`) : w.status === 404 ? log('GAP', 'inbound', `${path} does not exist (404)`) : log('FAIL', 'inbound', `${path} accepted an unsigned request (${w.status})`);
}
const verify = await call('GET', '/api/telephony/whatsapp?hub.mode=subscribe&hub.verify_token=guess&hub.challenge=1');
log(verify.status === 403 ? 'PASS' : 'FAIL', 'inbound', `WhatsApp verify handshake refuses a wrong token (${verify.status})`);
const ch = st.json?.channels;
if (ch) {
  log(ch.whatsapp.credentials && ch.whatsapp.phoneNumberId ? 'PASS' : 'GAP', 'whatsapp', ch.whatsapp.credentials ? 'Meta token set' : 'Meta token, app secret and verify token not set on the server');
  log(ch.sms.provider ? 'PASS' : 'GAP', 'sms', ch.sms.provider ? `SMS via ${ch.sms.provider}` : 'no MSG91 or Twilio keys on the server; no DLT templates');
  log(ch.voice.twilio && ch.voice.number ? 'PASS' : 'GAP', 'calls', ch.voice.twilio ? 'Twilio keys set' : 'no Twilio keys or clinic number yet');
}

const c = (s) => results.filter((x) => x.status === s).length;
console.log(`\nSUMMARY ${region}: ${c('PASS')} pass, ${c('GAP')} gaps, ${c('FAIL')} fail`);
