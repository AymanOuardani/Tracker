// Settings, the habit editor, moving data in and out, and the first start.
import { html, useEffect, useState } from './vendor.js';
import { S, backup, eraseAll, parseBackup, replaceAll, save, saveMeta, saveSettings, usage } from './store.js';
import { V, ask, open, refresh, toast } from './nav.js';
import { Chev, GH, Ico, Icon, NumIn, Page, Sheet, Switch, Tick } from './ui.js';
import { COLORS, GROUPS, HABIT_ICONS, VERSION } from './defaults.js';
import { giveFile, isIOS, pickFile, preview, standalone, thumbOf } from './platform.js';
import { readTracker, writeWorkbook } from './xlsx.js';
import { clamp, diffDays, fmtDay, fmtShort, monday, num, plural, todayISO, uid } from './util.js';
import { setScore } from './model.js';
import { Program, PushPlan } from './training.js';
import { Usuals } from './food.js';

const Num = ({ k, name, note, unit, dec = 0, min, max, onSave }) => html`<label class="row"><span class="lab"><b>${name}</b>${note && html`<small>${note}</small>`}</span>
  <${NumIn} id=${'s-' + k} dec=${dec} value=${S.settings[k]} min=${min} max=${max} label=${name} onSave=${onSave || (v => v != null && saveSettings({ [k]: v }))} /><span class="unit">${unit}</span></label>`;
const Go = ({ icon, color, name, value, onClick }) => html`<button class="row sq" type="button" onClick=${onClick}><${Ico} n=${icon} c=${color} /><span class="lab">${name}</span>${value && html`<span class="val">${value}</span>`}<${Chev} /></button>`;
const DateRow = ({ k, name, note }) => html`<label class="row"><span class="lab"><b>${name}</b>${note && html`<small>${note}</small>`}</span><input class="pick" type="date" id=${'s-' + k} aria-label=${name} value=${S.settings[k] || ''}
  onChange=${e => { const v = e.currentTarget.value; saveSettings({ [k]: v ? (k === 'start' ? monday(v) : v) : k === 'start' ? S.settings.start : null }); }} /></label>`;

// Light and dark side by side with a check under each, and a switch to follow the iPhone
function Looks() {
  const auto = window.theme.now === 'auto', lit = document.documentElement.dataset.theme === 'light', pick = k => { window.theme(k); refresh(); };
  const look = (k, name, on, m) => html`<button type="button" aria-label=${name} aria-pressed=${on} onClick=${() => pick(k)}><span class="mock" style=${{ '--m1': m[0], '--m2': m[1], '--m3': m[2] }}><u /><u /><u /><s /></span>${name}<${Tick} on=${on} /></button>`;
  return html`<${GH}>Appearance<//><div class="card"><div class="looks">${look('light', 'Light', lit, ['#f2f2f7', '#fff', '#34c759'])}${look('dark', 'Dark', !lit, ['#000', '#2a2a2c', '#c1ff47'])}</div>
    <label class="row"><span class="lab"><b>Automatic</b><small>Follows your iPhone</small></span><${Switch} on=${auto} label="Automatic" onChange=${v => pick(v ? 'auto' : lit ? 'light' : 'dark')} /></label></div>`;
}

export function Settings({ close }) {
  const t = S.settings, last = S.meta.backup, age = last ? diffDays(V.today, last) : null;
  return html`<${Page} title="Settings" close=${close} head="Settings">
    <${Looks} />
    <${GH}>Daily targets<//><div class="card">
      <${Num} k="kcalLow" name="Calories, from" unit="kcal" min=${1500} max=${6000} onSave=${v => v != null && saveSettings({ kcalLow: v, kcalHigh: Math.max(v, t.kcalHigh) })} />
      <${Num} k="kcalHigh" name="Calories, to" unit="kcal" min=${1500} max=${7000} onSave=${v => v != null && saveSettings({ kcalHigh: v, kcalLow: Math.min(v, t.kcalLow) })} />
      <${Num} k="protein" name="Protein" unit="g" min=${20} max=${400} /><${Num} k="steps" name="Steps" unit="" min=${500} max=${100000} /><${Num} k="move" name="Move" note="Counts when the steps goal is missed" unit="kcal" min=${50} max=${5000} /><${Num} k="sleep" name="Sleep" unit="h" dec=${1} min=${4} max=${12} /></div>
    <${GH}>Weekly targets<//><div class="card"><${Num} k="lifts" name="Lifting sessions" unit="" min=${1} max=${7} /><${Num} k="tennis" name="Tennis sessions" unit="" min=${1} max=${7} /></div>
    <p class="foot">New targets count from today. Past days keep the targets they had.</p>
    <${GH}>Goal and plan<//><div class="card">
      <${Num} k="goalWeight" name="Goal weight" unit="kg" dec=${1} min=${40} max=${250} onSave=${v => saveSettings({ goalWeight: v })} /><${Num} k="goalWaist" name="Goal waist" unit="cm" dec=${1} min=${40} max=${200} onSave=${v => saveSettings({ goalWaist: v })} />
      <${Num} k="goalBF" name="Goal body fat" unit="%" dec=${1} min=${6} max=${50} onSave=${v => saveSettings({ goalBF: v })} /><${Num} k="height" name="Height" unit="cm" dec=${1} min=${120} max=${230} />
      <${DateRow} k="planStart" name="Plan starts" /><${Num} k="planWeight" name="Weight on that day" unit="kg" dec=${1} min=${30} max=${300} onSave=${v => saveSettings({ planWeight: v })} /><${Num} k="planRate" name="Planned loss a week" note="At most 1 kg" unit="kg" dec=${2} min=${0} max=${1} />
      <${DateRow} k="start" name="Week 1 starts" note="Always a Monday" /><${Num} k="weeks" name="Length, weeks" unit="" min=${1} max=${104} /></div>
    <${GH}>Make it yours<//><div class="card">
      <${Go} icon="list-checks" color="green" name="Daily habits" value=${String(S.habits.filter(h => !h.until).length)} onClick=${() => open('page', Habits)} /><${Go} icon="fork-knife" color="orange" name="Usual foods" value=${String(S.foods.length)} onClick=${() => open('page', Usuals)} />
      <${Go} icon="barbell" color="indigo" name="Workouts" value=${String(S.program.length)} onClick=${() => open('page', Program)} /><${Go} icon="pushup" color="pink" name="Push-ups plan" onClick=${() => open('page', PushPlan)} />
      <label class="row"><span class="lab"><b>A new day starts at</b><small>Until then, ticks count for the evening before</small></span><select id="s-dayStart" class="in" aria-label="A new day starts at" value=${String(t.dayStart)} onChange=${e => { saveSettings({ dayStart: +e.currentTarget.value }); V.today = todayISO(S.settings.dayStart); if (V.date > V.today) V.date = V.today; refresh(); }}>
        ${[0, 1, 2, 3, 4, 5, 6].map(h => html`<option value=${String(h)} selected=${h === t.dayStart}>${`0${h}:00`}</option>`)}</select></label></div>
    <${GH}>Your data<//><div class="card">
      <button class="row sq" type="button" onClick=${makeBackup}><${Ico} n="export" c="blue" /><span class="lab"><b>Back up</b><small class=${age == null || age > 14 ? 'warn' : ''}>${age == null ? 'Never backed up' : age === 0 ? 'Backed up today' : `Last backup ${plural(age, 'day')} ago`}</small></span><${Chev} /></button>
      <button class="row sq" type="button" onClick=${makeExcel}><${Ico} n="file-xls" c="green" /><span class="lab"><b>Export to Excel</b><small>Days, weeks, lifts and meals</small></span><${Chev} /></button>
      <button class="row sq" type="button" onClick=${() => chooseImport()}><${Ico} n="download-simple" c="orange" /><span class="lab"><b>Import</b><small>Your Excel tracker, or a backup of this app</small></span><${Chev} /></button></div>
    <p class="foot">${preview ? 'This is a preview. What you enter here stays here. To keep it, back up and import that file in the installed app.' : 'Everything is stored on this device only. Deleting the app’s icon deletes the data with it, so keep a backup in Files or iCloud Drive.'}</p>
    <${About} />
    <div class="card" style="margin-top:24px"><button class="row del" type="button" onClick=${erase}>Erase everything</button></div><//>`;
}

function About() {
  const [u, set] = useState(null), [off, setOff] = useState(null);
  useEffect(() => { usage().then(set); offline().then(setOff); }, []);
  return html`<${GH}>About<//><div class="card">
    <div class="row"><span class="lab">Version</span><span class="val">${VERSION}</span></div>
    <div class="row"><span class="lab">Works offline</span><span class=${off ? 'val good' : 'val'}>${preview ? 'Not in this preview' : off == null ? '…' : off ? 'Ready' : 'Not yet'}</span></div>
    <div class="row"><span class="lab">Storage used</span><span class="val">${S.storage !== 'idb' ? 'Limited in this browser' : u?.used != null ? `${num(u.used / 1048576, 1)} MB` : '–'}</span></div>
    ${!preview && 'serviceWorker' in navigator && html`<button class="row act" type="button" onClick=${checkUpdate}>Check for an update</button>`}</div>`;
}
export async function offline() {
  try { return !!(await navigator.serviceWorker?.getRegistration())?.active && (await caches.keys()).some(k => k.startsWith('tracker-')); } catch { return false; }
}
async function checkUpdate() {
  try { const r = await navigator.serviceWorker.getRegistration(); if (!r) throw 0; await r.update(); setTimeout(() => { if (!r.installing && !r.waiting) toast('You have the latest version'); }, 900); } catch { toast(navigator.onLine ? 'No update found' : 'You are offline'); }
}

// ---------- Files ----------

const wait = title => { const a = { id: uid(), title, spin: true, actions: [], pick() {} }; V.alert = a; refresh(); return () => { if (V.alert === a) { V.alert = null; refresh(); } }; };
const size = b => b.size > 1048576 ? `${num(b.size / 1048576, 1)} MB` : `${Math.max(1, Math.round(b.size / 1024))} KB`;

// The file is made first, then handed over from a fresh tap: iPhone only opens the share sheet straight from one
async function hand(blob, name, title) {
  if (await ask({ title, text: `${name}, ${size(blob)}. ${isIOS ? 'Choose “Save to Files” in the next window.' : ''}`, actions: [['go', isIOS ? 'Save or share' : 'Save', 'go'], ['no', 'Cancel']] }) !== 'go') return false;
  try { return await giveFile(blob, name) === 'saved'; } catch (e) { toast(e.message); return false; }
}
export async function makeBackup() {
  const stop = wait('Preparing the backup'); let b;
  try { b = await backup(); } catch { stop(); toast('The backup could not be made'); return; }
  stop();
  if (await hand(b, `Tracker backup ${V.today}.json`, 'Backup ready')) { saveMeta({ backup: V.today }); toast('Backed up'); }
}
async function makeExcel() {
  let b; try { b = writeWorkbook(S, V.today); } catch (e) { console.error(e); toast('The Excel file could not be made'); return; }
  if (await hand(b, `Tracker ${V.today}.xlsx`, 'Excel file ready')) toast('Exported');
}

export async function chooseImport() {
  const f = await pickFile('.xlsx,.json,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  if (f) await importFile(f);
}
export async function importFile(file) {
  const stop = wait('Reading the file'); let x;
  try {
    const buf = await file.arrayBuffer(), head = new Uint8Array(buf.slice(0, 2));
    x = head[0] === 0x50 && head[1] === 0x4b ? await readTracker(buf, thumbOf) : parseBackup(new TextDecoder().decode(buf));
  } catch (e) { stop(); await ask({ title: 'This file cannot be imported', text: e?.message || 'Try another file.', actions: [['ok', 'OK', 'go']] }); return false; }
  stop();
  const d = x.data, ds = Object.keys(d.days).sort(), shots = Object.values(d.meals).filter(m => m.photo).length;
  const text = [ds.length ? `${plural(ds.length, 'day')}, ${fmtShort(ds[0])} to ${fmtShort(ds.at(-1))}` : 'No days', `${plural(Object.keys(d.sessions).length, 'workout')}`, `${plural(Object.keys(d.weeks).length, 'week')} of measurements`, `${plural(shots, 'meal photo')}`].join('\n');
  const fresh = S.fresh;
  if (await ask({ title: 'Import this?', text: html`<span style="white-space:pre-line">${text}</span>${!fresh && html`<br /><br />It replaces everything now in the app.`}`, actions: [['go', 'Import', 'go'], ['no', 'Cancel']] }) !== 'go') return false;
  const end = wait('Importing');
  try {
    const undo = await replaceAll(x); end();
    V.date = V.today; refresh();
    if (fresh) toast('Your history is in'); else toast('Imported', 'Undo', () => undo());
    return true;
  } catch (e) { end(); await ask({ title: 'The import did not finish', text: e?.message || 'Nothing was changed.', actions: [['ok', 'OK', 'go']] }); return false; }
}
async function erase() {
  if (await ask({ title: 'Erase everything?', text: 'Days, meals, photos, workouts and settings are deleted from this device. This cannot be undone.', actions: [['yes', 'Erase', 'red'], ['no', 'Cancel']] }) !== 'yes') return;
  if (await ask({ title: 'Are you sure?', text: S.meta.backup ? `Your last backup is from ${fmtDay(S.meta.backup)}.` : 'You have never made a backup.', actions: [['yes', 'Erase everything', 'red'], ['no', 'Keep my data']] }) !== 'yes') return;
  await eraseAll(); V.stack = []; V.tab = 'today'; V.date = V.today; refresh(); toast('Everything is erased');
}

// ---------- Habits ----------

export function Habits({ close }) {
  return html`<${Page} title="Daily habits" close=${close} head="Daily habits">
    ${GROUPS.map(g => { const l = S.habits.filter(h => h.group === g.id && !h.until); return l.length > 0 && html`<${GH}>${g.name}<//><div class="card">${l.map(h => html`<button class="row sq" type="button" onClick=${() => open('sheet', HabitSheet, { id: h.id })}><${Ico} n=${h.icon} c=${h.color} />
      <span class="lab"><b>${h.name}</b><small>${h.weekly ? 'Counted by the week' : h.score ? 'Counts in the score' : 'Not in the score'}</small></span><${Chev} /></button>`)}</div>`; })}
    <button class="btn" style="margin-top:24px" type="button" onClick=${() => open('sheet', HabitSheet, {})}><${Icon} n="plus" s=${18} />Add a habit</button>
    <p class="foot">The score is out of 4 measured goals (steps or Move, sleep, calories, protein) plus every habit that counts in it.</p><//>`;
}

const FIXED = ['push', 'lift', 'tennis'];                     // the app has its own screens for these
function HabitSheet({ id, close }) {
  const old = S.habits.find(h => h.id === id), [h, set] = useState(old || { name: '', icon: 'check-circle', color: 'green', group: 'all', score: false }), up = p => set(x => ({ ...x, ...p }));
  const peers = S.habits.filter(x => x.group === old?.group && !x.until), i = peers.indexOf(old);
  const shift = k => { const l = [...S.habits], a = l.indexOf(S.habits.find(x => x.id === id)), b = l.indexOf(peers[clamp(i + k, 0, peers.length - 1)]); [l[a], l[b]] = [l[b], l[a]]; save('habits', l); };
  const done = () => {
    const x = { ...h, name: h.name.trim(), sub: h.sub?.trim() || undefined };
    save('habits', old ? S.habits.map(y => y.id === id ? setScore({ ...x, score: old.score }, !!x.score, V.today) : y) : [...S.habits, { ...x, id: 'h' + uid(), since: V.today }]); close();
  };
  const remove = async () => {
    if (await ask({ title: `Remove “${old.name}”?`, text: 'It disappears from today on. Past days keep it.', actions: [['yes', 'Remove', 'red'], ['no', 'Cancel']] }) !== 'yes') return;
    const before = S.habits; close(); save('habits', S.habits.map(y => y.id === id ? { ...y, until: V.today } : y)); toast(`${old.name} removed`, 'Undo', () => save('habits', before));
  };
  return html`<${Sheet} tall title=${old ? 'Habit' : 'New habit'} close=${close} off=${!h.name.trim()} done=${done}>
    <div class="card" style="margin-top:4px"><label class="row"><span>Name</span><input id="hname" class="text r" type="text" maxlength="40" autocapitalize="sentences" placeholder="Stretch 10 minutes" value=${h.name} onInput=${e => up({ name: e.currentTarget.value })} /></label>
    ${!FIXED.includes(id) && html`<label class="row"><span>Detail</span><input id="hsub" class="text r" type="text" maxlength="60" placeholder="Optional" value=${h.sub || ''} onInput=${e => up({ sub: e.currentTarget.value })} /></label>`}</div>
    <div class="chips" style="margin:14px 0">${GROUPS.map(g => html`<button class=${'chip' + (h.group === g.id ? ' on' : '')} type="button" aria-pressed=${h.group === g.id} onClick=${() => up({ group: g.id })}>${g.name}</button>`)}</div>
    <div class="card">${!h.weekly && html`<label class="row"><span class="lab"><b>Counts in the daily score</b></span><${Switch} on=${!!h.score} label="Counts in the daily score" onChange=${v => up({ score: v })} /></label>
      <label class="row"><span class="lab"><b>Every other day is enough</b><small>One day off keeps the streak</small></span><${Switch} on=${!!h.alt} label="Every other day is enough" onChange=${v => up({ alt: v })} /></label>`}
      ${!FIXED.includes(id) && html`<label class="row"><span class="lab"><b>Counted by the week</b><small>For things you do a few times a week</small></span><${Switch} on=${!!h.weekly} label="Counted by the week" onChange=${v => up({ weekly: v, score: v ? false : h.score, alt: v ? false : h.alt, perWeek: v ? h.perWeek || 2 : undefined })} /></label>`}
      ${h.weekly && !FIXED.includes(id) && html`<label class="row"><span class="lab">Times a week</span><${NumIn} value=${h.perWeek || 2} min=${1} max=${7} label="Times a week" onSave=${v => up({ perWeek: v || 1 })} /></label>`}</div>
    <div class="icons swatches" style="margin:16px 0 8px">${COLORS.map(c => html`<button type="button" class=${`c-${c}${h.color === c ? ' on' : ''}`} aria-label=${c} aria-pressed=${h.color === c} onClick=${() => up({ color: c })}><i /></button>`)}</div>
    <div class="icons" style="margin-bottom:18px">${HABIT_ICONS.map(n => html`<button type="button" class=${`c-${h.color}${h.icon === n ? ' on' : ''}`} aria-label=${n.replace(/-/g, ' ')} aria-pressed=${h.icon === n} onClick=${() => up({ icon: n })}><${Icon} n=${n} s=${24} /></button>`)}</div>
    ${old && html`<div class="fields" style="margin-bottom:10px"><button class="btn" type="button" disabled=${i <= 0} onClick=${() => shift(-1)}><${Icon} n="arrow-up" s=${18} />Up</button><button class="btn" type="button" disabled=${i === peers.length - 1} onClick=${() => shift(1)}><${Icon} n="arrow-down" s=${18} />Down</button></div>
      <button class="btn sub red" type="button" onClick=${remove}>Remove</button>`}<//>`;
}

// ---------- First start ----------

const Logo = () => html`<img class="logo" src="icons/icon-180.png" alt="" />`;

export const Welcome = ({ start }) => html`<main class="hello"><${Logo} /><h1>Tracker</h1>
  <p class="lead">Weight, food, training, habits and streaks in one place. Everything stays on this phone and works without internet.</p>
  <div class="steps"><div><span class="no"><${Icon} n="file-xls" s=${36} /></span><span><b>Bring your Excel tracker</b><br /><span class="dim">Every day, meal photo, workout and measurement comes with it.</span></span></div>
    <div><span class="no"><${Icon} n="database" s=${36} /></span><span><b>Or restore a backup</b><br /><span class="dim">The file made in Settings, Back up.</span></span></div></div>
  <div class="end"><button class="btn go" type="button" onClick=${chooseImport}>Choose a file</button><button class="btn sub" type="button" onClick=${start}>Start empty</button></div></main>`;

// Safari keeps its own copy of the data, so entries belong in the installed app
export const Install = ({ skip }) => html`<main class="hello"><${Logo} /><h1>Install Tracker</h1><p class="lead">Add it to your Home Screen. It then opens full screen like any app, and works offline.</p>
  <div class="steps"><div><span class="no"><${Icon} n="ios-share" s=${34} /></span><span><b>Tap the Share button</b><br /><span class="dim">In Safari’s bar. If you see ••• instead, tap it first.</span></span></div>
    <div><span class="no"><${Icon} n="plus" s=${32} /></span><span><b>Add to Home Screen</b><br /><span class="dim">Scroll down in the list if you don’t see it. Keep “Open as Web App” on, then tap Add.</span></span></div>
    <div><span class="no"><${Icon} n="device-mobile" s=${34} /></span><span><b>Open it from the new icon</b><br /><span class="dim">Once with internet. After that it also opens offline.</span></span></div></div>
  <div class="end"><button class="btn sub" type="button" onClick=${skip}>Use it here instead</button></div></main>`;

export const wantsInstall = () => isIOS && !standalone() && !preview;
