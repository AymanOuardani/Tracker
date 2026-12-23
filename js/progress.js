// Progress: weight against the plan, tape, averages and the weekly check-in.
import { html, useState } from './vendor.js';
import { S, saveWeek } from './store.js';
import { V, open, toast } from './nav.js';
import { Bar, Chev, Empty, H2, Icon, Meter, NumIn, Page, Seg, Sheet, Spark, Switch } from './ui.js';
import { Chart, Legend } from './chart.js';
import { TAPE } from './defaults.js';
import { avg7, bodyFat, day, expected, firstDate, food, forecast, fullName, goals, logged, score, sleepHours, tapeSeries, tapeStats, targets, tooFast, versusPlan, weekly, weekNo, weights, weightStats } from './model.js';
import { addDays, clamp, diffDays, fmtDay, fmtRange, fmtShort, isNum, mean, monday, num, relDay, round, signed } from './util.js';
import { Activity, Goals, Sleep, Weight } from './today.js';
import { copyText } from './platform.js';

const pct = x => x == null ? '–' : `${Math.round(x * 100)}%`;
const day0 = d => score(S, d, d === V.today);
export const fastText = f => `You’re losing ${num(f.perWeek, 1)} kg a week, ${f.plan ? `faster than the ${num(f.plan, f.plan * 10 % 1 ? 2 : 1)} you planned` : 'which is fast for your weight'}. Eat a little more.`;
const kilo = x => x == null ? '–' : x >= 10000 ? num(x / 1000, 1) + 'k' : num(x);

// Weight lines, shared by the card and the detail page
function weightLines(from, to) {
  const list = weights(S), t = S.settings, avg = list.map(x => ({ date: x.date, v: avg7(list, x.date) }));
  const plan = t.planStart && isNum(t.planWeight) ? [t.planStart > from ? t.planStart : from, to].filter(d => d >= t.planStart).map(d => ({ date: d, v: t.planWeight - t.planRate / 7 * diffDays(d, t.planStart) })) : [];
  return [{ name: 'Plan', color: 'var(--t2)', pts: plan.length > 1 ? plan : [], dash: true, quiet: true }, { name: 'Weigh-in', color: 'var(--purple)', pts: list, dots: true }, { name: '7-day average', color: 'var(--purple)', pts: avg }];
}
const weightLegend = () => html`<${Legend} items=${[['line', 'var(--purple)', '7-day average'], ['dot', 'var(--purple)', 'Weigh-in'], S.settings.planStart && ['dash', 'var(--t2)', 'Plan']].filter(Boolean)} />`;

export function Progress() {
  const t = S.settings, today = V.today, w = weightStats(S), fc = forecast(S), fast = tooFast(S, today), waist = tapeStats(S, 'waist', t.goalWaist), bf = tapeStats(S, 'bf', t.goalBF);
  const weeks = weekly(S, today), cur = weeks.at(-1), no = weekNo(S, today), from = w.list[0]?.date, mon = monday(today), checked = !!S.weeks[mon]?.waist;
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const tiles = [
    ['steps', 'Steps', 'footprints', 'green', kilo(cur.steps), '', last7.map(d => S.days[d]?.steps)], ['kcal', 'Calories', 'fork-knife', 'orange', cur.kcal == null ? '–' : num(cur.kcal), 'kcal', last7.map(d => food(S, d).kcal)],
    ['sleep', 'Sleep', 'moon-stars', 'indigo', cur.sleep == null ? '–' : num(cur.sleep, 1), 'h', last7.map(d => sleepHours(day(S, d)))], ['score', 'Goals', 'target', 'green', cur.habits == null ? '–' : Math.round(cur.habits * 100), '%', last7.map(d => { const s = day0(d); return s.logged ? s.pts / s.max : null; })]];
  return html`<${Bar} title="Progress" /><main class="screen">
    <div class="head"><p class="over">${no > 0 && no <= t.weeks ? `Week ${no} of ${t.weeks} · day ${diffDays(today, t.start) + 1}` : fmtDay(today)}</p><h1>Progress</h1></div>

    <section class="card pad"><button class="stat" style="width:100%" type="button" onClick=${() => open('page', Metric, { id: 'weight' })}>
        <span><span class="l c-purple"><${Icon} n="scales" s=${18} />Weight</span><span class="v">${w.now == null ? '–' : num(w.now, 1)}<small>kg</small></span><small class="dim" style="display:block;font-size:13px">7-day average</small></span>
        ${w.lost != null && html`<span class="r"><b>${signed(-w.lost)} kg</b>since ${fmtShort(from)}</span>`}</button>
      ${w.list.length > 1 ? html`<div style="margin-top:14px"><${Chart} from=${from} to=${addDays(today, Math.max(2, Math.round(diffDays(today, from) * .05)))} height=${210} dec=${1} unit="kg" label="Weight over time" lines=${weightLines(from, today)} refs=${isNum(t.goalWeight) ? [{ v: t.goalWeight, label: `Goal ${num(t.goalWeight, 1)}` }] : []} />${weightLegend()}</div>`
        : html`<p class="dim" style="font-size:15px;margin-top:10px">Weigh yourself in the morning and the curve starts here.</p>`}
      ${w.progress != null && html`<div style="margin-top:18px"><${Meter} value=${w.progress} max=${1} color="var(--purple)" /><p class="dim" style="font-size:13px;line-height:18px;margin-top:8px">${Math.round(w.progress * 100)}% of the way to ${num(t.goalWeight, 1)} kg${fc ? `. At the pace of the last 3 weeks, around ${fmtShort(fc.date)}` : w.now <= t.goalWeight ? '. Goal reached' : ''}.</p></div>`}
      ${fast && html`<p class="warn" style="font-size:15px;line-height:20px;margin-top:12px">${fastText(fast)}</p>`}</section>

    <div class="grid2">
      ${[['waist', 'Waist', 'ruler', 'teal', waist, 'cm', t.goalWaist, 1], ['bf', 'Body fat', 'person-arms-spread', 'mint', bf, '%', t.goalBF, 1]].map(([id, name, icon, c, s, unit, goal, dec]) => html`<button class="tile" type="button" onClick=${() => open('page', Tape, { id })}>
        <span class=${'k c-' + c}><${Icon} n=${icon} s=${18} />${name}</span><span class="v">${s.now == null ? '–' : num(s.now, dec)}<small>${unit}</small></span>
        <span class="f">${s.list.length > 1 ? `${signed(-s.lost)} since ${fmtShort(s.list[0].date)}` : isNum(goal) ? `Goal ${num(goal, dec === 1 && goal % 1 ? 1 : 0)} ${unit}` : 'Measure on Mondays'}</span><${Spark} values=${s.list.map(x => x.v)} color=${`var(--${c})`} /></button>`)}
    </div>

    <${H2}>Averages this week<//>
    <div class="grid2" style="margin-top:0">${tiles.map(([id, name, icon, c, v, unit, spark]) => html`<button class="tile" type="button" onClick=${() => open('page', Metric, { id })}><span class=${'k c-' + c}><${Icon} n=${icon} s=${18} />${name}</span>
      <span class="v">${v}<small>${v === '–' ? '' : unit}</small></span><span class="f">${({ steps: `Goal ${num(t.steps)}`, kcal: `${num(t.kcalLow)} to ${num(t.kcalHigh)}`, sleep: `Goal ${t.sleep} h`, score: 'Of the daily goals' })[id]}</span><${Spark} values=${spark} color=${`var(--${c})`} /></button>`)}</div>

    <${H2} side=${html`<button class="link" type="button" onClick=${() => open('sheet', CheckIn, { mon })}>${checked ? 'Edit this week' : 'Check in'}</button>`}>Weeks<//>
    ${!checked && html`<button class="card press row" style="margin-bottom:12px;padding:14px 16px" type="button" onClick=${() => open('sheet', CheckIn, { mon })}><${Icon} n="ruler" c="teal" /><span class="lab"><b>Monday check-in</b><small>Waist and neck, before eating</small></span><${Chev} /></button>`}
    <div class="card rows"><div class="wk hd"><span>Week</span><span>Weight</span><span>Waist</span><span>Steps</span><span>Goals</span></div>
      ${[...weeks].reverse().map(x => html`<button class="wk" type="button" onClick=${() => open('sheet', CheckIn, { mon: x.mon })}><span>${x.no > 0 ? `Week ${x.no}` : 'Before'}<small>${fmtShort(x.mon)}</small></span>
        <span>${x.weight == null ? '–' : num(x.weight, 1)}<small>${x.dWeight == null ? ' ' : signed(x.dWeight)}</small></span><span>${x.waist == null ? '–' : num(x.waist, 1)}<small>${x.dWaist == null ? ' ' : signed(x.dWaist)}</small></span>
        <span>${kilo(x.steps)}<small class="ses">${x.lifts > 0 && html`<${Icon} n="barbell" s=${14} />${x.lifts}`}</small></span><span>${pct(x.habits)}<small class="ses">${x.tennis > 0 && html`<${Icon} n="tennis-ball" s=${12} />${x.tennis}`}</small></span></button>`)}</div>

    <button class="btn" style="margin-top:24px" type="button" onClick=${async () => toast(await copyText(report(14)) ? 'Last 14 days copied. Paste them to Claude' : 'Copying is not possible here')}><${Icon} n="copy" s=${18} />Copy the last 14 days for Claude</button>
  </main>`;
}

// ---------- One measure in detail ----------

const METRICS = {
  weight: { name: 'Weight', unit: 'kg', dec: 1, color: 'var(--purple)', get: d => S.days[d]?.weight, sheet: Weight, line: true },
  steps: { name: 'Steps', unit: '', dec: 0, color: 'var(--green)', get: d => S.days[d]?.steps, sheet: Activity, goal: t => t.steps, hit: (v, t) => v >= t.steps },
  move: { name: 'Move', unit: 'kcal', dec: 0, color: 'var(--pink)', get: d => S.days[d]?.move, sheet: Activity, goal: t => t.move, hit: (v, t) => v >= t.move },
  sleep: { name: 'Sleep', unit: 'h', dec: 1, color: 'var(--indigo)', get: d => sleepHours(day(S, d)), sheet: Sleep, goal: t => t.sleep, hit: (v, t) => v >= t.sleep },
  kcal: { name: 'Calories', unit: 'kcal', dec: 0, color: 'var(--orange)', get: d => food(S, d).kcal, band: t => ({ a: t.kcalLow, b: t.kcalHigh }), hit: (v, t) => v >= t.kcalLow && v <= t.kcalHigh, day: true },
  protein: { name: 'Protein', unit: 'g', dec: 0, color: 'var(--cyan)', get: d => food(S, d).protein, goal: t => t.protein, hit: (v, t) => v >= t.protein, day: true },
  score: { name: 'Goals', unit: '%', dec: 0, color: 'var(--green)', get: d => { const s = day0(d); return s.logged ? Math.round(s.pts / s.max * 100) : null; }, sheet: Goals, goal: () => 80, hit: v => v >= 80, note: 'Share of the daily goals reached. The line marks 80%.' },
};
const TWIN = { steps: [['steps', 'Steps'], ['move', 'Move']], move: [['steps', 'Steps'], ['move', 'Move']], kcal: [['kcal', 'Calories'], ['protein', 'Protein']], protein: [['kcal', 'Calories'], ['protein', 'Protein']] };

export function Metric({ id: first, close }) {
  const [id, setId] = useState(first), m = METRICS[id], today = V.today, start = firstDate(S, today), at = d => targets(S, d);
  const [len, setLen] = useState(m.line ? 91 : 30), [back, setBack] = useState(0);
  const all = len === 0, size = all ? diffDays(today, start) + 1 : len, to = addDays(today, -back * size), min = addDays(to, -6), wide = addDays(to, 1 - size), from = [wide > start ? wide : start, min].sort()[0], n = diffDays(to, from) + 1, t = at(to);
  const moved = (S.settings.past || []).filter(x => x.until > from && x.until <= to && JSON.stringify([m.goal?.(at(addDays(x.until, -1))), m.band?.(at(addDays(x.until, -1)))]) !== JSON.stringify([m.goal?.(at(x.until)), m.band?.(at(x.until))])).at(-1);
  const dates = Array.from({ length: n }, (_, i) => addDays(from, i)), pts = dates.map(d => ({ date: d, v: m.get(d) })).filter(p => isNum(p.v)), full = m.day && pts.length > 1 ? pts.filter(p => p.date !== today) : pts, vals = full.map(p => p.v);
  const weekBars = n > 62, bars = weekBars ? (() => { const g = new Map(); for (const p of pts) { const k = monday(p.date); g.set(k, [...(g.get(k) || []), p.v]); } return [...g].map(([k, v]) => ({ date: k, span: 7, v: mean(v), dim: !m.hit?.(mean(v), at(addDays(k, 6))) })); })() : pts.map(p => ({ ...p, dim: !m.hit?.(p.v, at(p.date)) }));
  const goal = m.goal?.(t), show = v => v == null ? '–' : num(v, m.dec), hits = m.hit ? full.filter(p => m.hit(p.v, at(p.date))).length : 0;
  return html`<${Page} title=${m.name} close=${close} head=${m.name}>
    ${TWIN[id] && html`<div style="margin-bottom:12px"><${Seg} label="Measure" value=${id} options=${TWIN[id]} onPick=${setId} /></div>`}
    <${Seg} label="Period" value=${len} options=${[[7, 'Week'], [30, 'Month'], [91, '3 months'], [0, 'All']]} onPick=${v => { setLen(v); setBack(0); }} />
    <div class="daynav" style="justify-content:space-between;margin:10px -8px 4px">${html`<button type="button" aria-label="Earlier" disabled=${all || from <= start} onClick=${() => setBack(back + 1)}><${Icon} n="caret-left" s=${18} /></button>`}<span>${fmtRange(from, to)}</span>
      <button type="button" aria-label="Later" disabled=${!back} onClick=${() => setBack(back - 1)}><${Icon} n="caret-right" s=${18} /></button></div>
    <div class="card pad">${m.line ? html`<${Chart} from=${from} to=${to} height=${250} dec=${1} unit="kg" label=${m.name} lines=${weightLines(from, to)} refs=${isNum(t.goalWeight) ? [{ v: t.goalWeight, label: `Goal ${num(t.goalWeight, 1)}` }] : []} />${weightLegend()}`
      : html`<${Chart} from=${weekBars ? monday(from) : from} to=${weekBars ? addDays(monday(to), 6) : to} height=${230} dec=${m.dec} unit=${m.unit} label=${m.name} bars=${{ name: m.name, color: m.color, pts: bars }} refs=${goal ? [{ v: goal }] : []} band=${m.band?.(t)} />
        <${Legend} items=${[['box', m.color, id === 'kcal' ? 'In the range' : 'Goal reached'], ['box', `color-mix(in srgb, ${m.color} 38%, transparent)`, id === 'kcal' ? 'Outside it' : 'Not reached'], goal ? ['dash', 'var(--t2)', `Goal ${num(goal, goal % 1 ? 1 : 0)}${m.unit ? (m.unit === '%' ? '%' : ' ' + m.unit) : ''}`] : m.band && ['band', 'rgba(255,255,255,.2)', `${num(t.kcalLow)} to ${num(t.kcalHigh)}`]].filter(Boolean)} />`}</div>
    <div class="card kv" style="margin-top:12px"><span><b>${show(mean(vals))}</b><small>average${m.unit ? ', ' + m.unit : ''}</small></span>
      ${m.line ? html`<span><b>${vals.length ? show(Math.min(...vals)) : '–'}</b><small>lowest</small></span><span><b>${vals.length ? show(Math.max(...vals)) : '–'}</b><small>highest</small></span>`
        : html`<span><b>${hits}<small> / ${full.length}</small></b><small>days at goal</small></span><span><b>${vals.length ? show(Math.max(...vals)) : '–'}</b><small>highest</small></span>`}</div>
    ${(m.note || full.length < pts.length) && html`<p class="foot">${m.note || 'Today is still open, so it is not in the average yet.'}</p>`}
    ${moved && html`<p class="foot">This target changed on ${fmtDay(moved.until)}. Each day is judged by the target it had.</p>`}
    <${H2}>Every day<//>
    ${pts.length ? html`<div class="card rows">${[...pts].reverse().slice(0, 120).map(p => { const vs = m.line ? versusPlan(S, p.date) : null; return html`<button class="row" type="button" onClick=${() => m.sheet ? open('sheet', m.sheet, { date: p.date }) : (V.date = p.date, V.tab = 'food', close())}>
      <span class="lab">${relDay(p.date, today)}</span>${vs != null && html`<span class="dim" style="font-size:15px">${signed(vs)} vs plan</span>`}${m.hit?.(p.v, at(p.date)) && html`<${Icon} n="check" s=${16} c="green" />`}<span class="num">${num(p.v, m.dec)}${m.unit && html`<small class="dim" style="font-size:13px"> ${m.unit}</small>`}</span></button>`; })}</div>`
      : html`<${Empty} title="Nothing in this period">Choose a longer period or log a day.<//>`}<//>`;
}

function Tape({ id: first, close }) {
  const [id, setId] = useState(first), bf = id === 'bf', x = TAPE.find(y => y.id === id), list = tapeSeries(S, id), unit = bf ? '%' : 'cm', goal = bf ? S.settings.goalBF : id === 'waist' ? S.settings.goalWaist : null;
  const have = [...TAPE.filter(y => tapeSeries(S, y.id).length || y.id === first), { id: 'bf', name: 'Body fat' }], name = bf ? 'Body fat' : x.name;
  return html`<${Page} title="Measurements" close=${close} head=${name} right=${html`<button class="round" type="button" aria-label="Check in" onClick=${() => open('sheet', CheckIn, { mon: monday(V.today) })}><${Icon} n="plus" /></button>`}>
    <div class="hs" style="margin-bottom:14px;gap:8px">${have.map(y => html`<button class=${'chip nowrap' + (y.id === id ? ' on' : '')} style="flex:none" type="button" aria-pressed=${y.id === id} onClick=${() => setId(y.id)}>${y.name}</button>`)}</div>
    ${list.length ? html`<div class="card pad"><div class="stat" style="margin-bottom:12px"><span class="v">${num(list.at(-1).v, 1)}<small>${unit}</small></span>${list.length > 1 && html`<span class="r"><b>${signed(list.at(-1).v - list[0].v)} ${bf ? 'points' : 'cm'}</b>since ${fmtShort(list[0].date)}</span>`}</div>
        ${list.length > 1 && html`<${Chart} from=${addDays(list[0].date, -4)} to=${addDays(list.at(-1).date, 4)} height=${210} dec=${1} unit=${unit} label=${name} lines=${[{ name, color: bf ? 'var(--mint)' : 'var(--teal)', pts: list, marks: true }]} refs=${isNum(goal) ? [{ v: goal, label: `Goal ${num(goal, goal % 1 ? 1 : 0)}${bf ? '%' : ''}` }] : []} />`}</div>
      <${H2}>Every week<//><div class="card rows">${[...list].reverse().map((p, i, a) => html`<button class="row" type="button" onClick=${() => open('sheet', CheckIn, { mon: p.date })}><span class="lab">${fmtDay(p.date)}</span>${a[i + 1] && html`<span class="dim" style="font-size:15px">${signed(p.v - a[i + 1].v)}</span>`}<span class="num">${num(p.v, 1)} <small class="dim" style="font-size:13px">${unit}</small></span></button>`)}</div>`
      : html`<${Empty} title="Not measured yet">Add it in the Monday check-in.<//>`}
    <p class="foot">${bf ? 'Worked out from waist, neck and height with the U.S. Navy formula. It is an estimate, about 3 to 4 points either way, so watch the trend.' : x.how + '.'}</p><//>`;
}

export function CheckIn({ mon, close }) {
  const old = S.weeks[mon] || {}, prev = Object.keys(S.weeks).filter(k => k < mon).sort().reverse(), [m, set] = useState({ ...old }), up = p => set(x => ({ ...x, ...p }));
  const before = id => { for (const k of prev) if (isNum(S.weeks[k][id])) return S.weeks[k][id]; return null; }, bf = bodyFat(S, m), w = weekly(S, V.today).find(x => x.mon === mon);
  return html`<${Sheet} tall title=${`Week of ${fmtShort(mon)}`} close=${close} done=${() => { saveWeek(mon, Object.fromEntries([...TAPE.map(t => t.id), 'photo', 'note'].map(k => [k, m[k] ?? null]))); close(); }}>
    ${w && w.weight != null && html`<div class="card kv" style="margin:4px 0 12px"><span><b>${num(w.weight, 1)}</b><small>kg, average</small></span><span><b>${bf == null ? '–' : num(bf, 1) + '%'}</b><small>body fat</small></span><span><b>${pct(w.habits)}</b><small>goals</small></span></div>`}
    <div class="card rows">${TAPE.map(x => html`<label class="row"><span class="lab"><b>${x.name}</b><small>${x.how}</small></span><${NumIn} id=${'t-' + x.id} dec=${1} value=${m[x.id]} live=${v => up({ [x.id]: v })} onSave=${v => up({ [x.id]: v })} placeholder=${before(x.id) != null ? num(before(x.id), 1) : '–'} min=${5} max=${300} label=${x.name} /><span class="unit">cm</span></label>`)}</div>
    <p class="foot" style="padding-bottom:12px">Monday morning, before eating. Tape snug, not pressing. Grey numbers are from the last time.</p>
    <div class="card"><label class="row"><span class="lab"><b>Progress photos taken</b><small>Every 4 weeks, same spot and light</small></span><${Switch} on=${!!m.photo} label="Progress photos taken" onChange=${v => up({ photo: v })} /></label></div>
    <div class="card" style="margin-top:12px"><textarea class="note" aria-label="Note for the week" placeholder="Note" maxlength="1000" value=${m.note || ''} onInput=${e => up({ note: e.currentTarget.value })} /></div><//>`;
}

// ---------- Text for a coach ----------

export function report(n) {
  const today = V.today, t = S.settings, from = addDays(today, 1 - n), dash = (v, d = 0) => isNum(v) ? String(round(v, d)) : '-', w = weightStats(S), waist = tapeStats(S, 'waist', t.goalWaist), bf = tapeStats(S, 'bf', t.goalBF);
  const out = [`Tracker, ${fmtRange(from, today)} ${today.slice(0, 4)}`,
    `Targets: ${t.kcalLow}-${t.kcalHigh} kcal, ${t.protein} g protein, ${t.steps} steps or ${t.move} kcal Move, ${t.sleep} h sleep, ${t.lifts} lifting and ${t.tennis} tennis a week`,
    [w.now != null && `Weight: 7-day average ${dash(w.now, 1)} kg, start ${dash(w.start, 1)}, goal ${dash(t.goalWeight, 1)}`, waist.now != null && `waist ${dash(waist.now, 1)} cm (start ${dash(waist.start, 1)}, goal ${dash(t.goalWaist, 1)})`, bf.now != null && `body fat ${dash(bf.now, 1)}% (tape)`].filter(Boolean).join('; '), '',
    'Date | kg | plan | steps | Move | bed-wake | sleep h | kcal | protein g | goals | missed | not tracked'];
  for (let i = 0; i < n; i++) {
    const k = addDays(from, i), d = day(S, k), f = food(S, k), g = goals(S, k), is = logged(S, k);
    out.push([fmtDay(k), dash(d.weight, 1), dash(expected(S, k), 1), dash(d.steps), dash(d.move), d.bed && d.wake ? `${d.bed}-${d.wake}` : '-', dash(sleepHours(d), 1), dash(f.kcal), dash(f.protein), is ? `${g.filter(x => x.ok).length}/${g.filter(x => !x.none).length}` : '-', is ? g.filter(x => !x.ok && !x.none).map(x => x.name).join('; ') || 'none' : '-', g.filter(x => x.none).map(x => x.name).join('; ') || 'none'].join(' | '));
    if (d.note) out.push(`  Note: ${d.note.replace(/\s+/g, ' ')}`);
  }
  const names = new Map(S.program.flatMap(d => d.ex.map(e => [e.id, e])));
  const s = Object.values(S.sessions).filter(x => x.date >= from).sort((a, b) => a.date < b.date ? -1 : 1);
  if (s.length) { out.push('', 'Lifts (weight x reps of the last set)'); for (const x of s) out.push(`${fmtDay(x.date)}: ` + Object.entries(x.ex).map(([id, v]) => { const e = names.get(id); return `${e?.name || v.n || id} ${dash(v.v, 2)} ${e?.unit || ''}${isNum(v.r) ? ' x ' + v.r : ''}`.trim(); }).join(', ')); }
  return out.join('\n');
}
