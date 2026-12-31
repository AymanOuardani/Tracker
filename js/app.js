// Starts the app and draws the frame: tabs, pages, sheets, messages.
import { html, render, useEffect, useMemo, useState } from './vendor.js';
import { S, backup, boot, bump, retrySave, saveMeta, subscribe } from './store.js';
import { V, ask, close, goDate, goTab, hideToast, onView, open, refresh, toast } from './nav.js';
import { Icon } from './ui.js';
import { part, streaks } from './model.js';
import { todayISO } from './util.js';
import { call, native, on, setHaptics, tell } from './native.js';
import { checkTimer } from './act.js';
import { sync } from './remind.js';
import { readHealth } from './health.js';
import { Today } from './today.js';
import { Habits, TimerSheet } from './habits.js';
import { Food, Meal } from './food.js';
import { Training } from './training.js';
import { Progress } from './progress.js';
import { Internship } from './internship.js';
import { Start } from './start.js';
import { APP } from './config.js';

const TABS = [['today', 'Today', 'today', Today], ['habits', 'Habits', 'fire', Habits], ['food', 'Food', 'fork-knife', Food, 'food'], ['training', 'Training', 'barbell', Training, 'training'], ['progress', 'Progress', 'bars', Progress], ['internship', 'Internship', 'graduation-cap', Internship]];
const tabs = () => TABS.filter(t => !t[4] || part(S, t[4]));

const Tabs = ({ z, off }) => html`<nav class="tabs" role="tablist" aria-label="Sections" inert=${off} style=${{ zIndex: z }}>${tabs().map(([id, name, icon]) => html`<button type="button" role="tab" class=${V.tab === id ? 'at' : ''} aria-selected=${V.tab === id} onClick=${() => goTab(id)}><span><${Icon} n=${icon} s=${24} /></span>${name}</button>`)}</nav>`;

function App() {
  const [rev, setRev] = useState(0), [, look] = useState(0);
  useEffect(() => { const a = subscribe(r => setRev(r)), b = onView(() => look(x => x + 1)); look(x => x + 1); return () => { a(); b(); }; }, []);     // drawn once more: something may have changed since the first drawing
  const today = V.today, streak = useMemo(() => streaks(S, today), [rev, today]);
  const busy = V.stack.some(s => !s.out) || !!V.alert;
  useEffect(() => { document.documentElement.classList.toggle('locked', busy); }, [busy]);

  const View = (tabs().find(t => t[0] === V.tab) || TABS[0])[3], main = S.fresh ? html`<${Start} />` : html`<${View} key=${V.tab} streak=${streak} />`;
  const sheetUp = V.stack.some(s => s.kind !== 'page' && !s.out), first = V.stack.findIndex(s => s.kind !== 'page'), pages = first < 0 ? V.stack.length : first;
  const top = V.alert ? null : V.stack.filter(s => !s.out).at(-1);
  // Whatever lies underneath cannot be tapped or read out while something is open on top of it
  return html`<div inert=${busy} class=${V.stack.some(s => s.kind === 'page' && !s.out) ? 'under' : ''}>${main}</div>
    ${!S.fresh && html`<${Tabs} z=${39 + pages * 2} off=${sheetUp || !!V.alert} />`}
    ${V.stack.map(s => { const Layer = s.view, shut = () => close(s.id), at = 40 + V.stack.indexOf(s) * 2;
      return html`<div key=${s.id} class="layer" inert=${s !== top} style=${{ position: 'relative', zIndex: at }} ref=${el => { if (el && s.out) { const x = el.querySelector(':scope > .page, :scope > .sheet'); if (x && !x.classList.contains('out')) { x.style.animation = 'none'; x.classList.add('out'); } } }}>
        ${s.kind === 'sheet' && html`<div class=${'shade' + (s.out ? ' out' : '')} onClick=${shut} />`}<${Layer} ...${s.props} close=${shut} out=${!!s.out} streak=${streak} /></div>`; })}
    ${V.alert && html`<div class=${'shade' + (V.alert.out ? ' out' : '')} style="z-index:900" /><div class=${'alert' + (V.alert.out ? ' out' : '')} style="z-index:901" role="alertdialog" aria-label=${V.alert.title}>${V.alert.spin && html`<div class="spin" style="margin-bottom:14px" />`}<h2 class=${V.alert.spin ? 'center' : ''}>${V.alert.title}</h2>${V.alert.text && html`<p>${V.alert.text}</p>`}
      ${V.alert.actions.length > 0 && html`<div class=${'acts' + (V.alert.actions.length === 2 && V.alert.actions.every(a => a[1].length < 15) ? ' two' : '')}>${V.alert.actions.map(([k, label, kind]) => html`<button class=${'btn ' + (kind || '')} type="button" onClick=${() => V.alert?.pick(k)}>${label}</button>`)}</div>`}</div>`}
    ${(S.saveFailed || S.storage === 'memory') && html`<button class="unsaved" type="button" role="alert" onClick=${S.saveFailed ? unsaved : unkept}>${S.saveFailed ? 'Not saved yet' : 'Nothing is saved in this window'}</button>`}
    ${V.toast && html`<div class=${sheetUp ? 'over-sheet' : ''} style="position:relative;z-index:800"><div key=${V.toast.id} class=${'toast' + (V.toast.out ? ' out' : '')} role="status"><span>${V.toast.text}</span>${V.toast.label && html`<button type="button" onClick=${() => { const run = V.toast.run; hideToast(); run(); }}>${V.toast.label}</button>`}</div></div>`}`;
}

async function unsaved() {
  if (await ask({ title: 'Your last changes are not saved', text: 'The phone may be out of storage. Free some space, come back here and try again. They are lost if the app is closed before.', actions: [['go', 'Try again', 'go'], ['no', 'Later']] }) !== 'go') return;
  await retrySave(); toast(S.saveFailed ? 'Still not saved' : 'Saved');
}
const unkept = () => ask({ title: 'Nothing is saved in this window', text: 'This happens in private browsing, or when the browser blocks storage.', actions: [['ok', 'OK', 'go']] });

// ---------- The phone around it ----------

const root = document.documentElement;
function fit() {
  const v = window.visualViewport, kb = v ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0;
  root.style.setProperty('--kb', kb > 60 ? kb + 'px' : '0px');
}
window.visualViewport?.addEventListener('resize', fit); window.visualViewport?.addEventListener('scroll', fit); addEventListener('resize', fit);
// iOS can leave fixed bars shifted after the keyboard closes; a scroll to the same place settles them
addEventListener('focusout', () => setTimeout(() => { if (!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')) { scrollTo(scrollX, scrollY); fit(); } }, 80));
addEventListener('focusin', e => { if (e.target.closest?.('.sheet, .page, .hello') && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) setTimeout(() => e.target.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }), 340); });
for (const e of ['gesturestart', 'gesturechange']) document.addEventListener(e, x => x.preventDefault(), { passive: false });
document.addEventListener('touchstart', () => {}, { passive: true });          // lets :active styles work on iOS
addEventListener('keydown', e => { if (e.key === 'Escape') { const x = V.stack.filter(s => !s.out).at(-1); if (x && !V.alert) close(x.id); } });
// Links leave the app through the phone's own browser or mail
document.addEventListener('click', e => { const a = e.target.closest?.('a[href]'); if (a && native && !a.download) { e.preventDefault(); tell('open.url', { url: a.href }); } });

// Leaving the app saves the field that is still being typed in
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') document.activeElement?.blur?.(); else if (S.saveFailed) retrySave(); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => window.theme());

// A new day while the app stays open
function clock() {
  if (!S.ready) return;
  const t = todayISO(S.settings.dayStart);
  if (t !== V.today) { if (V.date === V.today) V.date = t; V.today = t; bump(); refresh(); sync(); }
}
setInterval(clock, 20000); setInterval(() => { if (S.timer?.start) checkTimer(); }, 1000);
const awake = () => { clock(); checkTimer(); };
for (const e of ['visibilitychange', 'pageshow', 'focus']) addEventListener(e, () => { if (document.visibilityState !== 'hidden') awake(); });
on('active', () => { window.theme(); awake(); }); on('text', d => window.textSize(+d.size));
// Opened from a reminder or the widget
on('open', d => { if (S.fresh) return; V.stack = []; if (V.tab !== 'today') goTab('today'); goDate(V.today); const t = S.timer; if (t && d?.habit === t.id) open('sheet', TimerSheet, { id: t.id }); });

// The app keeps its own daily copy, without photos, in its folder in Files
async function copyOfTheDay() {
  if (!native || S.fresh || S.meta.auto === V.today) return;
  try { await call('backup.save', { name: `${APP.name} ${V.today}.json`, text: await (await backup({ photos: false })).text() }); saveMeta({ auto: V.today }); } catch (e) { console.warn('Daily copy', e.message); }
}

// before: something to do once the diary is open and nothing is drawn yet
export async function run(before) {
  fit();
  await boot(); await before?.(); setHaptics(S.settings.haptics !== false);
  V.today = todayISO(S.settings.dayStart); V.date = V.today;
  // A meal left half typed when iOS closed the app
  const d = S.draft;
  if (d && !S.fresh && part(S, 'food') && (d.name || d.photo || d.kcal != null)) { V.tab = 'food'; open('sheet', Meal, { draft: d, date: d.date }); }
  render(html`<${App} />`, document.getElementById('app'));
  document.getElementById('boot')?.remove(); tell('ready', { theme: window.theme.now });
  checkTimer(); readHealth(); sync(); setTimeout(copyOfTheDay, 3000);
}
