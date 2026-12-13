// App state in memory, persisted to IndexedDB. Every document maps to one
// file in the GitHub repo; changed files are marked dirty for the next sync.
import { db, persist } from './db.js';
import { now, uid } from './util.js';
import { DEFAULT_CATEGORIES, DEFAULT_GROUPS, DEFAULT_TAGS } from './data.js';

const listeners = new Set();
export const onChange = (fn) => listeners.add(fn);
const emit = (what) => listeners.forEach((fn) => fn(what));

export const state = {
  recipes: new Map(),          // id → recipe (deleted ones included, flagged)
  meta: {
    categories: { items: [], updatedAt: null },
    groups: { items: [], updatedAt: null },
    tags: { items: [], updatedAt: null },
    plan: { days: {}, updatedAt: null },
    shopping: { items: [], updatedAt: null }
  },
  photoUrls: new Map(),        // id → object URL
  sync: { shas: {}, dirty: [], head: null }
};

export const recipePath = (id) => 'recipes/' + id + '.json';
export const photoPath = (id) => 'photos/' + id + '.jpg';
export const metaPath = (name) => 'meta/' + name + '.json';

export async function load() {
  await persist();
  const docs = await db.all('docs');
  for (const [path, doc] of docs) {
    if (path.startsWith('recipes/')) state.recipes.set(doc.id, doc);
    else if (path.startsWith('meta/')) {
      const name = path.slice(5, -5);
      if (state.meta[name]) state.meta[name] = doc;
    }
  }
  const s = await db.get('kv', 'sync');
  if (s) state.sync = s;
  // First launch: create default categories, groups and tags.
  const seed = [['categories', DEFAULT_CATEGORIES], ['groups', DEFAULT_GROUPS], ['tags', DEFAULT_TAGS]];
  for (const [name, items] of seed) {
    if (!state.meta[name].updatedAt) {
      state.meta[name] = { items: JSON.parse(JSON.stringify(items)), updatedAt: '1970-01-01T00:00:00.000Z' };
      await db.put('docs', metaPath(name), state.meta[name]);
    }
  }
}

async function markDirty(path) {
  if (!state.sync.dirty.includes(path)) state.sync.dirty.push(path);
  await db.put('kv', 'sync', state.sync);
}
export async function saveSyncState() { await db.put('kv', 'sync', state.sync); }

// ---------- Recipes ----------

export const liveRecipes = () => [...state.recipes.values()].filter((r) => !r.deleted);
// "Хочу попробовать": recipes saved to try first, kept out of the main book.
export const isTry = (r) => !!r && r.status === 'try';
export const bookRecipes = () => liveRecipes().filter((r) => !isTry(r));
export const tryRecipes = () => liveRecipes().filter(isTry).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
export const getRecipe = (id) => { const r = state.recipes.get(id); return r && !r.deleted ? r : null; };

export async function saveRecipe(r, { silent } = {}) {
  r.updatedAt = now();
  if (!r.createdAt) r.createdAt = r.updatedAt;
  state.recipes.set(r.id, r);
  await db.put('docs', recipePath(r.id), r);
  await markDirty(recipePath(r.id));
  if (!silent) emit('recipes');
}

// Deleted recipes stay as a small "deleted" file so other devices learn about it.
export async function deleteRecipe(id) {
  const r = state.recipes.get(id);
  if (!r) return;
  const tomb = { id, deleted: true, title: r.title, updatedAt: now() };
  state.recipes.set(id, tomb);
  await db.put('docs', recipePath(id), tomb);
  await markDirty(recipePath(id));
  if (r.photo) {
    await db.del('photos', id);
    dropPhotoUrl(id);
  }
  // Remove from the plan.
  let changed = false;
  for (const d of Object.values(state.meta.plan.days)) {
    for (const k of ['b', 'l', 'd']) {
      if (d[k] && d[k].includes(id)) { d[k] = d[k].filter((x) => x !== id); changed = true; }
    }
  }
  if (changed) await saveMeta('plan', { silent: true });
  emit('recipes');
}

// ---------- Photos ----------

export async function setPhoto(id, blob) {
  await db.put('photos', id, blob);
  dropPhotoUrl(id);
  await markDirty(photoPath(id));
}
export async function storeRemotePhoto(id, blob) {
  await db.put('photos', id, blob);
  dropPhotoUrl(id);
}
export async function getPhotoBlob(id) { return db.get('photos', id); }
function dropPhotoUrl(id) {
  const u = state.photoUrls.get(id);
  if (u) { URL.revokeObjectURL(u); state.photoUrls.delete(id); }
}
export async function photoUrl(id) {
  if (state.photoUrls.has(id)) return state.photoUrls.get(id);
  const b = await db.get('photos', id);
  if (!b) return null;
  const u = URL.createObjectURL(b);
  state.photoUrls.set(id, u);
  return u;
}

// ---------- Meta documents ----------

export async function saveMeta(name, { silent } = {}) {
  state.meta[name].updatedAt = now();
  await db.put('docs', metaPath(name), state.meta[name]);
  await markDirty(metaPath(name));
  if (!silent) emit(name);
}

export const categories = () => state.meta.categories.items.slice().sort((a, b) => a.order - b.order);
export const categoryById = (id) => state.meta.categories.items.find((c) => c.id === id);

export async function addCategory(name, color) {
  const items = state.meta.categories.items;
  items.push({ id: uid(), name, color, order: items.length ? Math.max(...items.map((c) => c.order)) + 1 : 0 });
  await saveMeta('categories');
}

// ---------- Applying documents that came from GitHub ----------

export async function applyRemoteDoc(path, doc) {
  if (path.startsWith('recipes/')) {
    const local = state.recipes.get(doc.id);
    if (local && local.updatedAt && doc.updatedAt && local.updatedAt > doc.updatedAt) return false;
    state.recipes.set(doc.id, doc);
    await db.put('docs', path, doc);
    if (doc.deleted) { await db.del('photos', doc.id); dropPhotoUrl(doc.id); }
    return true;
  }
  if (path.startsWith('meta/')) {
    const name = path.slice(5, -5);
    if (!state.meta[name]) return false;
    const local = state.meta[name];
    if (local.updatedAt && doc.updatedAt && local.updatedAt > doc.updatedAt) return false;
    state.meta[name] = doc;
    await db.put('docs', path, doc);
    return true;
  }
  return false;
}

export function docForPath(path) {
  if (path.startsWith('recipes/')) return state.recipes.get(path.slice(8, -5));
  if (path.startsWith('meta/')) return state.meta[path.slice(5, -5)];
  return null;
}

export const notify = (what) => emit(what);

// ---------- Backup ----------

export async function exportAll() {
  const photos = {};
  const { blobToB64 } = await import('./util.js');
  for (const r of liveRecipes()) {
    if (r.photo) { const b = await db.get('photos', r.id); if (b) photos[r.id] = await blobToB64(b); }
  }
  return { app: 'recipe-book', version: 1, exportedAt: now(), recipes: liveRecipes(), meta: state.meta, photos };
}

export async function importAll(data) {
  const { b64ToBytes } = await import('./util.js');
  if (!data || data.app !== 'recipe-book') throw new Error('Это не файл резервной копии книги рецептов');
  for (const r of data.recipes || []) await saveRecipe(r, { silent: true });
  for (const [id, b64] of Object.entries(data.photos || {})) await setPhoto(id, new Blob([b64ToBytes(b64)], { type: 'image/jpeg' }));
  for (const name of Object.keys(state.meta)) {
    if (data.meta && data.meta[name]) { state.meta[name] = data.meta[name]; await saveMeta(name, { silent: true }); }
  }
  emit('all');
}
