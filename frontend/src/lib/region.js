/** Market edition, set by the server (CLINOVARA_REGION) through /api/region.js in index.html. */
export const REGION = typeof window !== 'undefined' && window.__CV_REGION__ === 'us' ? 'us' : 'in';
export const IS_US = REGION === 'us';
/** Locale, currency, dial code and default zone for screens that do not read a clinic's own settings. */
export const APP_LOCALE = IS_US ? 'en-US' : 'en-IN';
export const CUR = IS_US ? '$' : '₹';
export const DIAL = IS_US ? '1' : '91';
export const APP_TZ = IS_US ? 'America/Chicago' : 'Asia/Kolkata';
/** Pick the US or India wording. */
export const u = (us, india) => (IS_US ? us : india);

/**
 * The public website picks its edition per visitor (the staff app above follows the deployment):
 *   1. a keyword in the link: /india, #/india or ?region=india (and /us, #/us, ?region=us to switch back),
 *   2. the edition this visitor chose before,
 *   3. a country header from a CDN in front of the app (Cloudflare and others), passed in by /api/region.js,
 *   4. the device's time zone (India time means India),
 *   5. otherwise the United States.
 */
/**
 * Behind the Cloudflare Worker (edge/worker.js) both editions share one address and the Worker chooses the app per
 * request from the cv_region cookie, else the visitor's IP country. An explicit choice is written to that cookie; if
 * it names the other edition than the app that answered (e.g. a #/india link, which the Worker cannot see), reload
 * once so the Worker sends this visitor to the right app.
 */
function followChoiceAtEdge(pick) {
  try {
    document.cookie = `cv_region=${pick}; Path=/; Max-Age=31536000; SameSite=Lax${window.location.protocol === 'https:' ? '; Secure' : ''}`;
    if (!window.__CV_EDGE__ || pick === REGION) return;
    const last = Number(sessionStorage.getItem('cv-edge-hop') || 0);
    if (Date.now() - last < 15000) return; // already tried: never loop
    sessionStorage.setItem('cv-edge-hop', String(Date.now()));
    window.location.reload();
  } catch { /* cookies or storage blocked: stay on this app */ }
}

function detectSiteRegion() {
  if (typeof window === 'undefined') return 'us';
  const KEY = 'cv-site-region';
  const loc = window.location;
  const words = [loc.pathname.replace(/^\/+|\/+$/g, ''), (loc.hash.match(/^#\/([a-z-]+)\/?$/i) || [])[1] || '', new URLSearchParams(loc.search).get('region') || '', new URLSearchParams(loc.hash.split('?')[1] || '').get('region') || ''].map((w) => w.toLowerCase());
  let pick = words.some((w) => w === 'india' || w === 'in') ? 'in' : words.some((w) => w === 'us' || w === 'usa') ? 'us' : null;
  try { if (pick) localStorage.setItem(KEY, pick); else pick = localStorage.getItem(KEY); } catch { /* private mode */ }
  if (pick === 'in' || pick === 'us') { followChoiceAtEdge(pick); return pick; }
  const geo = String(window.__CV_GEO__ || '').toUpperCase();
  if (geo) return geo === 'IN' ? 'in' : 'us';
  try { if (/^Asia\/(Kolkata|Calcutta)$/.test(Intl.DateTimeFormat().resolvedOptions().timeZone)) return 'in'; } catch { /* old browser */ }
  return 'us';
}
export const SITE_REGION = detectSiteRegion();
export const SITE_IS_US = SITE_REGION === 'us';
/** Switch the website edition (remembered for this visitor) and reload. */
export function setSiteRegion(r) {
  try { localStorage.setItem('cv-site-region', r); document.cookie = `cv_region=${r}; Path=/; Max-Age=31536000; SameSite=Lax${window.location.protocol === 'https:' ? '; Secure' : ''}`; } catch { /* ignore */ }
  // Go to the plain home page (dropping any /india or #/us keyword, which would otherwise win again) and load it fresh.
  const home = `${window.location.origin}/?region=${r}#/`;
  if (window.location.href === home) window.location.reload(); else window.location.assign(home);
}
/** Where each edition's app lives, when they are separate deployments (CLINOVARA_APP_URL_US / _IN on the server). */
export const appBase = (r) => { const u2 = (typeof window !== 'undefined' && window.__CV_APPS__?.[r]) || ''; return u2 && !u2.startsWith(window.location.origin) ? u2.replace(/\/$/, '') : ''; };
