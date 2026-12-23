// Browser capability checks only. Never store any account credential here;
// Firebase manages the actual identity and its persistence.
export type SessionMode = 'local' | 'indexed' | 'session' | 'memory';
export function isDurable(mode: SessionMode | null): boolean {
  return mode === 'local' || mode === 'indexed';
}

export function indexedStorageUsable(timeoutMs = 1800): Promise<boolean> {
  return new Promise(resolve => {
    let idb: IDBFactory;
    try { idb = window.indexedDB; if (!idb) { resolve(false); return; } }
    catch { resolve(false); return; }
    const name = 'thaniye-auth-probe-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
    let finished = false;
    let db: IDBDatabase | undefined;
    let timer: ReturnType<typeof setTimeout>;
    function clean() {
      try { db?.close(); } catch { /* best effort */ }
      try { idb.deleteDatabase(name); } catch { /* best effort */ }
    }
    function finish(ok: boolean) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      clean();
      resolve(ok);
    }
    timer = setTimeout(() => finish(false), timeoutMs);
    try {
      const request = idb.open(name, 1);
      request.onupgradeneeded = () => {
        db = request.result;
        if (finished) { try { request.transaction?.abort(); } catch { /* best effort */ } clean(); return; }
        db.createObjectStore('probe');
      };
      request.onerror = () => finish(false);
      request.onblocked = () => finish(false);
      request.onsuccess = () => {
        db = request.result;
        if (finished) { clean(); return; }
        try {
          const tx = db.transaction('probe', 'readwrite');
          const store = tx.objectStore('probe');
          let verified = false;
          store.put('1', 'check');
          const read = store.get('check');
          read.onsuccess = () => { verified = read.result === '1'; };
          tx.oncomplete = () => finish(verified);
          tx.onabort = tx.onerror = () => finish(false);
        } catch { finish(false); }
      };
    } catch { finish(false); }
  });
}

type Selection = {
  remember: boolean;
  allowTemporary: boolean;
  available: (mode: SessionMode) => boolean | Promise<boolean>;
  apply: (mode: SessionMode) => Promise<void>;
};
// Try each storage in order; unavailable storage or an SDK failure on that
// backend must not stop the next attempt. Shared devices never try durable modes.
export async function selectSessionMode({remember,allowTemporary,available,apply}: Selection): Promise<SessionMode | null> {
  const modes: SessionMode[] = remember
    ? (allowTemporary ? ['local','indexed','session','memory'] : ['local','indexed'])
    : ['session','memory'];
  for (const mode of modes) {
    try {
      if (!(await available(mode))) continue;
      await apply(mode);
      return mode;
    } catch (error) {
      if (mode === 'memory') throw error;
    }
  }
  return null;
}
