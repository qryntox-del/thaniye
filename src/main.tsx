import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

// The admin entry is mounted independently by thaniye-search.js. Do not
// download or mount the public website on this route.
if (new URLSearchParams(location.search).get('thaniye-admin') !== '1') {
  const root = document.getElementById('root')!;
  void import('./App').then(({ default: App }) => {
    createRoot(root).render(<StrictMode><App /></StrictMode>);
  }).catch(() => {
    root.textContent = 'Thaniye could not load. Please refresh the page.';
  });
}
