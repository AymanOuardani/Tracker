// Starts the app and draws the frame: tabs, pages, sheets, messages.
import { html, render, useEffect, useMemo, useState } from './vendor.js';
import { S, boot, bump, keepPhotos, parseBackup, replaceAll, retrySave, save, saveSettings, subscribe } from './store.js';
import { V, ask, close, goTab, hideToast, onView, open, refresh, toast } from './nav.js';
import { Icon } from './ui.js';
import { streaks } from './model.js';
import { monday, todayISO } from './util.js';
import { preview, standalone } from './platform.js';
import { Today } from './today.js';
import { Food, Meal } from './food.js';
import { Training } from './training.js';
import { Streaks } from './streaks.js';
import { Progress } from './progress.js';
import { Install, wantsInstall, Welcome } from './settings.js';

const TABS = [['today', 'Today', 'calendar-check', Today], ['food', 'Food', 'fork-knife', Food], ['training', 'Training', 'barbell', Training], ['streaks', 'Streaks', 'fire', Streaks], ['progress', 'Progress', 'chart-line-up', Progress]];
let skipInstall = false;

function App() {
  const [rev, setRev] = useState(0), [, look] = useState(0);
  useEffect(() => { const a = subscribe(r => setRev(r)), b = onView(() => look(x => x + 1)); return () => { a(); b(); }; }, []);
  const today = V.today, streak = useMemo(() => streaks(S, today), [rev, today]);
  const busy = V.stack.some(s => !s.out) || !!V.alert;
  useEffect(() => { document.documentElement.classList.toggle('locked', busy); }, [busy]);

  let main;
  if (wantsInstall() && !skipInstall && S.fresh) main = html`<${Install} skip=${() => { skipInstall = true; refresh(); }} />`;
  else if (S.fresh) main = html`<${Welcome} start=${() => { save('push', { ...S.push, start: monday(V.today) }); saveSettings({ start: monday(V.today) }); }} />`;
  else {
    const View = TABS.find(t => t[0] === V.tab)[3];
    main = html`<${View} key=${V.tab} streak=${streak} /><div class="fade" />
      <nav class="tabs" role="tablist" aria-label="Sections">${TABS.map(([id, name, icon]) => html`<button type="button" role="tab" aria-selected=${V.tab === id} onClick=${() => goTab(id)}><${Icon} n=${icon} s=${25} />${name}</button>`)}</nav>`;
  }
  const sheetUp = V.stack.some(s => s.kind !== 'page' && !s.out);
  const top = V.alert ? null : V.stack.filter(s => !s.out).at(-1);
  // Whatever lies underneath cannot be tapped or read out while something is open on top of it
  return html`<div inert=${busy}>${main}</div>
    ${V.stack.map(s => { const View = s.view, shut = () => close(s.id), at = 40 + V.stack.indexOf(s) * 2;
      return html`<div key=${s.id} class="layer" inert=${s !== top} style=${{ position: 'relative', zIndex: at }} ref=${el => { if (el && s.out) { const x = el.querySelector(':scope > .page, :scope > .sheet'); if (x && !x.classList.contains('out')) { x.style.animation = 'none'; x.classList.add('out'); } } }}>
        ${s.kind === 'sheet' && html`<div class=${'shade' + (s.out ? ' out' : '')} onClick=${shut} />`}<${View} ...${s.props} close=${shut} out=${!!s.out} streak=${streak} /></div>`; })}
    ${V.alert && html`<div class=${'shade' + (V.alert.out ? ' out' : '')} style="z-index:900" /><div class=${'alert' + (V.alert.out ? ' out' : '')} style="z-index:901" role="alertdialog" aria-label=${V.alert.title}>${V.alert.spin && html`<div class="spin" style="margin-bottom:14px" />`}<h2>${V.alert.title}</h2>${V.alert.text && html`<p>${V.alert.text}</p>`}
      ${V.alert.actions.length > 0 && html`<div class="acts">${V.alert.actions.map(([k, label, kind]) => html`<button class=${'btn ' + (kind || '')} type="button" onClick=${() => V.alert?.pick(k)}>${label}</button>`)}</div>`}</div>`}
    ${!preview && (S.saveFailed || S.storage === 'memory') && html`<button class="unsaved" type="button" role="alert" onClick=${S.saveFailed ? unsaved : unkept}>${S.saveFailed ? 'Not saved yet' : 'Nothing is saved in this window'}</button>`}
    ${V.toast && html`<div class=${sheetUp || V.stack.length ? 'over-sheet' : ''} style="position:relative;z-index:800"><div key=${V.toast.id} class=${'toast' + (V.toast.out ? ' out' : '')} role="status"><span>${V.toast.text}</span>${V.toast.label && html`<button type="button" onClick=${() => { const run = V.toast.run; hideToast(); run(); }}>${V.toast.label}</button>`}</div></div>`}`;
}

async function unsaved() {
  if (await ask({ title: 'Your last changes are not saved', text: 'The phone may be out of storage. Free some space, come back here and try again. They are lost if the app is closed before.', actions: [['go', 'Try again', 'go'], ['no', 'Later']] }) !== 'go') return;
  await retrySave(); toast(S.saveFailed ? 'Still not saved' : 'Saved');
}
const unkept = () => ask({ title: 'Nothing is saved in this window', text: 'This happens in private browsing, or when the browser blocks storage. Open the app from its Home Screen icon.', actions: [['ok', 'OK', 'go']] });

// ---------- The phone around it ----------

const root = document.documentElement;
function fit() {
  const v = window.visualViewport;
  const kb = v ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0;
  root.style.setProperty('--kb', kb > 60 ? kb + 'px' : '0px');
  // Some iOS versions start a Home Screen app below the status bar yet still report its height as an inset
  if (standalone() && innerHeight > innerWidth) root.style.setProperty('--st', screen.height - innerHeight > 24 ? '0px' : 'env(safe-area-inset-top, 0px)');
}
window.visualViewport?.addEventListener('resize', fit);
window.visualViewport?.addEventListener('scroll', fit);
addEventListener('resize', fit);
// iOS can leave fixed bars shifted after the keyboard closes; a scroll to the same place settles them
addEventListener('focusout', () => setTimeout(() => { if (!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')) { scrollTo(scrollX, scrollY); fit(); } }, 80));
addEventListener('focusin', e => { if (e.target.closest?.('.sheet, .page') && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) setTimeout(() => e.target.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }), 340); });
// Safari can ignore the no-zoom setting in index.html, so the pinch itself is cancelled too
for (const e of ['gesturestart', 'gesturechange']) document.addEventListener(e, x => x.preventDefault(), { passive: false });
document.addEventListener('touchstart', () => {}, { passive: true });          // lets :active styles work on iOS
addEventListener('keydown', e => { if (e.key === 'Escape') { const x = V.stack.filter(s => !s.out).at(-1); if (x && !V.alert) close(x.id); } });

// Leaving the app saves the field that is still being typed in
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') document.activeElement?.blur?.(); else if (S.saveFailed) retrySave(); });

// Automatic appearance follows the iPhone; some iOS versions only report the change when the app is opened again
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => theme());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') theme(); });

// A new day while the app stays open
function clock() {
  const t = todayISO(S.settings.dayStart);
  if (t === V.today) return;
  if (V.date === V.today) V.date = t;
  V.today = t; bump(); refresh();
}
setInterval(clock, 30000);
for (const e of ['visibilitychange', 'pageshow', 'focus']) addEventListener(e, () => { if (S.ready && document.visibilityState !== 'hidden') { clock(); seekUpdate(); } });

let seen = 0;
function seekUpdate() {
  if (preview || Date.now() - seen < 36e5) return; seen = Date.now();
  navigator.serviceWorker?.getRegistration().then(r => r?.update()).catch(() => {});
}
function worker() {
  if (preview || !('serviceWorker' in navigator)) return;
  const had = !!navigator.serviceWorker.controller; let moving = false;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => {
    seen = Date.now();
    const offer = w => { if (w && had) toast('A new version is ready', 'Update', () => { moving = true; w.postMessage('go'); }); };
    if (r.waiting) offer(r.waiting);
    r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') offer(r.waiting || w); }); });
  }).catch(e => console.warn('Offline mode is not available here', e));
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (moving) location.reload(); });
}

async function seed() {
  const src = document.querySelector('meta[name="tracker-seed"]')?.content;
  if (!src || (!S.fresh && S.storage === 'idb')) return;
  try {
    const x = parseBackup(await (await fetch(src)).text());
    if (S.fresh) await replaceAll(x); else await keepPhotos(x.photos);        // without a database, photos live in memory only
  } catch (e) { console.warn('No starting data', e); }
}

(async () => {
  fit();
  await boot(); await seed();
  V.today = todayISO(S.settings.dayStart); V.date = V.today;
  // A meal left half typed when iOS closed the app
  const d = S.draft;
  if (d && !S.fresh && (d.name || d.photo || d.kcal != null)) { V.tab = 'food'; open('sheet', Meal, { draft: d, date: d.date }); }
  render(html`<${App} />`, document.getElementById('app'));
  document.getElementById('boot')?.remove();
  worker();
})();
