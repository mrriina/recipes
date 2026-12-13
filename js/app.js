// UI: router, screens and event handling.
import { esc, uid, now, debounce, plural, fmtNum, fmtTime, words, norm, dayKey, mondayOf, addDays, MONTHS, WEEKDAYS, WEEKDAYS_FULL, shuffle, resizeImage } from './util.js';
import { state, load, onChange, liveRecipes, bookRecipes, tryRecipes, isTry, getRecipe, saveRecipe, deleteRecipe, setPhoto, photoUrl, saveMeta, categories, categoryById, addCategory, exportAll, importAll, photoPath } from './store.js';
import { COLORS, DIFFICULTY, detectGroups, parseIngredients, parseSteps, stepPieces, guessTime, ingredientsInStep, SECTIONS, sectionOf, parseRecipeText, newRecipe, baseName, isPantry } from './data.js';
import { status, onStatus, settings, isConnected, connect, disconnect, syncNow, scheduleSync, startAutoSync } from './sync.js';
import { db } from './db.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// ---------- Icons ----------
const ICON = {
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>',
  heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  cart: '<path d="M3 4h2l2 12h11l2-8H6"/><circle cx="9" cy="20" r="1"/><circle cx="17" cy="20" r="1"/>',
  fridge: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M6 10h12M9 5v2M9 13v3"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="15" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="9" cy="15" r="1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  play: '<path d="M7 5v14l12-7z" fill="currentColor"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7 7 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z"/>',
  sync: '<path d="M20 11a8 8 0 0 0-14.7-4M4 4v4h4M4 13a8 8 0 0 0 14.7 4M20 20v-4h-4"/>',
  home: '<path d="M3 11 12 4l9 7M5 10v10h14V10"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  bowl: '<path d="M3 12h18a9 9 0 0 1-18 0z"/><path d="M8 8c0-1.5 1-2 1-3.5M12 8c0-1.5 1-2 1-3.5M16 8c0-1.5 1-2 1-3.5"/>',
  paste: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M10 2h4"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 8"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
  grip: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="3"/>',
  done: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  cloud: '<path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8z"/>',
  bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  thumbUp: '<path d="M7 11v9H4v-9zM7 11l4-8a2 2 0 0 1 2 2v4h5.5a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.3 20H7"/>',
  thumbDown: '<path d="M7 13V4H4v9zM7 13l4 8a2 2 0 0 0 2-2v-4h5.5a2 2 0 0 0 2-2.3l-1.2-7A2 2 0 0 0 17.3 4H7"/>'
};
const icon = (n, s = 18, extra = '') =>
  `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="${n === 'heartFill' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${ICON[n === 'heartFill' ? 'heart' : n]}</svg>`;

// ---------- Colours ----------
const rgb = (h) => [0, 2, 4].map((i) => parseInt(h.replace('#', '').slice(i, i + 2), 16));
const mix = (h, to, t) => '#' + rgb(h).map((v, i) => Math.round(v + (rgb(to)[i] - v) * t).toString(16).padStart(2, '0')).join('');
const isDark = () => getComputedStyle(document.documentElement).colorScheme.includes('dark');
function tone(color) {
  color = color || '#8C8079';
  return isDark() ? { bg: mix(color, '#24201D', 0.7), ink: mix(color, '#FFFFFF', 0.45), solid: color } : { bg: mix(color, '#FFFFFF', 0.8), ink: mix(color, '#000000', 0.5), solid: color };
}
const recipeTone = (r) => { const c = categoryById((r.categories || [])[0]); return tone(c ? c.color : null); };
const MEALS = [['b', 'Завтрак', 'breakfast'], ['l', 'Обед', 'lunch'], ['d', 'Ужин', 'dinner']];
const mealTone = (k) => tone({ b: '#E9A23B', l: '#5E9A55', d: '#6E66C9' }[k]);

// ---------- UI state ----------
const ui = {
  q: '', inc: new Set(), exc: new Set(), tags: new Set(), sort: localStorage.getItem('rb.sort') || 'new', fav: false,
  showFilters: false, servings: {}, checked: {}, draft: null, pasted: null, cookStep: 0, weekOffset: 0,
  have: new Set(JSON.parse(localStorage.getItem('rb.have') || '[]')), randomCat: '', randomId: null, lastRoute: ''
};

// ---------- Small UI helpers ----------
function toast(msg, ms = 2400) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.add('hidden'), ms);
}

let modalResolve = null;
function openModal(html, { onClose } = {}) {
  const root = $('#modal-root');
  root.innerHTML = `<div class="modal-bg" data-act="modal-bg"><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`;
  openModal.onClose = onClose;
  const f = $('input, textarea', root);
  if (f && window.matchMedia('(min-width: 900px)').matches) setTimeout(() => f.focus(), 30);
}
function closeModal(val) {
  $('#modal-root').innerHTML = '';
  if (openModal.onClose) { const fn = openModal.onClose; openModal.onClose = null; fn(val); }
}
function confirmBox(title, text, okLabel = 'Удалить') {
  return new Promise((resolve) => {
    openModal(`<div class="modal-h"><h2>${esc(title)}</h2></div><div class="modal-b"><p style="margin:0">${esc(text)}</p></div>
      <div class="modal-f"><button class="btn" data-act="modal-close">Отмена</button><button class="btn btn-primary" data-act="modal-ok">${esc(okLabel)}</button></div>`, { onClose: (v) => resolve(v === true) });
  });
}

const cookedText = (r) => r.cooked ? `готовила ${r.cooked} ${plural(r.cooked, ['раз', 'раза', 'раз'])}` : 'новый';
const recipesWord = (n) => n + ' ' + plural(n, ['рецепт', 'рецепта', 'рецептов']);
const go = (hash) => { location.hash = hash; };

// ---------- Router ----------
function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [p, qs] = h.split('?');
  return { parts: p.split('/').filter(Boolean), params: new URLSearchParams(qs || ''), raw: h };
}
const wide = () => window.matchMedia('(min-width: 900px)').matches;

function render({ keepScroll } = {}) {
  const r = route();
  const [a, b, c] = r.parts;
  if (!a && wide()) { history.replaceState(null, '', '#/recipes'); return render(); }
  let html;
  document.body.classList.toggle('cooking', a === 'cook');
  if (!a) html = viewHome();
  else if (a === 'recipes') html = viewLibrary(r.params);
  else if (a === 'r' && b && c === 'edit') html = viewEditor(b);
  else if (a === 'r' && b) html = viewRecipe(b);
  else if (a === 'new') html = viewEditor(null);
  else if (a === 'cook' && b) html = viewCook(b);
  else if (a === 'fridge') html = viewFridge();
  else if (a === 'try') html = viewTry();
  else if (a === 'random') html = viewRandom();
  else if (a === 'plan') html = viewPlan();
  else if (a === 'shop') html = viewShop();
  else if (a === 'categories') html = viewCategories();
  else if (a === 'settings') html = viewSettings();
  else html = `<div class="page"><div class="empty"><h2>Страница не найдена</h2><a class="btn" href="#/">На главную</a></div></div>`;
  const y = window.scrollY;
  $('#view').innerHTML = html;
  renderSide(r);
  renderTabs(r);
  if (a === 'recipes') renderLibraryResults();
  hydratePhotos();
  if (keepScroll) window.scrollTo(0, y);
  else if (ui.lastRoute !== r.raw) window.scrollTo(0, 0);
  ui.lastRoute = r.raw;
  if (a === 'cook') cookOpened(); else cookClosed();
  document.title = 'Мои рецепты';
}

async function hydratePhotos(root = document) {
  for (const img of $$('img[data-photo]', root)) {
    if (img.getAttribute('src')) continue;
    const u = await photoUrl(img.dataset.photo);
    if (u) img.src = u; else img.remove();
  }
}

// ---------- Sidebar and tab bar ----------
function syncLabel() {
  if (!isConnected()) return ['', 'Синхронизация выключена'];
  if (status.state === 'syncing') return ['syncing', 'Синхронизация…'];
  if (status.state === 'error') return ['error', 'Ошибка синхронизации'];
  if (status.state === 'offline') return ['', 'Нет сети — всё сохранено'];
  if (status.state === 'pending') return ['', 'Есть несохранённые изменения'];
  if (!status.last) return ['', 'Ещё не синхронизировано'];
  const m = Math.round((Date.now() - status.last) / 60000);
  return ['ok', 'Синхронизировано · ' + (m < 1 ? 'только что' : m < 60 ? m + ' мин назад' : new Date(status.last).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' }))];
}
function syncBadge() {
  const [cls, text] = syncLabel();
  return `<button class="sync-badge ${cls}" data-act="go" data-href="#/settings" data-sync-badge>${icon(cls === 'ok' ? 'check' : cls === 'error' ? 'x' : 'sync', 14)}<span>${esc(text)}</span></button>`;
}
function refreshSyncBadges() {
  for (const el of $$('[data-sync-badge]')) el.outerHTML = el.classList.contains('mini') ? miniSync() : syncBadge();
  const s = $('#settings-sync');
  if (s) s.innerHTML = settingsSyncStatus();
}
function miniSync() {
  const [cls, text] = syncLabel();
  const short = cls === 'ok' ? '✓ синхр.' : cls === 'syncing' ? '… синхр.' : cls === 'error' ? '! ошибка' : isConnected() ? '• не синхр.' : 'без синхр.';
  return `<a href="#/settings" class="pill mini" data-sync-badge title="${esc(text)}" style="text-decoration:none;${cls === 'ok' ? 'background:var(--ok-tint);color:var(--ok-ink)' : cls === 'error' ? 'background:var(--danger-tint);color:var(--danger-ink)' : 'background:var(--line-soft);color:var(--muted)'}">${short}</a>`;
}

function renderSide(r) {
  const el = $('#side-dyn');
  if (!el) return;
  const [a] = r.parts;
  const p = r.params;
  const all = bookRecipes();
  const isLib = a === 'recipes';
  const on = (cond) => (cond ? ' class="on"' : '');
  const shopLeft = state.meta.shopping.items.filter((i) => !i.done).length;
  el.innerHTML = `
  <nav class="nav">
    <a href="#/recipes"${on(isLib && !p.get('cat') && !p.get('fav'))}>${icon('book')}Все рецепты<span class="count">${all.length}</span></a>
    <a href="#/try"${on(a === 'try')}>${icon('bookmark')}Хочу попробовать<span class="count">${tryRecipes().length || ''}</span></a>
    <a href="#/recipes?fav=1"${on(isLib && p.get('fav'))}>${icon('heart')}Избранное<span class="count">${all.filter((x) => x.favorite).length}</span></a>
    <a href="#/plan"${on(a === 'plan')}>${icon('calendar')}План на неделю</a>
    <a href="#/shop"${on(a === 'shop')}>${icon('cart')}Список покупок${shopLeft ? `<span class="count">${shopLeft}</span>` : ''}</a>
    <a href="#/fridge"${on(a === 'fridge')}>${icon('fridge')}Что есть в холодильнике</a>
    <a href="#/random"${on(a === 'random')}>${icon('dice')}Что приготовить?</a>
  </nav>
  <div class="nav">
    <div class="side-head">Категории<span style="display:flex;gap:2px">
      <a href="#/categories" class="icon-btn plain" aria-label="Редактировать категории" style="padding:0;width:28px;height:28px">${icon('pencil', 15)}</a>
      <button class="icon-btn plain" data-act="new-category" aria-label="Новая категория" style="width:28px;height:28px">${icon('plus', 15)}</button></span></div>
    ${categories().map((c) => `<a href="#/recipes?cat=${c.id}"${on(isLib && p.get('cat') === c.id)}><span class="dot" style="background:${c.color}"></span>${esc(c.name)}<span class="count">${all.filter((x) => x.categories.includes(c.id)).length}</span></a>`).join('')}
  </div>
  <div style="margin-top:auto;display:flex;flex-direction:column;gap:8px">
    ${syncBadge()}
    <a href="#/settings" class="btn btn-ghost" style="justify-content:flex-start;padding:6px 10px;min-height:0;color:var(--muted)">${icon('gear', 16)}Настройки</a>
  </div>`;
}

function renderTabs(r) {
  const [a] = r.parts;
  const t = (href, ic, label, cond) => `<a class="tab${cond ? ' on' : ''}" href="${href}">${icon(ic, 22)}${label}</a>`;
  $('#tabbar').innerHTML =
    t('#/', 'home', 'Главная', !a || a === 'r' || a === 'categories' || a === 'settings' || a === 'try') +
    t('#/recipes', 'filter', 'Подбор', a === 'recipes' || a === 'fridge' || a === 'random') +
    `<button class="tab-plus" data-act="add-menu" aria-label="Добавить" style="border:0">${icon('plus', 24, 'stroke-width="2.5"')}</button>` +
    t('#/plan', 'calendar', 'План', a === 'plan') +
    t('#/shop', 'cart', 'Покупки', a === 'shop');
}

// ---------- Cards ----------
function sourceLabel(url) {
  if (!url) return '';
  try {
    const h = new URL(url).hostname.replace(/^www\./, '');
    if (h.includes('instagram')) return 'Instagram';
    if (h.includes('tiktok')) return 'TikTok';
    if (h.includes('youtu')) return 'YouTube';
    if (h.includes('pinterest') || h.includes('pin.it')) return 'Pinterest';
    if (h.includes('vk.com') || h.includes('vkvideo')) return 'VK';
    if (h.includes('t.me')) return 'Telegram';
    return h;
  } catch (e) { return ''; }
}
const SOURCE_COLORS = { Instagram: '#C13584', TikTok: '#2A2522', YouTube: '#D93025', Pinterest: '#C8232C', VK: '#2E6FD8', Telegram: '#2A9BD6' };
const fmtDate = (iso) => { if (!iso) return ''; const d = new Date(iso); return d.getDate() + ' ' + MONTHS[d.getMonth()]; };

function card(r) {
  if (isTry(r)) return tryCard(r);
  const c = categoryById(r.categories[0]);
  const t = recipeTone(r);
  return `<a class="card" href="#/r/${r.id}">
    <div class="thumb" style="background:${t.bg};color:${t.ink}">${r.photo ? `<img data-photo="${r.id}" alt="">` : icon('bowl', 48, 'stroke-width="1.4"')}${r.favorite ? `<span class="fav-badge">${icon('heartFill', 15)}</span>` : ''}</div>
    <div class="card-body">
      <div class="card-top"><span style="color:${t.ink}">${esc(c ? c.name : 'Без категории')}</span><span class="muted">${cookedText(r)}</span></div>
      <div class="card-title">${esc(r.title)}</div>
      <div class="card-meta">${r.time ? icon('clock', 14) + fmtTime(r.time) : ''}${r.time && r.groups.length ? '<span>·</span>' : ''}${esc(r.groups.slice(0, 3).join(', '))}</div>
    </div></a>`;
}
function tryCard(r) {
  const src = sourceLabel(r.source);
  const t = tone(SOURCE_COLORS[src] || '#8C6BB1');
  return `<a class="card" href="#/r/${r.id}">
    <div class="thumb" style="background:${t.bg};color:${t.ink}">${r.photo ? `<img data-photo="${r.id}" alt="">` : `<span class="photo-ph">${icon(src ? 'play' : 'bookmark', 30)}${esc(src || 'Хочу попробовать')}</span>`}</div>
    <div class="card-body">
      <div class="card-top"><span style="color:${t.ink}">${esc(src || 'Идея')}</span><span class="muted">${fmtDate(r.createdAt)}</span></div>
      <div class="card-title">${esc(r.title)}</div>
      ${r.notes ? `<div class="card-meta clamp2">${esc(r.notes)}</div>` : ''}
    </div></a>`;
}
const thumbMini = (r) => { const t = recipeTone(r); return `<span class="mini" style="background:${t.bg};color:${t.ink}">${r.photo ? `<img data-photo="${r.id}" alt="">` : icon('bowl', 22)}</span>`; };

// ---------- Home (phone) ----------
function pickRandom(catId) {
  let list = bookRecipes();
  if (catId) list = list.filter((r) => r.categories.includes(catId));
  if (!list.length) return null;
  if (list.length === 1) return list[0];
  const others = list.filter((r) => r.id !== ui.randomId);
  return others[Math.floor(Math.random() * others.length)];
}

function viewHome() {
  const d = new Date();
  const all = bookRecipes();
  if (!ui.randomId || !getRecipe(ui.randomId)) { const p = pickRandom(); ui.randomId = p ? p.id : null; }
  const pick = getRecipe(ui.randomId);
  const today = state.meta.plan.days[dayKey(d)] || {};
  const recent = all.slice().sort((x, y) => (y.updatedAt || '').localeCompare(x.updatedAt || '')).slice(0, 8);
  return `<div class="page">
    <div class="row" style="justify-content:space-between;flex-wrap:nowrap">
      <div><div class="small muted">${WEEKDAYS_FULL[(d.getDay() + 6) % 7]}, ${d.getDate()} ${MONTHS[d.getMonth()]}</div><h1>Что готовим?</h1></div>
      <div class="row" style="flex-wrap:nowrap;gap:6px">${miniSync()}<a href="#/settings" class="icon-btn round" aria-label="Настройки">${icon('gear')}</a></div>
    </div>
    <label class="search">${icon('search')}<input type="search" placeholder="Рецепт или ингредиент" data-act-input="home-search" enterkeyhint="search"></label>
    ${pick ? `<div class="hero-pick">
      <div class="label"><span>Не знаешь, что приготовить?</span><span>${esc((categoryById(pick.categories[0]) || {}).name || '')}${pick.time ? ' · ' + fmtTime(pick.time) : ''}</span></div>
      <div class="name">${esc(pick.title)}</div>
      <div class="row" style="flex-wrap:nowrap"><button class="btn btn-primary" data-act="home-random">Другой вариант</button><a class="btn" href="#/r/${pick.id}">Открыть</a></div>
    </div>` : `<div class="empty"><h2>Добавь первый рецепт</h2><p>Напиши его сам или вставь текст рецепта откуда угодно — я разложу его на ингредиенты и шаги.</p>
      <div class="row" style="justify-content:center"><a class="btn btn-primary" href="#/new">${icon('plus', 16)}Новый рецепт</a><button class="btn" data-act="paste">${icon('paste', 16)}Вставить текст</button></div></div>`}
    <div class="sec-head"><h2>Категории</h2><a href="#/categories">Изменить</a></div>
    <div class="cat-grid">
      ${categories().map((c) => { const t = tone(c.color); return `<a class="cat-tile" href="#/recipes?cat=${c.id}" style="background:${t.bg};color:${t.ink}">${esc(c.name)}<span>${all.filter((r) => r.categories.includes(c.id)).length}</span></a>`; }).join('')}
      <button class="cat-tile new" data-act="new-category" style="background:transparent">+ Новая</button>
    </div>
    <div class="sec-head"><h2>Сегодня по плану</h2><a href="#/plan">Неделя</a></div>
    <div class="today-plan">${MEALS.map(([k, label]) => {
      const id = (today[k] || [])[0]; const rr = id && getRecipe(id); const t = mealTone(k);
      return `<a href="${rr ? '#/r/' + rr.id : '#/plan'}"><div class="k" style="color:${t.ink}">${label}</div><div class="v">${rr ? esc(rr.title) : '<span class="muted">не выбрано</span>'}</div></a>`;
    }).join('')}</div>
    <div class="sec-head"><h2>Хочу попробовать${tryRecipes().length ? ' · ' + tryRecipes().length : ''}</h2><a href="#/try">${tryRecipes().length ? 'Все' : ''}</a></div>
    ${tryRecipes().length ? `<div class="recent">${tryRecipes().slice(0, 8).map(card).join('')}<button class="card try-add-tile" data-act="try-add">${icon('plus', 24)}<span>Добавить</span></button></div>`
      : `<button class="try-empty" data-act="try-add">${icon('bookmark', 22)}<span><b>Увидела рецепт в рилсе?</b><br><span class="small muted">Сохрани ссылку сюда, приготовь, а если понравится — перенеси в книгу.</span></span></button>`}
    <div class="row"><a class="btn" style="flex:1" href="#/fridge">${icon('fridge', 16)}Из холодильника</a><button class="btn" style="flex:1" data-act="paste">${icon('paste', 16)}Вставить рецепт</button></div>
    ${recent.length ? `<div class="sec-head"><h2>Недавние</h2><a href="#/recipes">Все ${all.length}</a></div><div class="recent">${recent.map(card).join('')}</div>` : ''}
  </div>`;
}

// ---------- Library ----------
function filteredRecipes(params) {
  let list = bookRecipes();
  const cat = params.get('cat');
  if (cat) list = list.filter((r) => r.categories.includes(cat));
  if (params.get('fav')) list = list.filter((r) => r.favorite);
  const q = words(ui.q);
  if (q.length) {
    list = list.filter((r) => {
      const hay = words([r.title, r.notes, ...r.ingredients.map((i) => i.name), ...r.tags, ...r.groups].join(' '));
      return q.every((w) => hay.some((h) => h.startsWith(w)));
    });
  }
  if (ui.inc.size) list = list.filter((r) => [...ui.inc].every((g) => r.groups.includes(g)));
  if (ui.exc.size) list = list.filter((r) => ![...ui.exc].some((g) => r.groups.includes(g)));
  if (ui.tags.size) list = list.filter((r) => [...ui.tags].every((t) => r.tags.includes(t) || (t === 'Быстро' && r.time && r.time <= 30)));
  const s = ui.sort;
  list.sort((x, y) =>
    s === 'name' ? x.title.localeCompare(y.title, 'ru') :
      s === 'cooked' ? (y.cooked || 0) - (x.cooked || 0) :
        s === 'time' ? (x.time || 9999) - (y.time || 9999) :
          s === 'rating' ? (y.rating || 0) - (x.rating || 0) :
            (y.createdAt || '').localeCompare(x.createdAt || ''));
  return list;
}

function libraryTitle(params) {
  const cat = categoryById(params.get('cat'));
  if (cat) return cat.name;
  if (params.get('fav')) return 'Избранное';
  return 'Все рецепты';
}

function viewLibrary(params) {
  const groups = state.meta.groups.items, tags = state.meta.tags.items;
  const nFilters = ui.inc.size + ui.exc.size + ui.tags.size;
  const groupChip = (g) => `<button class="chip${ui.inc.has(g) ? ' on' : ui.exc.has(g) ? ' ex' : ''}" data-act="group" data-v="${esc(g)}">${ui.exc.has(g) ? 'без ' : ''}${esc(g)}</button>`;
  const cat = params.get('cat');
  return `<div class="page">
    <div class="seg mob-only"><a class="on" href="#/recipes">По фильтрам</a><a href="#/fridge">Из холодильника</a><a href="#/random">Случайно</a></div>
    <div class="head">
      <div class="title"><h1>${esc(libraryTitle(params))}</h1><p id="lib-count"></p></div>
      <button class="btn desk-only" data-act="paste">${icon('paste', 16)}Вставить текст рецепта</button>
      <a class="btn btn-primary desk-only" href="#/new${cat ? '?cat=' + cat : ''}">${icon('plus', 16, 'stroke-width="2.5"')}Новый рецепт</a>
    </div>
    <label class="search mob-only">${icon('search')}<input type="search" placeholder="Рецепт или ингредиент" value="${esc(ui.q)}" data-act-input="lib-search" enterkeyhint="search"></label>
    <div class="chips scroll mob-only">
      <a class="chip${!cat && !params.get('fav') ? ' on' : ''}" href="#/recipes">Все</a>
      <a class="chip${params.get('fav') ? ' on' : ''}" href="#/recipes?fav=1">${icon('heart', 14)}Избранное</a>
      ${categories().map((c) => `<a class="chip${cat === c.id ? ' on' : ''}" href="#/recipes?cat=${c.id}"><span class="dot" style="background:${c.color}"></span>${esc(c.name)}</a>`).join('')}
    </div>
    <button class="btn mob-only" data-act="toggle-filters" style="justify-content:space-between">${icon('filter', 16)}<span style="flex:1;text-align:left">Фильтры${nFilters ? ' · ' + nFilters : ''}</span>${icon(ui.showFilters ? 'up' : 'down', 16)}</button>
    <section class="filters${ui.showFilters ? '' : ' mob-collapsed'}" id="filters">
      <div class="filter-row"><span class="filter-label">Главный ингредиент</span><div class="chips">${groups.map(groupChip).join('')}</div></div>
      <div class="filter-row"><span class="filter-label">Особое</span><div class="chips">${tags.map((t) => `<button class="chip${ui.tags.has(t) ? ' on' : ''}" data-act="tag" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>
      <div class="filter-row"><span class="filter-label">Сортировка</span><div class="row">
        <select class="select" data-act-change="sort">${[['new', 'Сначала новые'], ['name', 'По названию'], ['cooked', 'Часто готовлю'], ['rating', 'По оценке'], ['time', 'Быстрые сначала']].map(([v, l]) => `<option value="${v}"${ui.sort === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
        <span class="hint">Нажми на ингредиент один раз — «с ним», второй раз — «без него».</span>
        ${nFilters ? `<button class="btn btn-ghost" data-act="clear-filters">Сбросить фильтры</button>` : ''}
      </div></div>
    </section>
    <div id="lib-results"></div>
  </div>`;
}

function renderLibraryResults() {
  const box = $('#lib-results');
  if (!box) return;
  const params = route().params;
  const list = filteredRecipes(params);
  const any = ui.q || ui.inc.size || ui.exc.size || ui.tags.size;
  const total = bookRecipes().length;
  const parts = [...ui.inc, ...[...ui.exc].map((g) => 'без ' + g.toLowerCase()), ...ui.tags];
  $('#lib-count').textContent = (any ? 'Найдено: ' : '') + recipesWord(list.length) + (parts.length ? ' · ' + parts.join(' + ') : '');
  if (!list.length) {
    box.innerHTML = total
      ? `<div class="empty"><h2>Таких рецептов пока нет</h2><p>Убери один из фильтров или добавь новый рецепт.</p><button class="btn" data-act="clear-filters">Сбросить фильтры</button></div>`
      : `<div class="empty"><h2>Здесь будут твои рецепты</h2><p>Добавь первый рецепт вручную или вставь текст рецепта с сайта — ингредиенты и шаги разложатся сами.</p>
        <div class="row" style="justify-content:center"><a class="btn btn-primary" href="#/new">${icon('plus', 16)}Новый рецепт</a><button class="btn" data-act="paste">${icon('paste', 16)}Вставить текст</button></div></div>`;
  } else box.innerHTML = `<div class="grid">${list.map(card).join('')}</div>`;
  hydratePhotos(box);
}

// ---------- Recipe ----------
function ingAmount(i, f) {
  if (i.qty != null && !isNaN(i.qty)) return fmtNum(i.qty * f) + (i.unit ? ' ' + i.unit : '');
  return i.toTaste ? 'по вкусу' : '';
}
function ingName(i) { return i.name + (i.extra ? ' ' + i.extra.replace(/^[,\s]+/, ', ') : ''); }

function stepHtml(step, title) {
  return stepPieces(step).map((p) => p.timer
    ? `<button class="timer-chip" data-act="timer" data-sec="${p.timer}" data-label="${esc(title)}">${icon('timer', 14)}${esc(p.label)}</button>`
    : esc(p.text)).join('');
}

function viewRecipe(id) {
  const r = getRecipe(id);
  if (!r) return `<div class="page"><div class="empty"><h2>Рецепт не найден</h2><p>Возможно, он был удалён.</p><a class="btn" href="#/recipes">Все рецепты</a></div></div>`;
  const t = recipeTone(r);
  const s = ui.servings[id] || r.servings || 2;
  const f = s / (r.servings || 2);
  const checked = ui.checked[id] || new Set();
  const cats = r.categories.map(categoryById).filter(Boolean);
  const trying = isTry(r);
  const src = sourceLabel(r.source);
  const banner = trying ? `<div class="try-banner">
      <div class="try-banner-text">${icon('bookmark', 20)}<div><b>Ещё не пробовала</b><div class="small">Сохранено ${fmtDate(r.createdAt)}${src ? ' · ' + esc(src) : ''}. Приготовь и реши, оставлять ли в книге.</div></div></div>
      <div class="row">${r.source ? `<a class="btn" href="${esc(r.source)}" target="_blank" rel="noopener">${icon('external', 16)}Смотреть${src ? ' в ' + esc(src) : ''}</a>` : ''}
      <button class="btn btn-primary" data-act="try-like" data-id="${id}">${icon('thumbUp', 16)}Понравилось — в книгу</button>
      <button class="btn" data-act="try-dislike" data-id="${id}">${icon('thumbDown', 16)}Не понравилось</button></div></div>` : '';
  return `<div class="page">
    <div class="row desk-only">
      ${trying ? `<a href="#/try" class="back">${icon('left', 16)}Хочу попробовать</a>` : `<a href="#/recipes${cats[0] ? '?cat=' + cats[0].id : ''}" class="back">${icon('left', 16)}${cats[0] ? esc(cats[0].name) : 'Все рецепты'}</a>`}
      <span class="spacer"></span>
      <button class="icon-btn" data-act="fav" data-id="${id}" aria-label="${r.favorite ? 'Убрать из избранного' : 'В избранное'}" style="color:var(--accent)">${icon(r.favorite ? 'heartFill' : 'heart')}</button>
      <button class="btn" data-act="plan-add" data-id="${id}">${icon('calendar', 16)}В план</button>
      <a class="btn" href="#/r/${id}/edit">${icon('pencil', 16)}Изменить</a>
      <a class="btn btn-primary" href="#/cook/${id}">${icon('play', 16)}Начать готовить</a>
    </div>
    <div class="desk-only">${banner}</div>
    <div class="r-hero">
      <div class="r-photo" style="background:${t.bg};color:${t.ink}">
        <div class="r-top"><a href="#/" data-act="back" class="icon-btn" aria-label="Назад">${icon('left', 20)}</a>
          <span class="row" style="gap:8px"><a href="#/r/${id}/edit" class="icon-btn" aria-label="Изменить">${icon('pencil', 18)}</a><button class="icon-btn" data-act="fav" data-id="${id}" aria-label="Избранное" style="color:#B8442A">${icon(r.favorite ? 'heartFill' : 'heart', 18)}</button></span></div>
        ${r.photo ? `<img data-photo="${id}" alt="${esc(r.title)}">` : `<div class="photo-ph">${icon('bowl', 64, 'stroke-width="1.2"')}</div>`}
      </div>
      <div class="r-info">
        <div class="chips">${cats.map((c) => { const ct = tone(c.color); return `<a class="pill" href="#/recipes?cat=${c.id}" style="background:${ct.bg};color:${ct.ink};text-decoration:none">${esc(c.name)}</a>`; }).join('')}
          ${r.groups.map((g) => `<span class="pill" style="background:var(--surface-2);color:var(--ink)">${esc(g)}</span>`).join('')}
          ${r.tags.map((g) => `<span class="pill" style="background:var(--ok-tint);color:var(--ok-ink)">${esc(g)}</span>`).join('')}</div>
        <h1>${esc(r.title)}</h1>
        <div class="stats">
          <div class="stat"><div class="k">Время</div><div class="v">${r.time ? fmtTime(r.time) : '—'}</div></div>
          <div class="stat"><div class="k">Сложность</div><div class="v">${esc(r.difficulty || '—')}</div></div>
          <div class="stat"><div class="k">Готовила</div><div class="v">${r.cooked ? r.cooked + ' ' + plural(r.cooked, ['раз', 'раза', 'раз']) : 'ещё нет'}</div></div>
          <div class="stat"><div class="k">Оценка</div><div class="stars">${[1, 2, 3, 4, 5].map((n) => `<button class="${n <= (r.rating || 0) ? 'on' : ''}" data-act="rate" data-id="${id}" data-n="${n}" aria-label="${n} из 5">★</button>`).join('')}</div></div>
        </div>
        ${r.source && !trying ? `<div class="small"><a href="${esc(r.source)}" target="_blank" rel="noopener">Источник рецепта${src ? ' · ' + esc(src) : ''} ↗</a></div>` : ''}
        <div class="mob-only">${banner}</div>
      </div>
    </div>
    <div class="r-body">
      <section class="panel ings">
        <div class="row" style="justify-content:space-between;flex-wrap:nowrap">
          <h2>Ингредиенты</h2>
          <div class="stepper"><button data-act="serv" data-id="${id}" data-d="-1" aria-label="Меньше порций">−</button><span>${s} ${plural(s, ['порция', 'порции', 'порций'])}</span><button data-act="serv" data-id="${id}" data-d="1" aria-label="Больше порций">+</button></div>
        </div>
        <div>${!r.ingredients.length && trying ? `<p class="muted small" style="margin:0">Ингредиентов пока нет — можно дописать, нажав «Изменить».</p>` : ''}${r.ingredients.length ? r.ingredients.map((i, k) => `<button class="ing${checked.has(k) ? ' done' : ''}" data-act="ing" data-id="${id}" data-k="${k}"><span class="box">${checked.has(k) ? icon('check', 13, 'stroke-width="3"') : ''}</span><span class="name">${esc(ingName(i))}</span><span class="amt">${esc(ingAmount(i, f))}</span></button>`).join('') : trying ? '' : '<p class="muted small">Ингредиенты не указаны</p>'}</div>
        ${r.ingredients.length ? `<button class="btn" data-act="to-shop" data-id="${id}">${icon('cart', 16)}В список покупок</button>` : ''}
      </section>
      <section class="steps">
        <h2>Приготовление</h2>
        ${r.steps.length ? r.steps.map((st, k) => `<div class="step"><div class="step-n">${k + 1}</div><p>${stepHtml(st, r.title + ' · шаг ' + (k + 1))}</p></div>`).join('') : '<p class="muted">Шаги не указаны</p>'}
        ${r.notes ? `<div class="note-box"><b>Мои заметки:</b> ${esc(r.notes)}</div>` : ''}
        <div class="row">
          <button class="btn" data-act="cooked" data-id="${id}">${icon('done', 16)}Я это приготовила</button>
          <button class="btn mob-only" data-act="plan-add" data-id="${id}">${icon('calendar', 16)}В план</button>
          <button class="btn mob-only" data-act="share" data-id="${id}">Поделиться текстом</button>
          <button class="btn desk-only" data-act="share" data-id="${id}">Скопировать текст рецепта</button>
        </div>
      </section>
    </div>
    <div class="cook-bar mob-only"><a class="btn btn-primary btn-lg" style="flex:1" href="#/cook/${id}">${icon('play', 16)}Начать готовить</a></div>
    <div class="mob-only" style="height:70px"></div>
  </div>`;
}

function recipeAsText(r) {
  return [r.title, '', 'Ингредиенты:', ...r.ingredients.map((i) => '• ' + ingName(i) + (ingAmount(i, 1) ? ' — ' + ingAmount(i, 1) : '')), '', 'Приготовление:', ...r.steps.map((s, k) => k + 1 + '. ' + s), ...(r.notes ? ['', r.notes] : [])].join('\n');
}

// ---------- Editor ----------
function draftFrom(r) {
  return {
    id: r.id, isNew: !r.createdAt, title: r.title, categories: r.categories.slice(), groups: r.groups.slice(), tags: r.tags.slice(),
    removedGroups: [], time: r.time || '', servings: r.servings || 2, difficulty: r.difficulty || 'Легко', source: r.source || '',
    ingredientsText: r.ingredients.map((i) => i.text).join('\n'), stepsText: r.steps.join('\n'), notes: r.notes || '',
    hasPhoto: !!r.photo, photoBlob: null, photoPreview: null, removePhoto: false, isTry: r.status === 'try'
  };
}

function viewEditor(id) {
  const params = route().params;
  if (!ui.draft || ui.draft.routeKey !== (id || 'new')) {
    let base;
    if (id) { const r = getRecipe(id); if (!r) return viewRecipe(id); base = JSON.parse(JSON.stringify(r)); } else {
      base = newRecipe();
      if (params.get('cat')) base.categories = [params.get('cat')];
      if (params.get('try')) base.status = 'try';
      if (ui.pasted) {
        Object.assign(base, { title: ui.pasted.title, notes: ui.pasted.notes, source: ui.pasted.source || '' });
        base.ingredients = parseIngredients(ui.pasted.ingredientsText);
        base.steps = parseSteps(ui.pasted.stepsText);
        base.groups = detectGroups(base.ingredients, state.meta.groups.items);
        const g = guessTime(base.steps);
        base.time = g >= 10 ? g : 0;
        ui.pasted = null;
      }
    }
    ui.draft = draftFrom(base);
    ui.draft.routeKey = id || 'new';
  }
  const d = ui.draft;
  const photoSrc = d.photoPreview ? `<img src="${d.photoPreview}" alt="">` : d.hasPhoto && !d.removePhoto ? `<img data-photo="${d.id}" alt="">` : '';
  return `<div class="page" style="max-width:1080px">
    <div class="head">
      <div class="title"><a class="back" href="${id ? '#/r/' + id : '#/recipes'}">${icon('left', 16)}${id ? 'К рецепту' : 'Назад'}</a></div>
      ${id ? `<button class="btn btn-danger" data-act="delete-recipe" data-id="${id}">${icon('trash', 16)}Удалить</button>` : `<button class="btn" data-act="paste">${icon('paste', 16)}Вставить текст</button>`}
      <button class="btn btn-primary" data-act="save-recipe">${icon('check', 16)}Сохранить</button>
    </div>
    <div class="form">
      <input class="input title-input" placeholder="Название блюда" value="${esc(d.title)}" data-field="title" aria-label="Название блюда">
      <div class="two-col">
        <div class="form">
          <div class="field"><span class="label">Фото</span>
            <label class="photo-pick">${photoSrc || `<span class="photo-ph">${icon('image', 32)}Нажми, чтобы добавить фото</span>`}<input type="file" accept="image/*" data-act-change="photo" aria-label="Выбрать фото"></label>
            ${photoSrc ? `<button class="btn btn-ghost" data-act="remove-photo" style="align-self:flex-start">Убрать фото</button>` : ''}
          </div>
          <div class="field"><span class="label">Категории</span>
            <div class="chips">${categories().map((c) => `<button class="chip${d.categories.includes(c.id) ? ' on' : ''}" data-act="d-cat" data-v="${c.id}"><span class="dot" style="background:${c.color}"></span>${esc(c.name)}</button>`).join('')}<button class="chip add" data-act="new-category">+ новая</button></div>
          </div>
          <div class="field"><span class="label">Главные ингредиенты <span style="font-weight:500">· определяются сами по списку ингредиентов</span></span>
            <div class="chips" id="d-groups">${groupChipsHtml()}</div>
          </div>
          <div class="field"><span class="label">Статус</span>
            <div class="chips"><button class="chip${d.isTry ? '' : ' on'}" data-act="d-try" data-v="0">${icon('book', 14)}В книге рецептов</button><button class="chip${d.isTry ? ' on' : ''}" data-act="d-try" data-v="1">${icon('bookmark', 14)}Хочу попробовать</button></div>
          </div>
          <div class="field"><span class="label">Особое</span>
            <div class="chips">${state.meta.tags.items.map((t) => `<button class="chip${d.tags.includes(t) ? ' on' : ''}" data-act="d-tag" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>
          </div>
          <div class="form-grid">
            <div class="field"><label for="f-time">Время, мин</label><input id="f-time" class="input" type="number" inputmode="numeric" min="0" value="${esc(d.time)}" data-field="time" placeholder="35"></div>
            <div class="field"><label for="f-serv">Порций</label><input id="f-serv" class="input" type="number" inputmode="numeric" min="1" value="${esc(d.servings)}" data-field="servings"></div>
            <div class="field"><label for="f-diff">Сложность</label><select id="f-diff" class="input" data-field="difficulty">${DIFFICULTY.map((x) => `<option${d.difficulty === x ? ' selected' : ''}>${x}</option>`).join('')}</select></div>
          </div>
        </div>
        <div class="form">
          <div class="field"><label for="f-ing">Ингредиенты — каждый с новой строки</label>
            <textarea id="f-ing" class="textarea" style="min-height:200px" data-field="ingredientsText" placeholder="Филе лосося — 300 г&#10;Рис басмати — 150 г&#10;Соевый соус — 3 ст. л.&#10;Соль по вкусу">${esc(d.ingredientsText)}</textarea>
            <div class="preview-ing" id="ing-preview">${ingPreview()}</div>
          </div>
          <div class="field"><label for="f-steps">Шаги — каждый с новой строки</label>
            <textarea id="f-steps" class="textarea" style="min-height:200px" data-field="stepsText" placeholder="Промыть рис и варить 15 минут.&#10;Обжарить лосось 8 минут…">${esc(d.stepsText)}</textarea>
            <span class="hint">Время в шагах («15 минут», «1 час») станет кнопкой таймера.</span>
          </div>
          <div class="field"><label for="f-notes">Заметки</label><textarea id="f-notes" class="textarea" style="min-height:90px" data-field="notes" placeholder="Что поменять в следующий раз, чем заменить…">${esc(d.notes)}</textarea></div>
          <div class="field"><label for="f-src">Ссылка на источник</label><input id="f-src" class="input" type="url" value="${esc(d.source)}" data-field="source" placeholder="https://…"></div>
        </div>
      </div>
      <button class="btn btn-primary btn-lg" data-act="save-recipe">${icon('check', 16)}Сохранить рецепт</button>
    </div>
  </div>`;
}

function groupChipsHtml() {
  const d = ui.draft;
  return state.meta.groups.items.map((g) => `<button class="chip${d.groups.includes(g) ? ' on' : ''}" data-act="d-group" data-v="${esc(g)}">${esc(g)}</button>`).join('');
}
function ingPreview() {
  const list = parseIngredients(ui.draft.ingredientsText).slice(0, 12);
  if (!list.length) return '';
  return 'Распознано: ' + list.map((i) => `<span><b>${esc(i.name)}</b>${i.qty != null ? ' ' + esc(fmtNum(i.qty) + (i.unit ? ' ' + i.unit : '')) : ''}</span>`).join('');
}

const autoGroups = debounce(() => {
  const d = ui.draft;
  if (!d) return;
  const found = detectGroups(parseIngredients(d.ingredientsText), state.meta.groups.items).filter((g) => !d.removedGroups.includes(g));
  let changed = false;
  for (const g of found) if (!d.groups.includes(g)) { d.groups.push(g); changed = true; }
  if (changed && $('#d-groups')) $('#d-groups').innerHTML = groupChipsHtml();
  if ($('#ing-preview')) $('#ing-preview').innerHTML = ingPreview();
}, 400);

async function saveDraft() {
  const d = ui.draft;
  if (!d.title.trim()) { toast('Напиши название блюда'); $('[data-field="title"]').focus(); return; }
  const existing = getRecipe(d.id);
  const r = existing ? JSON.parse(JSON.stringify(existing)) : newRecipe();
  r.id = d.id;
  Object.assign(r, {
    title: d.title.trim(), categories: d.categories, groups: d.groups, tags: d.tags, difficulty: d.difficulty,
    servings: Math.max(1, parseInt(d.servings, 10) || 2), source: d.source.trim(), notes: d.notes.trim(),
    ingredients: parseIngredients(d.ingredientsText), steps: parseSteps(d.stepsText)
  });
  r.time = parseInt(d.time, 10) || 0;
  if (d.isTry) r.status = 'try'; else delete r.status;
  if (d.photoBlob) { await setPhoto(r.id, d.photoBlob); r.photo = now(); }
  else if (d.removePhoto && r.photo) { await setPhoto(r.id, null); r.photo = null; }
  await saveRecipe(r);
  ui.draft = null;
  toast(existing ? 'Рецепт сохранён' : 'Рецепт добавлен');
  go('#/r/' + r.id);
}

// ---------- Cook mode ----------
let wakeLock = null;
async function requestWake() {
  try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { wakeLock = null; }
}
function cookOpened() { if (!wakeLock) requestWake(); }
function cookClosed() { if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; } }

function viewCook(id) {
  const r = getRecipe(id);
  if (!r || !r.steps.length) return `<div class="cook"><div class="cook-in"><a href="#/r/${id}">✕ Закрыть</a><div class="text">В этом рецепте нет шагов.</div></div></div>`;
  if (ui.cookFor !== id) { ui.cookFor = id; ui.cookStep = 0; }
  const i = Math.min(ui.cookStep, r.steps.length - 1);
  const step = r.steps[i];
  const f = (ui.servings[id] || r.servings || 2) / (r.servings || 2);
  const need = ingredientsInStep(step, r.ingredients);
  const last = i === r.steps.length - 1;
  return `<div class="cook" id="cook">
    <div class="cook-in">
      <div class="row" style="justify-content:space-between"><a href="#/r/${id}">✕ Закрыть</a><span class="badge-dim">${'wakeLock' in navigator ? 'Экран не погаснет' : esc(r.title)}</span></div>
      <div class="bars">${r.steps.map((_, k) => `<span class="${k <= i ? 'on' : ''}"></span>`).join('')}</div>
      <div style="font-size:14px;color:#BDB3A9;font-weight:600">Шаг ${i + 1} из ${r.steps.length}</div>
      <div class="text">${stepHtml(step, r.title + ' · шаг ' + (i + 1))}</div>
      ${need.length ? `<div class="box2"><div class="label">Для этого шага</div><div style="font-size:17px;line-height:1.7">${need.map((x) => esc(ingName(x)) + (ingAmount(x, f) ? ' — <b>' + esc(ingAmount(x, f)) + '</b>' : '')).join('<br>')}</div></div>` : ''}
      ${last && r.notes ? `<div class="box2"><div class="label">Заметки</div><div style="font-size:16px;line-height:1.6;white-space:pre-line">${esc(r.notes)}</div></div>` : ''}
      <div class="cook-nav">
        <button class="prev" data-act="cook-prev">Назад</button>
        <button class="next" data-act="${last ? 'cook-finish' : 'cook-next'}" data-id="${id}">${last ? 'Готово!' : 'Дальше'}</button>
      </div>
    </div>
  </div>`;
}
function cookMove(d) {
  const r = getRecipe(ui.cookFor);
  if (!r) return;
  ui.cookStep = Math.max(0, Math.min(r.steps.length - 1, ui.cookStep + d));
  render({ keepScroll: true });
}

// ---------- Timers ----------
const timers = [];
let audioCtx = null;
function unlockAudio() {
  try { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) { /* ignore */ }
}
function beep() {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime;
  for (let k = 0; k < 3; k++) {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
    g.gain.setValueAtTime(0.0001, t0 + k * 0.5);
    g.gain.exponentialRampToValueAtTime(0.4, t0 + k * 0.5 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + k * 0.5 + 0.35);
    o.start(t0 + k * 0.5); o.stop(t0 + k * 0.5 + 0.4);
  }
}
function startTimer(sec, label) {
  unlockAudio();
  timers.push({ id: uid(), label, end: Date.now() + sec * 1000, done: false });
  toast('Таймер запущен: ' + fmtClock(sec));
  renderTimers();
}
const fmtClock = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
function renderTimers() {
  const box = $('#timers');
  for (const t of timers) {
    if (!t.done && t.end <= Date.now()) {
      t.done = true; beep();
      if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
      toast('Время вышло: ' + t.label, 5000);
    }
  }
  box.innerHTML = timers.map((t) => `<div class="timer${t.done ? ' done' : ''}">${icon('timer', 20)}<div style="flex:1;min-width:0"><div class="t">${t.done ? 'Готово!' : fmtClock((t.end - Date.now()) / 1000)}</div><div class="l">${esc(t.label)}</div></div>
    ${t.done ? '' : `<button data-act="timer-add" data-id="${t.id}">+1 мин</button>`}<button data-act="timer-stop" data-id="${t.id}" aria-label="Убрать таймер">✕</button></div>`).join('');
}
setInterval(() => { if (timers.length) renderTimers(); }, 1000);

// ---------- Fridge ----------
function fridgeProducts() {
  const count = new Map();
  for (const r of bookRecipes()) for (const i of r.ingredients) {
    if (isPantry(i.name)) continue;
    const n = baseName(i.name);
    if (n.length < 2) continue;
    count.set(n, (count.get(n) || 0) + 1);
  }
  for (const h of ui.have) if (!count.has(h)) count.set(h, 0);
  return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ru')).slice(0, 60).map((x) => x[0]);
}
function sameProduct(a, b) {
  const wa = words(a), wb = words(b);
  if (!wa.length || !wb.length) return false;
  return wa[0].slice(0, 5) === wb[0].slice(0, 5);
}
function viewFridge() {
  const products = fridgeProducts();
  const have = [...ui.have];
  const results = bookRecipes().map((r) => {
    const need = r.ingredients.filter((i) => !isPantry(i.name));
    const miss = need.filter((i) => !have.some((h) => sameProduct(h, baseName(i.name))));
    return { r, total: need.length, got: need.length - miss.length, miss };
  }).filter((x) => x.total && x.got > 0).sort((a, b) => a.miss.length - b.miss.length || b.got - a.got);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  return `<div class="page">
    <div class="seg mob-only"><a href="#/recipes">По фильтрам</a><a class="on" href="#/fridge">Из холодильника</a><a href="#/random">Случайно</a></div>
    <div class="head"><div class="title"><h1>Что есть в холодильнике</h1><p>Отметь продукты, которые есть дома, — покажу, что можно приготовить. Соль, сахар, масло и специи считаются, что есть всегда.</p></div>
      ${have.length ? `<button class="btn" data-act="fridge-clear">Снять все отметки</button>` : ''}</div>
    <div class="filters">
      ${products.length ? `<div class="chips">${products.map((p) => `<button class="chip${ui.have.has(p) ? ' have' : ''}" data-act="have" data-v="${esc(p)}">${ui.have.has(p) ? icon('check', 13, 'stroke-width="3"') : ''}${esc(cap(p))}</button>`).join('')}</div>` : '<p class="muted small" style="margin:0">Список продуктов появится, когда ты добавишь рецепты.</p>'}
      <form class="row" data-form="have-add"><input class="input" style="flex:1;min-width:160px" name="p" placeholder="Добавить продукт, например «кабачок»"><button class="btn">Добавить</button></form>
    </div>
    <div class="sec-head"><h2>Можно приготовить</h2><span class="small muted">${results.length ? results.length + ' ' + plural(results.length, ['вариант', 'варианта', 'вариантов']) : ''}</span></div>
    ${!have.length ? `<div class="empty"><h2>Отметь хотя бы один продукт</h2></div>` : !results.length ? `<div class="empty"><h2>Ничего не нашлось</h2><p>Попробуй отметить ещё продукты.</p></div>` :
      `<div class="matches">${results.slice(0, 30).map((x) => { const full = !x.miss.length; return `<a class="match" href="#/r/${x.r.id}"><div class="ring${full ? ' full' : ''}">${x.got}/${x.total}</div><div style="flex:1;min-width:0"><div style="font-weight:700">${esc(x.r.title)}</div><div class="small ${full ? 'ok-text' : 'muted'}">${full ? 'Всё есть, можно готовить' : 'Не хватает: ' + esc(x.miss.map((i) => baseName(i.name)).join(', '))}</div></div></a>`; }).join('')}</div>`}
  </div>`;
}

// ---------- Random ----------
function viewRandom() {
  if (!ui.randomId || !getRecipe(ui.randomId) || (ui.randomCat && !getRecipe(ui.randomId).categories.includes(ui.randomCat))) {
    const p = pickRandom(ui.randomCat); ui.randomId = p ? p.id : null;
  }
  const r = getRecipe(ui.randomId);
  const t = r ? recipeTone(r) : tone();
  return `<div class="page" style="max-width:760px">
    <div class="seg mob-only"><a href="#/recipes">По фильтрам</a><a href="#/fridge">Из холодильника</a><a class="on" href="#/random">Случайно</a></div>
    <div class="head"><div class="title"><h1>Что приготовить?</h1><p>Выбери категорию и крути, пока не захочется.</p></div></div>
    <div class="chips"><button class="chip${!ui.randomCat ? ' on' : ''}" data-act="random-cat" data-v="">Любое</button>${categories().map((c) => `<button class="chip${ui.randomCat === c.id ? ' on' : ''}" data-act="random-cat" data-v="${c.id}"><span class="dot" style="background:${c.color}"></span>${esc(c.name)}</button>`).join('')}</div>
    ${r ? `<div class="roulette" id="roulette">
      <div class="ph" style="background:${t.bg};color:${t.ink}">${r.photo ? `<img data-photo="${r.id}" alt="">` : icon('bowl', 56, 'stroke-width="1.3"')}</div>
      <div class="name" id="roulette-name">${esc(r.title)}</div>
      <div class="small" style="opacity:.8">${esc([(categoryById(r.categories[0]) || {}).name, r.time ? fmtTime(r.time) : '', cookedText(r)].filter(Boolean).join(' · '))}</div>
      <div class="row" style="justify-content:center"><button class="btn btn-primary btn-lg" data-act="spin">${icon('dice', 18)}Крутить ещё</button><a class="btn btn-lg" href="#/r/${r.id}" style="background:var(--on-dark);color:var(--dark);border-color:var(--on-dark)">Открыть рецепт</a></div>
    </div>` : `<div class="empty"><h2>В этой категории пока нет рецептов</h2></div>`}
  </div>`;
}
function spin() {
  const list = bookRecipes().filter((r) => !ui.randomCat || r.categories.includes(ui.randomCat));
  if (list.length < 2) { render({ keepScroll: true }); return; }
  const box = $('#roulette'), name = $('#roulette-name');
  box.classList.add('spin');
  let n = 0;
  const seq = shuffle(list);
  const tick = () => {
    name.textContent = seq[n % seq.length].title;
    n++;
    if (n < 14) setTimeout(tick, 50 + n * 12);
    else { box.classList.remove('spin'); const p = pickRandom(ui.randomCat); ui.randomId = p.id; render({ keepScroll: true }); }
  };
  tick();
}

// ---------- Plan ----------
function weekDays() {
  const start = addDays(mondayOf(new Date()), ui.weekOffset * 7);
  return Array.from({ length: 7 }, (_, k) => addDays(start, k));
}
const planDay = (key) => state.meta.plan.days[key] || { b: [], l: [], d: [] };
function setPlanDay(key, val) {
  const empty = !val.b.length && !val.l.length && !val.d.length;
  if (empty) delete state.meta.plan.days[key]; else state.meta.plan.days[key] = val;
}

function viewPlan() {
  const days = weekDays();
  const todayKey = dayKey(new Date());
  const rangeText = `${days[0].getDate()} ${days[0].getMonth() !== days[6].getMonth() ? MONTHS[days[0].getMonth()] : ''} – ${days[6].getDate()} ${MONTHS[days[6].getMonth()]}`.replace(/\s+/g, ' ');
  let count = 0, lent = 0;
  for (const d of days) {
    const p = planDay(dayKey(d));
    const ids = [...p.b, ...p.l, ...p.d].filter(getRecipe);
    count += ids.length;
    if (ids.length && ids.every((id) => getRecipe(id).tags.includes('Постное'))) lent++;
  }
  const item = (id, key, meal, k) => {
    const r = getRecipe(id); if (!r) return '';
    const t = mealTone(meal);
    return `<div class="pitem" draggable="true" data-drag="${key}|${meal}|${k}" style="background:${t.bg};color:${t.ink}"><a href="#/r/${id}">${esc(r.title)}</a><button data-act="plan-remove" data-key="${key}" data-meal="${meal}" data-k="${k}" aria-label="Убрать">✕</button></div>`;
  };
  return `<div class="page" style="max-width:1400px">
    <div class="head">
      <div class="title"><h1>План на неделю</h1><p>Нажми «+», чтобы выбрать блюдо. На компьютере блюда можно перетаскивать между днями.</p></div>
      <div class="row" style="flex-wrap:nowrap"><button class="icon-btn" data-act="week" data-d="-1" aria-label="Прошлая неделя">${icon('left')}</button>
        <button class="btn" data-act="week" data-d="0" style="min-width:150px">${ui.weekOffset ? esc(rangeText) : 'Эта неделя'}</button>
        <button class="icon-btn" data-act="week" data-d="1" aria-label="Следующая неделя">${icon('right')}</button></div>
    </div>
    <div class="row"><button class="btn" data-act="plan-auto">${icon('dice', 16)}Заполнить пустые</button><button class="btn" data-act="plan-shop">${icon('cart', 16)}Собрать список покупок</button>${count ? `<button class="btn btn-ghost" data-act="plan-clear">Очистить неделю</button>` : ''}</div>
    <div class="plan-wrap desk-only"><div class="plan">
      <div></div>${days.map((d) => `<div class="dayh${dayKey(d) === todayKey ? ' today' : ''}">${WEEKDAYS[(d.getDay() + 6) % 7]} ${d.getDate()}${dayKey(d) === todayKey ? ' · сегодня' : ''}</div>`).join('')}
      ${MEALS.map(([m, label]) => `<div class="mealh" style="color:${mealTone(m).ink}">${label}</div>${days.map((d) => { const key = dayKey(d); const p = planDay(key); return `<div class="cell" data-drop="${key}|${m}">${(p[m] || []).map((id, k) => item(id, key, m, k)).join('')}<button class="add" data-act="plan-pick" data-key="${key}" data-meal="${m}" aria-label="Добавить блюдо">+</button></div>`; }).join('')}`).join('')}
    </div></div>
    <div class="plan-days mob-only">${days.map((d) => { const key = dayKey(d); const p = planDay(key); return `<div class="pday${key === todayKey ? ' today' : ''}"><h3>${WEEKDAYS_FULL[(d.getDay() + 6) % 7]}, ${d.getDate()} ${MONTHS[d.getMonth()]}${key === todayKey ? ' · сегодня' : ''}</h3>
      ${MEALS.map(([m, label]) => `<div class="pmeal"><span class="k" style="color:${mealTone(m).ink}">${label}</span><div class="v">${(p[m] || []).map((id, k) => item(id, key, m, k)).join('')}<button class="add-sm" data-act="plan-pick" data-key="${key}" data-meal="${m}">+</button></div></div>`).join('')}</div>`; }).join('')}</div>
    <div class="metric-row">
      <div class="metric"><div class="k">Запланировано</div><div class="v">${count} ${plural(count, ['блюдо', 'блюда', 'блюд'])}</div></div>
      <div class="metric"><div class="k">Постных дней</div><div class="v">${lent} из 7</div></div>
      <div class="metric"><div class="k">Всего рецептов в книге</div><div class="v">${bookRecipes().length}</div></div>
    </div>
  </div>`;
}

function openPlanPicker(key, meal) {
  const mealCat = { b: 'breakfast', l: 'lunch', d: 'dinner' }[meal];
  const hasCat = liveRecipes().some((r) => r.categories.includes(mealCat));
  let q = '', onlyCat = hasCat;
  const list = () => {
    let l = liveRecipes();
    if (onlyCat) l = l.filter((r) => r.categories.includes(mealCat));
    const w = words(q);
    if (w.length) l = l.filter((r) => { const h = words(r.title + ' ' + r.ingredients.map((i) => i.name).join(' ')); return w.every((x) => h.some((y) => y.startsWith(x))); });
    return l.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
  };
  const body = () => { const l = list(); return l.length ? l.map((r) => `<button class="pick" data-act="plan-choose" data-id="${r.id}">${thumbMini(r)}<span style="flex:1">${esc(r.title)}${isTry(r) ? ' <span class="pill" style="background:var(--accent-tint);color:var(--accent-ink)">попробовать</span>' : ''}</span><span class="small muted">${r.time ? fmtTime(r.time) : ''}</span></button>`).join('') : '<p class="muted">Ничего не найдено</p>'; };
  const d = new Date(key + 'T12:00');
  openModal(`<div class="modal-h"><h2>${MEALS.find((x) => x[0] === meal)[1]}, ${d.getDate()} ${MONTHS[d.getMonth()]}</h2><button class="icon-btn plain" data-act="modal-close" aria-label="Закрыть">${icon('x')}</button></div>
    <div class="modal-b"><label class="search">${icon('search')}<input type="search" placeholder="Найти рецепт" id="pick-q"></label>
    ${hasCat ? `<label class="row small" style="gap:8px"><input type="checkbox" id="pick-cat" checked> Только «${esc((categoryById(mealCat) || {}).name || '')}»</label>` : ''}
    <div id="pick-list">${body()}</div></div>`);
  hydratePhotos($('#pick-list'));
  ui.pickTarget = { key, meal };
  $('#pick-q').addEventListener('input', (e) => { q = e.target.value; $('#pick-list').innerHTML = body(); hydratePhotos($('#pick-list')); });
  const cb = $('#pick-cat');
  if (cb) cb.addEventListener('change', (e) => { onlyCat = e.target.checked; $('#pick-list').innerHTML = body(); hydratePhotos($('#pick-list')); });
}

function openPlanAdd(id) {
  const days = Array.from({ length: 14 }, (_, k) => addDays(new Date(), k));
  ui.planAdd = { id, key: dayKey(days[0]), meal: 'd' };
  const r = getRecipe(id);
  if (r.categories.includes('breakfast')) ui.planAdd.meal = 'b'; else if (r.categories.includes('lunch') || r.categories.includes('soups')) ui.planAdd.meal = 'l';
  const draw = () => `<div class="modal-h"><h2>Добавить в план</h2><button class="icon-btn plain" data-act="modal-close" aria-label="Закрыть">${icon('x')}</button></div>
    <div class="modal-b"><div class="small muted">${esc(r.title)}</div>
    <div class="seg">${MEALS.map(([m, l]) => `<button class="${ui.planAdd.meal === m ? 'on' : ''}" data-act="pa-meal" data-v="${m}">${l}</button>`).join('')}</div>
    <div class="chips">${days.map((d, k) => `<button class="chip${ui.planAdd.key === dayKey(d) ? ' on' : ''}" data-act="pa-day" data-v="${dayKey(d)}">${k === 0 ? 'Сегодня' : k === 1 ? 'Завтра' : WEEKDAYS[(d.getDay() + 6) % 7] + ' ' + d.getDate()}</button>`).join('')}</div></div>
    <div class="modal-f"><button class="btn" data-act="modal-close">Отмена</button><button class="btn btn-primary" data-act="pa-save">Добавить</button></div>`;
  openModal(draw());
  ui.planAddDraw = () => { $('.modal').innerHTML = draw(); };
}

async function buildShoppingFromPlan() {
  const days = weekDays();
  const agg = new Map();
  for (const d of days) {
    const p = planDay(dayKey(d));
    for (const id of [...p.b, ...p.l, ...p.d]) {
      const r = getRecipe(id); if (!r) continue;
      for (const i of r.ingredients) addAgg(agg, i, 1, r.title);
    }
  }
  if (!agg.size) { toast('В плане на эту неделю пока нет блюд'); return; }
  const items = state.meta.shopping.items.filter((x) => x.from !== 'plan' || x.done);
  mergeIntoShopping(items, [...agg.values()].map((x) => ({ ...x, from: 'plan' })));
  state.meta.shopping.items = items;
  await saveMeta('shopping', { silent: true });
  toast('Список покупок собран: ' + agg.size + ' ' + plural(agg.size, ['продукт', 'продукта', 'продуктов']));
  go('#/shop');
}
function addAgg(agg, i, f, from) {
  if (isPantry(i.name) && !(i.qty != null)) return;
  if (/^(вода|соль)$/.test(baseName(i.name))) return;
  const key = baseName(i.name) + '|' + (i.unit || '');
  const cur = agg.get(key);
  const qty = i.qty != null ? i.qty * f : null;
  if (cur) { if (qty != null) cur.qty = (cur.qty || 0) + qty; if (!cur.recipes.includes(from)) cur.recipes.push(from); }
  else agg.set(key, { id: uid(), name: baseName(i.name), qty, unit: i.unit || '', section: sectionOf(i.name), done: false, recipes: [from] });
}
function mergeIntoShopping(items, add) {
  for (const a of add) {
    const same = items.find((x) => !x.done && x.name === a.name && (x.unit || '') === (a.unit || ''));
    if (same) { if (a.qty != null) same.qty = (same.qty || 0) + a.qty; same.recipes = [...new Set([...(same.recipes || []), ...(a.recipes || [])])]; }
    else items.push(a);
  }
}

// ---------- Shopping ----------
function viewShop() {
  const items = state.meta.shopping.items;
  const left = items.filter((i) => !i.done).length;
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const secs = SECTIONS.map((s) => [s, items.filter((i) => (i.section || 'Другое') === s)]).filter((x) => x[1].length);
  return `<div class="page" style="max-width:760px">
    <div class="head"><div class="title"><h1>Список покупок</h1><p>${items.length ? 'Осталось купить: ' + left : 'Добавляй продукты из рецептов или собери список из плана на неделю.'}</p></div>
      <button class="btn" data-act="plan-shop">${icon('calendar', 16)}Из плана недели</button></div>
    <form class="row" data-form="shop-add"><input class="input" style="flex:1;min-width:180px" name="t" placeholder="Добавить: молоко 1 л" autocomplete="off"><button class="btn btn-primary">Добавить</button></form>
    ${items.length ? `<div class="card-sec" style="gap:0">${secs.map(([s, list]) => `<div class="shop-sec"><h3>${esc(s)}</h3>${list.sort((a, b) => a.done - b.done).map((i) => `<div class="sitem${i.done ? ' done' : ''}">
      <button class="name" data-act="shop-toggle" data-id="${i.id}"><span class="circle">${i.done ? icon('check', 13, 'stroke-width="3"') : ''}</span><span>${esc(cap(i.name))}${i.recipes && i.recipes.length ? `<span class="small muted" style="display:block;text-decoration:none">${esc(i.recipes.slice(0, 2).join(', '))}${i.recipes.length > 2 ? ' и ещё ' + (i.recipes.length - 2) : ''}</span>` : ''}</span></button>
      <span class="qty">${i.qty != null ? esc(fmtNum(i.qty) + (i.unit ? ' ' + i.unit : '')) : ''}</span>
      <button class="icon-btn plain" data-act="shop-del" data-id="${i.id}" aria-label="Удалить">${icon('x', 16)}</button></div>`).join('')}</div>`).join('')}</div>
      <div class="row">${items.some((i) => i.done) ? `<button class="btn" data-act="shop-clear-done">Убрать купленное</button>` : ''}<button class="btn btn-ghost" data-act="shop-clear">Очистить список</button><button class="btn btn-ghost" data-act="shop-copy">Скопировать списком</button></div>`
      : `<div class="empty"><h2>Список пуст</h2><p>Открой рецепт и нажми «В список покупок» или собери список из плана недели.</p></div>`}
  </div>`;
}

// ---------- Categories ----------
function viewCategories() {
  const cats = categories();
  const all = bookRecipes();
  return `<div class="page" style="max-width:760px">
    <div class="head"><div class="title"><a class="back" href="#/" data-act="back">${icon('left', 16)}Назад</a><h1 style="margin-top:6px">Категории</h1><p>Переименуй, поменяй цвет и порядок стрелками. Рецепты из удалённой категории останутся в книге.</p></div>
      <button class="btn btn-primary" data-act="new-category">${icon('plus', 16)}Новая категория</button></div>
    <div class="list">${cats.map((c, k) => `<div class="li">
      <button class="color-dot-btn" style="background:${c.color}" data-act="cat-color" data-id="${c.id}" aria-label="Цвет категории ${esc(c.name)}"></button>
      <input class="name" value="${esc(c.name)}" data-act-change="cat-rename" data-id="${c.id}" aria-label="Название категории">
      <span class="small muted">${all.filter((r) => r.categories.includes(c.id)).length}</span>
      <button class="icon-btn plain" data-act="cat-move" data-id="${c.id}" data-d="-1" aria-label="Выше"${k === 0 ? ' disabled style="opacity:.3"' : ''}>${icon('up', 16)}</button>
      <button class="icon-btn plain" data-act="cat-move" data-id="${c.id}" data-d="1" aria-label="Ниже"${k === cats.length - 1 ? ' disabled style="opacity:.3"' : ''}>${icon('down', 16)}</button>
      <button class="icon-btn plain" data-act="cat-delete" data-id="${c.id}" aria-label="Удалить категорию" style="color:var(--danger)">${icon('trash', 16)}</button>
    </div>`).join('')}</div>
    ${listEditor('groups', 'Главные ингредиенты (для фильтра)', 'Например, Морепродукты')}
    ${listEditor('tags', 'Особые метки', 'Например, Для гостей')}
  </div>`;
}
function listEditor(name, title, ph) {
  return `<div class="card-sec"><h2>${title}</h2><div class="chips">${state.meta[name].items.map((g) => `<span class="chip">${esc(g)}<button class="icon-btn plain" style="width:18px;height:18px" data-act="list-del" data-list="${name}" data-v="${esc(g)}" aria-label="Удалить ${esc(g)}">${icon('x', 12)}</button></span>`).join('')}</div>
    <form class="row" data-form="list-add" data-list="${name}"><input class="input" style="flex:1;min-width:160px" name="v" placeholder="${ph}"><button class="btn">Добавить</button></form></div>`;
}
function openCategoryModal(cat) {
  let color = cat ? cat.color : COLORS[state.meta.categories.items.length % COLORS.length];
  const draw = () => `<div class="modal-h"><h2>${cat ? 'Цвет категории' : 'Новая категория'}</h2><button class="icon-btn plain" data-act="modal-close" aria-label="Закрыть">${icon('x')}</button></div>
    <div class="modal-b">${cat ? '' : `<div class="field"><label for="cat-name">Название</label><input id="cat-name" class="input" placeholder="Например, Для гостей"></div>`}
      <div class="field"><span class="label">Цвет</span><div class="swatches">${COLORS.map((c) => `<button class="swatch${c === color ? ' on' : ''}" style="background:${c}" data-act="pick-color" data-v="${c}" aria-label="Цвет ${c}"></button>`).join('')}</div></div></div>
    <div class="modal-f"><button class="btn" data-act="modal-close">Отмена</button><button class="btn btn-primary" data-act="cat-save">${cat ? 'Сохранить' : 'Создать'}</button></div>`;
  openModal(draw());
  ui.catModal = {
    cat,
    setColor: (c) => { const name = $('#cat-name') ? $('#cat-name').value : ''; color = c; $('.modal').innerHTML = draw(); if ($('#cat-name')) $('#cat-name').value = name; },
    getColor: () => color
  };
}

// ---------- Settings ----------
function settingsSyncStatus() {
  if (!isConnected()) return '<span class="muted">Не подключено. Рецепты хранятся только на этом устройстве.</span>';
  const s = settings();
  const [cls, text] = syncLabel();
  return `<div>Подключено к <b>${esc(s.owner)}/${esc(s.repo)}</b>${s.private === false ? ' <span class="err-text">— репозиторий публичный! Сделай его приватным в настройках GitHub.</span>' : ''}</div>
    <div class="${cls === 'ok' ? 'ok-text' : cls === 'error' ? 'err-text' : 'muted'}">${esc(text)}${status.message && cls === 'error' ? ': ' + esc(status.message) : ''}</div>
    ${state.sync.dirty.length ? `<div class="small muted">Ждут отправки: ${state.sync.dirty.length}</div>` : ''}`;
}
function viewSettings() {
  const s = settings() || {};
  const theme = localStorage.getItem('rb.theme') || 'auto';
  return `<div class="page" style="max-width:760px">
    <div class="head"><div class="title"><a class="back mob-only" href="#/">${icon('left', 16)}Главная</a><h1>Настройки</h1></div></div>
    <section class="card-sec">
      <h2>Синхронизация через GitHub</h2>
      <div id="settings-sync">${settingsSyncStatus()}</div>
      ${isConnected() ? `<div class="row"><button class="btn btn-primary" data-act="sync-now">${icon('sync', 16)}Синхронизировать сейчас</button><button class="btn btn-ghost" data-act="disconnect">Отключить</button></div>` : `
      <form class="form" data-form="connect" style="gap:12px">
        <div class="form-grid" style="grid-template-columns:1fr 1fr">
          <div class="field"><label for="gh-owner">Имя пользователя GitHub</label><input id="gh-owner" class="input" name="owner" value="${esc(s.owner || '')}" placeholder="marina-y" autocapitalize="none" autocorrect="off" required></div>
          <div class="field"><label for="gh-repo">Репозиторий с рецептами</label><input id="gh-repo" class="input" name="repo" value="${esc(s.repo || 'recipes-data')}" autocapitalize="none" autocorrect="off" required></div>
        </div>
        <div class="field"><label for="gh-token">Токен (github_pat_…)</label><input id="gh-token" class="input" name="token" type="password" placeholder="github_pat_..." autocomplete="off" required></div>
        <span class="hint">Токен хранится только на этом устройстве и отправляется только в GitHub.</span>
        <div id="connect-msg"></div>
        <button class="btn btn-primary" style="align-self:flex-start">Подключить</button>
      </form>`}
    </section>
    <section class="card-sec">
      <h2>Оформление</h2>
      <div class="seg" style="max-width:420px">${[['auto', 'Как в системе'], ['light', 'Светлая'], ['dark', 'Тёмная']].map(([v, l]) => `<button class="${theme === v ? 'on' : ''}" data-act="theme" data-v="${v}">${l}</button>`).join('')}</div>
    </section>
    <section class="card-sec">
      <h2>Категории и метки</h2>
      <p class="muted small" style="margin:0">Категории, главные ингредиенты для фильтра и особые метки.</p>
      <a class="btn" href="#/categories" style="align-self:flex-start">${icon('pencil', 16)}Редактировать</a>
    </section>
    <section class="card-sec">
      <h2>Резервная копия</h2>
      <p class="muted small" style="margin:0">Скачай все рецепты с фото одним файлом. Его можно загрузить обратно на любом устройстве.</p>
      <div class="row"><button class="btn" data-act="export">${icon('download', 16)}Скачать копию</button>
        <label class="btn">${icon('upload', 16)}Загрузить из файла<input type="file" accept="application/json,.json" data-act-change="import" class="sr-only"></label></div>
    </section>
    <p class="small muted" style="text-align:center">Мои рецепты · ${bookRecipes().length} ${plural(bookRecipes().length, ['рецепт', 'рецепта', 'рецептов'])} · данные на устройстве и в твоём GitHub</p>
  </div>`;
}
function applyTheme() {
  const t = localStorage.getItem('rb.theme') || 'auto';
  if (t === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t);
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', isDark() ? '#1A1715' : '#F7F4EF');
}

// ---------- Want to try ----------
function viewTry() {
  const list = tryRecipes();
  const howto = `<ol class="howto"><li>В Instagram открой рилс → «Поделиться» → <b>«Копировать ссылку»</b>. Можно скопировать и описание под рилсом — ингредиенты подхватятся сами.</li>
    <li>Здесь нажми <b>«Добавить»</b> → <b>«Вставить из буфера»</b>.</li>
    <li>Приготовь, а потом нажми <b>«Понравилось — в книгу»</b> или <b>«Не понравилось»</b>.</li></ol>`;
  return `<div class="page">
    <div class="head"><div class="title"><a class="back mob-only" href="#/">${icon('left', 16)}Главная</a><h1>Хочу попробовать</h1><p>Рецепты из рилсов и видео, которые ещё не готовила. Понравилось — переноси в книгу одной кнопкой.</p></div>
      <button class="btn btn-primary" data-act="try-add">${icon('plus', 16, 'stroke-width="2.5"')}Добавить</button></div>
    ${list.length ? `<div class="grid">${list.map((r) => `<div class="try-item">${tryCard(r)}<div class="try-actions">
        ${r.source ? `<a class="icon-btn" href="${esc(r.source)}" target="_blank" rel="noopener" aria-label="Смотреть видео">${icon('external', 16)}</a>` : ''}
        <button class="btn btn-sm" data-act="try-like" data-id="${r.id}">${icon('thumbUp', 15)}В книгу</button>
        <button class="icon-btn" data-act="try-dislike" data-id="${r.id}" aria-label="Не понравилось">${icon('thumbDown', 16)}</button></div></div>`).join('')}</div>
      <details class="card-sec"><summary class="small" style="cursor:pointer;font-weight:700">Как сохранить рилс из Instagram</summary>${howto}</details>`
      : `<div class="empty" style="align-items:stretch;text-align:left"><h2 style="text-align:center">Сохраняй рецепты, которые хочешь попробовать</h2>${howto}<button class="btn btn-primary" data-act="try-add" style="align-self:center">${icon('plus', 16)}Добавить первый</button></div>`}
  </div>`;
}

function openTryAdd() {
  ui.tryDraft = { photoBlob: null };
  openModal(`<div class="modal-h"><h2>Хочу попробовать</h2><button class="icon-btn plain" data-act="modal-close" aria-label="Закрыть">${icon('x')}</button></div>
    <div class="modal-b">
      <button class="btn" data-act="try-clip">${icon('paste', 16)}Вставить из буфера</button>
      <div class="field"><label for="try-url">Ссылка на рилс, видео или пост</label><input id="try-url" class="input" type="url" inputmode="url" placeholder="https://www.instagram.com/reel/…" autocomplete="off"></div>
      <div class="field"><label for="try-title">Название</label><input id="try-title" class="input" placeholder="Например, паста с креветками"></div>
      <div class="field"><label for="try-note">Заметка или описание рецепта</label><textarea id="try-note" class="textarea" style="min-height:100px" placeholder="Что запомнить: продукты, время. Можно вставить описание из-под рилса"></textarea></div>
      <label class="photo-pick" style="height:120px" id="try-photo-box"><span class="photo-ph">${icon('image', 24)}Скриншот или фото (необязательно)</span><input type="file" accept="image/*" data-act-change="try-photo" aria-label="Выбрать фото"></label>
    </div>
    <div class="modal-f"><button class="btn" data-act="try-more">Сохранить и дописать</button><button class="btn btn-primary" data-act="try-save">Сохранить</button></div>`);
}

function fillTryFromText(text) {
  text = String(text || '').trim();
  if (!text) { toast('Буфер пустой — сначала скопируй ссылку'); return; }
  const m = text.match(/https?:\/\/[^\s]+/);
  if (m) $('#try-url').value = m[0];
  const rest = text.replace(m ? m[0] : '', '').trim();
  if (rest) {
    const note = $('#try-note');
    note.value = note.value ? note.value + '\n' + rest : rest;
    const first = rest.split('\n')[0].replace(/[#@][^\s]+/g, '').trim();
    if (!$('#try-title').value && first.length > 2 && first.length < 60) $('#try-title').value = first;
  }
  toast(m ? 'Ссылка вставлена' : 'Текст вставлен');
}

async function saveTry(more) {
  const url = $('#try-url').value.trim(), title = $('#try-title').value.trim(), note = $('#try-note').value.trim();
  if (!url && !title && !note) { toast('Вставь ссылку или напиши название'); return; }
  const r = newRecipe();
  r.status = 'try';
  r.source = url;
  const src = sourceLabel(url);
  r.title = title || (src ? 'Рецепт из ' + src : 'Идея рецепта') + ' · ' + fmtDate(now());
  // A copied caption often holds the whole recipe: pick out ingredients and steps.
  let body = note.split('\n').filter((l) => !/^\s*([#@][^\s]+\s*)+$/.test(l));
  if (body.length && title && body[0].replace(/[#@][^\s]+/g, '').trim() === title) body = body.slice(1);
  body = body.join('\n').trim();
  const parsed = parseRecipeText('-\n' + body);
  const ings = parseIngredients(parsed.ingredientsText);
  if (ings.filter((i) => i.qty != null).length >= 2) {
    r.ingredients = ings;
    r.steps = parseSteps(parsed.stepsText);
    r.notes = parsed.notes;
    r.groups = detectGroups(ings, state.meta.groups.items);
  } else r.notes = body;
  if (ui.tryDraft && ui.tryDraft.photoBlob) { await setPhoto(r.id, ui.tryDraft.photoBlob); r.photo = now(); }
  await saveRecipe(r);
  closeModal();
  if (more) { ui.draft = null; go('#/r/' + r.id + '/edit'); } else toast('Сохранено в «Хочу попробовать»');
}

// ---------- Paste ----------
function openPaste() {
  openModal(`<div class="modal-h"><h2>Вставить текст рецепта</h2><button class="icon-btn plain" data-act="modal-close" aria-label="Закрыть">${icon('x')}</button></div>
    <div class="modal-b"><p class="small muted" style="margin:0">Скопируй рецепт с сайта, из заметок или из сообщения и вставь сюда. Я найду название, ингредиенты и шаги — потом всё можно поправить.</p>
    <textarea class="textarea" id="paste-text" style="min-height:260px" placeholder="Сырники&#10;&#10;Ингредиенты:&#10;Творог — 500 г&#10;Яйца — 2 шт&#10;&#10;Приготовление:&#10;1. Смешать творог с яйцами…"></textarea>
    <input class="input" id="paste-src" type="url" placeholder="Ссылка на источник (необязательно)"></div>
    <div class="modal-f"><button class="btn" data-act="modal-close">Отмена</button><button class="btn btn-primary" data-act="paste-go">Разобрать</button></div>`);
}

// ---------- Event handling ----------
const actions = {
  'go': (el) => { if (location.hash === el.dataset.href) closeModal(); else go(el.dataset.href); },
  'back': (el, e) => { e.preventDefault(); if (ui.navCount > 0) history.back(); else go(el.getAttribute('href')); },
  'modal-bg': (el, e) => { if (e.target === el) closeModal(); },
  'modal-close': () => closeModal(),
  'modal-ok': () => closeModal(true),
  'paste': () => openPaste(),
  'add-menu': () => openModal(`<div class="modal-h"><h2>Добавить</h2><button class="icon-btn plain" data-act="modal-close" aria-label="Закрыть">${icon('x')}</button></div>
    <div class="modal-b" style="gap:4px">
      <button class="pick" data-act="try-add"><span class="mini" style="background:var(--accent-tint);color:var(--accent-ink)">${icon('bookmark', 22)}</span><span style="flex:1">Хочу попробовать<span class="small muted" style="display:block;font-weight:500">Ссылка на рилс, видео или пост</span></span></button>
      <button class="pick" data-act="go" data-href="#/new"><span class="mini" style="background:var(--ok-tint);color:var(--ok-ink)">${icon('book', 22)}</span><span style="flex:1">Новый рецепт в книгу<span class="small muted" style="display:block;font-weight:500">Проверенный рецепт</span></span></button>
      <button class="pick" data-act="paste"><span class="mini" style="background:var(--surface-2)">${icon('paste', 22)}</span><span style="flex:1">Вставить текст рецепта<span class="small muted" style="display:block;font-weight:500">Скопированный с сайта или из описания</span></span></button>
    </div>`),
  'try-add': () => openTryAdd(),
  'try-clip': async () => {
    try {
      const text = await navigator.clipboard.readText();
      fillTryFromText(text);
    } catch (e) { toast('Не удалось прочитать буфер — вставь ссылку вручную', 3000); $('#try-url').focus(); }
  },
  'try-save': () => saveTry(false),
  'try-more': () => saveTry(true),
  'try-like': async (el) => {
    const r = getRecipe(el.dataset.id);
    delete r.status;
    r.cooked = (r.cooked || 0) + 1; r.lastCooked = now();
    await saveRecipe(r, { silent: true });
    ui.draft = null;
    toast('Рецепт теперь в книге! Выбери категорию и проверь ингредиенты', 3500);
    go('#/r/' + r.id + '/edit');
  },
  'try-dislike': async (el) => {
    const r = getRecipe(el.dataset.id);
    if (!(await confirmBox('Не понравилось?', `«${r.title}» удалится из списка «Хочу попробовать».`, 'Удалить'))) return;
    await deleteRecipe(r.id); toast('Удалено'); go('#/try');
  },
  'd-try': (el) => { ui.draft.isTry = el.dataset.v === '1'; $$('[data-act="d-try"]').forEach((b) => b.classList.toggle('on', b === el)); },
  'paste-go': () => {
    const text = $('#paste-text').value;
    if (!text.trim()) { toast('Вставь текст рецепта'); return; }
    ui.pasted = { ...parseRecipeText(text), source: $('#paste-src').value.trim() };
    ui.draft = null;
    closeModal();
    if (location.hash.startsWith('#/new')) render(); else go('#/new');
  },
  'home-random': () => { const p = pickRandom(); ui.randomId = p ? p.id : null; render({ keepScroll: true }); },
  'toggle-filters': () => { ui.showFilters = !ui.showFilters; render({ keepScroll: true }); },
  'group': (el) => {
    const g = el.dataset.v;
    if (ui.inc.has(g)) { ui.inc.delete(g); ui.exc.add(g); } else if (ui.exc.has(g)) ui.exc.delete(g); else ui.inc.add(g);
    render({ keepScroll: true });
  },
  'tag': (el) => { const t = el.dataset.v; ui.tags.has(t) ? ui.tags.delete(t) : ui.tags.add(t); render({ keepScroll: true }); },
  'clear-filters': () => { ui.inc.clear(); ui.exc.clear(); ui.tags.clear(); ui.q = ''; render({ keepScroll: true }); },
  'fav': async (el) => { const r = getRecipe(el.dataset.id); r.favorite = !r.favorite; await saveRecipe(r); toast(r.favorite ? 'Добавлено в избранное' : 'Убрано из избранного'); },
  'rate': async (el) => { const r = getRecipe(el.dataset.id); const n = +el.dataset.n; r.rating = r.rating === n ? 0 : n; await saveRecipe(r); },
  'serv': (el) => { const r = getRecipe(el.dataset.id); const cur = ui.servings[r.id] || r.servings || 2; ui.servings[r.id] = Math.max(1, Math.min(50, cur + +el.dataset.d)); render({ keepScroll: true }); },
  'ing': (el) => { const id = el.dataset.id, k = +el.dataset.k; const s = ui.checked[id] || (ui.checked[id] = new Set()); s.has(k) ? s.delete(k) : s.add(k); render({ keepScroll: true }); },
  'timer': (el) => startTimer(+el.dataset.sec, el.dataset.label),
  'timer-stop': (el) => { const k = timers.findIndex((t) => t.id === el.dataset.id); if (k >= 0) timers.splice(k, 1); renderTimers(); },
  'timer-add': (el) => { const t = timers.find((x) => x.id === el.dataset.id); if (t) t.end += 60000; renderTimers(); },
  'cooked': async (el) => { const r = getRecipe(el.dataset.id); r.cooked = (r.cooked || 0) + 1; r.lastCooked = now(); await saveRecipe(r); toast('Отмечено: готовила ' + r.cooked + ' ' + plural(r.cooked, ['раз', 'раза', 'раз'])); },
  'to-shop': async (el) => {
    const r = getRecipe(el.dataset.id);
    const f = (ui.servings[r.id] || r.servings || 2) / (r.servings || 2);
    const agg = new Map();
    for (const i of r.ingredients) addAgg(agg, i, f, r.title);
    mergeIntoShopping(state.meta.shopping.items, [...agg.values()].map((x) => ({ ...x, from: 'recipe' })));
    await saveMeta('shopping');
    toast('Добавлено в список покупок: ' + agg.size);
  },
  'share': async (el) => {
    const r = getRecipe(el.dataset.id);
    const text = recipeAsText(r);
    if (navigator.share && !wide()) { try { await navigator.share({ title: r.title, text }); } catch (e) { /* cancelled */ } return; }
    try { await navigator.clipboard.writeText(text); toast('Текст рецепта скопирован'); } catch (e) { toast('Не удалось скопировать'); }
  },
  'plan-add': (el) => openPlanAdd(el.dataset.id),
  'pa-meal': (el) => { ui.planAdd.meal = el.dataset.v; ui.planAddDraw(); },
  'pa-day': (el) => { ui.planAdd.key = el.dataset.v; ui.planAddDraw(); },
  'pa-save': async () => {
    const { id, key, meal } = ui.planAdd;
    const p = planDay(key); p[meal] = [...(p[meal] || []), id]; setPlanDay(key, p);
    closeModal(); await saveMeta('plan'); toast('Добавлено в план');
  },
  'delete-recipe': async (el) => {
    const r = getRecipe(el.dataset.id);
    if (!(await confirmBox('Удалить рецепт?', `«${r.title}» пропадёт со всех устройств. Старую версию можно будет найти в истории репозитория на GitHub.`))) return;
    await deleteRecipe(r.id); ui.draft = null; toast('Рецепт удалён'); go('#/recipes');
  },
  'save-recipe': () => saveDraft(),
  'd-cat': (el) => { const d = ui.draft, v = el.dataset.v; d.categories = d.categories.includes(v) ? d.categories.filter((x) => x !== v) : [...d.categories, v]; el.classList.toggle('on'); },
  'd-tag': (el) => { const d = ui.draft, v = el.dataset.v; d.tags = d.tags.includes(v) ? d.tags.filter((x) => x !== v) : [...d.tags, v]; el.classList.toggle('on'); },
  'd-group': (el) => {
    const d = ui.draft, v = el.dataset.v;
    if (d.groups.includes(v)) { d.groups = d.groups.filter((x) => x !== v); d.removedGroups.push(v); } else { d.groups.push(v); d.removedGroups = d.removedGroups.filter((x) => x !== v); }
    el.classList.toggle('on');
  },
  'remove-photo': () => { const d = ui.draft; d.photoBlob = null; d.photoPreview = null; d.removePhoto = true; render({ keepScroll: true }); },
  'cook-next': () => cookMove(1),
  'cook-prev': () => cookMove(-1),
  'cook-finish': async (el) => {
    const r = getRecipe(el.dataset.id);
    r.cooked = (r.cooked || 0) + 1; r.lastCooked = now();
    ui.cookFor = null;
    await saveRecipe(r, { silent: true });
    toast('Приятного аппетита! Готовила ' + r.cooked + ' ' + plural(r.cooked, ['раз', 'раза', 'раз']), 3000);
    go('#/r/' + r.id);
  },
  'have': (el) => { const v = el.dataset.v; ui.have.has(v) ? ui.have.delete(v) : ui.have.add(v); localStorage.setItem('rb.have', JSON.stringify([...ui.have])); render({ keepScroll: true }); },
  'fridge-clear': () => { ui.have.clear(); localStorage.setItem('rb.have', '[]'); render({ keepScroll: true }); },
  'random-cat': (el) => { ui.randomCat = el.dataset.v; ui.randomId = null; render({ keepScroll: true }); },
  'spin': () => spin(),
  'week': (el) => { const d = +el.dataset.d; ui.weekOffset = d === 0 ? 0 : ui.weekOffset + d; render({ keepScroll: true }); },
  'plan-pick': (el) => openPlanPicker(el.dataset.key, el.dataset.meal),
  'plan-choose': async (el) => {
    const { key, meal } = ui.pickTarget;
    const p = planDay(key); p[meal] = [...(p[meal] || []), el.dataset.id]; setPlanDay(key, p);
    closeModal(); await saveMeta('plan');
  },
  'plan-remove': async (el) => {
    const { key, meal, k } = el.dataset;
    const p = planDay(key); p[meal] = p[meal].filter((_, j) => j !== +k); setPlanDay(key, p);
    await saveMeta('plan');
  },
  'plan-auto': async () => {
    let added = 0;
    for (const d of weekDays()) {
      const key = dayKey(d); const p = planDay(key);
      for (const [m, , catId] of MEALS) {
        if ((p[m] || []).length) continue;
        let pool = bookRecipes().filter((r) => r.categories.includes(catId) || (m === 'l' && r.categories.includes('soups')));
        if (!pool.length) continue;
        const usedThisWeek = new Set(weekDays().flatMap((x) => { const pp = planDay(dayKey(x)); return [...pp.b, ...pp.l, ...pp.d]; }));
        const fresh = pool.filter((r) => !usedThisWeek.has(r.id));
        if (fresh.length) pool = fresh;
        p[m] = [pool[Math.floor(Math.random() * pool.length)].id]; added++;
      }
      setPlanDay(key, p);
    }
    if (!added) { toast('Пустых мест нет или нет рецептов в категориях «Завтраки», «Обеды», «Ужины»', 3500); return; }
    await saveMeta('plan'); toast('Добавлено блюд: ' + added);
  },
  'plan-clear': async () => {
    if (!(await confirmBox('Очистить неделю?', 'Все блюда этой недели уберутся из плана. Рецепты останутся.', 'Очистить'))) return;
    for (const d of weekDays()) delete state.meta.plan.days[dayKey(d)];
    await saveMeta('plan');
  },
  'plan-shop': () => buildShoppingFromPlan(),
  'shop-toggle': async (el) => { const i = state.meta.shopping.items.find((x) => x.id === el.dataset.id); i.done = !i.done; await saveMeta('shopping'); },
  'shop-del': async (el) => { state.meta.shopping.items = state.meta.shopping.items.filter((x) => x.id !== el.dataset.id); await saveMeta('shopping'); },
  'shop-clear-done': async () => { state.meta.shopping.items = state.meta.shopping.items.filter((x) => !x.done); await saveMeta('shopping'); },
  'shop-clear': async () => { if (!(await confirmBox('Очистить список?', 'Все продукты уберутся из списка.', 'Очистить'))) return; state.meta.shopping.items = []; await saveMeta('shopping'); },
  'shop-copy': async () => {
    const text = state.meta.shopping.items.filter((i) => !i.done).map((i) => '• ' + i.name + (i.qty != null ? ' — ' + fmtNum(i.qty) + (i.unit ? ' ' + i.unit : '') : '')).join('\n');
    try { await navigator.clipboard.writeText(text); toast('Список скопирован'); } catch (e) { toast('Не удалось скопировать'); }
  },
  'new-category': () => openCategoryModal(null),
  'cat-color': (el) => openCategoryModal(categoryById(el.dataset.id)),
  'pick-color': (el) => ui.catModal.setColor(el.dataset.v),
  'cat-save': async () => {
    const m = ui.catModal;
    if (m.cat) { m.cat.color = m.getColor(); closeModal(); await saveMeta('categories'); return; }
    const name = $('#cat-name').value.trim();
    if (!name) { toast('Напиши название'); return; }
    closeModal(); await addCategory(name, m.getColor()); toast('Категория «' + name + '» создана');
  },
  'cat-move': async (el) => {
    const cats = categories(); const k = cats.findIndex((c) => c.id === el.dataset.id); const j = k + +el.dataset.d;
    if (j < 0 || j >= cats.length) return;
    [cats[k], cats[j]] = [cats[j], cats[k]];
    cats.forEach((c, n) => { c.order = n; });
    await saveMeta('categories');
  },
  'cat-delete': async (el) => {
    const c = categoryById(el.dataset.id);
    const n = bookRecipes().filter((r) => r.categories.includes(c.id)).length;
    if (!(await confirmBox('Удалить категорию «' + c.name + '»?', n ? `В ней ${recipesWord(n)}. Они останутся в книге, просто без этой категории.` : 'Категория пустая.'))) return;
    state.meta.categories.items = state.meta.categories.items.filter((x) => x.id !== c.id);
    for (const r of liveRecipes()) if (r.categories.includes(c.id)) { r.categories = r.categories.filter((x) => x !== c.id); await saveRecipe(r, { silent: true }); }
    await saveMeta('categories');
  },
  'list-del': async (el) => { const l = el.dataset.list; state.meta[l].items = state.meta[l].items.filter((x) => x !== el.dataset.v); await saveMeta(l); },
  'theme': (el) => { localStorage.setItem('rb.theme', el.dataset.v); applyTheme(); render({ keepScroll: true }); },
  'sync-now': () => syncNow(),
  'disconnect': async () => { if (!(await confirmBox('Отключить синхронизацию?', 'Рецепты останутся на этом устройстве и в GitHub. Подключить снова можно в любой момент.', 'Отключить'))) return; disconnect(); render(); },
  'export': async () => {
    const data = await exportAll();
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'recipes-backup-' + dayKey(new Date()) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
};

const changeActions = {
  'try-photo': async (el) => {
    const file = el.files && el.files[0];
    if (!file) return;
    try {
      const blob = await resizeImage(file);
      ui.tryDraft.photoBlob = blob;
      const box = $('#try-photo-box');
      const old = box.querySelector('img, .photo-ph');
      if (old) old.remove();
      const img = document.createElement('img');
      img.src = URL.createObjectURL(blob);
      box.prepend(img);
    } catch (e) { toast('Не получилось открыть это фото'); }
  },
  'sort': (el) => { ui.sort = el.value; localStorage.setItem('rb.sort', ui.sort); renderLibraryResults(); },
  'photo': async (el) => {
    const file = el.files && el.files[0];
    if (!file) return;
    try {
      const blob = await resizeImage(file);
      const d = ui.draft;
      d.photoBlob = blob; d.removePhoto = false;
      if (d.photoPreview) URL.revokeObjectURL(d.photoPreview);
      d.photoPreview = URL.createObjectURL(blob);
      render({ keepScroll: true });
    } catch (e) { toast('Не получилось открыть это фото'); }
  },
  'cat-rename': async (el) => { const c = categoryById(el.dataset.id); const v = el.value.trim(); if (!v || v === c.name) { el.value = c.name; return; } c.name = v; await saveMeta('categories'); toast('Сохранено'); },
  'import': async (el) => {
    const file = el.files && el.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!(await confirmBox('Загрузить резервную копию?', `Рецептов в файле: ${(data.recipes || []).length}. Рецепты с такими же номерами будут заменены.`, 'Загрузить'))) return;
      await importAll(data); toast('Резервная копия загружена');
    } catch (e) { toast(e.message || 'Не удалось прочитать файл', 4000); }
  }
};

const inputActions = {
  'lib-search': (el) => { ui.q = el.value; renderLibraryResults(); },
  'side-search': (el) => {
    ui.q = el.value;
    if (route().parts[0] !== 'recipes') { history.pushState(null, '', '#/recipes'); render(); }
    else renderLibraryResults();
  },
  'home-search': (el) => {
    ui.q = el.value;
    if (!ui.q) return;
    go('#/recipes');
    setTimeout(() => { const i = $('[data-act-input="lib-search"]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 50);
  }
};

const formActions = {
  'have-add': (f) => { const v = norm(f.p.value); if (!v) return; ui.have.add(v); localStorage.setItem('rb.have', JSON.stringify([...ui.have])); render({ keepScroll: true }); },
  'shop-add': async (f) => {
    const v = f.t.value.trim(); if (!v) return;
    const p = parseIngredients(v)[0];
    state.meta.shopping.items.push({ id: uid(), name: baseName(p.name) || v, qty: p.qty, unit: p.unit || '', section: sectionOf(p.name), done: false, recipes: [], from: 'manual' });
    await saveMeta('shopping');
    setTimeout(() => { const i = $('[data-form="shop-add"] input'); if (i) i.focus(); }, 30);
  },
  'list-add': async (f) => {
    const l = f.dataset.list, v = f.v.value.trim(); if (!v) return;
    if (!state.meta[l].items.includes(v)) { state.meta[l].items.push(v); await saveMeta(l); }
  },
  'connect': async (f) => {
    const msg = $('#connect-msg');
    msg.innerHTML = '<span class="muted">Проверяю доступ…</span>';
    try {
      const info = await connect(f.owner.value, f.repo.value, f.token.value);
      msg.innerHTML = '';
      toast(info.private ? 'Подключено! Синхронизирую…' : 'Подключено, но репозиторий публичный — лучше сделать его приватным', 4000);
      render();
      syncNow();
    } catch (e) { msg.innerHTML = `<span class="err-text">${esc(e.message)}</span>`; }
  }
};

function bindEvents() {
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const fn = actions[el.dataset.act];
    if (!fn) return;
    if (el.dataset.act === 'modal-bg') { if (e.target === el) fn(el, e); return; }
    if (el.tagName === 'BUTTON') e.preventDefault();
    fn(el, e);
  });
  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-act-change]');
    if (el && changeActions[el.dataset.actChange]) changeActions[el.dataset.actChange](el, e);
  });
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset.actInput && inputActions[el.dataset.actInput]) inputActions[el.dataset.actInput](el, e);
    if (el.dataset.field && ui.draft) {
      ui.draft[el.dataset.field] = el.value;
      if (el.dataset.field === 'ingredientsText') autoGroups();
    }
  });
  document.addEventListener('submit', (e) => {
    const f = e.target.closest('[data-form]');
    if (!f) return;
    e.preventDefault();
    formActions[f.dataset.form](f);
  });
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); const s = $('#side-search') && wide() ? $('#side-search') : $('[data-act-input="lib-search"]'); if (s) { s.focus(); s.select(); } }
    if (e.key === 'Escape' && $('#modal-root').innerHTML) closeModal();
    if (route().parts[0] === 'cook' && !$('#modal-root').innerHTML) {
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); cookMove(1); }
      if (e.key === 'ArrowLeft') cookMove(-1);
      if (e.key === 'Escape') history.back();
    }
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && ui.draft && /^#\/(new|r\/.+\/edit)/.test(location.hash)) saveDraft();
  });
  // Swipe between steps in cook mode.
  let sx = null, sy = null;
  document.addEventListener('touchstart', (e) => { if (e.target.closest('#cook')) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; } }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (sx == null) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    sx = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) cookMove(dx < 0 ? 1 : -1);
  }, { passive: true });
  // Drag and drop in the week plan (computer).
  let drag = null;
  document.addEventListener('dragstart', (e) => { const el = e.target.closest('[data-drag]'); if (el) { drag = el.dataset.drag; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', drag); } });
  document.addEventListener('dragover', (e) => { const c = e.target.closest('[data-drop]'); if (c && drag) { e.preventDefault(); $$('.cell.over').forEach((x) => x !== c && x.classList.remove('over')); c.classList.add('over'); } });
  document.addEventListener('dragleave', (e) => { const c = e.target.closest('[data-drop]'); if (c && !c.contains(e.relatedTarget)) c.classList.remove('over'); });
  document.addEventListener('drop', async (e) => {
    const c = e.target.closest('[data-drop]');
    if (!c || !drag) return;
    e.preventDefault();
    const [fk, fm, fi] = drag.split('|');
    const [tk, tm] = c.dataset.drop.split('|');
    drag = null;
    const from = planDay(fk); const id = from[fm][+fi];
    if (!id) return;
    from[fm] = from[fm].filter((_, j) => j !== +fi); setPlanDay(fk, from);
    const to = planDay(tk); to[tm] = [...(to[tm] || []), id]; setPlanDay(tk, to);
    await saveMeta('plan');
  });
  document.addEventListener('dragend', () => { drag = null; $$('.cell.over').forEach((x) => x.classList.remove('over')); });

  window.addEventListener('hashchange', () => {
    ui.navCount = (ui.navCount || 0) + 1;
    const p = route().parts;
    if (!(p[0] === 'new' || p[2] === 'edit')) ui.draft = null;
    closeModal();
    render();
  });
  window.matchMedia('(min-width: 900px)').addEventListener('change', () => render({ keepScroll: true }));
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { applyTheme(); render({ keepScroll: true }); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (route().parts[0] === 'cook') requestWake(); renderTimers(); } });
}

// ---------- Start ----------
async function start() {
  applyTheme();
  await load();
  bindEvents();
  onChange((what) => {
    const p = route().parts;
    const editing = p[0] === 'new' || p[2] === 'edit';
    if (editing) { renderSide(route()); return; }
    render({ keepScroll: true });
    scheduleSync();
  });
  onChange((what) => { if (route().parts[0] === 'new' || route().parts[2] === 'edit') scheduleSync(); });
  onStatus(() => refreshSyncBadges());
  setInterval(refreshSyncBadges, 30000);
  render();
  startAutoSync();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}

start();
