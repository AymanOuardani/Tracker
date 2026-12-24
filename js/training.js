// Training: the week, the three workouts, push-ups and personal bests.
import { html, useState } from './vendor.js';
import { S, save, saveSession, setDay, toggleHabit } from './store.js';
import { V, ask, open, toast } from './nav.js';
import { Bar, Chev, Empty, H2, Head, Hold, Icon, NumIn, Page, Sheet, Spark, Tick } from './ui.js';
import { Chart } from './chart.js';
import { better, countWeek, done, history, lastBefore, nextStep, planFor, pushPlan, sessionKey, sessionsOf, weeklyGoal } from './model.js';
import { addDays, clamp, diffDays, fmtDay, fmtShort, isNum, monday, norm, num, plural, relDay, round, trim0, uid, WD, WDL } from './util.js';

const setsText = (x, unit) => `${trim0(x.v)} ${unit}${isNum(x.r) ? ` × ${x.r}` : ''}`;
const known = d => S.habits.some(h => h.id === d);

export function Training() {
  const today = V.today, mon = monday(today), days = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const plan = planFor(S, today), push = pushPlan(S, today), next = pushPlan(S, addDays(today, 7));
  const rows = [['lift', 'Lifting', true], ['tennis', 'Tennis', true], ['push', 'Push-ups', false]].filter(r => known(r[0]));
  const bests = [], seen = new Set();
  for (const d of S.program) for (const e of d.ex) {
    const k = norm(e.name); if (seen.has(k)) continue; seen.add(k);
    const h = history(S, e.name); if (h.length) bests.push({ e, h, best: Math.max(...h.map(x => x.v)) });
  }
  return html`<${Bar} title="Training" right=${html`<button class="pill" type="button" onClick=${() => open('page', Program)}>Edit</button>`} />
  <main class="screen"><${Head} title="Training" sub=${`Week of ${fmtShort(mon)}`} />
    <section class="card matrix c-goal" aria-label="This week">
      <span />${WD.map((w, i) => html`<span class=${'d' + (days[i] === today ? ' now' : '')}>${w[0]}</span>`)}
      ${rows.map(([id, name, weekly]) => html`<span class="n">${name}<small>${weekly ? `${countWeek(S, id, mon)} of ${weeklyGoal(S, { id })}` : `${push.text} a day`}</small></span>
        ${days.map(d => { const on = done(S, d, id); return html`<button type="button" class=${'c' + (on ? ' on' : '')} disabled=${d > today} aria-pressed=${on} aria-label=${`${name}, ${fmtDay(d)}`} onClick=${() => toggleHabit(d, id)}><i><${Icon} n="check" s=${14} /></i></button>`; })}`)}
    </section>

    <${H2}>Workouts<//>
    <div class="card">${S.program.map(d => {
      const list = sessionsOf(S, d.id), last = list.at(-1), now = S.sessions[sessionKey(today, d.id)];
      return html`<button class="row or" type="button" onClick=${() => open('page', Workout, { dayId: d.id, date: today })}><span class="orb c-goal"><${Icon} n="barbell" s=${24} /></span>
        <span class="lab"><b>${d.name}${d.weekday != null ? ` · ${WDL[d.weekday]}` : ''}</b><small>${last ? `Last ${fmtDay(last.date)} · ${plural(d.ex.length, 'exercise')}` : plural(d.ex.length, 'exercise')}</small></span>
        ${now ? html`<${Tick} on=${true} />` : plan?.id === d.id && html`<span class="tag">Today</span>`}<${Chev} /></button>`; })}
      ${!S.program.length && html`<div class="empty"><b>No workouts yet</b>Tap Edit to add one.</div>`}</div>

    ${push && known('push') && html`<${H2} side=${html`<button class="link" type="button" onClick=${() => open('page', PushPlan)}>Plan</button>`}>Push-ups<//>
    <button class=${'card press row c-goal' + (done(S, today, 'push') ? ' on' : '')} type="button" style="display:flex;padding:14px 16px" aria-pressed=${done(S, today, 'push')} onClick=${() => toggleHabit(today, 'push')}>
      <span class="lab"><b class="num" style="font-size:28px;line-height:34px;font-weight:600">${push.text}</b><small>${next.text === push.text ? 'Same next week' : `Next week ${next.text}`}</small></span><${Tick} /></button>`}

    <${H2}>Best lifts<//>
    ${bests.length ? html`<div class="card">${bests.map(({ e, h, best }) => { const up = round(best - h[0].v, 2); return html`<button class="row" type="button" onClick=${() => open('page', Exercise, { name: e.name, unit: e.unit })}>
      <span class="lab"><b>${e.name}</b><small>${h.length > 1 && up > 0 ? `+${trim0(up)} ${e.unit} since ${fmtShort(h[0].date)}` : `Since ${fmtShort(h[0].date)}`}</small></span>
      <span class="c-goal"><${Spark} values=${h.map(x => x.v)} w=${54} /></span>
      <span class="num nowrap c-goal" style="min-width:64px;text-align:right">${trim0(best)}<small class="u">${e.unit}</small></span></button>`; })}</div>
      <p class="foot">The same exercise shares one history, whichever day you do it.</p>`
    : html`<${Empty} title="No lifts yet">Open a workout and enter the weight of each exercise.<//>`}
  </main>`;
}

const STEP = { kg: 1, min: .5, 'box cm': 5 };

export function Workout({ dayId, date: first, close }) {
  const [date, setDate] = useState(first), d = S.program.find(x => x.id === dayId);
  if (!d) return html`<${Page} title="Workout" close=${close} />`;
  const key = sessionKey(date, dayId), s = S.sessions[key], n = d.ex.filter(e => s?.ex[e.id]).length;
  const put = (e, x) => {
    const ex = { ...s?.ex }; if (x) ex[e.id] = { ...x, n: e.name }; else delete ex[e.id];
    saveSession(key, { date, day: dayId, ex });
    // The first entry ticks "Lifting" for the day; it can still be unticked by hand
    if (x && !n && known('lift') && !done(S, date, 'lift')) setDay(date, { h: { lift: 1 } });
  };
  return html`<${Page} title=${d.name} close=${close} head=${d.weekday != null ? `${d.name}, ${WDL[d.weekday]}` : d.name}>
    <div class="chips" style="margin:-4px 0 16px"><label class="chip" style="position:relative"><${Icon} n="calendar-check" s=${18} c="goal" />${relDay(date, V.today)}
      <input type="date" id="wdate" aria-label="Date of this workout" value=${date} max=${V.today} style="position:absolute;inset:0;opacity:0;width:100%;height:100%;font-size:16px" onInput=${e => e.currentTarget.value && e.currentTarget.value <= V.today && setDate(e.currentTarget.value)} /></label>
      <span class="chip">${n} of ${d.ex.length} logged</span></div>
    <div class="stack">${d.ex.map(e => html`<${Move} key=${e.id + date} e=${e} date=${date} x=${s?.ex[e.id]} put=${put} />`)}</div>
    <p class="foot">Enter the weight and the reps of your last set. Grey numbers are from last time; tap the circle to keep them.</p>
    <button class="btn" style="margin-top:18px" type="button" onClick=${() => open('page', Program)}>Edit this programme</button><//>`;
}

function Move({ e, date, x, put }) {
  const hist = history(S, e.name).filter(h => !(h.date === date && h.id === e.id)), last = lastBefore(hist, date) || (x ? null : hist.at(-1) || null);
  const cur = x || last || { v: 0, r: null }, cmp = x && last ? better(x, last) : 0, tip = nextStep(e, last), hasReps = e.unit !== 'min';
  const set = p => { const y = { v: cur.v, r: cur.r, ...p }; put(e, clean(y)); };
  const clean = y => ({ v: clamp(round(y.v || 0, 2), 0, 999), ...(isNum(y.r) ? { r: clamp(Math.round(y.r), 0, 999) } : {}) });
  const step = STEP[e.unit] || 1, small = e.unit === 'kg' && cur.v < 10 ? 1 : e.unit === 'kg' && cur.v % 2.5 === 0 && cur.v >= 20 ? 2.5 : step;
  return html`<section class="card ex"><div class="t">
      <button class="grow" type="button" onClick=${() => open('page', Exercise, { name: e.name, unit: e.unit })}><b>${e.name}</b>
        <small>${[e.target, last ? `last ${setsText(last, e.unit)}, ${fmtShort(last.date)}` : 'first time'].filter(Boolean).join(' · ')}</small></button>
      ${cmp > 0 && html`<span class="tag">Better</span>`}
      <button type="button" aria-pressed=${!!x} aria-label=${x ? `Remove ${e.name}` : `Log ${e.name}`} onClick=${() => put(e, x ? null : clean(cur))}><${Tick} on=${!!x} /></button></div>
    <div class="two" style=${hasReps ? null : { gridTemplateColumns: '1fr' }}>
      <div class=${'step' + (x ? '' : ' ghost')}><${Hold} label=${`Less ${e.unit}`} run=${() => set({ v: Math.max(0, cur.v - small) })}><${Icon} n="minus" s=${18} /><//>
        <label><${NumIn} cls="" value=${cur.v} dec=${2} onSave=${v => v != null && set({ v })} label=${`${e.name}, ${e.unit}`} min=${0} max=${999} /></label><span>${e.unit}</span>
        <${Hold} label=${`More ${e.unit}`} run=${() => set({ v: cur.v + small })}><${Icon} n="plus" s=${18} /><//></div>
      ${hasReps && html`<div class=${'step' + (x ? '' : ' ghost')}><${Hold} label="Fewer reps" run=${() => set({ r: Math.max(0, (cur.r ?? 0) - 1) })}><${Icon} n="minus" s=${18} /><//>
        <label><${NumIn} cls="" value=${cur.r} onSave=${r => set({ r })} label=${`${e.name}, reps`} min=${0} max=${999} /></label><span>reps</span>
        <${Hold} label="More reps" run=${() => set({ r: (cur.r ?? 0) + 1 })}><${Icon} n="plus" s=${18} /><//></div>`}
    </div>
    ${!x && tip && html`<div class="hint"><${Icon} n=${tip.up ? 'arrow-up' : 'target'} s=${15} c=${tip.up ? 'goal' : ''} />${tip.text}</div>`}</section>`;
}

export function Exercise({ name, unit, close }) {
  const h = history(S, name), best = h.length ? Math.max(...h.map(x => x.v)) : null;
  if (!h.length) return html`<${Page} title=${name} close=${close} head=${name}><${Empty} title="Nothing logged yet">Your weights appear here after the first workout.<//><//>`;
  const from = h[0].date, to = h.at(-1).date, pad = Math.max(3, Math.round(diffDays(to, from) * .06)), byDay = [...new Map(h.map(x => [x.date, x])).values()];
  return html`<${Page} title=${name} close=${close} head=${name}>
    <div class="card kv c-goal"><span><small>Best</small><b>${trim0(best)}<i class="u">${unit}</i></b></span><span><small>Last</small><b>${trim0(h.at(-1).v)}<i class="u">${unit}</i></b></span><span><small>Since ${fmtShort(from)}</small><b>${best - h[0].v > 0 ? '+' + trim0(round(best - h[0].v, 2)) : '0'}</b></span></div>
    ${byDay.length > 1 && html`<div class="card pad" style="margin-top:10px"><${Chart} from=${addDays(from, -pad)} to=${addDays(to, pad)} height=${190} dec=${1} unit=${unit} label=${`${name} by date`} lines=${[{ name, color: 'var(--accent)', pts: byDay, marks: true }]} /></div>`}
    <${H2}>Every session<//><div class="card">${[...h].reverse().map(x => html`<div class="row"><span class="lab">${fmtDay(x.date)}</span><span class="num">${setsText(x, unit)}</span></div>`)}</div><//>`;
}

// ---------- Editing ----------

const change = (dayId, f) => save('program', S.program.map(d => d.id === dayId ? f(d) : d));

export function Program({ close }) {
  return html`<${Page} title="Programme" close=${close} head="Programme">
    ${S.program.map(d => html`<${H2} side=${html`<button class="link" type="button" onClick=${() => open('sheet', DaySheet, { dayId: d.id })}>Edit day</button>`}>${d.name}${d.weekday != null ? `, ${WDL[d.weekday]}` : ''}<//>
      <div class="card">${d.ex.map(e => html`<button class="row" type="button" onClick=${() => open('sheet', ExerciseSheet, { dayId: d.id, id: e.id })}><span class="lab"><b>${e.name}</b><small>${[e.target, !e.target.includes(e.unit) && e.unit].filter(Boolean).join(' · ')}</small></span><${Chev} /></button>`)}
        <button class="row act" type="button" onClick=${() => open('sheet', ExerciseSheet, { dayId: d.id })}><${Icon} n="plus" s=${18} />Add an exercise</button></div>`)}
    <button class="btn" style="margin-top:24px" type="button" onClick=${() => { const id = 'd' + uid(); save('program', [...S.program, { id, name: `Day ${S.program.length + 1}`, weekday: null, ex: [] }]); open('sheet', DaySheet, { dayId: id }); }}>Add a day</button>
    <p class="foot">Replacing an exercise keeps the history of the old one in your data. If you add it again under the same name, its history comes back.</p><//>`;
}

function DaySheet({ dayId, close }) {
  const d = S.program.find(x => x.id === dayId), [name, setName] = useState(d?.name || ''), [wd, setWd] = useState(d?.weekday ?? null);
  if (!d) return null;
  const del = async () => { if (await ask({ title: `Delete ${d.name}?`, text: 'Its logged sessions stay in your data.', actions: [['yes', 'Delete', 'red'], ['no', 'Cancel']] }) === 'yes') { close(); save('program', S.program.filter(x => x.id !== dayId)); } };
  return html`<${Sheet} title="Workout day" close=${close} off=${!name.trim()} done=${() => { change(dayId, x => ({ ...x, name: name.trim(), weekday: wd })); close(); }}>
    <div class="card" style="margin-top:4px"><label class="row"><span>Name</span><input class="text r" type="text" maxlength="40" value=${name} onInput=${e => setName(e.currentTarget.value)} /></label></div>
    <div class="chips" style="margin:14px 0 18px">${WD.map((w, i) => html`<button class=${'chip' + (wd === i ? ' on' : '')} type="button" aria-pressed=${wd === i} onClick=${() => setWd(wd === i ? null : i)}>${w}</button>`)}</div>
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
    <div class="chips" style="margin-bottom:16px">${['kg', 'reps', 'min', 's'].concat(['kg', 'reps', 'min', 's'].includes(e.unit) ? [] : [e.unit]).map(u => html`<button class=${'chip' + (e.unit === u ? ' on' : '')} type="button" aria-pressed=${e.unit === u} onClick=${() => up({ unit: u })}>${u}</button>`)}</div>
    ${old && html`<div class="fields" style="margin-bottom:10px"><button class="btn" type="button" disabled=${i === 0} onClick=${() => shift(-1)}><${Icon} n="arrow-up" s=${18} />Up</button><button class="btn" type="button" disabled=${i === d.ex.length - 1} onClick=${() => shift(1)}><${Icon} n="arrow-down" s=${18} />Down</button></div>
      <button class="btn sub red" type="button" onClick=${drop}>Remove from ${d.name}</button>`}<//>`;
}

export function PushPlan({ close }) {
  const p = S.push, now = pushPlan(S, V.today)?.i ?? 0, start = p.start || monday(V.today);
  const put = weeks => save('push', { start, weeks }), edit = (i, k, v) => put(p.weeks.map((w, j) => j === i ? w.map((x, m) => m === k ? clamp(x + v, 1, 200) : x) : w));
  return html`<${Page} title="Push-ups plan" close=${close} head="Push-ups plan"><p class="foot" style="padding:0 4px 14px">Sets × reps a day. The last week stays until you add another.</p>
    <div class="card">${p.weeks.map(([sets, reps], i) => html`<div class="row" style="gap:8px;padding-right:8px"><span class="lab"><b>${fmtShort(addDays(start, i * 7))}</b><small>${i === now ? html`<span class="good">This week</span>` : i < now ? 'Done' : `Week ${i + 1}`}</small></span>
      <div class="step" style="background:none;height:40px"><${Hold} label="Fewer sets" run=${() => edit(i, 0, -1)}><${Icon} n="minus" s=${16} /><//><b class="num" style="width:22px;text-align:center">${sets}</b><${Hold} label="More sets" run=${() => edit(i, 0, 1)}><${Icon} n="plus" s=${16} /><//></div>
      <span class="dim">×</span><div class="step" style="background:none;height:40px"><${Hold} label="Fewer reps" run=${() => edit(i, 1, -1)}><${Icon} n="minus" s=${16} /><//><b class="num" style="width:26px;text-align:center">${reps}</b><${Hold} label="More reps" run=${() => edit(i, 1, 1)}><${Icon} n="plus" s=${16} /><//></div></div>`)}</div>
    <div class="fields" style="margin-top:16px"><button class="btn" type="button" onClick=${() => put([...p.weeks, [...p.weeks.at(-1)]])}>Add a week</button><button class="btn" type="button" disabled=${p.weeks.length < 2} onClick=${() => put(p.weeks.slice(0, -1))}>Remove last</button></div><//>`;
}
