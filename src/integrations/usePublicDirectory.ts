import { useEffect, useState } from 'react';
import { SERVICES_DATA } from '../data/services';
import type { ConsultantProfile, ServiceItem } from '../types/consultation';

export type DirectoryStatus = 'loading' | 'ready' | 'unavailable';
interface DirectoryState {
  consultants: ConsultantProfile[];
  services: ServiceItem[];
  status: DirectoryStatus;
}
const fallback = (status: DirectoryStatus): DirectoryState => ({
  consultants: [], services: SERVICES_DATA, status,
});
let pending: Promise<DirectoryState> | undefined;
function requestDirectory() {
  if (!pending) pending = import('../admin/directoryFirestore').then(m => m.loadPublicDirectory()).finally(() => { pending = undefined; });
  return pending;
}
export function usePublicDirectory(): DirectoryState {
  const [state, setState] = useState<DirectoryState>(() => fallback('loading'));
  useEffect(() => {
    // Do not initialize Firebase or load public records in the admin route.
    if (new URLSearchParams(window.location.search).get('thaniye-admin') === '1') return;
    if (!import.meta.env.VITE_FIREBASE_API_KEY || !import.meta.env.VITE_FIREBASE_PROJECT_ID) {
      setState(fallback('unavailable'));
      return;
    }
    let active = true;
    let generation = 0;
    let lastStart = 0;
    async function refresh() {
      if (document.hidden || Date.now() - lastStart < 10000) return;
      lastStart = Date.now();
      const token = ++generation;
      try {
        const data = await requestDirectory();
        if (active && token === generation) setState(data);
      } catch {
        if (active && token === generation) setState(fallback('unavailable'));
      }
    }
    const offline = () => { generation++; lastStart = 0; setState(fallback('unavailable')); };
    void refresh();
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    window.addEventListener('offline', offline);
    // Refresh periodically without a persistent listener; withdrawn records
    // disappear on refresh/focus or within this interval while connected.
    const interval = window.setInterval(refresh, 60000);
    return () => {
      active = false;
      generation++;
      clearInterval(interval);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', offline);
    };
  }, []);
  return state;
}
