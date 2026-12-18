import './thaniye-firebase-admin.css';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { inMemoryPersistence, setPersistence, signOut } from 'firebase/auth';
import { auth } from './lib/firebase';
import { AdminApp } from './admin/AdminApp';

const panel = document.createElement('main');
panel.id = 'tf-admin';
document.body.classList.add('tf-admin-route');
document.body.append(panel);
panel.textContent = 'Preparing secure sign-in…';
// A new dashboard entry never reuses a previously persisted admin login.
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
window.addEventListener('pagehide',()=>{panel.hidden=true;});
(async()=>{
  try {
    await auth.authStateReady();
    await signOut(auth);
    await setPersistence(auth,inMemoryPersistence);
    panel.textContent='';
    createRoot(panel).render(createElement(AdminApp));
  } catch {
    panel.textContent='Admin sign-in could not initialize. Reload the page and check Firebase configuration.';
  }
})();
