import type { FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';

// Optional, enabled only with the registered PUBLIC reCAPTCHA Enterprise site key.
// Never put service-account credentials, debug tokens or private keys in VITE_ variables.
const configured = new WeakSet<FirebaseApp>();
export function configureAppCheck(app: FirebaseApp) {
  const key = import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY?.trim();
  if (!key || (import.meta.env.DEV && import.meta.env.VITE_FIREBASE_ENABLE_APP_CHECK_DEV !== 'true')) return;
  if (configured.has(app)) return;
  initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(key), isTokenAutoRefreshEnabled: true });
  configured.add(app);
}
