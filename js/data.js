// Defaults and text intelligence: ingredient parsing, group detection,
// timers in steps, shopping sections, parsing a pasted recipe.
import { words, norm, uid } from './util.js';

export const COLORS = ['#E9A23B', '#5E9A55', '#6E66C9', '#D2643F', '#3E9C86', '#B98349', '#C9577F', '#5A7FB0', '#8C6BB1', '#7F8A3A'];

export const DEFAULT_CATEGORIES = [
  ['breakfast', 'Завтраки', '#E9A23B'],
  ['lunch', 'Обеды', '#5E9A55'],
  ['dinner', 'Ужины', '#6E66C9'],
  ['soups', 'Супы', '#D2643F'],
  ['salads', 'Салаты', '#3E9C86'],
  ['baking', 'Выпечка', '#B98349'],
  ['desserts', 'Десерты', '#C9577F'],
  ['snacks', 'Перекусы', '#5A7FB0']
].map(([id, name, color], order) => ({ id, name, color, order }));

export const DEFAULT_GROUPS = ['Рыба', 'Курица', 'Мясо', 'Рис', 'Картошка', 'Гречка', 'Макароны', 'Овощи', 'Грибы', 'Яйца', 'Творог'];
export const DEFAULT_TAGS = ['Постное', 'Вегетарианское', 'Быстро', 'Праздничное'];
export const DIFFICULTY = ['Легко', 'Средне', 'Сложно'];

// Word stems that point to an ingredient group.
const GROUP_STEMS = {
  'Рыба': ['лосос', 'семг', 'форел', 'треск', 'тунец', 'тунц', 'скумбри', 'минта', 'хек', 'судак', 'карп', 'сельд', 'селед', 'рыб', 'горбуш', 'дорад', 'сибас', 'палтус', 'кет', 'нерк', 'щук', 'окун', 'тилапи', 'сардин', 'шпрот', 'анчоус'],
  'Курица': ['куриц', 'курин', 'цыпл', 'индейк', 'индюш', 'утк', 'утин', 'бройлер'],
  'Мясо': ['говяд', 'свинин', 'баранин', 'телятин', 'фарш', 'бекон', 'ветчин', 'колбас', 'мясо', 'мясн', 'сосиск', 'грудинк', 'ребр', 'стейк', 'шей', 'вырезк', 'кролик', 'печен'],
  'Рис': ['рис', 'басмати', 'жасмин', 'арборио'],
  'Картошка': ['картоф', 'картош'],
  'Гречка': ['гречк', 'гречнев', 'ядриц'],
  'Макароны': ['макарон', 'спагетти', 'лапш', 'феттучин', 'пенне', 'фузилли', 'вермишел', 'тальятелл', 'лазань', 'рожк', 'перь'],
  'Овощи': ['морков', 'капуст', 'кабач', 'цукин', 'баклажан', 'брокколи', 'тыкв', 'свекл', 'шпинат', 'помидор', 'томат', 'огур', 'перец', 'перц', 'фасол', 'горош', 'кукуруз', 'сельдер', 'батат', 'редис', 'спарж'],
  'Грибы': ['гриб', 'шампиньон', 'вешенк', 'опят', 'лисичк', 'подосинов', 'шиитаке'],
  'Яйца': ['яйц', 'яйко', 'желтк', 'белк'],
  'Творог': ['творог', 'творож', 'рикотт']
};
// Words that make a match wrong ("перец чёрный" is a spice, "томатная паста").
const NOT_VEG = ['черн', 'молот', 'душист', 'паприк', 'паст', 'соус', 'кетчуп'];

export function detectGroups(ingredients, known = DEFAULT_GROUPS) {
  const found = new Set();
  for (const ing of ingredients) {
    const w = words(ing.name || ing.text);
    for (const [g, stems] of Object.entries(GROUP_STEMS)) {
      if (!known.includes(g)) continue;
      if (w.some((x) => stems.some((s) => x.startsWith(s)))) {
        if (g === 'Овощи' && w.some((x) => NOT_VEG.some((s) => x.startsWith(s)))) continue;
        if (g === 'Рис' && w.some((x) => x.startsWith('рисов') && w.includes('уксус'))) continue;
        found.add(g);
      }
    }
  }
  return [...found];
}

// ---------- Ingredient lines ----------

const UNITS = [
  ['ст. л.', ['ст.л.', 'ст. л.', 'ст л', 'ст.л', 'столовая ложка', 'столовые ложки', 'столовых ложек', 'ст.ложки', 'ст. ложки', 'ст.ложка']],
  ['ч. л.', ['ч.л.', 'ч. л.', 'ч л', 'ч.л', 'чайная ложка', 'чайные ложки', 'чайных ложек', 'ч.ложки', 'ч. ложки']],
  ['кг', ['кг', 'килограмм', 'килограмма']],
  ['г', ['г', 'гр', 'гр.', 'г.', 'грамм', 'грамма', 'граммов']],
  ['мл', ['мл', 'мл.', 'миллилитров']],
  ['л', ['л', 'л.', 'литр', 'литра', 'литров']],
  ['шт', ['шт', 'шт.', 'штук', 'штуки', 'штука']],
  ['стакан', ['стакан', 'стакана', 'стаканов', 'ст.']],
  ['зубчик', ['зубчик', 'зубчика', 'зубчиков', 'зуб.']],
  ['щепотка', ['щепотка', 'щепотки', 'щепоток']],
  ['пучок', ['пучок', 'пучка', 'пучков']],
  ['банка', ['банка', 'банки', 'банок']],
  ['упаковка', ['упаковка', 'упаковки', 'уп.']]
];
const UNIT_ALTS = UNITS.flatMap(([u, alts]) => alts.map((a) => [a, u])).sort((a, b) => b[0].length - a[0].length);
const FRACS = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
const NUM = '(\\d+(?:[.,]\\d+)?(?:\\s*[-–]\\s*\\d+(?:[.,]\\d+)?)?|\\d+\\s*\\/\\s*\\d+|\\d*\\s*[½¼¾⅓⅔])';

function parseNum(s) {
  s = s.trim();
  if (/[-–]/.test(s)) s = s.split(/[-–]/)[1].trim(); // "2-3" → 3
  let v = 0;
  for (const [ch, f] of Object.entries(FRACS)) if (s.includes(ch)) { v += f; s = s.replace(ch, '').trim(); }
  if (s.includes('/')) { const [a, b] = s.split('/').map(Number); return v + a / b; }
  if (s) v += parseFloat(s.replace(',', '.'));
  return v;
}

function matchUnit(rest) {
  const low = rest.toLowerCase();
  for (const [alt, u] of UNIT_ALTS) {
    if (low.startsWith(alt)) {
      const after = low.charAt(alt.length);
      if (!after || /[\s.,)]/.test(after) || alt.endsWith('.')) return [u, rest.slice(alt.length).replace(/^[.\s]+/, '')];
    }
  }
  return [null, rest];
}

export function parseIngredient(line) {
  const text = line.replace(/^[\s•\-–*·]+/, '').trim();
  if (!text) return null;
  const toTaste = /по вкусу|для подачи|для жарки/i.test(text);
  // "Name — 300 г" / "Name: 300 г" / "Name 300 г"
  let m = text.match(new RegExp('^(.+?)\\s*(?:[—–:-]\\s*|\\s)' + NUM + '\\s*(.*)$'));
  if (m && !/^\d/.test(m[1])) {
    const [unit, after] = matchUnit(m[3]);
    if (unit || !m[3]) return { text, name: m[1].replace(/[,(]\s*$/, '').trim(), qty: parseNum(m[2]), unit: unit || '', extra: unit ? after : m[3] };
  }
  // "300 г name"
  m = text.match(new RegExp('^' + NUM + '\\s*(.*)$'));
  if (m) {
    const [unit, after] = matchUnit(m[2]);
    return { text, name: (after || m[2]).trim(), qty: parseNum(m[1]), unit: unit || '' };
  }
  const name = text.split(/\s*[—–:-]\s*/)[0].trim();
  return { text, name, qty: null, unit: '', toTaste };
}

export const parseIngredients = (str) => String(str || '').split('\n').map(parseIngredient).filter(Boolean);

// Ingredient name without details: "Лук репчатый, крупный" → "лук репчатый"
export const baseName = (name) => norm(String(name || '').split(/[,(]/)[0]);

// Things almost everyone has, ignored by "what's in the fridge".
const PANTRY = ['соль', 'перец черн', 'черный перец', 'вода', 'сахар', 'масло растит', 'растительное масло', 'подсолнечное масло', 'оливковое масло', 'масло оливк', 'специи', 'лавров', 'перец молот'];
export const isPantry = (name) => { const n = baseName(name); return PANTRY.some((p) => n.startsWith(p) || n === p); };

// ---------- Steps and timers ----------

const TIMER_RE = /(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?\s*(час(?:а|ов)?|ч\.?(?![а-я])|мин(?:ут[уы]?|\.)?|сек(?:унд[уы]?|\.)?)(?![а-я])/gi;

// Split a step into text and timer pieces: [{text}] / [{timer: seconds, label}]
export function stepPieces(step) {
  const out = [];
  let last = 0;
  step.replace(TIMER_RE, (m, a, b, u, idx) => {
    const n = parseFloat((b || a).replace(',', '.'));
    const lu = u.toLowerCase();
    const sec = lu.startsWith('ч') ? n * 3600 : lu.startsWith('с') ? n : n * 60;
    if (idx > last) out.push({ text: step.slice(last, idx) });
    out.push({ timer: Math.round(sec), label: m });
    last = idx + m.length;
    return m;
  });
  if (last < step.length) out.push({ text: step.slice(last) });
  return out;
}

export const parseSteps = (str) => String(str || '').split(/\n+/).map((s) => s.replace(/^\s*(\d+[.)]|шаг\s*\d+[.:)]?|[•\-–*])\s*/i, '').trim()).filter(Boolean);

// Total time mentioned in steps, as a guess for the "time" field.
export function guessTime(steps) {
  let sec = 0;
  for (const s of steps) for (const p of stepPieces(s)) if (p.timer) sec += p.timer;
  return sec ? Math.round(sec / 60) : 0;
}

// Ingredients mentioned in a step (for cook mode).
export function ingredientsInStep(step, ingredients) {
  const w = words(step);
  return ingredients.filter((ing) => {
    const nw = words(ing.name).filter((x) => x.length > 2);
    return nw.length && nw.slice(0, 2).some((x) => w.some((y) => y.slice(0, 5) === x.slice(0, 5)));
  });
}

// ---------- Shopping sections ----------

export const SECTIONS = ['Овощи и фрукты', 'Мясо и рыба', 'Молочное и яйца', 'Крупы и макароны', 'Хлеб и выпечка', 'Бакалея и соусы', 'Другое'];
const SECTION_STEMS = [
  ['Мясо и рыба', [...['говяд', 'свинин', 'баранин', 'телятин', 'фарш', 'бекон', 'ветчин', 'колбас', 'мясо', 'сосиск', 'грудинк', 'куриц', 'курин', 'индейк', 'филе'], ...['лосос', 'семг', 'форел', 'треск', 'тунец', 'тунц', 'скумбри', 'минта', 'хек', 'рыб', 'креветк', 'кальмар', 'мид']]],
  ['Молочное и яйца', ['молок', 'кефир', 'сливк', 'сметан', 'творог', 'сыр', 'масло слив', 'сливочн', 'йогурт', 'ряженк', 'яйц', 'моцарел', 'пармезан', 'рикотт']],
  ['Крупы и макароны', ['рис', 'гречк', 'пшен', 'булгур', 'кус', 'киноа', 'овсян', 'хлопь', 'чечевиц', 'нут', 'фасол', 'горох', 'макарон', 'спагетти', 'лапш', 'паст', 'мук', 'манк']],
  ['Хлеб и выпечка', ['хлеб', 'батон', 'лаваш', 'булк', 'тортил']],
  ['Овощи и фрукты', ['картоф', 'морков', 'лук', 'чеснок', 'капуст', 'кабач', 'баклажан', 'брокколи', 'тыкв', 'свекл', 'шпинат', 'помидор', 'томат', 'огур', 'перец болг', 'сладкий перец', 'перец', 'зелен', 'укроп', 'петруш', 'кинз', 'базилик', 'салат', 'лимон', 'лайм', 'яблок', 'банан', 'груш', 'ягод', 'гриб', 'шампиньон', 'имбир', 'авокадо', 'сельдер', 'редис']],
  ['Бакалея и соусы', ['соус', 'уксус', 'масло', 'сахар', 'мед', 'соль', 'специ', 'приправ', 'кетчуп', 'майонез', 'горчиц', 'кунжут', 'орех', 'разрыхл', 'сод', 'ванил', 'какао', 'шоколад', 'дрожж', 'крахмал', 'паприк', 'куркум', 'зир', 'консерв']]
];

export function sectionOf(name) {
  const n = baseName(name);
  const w = words(n);
  for (const [sec, stems] of SECTION_STEMS) {
    if (stems.some((s) => (s.includes(' ') ? n.includes(s) : w.some((x) => x.startsWith(s))))) return sec;
  }
  return 'Другое';
}

// ---------- A pasted recipe ----------

export function parseRecipeText(raw) {
  const lines = String(raw || '').replace(/\r/g, '').split('\n').map((l) => l.trim());
  let title = '';
  const ing = [], steps = [], notes = [];
  let mode = 'start';
  for (const l of lines) {
    if (!l) continue;
    const low = l.toLowerCase();
    if (/^(ингредиенты|продукты|вам понадобится|понадобится|состав)\s*:?$/.test(low)) { mode = 'ing'; continue; }
    if (/^(приготовление|способ приготовления|как приготовить|рецепт|шаги|инструкция)\s*:?$/.test(low)) { mode = 'steps'; continue; }
    if (/^(примечани[ея]|заметки|совет[ы]?)\s*:?$/.test(low)) { mode = 'notes'; continue; }
    if (mode === 'start') {
      if (!title) { title = l; continue; }
      const p = parseIngredient(l);
      if (p && p.qty != null && l.length < 60) { mode = 'ing'; ing.push(l); } else notes.push(l);
      continue;
    }
    if (mode === 'ing') {
      const p = parseIngredient(l);
      if (l.length > 80 || (/[.!]$/.test(l) && (!p || p.qty == null) && l.split(' ').length > 6)) { mode = 'steps'; steps.push(l); } else ing.push(l);
      continue;
    }
    if (mode === 'steps') steps.push(l); else notes.push(l);
  }
  return { title, ingredientsText: ing.join('\n'), stepsText: parseSteps(steps.join('\n')).join('\n'), notes: notes.join('\n') };
}

export function newRecipe() {
  return {
    id: uid(), title: '', categories: [], groups: [], tags: [], time: 0, servings: 2, difficulty: 'Легко',
    rating: 0, ingredients: [], steps: [], notes: '', source: '', favorite: false, cooked: 0, lastCooked: null,
    photo: null, createdAt: null, updatedAt: null, deleted: false
  };
}
