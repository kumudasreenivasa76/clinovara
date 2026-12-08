/* Home-screen apps. The server serves /desk/ (front desk) and /chair/ (dentist) with their own manifest and icon,
   marked with <meta name="cv-app">. Here we register the service worker for that app and keep the browser's
   install prompt so a button can offer it later. */

export const appKind = () => (typeof document === 'undefined' ? '' : document.querySelector('meta[name="cv-app"]')?.content || '');
export const isStandalone = () => typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true);
export const isIOS = () => typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

let deferred = null;
const listeners = new Set();
export const canPrompt = () => !!deferred;
export const onInstallChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export function setupPwa() {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; listeners.forEach((fn) => fn()); });
  window.addEventListener('appinstalled', () => { deferred = null; listeners.forEach((fn) => fn()); });
  const kind = appKind();
  if (kind && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js', { scope: `/${kind}/` }).catch(() => { /* still works online */ }); });
  }
}

/** Shows the browser's own install dialog when it can; returns false when the person has to use the browser menu instead. */
export async function promptInstall() {
  if (!deferred) return false;
  deferred.prompt();
  try { await deferred.userChoice; } catch { /* dismissed */ }
  deferred = null; listeners.forEach((fn) => fn());
  return true;
}

/** The app's own address, where the home-screen icon and install prompt belong. */
export const appUrl = (kind) => `/${kind}/#/${kind}`;
