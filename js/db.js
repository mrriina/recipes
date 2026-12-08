// Tiny IndexedDB wrapper. Stores:
//   docs   — JSON documents keyed by their file path in the GitHub repo
//   photos — image blobs keyed by recipe id
//   kv     — local-only values (sync state)

const DB_NAME = 'recipebook';
let dbp;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('docs')) db.createObjectStore('docs');
      if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos');
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    Promise.resolve(fn(s)).then((r) => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export const db = {
  get: (store, key) => tx(store, 'readonly', (s) => reqP(s.get(key))),
  put: (store, key, val) => tx(store, 'readwrite', (s) => { s.put(val, key); }),
  del: (store, key) => tx(store, 'readwrite', (s) => { s.delete(key); }),
  async all(store) {
    const out = new Map();
    await tx(store, 'readonly', (s) => new Promise((res) => {
      const c = s.openCursor();
      c.onsuccess = () => {
        const cur = c.result;
        if (cur) { out.set(cur.key, cur.value); cur.continue(); } else res();
      };
    }));
    return out;
  },
  async clear(store) { return tx(store, 'readwrite', (s) => { s.clear(); }); }
};

// Ask the browser not to evict our data.
export async function persist() {
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { /* ignore */ }
}
