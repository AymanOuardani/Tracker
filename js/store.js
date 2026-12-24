// All data lives on this device, in the browser's IndexedDB. The app reads it once at start, works from memory,
// and writes every change straight away. Nothing is sent anywhere.
import { SETTINGS, TARGETS, LIMITS, HABITS, FOODS, PROGRAM, PUSH, TAPE, VERSION } from './defaults.js';
import { indexMeals } from './model.js';
import { clamp, isDate, isNum, uid, monday, toMin, todayISO } from './util.js';

const DB = 'tracker', DB_VERSION = 1;
const STORES = ['kv', 'days', 'meals', 'sessions', 'weeks', 'photos', 'thumbs'];
const copy = x => JSON.parse(JSON.stringify(x));

export const S = {
  ready: false, fresh: true, storage: 'idb', saveFailed: false,
  settings: copy(SETTINGS), habits: copy(HABITS), foods: copy(FOODS), program: copy(PROGRAM), push: copy(PUSH), meta: {},
  days: {}, meals: {}, sessions: {}, weeks: {}, byDate: new Map(),
};
const KV = ['settings', 'habits', 'foods', 'program', 'push', 'meta'];
const TABLES = ['days', 'meals', 'sessions', 'weeks'];

let rev = 0;
const subs = new Set();
export const subscribe = f => { subs.add(f); return () => subs.delete(f); };
export function bump() { rev++; S.byDate = indexMeals(S); subs.forEach(f => f(rev)); }

// ---------- Database ----------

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
// iOS can drop the connection while the app is in the background, so a failed transaction is retried on a new one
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
const readOne = (name, key) => tx([name], 'readonly', t => { const r = t.objectStore(name).get(key); return () => r.result; });

let queue = [], flushing = null, last = Promise.resolve();
function write(store, key, value) {
  queue.push([store, key, value]);
  flushing ??= last = Promise.resolve().then(flush);
}
async function flush() {
  const ops = queue; queue = []; flushing = null;
  if (S.storage !== 'idb') { saveLocal(); return; }
  try {
    await tx([...new Set(ops.map(o => o[0]))], 'readwrite', t => {
      for (const [s, k, v] of ops) v === undefined ? t.objectStore(s).delete(k) : t.objectStore(s).put(v, k);
    });
    if (S.saveFailed) { S.saveFailed = false; bump(); }
    channel?.postMessage('changed');
  } catch (e) {
    console.warn('Save failed', e);
    queue = [...ops, ...queue];                          // kept, and written with the next change or try
    S.saveFailed = true; bump();
  }
}
export async function settled() { do await last; while (flushing); }
export function retrySave() {
  if (queue.length) flushing ??= last = Promise.resolve().then(flush);
  return settled();
}

// Without IndexedDB (some private windows) everything but photos goes to localStorage
let localTimer = 0;
function saveLocal() {
  clearTimeout(localTimer);
  localTimer = setTimeout(() => {
    try { localStorage.setItem(DB, JSON.stringify(Object.fromEntries([...KV, ...TABLES].map(k => [k, S[k]])))); }
    catch { S.storage = 'memory'; bump(); }
  }, 50);
}

let channel = null;
try { channel = new BroadcastChannel(DB); channel.onmessage = () => load().then(bump); } catch { /* one window only */ }

async function load() {
  if (S.storage === 'idb') {
    const [kv, ...tables] = await Promise.all(['kv', ...TABLES].map(readAll));
    apply(kv, tables);
  } else {
    let j = null;
    try { j = JSON.parse(localStorage.getItem(DB)); } catch { /* start empty */ }
    if (j) apply(j, TABLES.map(t => j[t] || {}));
  }
}
function apply(kv, tables) {
  S.fresh = !kv.settings;
  S.settings = { ...copy(SETTINGS), ...kv.settings };
  for (const k of KV.slice(1)) S[k] = kv[k] ?? copy({ habits: HABITS, foods: FOODS, program: PROGRAM, push: PUSH, meta: {} }[k]);
  S.draft = kv.draft || null;
  TABLES.forEach((t, i) => { S[t] = tables[i]; });
}

export async function boot() {
  for (let i = 0; i < 2; i++) {
    try { await connect(); S.storage = 'idb'; break; } catch (e) {
      if (i) { console.warn('IndexedDB unavailable', e); S.storage = localOK() ? 'local' : 'memory'; }
    }
  }
  await load();
  S.ready = true; bump();
  // Photos nothing used when the app was opened go a little later. What is deleted from now on stays until the next start, so Undo has its photo.
  unusedPhotos().then(old => setTimeout(() => { if (!imports) dropPhotos(old).catch(() => {}); }, 4000)).catch(() => {});
}
function localOK() { try { localStorage.setItem('_t', '1'); localStorage.removeItem('_t'); return true; } catch { return false; } }

// Ask once for storage the system will not clear by itself
let asked = false;
export async function persist() {
  if (asked) return; asked = true;
  try { if (!(await navigator.storage.persisted())) await navigator.storage.persist(); } catch { /* not offered */ }
}

// ---------- Changes ----------

const saveKV = k => write('kv', k, copy(S[k]));
function touch() {
  if (S.fresh) { S.fresh = false; for (const k of KV) saveKV(k); }
  persist();
}

export function setDay(date, patch) {
  const d = { ...S.days[date], ...patch };
  if (patch.h) d.h = { ...S.days[date]?.h, ...patch.h };
  for (const k in d) if (d[k] == null || d[k] === '') delete d[k];
  if (d.h) { for (const k in d.h) if (d.h[k] == null) delete d.h[k]; if (!Object.keys(d.h).length) delete d.h; }
  if (Object.keys(d).length) { S.days[date] = d; write('days', date, copy(d)); }
  else { delete S.days[date]; write('days', date, undefined); }
  touch(); bump();
}
export const toggleHabit = (date, id) => setDay(date, { h: { [id]: S.days[date]?.h?.[id] === 1 ? null : 1 } });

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
  const old = S.settings, next = { ...old, ...patch };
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

// A meal being typed survives the app being closed by iOS while you look up its calories
export function saveDraft(d) { S.draft = d; write('kv', 'draft', d ? copy(d) : undefined); }

// ---------- Photos ----------

const urls = new Map(), memory = new Map();
const toURL = (key, buf, type) => { const u = URL.createObjectURL(new Blob([buf], { type: type || 'image/jpeg' })); urls.set(key, u); return u; };

export async function putPhoto({ full, thumb, type = 'image/jpeg' }, id = uid()) {
  const f = { type, buf: full }, t = { type, buf: thumb || full };
  if (S.storage === 'idb') await tx(['photos', 'thumbs'], 'readwrite', x => { x.objectStore('photos').put(f, id); x.objectStore('thumbs').put(t, id); });
  else { memory.set('photos' + id, f); memory.set('thumbs' + id, t); }
  return id;
}
export const readPhoto = (id, store) => S.storage === 'idb' ? readOne(store, id) : Promise.resolve(memory.get(store + id));
export async function photoURL(id, size = 'thumbs') {
  const key = size + id;
  if (urls.has(key)) return urls.get(key);
  const p = await readPhoto(id, size).catch(() => null);
  return p ? urls.get(key) || toURL(key, p.buf, p.type) : null;
}
export const cachedURL = (id, size = 'thumbs') => urls.get(size + id) || null;

const usedPhotos = () => new Set([...Object.values(S.meals), ...S.foods, S.draft || {}].map(x => x.photo).filter(Boolean));
let imports = 0;                                         // an import can bring back a photo that was unused before it
async function unusedPhotos() {
  if (S.storage !== 'idb') return [];
  const used = usedPhotos();
  const keys = await tx(['photos'], 'readonly', t => { const r = t.objectStore('photos').getAllKeys(); return () => r.result; });
  return keys.filter(k => !used.has(k));
}
async function dropPhotos(old) {
  if (old.length) await tx(['photos', 'thumbs'], 'readwrite', t => old.forEach(k => { t.objectStore('photos').delete(k); t.objectStore('thumbs').delete(k); }));
}
const sweepPhotos = async () => dropPhotos(await unusedPhotos());

// ---------- Backup: a JSON array, one record a line ----------

const b64 = buf => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => rej(r.error);
  r.readAsDataURL(new Blob([buf]));
});
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;

export async function backup() {
  const out = [{ app: 'tracker', format: 1, version: VERSION, saved: new Date().toISOString() }];
  for (const k of KV) if (k !== 'meta') out.push({ k, v: S[k] });
  for (const t of TABLES) for (const id of Object.keys(S[t]).sort()) out.push({ k: t, id, v: S[t][id] });
  for (const id of usedPhotos()) {
    const [f, t] = await Promise.all([readPhoto(id, 'photos'), readPhoto(id, 'thumbs')]);
    if (f) out.push({ k: 'photos', id, v: { type: f.type, full: await b64(f.buf), thumb: await b64((t || f).buf) } });
  }
  return new Blob(['[\n' + out.map(r => JSON.stringify(r)).join(',\n') + '\n]\n'], { type: 'application/json' });
}

const str = (x, n = 200) => typeof x === 'string' ? x.slice(0, n) : undefined;
const numIn = (x, a, b) => isNum(x) && x >= a && x <= b ? x : undefined;
const clean = o => { for (const k in o) if (o[k] === undefined) delete o[k]; return o; };
const HM = x => typeof x === 'string' && /^\d\d:\d\d$/.test(x) && toMin(x) != null ? x : undefined;
const flag = x => x === 1 || x === 0 ? x : undefined;

// Keeps only what the app understands, so a damaged file cannot break it
export const CLEAN = {
  days: (id, v) => isDate(id) && clean({
    weight: numIn(v.weight, 20, 400), steps: numIn(v.steps, 0, 2e5), move: numIn(v.move, 0, 2e4),
    bed: HM(v.bed), wake: HM(v.wake), sleep: numIn(v.sleep, 0, 24), note: str(v.note, 4000),
    kcalOk: v.kcalOk === true || undefined, proteinOk: v.proteinOk === true || undefined,
    h: v.h && clean(Object.fromEntries(Object.entries(v.h).map(([k, x]) => [k, flag(x)]))),
  }),
  meals: (id, v) => (isDate(v.date) || !v.date) && clean({
    id, date: v.date || '', time: HM(v.time), name: str(v.name) || 'Meal', kcal: numIn(v.kcal, 0, 2e4), protein: numIn(v.protein, 0, 2e3),
    photo: str(v.photo), note: str(v.note, 1000), food: str(v.food), src: str(v.src), at: isNum(v.at) ? v.at : 0,
  }),
  sessions: (id, v) => isDate(v.date) && typeof v.day === 'string' && {
    date: v.date, day: v.day,
    ex: Object.fromEntries(Object.entries(v.ex || {}).filter(([, x]) => isNum(x?.v)).map(([k, x]) => [k, clean({ v: x.v, r: isNum(x.r) ? x.r : undefined, n: str(x.n) })])),
  },
  weeks: (id, v) => isDate(id) && clean({
    ...Object.fromEntries(TAPE.map(t => [t.id, numIn(v[t.id], 5, 300)])), photo: v.photo === true || undefined, note: str(v.note, 1000),
  }),
};

export function parseBackup(text) {
  let rows; try { rows = JSON.parse(text); } catch { throw new Error('This file is not a Tracker backup.'); }
  if (!Array.isArray(rows) || rows[0]?.app !== 'tracker') throw new Error('This file is not a Tracker backup.');
  if (rows[0].format > 1) throw new Error('This backup comes from a newer version of the app. Update the app first.');
  const data = { days: {}, meals: {}, sessions: {}, weeks: {} }, photos = [];
  for (const r of rows.slice(1)) {
    if (!r || typeof r !== 'object') continue;
    if (TABLES.includes(r.k)) { const v = r.v && CLEAN[r.k](r.id, r.v); if (v) data[r.k][r.id] = v; }
    else if (r.k === 'photos' && r.v?.full) photos.push({ id: String(r.id), type: r.v.type, full: r.v.full, thumb: r.v.thumb });
    else if (KV.includes(r.k)) data[r.k] = r.v;
  }
  return { data, photos };
}

const list = (x, ok) => Array.isArray(x) && x.length && x.every(ok) ? x : null;
const named = x => x && typeof x.id === 'string' && typeof x.name === 'string';

export async function keepPhotos(photos) {
  for (const p of photos) {
    let full, thumb;
    try { full = typeof p.full === 'string' ? unb64(p.full) : p.full; thumb = p.thumb ? (typeof p.thumb === 'string' ? unb64(p.thumb) : p.thumb) : full; } catch { continue; }   // one damaged photo does not stop the rest
    await putPhoto({ full, thumb, type: p.type }, p.id);
  }
}

// Replaces everything in the app. Returns an undo.
export async function replaceAll({ data, photos = [] }) {
  imports++;
  const before = copy(Object.fromEntries([...KV, ...TABLES].map(k => [k, S[k]]))), wasFresh = S.fresh;
  try { await keepPhotos(photos); } catch { sweepPhotos().catch(() => {}); throw new Error('The photos do not fit in the free storage of this device. Nothing was changed.'); }
  const settings = { ...copy(SETTINGS) };
  for (const [k, v] of Object.entries(data.settings || {})) {
    if (!(k in SETTINGS)) continue;
    if (k === 'past') settings.past = Array.isArray(v) ? v.filter(x => x && isDate(x.until) && TARGETS.every(t => isNum(x[t]))).map(x => ({ until: x.until, ...Object.fromEntries(TARGETS.map(t => [t, clamp(x[t], ...LIMITS[t])])) })).sort((a, b) => a.until < b.until ? -1 : 1) : [];
    else if (k === 'start' || k === 'planStart') { if (isDate(v)) settings[k] = v; } else if (isNum(v)) settings[k] = LIMITS[k] ? clamp(v, ...LIMITS[k]) : v;
  }
  settings.kcalHigh = Math.max(settings.kcalLow, settings.kcalHigh); settings.dayStart = Math.round(settings.dayStart);
  settings.start = settings.start ? monday(settings.start) : monday(todayISO(settings.dayStart));
  const rows = Object.fromEntries(TABLES.map(t => [t, Object.fromEntries(Object.entries(data[t] || {}).map(([id, v]) => [id, v && CLEAN[t](id, v)]).filter(x => x[1]))]));
  put({
    ...rows, settings,
    habits: list(data.habits, named)?.map(h => ({ ...h, scored: Array.isArray(h.scored) ? h.scored.filter(Array.isArray) : undefined })) || copy(HABITS), foods: list(data.foods, named) || copy(FOODS),
    program: list(data.program, d => named(d) && Array.isArray(d.ex) && d.ex.every(named)) || copy(PROGRAM),
    push: list(data.push?.weeks, w => Array.isArray(w) && w.length === 2 && w.every(isNum)) ? { ...data.push, start: isDate(data.push.start) ? data.push.start : null } : copy(PUSH),
    meta: { ...before.meta, ...data.meta },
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
  if (S.storage === 'idb') await tx(STORES, 'readwrite', t => STORES.forEach(s => t.objectStore(s).clear()));
  else try { localStorage.removeItem(DB); } catch { /* nothing kept */ }
  urls.forEach(u => URL.revokeObjectURL(u)); urls.clear(); memory.clear();
  S.draft = null; apply({}, TABLES.map(() => ({}))); bump();
}

export async function usage() {
  try { const e = await navigator.storage.estimate(); return { used: e.usage, quota: e.quota, kept: await navigator.storage.persisted() }; } catch { return null; }
}
