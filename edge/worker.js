/**
 * Clinovara edge router (Cloudflare Worker on clinovara.com).
 *
 * One public address, two Railway apps: the US edition (web-us) and the India edition (web). For every request
 * the Worker picks an app, proxies the request to it, and the address bar stays clinovara.com.
 *
 * Which app, in order:
 *   1. a keyword in this request: /india, /in, /us, /usa, or ?region=india|in|us|usa — also saved in the cv_region cookie,
 *   2. the cv_region cookie (set by a keyword, the website's footer switch, or an earlier visit),
 *   3. the visitor's country from their IP (request.cf.country): IN → India,
 *   4. otherwise the US.
 *
 * Page and API calls from the same browser carry the same cookie, so a visitor always talks to one app.
 * www.clinovara.com redirects to clinovara.com.
 */

export const REGIONS = ['us', 'in'];
const KEYWORDS = { india: 'in', in: 'in', us: 'us', usa: 'us' };
const COOKIE = 'cv_region';
const YEAR = 365 * 24 * 3600;

/** The region named in the URL itself, or null. */
export function keywordOf(url) {
  const path = url.pathname.replace(/\/+$/, '').toLowerCase().replace(/^\//, '');
  if (KEYWORDS[path]) return KEYWORDS[path];
  const q = (url.searchParams.get('region') || '').toLowerCase();
  return KEYWORDS[q] || null;
}

export function cookieOf(header) {
  const m = new RegExp(`(?:^|;\\s*)${COOKIE}=(us|in)(?:;|$)`).exec(header || '');
  return m ? m[1] : null;
}

/** Decides the app for a request. Returns { region, why, keyword }. */
export function pickRegion(url, cookieHeader, country) {
  const keyword = keywordOf(url);
  if (keyword) return { region: keyword, why: 'keyword', keyword };
  const saved = cookieOf(cookieHeader);
  if (saved) return { region: saved, why: 'cookie', keyword: null };
  if (String(country || '').toUpperCase() === 'IN') return { region: 'in', why: 'ip', keyword: null };
  return { region: 'us', why: country ? 'ip' : 'default', keyword: null };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // One canonical address.
    if (url.hostname.startsWith('www.')) {
      url.hostname = url.hostname.slice(4);
      return Response.redirect(url.toString(), 301);
    }

    const origins = { us: env.US_ORIGIN, in: env.IN_ORIGIN };
    const country = request.cf?.country || '';
    const { region, why, keyword } = pickRegion(url, request.headers.get('Cookie'), country);
    const origin = new URL(origins[region] || origins.us);

    const target = new URL(url.pathname + url.search, origin);
    const headers = new Headers(request.headers);
    headers.delete('host'); // fetch sets Host from the target URL, which is how Railway finds the app
    headers.set('x-forwarded-host', url.host);
    headers.set('x-forwarded-proto', url.protocol.replace(':', ''));
    headers.set('x-country-code', country); // the app's website reads this to match the edition
    headers.set('x-cv-edge', '1'); // tells the app it is behind this router
    if (request.headers.get('cf-connecting-ip')) headers.set('x-forwarded-for', request.headers.get('cf-connecting-ip'));

    let upstream;
    try {
      upstream = await fetch(target, {
        method: request.method,
        headers,
        body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
        redirect: 'manual',
      });
    } catch (err) {
      return new Response('Clinovara is briefly unavailable. Please try again in a moment.', { status: 502, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }

    const res = new Response(upstream.body, upstream);
    // Redirects the app makes to its own railway.app address come back to clinovara.com.
    const loc = res.headers.get('location');
    if (loc && loc.startsWith(origin.origin)) res.headers.set('location', url.origin + loc.slice(origin.origin.length));
    if (keyword) res.headers.append('set-cookie', `${COOKIE}=${keyword}; Path=/; Max-Age=${YEAR}; SameSite=Lax; Secure`);
    // The same URL can come from either app, so shared caches must not mix them up.
    res.headers.append('vary', 'Cookie');
    if (env.DEBUG_HEADER === '1') res.headers.set('x-cv-region', `${region} (${why})`);
    return res;
  },
};
