// Today: the day at a glance, then everything to tick.
import { html, useEffect, useLayoutEffect, useRef, useState } from './vendor.js';
import { S, saveMeta, setDay, toggleHabit } from './store.js';
import { V, goDate, goTab, open } from './nav.js';
import { Bar, BigRing, Count, Dial, H2, Head, Ico, Icon, NumIn, Ring, Seven, Sheet, Tick, Tile, Tip } from './ui.js';
import { GROUPS } from './defaults.js';
import { active, counts, countWeek, day, done, expected, firstDate, food, goals, planFor, planTone, pushPlan, score, sleepHours, sleepMinutes, targets, tooFast, versusPlan, weeklyGoal, weights } from './model.js';
import { addDays, dayNum, diffDays, fmtDay, fmtLong, isNum, monday, num, relDay, signed, sleepMin, WD } from './util.js';
import { Settings } from './settings.js';
import { Workout } from './training.js';
import { CheckIn, fastText, Metric } from './progress.js';

let shown = false;                                     // the ring fills once, when the app opens

const hm = m => html`${Math.floor(Math.round(m) / 60)}<small class="u">h</small> ${String(Math.round(m) % 60).padStart(2, '0')}<small class="u">m</small>`;

export function Today({ streak }) {
  const date = V.date, today = V.today, d = day(S, date), f = food(S, date), t = targets(S, date), sc = score(S, date, date === today);
  const [grown, grow] = useState(shown);
  useEffect(() => { shown = true; const a = requestAnimationFrame(() => requestAnimationFrame(() => grow(true))); return () => cancelAnimationFrame(a); }, []);
  const name = relDay(date, today), isToday = date === today, long = fmtLong(date), near = isToday || name === 'Yesterday';
  const title = near ? name : long.split(' ')[0], sub = near ? long : long.split(' ').slice(1).join(' ');
  const eaten = f.kcal, ticked = eaten == null && d.kcalOk, ok = ticked || (eaten != null && eaten >= t.kcalLow && eaten <= t.kcalHigh), c = ok ? 'green' : 'orange';
  const vs = versusPlan(S, date), sl = sleepMinutes(d), e = expected(S, date), week = get => Array.from({ length: 7 }, (_, i) => { const x = addDays(date, i - 6); return { date: x, v: get(day(S, x)) }; });
  const aim = k => isNum(d[k]) && d[k] >= t[k] ? 'Goal reached' : `Goal ${num(t[k])}`;

  return html`<${Bar} title=${title} right=${html`${!isToday && html`<button class="pill" type="button" onClick=${() => goDate(today)}>Today</button>`}<button class="round" type="button" aria-label="Settings" onClick=${() => open('page', Settings)}><${Icon} n="gear-six" s=${24} /></button>`} />
  <main class="screen">
    <${Head} title=${title} sub=${sub} />
    <${Week} />
    ${isToday && html`<${Fast} /><${Nudge} />`}
    <section class="card hero">
      <button class="big" type="button" aria-label=${`Calories: ${eaten ?? 0} of ${t.kcalLow} to ${t.kcalHigh}. Open food`} onClick=${() => goTab('food')}>
        <${BigRing} size=${128} w=${25} value=${grown ? (ticked ? 1 : (eaten || 0) / t.kcalHigh) : 0} color=${`var(--${c})`} band=${[t.kcalLow / t.kcalHigh, 1]} /></button>
      <div class="side">
        <button class=${'fact c-' + c} type="button" onClick=${() => goTab('food')}><span class="t">Calories<small>${ticked ? 'On target' : left(eaten || 0, t)}</small></span>
          <span class="n">${ticked ? 'Done' : html`<${Count} value=${eaten || 0} />/${num(t.kcalHigh)}<small class="u">kcal</small>`}</span></button>
        <button class="fact c-cyan" type="button" onClick=${() => goTab('food')}><span class="t">Protein</span>
          <span class="n">${d.proteinOk && f.protein == null ? 'Done' : html`<${Count} value=${f.protein ?? 0} />/${num(t.protein)}<small class="u">g</small>`}</span></button>
        <button class="fact c-goal" type="button" aria-label=${`${sc.pts} of ${sc.max} goals reached. Show them`} onClick=${() => open('sheet', Goals, { date })}><span class="t">Goals</span><span class="n"><${Count} value=${sc.pts} />/${sc.max}</span></button>
      </div>
    </section>

    <div class="grid2">
      <${Tile} name="Weight" c="purple" add=${!isNum(d.weight)} unit="kg" v=${isNum(d.weight) ? num(d.weight, 1) : null} onClick=${() => open('sheet', Weight, { date })}
        line=${vs != null ? html`<span class=${planTone(vs, isToday && tooFast(S, today))}>${signed(vs)}</span> vs plan` : isNum(d.weight) ? near ? name : fmtDay(date) : e != null ? `Plan ${num(e, 1)} kg` : 'Not weighed'}><${Seven} line days=${week(x => x.weight)} today=${date} /><//>
      <${Tile} name="Sleep" c="indigo" add=${sl == null} v=${sl == null ? null : hm(sl)} onClick=${() => open('sheet', Sleep, { date })}
        line=${sl == null ? 'Bed and wake time' : d.bed && d.wake ? `${d.bed} to ${d.wake}` : sleepHours(d) >= t.sleep ? 'Goal reached' : `Goal ${t.sleep} h`}><${Seven} days=${week(sleepHours)} today=${date} /><//>
      ${[['steps', 'Steps', 'green', ''], ['move', 'Move', 'move', 'kcal']].map(([k, label, col, unit]) => html`<${Tile} name=${label} c=${col} add=${!isNum(d[k])} unit=${unit} v=${isNum(d[k]) ? num(d[k]) : null} line=${aim(k)} onClick=${() => open('sheet', Activity, { date })}><${Seven} days=${week(x => x[k])} today=${date} /><//>`)}
    </div>

    <div class="cols">${GROUPS.map(g => { const list = S.habits.filter(h => h.group === g.id && active(h, date)); return list.length > 0 && html`<${Group} key=${g.id} g=${g} list=${list} date=${date} streak=${streak} />`; })}</div>

    <${H2}>Note<//>
    <${Note} key=${date} date=${date} text=${d.note || ''} />
  </main>`;
}

const left = (k, t) => k > t.kcalHigh ? `${num(k - t.kcalHigh)} over` : k >= t.kcalLow ? 'On target' : `${num(t.kcalLow - k)} to go`;

function Week() {
  const ref = useRef(), first = monday(firstDate(S, V.today)), cur = monday(V.today);
  const n = Math.min(60, diffDays(cur, first) / 7 + 1), start = addDays(cur, -7 * (n - 1)), at = Math.max(0, diffDays(monday(V.date), start) / 7);
  useLayoutEffect(() => { ref.current.scrollLeft = at * ref.current.clientWidth; }, [at, n]);
  return html`<div class="week" ref=${ref}>${Array.from({ length: n }, (_, w) => html`<div key=${w}>${WD.map((name, i) => {
    const d = addDays(start, w * 7 + i), s = d <= V.today ? score(S, d, d === V.today) : null;
    return html`<button type="button" class=${d === V.today ? 'now' : ''} disabled=${d > V.today} aria-pressed=${d === V.date} aria-label=${fmtDay(d) + (s ? `, ${s.pts} of ${s.max} goals` : '')} onClick=${() => goDate(d)}>
      <span>${name[0]}</span><span class="r"><${Ring} size=${42} w=${5} value=${s && s.logged ? s.pts / s.max : 0} /><b>${dayNum(d)}</b></span></button>`; })}</div>`)}</div>`;
}

// Weight coming off too fast. Hidden for a week once read.
function Fast() {
  const now = V.today, fast = tooFast(S, now);
  if (!fast || (S.meta.fast && diffDays(now, S.meta.fast) < 7)) return null;
  return html`<${Tip} icon="scales" c="purple" title="Your weight is dropping fast" text=${fastText(fast)} label="Show weight" run=${() => open('page', Metric, { id: 'weight' })} hideLabel="Hide for a week" hide=${() => saveMeta({ fast: now })} />`;
}

// One quiet line: the tape on Mondays, or something missing yesterday that is easy to add the morning after
function Nudge() {
  const now = V.today, y = addDays(now, -1), d = day(S, y), f = food(S, y);
  if (S.meta.nudge === now) return null;
  const line = (title, label, run, icon, c) => html`<${Tip} icon=${icon} c=${c} title=${title} label=${label} run=${run} hideLabel="Hide until tomorrow" hide=${() => saveMeta({ nudge: now })} />`;
  if (now === monday(now) && !S.weeks[now]?.waist && Object.keys(S.weeks).length) return line('It’s Monday. Measure your waist', 'Measure', () => open('sheet', CheckIn, { mon: now }), 'ruler', 'teal');
  const miss = firstDate(S, now) < y ? [!isNum(d.steps) && 'steps', f.kcal == null && !d.kcalOk && 'calories'].filter(Boolean) : [];
  return miss.length ? line(`Yesterday has no ${miss.join(' and no ')}`, 'Add', () => goDate(y), 'calendar-check', 'goal') : null;
}

function Group({ g, list, date, streak }) {
  const n = list.filter(h => done(S, date, h.id)).length;
  return html`<section><${H2} side=${html`<span class="side">${n} of ${list.length}</span>`}>${g.name}<//>
  <div class="card">${list.map(h => html`<${Habit} key=${h.id} h=${h} date=${date} run=${streak[h.id]} />`)}</div></section>`;
}

function Habit({ h, date, run }) {
  const on = done(S, date, h.id), plan = h.id === 'lift' ? planFor(S, date) : null;
  let sub = h.sub;
  if (h.id === 'push') sub = pushPlan(S, date)?.text;
  else if (h.weekly) sub = `${countWeek(S, h.id, monday(date))} of ${weeklyGoal(S, h, monday(date))} this week`;
  else if (h.alt) sub = !on && done(S, addDays(date, -1), h.id) ? 'Rest night, done yesterday' : 'Every other night';
  // A switch inside the label gives the tap a light haptic on iPhone
  return html`<label class=${'row ic' + (on ? ' on' : '')}><input class="sr" type="checkbox" switch checked=${on} onChange=${() => toggleHabit(date, h.id)} />
    <${Icon} n=${h.icon} c=${h.color} /><span class="lab"><b>${h.name}</b>${sub && html`<small>${sub}</small>`}</span>
    ${plan && html`<button class="small" type="button" onClick=${e => { e.preventDefault(); e.stopPropagation(); open('page', Workout, { dayId: plan.id, date }); }}>${plan.name}</button>`}
    ${run?.now > 1 && html`<span class="fire" aria-label=${`${run.now} ${h.weekly ? 'weeks' : 'days'} in a row`}><${Icon} n="fire" s=${15} />${run.now}</span>`}<${Tick} /></label>`;
}

function Note({ date, text }) {
  const [v, set] = useState(text), t = useRef(0), last = useRef(text);
  const store = x => { clearTimeout(t.current); if (x !== last.current) { last.current = x; setDay(date, { note: x.trim() ? x : null }); } };
  return html`<div class="card"><textarea class="note" aria-label="Note for the day" placeholder="How did the day go?" value=${v} maxlength="4000"
    onInput=${e => { const x = e.currentTarget.value; set(x); clearTimeout(t.current); t.current = setTimeout(() => store(x), 500); }} onBlur=${e => store(e.currentTarget.value)} /></div>`;
}

// ---------- Sheets ----------

export function Goals({ date, close }) {
  const all = goals(S, date), past = date < V.today, g = past ? all.filter(x => !x.none) : all, none = past ? all.filter(x => x.none) : [], t = targets(S, date), rest = [...new Set(S.habits.filter(h => active(h, date) && !counts(h, date)).map(h => h.name))];
  const aim = { steps: `${num(t.steps)} steps or ${num(t.move)} kcal`, sleep: `${t.sleep} h or more`, kcal: `${num(t.kcalLow)} to ${num(t.kcalHigh)} kcal`, protein: `${num(t.protein)} g or more` };
  return html`<${Sheet} title=${`${g.filter(x => x.ok).length} of ${g.length} goals`} close=${close}>
    <div class="card">${g.map(x => html`<div class=${'row' + (x.ok ? ' on' : '')}><span class="lab"><b>${x.name}</b>${aim[x.id] && html`<small>${aim[x.id]}</small>`}</span><${Tick} /></div>`)}
      ${none.map(x => html`<div class="row none"><span class="lab"><b>${x.name}</b><small>${aim[x.id]}</small></span><span class="dim">Not tracked</span></div>`)}</div>
    ${none.length > 0 && html`<p class="foot">Goals you did not track don’t lower the score. You can still fill them in.</p>`}
    ${rest.length > 0 && html`<p class="foot">Tracked without counting here: ${rest.join(', ').toLowerCase()}. Change this in Settings, Daily habits.</p>`}<//>`;
}

export function Weight({ date, close }) {
  const d = day(S, date), last = weights(S).filter(x => x.date < date).at(-1);
  const [v, set] = useState(d.weight ?? last?.v ?? 75), e = expected(S, date);
  return html`<${Sheet} title="Weight" close=${close} off=${!isNum(v)} done=${() => { setDay(date, { weight: v }); close(); }}>
    <${Dial} value=${v} onChange=${set} step=${.1} dec=${1} unit="kg" label="weight" min=${30} max=${300} />
    <p class="foot" style="text-align:center;padding:0 12px 14px">${[relDay(date, V.today), last && `last time ${num(last.v, 1)} kg`, e != null && `plan ${num(e, 1)} kg`].filter(Boolean).join(' · ')}<br />In the morning, after the toilet, before eating or drinking</p>
    ${isNum(d.weight) && html`<button class="btn sub red" type="button" onClick=${() => { setDay(date, { weight: null }); close(); }}>Remove</button>`}<//>`;
}

export function Sleep({ date, close }) {
  const d = day(S, date), prev = day(S, addDays(date, -1));
  const [bed, setBed] = useState(d.bed || prev.bed || '23:30'), [wake, setWake] = useState(d.wake || prev.wake || '07:30'), m = sleepMin(bed, wake);
  return html`<${Sheet} title="Sleep" close=${close} off=${m == null} done=${() => { setDay(date, { bed, wake, sleep: null }); close(); }}>
    <div class="dial c-indigo"><div class="lone">${m == null ? '–' : hm(m)}</div><p>The night before ${fmtDay(date)}</p></div>
    <div class="card"><label class="row sq"><${Ico} n="bed" c="indigo" /><span class="lab">Went to bed</span><input id="bed" class="pick" type="time" value=${bed} onInput=${e => setBed(e.currentTarget.value)} /></label>
      <label class="row sq"><${Ico} n="sun" c="orange" /><span class="lab">Woke up</span><input id="wake" class="pick" type="time" value=${wake} onInput=${e => setWake(e.currentTarget.value)} /></label></div>
    ${(d.bed || d.wake || isNum(d.sleep)) && html`<button class="btn sub red" style="margin-top:10px" type="button" onClick=${() => { setDay(date, { bed: null, wake: null, sleep: null }); close(); }}>Remove</button>`}<//>`;
}

export function Activity({ date, close }) {
  const d = day(S, date), [steps, setSteps] = useState(d.steps ?? null), [move, setMove] = useState(d.move ?? null), t = S.settings;
  return html`<${Sheet} title=${`Activity, ${fmtDay(date)}`} close=${close} done=${() => { setDay(date, { steps, move }); close(); }}>
    <div class="card" style="margin-top:4px"><label class="row sq big"><${Ico} n="footprints" c="green" /><span class="lab">Steps</span><${NumIn} id="steps" value=${steps} live=${setSteps} onSave=${setSteps} placeholder="0" min=${0} max=${200000} /></label>
      <label class="row sq big"><${Ico} n="fire" c="move" /><span class="lab">Move</span><${NumIn} id="move" value=${move} live=${setMove} onSave=${setMove} placeholder="0" min=${0} max=${20000} /><span class="unit">kcal</span></label></div>
    <p class="foot">Copy both numbers from the Fitness app. The goal is ${num(t.steps)} steps or ${num(t.move)} kcal.</p><//>`;
}
