import './thaniye-firebase-admin.css';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { AdminApp } from './admin/AdminApp';

// Reuse the pre-painted loading screen; the React auth view replaces it.
const existing = document.getElementById('tf-admin-boot');
const panel = existing || document.createElement('main');
panel.id = 'tf-admin';
document.body.classList.add('tf-admin-route');
if (!existing) {
  const loading = document.createElement('div');
  loading.className = 'tf-boot-status';
  loading.textContent = 'Preparing admin sign-in…';
  panel.append(loading);
  document.body.append(panel);
}
// Auth is initialized with in-memory persistence in lib/firebase.ts. No
// persisted admin session is loaded and no extra sign-out or persistence
// roundtrip is needed here.
document.title = 'Thaniye | Admin';
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
window.addEventListener('pagehide', () => { panel.hidden = true; });
createRoot(panel).render(createElement(AdminApp));
