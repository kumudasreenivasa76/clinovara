import crypto from 'node:crypto';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HttpError, useTimezone } from './lib.js';
import { createRegistry } from './registry.js';
import { sessionFromRequest, MANAGERS } from './domain/auth.js';
import authRoutes from './routes/auth.js';
import { deliverable } from './domain/mailer.js';
import teamRoutes from './routes/team.js';
import onboardingRoutes from './routes/onboarding.js';
import settingsRoutes from './routes/settings.js';
import patientRoutes from './routes/patients.js';
import recordRoutes from './routes/record.js';
import appointmentRoutes from './routes/appointments.js';
import conversationRoutes from './routes/conversations.js';
import formRoutes from './routes/forms.js';
import kioskRoutes from './routes/kiosk.js';
import arrivalRoutes from './routes/arrivals.js';
import treatmentRoutes from './routes/treatmentPlans.js';
import communicationRoutes from './routes/communications.js';
import insightRoutes from './routes/insights.js';
import adminRoutes from './routes/admin.js';
import fhirRoutes from './routes/fhir.js';
import integrationRoutes from './routes/integrations.js';
import marketingRoutes from './routes/marketing.js';
import assistantRoutes from './routes/assistant.js';
import dashboardRoutes from './routes/dashboard.js';
import leadsRoutes from './routes/leads.js';
import doctorRoutes from './routes/doctor.js';
import callRoutes from './routes/calls.js';
import publicRoutes from './routes/public.js';
import doctorToolsRoutes from './routes/doctorTools.js';
import { callbacks as callbackRoutes, estimates as estimateRoutes, calendar as calendarRoutes } from './routes/ops.js';
import { aiMode } from './domain/frontDesk.js';
import { REGION } from './region.js';
import telephonyRoutes from './routes/telephony.js';

const here = path.dirname(fileURLToPath(import.meta.url));

/** Routes a patient-facing page may call without a staff session, given a clinic (x-tenant header or ?t=slug). */
const PUBLIC_TENANT = [
  [/^\/kiosk\//, ['GET', 'POST']],
  [/^\/forms\/token\//, ['GET', 'PUT']],
  [/^\/forms\/sections$/, ['GET']],
  [/^\/arrivals\/board$/, ['GET']],
  [/^\/conversations(\/[^/]+(\/messages)?)?$/, ['GET', 'POST']],
  [/^\/calls(\/[^/]+(\/messages|\/end))?$/, ['POST']],
  [/^\/patients$/, ['GET']],
  [/^\/settings$/, ['GET']],
  [/^\/public\/(clinic|slots|book)$/, ['GET', 'POST']],
  [/^\/calendar\/appointment\//, ['GET']],
];
/** Configuration endpoints only owners and admins may change. */
const MANAGE_ONLY = [[/^\/settings/, ['PUT', 'POST']], [/^\/integrations/, ['POST', 'PUT', 'PATCH', 'DELETE']], [/^\/team/, ['POST', 'PATCH', 'DELETE']], [/^\/onboarding/, ['POST']], [/^\/admin\/(import|reset)/, ['POST']], [/^\/patients\/[^/]+\/(erase|export)$/, ['POST', 'GET']]];

/** Constant-time comparison for keys and signatures. */
export function safeEqual(a, b) { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); }

/** Pages may load only this app's own scripts and styles; no third-party script can run next to patient data. */
const CSP = ["default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "img-src 'self' data: blob: https:", "font-src 'self' data: https://fonts.gstatic.com", "connect-src 'self'", "media-src 'self' blob: data:", "frame-ancestors 'self'", "base-uri 'self'", "form-action 'self'", "object-src 'none'"].join('; ');

/** Origins allowed to call the API from a browser: this deployment's own address(es) plus CLINOVARA_CORS_ORIGINS. */
function corsOrigins(frontendBase) {
  const out = new Set();
  for (const u of [frontendBase, process.env.CLINOVARA_APP_URL_US, process.env.CLINOVARA_APP_URL_IN, ...String(process.env.CLINOVARA_CORS_ORIGINS || '').split(',')]) {
    try { if (u && u.trim()) out.add(new URL(u.trim()).origin); } catch { /* ignore a malformed entry */ }
  }
  if (process.env.NODE_ENV !== 'production') { out.add('http://localhost:5190'); out.add('http://localhost:4200'); }
  return out;
}

export function createApp({ registry = createRegistry(), frontendBase = process.env.CLINOVARA_FRONTEND_URL || 'http://localhost:5190/' } = {}) {
  registry.ensureDemo();
  useTimezone(null);
  const app = express();
  if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);
  // Keep the exact request bytes: WhatsApp (Meta) and Twilio sign them, and the signature is checked on those bytes.
  const keepRaw = (req, res, buf) => { req.rawBody = buf; };
  app.use(express.json({ limit: '8mb', type: ['application/json', 'application/fhir+json'], verify: keepRaw }));
  app.use(express.urlencoded({ extended: false, limit: '1mb', verify: keepRaw })); // Twilio webhooks post forms
  const allowedOrigins = corsOrigins(frontendBase);
  app.use((req, res, next) => {
    // Browsers may call the clinic API only from Clinovara's own sites. Integrations (FHIR, calendar feeds, the public
    // booking widget) are open to any origin: they authenticate with a key, not a browser session.
    const origin = req.get('origin');
    const openPath = /^\/api\/(fhir|calendar|public)\b/.test(req.path);
    if (origin && (openPath || allowedOrigins.has(origin))) { res.setHeader('Access-Control-Allow-Origin', openPath ? '*' : origin); res.setHeader('Vary', 'Origin'); }
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-user-name, x-api-key, x-tenant, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(), payment=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    if (!req.path.startsWith('/api/')) res.setHeader('Content-Security-Policy', CSP);
    if (process.env.NODE_ENV === 'production') res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    req.registry = registry;
    req.frontendBase = frontendBase;
    req.session = sessionFromRequest(registry.platform, req);
    next();
  });

  app.get('/api/health', (req, res) => {
    const demo = registry.tenantBySlug('smilecare');
    res.json({ ok: true, ai: aiMode(), time: new Date().toISOString(), version: '3.0', region: REGION, demoAvailable: !!demo, clinics: registry.platform.db.tenants.length, verification: { email: deliverable('email'), sms: deliverable('sms') } });
  });
  // Which edition this server is (CLINOVARA_REGION). Loaded by index.html before the app so the website renders the right market on first paint.
  app.get('/api/region.js', (req, res) => {
    // A CDN in front of the app may tell us the visitor's country; the website uses it to pick India or US (US by default).
    // x-cv-edge is set by the Cloudflare Worker (edge/worker.js) that serves both editions on one address.
    const geo = String(req.get('cf-ipcountry') || req.get('x-vercel-ip-country') || req.get('cloudfront-viewer-country') || req.get('x-country-code') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2);
    const apps = { us: process.env.CLINOVARA_APP_URL_US || '', in: process.env.CLINOVARA_APP_URL_IN || '' };
    res.type('application/javascript').set('Cache-Control', 'no-cache, private').send(`window.__CV_REGION__=${JSON.stringify(REGION)};window.__CV_GEO__=${JSON.stringify(geo === 'XX' || geo === 'T1' ? '' : geo)};window.__CV_APPS__=${JSON.stringify(apps)};window.__CV_EDGE__=${req.get('x-cv-edge') === '1'};`);
  });
  app.use('/api/auth', authRoutes);
  app.use('/api/leads', leadsRoutes); // public website: demo-call requests, no clinic involved
  app.use('/api/telephony', telephonyRoutes); // WhatsApp and Twilio webhooks, verified by provider signature (routes/telephony.js)

  // Resolve the clinic for every other /api route.
  app.use('/api', (req, res, next) => {
    if (req.path.startsWith('/health') || req.path.startsWith('/auth') || req.path.startsWith('/leads') || req.path.startsWith('/telephony')) return next();
    const platform = registry.platform;
    let tenant = null; let role = null; let userName = null;
    if (req.session) {
      tenant = platform.db.tenants.find((t) => t.id === req.session.tenantId) || null;
      const user = platform.db.users.find((u) => u.id === req.session.userId);
      const m = tenant && platform.db.memberships.find((x) => x.userId === req.session.userId && x.tenantId === tenant.id && x.status === 'active');
      if (!tenant || !m) return next(new HttpError(401, 'Your session is no longer valid. Please log in again.'));
      role = m.role; userName = user?.name || 'Staff';
      req.membership = m;
    } else if (req.path.startsWith('/calendar/provider/') && req.query.key) {
      const key = String(req.query.key);
      const hit = registry.findTenant((db) => (db.settings.integrations?.calendarKey && db.settings.integrations.calendarKey === key) || db.settings.providers.some((p) => p.calendarKey && p.calendarKey === key));
      if (!hit) return next(new HttpError(401, 'Calendar feed key is not valid'));
      req.calendarKeyProvider = registry.tenantStore(hit.tenant.id).db.settings.providers.find((p) => p.calendarKey === key)?.id || null;
      tenant = hit.tenant; role = 'integration'; userName = 'Calendar';
    } else if (req.path.startsWith('/fhir')) {
      const key = req.get('x-api-key') || (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
      const hit = key ? registry.findTenant((db) => db.settings.integrations?.apiKey && db.settings.integrations.apiKey === key) : null;
      if (hit) { tenant = hit.tenant; role = 'integration'; userName = 'EHR integration'; }
      // Without a key, only the sample-data demo clinic is readable (so the API can be tried). A real clinic's patient
      // records always need its API key, set or not: health data is never served on a clinic name alone.
      else if (req.query.t) { const t = registry.tenantBySlug(String(req.query.t)); if (t?.demo && !registry.tenantStore(t.id).db.settings.integrations?.apiKey) { tenant = t; role = 'integration'; userName = 'EHR integration (demo)'; } }
      if (!tenant) return next(new HttpError(401, 'Invalid or missing API key (x-api-key header)'));
    } else {
      const allowed = PUBLIC_TENANT.some(([re, methods]) => re.test(req.path) && methods.includes(req.method));
      if (!allowed) return next(new HttpError(401, 'Please log in'));
      const slug = req.get('x-tenant') || req.query.t;
      if (slug) tenant = registry.tenantBySlug(String(slug));
      if (!tenant && req.path.startsWith('/forms/token/')) { const tok = req.path.split('/')[3]; const hit = registry.findTenant((db) => db.formPackets.some((p) => p.token === tok)); tenant = hit?.tenant || null; }
      if (!tenant) return next(new HttpError(404, 'Clinic not found. Open this page from the clinic link.'));
      role = 'public'; userName = req.get('x-user-name') || (req.path.startsWith('/kiosk') ? 'Kiosk' : 'Patient');
      // The call API books appointments for a clinic, so a phone system must present that clinic's API key.
      // (Twilio calls arrive on /telephony instead, verified by signature.) The demo clinic stays open for trying it.
      if (req.path.startsWith('/calls') && !tenant.demo) {
        const key = req.get('x-api-key') || (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
        const want = registry.tenantStore(tenant.id).db.settings.integrations?.apiKey;
        if (!want || !key || !safeEqual(key, want)) return next(new HttpError(401, 'The call API needs this clinic\'s API key (x-api-key header)'));
        role = 'integration'; userName = 'Phone system';
      }
    }
    if (role === 'public' && req.path === '/patients' && !tenant.demo) return next(new HttpError(401, 'Please log in'));
    if (role !== 'integration' && role !== 'public' && MANAGE_ONLY.some(([re, methods]) => re.test(req.path) && methods.includes(req.method)) && !MANAGERS.has(role)) return next(new HttpError(403, 'Only clinic owners and admins can change this'));
    const store = registry.tenantStore(tenant.id);
    req.tenant = tenant; req.store = store; req.db = store.db; req.role = role; req.user = userName;
    useTimezone(store.db.settings?.locale?.timezone);
    next();
  });

  app.use('/api/team', teamRoutes);
  app.use('/api/onboarding', onboardingRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/patients', patientRoutes);
  app.use('/api/patients', recordRoutes);
  app.use('/api', appointmentRoutes);
  app.use('/api/conversations', conversationRoutes);
  app.use('/api/forms', formRoutes);
  app.use('/api/kiosk', kioskRoutes);
  app.use('/api/arrivals', arrivalRoutes);
  app.use('/api/treatment-plans', treatmentRoutes);
  app.use('/api/communications', communicationRoutes);
  app.use('/api/insights', insightRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/integrations', integrationRoutes);
  app.use('/api/marketing', marketingRoutes);
  app.use('/api/doctor', doctorRoutes);
  app.use('/api/doctor', doctorToolsRoutes);
  app.use('/api/public', publicRoutes);
  app.use('/api/calls', callRoutes);
  app.use('/api/callbacks', callbackRoutes);
  app.use('/api/assistant', assistantRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/estimates', estimateRoutes);
  app.use('/api/calendar', calendarRoutes);
  app.use('/api/fhir', fhirRoutes);

  const dist = path.join(here, '..', '..', 'frontend', 'dist');
  if (fs.existsSync(dist)) {
    // Tablet apps: /desk/ (front desk) and /chair/ (dentist) are the same app, each with its own home-screen manifest and icon.
    const TABLET_APPS = {
      desk: { title: 'Front desk', theme: '#2563eb' },
      chair: { title: 'Dentist', theme: '#0f766e' },
    };
    const appPage = (kind) => {
      const shell = fs.readFileSync(path.join(dist, 'index.html'), 'utf8'); // read each time so a new build is picked up
      const a = TABLET_APPS[kind];
      const head = [
        `<link rel="manifest" href="/app/${kind}.webmanifest" />`,
        `<meta name="theme-color" content="${a.theme}" />`,
        '<meta name="mobile-web-app-capable" content="yes" />',
        '<meta name="apple-mobile-web-app-capable" content="yes" />',
        '<meta name="apple-mobile-web-app-status-bar-style" content="default" />',
        `<meta name="apple-mobile-web-app-title" content="${a.title}" />`,
        `<link rel="apple-touch-icon" href="/app/${kind}-180.png" />`,
        `<meta name="cv-app" content="${kind}" />`,
      ].join('\n    ');
      return shell.replace('</head>', `    ${head}\n  </head>`).replace('<title>Clinovara</title>', `<title>${a.title} · Clinovara</title>`);
    };
    for (const kind of Object.keys(TABLET_APPS)) {
      app.get(`/${kind}`, (req, res) => {
        if (!req.path.endsWith('/')) return res.redirect(301, `/${kind}/`);
        res.set('cache-control', 'no-cache'); res.type('html').send(appPage(kind));
      });
    }
    app.get('/sw.js', (req, res) => { res.set('cache-control', 'no-cache'); res.set('service-worker-allowed', '/'); res.sendFile(path.join(dist, 'sw.js')); });
    app.use(express.static(dist));
    app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use((req, res) => res.status(404).json({ error: `No route for ${req.method} ${req.path}` }));
  app.use((err, req, res, next) => {
    void next;
    const status = err instanceof HttpError ? err.status : (err.type === 'entity.parse.failed' ? 400 : 500);
    if (status === 500) console.error(err);
    res.status(status).json({ error: err.message || 'Unexpected error' });
  });
  return app;
}
