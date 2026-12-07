// The patient record: clinical notes before and after treatment, signed consent, forms and documents in one view.
import { describe, it, expect, beforeEach } from 'vitest';
import { createApp } from '../src/app.js';
import { createRegistry } from '../src/registry.js';
import { vitalFlags } from '../src/routes/record.js';

process.env.CLINOVARA_AI = 'rules';
let app, registry, desk, dentist;

async function http(method, path, { body, token } = {}) {
  const server = app.listen(0); const port = server.address().port;
  try {
    const headers = { 'content-type': 'application/json' }; if (token) headers.authorization = `Bearer ${token}`;
    const res = await fetch(`http://127.0.0.1:${port}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { json = text; }
    return { status: res.status, body: json };
  } finally { server.close(); }
}
const db = () => registry.tenantStore(registry.tenantBySlug('smilecare').id).db;
const SIG = `data:image/png;base64,${Buffer.from('signature-pixels').toString('base64')}`;

beforeEach(async () => {
  registry = createRegistry({ memory: true });
  app = createApp({ registry, frontendBase: 'http://test/' });
  desk = (await http('POST', '/api/auth/demo', { body: { role: 'front_desk' } })).body.token;
  dentist = (await http('POST', '/api/auth/demo', { body: { role: 'dentist' } })).body.token;
});

describe('patient record', () => {
  it('records optional notes before and after treatment, flags risky vitals, and keeps an edit history', async () => {
    const p = db().patients.find((x) => x.phone === '9845011002');
    expect((await http('POST', `/api/patients/${p.id}/notes`, { token: desk, body: { phase: 'before', vitals: {}, exam: { complaint: ' ' } } })).status).toBe(400);

    // Front desk takes vitals only; nothing else is required.
    const before = await http('POST', `/api/patients/${p.id}/notes`, { token: desk, body: { phase: 'before', vitals: { bpSys: '182', bpDia: '96', pulse: 88, spo2: 'abc' } } });
    expect(before.status).toBe(201);
    expect(before.body.vitals).toMatchObject({ bpSys: 182, bpDia: 96, pulse: 88, spo2: null });
    expect(before.body.flags[0]).toMatchObject({ level: 'high' });
    expect(before.body.exam).toBeUndefined();

    // Dentist adds the exam later, and the procedure after treatment with advice sent to the patient.
    const exam = await http('POST', `/api/patients/${p.id}/notes`, { token: dentist, body: { phase: 'before', exam: { complaint: 'Pain', findings: 'Deep caries', teeth: ['36', '99', 'x'] } } });
    expect(exam.body.exam.teeth).toEqual(['36']);
    const sentBefore = db().communications.length;
    const after = await http('POST', `/api/patients/${p.id}/notes`, { token: dentist, body: { phase: 'after', procedure: { done: 'RCT 36 sitting 1', teeth: '36', anaesthesia: 'Nerve block (IANB)' }, advice: { advice: 'Chew on the other side', medicines: 'Ibuprofen 400 mg twice daily, 3 days' }, nextVisit: { when: 'In 1 week' }, sendAdvice: true } });
    expect(after.status).toBe(201);
    expect(after.body.adviceSentAt).toBeTruthy();
    const msg = db().communications[0];
    expect(db().communications.length).toBe(sentBefore + 1);
    expect(msg).toMatchObject({ type: 'aftercare', patientId: p.id });
    expect(msg.body).toMatch(/Chew on the other side/); expect(msg.body).toMatch(/Ibuprofen/); expect(msg.body).toMatch(/In 1 week/);

    const edit = await http('PATCH', `/api/patients/${p.id}/notes/${after.body.id}`, { token: dentist, body: { procedure: { done: 'RCT 36 sitting 1, working length done', teeth: ['36'] } } });
    expect(edit.body.procedure.done).toMatch(/working length/);
    expect(edit.body.advice.medicines).toMatch(/Ibuprofen/); // parts not sent are kept
    expect(edit.body.edits).toHaveLength(1);
    expect((await http('PATCH', `/api/patients/${p.id}/notes/${before.body.id}`, { token: desk, body: { vitals: {} } })).status).toBe(400); // cannot empty a note

    const rec = (await http('GET', `/api/patients/${p.id}/record`, { token: desk })).body;
    expect(rec.notes.filter((n) => !n.fromVisit).map((n) => n.phase)).toEqual(['after', 'before', 'before']);
    expect(rec.lastVitals).toMatchObject({ bpSys: 182 });
    expect(rec.alerts.some((a) => /BP 182/.test(a.text))).toBe(true);
    expect(rec.packets.length).toBeGreaterThan(0);
    expect(rec.packets[0].sections.map((s) => s.key)).toContain('medicalHistory');
  });

  it('saves a consent signed on the tablet as a document, shown with the patient’s other documents', async () => {
    const p = db().patients.find((x) => x.phone === '9845011002');
    const tpl = await http('GET', `/api/patients/${p.id}/consent-template?procedure=Root%20canal%20treatment`, { token: desk });
    expect(tpl.body.text).toMatch(/Root canal treatment/); expect(tpl.body.text).toMatch(new RegExp(p.firstName));
    expect(tpl.body.text).not.toMatch(/\n\nmy dentist/); // a sentence never starts in lower case
    expect((await http('POST', `/api/patients/${p.id}/signed-consent`, { token: desk, body: { text: tpl.body.text, signature: 'not-an-image' } })).status).toBe(400);
    const doc = await http('POST', `/api/patients/${p.id}/signed-consent`, { token: desk, body: { procedure: 'Root canal treatment', text: tpl.body.text, signature: SIG, signerRole: 'guardian', signerName: 'Asha Patil' } });
    expect(doc.status).toBe(201);
    expect(doc.body).toMatchObject({ kind: 'consent', title: 'Consent: Root canal treatment', signerName: 'Asha Patil', signerRole: 'guardian' });
    const rec = (await http('GET', `/api/patients/${p.id}/record`, { token: dentist })).body;
    expect(rec.documents[0]).toMatchObject({ id: doc.body.id, signature: SIG });
    // The patient's copy of their data includes notes and documents.
    expect(db().documents.some((d) => d.id === doc.body.id)).toBe(true);
  });

  it('needs a signed-in user', async () => {
    const p = db().patients[0];
    expect((await http('GET', `/api/patients/${p.id}/record`)).status).toBe(401);
    expect((await http('POST', `/api/patients/${p.id}/notes`, { body: { phase: 'before', general: 'x' } })).status).toBe(401);
  });

  it('flags readings worth a second look before treatment', () => {
    expect(vitalFlags({ bpSys: 145, bpDia: 85 })[0]).toMatchObject({ level: 'medium' });
    expect(vitalFlags({ bpSys: 120, bpDia: 80, sugar: 300 })[0]).toMatchObject({ level: 'high' });
    expect(vitalFlags({ spo2: 91 })[0].text).toMatch(/SpO2/);
    expect(vitalFlags({ bpSys: 118, bpDia: 76, pulse: 72, spo2: 98 })).toEqual([]);
  });
});
