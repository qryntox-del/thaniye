import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import heroImageUrl from './assets/odyssey/hero-pavilion.webp?url';
import heroRegularUrl from './assets/fonts/bodoni-moda/bodoni-moda-regular.woff?url';
import heroItalicUrl from './assets/fonts/bodoni-moda/bodoni-moda-italic.woff?url';

function preload(url: string, as: 'image' | 'font') {
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = as;
  link.href = url;
  if (as === 'font') {
    link.type = 'font/woff';
    link.crossOrigin = 'anonymous';
  } else {
    link.setAttribute('fetchpriority', 'high');
  }
  document.head.appendChild(link);
}

// The admin entry is mounted independently by thaniye-search.js. Do not
// download or mount the public website on this route.
if (new URLSearchParams(location.search).get('thaniye-admin') !== '1') {
  // Start critical homepage assets while the public App module downloads.
  // Admin and other direct routes do not request these hero assets.
  if (location.pathname.replace(/\/+$/, '') === '') {
    preload(heroImageUrl, 'image');
    preload(heroRegularUrl, 'font');
    preload(heroItalicUrl, 'font');
  }
  const root = document.getElementById('root')!;
  void import('./App').then(({ default: App }) => {
    createRoot(root).render(<StrictMode><App /></StrictMode>);
  }).catch(() => {
    root.textContent = 'Thaniye could not load. Please refresh the page.';
  });
}
