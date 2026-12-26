// The version that installs from the browser: it brings along the diary of the app that was here before (Tracker),
// keeps itself up to date, and sits right under the iPhone's status bar.
import { run } from './app.js';
import { S, fromTracker, replaceAll, saveMeta, settled } from './store.js';
import { ask, toast } from './nav.js';

const OLD = 'tracker', standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// ---------- Moving in ----------

function openOld() {
  return new Promise(res => {
    const r = indexedDB.open(OLD);
    r.onupgradeneeded = () => r.transaction.abort();      // it was never there, and is not made now
    r.onsuccess = () => res(r.result); r.onerror = r.onblocked = () => res(null);
  });
}
const all = (db, name) => new Promise((res, rej) => {
  const t = db.transaction(name, 'readonly').objectStore(name), k = t.getAllKeys(), v = t.getAll();
  v.onsuccess = () => res(Object.fromEntries(k.result.map((key, i) => [key, v.result[i]]))); v.onerror = () => rej(v.error);
});
// Reads the old diary without changing anything in it
export async function readOld() {
  if (indexedDB.databases && !(await indexedDB.databases()).some(d => d.name === OLD)) return null;
  const db = await openOld(); if (!db) return null;
  try {
    if (!db.objectStoreNames.contains('kv')) return null;
    const kv = await all(db, 'kv'); if (!kv.settings) return null;
    const [days, meals, sessions, weeks, full, thumbs] = await Promise.all(['days', 'meals', 'sessions', 'weeks', 'photos', 'thumbs'].map(n => all(db, n)));
    const data = { settings: kv.settings, habits: kv.habits, foods: kv.foods, program: kv.program, push: kv.push, days, meals, sessions, weeks };
    fromTracker(data);
    return { data, photos: Object.entries(full).map(([id, p]) => ({ id, type: p.type, full: p.buf, thumb: thumbs[id]?.buf || p.buf })), meta: kv.meta || {} };
  } finally { db.close(); }
}
const count = o => Object.keys(o).length;

let moved = null;
async function moveIn() {
  if (!S.fresh || S.storage !== 'idb') return;
  let old;
  try {
    old = await readOld(); if (!old) return;
    await replaceAll(old); saveMeta({ backup: old.meta.backup, nudge: old.meta.nudge, fast: old.meta.fast }); await settled();
    moved = { days: count(S.days), meals: count(S.meals), workouts: count(S.sessions), photos: old.photos.length, all: count(S.days) === count(old.data.days) && count(S.meals) === count(old.data.meals) && count(S.sessions) === count(old.data.sessions) && count(S.weeks) === count(old.data.weeks) && S.habits.length === old.data.habits.length };
  } catch (e) { console.warn('The old diary did not move', e); moved = { error: e?.message || String(e) }; }
}
function tell() {
  if (!moved) return;
  if (moved.error) return ask({ title: 'Your old diary is still there', text: `It could not be moved over yet: ${moved.error} Nothing in it was changed.`, actions: [['go', 'Try again', 'go'], ['no', 'Later']] }).then(k => k === 'go' && location.reload());
  ask({ title: 'Your diary moved in', text: `${moved.days} days, ${moved.meals} meals, ${moved.photos} photos and ${moved.workouts} workouts are here.${moved.all ? '' : ' Some records were damaged and stayed behind.'} The old diary is untouched, as a safety copy.`, actions: [['ok', 'Show me', 'go']] });
}

// ---------- Keeping up to date ----------

let seen = 0;
const look = () => { if (Date.now() - seen < 36e5) return; seen = Date.now(); navigator.serviceWorker?.getRegistration().then(r => r?.update()).catch(() => {}); };
addEventListener('visibilitychange', () => { if (document.visibilityState !== 'hidden') look(); }); addEventListener('focus', look);
function worker() {
  if (!('serviceWorker' in navigator)) return;
  const had = !!navigator.serviceWorker.controller; let moving = false;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => {
    seen = Date.now();
    const offer = w => { if (w && had) toast('A new version is ready', 'Update', () => { moving = true; w.postMessage('go'); }); };
    if (r.waiting) offer(r.waiting);
    r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') offer(r.waiting || w); }); });
  }).catch(e => console.warn('Offline mode is not available here', e));
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (moving) location.reload(); });
}
window.checkUpdate = async () => {
  try { const r = await navigator.serviceWorker.getRegistration(); await r.update(); setTimeout(() => { if (!r.installing && !r.waiting) toast('You have the latest version'); }, 900); } catch { toast(navigator.onLine ? 'No update found' : 'You are offline'); }
};

// Some iOS versions start a Home Screen app below the status bar yet still report its height as an inset
const root = document.documentElement;
function sit() {
  if (!standalone() || innerHeight <= innerWidth) return;
  const below = screen.height - innerHeight > 18; root.style.setProperty('--st', below ? '0px' : 'env(safe-area-inset-top, 0px)'); root.style.setProperty('--top', below ? '4px' : 'max(var(--st), 10px)');
}
addEventListener('resize', sit); sit();

await run(moveIn); tell(); worker();
