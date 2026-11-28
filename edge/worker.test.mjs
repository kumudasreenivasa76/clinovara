// Run: node --test edge/   (set EDGE_LIVE=1 to also proxy to the real Railway apps)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker, { pickRegion } from './worker.js';

const env = { US_ORIGIN: 'https://us.example.test', IN_ORIGIN: 'https://in.example.test', DEBUG_HEADER: '1' };
const req = (url, { country = '', cookie = '', method = 'GET', body } = {}) => {
  const r = new Request(url, { method, body, headers: cookie ? { cookie } : {} });
  Object.defineProperty(r, 'cf', { value: { country } });
  return r;
};
function withFetch(fn) {
  const seen = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (target, init) => { seen.push({ target: String(target), init }); return fn(String(target), init); };
  return { seen, restore: () => { globalThis.fetch = real; } };
}

test('picks the app: keyword, then cookie, then IP country, else US', () => {
  const u = (s) => new URL(s);
  assert.equal(pickRegion(u('https://clinovara.com/'), '', 'IN').region, 'in');
  assert.equal(pickRegion(u('https://clinovara.com/'), '', 'US').region, 'us');
  assert.equal(pickRegion(u('https://clinovara.com/'), '', 'GB').region, 'us');
  assert.equal(pickRegion(u('https://clinovara.com/'), '', '').why, 'default');
  assert.equal(pickRegion(u('https://clinovara.com/'), 'a=1; cv_region=in', 'US').region, 'in');
  assert.equal(pickRegion(u('https://clinovara.com/'), 'cv_region=us', 'IN').region, 'us');
  assert.equal(pickRegion(u('https://clinovara.com/india'), 'cv_region=us', 'US').region, 'in');
  assert.equal(pickRegion(u('https://clinovara.com/india/'), '', 'US').region, 'in');
  assert.equal(pickRegion(u('https://clinovara.com/?region=us'), 'cv_region=in', 'IN').region, 'us');
  assert.equal(pickRegion(u('https://clinovara.com/inbox'), '', 'US').region, 'us'); // not a keyword
  assert.equal(pickRegion(u('https://clinovara.com/'), 'xcv_region=in', 'US').region, 'us'); // other cookie names
});

test('proxies to the chosen app with the visitor country and edge flag, keeping the path and query', async () => {
  const f = withFetch(() => new Response('ok', { status: 200 }));
  try {
    const res = await worker.fetch(req('https://clinovara.com/api/leads/slots?region=x', { country: 'IN' }), env);
    assert.equal(res.status, 200);
    assert.equal(f.seen[0].target, 'https://in.example.test/api/leads/slots?region=x');
    const h = f.seen[0].init.headers;
    assert.equal(h.get('x-country-code'), 'IN');
    assert.equal(h.get('x-cv-edge'), '1');
    assert.equal(h.get('x-forwarded-host'), 'clinovara.com');
    assert.equal(res.headers.get('x-cv-region'), 'in (ip)');
    assert.equal(res.headers.get('set-cookie'), null); // no keyword, no cookie written
  } finally { f.restore(); }
});

test('a keyword saves the choice in a cookie', async () => {
  const f = withFetch(() => new Response('<html>', { status: 200 }));
  try {
    const res = await worker.fetch(req('https://clinovara.com/india', { country: 'US' }), env);
    assert.equal(f.seen[0].target, 'https://in.example.test/india');
    assert.match(res.headers.get('set-cookie'), /^cv_region=in; Path=\/; Max-Age=\d+; SameSite=Lax; Secure$/);
  } finally { f.restore(); }
});

test('passes POST bodies through and rewrites the app’s own redirects back to clinovara.com', async () => {
  const f = withFetch(async (target, init) => {
    assert.equal(init.method, 'POST');
    assert.equal(await new Response(init.body).text(), '{"a":1}');
    return new Response(null, { status: 302, headers: { location: 'https://us.example.test/#/login' } });
  });
  try {
    const res = await worker.fetch(req('https://clinovara.com/api/auth/login', { country: 'US', method: 'POST', body: '{"a":1}' }), env);
    assert.equal(res.status, 302);
    assert.equal(res.headers.get('location'), 'https://clinovara.com/#/login');
  } finally { f.restore(); }
});

test('redirects www to the bare domain', async () => {
  const res = await worker.fetch(req('https://www.clinovara.com/pricing?x=1', { country: 'US' }), env);
  assert.equal(res.status, 301);
  assert.equal(res.headers.get('location'), 'https://clinovara.com/pricing?x=1');
});

test('live: India IP reaches the India app, everyone else the US app', { skip: process.env.EDGE_LIVE !== '1' }, async () => {
  const live = { US_ORIGIN: 'https://web-us-production-e0cf16cf.up.railway.app', IN_ORIGIN: 'https://web-production-f9920c85.up.railway.app' };
  const get = async (country, path = '/api/health', cookie = '') => {
    for (let i = 0; i < 4; i++) { const r = await worker.fetch(req(`https://clinovara.com${path}`, { country, cookie }), live); if (r.status !== 502 || i === 3) return r; }
  };
  assert.equal((await (await get('IN')).json()).region, 'in');
  assert.equal((await (await get('US')).json()).region, 'us');
  assert.equal((await (await get('DE')).json()).region, 'us');
  assert.equal((await (await get('US', '/api/health', 'cv_region=in')).json()).region, 'in');
  const js = await (await get('IN', '/api/region.js')).text();
  assert.match(js, /__CV_REGION__="in"/); assert.match(js, /__CV_GEO__="IN"/); assert.match(js, /__CV_EDGE__=true/);
});
