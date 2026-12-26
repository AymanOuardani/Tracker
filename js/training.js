// Training: the week, the workouts and the best lifts.
import { html, useState } from './vendor.js';
import { S, save, saveSession } from './store.js';
import { V, ask, open, toast } from './nav.js';
import { Bar, Chev, Empty, H2, Head, Hold, Ico, Icon, NumIn, Page, Sheet, Spark, Tick } from './ui.js';
import { Chart } from './chart.js';
import { PROGRAMS } from './defaults.js';
import { better, done, history, lastBefore, nextStep, planFor, sessionKey, sessionsOf } from './model.js';
import { addDays, clamp, dayNum, diffDays, fmtDay, fmtShort, isNum, monday, norm, plural, relDay, round, trim0, uid, WD, WDL } from './util.js';
import { kg } from './units.js';
import { tick } from './act.js';
import { haptic } from './native.js';

// Weights are kept in kg and shown in the chosen unit; reps, minutes and seconds stay as they are
const as = unit => unit === 'kg' ? { label: kg.unit, out: v => round(kg.out(v), 2), in: kg.in } : { label: unit, out: v => v, in: v => v };
const setsText = (x, unit) => `${trim0(as(unit).out(x.v))} ${as(unit).label}${isNum(x.r) ? ` × ${x.r}` : ''}`;
const trained = d => Object.values(S.sessions).some(s => s.date === d && Object.keys(s.ex || {}).length);
const plant = p => { const before = S.program; save('program', p.days.map(([name, weekday, ex], i) => ({ id: `d${i}${uid()}`, name, weekday, ex: ex.map(e => ({ ...e, id: `${i}-${norm(e.name).replace(/ /g, '-')}-${uid().slice(-4)}` })) }))); toast(`${p.name} added`, 'Undo', () => save('program', before)); };

export function Training() {
  const today = V.today, mon = monday(today), days = Array.from({ length: 7 }, (_, i) => addDays(mon, i)), n = days.filter(trained).length, plan = planFor(S, today), goal = S.settings.workouts;
  const bests = [], seen = new Set();
  for (const d of S.program) for (const e of d.ex) {
    const k = norm(e.name); if (seen.has(k)) continue; seen.add(k);
    const h = history(S, e.name); if (h.length) bests.push({ e, h, best: Math.max(...h.map(x => x.v)) });
  }
  return html`<${Bar} title="Training" right=${S.program.length > 0 && html`<button class="pill" type="button" onClick=${() => open('page', Program)}>Edit</button>`} />
  <main class="screen"><${Head} title="Training" sub=${`${n} of ${plural(goal, 'workout')} this week`} />
    <section class="card pad c-cyan"><div class="days7 names" style="margin:0 0 8px">${days.map((d, i) => html`<span class=${d === today ? 'now' : ''}>${WD[i]}<b>${dayNum(d)}</b></span>`)}</div>
      <div class="days7" style="margin:0">${days.map(d => { const on = trained(d), here = planFor(S, d); return html`<span class=${`cell${d === today ? ' now' : ''}${!on && !here ? ' rest' : ''}${d > today ? ' next' : ''}`} role="img" aria-label=${`${fmtDay(d)}${on ? ', trained' : here ? `, ${here.name}` : ''}`}>${on && html`<i style="height:100%" /><${Icon} n="check" s=${16} />`}</span>`; })}</div></section>

    <${H2}>Workouts<//>
    ${S.program.length ? html`<div class="card">${S.program.map(d => {
      const list = sessionsOf(S, d.id), last = list.at(-1), now = S.sessions[sessionKey(today, d.id)];
      return html`<button class="row sq" type="button" onClick=${() => open('page', Workout, { dayId: d.id, date: today })}><${Ico} n="barbell" c="cyan" on=${!!now} s=${22} />
        <span class="lab"><b>${d.name}${d.weekday != null ? ` · ${WDL[d.weekday]}` : ''}</b><small>${last ? `Last ${fmtDay(last.date)} · ${plural(d.ex.length, 'exercise')}` : plural(d.ex.length, 'exercise')}</small></span>
        ${now ? html`<${Tick} on=${true} />` : plan?.id === d.id && html`<span class="tag">Today</span>`}<${Chev} /></button>`; })}</div>`
      : html`<div class="stack">${PROGRAMS.map(p => html`<button class="opt" type="button" onClick=${() => plant(p)}><${Ico} n=${p.id === 'home' ? 'house' : 'barbell'} c="cyan" s=${22} /><span class="lab"><b>${p.name}</b><small>${p.text}</small></span><${Icon} n="plus" s=${20} /></button>`)}
        <button class="opt" type="button" onClick=${addDay}><${Ico} n="pencil-simple" on=${false} s=${22} /><span class="lab"><b>My own</b><small>Build it exercise by exercise</small></span><${Icon} n="plus" s=${20} /></button></div>
        <p class="foot">Examples to start from. Change anything, begin light, and ask a doctor first if you have an injury or a condition.</p>`}

    ${bests.length > 0 && html`<${H2}>Best lifts<//><div class="card">${bests.map(({ e, h, best }) => { const u = as(e.unit), up = round(u.out(best) - u.out(h[0].v), 2); return html`<button class="row" type="button" onClick=${() => open('page', Exercise, { name: e.name, unit: e.unit })}>
      <span class="lab"><b>${e.name}</b><small>${h.length > 1 && up > 0 ? `+${trim0(up)} ${u.label} since ${fmtShort(h[0].date)}` : `Since ${fmtShort(h[0].date)}`}</small></span>
      <span class="c-cyan"><${Spark} values=${h.map(x => x.v)} w=${54} /></span><span class="num nowrap" style="min-width:66px;text-align:right">${trim0(u.out(best))}<small class="u" style="font-size:13px">${u.label}</small></span></button>`; })}</div>
      <p class="foot">The same exercise shares one history, whichever day you do it.</p>`}
  </main>`;
}
function addDay() { const id = 'd' + uid(); save('program', [...S.program, { id, name: `Day ${S.program.length + 1}`, weekday: null, ex: [] }]); open('page', Program); open('sheet', DaySheet, { dayId: id }); }

export function Workout({ dayId, date: first, close }) {
  const [date, setDate] = useState(first), d = S.program.find(x => x.id === dayId);
  if (!d) return html`<${Page} title="Workout" close=${close} />`;
  const key = sessionKey(date, dayId), s = S.sessions[key], n = d.ex.filter(e => s?.ex[e.id]).length;
  const put = (e, x) => {
    const ex = { ...s?.ex }; if (x) ex[e.id] = { ...x, n: e.name }; else delete ex[e.id];
    saveSession(key, { date, day: dayId, ex }); haptic(x ? 'tick' : 'light');
    // The first entry ticks the habit that is linked to workouts; it can still be unticked by hand
    if (x && !n) for (const h of S.habits) if (h.auto === 'workout' && !h.until && !done(S, date, h.id)) tick(h, date, true);
  };
  return html`<${Page} title=${d.name} close=${close} head=${d.weekday != null ? `${d.name}, ${WDL[d.weekday]}` : d.name}>
    <div class="chips" style="margin:-4px 0 16px"><label class="chip" style="position:relative"><${Icon} n="calendar-check" s=${18} />${relDay(date, V.today)}
      <input type="date" id="wdate" aria-label="Date of this workout" value=${date} max=${V.today} style="position:absolute;inset:0;opacity:0;width:100%;height:100%;font-size:16px" onInput=${e => e.currentTarget.value && e.currentTarget.value <= V.today && setDate(e.currentTarget.value)} /></label>
      <span class="chip">${n} of ${d.ex.length} logged</span></div>
    <div class="stack">${d.ex.map(e => html`<${Move} key=${e.id + date} e=${e} date=${date} x=${s?.ex[e.id]} put=${put} />`)}</div>
    ${d.ex.length > 0 ? html`<p class="foot">Enter the weight and the reps of your last set. Grey numbers are from last time; tap the square to keep them.</p>` : html`<${Empty} title="No exercises yet">Add the first one below.<//>`}
    <button class="btn" style="margin-top:18px" type="button" onClick=${() => open('page', Program)}>Edit this programme</button><//>`;
}

function Move({ e, date, x, put }) {
  const u = as(e.unit), hist = history(S, e.name).filter(h => !(h.date === date && h.id === e.id)), last = lastBefore(hist, date) || (x ? null : hist.at(-1) || null);
  const cur = x || last || { v: 0, r: null }, cmp = x && last ? better(x, last) : 0, tip = nextStep(e, last), hasReps = !['min', 's', 'reps'].includes(e.unit);
  const clean = y => ({ v: clamp(round(y.v || 0, 3), 0, 999), ...(isNum(y.r) ? { r: clamp(Math.round(y.r), 0, 999) } : {}) });
  const set = p => put(e, clean({ v: cur.v, r: cur.r, ...p })), show = u.out(cur.v), lb = u.label === 'lb', move = k => set({ v: Math.max(0, u.in(round(show + k, 2))) });
  const step = e.unit === 'min' ? .5 : e.unit === 's' ? 5 : e.unit !== 'kg' ? 1 : lb ? (show < 45 ? 2.5 : 5) : show >= 20 && show % 2.5 === 0 ? 2.5 : 1;
  return html`<section class="card ex"><div class="t">
      <button class="grow" type="button" onClick=${() => open('page', Exercise, { name: e.name, unit: e.unit })}><b>${e.name}</b>
        <small>${[e.target, last ? `last ${setsText(last, e.unit)}, ${fmtShort(last.date)}` : 'first time'].filter(Boolean).join(' · ')}</small></button>
      ${cmp > 0 && html`<span class="tag">Better</span>`}
      <button type="button" aria-pressed=${!!x} aria-label=${x ? `Remove ${e.name}` : `Log ${e.name}`} onClick=${() => put(e, x ? null : clean(cur))}><${Tick} on=${!!x} /></button></div>
    <div class="two" style=${hasReps ? null : { gridTemplateColumns: '1fr' }}>
      <div class=${'step' + (x ? '' : ' ghost')}><${Hold} label=${`Less ${u.label}`} run=${() => move(-step)}><${Icon} n="minus" s=${18} /><//>
        <label><${NumIn} cls="" value=${show} dec=${2} onSave=${v => v != null && set({ v: u.in(v) })} label=${`${e.name}, ${u.label}`} min=${0} max=${2000} /></label><span>${u.label}</span>
        <${Hold} label=${`More ${u.label}`} run=${() => move(step)}><${Icon} n="plus" s=${18} /><//></div>
      ${hasReps && html`<div class=${'step' + (x ? '' : ' ghost')}><${Hold} label="Fewer reps" run=${() => set({ r: Math.max(0, (cur.r ?? 0) - 1) })}><${Icon} n="minus" s=${18} /><//>
        <label><${NumIn} cls="" value=${cur.r} onSave=${r => set({ r })} label=${`${e.name}, reps`} min=${0} max=${999} /></label><span>reps</span>
        <${Hold} label="More reps" run=${() => set({ r: (cur.r ?? 0) + 1 })}><${Icon} n="plus" s=${18} /><//></div>`}
    </div>
    ${!x && tip && html`<div class="hint"><${Icon} n=${tip.up ? 'arrow-up' : 'target'} s=${15} />${tip.text}</div>`}</section>`;
}

export function Exercise({ name, unit, close }) {
  const h = history(S, name), u = as(unit);
  if (!h.length) return html`<${Page} title=${name} close=${close} head=${name}><${Empty} title="Nothing logged yet">Your numbers appear here after the first workout.<//><//>`;
  const best = u.out(Math.max(...h.map(x => x.v))), start = u.out(h[0].v), from = h[0].date, to = h.at(-1).date, pad = Math.max(3, Math.round(diffDays(to, from) * .06)), byDay = [...new Map(h.map(x => [x.date, { ...x, v: u.out(x.v) }])).values()];
  return html`<${Page} title=${name} close=${close} head=${name}>
    <div class="card kv"><span><small>Best</small><b>${trim0(best)}<i class="u">${u.label}</i></b></span><span><small>Last</small><b>${trim0(u.out(h.at(-1).v))}<i class="u">${u.label}</i></b></span><span><small>Since ${fmtShort(from)}</small><b>${best - start > 0 ? '+' + trim0(round(best - start, 2)) : '0'}</b></span></div>
    ${byDay.length > 1 && html`<div class="card pad"><${Chart} from=${addDays(from, -pad)} to=${addDays(to, pad)} height=${190} dec=${1} unit=${u.label} label=${`${name} by date`} lines=${[{ name, color: 'var(--cyan-l)', pts: byDay, marks: true }]} /></div>`}
    <${H2}>Every session<//><div class="card">${[...h].reverse().map(x => html`<div class="row"><span class="lab">${fmtDay(x.date)}</span><span class="num">${setsText(x, unit)}</span></div>`)}</div><//>`;
}

// ---------- Editing ----------

const change = (dayId, f) => save('program', S.program.map(d => d.id === dayId ? f(d) : d));

export function Program({ close }) {
  return html`<${Page} title="Programme" close=${close} head="Programme">
    ${S.program.map(d => html`<${H2} side=${html`<button class="link" type="button" onClick=${() => open('sheet', DaySheet, { dayId: d.id })}>Edit day</button>`}>${d.name}${d.weekday != null ? `, ${WDL[d.weekday]}` : ''}<//>
      <div class="card">${d.ex.map(e => html`<button class="row" type="button" onClick=${() => open('sheet', ExerciseSheet, { dayId: d.id, id: e.id })}><span class="lab"><b>${e.name}</b><small>${[e.target, !e.target.includes(e.unit) && as(e.unit).label].filter(Boolean).join(' · ')}</small></span><${Chev} /></button>`)}
        <button class="row act" type="button" onClick=${() => open('sheet', ExerciseSheet, { dayId: d.id })}><${Icon} n="plus" s=${18} />Add an exercise</button></div>`)}
    <button class="btn" style="margin-top:24px" type="button" onClick=${() => { const id = 'd' + uid(); save('program', [...S.program, { id, name: `Day ${S.program.length + 1}`, weekday: null, ex: [] }]); open('sheet', DaySheet, { dayId: id }); }}>Add a day</button>
    ${S.program.length > 0 && html`<button class="btn sub" type="button" onClick=${async () => { if (await ask({ title: 'Choose another programme?', text: 'This one is removed. Everything you logged stays, and shows up again for exercises with the same name.', actions: [['yes', 'Remove it', 'red'], ['no', 'Cancel']] }) === 'yes') { const before = S.program; close(); save('program', []); toast('Programme removed', 'Undo', () => save('program', before)); } }}>Start over with another one</button>`}
    <p class="foot">Replacing an exercise keeps the history of the old one. If you add it again under the same name, its history comes back.</p><//>`;
}

function DaySheet({ dayId, close }) {
  const d = S.program.find(x => x.id === dayId), [name, setName] = useState(d?.name || ''), [wd, setWd] = useState(d?.weekday ?? null);
  if (!d) return null;
  const del = async () => { if (await ask({ title: `Delete ${d.name}?`, text: 'Its logged sessions stay in your data.', actions: [['yes', 'Delete', 'red'], ['no', 'Cancel']] }) === 'yes') { close(); save('program', S.program.filter(x => x.id !== dayId)); } };
  return html`<${Sheet} title="Workout day" close=${close} off=${!name.trim()} done=${() => { change(dayId, x => ({ ...x, name: name.trim(), weekday: wd })); close(); }}>
    <div class="card" style="margin-top:4px"><label class="row"><span>Name</span><input class="text r" type="text" maxlength="40" value=${name} onInput=${e => setName(e.currentTarget.value)} /></label></div>
    <div class="dow" style="margin:14px 0 18px">${WD.map((w, i) => html`<button class=${'chip' + (wd === i ? ' on' : '')} type="button" aria-pressed=${wd === i} aria-label=${WDL[i]} onClick=${() => setWd(wd === i ? null : i)}>${w[0]}</button>`)}</div>
    <button class="btn sub red" type="button" onClick=${del}>Delete this day</button><//>`;
}

function ExerciseSheet({ dayId, id, close }) {
  const d = S.program.find(x => x.id === dayId), old = d?.ex.find(e => e.id === id), i = d?.ex.indexOf(old);
  const [e, set] = useState(old || { name: '', target: '3 × 10', unit: 'kg' }), up = p => set({ ...e, ...p });
  if (!d) return null;
  const keep = () => {
    const name = e.name.trim(), same = old && norm(old.name) === norm(name);
    // A different exercise gets its own id, so the old history is not mixed with the new one
    const x = { id: same ? old.id : `${dayId}-${norm(name).replace(/ /g, '-')}-${uid().slice(-4)}`, name, target: e.target.trim(), unit: e.unit };
    change(dayId, y => ({ ...y, ex: old ? y.ex.map(z => z.id === id ? x : z) : [...y.ex, x] })); close();
  };
  const shift = k => change(dayId, y => { const ex = [...y.ex], at = ex.findIndex(z => z.id === id), to = clamp(at + k, 0, ex.length - 1); ex.splice(to, 0, ex.splice(at, 1)[0]); return { ...y, ex }; });
  const drop = () => { const before = S.program; close(); change(dayId, y => ({ ...y, ex: y.ex.filter(z => z.id !== id) })); toast(`${old.name} removed`, 'Undo', () => save('program', before)); };
  return html`<${Sheet} title=${old ? 'Exercise' : 'New exercise'} close=${close} off=${!e.name.trim()} done=${keep}>
    <div class="card" style="margin:4px 0 14px"><label class="row"><span>Name</span><input id="exname" class="text r" type="text" maxlength="60" autocapitalize="sentences" placeholder="Hip thrust" value=${e.name} onInput=${v => up({ name: v.currentTarget.value })} /></label>
    <label class="row"><span>Target</span><input id="extarget" class="text r" type="text" maxlength="30" placeholder="3 × 10" value=${e.target} onInput=${v => up({ target: v.currentTarget.value.replace(/(\d)\s*[x*]\s*(\d)/g, '$1 × $2') })} /></label></div>
    <div class="chips" style="margin-bottom:16px">${['kg', 'reps', 'min', 's'].concat(['kg', 'reps', 'min', 's'].includes(e.unit) ? [] : [e.unit]).map(u => html`<button class=${'chip' + (e.unit === u ? ' on' : '')} type="button" aria-pressed=${e.unit === u} onClick=${() => up({ unit: u })}>${{ kg: `Weight, ${kg.unit}`, reps: 'Reps', min: 'Minutes', s: 'Seconds' }[u] || u}</button>`)}</div>
    ${old && html`<div class="fields" style="margin-bottom:10px"><button class="btn" type="button" disabled=${i === 0} onClick=${() => shift(-1)}><${Icon} n="arrow-up" s=${18} />Up</button><button class="btn" type="button" disabled=${i === d.ex.length - 1} onClick=${() => shift(1)}><${Icon} n="arrow-down" s=${18} />Down</button></div>
      <button class="btn sub red" type="button" onClick=${drop}>Remove from ${d.name}</button>`}<//>`;
}
