// The simple front desk screen: the owner's on/off switch, and the one-button-per-step flow it drives.
import { describe, it, expect, beforeEach } from 'vitest';
import { createApp } from '../src/app.js';
import { createRegistry } from '../src/registry.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BUILT = fs.existsSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'frontend', 'dist', 'index.html'));

process.env.CLINOVARA_AI = 'rules';
let app, registry, owner, desk;

async function http(method, path, { body, token } = {}) {
  const server = app.listen(0); const port = server.address().port;
  try {
    const headers = { 'content-type': 'application/json' }; if (token) headers.authorization = `Bearer ${token}`;
    const res = await fetch(`http://127.0.0.1:${port}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { json = text; }
    return { status: res.status, body: json };
  } finally { server.close(); }
}

beforeEach(async () => {
  registry = createRegistry({ memory: true });
  app = createApp({ registry, frontendBase: 'http://test/' });
  owner = (await http('POST', '/api/auth/demo', { body: { role: 'owner' } })).body.token;
  desk = (await http('POST', '/api/auth/demo', { body: { role: 'front_desk' } })).body.token;
});

describe('simple front desk', () => {
  it('is on unless the owner turns it off, and only a manager can change it', async () => {
    expect((await http('GET', '/api/settings', { token: desk })).body.frontDesk?.simple).not.toBe(false);
    const off = await http('PUT', '/api/settings', { token: owner, body: { frontDesk: { simple: false, junk: '<x>' } } });
    expect(off.status).toBe(200);
    expect(off.body.frontDesk).toEqual({ simple: false });
    expect((await http('GET', '/api/settings', { token: desk })).body.frontDesk).toEqual({ simple: false });
    expect((await http('PUT', '/api/settings', { token: desk, body: { frontDesk: { simple: true } } })).status).toBe(403);
    // Anything that is not an explicit false turns it back on.
    expect((await http('PUT', '/api/settings', { token: owner, body: { frontDesk: { simple: 'yes' } } })).body.frontDesk).toEqual({ simple: true });
  });

  it('walks one patient through came, send to doctor, finished, payment and bill', async () => {
    // Any booked visit with a fee works; the seed's times move with the clock, so do not rely on today's list.
    const appts = (await http('GET', '/api/appointments', { token: desk })).body;
    const appt = appts.find((a) => ['scheduled', 'confirmed'].includes(a.status) && !a.visit && (a.fee || 0) > 0);
    expect(appt).toBeTruthy();
    const row = { appointment: appt };
    const id = row.appointment.id;
    const v = (await http('POST', `/api/arrivals/${id}/arrive`, { token: desk })).body;
    expect(v.token).toMatch(/^[A-Z]\d{2}$/);
    if (v.status === 'needs_attention') expect((await http('PATCH', `/api/arrivals/visits/${v.id}`, { token: desk, body: { status: 'ready' } })).status).toBe(200);
    expect((await http('PATCH', `/api/arrivals/visits/${v.id}`, { token: desk, body: { status: 'called' } })).body.status).toBe('called');
    expect((await http('PATCH', `/api/arrivals/visits/${v.id}`, { token: desk, body: { status: 'done' } })).body.status).toBe('done');
    const after = (await http('GET', `/api/appointments/${id}`, { token: desk })).body;
    expect(after.visit.status).toBe('done');
    expect(after.paymentStatus).toBe('unpaid');
    const paid = (await http('POST', `/api/arrivals/${id}/payment`, { token: desk, body: { amount: row.appointment.fee, mode: 'UPI' } })).body;
    expect(paid).toMatchObject({ paymentStatus: 'paid', paymentMode: 'UPI', paidAmount: row.appointment.fee });
    expect(paid.receiptNo).toBeTruthy();
    expect((await http('POST', `/api/arrivals/${id}/receipt/send`, { token: desk })).status).toBe(201);
  });

  it('has its own on/off switch for the dentist chairside screen', async () => {
    const r = await http('PUT', '/api/settings', { token: owner, body: { chairside: { simple: false } } });
    expect(r.body.chairside).toEqual({ simple: false });
    expect(r.body.frontDesk?.simple).not.toBe(false);
  });
});

describe.skipIf(!BUILT)('tablet apps', () => {
  async function page(p) {
    const server = app.listen(0); const port = server.address().port;
    try { const res = await fetch(`http://127.0.0.1:${port}${p}`, { redirect: 'manual' }); return { status: res.status, type: res.headers.get('content-type') || '', headers: res.headers, text: await res.text() }; }
    finally { server.close(); }
  }
  it('serves the front desk and dentist apps, each with its own manifest and icon', async () => {
    const desk = await page('/desk/');
    expect(desk.status).toBe(200);
    expect(desk.text).toContain('<link rel="manifest" href="/app/desk.webmanifest" />');
    expect(desk.text).toContain('<meta name="cv-app" content="desk" />');
    expect(desk.text).toContain('apple-touch-icon');
    const chair = await page('/chair/');
    expect(chair.text).toContain('/app/chair.webmanifest');
    expect(chair.text).not.toContain('/app/desk.webmanifest');
    expect((await page('/desk')).status).toBe(301);
    const m = await page('/app/chair.webmanifest');
    expect(JSON.parse(m.text)).toMatchObject({ id: '/chair/', start_url: '/chair/#/chair', scope: '/chair/', display: 'standalone' });
    const sw = await page('/sw.js');
    expect(sw.status).toBe(200);
    expect(sw.text).toContain("url.pathname.startsWith('/api/')");
    // The marketing site keeps no manifest of its own.
    expect((await page('/')).text).not.toContain('rel="manifest"');
  });
});
