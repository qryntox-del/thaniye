import { useEffect, useState } from 'react';
import { withDeadline } from './publicRequest';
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
  if (!pending) pending = withDeadline(import('../admin/directoryFirestore').then(m => m.loadPublicDirectory()),15000).finally(() => { pending = undefined; });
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
    async function refresh(force = false) {
      if (!force && (document.hidden || Date.now() - lastStart < 15000)) return;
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
    const refreshVisible=()=>{void refresh();};
    void refresh(true);
    window.addEventListener('focus', refreshVisible);
    document.addEventListener('visibilitychange', refreshVisible);
    window.addEventListener('online', refreshVisible);
    window.addEventListener('offline', offline);
    // Refresh periodically without a persistent listener; withdrawn records
    // disappear on refresh/focus or within this interval while connected.
    const interval = window.setInterval(refreshVisible, 60000);
    return () => {
      active = false;
      generation++;
      clearInterval(interval);
      window.removeEventListener('focus', refreshVisible);
      document.removeEventListener('visibilitychange', refreshVisible);
      window.removeEventListener('online', refreshVisible);
      window.removeEventListener('offline', offline);
    };
  }, []);
  return state;
}
