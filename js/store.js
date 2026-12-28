// Everything stays in this browser: projects, pictures, looks, fonts, in IndexedDB "vyb".
const STORES = ['projects', 'media', 'looks', 'fonts'];
let opening = null;
const db = () => (opening ??= new Promise((ok, no) => {
  const q = indexedDB.open('vyb', 1); q.onupgradeneeded = () => { for (const s of STORES) if (!q.result.objectStoreNames.contains(s)) q.result.createObjectStore(s, { keyPath: 'id' }); };
  q.onsuccess = () => { q.result.onclose = () => { opening = null; }; q.result.onversionchange = () => { q.result.close(); opening = null; }; ok(q.result); }; q.onerror = () => { opening = null; no(q.error); };
}));
// the browser may have closed it meanwhile (a computer that slept, a disk short of room): opened again, once
const start = async (store, mode) => { try { return (await db()).transaction(store, mode); } catch (e) { if (e?.name !== 'InvalidStateError') throw e; opening = null; return (await db()).transaction(store, mode); } };
const run = async (store, mode, fn) => { const t = await start(store, mode); return new Promise((ok, no) => { const q = fn(t.objectStore(store)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); };

export const put = (store, v) => run(store, 'readwrite', (s) => s.put(v));
export const get = (store, id) => run(store, 'readonly', (s) => s.get(id));
export const all = (store) => run(store, 'readonly', (s) => s.getAll());
export const ids = (store) => run(store, 'readonly', (s) => s.getAllKeys());
export const remove = (store, id) => run(store, 'readwrite', (s) => s.delete(id));

// small settings of this machine
const P = 'vyb-';
export const keep = (k, v) => { try { localStorage.setItem(P + k, JSON.stringify(v)); } catch { /* full or refused */ } };
export const kept = (k, d) => { try { const v = localStorage.getItem(P + k); return v === null ? d : JSON.parse(v); } catch { return d; } };
