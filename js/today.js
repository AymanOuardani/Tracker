// Today: how far the day is, then everything to tick.
import { html, useEffect, useLayoutEffect, useRef, useState } from './vendor.js';
import { S, saveMeta, setDay } from './store.js';
import { V, goDate, goTab, open, toast } from './nav.js';
import { Bar, Count, Dial, Empty, H2, Head, Ico, Icon, Level, NumIn, Seven, Sheet, Tick, Tile, Tip } from './ui.js';
import { Wolf } from './mark.js';
import { GROUPS } from './defaults.js';
import { active, amount, counts, countWeek, day, dayOff, done, due, expected, firstDate, food, full, goalOf, goals, inOrder, part, planFor, planTone, score, sleepHours, sleepMinutes, stepOf, targets, tooFast, versusPlan, weeklyGoal, weights } from './model.js';
import { addDays, dayNum, diffDays, fmtDay, fmtLong, isNum, monday, num, relDay, round, signed, sleepMin, trim0, WD } from './util.js';
import { kg } from './units.js';
import { addAmount, aim, elapsed, label, plain, running, sets, startTimer, tick } from './act.js';
import { native } from './native.js';
import { Settings } from './settings.js';
import { AmountSheet, HabitSheet, TimerSheet } from './habits.js';
import { Workout } from './training.js';
import { CheckIn, fastText, Metric } from './progress.js';

export const hm = m => html`${Math.floor(Math.round(m) / 60)}<small class="u">h</small> ${String(Math.round(m) % 60).padStart(2, '0')}<small class="u">m</small>`;

export function Today({ streak }) {
  const date = V.date, today = V.today, d = day(S, date), isToday = date === today, off = dayOff(S, date);
  const name = relDay(date, today), long = fmtLong(date), near = isToday || name === 'Yesterday', title = near ? name : long.split(' ')[0], sub = near ? long : long.split(' ').slice(1).join(' ');
  const list = S.habits.filter(h => active(h, date) && (h.weekly || due(h, date) || done(S, date, h.id)));

  return html`<${Bar} title=${title} right=${html`${!isToday && html`<button class="pill" type="button" onClick=${() => goDate(today)}>Today</button>`}<button class="round" type="button" aria-label="New habit" onClick=${() => open('sheet', HabitSheet, {})}><${Icon} n="plus" /></button><button class="round" type="button" aria-label="Settings" onClick=${() => open('page', Settings)}><${Icon} n="gear-six" s=${23} /></button>`} />
  <main class=${'screen' + (off ? ' off' : '')}>
    <${Head} title=${title} sub=${sub} />
    <${Week} />
    <${Hero} date=${date} streak=${streak} />
    ${isToday && html`<${Fast} /><${Nudge} />`}
    ${!S.habits.some(h => !h.until) && html`<div style="margin-top:10px"><${Empty} title="No habits yet">Start with one or two that are easy to keep.<button class="btn go" type="button" onClick=${() => open('sheet', HabitSheet, {})}>Add a habit</button><//></div>`}
    <div class="cols">${GROUPS.map(g => { const l = list.filter(h => (h.group || 'all') === g.id); return l.length > 0 && html`<${Group} key=${g.id} g=${g} list=${l} date=${date} streak=${streak} />`; })}</div>
    <${Measures} date=${date} />
    <${H2}>Note<//>
    <${Note} key=${date} date=${date} text=${d.note || ''} />
    <button class="btn" style="margin-top:10px" type="button" onClick=${() => { setDay(date, { off: off ? null : 1 }); if (!off) toast('Day off. Streaks wait for you', 'Undo', () => setDay(date, { off: null })); }}>
      <${Icon} n=${off ? 'arrow-counter-clockwise' : 'pause'} s=${18} />${off ? 'Count this day again' : 'Take the day off'}</button>
    ${!off && html`<p class="foot">For illness, travel or rest. Nothing is counted against you and streaks stay as they are.</p>`}
  </main>`;
}

let shown = false;                                     // the wolf fills once, when the app opens
function Hero({ date, streak }) {
  const isToday = date === V.today, s = score(S, date, isToday), left = s.max - s.pts, all = full(s), off = s.off;
  const [grown, grow] = useState(shown);
  useEffect(() => { shown = true; const a = requestAnimationFrame(() => requestAnimationFrame(() => grow(true))); return () => cancelAnimationFrame(a); }, []);
  if (!s.max && !off) return null;
  const run = streak.full?.now || 0, show = () => open('sheet', Goals, { date });
  return html`<section class="card hero">
    <button class="big" type="button" aria-label=${`${s.pts} of ${s.max} done. Show the list`} onClick=${show}><${Wolf} s=${142} cls=${all && grown ? 'full' : ''} parts=${s.all.map(x => ({ id: x.id, color: x.color, on: grown && x.ok }))} /></button>
    <button type="button" style="display:block" aria-hidden="true" tabindex="-1" onClick=${show}>
      <div class="count"><${Count} value=${s.pts} /><small>/${s.max}</small></div>
      <div class="what">${off ? 'Day off' : all ? 'All done' : isToday ? `${left} to go` : `${left} not done`}</div>
      <span class="more">${off ? 'Your streaks are safe' : run > 1 ? `${run} full days in a row` : all ? 'A full day' : !isToday && s.none ? `${s.none} not tracked` : s.pts ? 'Every tick adds its colour' : 'Tick one to add its colour'}</span></button>
  </section>`;
}

function Week() {
  const ref = useRef(), first = monday(firstDate(S, V.today)), cur = monday(V.today);
  const n = Math.min(60, diffDays(cur, first) / 7 + 1), start = addDays(cur, -7 * (n - 1)), at = Math.max(0, diffDays(monday(V.date), start) / 7);
  useLayoutEffect(() => { ref.current.scrollLeft = at * ref.current.clientWidth; }, [at, n]);
  return html`<div class="week" ref=${ref}>${Array.from({ length: n }, (_, w) => html`<div key=${w}>${WD.map((name, i) => {
    const d = addDays(start, w * 7 + i), s = d <= V.today && Math.abs(w - at) < 2 ? score(S, d, d === V.today) : null;
    return html`<button type="button" class=${d === V.today ? 'now' : ''} disabled=${d > V.today} aria-pressed=${d === V.date} aria-label=${fmtDay(d) + (s ? `, ${s.pts} of ${s.max} done` : '')} onClick=${() => goDate(d)}>
      <span>${name}</span><b>${dayNum(d)}</b><${Level} value=${s && s.max ? s.pts / s.max : 0} /></button>`; })}</div>`)}</div>`;
}

// Weight coming off too fast. Hidden for a week once read.
function Fast() {
  const now = V.today, fast = part(S, 'body') && tooFast(S, now);
  if (!fast || (S.meta.fast && diffDays(now, S.meta.fast) < 7)) return null;
  return html`<${Tip} icon="scales" c="purple" title="Your weight is dropping fast" text=${fastText(fast)} label="Show weight" run=${() => open('page', Metric, { id: 'weight' })} hideLabel="Hide for a week" hide=${() => saveMeta({ fast: now })} />`;
}

// One quiet line: the tape on Mondays, or a day before that may only have been forgotten
function Nudge() {
  const now = V.today, y = addDays(now, -1);
  if (S.meta.nudge === now) return null;
  const line = (title, label, run, icon, c) => html`<${Tip} icon=${icon} c=${c} title=${title} label=${label} run=${run} hideLabel="Hide until tomorrow" hide=${() => saveMeta({ nudge: now })} />`;
  if (part(S, 'body') && now === monday(now) && !S.weeks[now]?.waist && Object.keys(S.weeks).length) return line('It’s Monday. Measure your waist', 'Measure', () => open('sheet', CheckIn, { mon: now }), 'ruler', 'teal');
  if (firstDate(S, now) > y || dayOff(S, y)) return null;
  const miss = S.habits.filter(h => counts(S, h, y) && !done(S, y, h.id));
  return miss.length ? line(miss.length === 1 ? `Yesterday: ${miss[0].name}?` : `Yesterday: ${miss.length} habits not ticked`, 'Look', () => { saveMeta({ nudge: now }); goDate(y); }, 'calendar-check', 'white') : null;
}

function Group({ g, list, date, streak }) {
  const n = list.filter(h => done(S, date, h.id)).length;
  return html`<section><${H2} side=${html`<span class="side">${n} of ${list.length}</span>`}>${g.name}<//>
  <div class="card">${list.map(h => html`<${Habit} key=${h.id} h=${h} date=${date} run=${streak[h.id]} />`)}</div></section>`;
}

const Run = ({ run, h }) => run?.now > 1 ? html`<span class="fire" aria-label=${`${run.now} ${h.weekly ? 'weeks' : 'days'} in a row`}><${Icon} n="fire" s=${16} />${run.now}</span>` : null;

export function Habit({ h, date, run }) {
  const on = done(S, date, h.id), g = goalOf(h, date);
  if (g != null) return html`<${Counted} ...${{ h, date, run, on, g }} />`;
  const plan = h.auto === 'workout' && part(S, 'training') ? planFor(S, date) : null;
  const sub = h.weekly ? `${countWeek(S, h.id, monday(date))} of ${weeklyGoal(h)} this week` : h.alt && !on && done(S, addDays(date, -1), h.id) ? 'Rest day, done yesterday' : h.sub;
  // In Safari a switch gives the tap a light vibration; in the app Swift does that
  return html`<label class=${'row habit' + (on ? ' on' : '')}><input class="sr" type="checkbox" switch=${!native} checked=${on} onChange=${() => tick(h, date)} />
    <${Ico} n=${h.icon} c=${h.color} on=${on} s=${24} /><span class="lab"><b>${h.name}</b>${sub && html`<small>${sub}</small>`}</span>
    ${plan && html`<button class="small" type="button" onClick=${e => { e.preventDefault(); e.stopPropagation(); open('page', Workout, { dayId: plan.id, date }); }}>${plan.name}</button>`}<${Run} ...${{ run, h }} /><${Tick} /></label>`;
}

// Counted habits: the plus adds one step, a tap on the name opens the exact number
function Counted({ h, date, run, on, g }) {
  const had = amount(S, date, h.id), q = on && !had ? g : had, timed = h.unit === 'min', t = running(h), live = t && t.date === date;
  const set = () => live ? open('sheet', TimerSheet, { id: h.id }) : open('sheet', AmountSheet, { id: h.id, date });
  const go = () => { if (live) return open('sheet', TimerSheet, { id: h.id }); if (timed && date === V.today) { startTimer(h, date); open('sheet', TimerSheet, { id: h.id }); } else addAmount(h, date); };
  return html`<div class=${'row habit' + (on ? ' on' : '')}><button class="go1" type="button" aria-label=${`${h.name}, ${trim0(q)} of ${plain(g, h.unit)}. Change`} onClick=${set}>
      <${Ico} n=${h.icon} c=${h.color} on=${on} s=${24} /><span class="lab"><b>${h.name}</b><small>${live ? html`<${Clock} t=${t} /> left` : `${trim0(q)} of ${plain(g, h.unit)}${!on && h.sets > 1 ? `, ${sets(h, date)}` : ''}`}</small>
      ${!on && html`<span class=${'thin c-' + h.color}><i style=${{ width: Math.min(100, q / g * 100) + '%' }} /></span>`}</span></button>
    <${Run} ...${{ run, h }} />${on ? html`<button class="do" type="button" aria-label=${`${h.name} done. Undo`} onClick=${() => tick(h, date, false)}><${Tick} on=${true} /></button>`
      : html`<button class=${'plus do' + (live ? ' on' : '')} type="button" aria-label=${timed && date === V.today ? `Start the timer for ${h.name}` : `Add ${plain(stepOf(h, date), h.unit)} to ${h.name}`} onClick=${go}><${Icon} n=${timed && date === V.today ? (live && t.start ? 'pause' : 'play') : 'plus'} s=${20} /></button>`}</div>`;
}

export function Clock({ t }) {
  const [, set] = useState(0);
  useEffect(() => { const i = setInterval(() => set(x => x + 1), 500); return () => clearInterval(i); }, []);
  const s = Math.max(0, Math.ceil(t.goal - elapsed(t)));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ---------- What is measured ----------

function Measures({ date }) {
  const today = V.today, isToday = date === today, d = day(S, date), f = food(S, date), t = targets(S, date), near = isToday || date === addDays(today, -1);
  const vs = versusPlan(S, date), sl = sleepMinutes(d), e = expected(S, date), week = get => Array.from({ length: 7 }, (_, i) => { const x = addDays(date, i - 6); return { date: x, v: get(x) }; });
  const reach = (v, g, unit = '') => isNum(v) && v >= g ? 'Goal reached' : `Goal ${num(g)}${unit}`, left = f.kcal == null ? `${num(t.kcalLow)} to ${num(t.kcalHigh)}` : f.kcal > t.kcalHigh ? `${num(f.kcal - t.kcalHigh)} over` : f.kcal >= t.kcalLow ? 'On target' : `${num(t.kcalLow - f.kcal)} to go`;
  const eat = () => goTab('food'), on = id => part(S, id), tiles = [];
  if (on('activity')) for (const [k, label, col, unit, g] of [['steps', 'Steps', 'green', '', t.steps], ['move', 'Active kcal', 'red', '', t.move]])
    tiles.push(html`<${Tile} name=${label} c=${col} add=${!isNum(d[k])} unit=${unit} v=${isNum(d[k]) ? num(d[k]) : null} line=${reach(d[k], g)} onClick=${() => open('sheet', Activity, { date })}><${Seven} days=${week(x => S.days[x]?.[k])} today=${date} /><//>`);
  if (on('sleep')) tiles.push(html`<${Tile} name="Sleep" c="indigo" add=${sl == null} v=${sl == null ? null : hm(sl)} onClick=${() => open('sheet', Sleep, { date })}
    line=${sl == null ? 'Bed and wake time' : d.bed && d.wake ? `${d.bed} to ${d.wake}` : reach(sleepHours(d), t.sleep, ' h')}><${Seven} days=${week(x => sleepHours(day(S, x)))} today=${date} /><//>`);
  if (on('body')) tiles.push(html`<${Tile} name="Weight" c="purple" add=${!isNum(d.weight)} unit=${kg.unit} v=${isNum(d.weight) ? num(kg.out(d.weight), 1) : null} onClick=${() => open('sheet', Weight, { date })}
    line=${vs != null ? html`<span class=${planTone(S, vs, isToday && tooFast(S, today))}>${signed(kg.out(vs))}</span> vs plan` : isNum(d.weight) ? near ? relDay(date, today) : fmtDay(date) : e != null ? `Plan ${num(kg.out(e), 1)} ${kg.unit}` : 'Not weighed'}><${Seven} line days=${week(x => S.days[x]?.weight)} today=${date} /><//>`);
  if (on('food')) tiles.push(html`<${Tile} name="Calories" c="orange" add=${f.kcal == null} unit="kcal" v=${f.kcal == null ? null : num(f.kcal)} line=${left} onClick=${eat}><${Seven} days=${week(x => food(S, x).kcal)} today=${date} /><//>`,
    html`<${Tile} name="Protein" c="cyan" add=${f.protein == null} unit="g" v=${f.protein == null ? null : num(f.protein)} line=${reach(f.protein, t.protein, ' g')} onClick=${eat}><${Seven} days=${week(x => food(S, x).protein)} today=${date} /><//>`);
  return tiles.length ? html`<${H2}>Measured<//><div class="grid2">${tiles}</div>` : null;
}

function Note({ date, text }) {
  const [v, set] = useState(text), t = useRef(0), last = useRef(text);
  const store = x => { clearTimeout(t.current); if (x !== last.current) { last.current = x; setDay(date, { note: x.trim() ? x : null }); } };
  return html`<div class="card"><textarea class="note" aria-label="Note for the day" placeholder="How did the day go?" value=${v} maxlength="4000"
    onInput=${e => { const x = e.currentTarget.value; set(x); clearTimeout(t.current); t.current = setTimeout(() => store(x), 500); }} onBlur=${e => store(e.currentTarget.value)} /></div>`;
}

// ---------- Sheets ----------

export function Goals({ date, close }) {
  const all = goals(S, date), past = date < V.today, g = past ? all.filter(x => !x.none) : all, none = past ? all.filter(x => x.none) : [], t = targets(S, date), rest = inOrder(S.habits.filter(h => (h.weekly || due(h, date)) && active(h, date) && !counts(S, h, date)));
  const text = { steps: `${num(t.steps)} steps or ${num(t.move)} kcal`, sleep: `${t.sleep} h or more`, kcal: `${num(t.kcalLow)} to ${num(t.kcalHigh)} kcal`, protein: `${num(t.protein)} g or more` };
  const small = x => text[x.id] || (h => h && aim(h, date))(S.habits.find(h => h.id === x.id));
  return html`<${Sheet} title=${`${g.filter(x => x.ok).length} of ${g.length} done`} close=${close}>
    <div class="card">${g.map(x => html`<div class=${'row sq' + (x.ok ? ' on' : '')}><${Ico} n=${x.icon} c=${x.color} on=${x.ok} /><span class="lab"><b>${x.habit ? label(S.habits.find(h => h.id === x.id)) : x.name}</b>${small(x) && html`<small>${small(x)}</small>`}</span><${Tick} /></div>`)}
      ${none.map(x => html`<div class="row sq"><${Ico} n=${x.icon} c=${x.color} on=${false} /><span class="lab"><b>${x.name}</b><small>${text[x.id]}</small></span><span class="dim">Not tracked</span></div>`)}</div>
    ${none.length > 0 && html`<p class="foot">What you did not track does not lower the day. You can still fill it in.</p>`}
    ${rest.length > 0 && html`<p class="foot">Not counted here today: ${rest.map(h => h.name).join(', ')}. Weekly habits count on the days you do them.</p>`}<//>`;
}

export function Weight({ date, close }) {
  const d = day(S, date), last = weights(S).filter(x => x.date < date).at(-1), first = S.settings.planWeight;
  const [v, set] = useState(round(kg.out(d.weight ?? last?.v ?? first ?? 70), 1)), e = expected(S, date), us = kg.unit === 'lb';
  return html`<${Sheet} title="Weight" close=${close} off=${!isNum(v)} done=${() => { setDay(date, { weight: kg.in(v) }); close(); }}>
    <${Dial} value=${v} onChange=${set} step=${us ? .2 : .1} dec=${1} unit=${kg.unit} label="weight" min=${us ? 66 : 30} max=${us ? 660 : 300} />
    <p class="foot center" style="padding:0 12px 14px">${[relDay(date, V.today), last && `last time ${num(kg.out(last.v), 1)} ${kg.unit}`, e != null && `plan ${num(kg.out(e), 1)} ${kg.unit}`].filter(Boolean).join(' · ')}<br />${d.hk?.weight ? 'From Apple Health. A number you type here replaces it.' : 'Best in the morning, before eating or drinking'}</p>
    ${isNum(d.weight) && html`<button class="btn sub red" type="button" onClick=${() => { setDay(date, { weight: null }); close(); }}>Remove</button>`}<//>`;
}

export function Sleep({ date, close }) {
  const d = day(S, date), prev = day(S, addDays(date, -1));
  const [bed, setBed] = useState(d.bed || prev.bed || '23:00'), [wake, setWake] = useState(d.wake || prev.wake || '07:00'), m = sleepMin(bed, wake);
  return html`<${Sheet} title="Sleep" close=${close} off=${m == null} done=${() => { setDay(date, { bed, wake, sleep: null }); close(); }}>
    <div class="dial"><div class="lone">${m == null ? '–' : hm(m)}</div><p>The night before ${fmtDay(date)}</p></div>
    <div class="card"><label class="row sq"><${Ico} n="bed" c="indigo" /><span class="lab">Went to bed</span><input id="bed" class="pick" type="time" value=${bed} onInput=${e => setBed(e.currentTarget.value)} /></label>
      <label class="row sq"><${Ico} n="sun" c="yellow" /><span class="lab">Woke up</span><input id="wake" class="pick" type="time" value=${wake} onInput=${e => setWake(e.currentTarget.value)} /></label></div>
    ${d.hk?.sleep && html`<p class="foot">From Apple Health. Times you set here replace it.</p>`}
    ${(d.bed || d.wake || isNum(d.sleep)) && html`<button class="btn sub red" style="margin-top:10px" type="button" onClick=${() => { setDay(date, { bed: null, wake: null, sleep: null }); close(); }}>Remove</button>`}<//>`;
}

export function Activity({ date, close }) {
  const d = day(S, date), [steps, setSteps] = useState(d.steps ?? null), [move, setMove] = useState(d.move ?? null), t = targets(S, date);
  const done = () => { const p = {}; if (steps !== (d.steps ?? null)) p.steps = steps; if (move !== (d.move ?? null)) p.move = move; if (Object.keys(p).length) setDay(date, p); close(); };
  return html`<${Sheet} title=${`Activity, ${fmtDay(date)}`} close=${close} done=${done}>
    <div class="card" style="margin-top:4px"><label class="row sq big"><${Ico} n="footprints" c="green" /><span class="lab">Steps</span><${NumIn} id="steps" value=${steps} live=${setSteps} onSave=${setSteps} placeholder="0" min=${0} max=${200000} /></label>
      <label class="row sq big"><${Ico} n="fire" c="red" /><span class="lab">Active calories</span><${NumIn} id="move" value=${move} live=${setMove} onSave=${setMove} placeholder="0" min=${0} max=${20000} /><span class="unit">kcal</span></label></div>
    <p class="foot">${d.hk?.steps || d.hk?.move ? 'From Apple Health. A number you type here replaces it for this day. ' : S.settings.health ? '' : 'Settings, Apple Health fills these in by itself. '}The goal is ${num(t.steps)} steps or ${num(t.move)} active kcal.</p><//>`;
}
