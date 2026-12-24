// A short-lived UX marker only: never store OAuth credentials, profile data,
// email, UID, or a support request in custom browser storage.
export type RedirectMode = 'local' | 'indexed' | 'session';
const KEY = 'thaniye:google-return:v1';
const MAX_AGE = 15 * 60 * 1000;
export function sameOriginGoogleDomain(authDomain: string | undefined, host: string, protocol: string) {
  return protocol === 'https:' && !!authDomain && authDomain === host;
}
export function mobileGoogleBrowser(agent: string, touchPoints: number) {
  return /Android|iPhone|iPad|iPod/i.test(agent) || (/Macintosh/i.test(agent) && touchPoints > 1);
}
export function redirectMode(value: unknown): value is RedirectMode {
  return value === 'local' || value === 'indexed' || value === 'session';
}
export function parseRedirectMarker(raw: string | null, now = Date.now()): RedirectMode | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as { mode?: unknown; started?: unknown } | null;
    if (!value || !redirectMode(value.mode) || typeof value.started !== 'number' ||
        !Number.isFinite(value.started) || value.started > now || now - value.started > MAX_AGE) return null;
    return value.mode;
  } catch { return null; }
}
export function readGoogleRedirect(): RedirectMode | null {
  try { return parseRedirectMarker(sessionStorage.getItem(KEY)); } catch { return null; }
}
export function markGoogleRedirect(mode: RedirectMode): boolean {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({mode, started: Date.now()}));
    return readGoogleRedirect() === mode;
  } catch { return false; }
}
export function clearGoogleRedirect() {
  try { sessionStorage.removeItem(KEY); } catch { /* browser may block storage */ }
}
export function googleRedirectEnabled(authDomain: string | undefined) {
  return sameOriginGoogleDomain(authDomain, location.host, location.protocol);
}
export function preferMobileGoogleRedirect() {
  return mobileGoogleBrowser(navigator.userAgent, navigator.maxTouchPoints);
}
