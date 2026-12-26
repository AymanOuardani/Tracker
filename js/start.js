// The first start: what to track, the first habits, a few goals. Nothing is saved before the last step.
import { html, useEffect, useState } from './vendor.js';
import { S, save, saveMeta, saveSettings, setDay } from './store.js';
import { V, refresh, toast } from './nav.js';
import { Ico, Icon, NumIn, Seg, Switch, Tick } from './ui.js';
import { Wolf } from './mark.js';
import { LIBRARY, PARTS, SETTINGS } from './defaults.js';
import { lowestGoal } from './model.js';
import { isNum, monday, num, uid } from './util.js';
import { guess, cm, kg } from './units.js';
import { haptic, native } from './native.js';
import { allowReminders } from './remind.js';
import { connectHealth, wanted } from './health.js';
import { chooseImport } from './settings.js';
import { rule } from './act.js';
import { APP } from './config.js';

const SHOW = ['blue', 'green', 'orange', 'pink', 'yellow', 'indigo', 'mint'];

function Hello({ next }) {
  const [n, set] = useState(0);
  useEffect(() => { const t = setInterval(() => set(x => (x + 1) % 11), 620); return () => clearInterval(t); }, []);
  return html`<main class="hello first"><${Wolf} s=${Math.min(300, innerHeight * .36)} cls=${n >= 7 ? 'full' : ''} parts=${SHOW.map((c, i) => ({ id: c, color: c, on: i < n }))} />
    <div style="padding-top:28px"><h1>${APP.name}</h1><p class="lead" style="margin-bottom:0">Every day starts in black and white. Each habit you keep adds its colour.</p></div>
    <div class="end" style="margin-top:28px"><button class="btn go" type="button" onClick=${next}>Get started</button><button class="btn sub" type="button" onClick=${chooseImport}>I have a backup</button></div></main>`;
}

export function Start() {
  const [step, go] = useState(0), [parts, setParts] = useState({ ...SETTINGS.parts }), [picked, setPicked] = useState([]), [t, set] = useState({ ...SETTINGS, units: guess() }), up = p => set(x => ({ ...x, ...p }));
  const [w, setW] = useState(null), [evening, setEvening] = useState(false), [health, setHealth] = useState(false), us = t.units === 'imperial';
  const some = Object.values(parts).some(Boolean), needHealth = native && (parts.activity || parts.sleep || parts.body), steps = ['hello', 'parts', 'habits', some && 'goals', 'last'].filter(Boolean), at = steps[step];
  // Units are read from the settings everywhere, so the choice counts from the moment it is made
  useEffect(() => { S.settings = { ...S.settings, units: t.units }; refresh(); }, [t.units]);
  useEffect(() => { scrollTo(0, 0); }, [step]);
  const next = () => { haptic('light'); go(step + 1); }, back = () => go(step - 1);
  if (at === 'hello') return html`<${Hello} next=${next} />`;

  const finish = async () => {
    const today = V.today, low = lowestGoal(t.height), goal = isNum(t.goalWeight) && low && t.goalWeight < low ? low : t.goalWeight, plan = parts.body && isNum(w) && isNum(goal) && Math.abs(w - goal) > .5;
    saveSettings({ ...t, goalWeight: goal, parts, evening: evening ? '21:00' : null, ...(plan && { planStart: today, planWeight: w }) });
    save('habits', picked.map(x => ({ ...x, id: 'h' + uid(), since: today, ...(x.grow && { grow: { ...x.grow, from: monday(today) } }) })));
    if (parts.body && isNum(w)) setDay(today, { weight: w });
    saveMeta({ ready: true }); haptic('done');
    try { if (evening) await allowReminders(); if (health && wanted().length) { const n = await connectHealth(); if (n) toast('Filled in from Apple Health'); } } catch (e) { console.warn(e); }
  };
  const top = html`<div class="dots"><button class="round" style="margin:0 8px 0 -4px" type="button" aria-label="Back" onClick=${back}><${Icon} n="caret-left" s=${21} /></button>${steps.slice(1).map((_, i) => html`<i class=${i < step ? 'on' : ''} />`)}</div>`;
  const end = (label, run, note) => html`<div class="end"><button class="btn go" type="button" onClick=${run}>${label}</button>${note && html`<p class="foot center">${note}</p>`}</div>`;
  const field = (k, name, unit, o = {}) => html`<label class="row"><span class="lab"><b>${name}</b>${o.note && html`<small>${o.note}</small>`}</span><${NumIn} id=${'o-' + k} value=${o.value !== undefined ? o.value : t[k]} dec=${o.dec || 0} min=${o.min} max=${o.max} label=${name} live=${v => o.set ? o.set(v) : up({ [k]: v })} onSave=${v => o.set ? o.set(v) : up({ [k]: v ?? SETTINGS[k] })} /><span class="unit">${unit}</span></label>`;

  if (at === 'parts') return html`<main class="hello">${top}<h1>What do you want to follow?</h1><p class="lead">Habits are always there. Add only what you will use. You can change this any day.</p>
    <div class="opt on"><${Ico} n="check-circle" c="green" /><span class="lab"><b>Habits</b><small>Ticks, counters, timers and streaks</small></span><${Tick} on=${true} /></div>
    ${PARTS.map(p => html`<button type="button" class=${'opt' + (parts[p.id] ? ' on' : '')} aria-pressed=${parts[p.id]} onClick=${() => { setParts({ ...parts, [p.id]: !parts[p.id] }); haptic('light'); }}><${Ico} n=${p.icon} c=${p.color} on=${parts[p.id]} /><span class="lab"><b>${p.name}</b><small>${p.text}</small></span><${Tick} /></button>`)}
    ${end('Continue', next)}</main>`;

  if (at === 'habits') return html`<main class="hello">${top}<h1>Your first habits</h1><p class="lead">Two or three are enough to begin with. You can write your own later.</p>
    ${LIBRARY.map(g => html`<div class="gh" style="padding-top:14px">${g.name}</div>${g.list.map(x => { const on = picked.some(y => y.name === x.name); return html`<button type="button" class=${'opt' + (on ? ' on' : '')} aria-pressed=${on} onClick=${() => { setPicked(on ? picked.filter(y => y.name !== x.name) : [...picked, x]); haptic('light'); }}><${Ico} n=${x.icon} c=${x.color} on=${on} /><span class="lab"><b>${x.name}</b><small>${rule(x, V.today)}</small></span><${Tick} /></button>`; })}`)}
    ${end(picked.length ? `Continue with ${picked.length}` : 'Skip for now', next)}</main>`;

  if (at === 'goals') return html`<main class="hello">${top}<h1>Your goals</h1><p class="lead">Rough numbers are fine. All of them can be changed in Settings.</p>
    ${parts.body && html`<div style="margin-bottom:12px"><${Seg} label="Units" value=${t.units} options=${[['metric', 'kg and cm'], ['imperial', 'lb and inches']]} onPick=${v => up({ units: v })} /></div>
      <div class="card">${field('height', 'Height', cm.unit, { dec: 1, value: cm.out(t.height), min: us ? 40 : 100, max: us ? 90 : 230, set: v => up({ height: cm.in(v) }) })}${field('w', 'Weight now', kg.unit, { dec: 1, value: kg.out(w), min: us ? 66 : 30, max: us ? 660 : 300, set: v => setW(kg.in(v)) })}${field('goalWeight', 'Goal weight', kg.unit, { note: 'Optional', dec: 1, value: kg.out(t.goalWeight), min: us ? 77 : 35, max: us ? 660 : 300, set: v => up({ goalWeight: kg.in(v) }) })}
        <div class="row"><span class="lab"><b>Sex</b><small>Only for the body fat formula</small></span><div style="width:176px"><${Seg} label="Sex" value=${t.sex} options=${[['f', 'Female'], ['m', 'Male']]} onPick=${v => up({ sex: v })} /></div></div></div>
      ${isNum(t.goalWeight) && lowestGoal(t.height) > t.goalWeight && html`<p class="foot warn">For your height, ${num(kg.out(lowestGoal(t.height)), 1)} ${kg.unit} is the lowest goal the app accepts (body mass index 18.5).</p>`}<div style="height:12px" />`}
    ${(parts.activity || parts.sleep) && html`<div class="card" style="margin-bottom:12px">${parts.activity && field('steps', 'Steps a day', '', { min: 500, max: 100000 })}${parts.sleep && field('sleep', 'Sleep a night', 'h', { dec: 1, min: 4, max: 12 })}</div>`}
    ${parts.food && html`<div class="card" style="margin-bottom:12px">${field('kcalLow', 'Calories, from', 'kcal', { min: 1200, max: 6000 })}${field('kcalHigh', 'Calories, to', 'kcal', { min: 1200, max: 7000 })}${field('protein', 'Protein', 'g', { min: 20, max: 400 })}</div>`}
    ${parts.training && html`<div class="card" style="margin-bottom:12px">${field('workouts', 'Workouts a week', '', { min: 1, max: 7 })}</div>`}
    ${(parts.food || parts.body) && html`<p class="foot">This is a diary, not medical advice. Ask a doctor before you change your diet or weight, above all if you are pregnant, have a condition or have had an eating disorder.</p>`}
    ${end('Continue', () => { up({ kcalLow: Math.max(1200, t.kcalLow || 2000), kcalHigh: Math.max(t.kcalLow || 2000, t.kcalHigh || 2400), protein: t.protein || 100, steps: t.steps || 8000, sleep: t.sleep || 7, workouts: t.workouts || 3 }); next(); })}</main>`;

  return html`<main class="hello">${top}<h1>One last thing</h1><p class="lead">Both are optional, and both can be changed later.</p>
    <label class="opt"><${Ico} n="bell" c="yellow" on=${evening} /><span class="lab"><b>Evening check</b><small>One quiet reminder at 21:00, only if something is left${native ? '' : '. In the iPhone app'}</small></span><${Switch} on=${evening} label="Evening check" onChange=${setEvening} /></label>
    ${needHealth && html`<label class="opt"><${Ico} n="heartbeat" c="pink" on=${health} /><span class="lab"><b>Apple Health</b><small>Fills in ${[parts.activity && 'steps', parts.sleep && 'sleep', parts.body && 'weight'].filter(Boolean).join(', ').replace(/, (\w+)$/, ' and $1')} by itself. Reads only.</small></span><${Switch} on=${health} label="Apple Health" onChange=${setHealth} /></label>`}
    <div class="opt"><${Ico} n="shield-check" on=${false} /><span class="lab"><b>Your diary stays here</b><small>No account, no server, no ads. Everything is kept on this ${native ? 'iPhone' : 'device'}.</small></span></div>
    ${end('Start my first day', finish)}</main>`;
}
