// Two-way sync with a private GitHub repository.
// Each recipe, photo and settings list is one file. One sync = at most one commit,
// so the repo history keeps every version of every recipe.
import { state, saveSyncState, applyRemoteDoc, docForPath, storeRemotePhoto, getPhotoBlob, notify, recipePath, photoPath, metaPath } from './store.js';
import { toB64, fromB64, b64ToBytes, blobToB64, debounce } from './util.js';

const KEY = 'rb.github';
const API = 'https://api.github.com';

export const status = { state: 'off', last: Number(localStorage.getItem('rb.lastSync')) || 0, message: '' };
const statusListeners = new Set();
export const onStatus = (fn) => statusListeners.add(fn);
function setStatus(s, message = '') {
  status.state = s;
  status.message = message;
  if (s === 'ok') { status.last = Date.now(); localStorage.setItem('rb.lastSync', String(status.last)); }
  statusListeners.forEach((fn) => fn(status));
}

export function settings() {
  try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; }
}
export const isConnected = () => { const s = settings(); return !!(s && s.token && s.owner && s.repo); };

async function gh(path, opts = {}) {
  const s = settings();
  const res = await fetch(API + path, {
    method: opts.method || 'GET',
    cache: 'no-store',
    headers: {
      Authorization: 'Bearer ' + s.token,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(opts.body ? { 'Content-Type': 'application/json' } : {})
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  if (!res.ok) {
    let msg = '';
    try { msg = (await res.json()).message || ''; } catch (e) { /* ignore */ }
    const err = new Error(msg || 'HTTP ' + res.status);
    err.status = res.status;
    throw err;
  }
  return res.status === 204 ? null : res.json();
}

function explain(e) {
  if (!navigator.onLine) return 'Нет интернета — изменения сохранены на устройстве';
  if (e.status === 401) return 'Токен не подходит или истёк. Создайте новый в настройках GitHub';
  if (e.status === 403) return 'У токена нет доступа на запись (Contents: Read and write)';
  if (e.status === 404) return 'Репозиторий не найден. Проверьте имя и доступ токена';
  if (e.status === 409) return 'Репозиторий пустой. Добавьте в него файл README';
  if (e.status === 422) return 'Конфликт версий, повторю позже';
  return e.message || 'Не удалось синхронизировать';
}

// Check the token and repo, then save the settings.
export async function connect(owner, repo, token) {
  const prev = localStorage.getItem(KEY);
  localStorage.setItem(KEY, JSON.stringify({ owner: owner.trim(), repo: repo.trim(), token: token.trim(), branch: 'main' }));
  try {
    const info = await gh(`/repos/${encodeURIComponent(owner.trim())}/${encodeURIComponent(repo.trim())}`);
    if (info.permissions && !info.permissions.push) throw Object.assign(new Error(''), { status: 403 });
    localStorage.setItem(KEY, JSON.stringify({ owner: owner.trim(), repo: repo.trim(), token: token.trim(), branch: info.default_branch || 'main', private: info.private }));
    // Upload everything this device has; newer versions win when merging.
    const all = [...state.recipes.keys()].map(recipePath).concat(Object.keys(state.meta).map(metaPath));
    for (const r of state.recipes.values()) if (r.photo && !r.deleted) all.push(photoPath(r.id));
    state.sync = { shas: {}, dirty: [...new Set([...state.sync.dirty, ...all])], head: null, tree: null };
    await saveSyncState();
    return { private: info.private };
  } catch (e) {
    if (prev) localStorage.setItem(KEY, prev); else localStorage.removeItem(KEY);
    throw new Error(explain(e));
  }
}

export function disconnect() {
  localStorage.removeItem(KEY);
  setStatus('off');
}

const repoPath = () => { const s = settings(); return `/repos/${encodeURIComponent(s.owner)}/${encodeURIComponent(s.repo)}`; };

async function headSha() {
  const s = settings();
  const ref = await gh(`${repoPath()}/git/ref/heads/${encodeURIComponent(s.branch)}`);
  return ref.object.sha;
}

async function pool(items, n, fn) {
  const queue = items.slice();
  const workers = Array.from({ length: Math.min(n, queue.length) }, async () => {
    while (queue.length) await fn(queue.shift());
  });
  await Promise.all(workers);
}

async function pull(head) {
  const commit = await gh(`${repoPath()}/git/commits/${head}`);
  const tree = await gh(`${repoPath()}/git/trees/${commit.tree.sha}?recursive=1`);
  const shas = state.sync.shas;
  let changed = false;
  const todo = tree.tree.filter((e) => e.type === 'blob' && /^(recipes|meta)\/[^/]+\.json$|^photos\/[^/]+\.jpg$/.test(e.path) && shas[e.path] !== e.sha);
  await pool(todo, 6, async (e) => {
    const isPhoto = e.path.startsWith('photos/');
    const dirty = state.sync.dirty.includes(e.path);
    if (isPhoto && dirty) return; // our newer photo will be uploaded
    const blob = await gh(`${repoPath()}/git/blobs/${e.sha}`);
    if (isPhoto) {
      await storeRemotePhoto(e.path.slice(7, -4), new Blob([b64ToBytes(blob.content)], { type: 'image/jpeg' }));
      changed = true;
    } else {
      let doc;
      try { doc = JSON.parse(fromB64(blob.content)); } catch (err) { shas[e.path] = e.sha; return; }
      const applied = await applyRemoteDoc(e.path, doc);
      if (applied) {
        changed = true;
        state.sync.dirty = state.sync.dirty.filter((p) => p !== e.path);
      }
    }
    shas[e.path] = e.sha;
  });
  state.sync.head = head;
  state.sync.tree = commit.tree.sha;
  await saveSyncState();
  if (changed) notify('all');
}

async function push(head) {
  const paths = state.sync.dirty.slice();
  const stamps = Object.fromEntries(paths.map((p) => [p, (docForPath(p) || {}).updatedAt]));
  const entries = [];
  await pool(paths, 4, async (p) => {
    let content;
    if (p.startsWith('photos/')) {
      const b = await getPhotoBlob(p.slice(7, -4));
      if (!b) {
        if (state.sync.shas[p]) entries.push({ path: p, mode: '100644', type: 'blob', sha: null });
        return;
      }
      content = await blobToB64(b);
    } else {
      const doc = docForPath(p);
      if (!doc) return;
      content = toB64(JSON.stringify(doc, null, 2));
    }
    const blob = await gh(`${repoPath()}/git/blobs`, { method: 'POST', body: { content, encoding: 'base64' } });
    entries.push({ path: p, mode: '100644', type: 'blob', sha: blob.sha });
  });
  if (entries.length) {
    const tree = await gh(`${repoPath()}/git/trees`, { method: 'POST', body: { base_tree: state.sync.tree, tree: entries } });
    const n = entries.length;
    const commit = await gh(`${repoPath()}/git/commits`, {
      method: 'POST',
      body: { message: `Книга рецептов: ${n} ${n === 1 ? 'изменение' : n < 5 ? 'изменения' : 'изменений'}`, tree: tree.sha, parents: [head] }
    });
    await gh(`${repoPath()}/git/refs/heads/${encodeURIComponent(settings().branch)}`, { method: 'PATCH', body: { sha: commit.sha } });
    for (const e of entries) { if (e.sha) state.sync.shas[e.path] = e.sha; else delete state.sync.shas[e.path]; }
    state.sync.head = commit.sha;
    state.sync.tree = tree.sha;
  }
  // Keep paths that changed again while we were uploading.
  state.sync.dirty = state.sync.dirty.filter((p) => !paths.includes(p) || (docForPath(p) || {}).updatedAt !== stamps[p]);
  await saveSyncState();
}

let running = null, again = false;

export function syncNow() {
  if (!isConnected()) { setStatus('off'); return Promise.resolve(); }
  if (running) { again = true; return running; }
  running = (async () => {
    setStatus('syncing');
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const head = await headSha();
        if (head !== state.sync.head || !state.sync.tree) await pull(head);
        if (!state.sync.dirty.length) break;
        try { await push(head); break; } catch (e) {
          if (e.status !== 422 && e.status !== 409) throw e; // someone else pushed first: pull and retry
        }
      }
      setStatus(state.sync.dirty.length ? 'pending' : 'ok');
    } catch (e) {
      setStatus(navigator.onLine ? 'error' : 'offline', explain(e));
    } finally {
      running = null;
      if (again) { again = false; setTimeout(syncNow, 300); }
    }
  })();
  return running;
}

export const scheduleSync = debounce(() => syncNow(), 2500);

export function startAutoSync() {
  if (isConnected()) syncNow(); else setStatus('off');
  setInterval(() => { if (document.visibilityState === 'visible') syncNow(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });
  window.addEventListener('online', () => syncNow());
}
