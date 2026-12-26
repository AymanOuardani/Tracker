// Settings: what is tracked, targets, reminders, the iPhone's own features, and the data itself.
import { html, useEffect, useState } from './vendor.js';
import { S, backup, eraseAll, parseBackup, replaceAll, saveMeta, saveSettings, usage } from './store.js';
import { V, ask, open, refresh, toast } from './nav.js';
import { Chev, GH, Ico, NumIn, Page, Seg, Sheet, Switch } from './ui.js';
import { Mark } from './mark.js';
import { PARTS, VERSION } from './defaults.js';
import { giveFile, isPhone, pickFile } from './platform.js';
import { writeWorkbook } from './xlsx.js';
import { diffDays, fmtDay, fmtShort, isDate, isNum, num, plural, todayISO, uid } from './util.js';
import { cm, kg } from './units.js';
import { lowestGoal, part, weights } from './model.js';
import { call, haptic, native, setHaptics, tell } from './native.js';
import { allowReminders } from './remind.js';
import { connectHealth, wanted } from './health.js';
import { APP } from './config.js';
import { How, Licences, Privacy, Sources } from './about.js';
import { Program } from './training.js';
import { Usuals } from './food.js';

const Num = ({ k, name, note, unit, dec = 0, min, max, u, onSave }) => html`<label class="row"><span class="lab"><b>${name}</b>${note && html`<small>${note}</small>`}</span>
  <${NumIn} id=${'s-' + k} dec=${dec} value=${u ? u.out(S.settings[k]) : S.settings[k]} min=${u ? u.out(min) : min} max=${u ? u.out(max) : max} label=${name} onSave=${v => { const x = u && v != null ? u.in(v) : v; onSave ? onSave(x) : x != null && saveSettings({ [k]: x }); }} /><span class="unit">${u ? u.unit : unit}</span></label>`;
const Go = ({ icon, color = 'white', name, note, value, warn, onClick }) => html`<button class="row sq" type="button" onClick=${onClick}><${Ico} n=${icon} c=${color} /><span class="lab"><b>${name}</b>${note && html`<small class=${warn ? 'warn' : ''}>${note}</small>`}</span>${value && html`<span class="val">${value}</span>`}<${Chev} /></button>`;
const Flip = ({ icon, color = 'white', name, note, on, onChange }) => html`<label class="row sq"><${Ico} n=${icon} c=${color} on=${on} /><span class="lab"><b>${name}</b>${note && html`<small>${note}</small>`}</span><${Switch} on=${on} label=${name} onChange=${onChange} /></label>`;

// A goal below a healthy weight is not accepted, and the plan follows the goal
export async function setGoalWeight(v) {
  const low = lowestGoal(S.settings.height);
  if (isNum(v) && low && v < low) { await ask({ title: 'That is below a healthy weight', text: `For your height, ${num(kg.out(low), 1)} ${kg.unit} is the lowest goal the app accepts (body mass index 18.5). If you feel you need to weigh less, please talk to a doctor.`, actions: [['ok', 'OK', 'go']] }); refresh(); return false; }
  saveSettings({ goalWeight: v }); return true;
}
export const dayHours = [0, 1, 2, 3, 4, 5, 6];

function Looks() {
  const now = window.theme.now, pick = k => { window.theme(k); tell('theme', { style: k }); haptic('light'); refresh(); };
  const look = (k, name, bg, fg) => html`<button type="button" aria-pressed=${now === k} onClick=${() => pick(k)}><span class="mock" style=${{ background: bg, color: fg }}><${Mark} s=${44} /></span>${name}</button>`;
  return html`<${GH}>Look<//><div class="card"><div class="looks">${look('dark', 'Black', '#000', '#fff')}${look('light', 'White', '#fff', '#000')}${look('auto', 'Automatic', 'linear-gradient(115deg, #000 50%, #fff 50%)', '#8a8a8a')}</div></div>`;
}

export function Settings({ close }) {
  const t = S.settings, on = id => part(S, id), last = S.meta.backup, age = last ? diffDays(V.today, last) : null, turn = (id, v) => { saveSettings({ parts: { [id]: v } }); haptic('light'); };
  return html`<${Page} title="Settings" close=${close} head="Settings">
    <${Looks} />
    <${GH}>What you track<//><div class="card"><div class="row sq"><${Ico} n="check-circle" c="green" /><span class="lab"><b>Habits</b><small>Always on</small></span></div>
      ${PARTS.map(p => html`<${Flip} icon=${p.icon} color=${p.color} name=${p.name} note=${p.text} on=${on(p.id)} onChange=${v => turn(p.id, v)} />`)}</div>
    <p class="foot">Switching something off hides it. Nothing is deleted.</p>

    ${(on('activity') || on('sleep') || on('food') || on('training')) && html`<${GH}>Goals<//><div class="card">
      ${on('activity') && html`<${Num} k="steps" name="Steps" unit="" min=${500} max=${100000} /><${Num} k="move" name="Active calories" note="Counts on days with fewer steps" unit="kcal" min=${50} max=${5000} />`}
      ${on('sleep') && html`<${Num} k="sleep" name="Sleep" unit="h" dec=${1} min=${4} max=${12} />`}
      ${on('food') && html`<${Num} k="kcalLow" name="Calories, from" unit="kcal" min=${1200} max=${6000} onSave=${v => v != null && saveSettings({ kcalLow: v, kcalHigh: Math.max(v, t.kcalHigh) })} /><${Num} k="kcalHigh" name="Calories, to" unit="kcal" min=${1200} max=${7000} onSave=${v => v != null && saveSettings({ kcalHigh: v, kcalLow: Math.min(v, t.kcalLow) })} /><${Num} k="protein" name="Protein" unit="g" min=${20} max=${400} />`}
      ${on('training') && html`<${Num} k="workouts" name="Workouts a week" unit="" min=${1} max=${7} />`}</div>
    <p class="foot">New goals count from today. Past days keep the goals they had.${on('food') ? ' The app does not go under 1,200 kcal.' : ''}</p>`}
    ${on('body') && html`<${GH}>Body<//><div class="card"><${Go} icon="scales" color="purple" name="Height, goal and plan" value=${isNum(t.goalWeight) ? `${num(kg.out(t.goalWeight), 1)} ${kg.unit}` : ''} onClick=${() => open('page', BodyPage)} /></div>`}
    ${(on('food') || on('training')) && html`<${GH}>Lists<//><div class="card">${on('food') && html`<${Go} icon="fork-knife" color="orange" name="Usual foods" value=${String(S.foods.length)} onClick=${() => open('page', Usuals)} />`}${on('training') && html`<${Go} icon="barbell" color="cyan" name="Workouts" value=${String(S.program.length)} onClick=${() => open('page', Program)} />`}</div>`}

    <${GH}>Reminders<//><div class="card"><${Flip} icon="bell" color="yellow" name="Evening check" note="One quiet reminder if something is left" on=${!!t.evening} onChange=${v => { saveSettings({ evening: v ? '21:00' : null }); if (v) allowReminders(); }} />
      ${t.evening && html`<label class="row"><span class="lab">At</span><input class="pick" type="time" aria-label="Time of the evening check" value=${t.evening} onChange=${e => e.currentTarget.value && saveSettings({ evening: e.currentTarget.value })} /></label>`}</div>
    <p class="foot">${native ? 'Each habit can have its own reminders. Open the habit and tap Edit.' : 'Reminders arrive in the iPhone app.'}</p>

    ${native && html`<${GH}>iPhone<//><div class="card">
      <${Flip} icon="heartbeat" color="pink" name="Apple Health" note=${wanted().length ? 'Reads what you track here. Writes nothing.' : 'Switch on activity, sleep or weight first'} on=${t.health} onChange=${toggleHealth} />
      <${Flip} icon="lock" name="Lock the app" note="Face ID, Touch ID or your passcode" on=${t.lock} onChange=${toggleLock} />
      <${Flip} icon="hand-tap" name="Vibration" note="A light tap when something is ticked" on=${t.haptics !== false} onChange=${v => { saveSettings({ haptics: v }); setHaptics(v); haptic('tick'); }} /></div>
    ${t.health && html`<p class="foot">To change what is read: Health app, your picture, Apps, ${APP.name}.</p>`}`}

    <${GH}>Details<//><div class="card"><div class="row"><span class="lab">Units</span><div style="width:200px"><${Seg} label="Units" value=${t.units} options=${[['metric', 'kg, cm'], ['imperial', 'lb, in']]} onPick=${v => saveSettings({ units: v })} /></div></div>
      <label class="row"><span class="lab"><b>A new day starts at</b><small>Until then, ticks count for the evening before</small></span><select id="s-dayStart" class="in" aria-label="A new day starts at" value=${String(t.dayStart)} onChange=${e => { saveSettings({ dayStart: +e.currentTarget.value }); V.today = todayISO(S.settings.dayStart); if (V.date > V.today) V.date = V.today; refresh(); }}>
        ${dayHours.map(h => html`<option value=${String(h)} selected=${h === t.dayStart}>${`0${h}:00`}</option>`)}</select></label></div>

    <${GH}>Your data<//><div class="card">
      <${Go} icon="export" color="blue" name="Back up" note=${age == null ? 'Everything in one file, photos included' : age === 0 ? 'Backed up today' : `Last backup ${plural(age, 'day')} ago`} warn=${age > 30} onClick=${makeBackup} />
      <${Go} icon="download-simple" color="orange" name="Restore a backup" onClick=${() => native ? open('sheet', Restore) : chooseImport()} />
      <${Go} icon="file-xls" color="green" name="Export to Excel" onClick=${makeExcel} /></div>
    <p class="foot">${native ? 'Everything stays on this iPhone. The app also keeps a daily copy without photos for a week, in Files, On My iPhone, ' + APP.name + '.' : 'Everything stays in this browser.'}</p>

    <${GH}>Help<//><div class="card"><${Go} icon="question" name="How it works" onClick=${() => open('page', How)} /><${Go} icon="books" name="Sources and method" onClick=${() => open('page', Sources)} /><${Go} icon="shield-check" name="Privacy" onClick=${() => open('page', Privacy)} />
      ${APP.support && html`<${Go} icon="envelope" name="Write to us" onClick=${write} />`}<${Go} icon="file-text" name="Licences" onClick=${() => open('page', Licences)} /></div>
    <div class="card" style="margin-top:24px"><button class="row del" type="button" onClick=${erase}>Erase everything</button></div>
    <${About} /><//>`;
}

function About() {
  const [u, set] = useState(null);
  useEffect(() => { usage().then(set); }, []);
  return html`<div style="display:grid;justify-items:center;gap:8px;padding:34px 0 6px" class="dim"><${Mark} s=${44} /><span style="font-size:13px">${APP.name} ${VERSION}${u?.used ? ` · ${num(u.used / 1048576, 1)} MB on this device` : ''}</span>${window.checkUpdate && html`<button class="link" type="button" onClick=${window.checkUpdate}>Check for an update</button>`}</div>`;
}
const write = () => { const u = `mailto:${APP.support}?subject=${encodeURIComponent(`${APP.name} ${VERSION}`)}`; native ? tell('open.url', { url: u }) : (location.href = u); };

async function toggleHealth(v) {
  if (!v) { saveSettings({ health: false }); toast('Health is no longer read'); return; }
  if (!wanted().length) { toast('Switch on activity, sleep or weight first'); refresh(); return; }
  try { const n = await connectHealth(); toast(n ? `${plural(n, 'day')} filled in from Health` : 'Connected. Nothing new to read'); } catch (e) { saveSettings({ health: false }); await ask({ title: 'Health is not available', text: e.message, actions: [['ok', 'OK', 'go']] }); }
}
async function toggleLock(v) {
  try { const ok = await call('lock.set', { on: v }); saveSettings({ lock: ok ? v : !v }); if (!ok) toast(v ? 'Not switched on' : 'Still locked'); } catch (e) { saveSettings({ lock: !v }); toast(e.message); }
}

// ---------- Body ----------

export function BodyPage({ close }) {
  const t = S.settings, us = t.units === 'imperial', last = weights(S).at(-1), way = isNum(t.goalWeight) && isNum(t.planWeight) ? Math.sign(t.goalWeight - t.planWeight) : 0;
  const start = v => saveSettings(v ? { planStart: V.today, planWeight: last?.v ?? t.planWeight, planRate: t.planRate || .5 } : { planStart: null });
  return html`<${Page} title="Body" close=${close} head="Body">
    <div class="card"><${Num} k="height" name="Height" dec=${1} min=${100} max=${230} u=${cm} onSave=${v => saveSettings({ height: v })} />
      <div class="row"><span class="lab"><b>Sex</b><small>Only for the body fat formula</small></span><div style="width:180px"><${Seg} label="Sex" value=${t.sex} options=${[['f', 'Female'], ['m', 'Male']]} onPick=${v => saveSettings({ sex: v })} /></div></div></div>
    <${GH}>Goals<//><div class="card"><${Num} k="goalWeight" name="Weight" dec=${1} min=${35} max=${300} u=${kg} onSave=${setGoalWeight} /><${Num} k="goalWaist" name="Waist" dec=${1} min=${40} max=${200} u=${cm} onSave=${v => saveSettings({ goalWaist: v })} /><${Num} k="goalBF" name="Body fat" unit="%" dec=${1} min=${6} max=${50} onSave=${v => saveSettings({ goalBF: v })} /></div>
    <p class="foot">All optional. Leave a field empty to have no goal.</p>
    <${GH}>Plan<//><div class="card"><label class="row"><span class="lab"><b>Follow a plan</b><small>A line from today’s weight to your goal</small></span><${Switch} on=${!!t.planStart} label="Follow a plan" onChange=${start} /></label>
      ${t.planStart && html`<label class="row"><span class="lab">Starts</span><input class="pick" type="date" aria-label="Plan starts" value=${t.planStart} onChange=${e => isDate(e.currentTarget.value) && saveSettings({ planStart: e.currentTarget.value })} /></label>
        <${Num} k="planWeight" name="Weight on that day" dec=${1} min=${30} max=${300} u=${kg} onSave=${v => saveSettings({ planWeight: v })} /><${Num} k="planRate" name=${way > 0 ? 'Gain a week' : 'Loss a week'} note=${us ? 'At most 2.2 lb' : 'At most 1 kg'} dec=${2} min=${.05} max=${1} u=${kg} />`}</div>
    <p class="foot">A slow plan is easier to keep. Talk to a doctor first if you are pregnant, have a condition or have had an eating disorder.</p><//>`;
}

// ---------- Files ----------

const wait = title => { const a = { id: uid(), title, spin: true, actions: [], pick() {} }; V.alert = a; refresh(); return () => { if (V.alert === a) { V.alert = null; refresh(); } }; };

export async function makeBackup() {
  const stop = wait('Preparing the backup'); let b;
  try { b = await backup(); } catch { stop(); toast('The backup could not be made'); return; }
  stop(); if (await hand(b, `${APP.name} backup ${V.today}.json`, 'Backup ready')) { saveMeta({ backup: V.today }); toast('Backed up'); }
}
async function makeExcel() {
  let b; try { b = writeWorkbook(S, V.today); } catch (e) { console.error(e); toast('The Excel file could not be made'); return; }
  if (await hand(b, `${APP.name} ${V.today}.xlsx`, 'Excel file ready')) toast('Exported');
}
// In a browser the file is made first, then handed over from a fresh tap: the share sheet only opens straight from one
async function hand(blob, name, title) {
  if (!native && isPhone && await ask({ title, text: `${name}`, actions: [['go', 'Save or share', 'go'], ['no', 'Cancel']] }) !== 'go') return false;
  try { return await giveFile(blob, name) === 'saved'; } catch (e) { toast(e.message); return false; }
}

// The copies the app makes by itself, or a file
export function Restore({ close }) {
  const [list, set] = useState(null);
  useEffect(() => { call('backup.list').then(set, () => set([])); }, []);
  const read = async n => { close(); try { await importFile(new Blob([await call('backup.read', { name: n })])); } catch (e) { toast(e.message); } };
  return html`<${Sheet} title="Restore" close=${close}><div class="card"><button class="row sq" type="button" onClick=${() => { close(); chooseImport(); }}><${Ico} n="file-text" on=${false} /><span class="lab"><b>Choose a file</b><small>A backup you made</small></span><${Chev} /></button></div>
    ${list?.length > 0 && html`<${GH}>Copies made by the app<//><div class="card">${list.map(x => html`<button class="row" type="button" onClick=${() => read(x.name)}><span class="lab"><b>${isDate(x.date) ? fmtDay(x.date) : x.name}</b><small>Without photos, ${Math.max(1, Math.round(x.size / 1024))} KB</small></span><${Chev} /></button>`)}</div>`}<//>`;
}
export async function chooseImport() {
  const f = await pickFile('.json,application/json');
  return f ? importFile(f) : false;
}
export async function importFile(file) {
  const stop = wait('Reading the file'); let x;
  try { x = parseBackup(await file.text()); } catch (e) { stop(); await ask({ title: 'This file cannot be read', text: e?.message || 'Try another file.', actions: [['ok', 'OK', 'go']] }); return false; }
  stop();
  const d = x.data, ds = Object.keys(d.days).sort(), fresh = S.fresh, n = Array.isArray(d.habits) ? d.habits.length : 0;
  const text = [plural(n, 'habit'), ds.length ? `${plural(ds.length, 'day')}, ${fmtShort(ds[0])} to ${fmtShort(ds.at(-1))} ${ds.at(-1).slice(0, 4)}` : 'No days', Object.keys(d.meals).length && plural(Object.keys(d.meals).length, 'meal'), Object.keys(d.sessions).length && plural(Object.keys(d.sessions).length, 'workout')].filter(Boolean).join('\n');
  if (await ask({ title: 'Restore this?', text: html`<span style="white-space:pre-line">${text}</span>${!fresh && html`<br /><br />It replaces everything now in the app.`}`, actions: [['go', 'Restore', 'go'], ['no', 'Cancel']] }) !== 'go') return false;
  const end = wait('Restoring');
  try {
    const undo = await replaceAll(x); end();
    V.date = V.today; refresh();
    if (fresh) toast('Your diary is back'); else toast('Restored', 'Undo', () => undo());
    return true;
  } catch (e) { end(); await ask({ title: 'The file was not restored', text: e?.message || 'Nothing was changed.', actions: [['ok', 'OK', 'go']] }); return false; }
}
async function erase() {
  if (await ask({ title: 'Erase everything?', text: 'Habits, days, meals, photos, workouts and settings are deleted from this device. This cannot be undone.', actions: [['yes', 'Erase', 'red'], ['no', 'Cancel']] }) !== 'yes') return;
  if (await ask({ title: 'Are you sure?', text: S.meta.backup ? `Your last backup is from ${fmtDay(S.meta.backup)}.` : 'You have never made a backup.', actions: [['yes', 'Erase everything', 'red'], ['no', 'Keep my data']] }) !== 'yes') return;
  if (S.settings.lock) tell('lock.set', { on: false });
  await eraseAll(); V.stack = []; V.tab = 'today'; V.date = V.today; refresh(); toast('Everything is erased');
}
