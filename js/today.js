// Today: the day at a glance, then everything to tick.
import { html, useEffect, useLayoutEffect, useRef, useState } from './vendor.js';
import { S, saveMeta, setDay, toggleHabit } from './store.js';
import { V, goDate, goTab, open } from './nav.js';
import { Bar, Chev, Dial, Dots, H2, Icon, Meter, NumIn, Ring, Sheet, Spark, Tick } from './ui.js';
import { GROUPS } from './defaults.js';
import { active, counts, countWeek, day, done, expected, firstDate, food, goals, planFor, planTone, pushPlan, score, sleepHours, sleepMinutes, targets, tooFast, versusPlan, weeklyGoal, weights } from './model.js';
import { addDays, dayNum, diffDays, durText, fmtDay, fmtLong, isNum, monday, num, relDay, signed, sleepMin, WD } from './util.js';
import { Settings } from './settings.js';
import { Workout } from './training.js';
import { CheckIn, fastText, Metric } from './progress.js';

let shown = false;                                     // the ring fills once, when the app opens

export function Today({ streak }) {
  const date = V.date, today = V.today, d = day(S, date), f = food(S, date), t = targets(S, date), sc = score(S, date, date === today);
  const [grown, grow] = useState(shown);
  useEffect(() => { shown = true; const a = requestAnimationFrame(() => requestAnimationFrame(() => grow(true))); return () => cancelAnimationFrame(a); }, []);
  const title = relDay(date, today), isToday = date === today;
  const eaten = f.kcal, state = eaten == null ? d.kcalOk ? 'ok' : '' : eaten > t.kcalHigh ? 'over' : eaten >= t.kcalLow ? 'ok' : '';
  const color = state === 'ok' ? 'var(--green)' : state === 'over' ? 'var(--red)' : 'var(--orange)';
  const vs = versusPlan(S, date), ws = weights(S).filter(x => x.date <= date).slice(-10).map(x => x.v), sl = sleepMinutes(d);

  return html`<${Bar} title=${title} right=${html`${!isToday && html`<button class="pill" type="button" onClick=${() => goDate(today)}>Today</button>`}<button class="round" type="button" aria-label="Settings" onClick=${() => open('page', Settings)}><${Icon} n="gear-six" /></button>`} />
  <main class="screen">
    <div class="head"><p class="over">${isToday || title === 'Yesterday' ? fmtLong(date) : ' '}</p><h1>${title}</h1></div>
    <${Week} />
    ${isToday && html`<${Fast} /><${Nudge} />`}
    <section class="card hero">
      <button class="big" type="button" aria-label=${`Calories: ${eaten ?? 0} of ${t.kcalLow} to ${t.kcalHigh}. Open food`} onClick=${() => goTab('food')}>
        <${Ring} size=${132} w=${15} value=${grown ? (d.kcalOk && eaten == null ? 1 : (eaten || 0) / t.kcalHigh) : 0} color=${color} band=${[t.kcalLow / t.kcalHigh, 1]} />
        <div><b>${eaten != null ? num(eaten) : d.kcalOk ? '✓' : '0'}</b><small>${eaten == null && d.kcalOk ? 'on target' : left(eaten || 0, t)}</small></div>
      </button>
      <div class="side">
        <button class="meter" type="button" onClick=${() => goTab('food')}>
          <span class="top"><span>Protein</span><span>${d.proteinOk && f.protein == null ? html`<b>✓</b>` : html`<b>${num(f.protein ?? 0)}</b> / ${num(t.protein)} g`}</span></span>
          <${Meter} value=${d.proteinOk && f.protein == null ? t.protein : f.protein} max=${t.protein} color="var(--cyan)" /></button>
        <button class="meter" type="button" aria-label=${`${sc.pts} of ${sc.max} goals reached. Show them`} onClick=${() => open('sheet', Goals, { date })}>
          <span class="top"><span>Goals</span><span><b>${sc.pts}</b> / ${sc.max}</span></span><${Dots} n=${sc.pts} of=${sc.max} /></button>
      </div>
    </section>

    <div class="grid2">
      <button class="tile" type="button" onClick=${() => open('sheet', Weight, { date })}>
        <span class="k c-purple"><${Icon} n="scales" s=${18} />Weight</span>
        <span class="v">${isNum(d.weight) ? html`${num(d.weight, 1)}<small>kg</small>` : '–'}</span>
        <span class="f">${vs != null ? html`<span class=${planTone(vs, isToday && tooFast(S, today))}>${signed(vs)}</span> vs plan` : isNum(d.weight) ? ' ' : expected(S, date) != null ? `Plan ${num(expected(S, date), 1)} kg` : 'Not weighed'}</span>
        ${isNum(d.weight) ? html`<${Spark} values=${ws} color="var(--purple)" />` : html`<span class="plus"><${Icon} n="plus" s=${18} /></span>`}</button>
      <button class="tile" type="button" onClick=${() => open('sheet', Sleep, { date })}>
        <span class="k c-indigo"><${Icon} n="moon-stars" s=${18} />Sleep</span>
        <span class="v">${sl != null ? html`${Math.floor(Math.round(sl) / 60)}<small style="margin:0 5px 0 2px">h</small>${String(Math.round(sl) % 60).padStart(2, '0')}<small style="margin-left:2px">min</small>` : '–'}</span>
        <span class="f">${sl == null ? 'Bed and wake time' : d.bed && d.wake ? `${d.bed} to ${d.wake}` : sleepHours(d) >= t.sleep ? 'Goal reached' : `Goal ${t.sleep} h`}</span>
        ${sl == null && html`<span class="plus"><${Icon} n="plus" s=${18} /></span>`}</button>
      ${[['steps', 'Steps', 'green', 'footprints', ''], ['move', 'Move', 'pink', 'fire', 'kcal']].map(([k, name, c, icon, unit]) => html`
      <button class="tile" type="button" onClick=${() => open('sheet', Activity, { date })}>
        <span class=${'k c-' + c}><${Icon} n=${icon} s=${18} />${name}</span>
        <span class="v">${isNum(d[k]) ? html`${num(d[k])}${unit && html`<small>${unit}</small>`}` : '–'}</span>
        <span class="f">${isNum(d[k]) && d[k] >= t[k] ? 'Goal reached' : `Goal ${num(t[k])}`}</span>
        ${!isNum(d[k]) && html`<span class="plus"><${Icon} n="plus" s=${18} /></span>`}</button>`)}
    </div>

    ${GROUPS.map(g => { const list = S.habits.filter(h => h.group === g.id && active(h, date)); return list.length > 0 && html`<${Group} key=${g.id} g=${g} list=${list} date=${date} streak=${streak} />`; })}

    <${H2}>Note<//>
    <${Note} key=${date} date=${date} text=${d.note || ''} />
  </main>`;
}

const left = (k, t) => k > t.kcalHigh ? html`kcal<br />${num(k - t.kcalHigh)} over` : k >= t.kcalLow ? html`kcal<br />on target` : html`kcal<br />${num(t.kcalLow - k)} to go`;

function Week() {
  const ref = useRef(), first = monday(firstDate(S, V.today)), cur = monday(V.today);
  const n = Math.min(60, diffDays(cur, first) / 7 + 1), start = addDays(cur, -7 * (n - 1)), at = Math.max(0, diffDays(monday(V.date), start) / 7);
  useLayoutEffect(() => { ref.current.scrollLeft = at * ref.current.clientWidth; }, [at, n]);
  return html`<div class="week" ref=${ref}>${Array.from({ length: n }, (_, w) => html`<div key=${w}>${WD.map((name, i) => {
    const d = addDays(start, w * 7 + i), s = d <= V.today ? score(S, d, d === V.today) : null;
    return html`<button type="button" class=${d === V.today ? 'now' : ''} disabled=${d > V.today} aria-pressed=${d === V.date} aria-label=${fmtDay(d) + (s ? `, ${s.pts} of ${s.max} goals` : '')} onClick=${() => goDate(d)}>
      <span>${name[0]}</span><span class="r"><${Ring} size=${38} w=${4} value=${s && s.logged ? s.pts / s.max : 0} color="var(--green)" />${dayNum(d)}</span></button>`; })}</div>`)}</div>`;
}

// Weight coming off too fast. Hidden for a week once read.
function Fast() {
  const now = V.today, fast = tooFast(S, now);
  if (!fast || (S.meta.fast && diffDays(now, S.meta.fast) < 7)) return null;
  return html`<div class="card nudge"><span class="grow">${fastText(fast)}</span><button type="button" onClick=${() => open('page', Metric, { id: 'weight' })}>Weight</button>
    <button class="x" type="button" aria-label="Hide for a week" onClick=${() => saveMeta({ fast: now })}><${Icon} n="x" s=${16} /></button></div>`;
}

// One quiet line: the tape on Mondays, or something missing yesterday that is easy to add the morning after
function Nudge() {
  const now = V.today, y = addDays(now, -1), d = day(S, y), f = food(S, y);
  if (S.meta.nudge === now) return null;
  const line = (text, label, run) => html`<div class="card nudge"><span class="grow">${text}</span><button type="button" onClick=${run}>${label}</button>
    <button class="x" type="button" aria-label="Hide until tomorrow" onClick=${() => saveMeta({ nudge: now })}><${Icon} n="x" s=${16} /></button></div>`;
  if (now === monday(now) && !S.weeks[now]?.waist && Object.keys(S.weeks).length) return line('Monday: time to measure your waist.', 'Measure', () => open('sheet', CheckIn, { mon: now }));
  const miss = firstDate(S, now) < y ? [!isNum(d.steps) && 'steps', f.kcal == null && !d.kcalOk && 'calories'].filter(Boolean) : [];
  return miss.length ? line(`Yesterday has no ${miss.join(' and no ')} yet.`, 'Add', () => goDate(y)) : null;
}

function Group({ g, list, date, streak }) {
  const n = list.filter(h => done(S, date, h.id)).length;
  return html`<${H2} side=${html`<span class="side">${n} of ${list.length}</span>`}>${g.name}<//>
  <div class="card">${list.map(h => html`<${Habit} key=${h.id} h=${h} date=${date} run=${streak[h.id]} />`)}</div>`;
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
    ${plan && html`<button class="tag" type="button" style="min-height:32px;border-radius:16px;padding:0 13px;font-size:14px" onClick=${e => { e.preventDefault(); e.stopPropagation(); open('page', Workout, { dayId: plan.id, date }); }}>${plan.name}</button>`}
    ${run?.now > 1 && html`<span class="fire" aria-label=${`${run.now} ${h.weekly ? 'weeks' : 'days'} in a row`}><${Icon} n="fire" s=${14} />${run.now}</span>`}<${Tick} /></label>`;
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
    <div class="dial"><div class="num" style="font-size:44px;line-height:52px;letter-spacing:-1px">${m == null ? '–' : durText(m)}</div><p>The night before ${fmtDay(date)}</p></div>
    <div class="fields"><label class="field time"><span>Went to bed</span><input id="bed" type="time" value=${bed} onInput=${e => setBed(e.currentTarget.value)} /></label>
      <label class="field time"><span>Woke up</span><input id="wake" type="time" value=${wake} onInput=${e => setWake(e.currentTarget.value)} /></label></div>
    ${(d.bed || d.wake || isNum(d.sleep)) && html`<button class="btn sub red" style="margin-top:10px" type="button" onClick=${() => { setDay(date, { bed: null, wake: null, sleep: null }); close(); }}>Remove</button>`}<//>`;
}

export function Activity({ date, close }) {
  const d = day(S, date), [steps, setSteps] = useState(d.steps ?? null), [move, setMove] = useState(d.move ?? null), t = S.settings;
  return html`<${Sheet} title=${`Activity, ${fmtDay(date)}`} close=${close} done=${() => { setDay(date, { steps, move }); close(); }}>
    <div class="fields" style="padding-top:6px"><label class="field"><span>Steps</span><${NumIn} id="steps" cls="" value=${steps} live=${setSteps} onSave=${setSteps} placeholder="0" min=${0} max=${200000} /></label>
      <label class="field"><span>Move, kcal</span><${NumIn} id="move" cls="" value=${move} live=${setMove} onSave=${setMove} placeholder="0" min=${0} max=${20000} /></label></div>
    <p class="foot">Copy both numbers from the Fitness app. The goal is ${num(t.steps)} steps or ${num(t.move)} kcal.</p><//>`;
}
