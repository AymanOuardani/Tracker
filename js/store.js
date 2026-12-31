// All data lives on this device: in the app's own database on iPhone, in IndexedDB in a browser.
// The app reads it once at start, works from memory, and writes every change straight away. Nothing is sent anywhere.
import { SETTINGS, TARGETS, LIMITS, FOODS, TAPE, VERSION, GROUPS, HABIT_ICONS, COLORS } from './defaults.js';
import { indexMeals } from './model.js';
import { clamp, isDate, isNum, toMin, todayISO, uid } from './util.js';
import { call, native, on } from './native.js';

const DB = 'habity', DB_VERSION = 1;                // the app's first name: never rename it, the diaries on people's phones are stored under it
const STORES = ['kv', 'days', 'meals', 'sessions', 'weeks', 'photos', 'thumbs'];
const copy = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
const EMPTY = () => ({ settings: copy(SETTINGS), habits: [], foods: copy(FOODS), program: [], meta: {} });

export const S = { ready: false, fresh: true, storage: native ? 'native' : 'idb', saveFailed: false, ...EMPTY(), days: {}, meals: {}, sessions: {}, weeks: {}, byDate: new Map() };
const KV = ['settings', 'habits', 'foods', 'program', 'meta'];
const TABLES = ['days', 'meals', 'sessions', 'weeks'];

let rev = 0;
const subs = new Set();
export const subscribe = f => { subs.add(f); return () => subs.delete(f); };
export function bump() { rev++; S.byDate = indexMeals(S); subs.forEach(f => f(rev)); }
const saved = new Set();
export const onSaved = f => saved.add(f);                // after something was written: the widget and the reminders follow

// ---------- IndexedDB ----------

let db = null;
function openOnce() {
  return new Promise((res, rej) => {
    if (!globalThis.indexedDB) return rej(new Error('no IndexedDB'));
    const timer = setTimeout(() => rej(new Error('IndexedDB did not answer')), 4000);
    const r = indexedDB.open(DB, DB_VERSION);
    r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); };
    r.onsuccess = () => { clearTimeout(timer); res(r.result); };
    r.onerror = () => { clearTimeout(timer); rej(r.error); };
  });
}
async function connect() {
  if (db) return db;
  db = await openOnce();
  db.onversionchange = () => { db?.close(); db = null; };
  db.onclose = () => { db = null; };
  return db;
}
// iOS can drop the connection while a page is in the background, so a failed transaction is retried on a new one
async function tx(stores, mode, work) {
  for (let turn = 0; ; turn++) {
    try {
      const d = await connect();
      return await new Promise((res, rej) => {
        const t = d.transaction(stores, mode);
        let out;
        t.oncomplete = () => res(typeof out === 'function' ? out() : out);
        t.onerror = t.onabort = () => rej(t.error || new Error('transaction stopped'));
        out = work(t);
      });
    } catch (e) {
      try { db?.close(); } catch { /* already closed */ }
      db = null;
      if (turn || e?.name === 'QuotaExceededError') throw e;
    }
  }
}
const readAll = name => tx([name], 'readonly', t => {
  const k = t.objectStore(name).getAllKeys(), v = t.objectStore(name).getAll();
  return () => Object.fromEntries(k.result.map((key, i) => [key, v.result[i]]));
});

// ---------- Where it goes ----------

const b64 = buf => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => rej(r.error);
  r.readAsDataURL(new Blob([buf]));
});
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
const memory = new Map();

const DRIVERS = {
  // The iPhone app: one SQLite file shared with the widget, photos as files
  native: {
    async load() {
      const out = Object.fromEntries(STORES.map(s => [s, {}]));
      for (const [s, id, v] of JSON.parse(await call('db.load'))) if (out[s]) { try { out[s][id] = JSON.parse(v); } catch { console.warn('Unreadable record', s, id); } }
      return out;
    },
    write: ops => call('db.write', { ops: ops.map(([s, k, v]) => [s, k, v === undefined ? null : JSON.stringify(v)]) }),
    clear: () => call('db.clear'),
    async putPhoto(id, f, t) { await call('photo.put', { id, full: await b64(f.buf), thumb: await b64(t.buf) }); },
    photoKeys: () => call('photo.keys'),
    dropPhotos: ids => call('photo.drop', { ids }),
    async readPhoto(id, size) { const r = await fetch(`/photo/${size}/${id}`); return r.ok ? { type: 'image/jpeg', buf: await r.arrayBuffer() } : undefined; },
  },
  idb: {
    async load() { const r = await Promise.all(['kv', ...TABLES].map(readAll)); return Object.fromEntries(['kv', ...TABLES].map((k, i) => [k, r[i]])); },
    write: ops => tx([...new Set(ops.map(o => o[0]))], 'readwrite', t => { for (const [s, k, v] of ops) v === undefined ? t.objectStore(s).delete(k) : t.objectStore(s).put(v, k); }),
    clear: () => tx(STORES, 'readwrite', t => STORES.forEach(s => t.objectStore(s).clear())),
    putPhoto: (id, f, t) => tx(['photos', 'thumbs'], 'readwrite', x => { x.objectStore('photos').put(f, id); x.objectStore('thumbs').put(t, id); }),
    photoKeys: () => tx(['photos'], 'readonly', t => { const r = t.objectStore('photos').getAllKeys(); return () => r.result; }),
    dropPhotos: ids => tx(['photos', 'thumbs'], 'readwrite', t => ids.forEach(k => { t.objectStore('photos').delete(k); t.objectStore('thumbs').delete(k); })),
    readPhoto: (id, size) => tx([size], 'readonly', t => { const r = t.objectStore(size).get(id); return () => r.result; }),
  },
  // Without a database (some private windows) everything but photos goes to localStorage
  local: {
    async load() { let j = null; try { j = JSON.parse(localStorage.getItem(DB)); } catch { /* start empty */ } return { kv: j || {}, ...Object.fromEntries(TABLES.map(t => [t, j?.[t] || {}])) }; },
    async write() { localStorage.setItem(DB, JSON.stringify(Object.fromEntries([...KV, ...TABLES].map(k => [k, S[k]])))); },
    async clear() { localStorage.removeItem(DB); },
    async putPhoto(id, f, t) { memory.set('photos' + id, f); memory.set('thumbs' + id, t); },
    photoKeys: async () => [], dropPhotos: async () => {},
    readPhoto: async (id, size) => memory.get(size + id),
  },
};
DRIVERS.memory = { ...DRIVERS.local, load: async () => ({ kv: {}, ...Object.fromEntries(TABLES.map(t => [t, {}])) }), write: async () => {}, clear: async () => {} };
const drive = () => DRIVERS[S.storage];

let queue = [], flushing = null, last = Promise.resolve();
function write(store, key, value) {
  queue.push([store, key, value]);
  flushing ??= last = Promise.resolve().then(flush);
}
async function flush() {
  const ops = queue; queue = []; flushing = null;
  try {
    await drive().write(ops);
    if (S.saveFailed) { S.saveFailed = false; bump(); }
    channel?.postMessage('changed'); saved.forEach(f => f());
  } catch (e) {
    console.warn('Save failed', e);
    if (S.storage === 'local') { S.storage = 'memory'; bump(); return; }
    queue = [...ops, ...queue];                          // kept, and written with the next change or try
    S.saveFailed = true; bump();
  }
}
export async function settled() { do await last; while (flushing); }
export function retrySave() {
  if (queue.length) flushing ??= last = Promise.resolve().then(flush);
  return settled();
}

let channel = null;
if (!native) try { channel = new BroadcastChannel(DB); channel.onmessage = () => reload(); } catch { /* one window only */ }
// The widget or a reminder ticked something while the app was away
let reading = Promise.resolve();
export const upToDate = () => reading;                   // done once a change from outside the app has been read
export function reload() { return reading = (async () => { await settled(); if (S.saveFailed) return; await load(); bump(); })().catch(e => console.warn('Reload', e)); }
on('changed', reload);

async function load() {
  const { kv, ...tables } = await drive().load();
  apply(kv, tables);
}
function apply(kv, tables) {
  S.fresh = !kv.settings;
  const d = EMPTY();
  S.settings = { ...d.settings, ...kv.settings, parts: { ...d.settings.parts, ...kv.settings?.parts } };
  for (const k of KV.slice(1)) S[k] = kv[k] ?? d[k];
  S.draft = kv.draft || null; S.timer = kv.timer || null;
  for (const t of TABLES) S[t] = tables[t] || {};
}

export async function boot() {
  if (!native) for (let i = 0; i < 2; i++) {
    try { await connect(); S.storage = 'idb'; break; } catch (e) {
      if (i) { console.warn('IndexedDB unavailable', e); S.storage = localOK() ? 'local' : 'memory'; }
    }
  }
  await load();
  S.ready = true; bump();
  // Photos nothing used when the app was opened go a little later. What is deleted from now on stays until the next start, so Undo has its photo.
  unusedPhotos().then(old => setTimeout(() => { if (!imports && old.length) drive().dropPhotos(old).catch(() => {}); }, 4000)).catch(() => {});
}
function localOK() { try { localStorage.setItem('_t', '1'); localStorage.removeItem('_t'); return true; } catch { return false; } }

// In a browser: ask once for storage the system will not clear by itself
let asked = false;
async function persist() {
  if (asked || native) return; asked = true;
  try { if (!(await navigator.storage.persisted())) await navigator.storage.persist(); } catch { /* not offered */ }
}

// ---------- Changes ----------

const saveKV = k => write('kv', k, copy(S[k]));
function touch() {
  if (S.fresh) { S.fresh = false; for (const k of KV) saveKV(k); }
  persist();
}

export function setDay(date, patch) {
  const old = S.days[date], d = { ...old, ...patch };
  for (const k of ['h', 'q', 'hk']) if (patch[k]) d[k] = { ...old?.[k], ...patch[k] };
  // A number typed by hand is no longer the one from Apple Health
  if (!patch.hk && d.hk) { const hk = { ...d.hk }; for (const k of ['steps', 'move', 'weight']) if (k in patch) delete hk[k]; if ('bed' in patch || 'wake' in patch || 'sleep' in patch) delete hk.sleep; d.hk = hk; }
  for (const k in d) if (d[k] == null || d[k] === '') delete d[k];
  for (const k of ['h', 'q', 'hk']) if (d[k]) { for (const i in d[k]) if (d[k][i] == null) delete d[k][i]; if (!Object.keys(d[k]).length) delete d[k]; }
  if (Object.keys(d).length) { S.days[date] = d; write('days', date, copy(d)); }
  else { delete S.days[date]; write('days', date, undefined); }
  touch(); bump();
}

export function saveMeal(m) {
  const meal = { at: Date.now(), ...m, id: m.id || uid() };
  for (const k in meal) if (meal[k] == null || meal[k] === '') delete meal[k];
  S.meals[meal.id] = meal; write('meals', meal.id, copy(meal)); touch(); bump();
  return meal;
}
export function deleteMeal(id) {
  const old = S.meals[id]; if (!old) return () => {};
  delete S.meals[id]; write('meals', id, undefined); bump();
  return () => saveMeal(old);
}

export function saveSession(key, session) {
  const empty = !session || !Object.keys(session.ex || {}).length;
  if (empty) { delete S.sessions[key]; write('sessions', key, undefined); }
  else { S.sessions[key] = session; write('sessions', key, copy(session)); }
  touch(); bump();
}
export function saveWeek(mon, patch) {
  const w = { ...S.weeks[mon], ...patch };
  for (const k in w) if (w[k] == null || w[k] === '' || w[k] === false) delete w[k];
  if (Object.keys(w).length) { S.weeks[mon] = w; write('weeks', mon, copy(w)); }
  else { delete S.weeks[mon]; write('weeks', mon, undefined); }
  touch(); bump();
}
export function save(k, value) { S[k] = value; touch(); saveKV(k); bump(); }
export function saveSettings(patch) {
  const old = S.settings, next = { ...old, ...patch, parts: { ...old.parts, ...patch.parts } };
  // New targets count from today. The ones they replace stay with the days before it.
  if (!S.fresh && TARGETS.some(k => next[k] !== old[k])) {
    const today = todayISO(old.dayStart), past = [...(old.past || [])];
    if (past.at(-1)?.until !== today) past.push({ until: today, ...Object.fromEntries(TARGETS.map(k => [k, old[k]])) });
    if (TARGETS.every(k => past.at(-1)[k] === next[k])) past.pop();       // changed back on the same day
    next.past = past;
  }
  save('settings', next);
}
export const saveMeta = patch => save('meta', { ...S.meta, ...patch });

// A meal being typed, or a timer that runs, survives the app being closed by iOS
export function saveDraft(d) { S.draft = d; write('kv', 'draft', d ? copy(d) : undefined); }
export function saveTimer(t) { S.timer = t; write('kv', 'timer', t ? copy(t) : undefined); bump(); }

// Deletes a habit with everything ever ticked for it. Returns an undo.
export function deleteHabit(id) {
  const habits = S.habits, days = {};
  for (const [k, d] of Object.entries(S.days)) if (d.h?.[id] != null || d.q?.[id] != null) days[k] = { h: d.h?.[id] ?? null, q: d.q?.[id] ?? null };
  for (const k of Object.keys(days)) setDay(k, { h: { [id]: null }, q: { [id]: null } });
  save('habits', habits.filter(h => h.id !== id));
  return () => { save('habits', habits); for (const [k, v] of Object.entries(days)) setDay(k, { h: { [id]: v.h }, q: { [id]: v.q } }); };
}

// ---------- Photos ----------

const urls = new Map();
const toURL = (key, buf, type) => { const u = URL.createObjectURL(new Blob([buf], { type: type || 'image/jpeg' })); urls.set(key, u); return u; };

export async function putPhoto({ full, thumb, type = 'image/jpeg' }, id = uid()) {
  const f = { type, buf: full }, t = { type, buf: thumb || full };
  await drive().putPhoto(id, f, t);
  return id;
}
export const readPhoto = (id, size) => drive().readPhoto(id, size);
export async function photoURL(id, size = 'thumbs') {
  const key = size + id;
  if (S.storage === 'native') return `/photo/${size}/${id}`;
  if (urls.has(key)) return urls.get(key);
  const p = await readPhoto(id, size).catch(() => null);
  return p ? urls.get(key) || toURL(key, p.buf, p.type) : null;
}
export const cachedURL = (id, size = 'thumbs') => S.storage === 'native' ? `/photo/${size}/${id}` : urls.get(size + id) || null;

const usedPhotos = () => new Set([...Object.values(S.meals), ...S.foods, S.draft || {}].map(x => x.photo).filter(Boolean));
let imports = 0;                                         // an import can bring back a photo that was unused before it
async function unusedPhotos() {
  const used = usedPhotos();
  return (await drive().photoKeys()).filter(k => !used.has(k));
}
const sweepPhotos = async () => { const old = await unusedPhotos(); if (old.length) await drive().dropPhotos(old); };

// ---------- Backup: a JSON array, one record a line ----------

export async function backup({ photos = true } = {}) {
  const out = [{ app: 'habity', format: 1, version: VERSION, saved: new Date().toISOString() }];
  for (const k of KV) if (k !== 'meta') out.push({ k, v: S[k] });
  for (const t of TABLES) for (const id of Object.keys(S[t]).sort()) out.push({ k: t, id, v: S[t][id] });
  if (photos) for (const id of usedPhotos()) {
    const [f, t] = await Promise.all([readPhoto(id, 'photos'), readPhoto(id, 'thumbs')]);
    if (f) out.push({ k: 'photos', id, v: { type: f.type, full: await b64(f.buf), thumb: await b64((t || f).buf) } });
  }
  return new Blob(['[\n' + out.map(r => JSON.stringify(r)).join(',\n') + '\n]\n'], { type: 'application/json' });
}

const str = (x, n = 200) => typeof x === 'string' ? x.slice(0, n) : undefined;
const numIn = (x, a, b) => isNum(x) && x >= a && x <= b ? x : undefined;
const clean = o => { for (const k in o) if (o[k] === undefined) delete o[k]; return o; };
const some = o => { const x = clean(o); return Object.keys(x).length ? x : undefined; };
const HM = x => typeof x === 'string' && /^\d\d:\d\d$/.test(x) && toMin(x) != null ? x : undefined;
const flag = x => x === 1 || x === 0 ? x : undefined;
const map = (o, f) => o && typeof o === 'object' ? some(Object.fromEntries(Object.entries(o).map(([k, x]) => [k, f(x)]))) : undefined;

// Keeps only what the app understands, so a damaged file cannot break it
export const CLEAN = {
  days: (id, v) => isDate(id) && clean({
    weight: numIn(v.weight, 20, 400), steps: numIn(v.steps, 0, 2e5), move: numIn(v.move, 0, 2e4),
    bed: HM(v.bed), wake: HM(v.wake), sleep: numIn(v.sleep, 0, 24), note: str(v.note, 4000), off: v.off === 1 ? 1 : undefined,
    kcalOk: v.kcalOk === true || undefined, proteinOk: v.proteinOk === true || undefined,
    h: map(v.h, flag), q: map(v.q, x => numIn(x, 0, 1e6)), hk: map(v.hk, x => x === 1 ? 1 : undefined),
  }),
  meals: (id, v) => (isDate(v.date) || !v.date) && clean({
    id, date: v.date || '', time: HM(v.time), name: str(v.name) || 'Meal', kcal: numIn(v.kcal, 0, 2e4), protein: numIn(v.protein, 0, 2e3),
    photo: str(v.photo)?.replace(/[^\w-]/g, ''), note: str(v.note, 1000), food: str(v.food), at: isNum(v.at) ? v.at : 0,
  }),
  sessions: (id, v) => isDate(v.date) && typeof v.day === 'string' && {
    date: v.date, day: v.day,
    ex: Object.fromEntries(Object.entries(v.ex || {}).filter(([, x]) => isNum(x?.v)).map(([k, x]) => [k, clean({ v: x.v, r: isNum(x.r) ? x.r : undefined, n: str(x.n) })])),
  },
  weeks: (id, v) => isDate(id) && clean({
    ...Object.fromEntries(TAPE.map(t => [t.id, numIn(v[t.id], 5, 300)])), photo: v.photo === true || undefined, note: str(v.note, 1000),
  }),
};
const groupIds = GROUPS.map(g => g.id);
export const cleanHabit = h => { const goal = numIn(h.goal, 1, 1e5); return clean({
  id: String(h.id).slice(0, 60), name: str(h.name, 60) || 'Habit', sub: str(h.sub, 80) || undefined, icon: HABIT_ICONS.includes(h.icon) ? h.icon : 'check-circle', color: COLORS.includes(h.color) ? h.color : 'white',
  group: groupIds.includes(h.group) ? h.group : 'all', score: h.score !== false, scoreSince: isDate(h.scoreSince) ? h.scoreSince : undefined, scored: Array.isArray(h.scored) && h.scored.length ? h.scored.filter(Array.isArray) : undefined,
  since: isDate(h.since) ? h.since : undefined, until: isDate(h.until) ? h.until : undefined, alt: h.alt === true && !h.weekly || undefined,
  weekly: h.weekly === true || undefined, perWeek: h.weekly ? clamp(Math.round(h.perWeek) || 1, 1, 7) : undefined,
  days: !h.weekly && Array.isArray(h.days) && h.days.length && h.days.length < 7 && h.days.every(d => d >= 0 && d < 7) ? [...new Set(h.days)].sort() : undefined,
  goal, unit: goal ? str(h.unit, 16) || 'times' : undefined, step: goal ? numIn(h.step, .1, 1e4) : undefined, sets: goal ? numIn(h.sets, 2, 50) : undefined,
  grow: goal && h.grow && isNum(h.grow.by) && h.grow.by ? clean({ by: h.grow.by, to: numIn(h.grow.to, 1, 1e5), from: isDate(h.grow.from) ? h.grow.from : undefined }) : undefined,
  pause: Array.isArray(h.pause) ? (l => l.length ? l : undefined)(h.pause.filter(x => Array.isArray(x) && isDate(x[0]) && isDate(x[1]))) : undefined,
  was: Array.isArray(h.was) ? (l => l.length ? l : undefined)(h.was.filter(x => x && isDate(x.until))) : undefined,
  remind: Array.isArray(h.remind) ? (l => l.length ? l : undefined)(h.remind.filter(HM).slice(0, 4)) : undefined, auto: h.auto === 'workout' ? 'workout' : undefined,
}); };

// The personal Tracker this app grew out of: the same diary, with three habits that had their own code
export function fromTracker(data) {
  const s = data.settings || {}, w = data.push?.weeks, reps = Array.isArray(w) && w.length && w.every(x => Array.isArray(x) && x.every(isNum)) ? w.map(([a, b]) => a * b) : null;
  data.settings = { ...s, workouts: s.lifts, sex: 'm', parts: { activity: true, sleep: true, body: true, food: true, training: true } };
  data.habits = (data.habits || []).map(h => ({ ...h, score: h.score === true })).map(h => h.id === 'lift' ? { ...h, weekly: true, perWeek: s.lifts || 3, auto: 'workout' } : h.id === 'tennis' ? { ...h, weekly: true, perWeek: s.tennis || 1 }
    : h.id === 'push' && reps ? { ...h, goal: reps[0], unit: 'reps', sets: w[0][0], ...(reps.length > 1 && reps.at(-1) > reps[0] && isDate(data.push.start) && { grow: { by: Math.max(1, Math.round((reps.at(-1) - reps[0]) / (reps.length - 1))), to: reps.at(-1), from: data.push.start } }) } : h);
  delete data.push;
}

export function parseBackup(text) {
  let rows; try { rows = JSON.parse(text); } catch { throw new Error('This file is not a backup of this app.'); }
  if (!Array.isArray(rows) || !['habity', 'tracker'].includes(rows[0]?.app)) throw new Error('This file is not a backup of this app.');
  if (rows[0].format > 1) throw new Error('This backup comes from a newer version of the app. Update the app first.');
  const data = { days: {}, meals: {}, sessions: {}, weeks: {} }, photos = [];
  for (const r of rows.slice(1)) {
    if (!r || typeof r !== 'object') continue;
    if (TABLES.includes(r.k)) { const v = r.v && typeof r.v === 'object' && CLEAN[r.k](r.id, r.v); if (v) data[r.k][r.id] = v; }
    else if (r.k === 'photos' && r.v?.full) photos.push({ id: String(r.id).replace(/[^\w-]/g, ''), type: r.v.type, full: r.v.full, thumb: r.v.thumb });
    else if (KV.includes(r.k) || r.k === 'push') data[r.k] = r.v;
  }
  if (rows[0].app === 'tracker') fromTracker(data);
  return { data, photos };
}

const list = (x, ok) => Array.isArray(x) && x.every(ok) ? x : null;
const named = x => x && typeof x.id === 'string' && typeof x.name === 'string';

export async function keepPhotos(photos) {
  for (const p of photos) {
    let full, thumb;
    try { full = typeof p.full === 'string' ? unb64(p.full) : p.full; thumb = p.thumb ? (typeof p.thumb === 'string' ? unb64(p.thumb) : p.thumb) : full; } catch { continue; }   // one damaged photo does not stop the rest
    await putPhoto({ full, thumb, type: p.type }, p.id);
  }
}

export function cleanSettings(from) {
  const settings = copy(SETTINGS);
  for (const [k, v] of Object.entries(from || {})) {
    if (!(k in SETTINGS)) continue;
    if (k === 'past') settings.past = Array.isArray(v) ? v.filter(x => x && isDate(x.until) && TARGETS.every(t => isNum(x[t]))).map(x => ({ until: x.until, ...Object.fromEntries(TARGETS.map(t => [t, clamp(x[t], ...LIMITS[t])])) })).sort((a, b) => a.until < b.until ? -1 : 1) : [];
    else if (k === 'parts') { for (const p in settings.parts) settings.parts[p] = v?.[p] === true; }
    else if (k === 'planStart' || k === 'internStart' || k === 'internEnd') { if (isDate(v)) settings[k] = v; }
    else if (k === 'sex') settings.sex = v === 'm' || v === 'f' ? v : null;
    else if (k === 'units') settings.units = v === 'imperial' ? 'imperial' : 'metric';
    else if (k === 'evening') settings.evening = HM(v) || null;
    else if (typeof SETTINGS[k] === 'boolean') settings[k] = v === true;
    else if (isNum(v)) settings[k] = LIMITS[k] ? clamp(v, ...LIMITS[k]) : v;
  }
  settings.kcalHigh = Math.max(settings.kcalLow, settings.kcalHigh); settings.dayStart = Math.round(settings.dayStart); settings.workouts = Math.round(settings.workouts);
  return settings;
}

// Replaces everything in the app. Returns an undo.
export async function replaceAll({ data, photos = [] }) {
  imports++;
  const before = copy(Object.fromEntries([...KV, ...TABLES].map(k => [k, S[k]]))), wasFresh = S.fresh;
  try { await keepPhotos(photos); } catch { sweepPhotos().catch(() => {}); throw new Error('The photos do not fit in the free storage of this device. Nothing was changed.'); }
  const settings = cleanSettings(data.settings);
  // What belongs to this iPhone, not to the diary
  if (!wasFresh) for (const k of ['health', 'lock', 'haptics']) settings[k] = before.settings[k]; else { settings.health = settings.lock = false; }
  const rows = Object.fromEntries(TABLES.map(t => [t, Object.fromEntries(Object.entries(data[t] || {}).map(([id, v]) => [id, v && CLEAN[t](id, v)]).filter(x => x[1]))]));
  put({
    ...rows, settings,
    habits: (list(data.habits, named) || []).map(cleanHabit), foods: list(data.foods, f => named(f) && isNum(f.kcal)) || copy(FOODS),
    program: list(data.program, d => named(d) && Array.isArray(d.ex) && d.ex.every(e => named(e) && typeof e.target === 'string' && typeof e.unit === 'string')) || [],
    meta: { ...before.meta, ready: true },
  });
  await settled();
  if (S.saveFailed) {                                    // nothing of it was written: back to what the phone still has
    queue = []; S.saveFailed = false; Object.assign(S, before, { fresh: wasFresh }); bump(); sweepPhotos().catch(() => {});
    throw new Error('There is not enough free storage on this device. Nothing was changed.');
  }
  return async () => { put(before); S.fresh = wasFresh; if (wasFresh) write('kv', 'settings', undefined); await settled(); bump(); };
}
function put(next) {
  for (const t of TABLES) {
    for (const id of Object.keys(S[t])) if (!(id in next[t])) write(t, id, undefined);
    S[t] = copy(next[t]);
    for (const [id, v] of Object.entries(S[t])) write(t, id, copy(v));
  }
  for (const k of KV) { S[k] = copy(next[k]); saveKV(k); }
  S.fresh = false; bump();
}

export async function eraseAll() {
  await settled(); await drive().clear();
  urls.forEach(u => URL.revokeObjectURL(u)); urls.clear(); memory.clear(); queue = [];
  apply({}, {}); bump(); saved.forEach(f => f());
}

export async function usage() {
  if (native) return call('app.usage').catch(() => null);
  try { const e = await navigator.storage.estimate(); return { used: e.usage }; } catch { return null; }
}
