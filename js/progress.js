// Progress: the week as a whole, every graph, body measurements and the weekly review.
import { html, useEffect, useLayoutEffect, useRef, useState } from './vendor.js';
import { S, saveWeek } from './store.js';
import { V, open, toast } from './nav.js';
import { Bar, Empty, GH, H2, Head, Ico, Icon, Meter, NumIn, Page, Seg, Seven, Sheet, Switch, Tile } from './ui.js';
import { Chart, Legend } from './chart.js';
import { Wolf } from './mark.js';
import { TAPE } from './defaults.js';
import { avg7, bodyFat, day, dayOff, expected, firstDate, food, forecast, goals, hitOn, inOrder, logged, part, rate, score, sleepHours, tapeSeries, tapeStats, targets, tooFast, versusPlan, week, weekly, weights, weightStats } from './model.js';
import { addDays, diffDays, fmtDay, fmtRange, fmtShort, isNum, mean, monday, num, plural, relDay, round, signed } from './util.js';
import { cm, kg, shown } from './units.js';
import { dayWord, share } from './act.js';
import { Activity, Goals, Sleep, Weight } from './today.js';
import { Detail, Heat, measured } from './habits.js';
import { copyText, sharePicture } from './platform.js';
import { weekPicture } from './picture.js';

const open0 = d => score(S, d, d === V.today);
const doneShare = d => { const s = open0(d); return s.max && (d !== V.today || s.logged) && d >= firstDate(S, V.today) && !s.off ? s.pts / s.max : null; };
export const fastText = f => `About ${num(kg.out(f.perWeek), 1)} ${kg.unit} a week, ${f.plan ? `faster than the ${num(kg.out(f.plan), 2).replace(/0$/, '')} you planned` : 'which is a lot for your weight'}. Eating a little more keeps it healthy. If you did not mean to lose this much, see a doctor.`;

function weightLines(from, to) {
  const list = weights(S), t = S.settings, avg = list.map(x => ({ date: x.date, v: avg7(list, x.date) })), plan = [];
  if (t.planStart && isNum(t.planWeight) && t.planRate) for (let d = t.planStart > from ? t.planStart : from; d <= to; d = addDays(d, 7)) plan.push({ date: d, v: expected(S, d) });
  if (plan.length && plan.at(-1).date < to) plan.push({ date: to, v: expected(S, to) });
  return [{ name: 'Plan', color: 'var(--t3)', pts: plan.length > 1 ? shown(plan, kg) : [], dash: true, quiet: true }, { name: 'Weigh-in', color: 'var(--purple-l)', pts: shown(list, kg), dots: true }, { name: '7-day average', color: 'var(--purple-l)', pts: shown(avg, kg) }];
}
const weightLegend = () => html`<${Legend} items=${[['line', 'var(--purple-l)', '7-day average'], ['dot', 'var(--purple-l)', 'Weigh-in'], S.settings.planStart && S.settings.planRate && ['dash', 'var(--t3)', 'Plan']].filter(Boolean)} />`;
const goalLine = () => isNum(S.settings.goalWeight) ? [{ v: kg.out(S.settings.goalWeight), label: `Goal ${num(kg.out(S.settings.goalWeight), 1)}` }] : [];

export function Progress({ streak }) {
  const today = V.today, from = firstDate(S, today), weeks = weekly(S, today), cur = weeks.at(-1), before = weeks.at(-2), last7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)), seven = get => last7.map(d => ({ date: d, v: get(d) }));
  const runs = [...S.habits.filter(h => !h.until), ...measured()].map(h => ({ h, s: streak[h.id] })).filter(x => x.s?.now > 1).sort((a, b) => b.s.now * (b.h.weekly ? 7 : 1) - a.s.now * (a.h.weekly ? 7 : 1)).slice(0, 5);
  const t = S.settings, on = id => part(S, id), tiles = [];
  if (on('activity')) tiles.push(['steps', 'Steps', 'green', cur.steps == null ? null : num(Math.round(cur.steps)), '', `Goal ${num(t.steps)}`, seven(d => S.days[d]?.steps)]);
  if (on('sleep')) tiles.push(['sleep', 'Sleep', 'indigo', cur.sleep == null ? null : num(cur.sleep, 1), 'h', `Goal ${t.sleep} h`, seven(d => sleepHours(day(S, d)))]);
  if (on('food')) tiles.push(['kcal', 'Calories', 'orange', cur.kcal == null ? null : num(cur.kcal), 'kcal', `${num(t.kcalLow)} to ${num(t.kcalHigh)}`, seven(d => food(S, d).kcal)], ['protein', 'Protein', 'cyan', cur.protein == null ? null : num(cur.protein), 'g', `Goal ${num(t.protein)} g`, seven(d => food(S, d).protein)]);
  return html`<${Bar} title="Progress" /><main class="screen">
    <${Head} title="Progress" sub=${`Day ${diffDays(today, from) + 1}, since ${fmtShort(from)}`} />
    <section class="card pad"><button class="stat" style="width:100%" type="button" onClick=${() => open('page', Metric, { id: 'score' })}>
        <span><span class="l">This week</span><span class="v">${share(cur.habits)}</span><span class="q">of your goals reached</span></span>
        <span class="r"><b>${cur.full}</b>${cur.full === 1 ? 'full day' : 'full days'}${before?.habits != null && cur.habits != null && html`<b style="margin-top:6px">${signed((cur.habits - before.habits) * 100, 0)}</b>points on last week`}</span></button>
      <div style="margin-top:16px"><${Heat} get=${d => d < from ? 0 : doneShare(d) || 0} /></div></section>

    ${runs.length > 0 && html`<${H2}>Going strong<//><div class="card rows">${runs.map(({ h, s }) => html`<button class="row sq" type="button" onClick=${() => open('page', Detail, { id: h.id })}><${Ico} n=${h.icon} c=${h.color} /><span class="lab"><b>${h.name}</b><small>${s.now === s.best ? 'Your best so far' : `Best ${s.best}`}</small></span><span class="num">${s.now}<small class="u" style="font-size:13px">${h.weekly ? 'weeks' : dayWord(s.now)}</small></span></button>`)}</div>`}

    ${on('body') && html`<${Body} />`}
    ${tiles.length > 0 && html`<${H2}>Averages this week<//><div class="grid2">${tiles.map(([id, name, c, v, unit, line, days]) => html`<${Tile} name=${name} c=${c} v=${v} unit=${unit} line=${line} onClick=${() => open('page', Metric, { id })}><${Seven} days=${days} today=${today} /><//>`)}</div>`}

    <${H2}>Weeks<//>
    <div class="card rows">${[...weeks].reverse().map(x => html`<button class="wk" type="button" onClick=${() => open('page', Week, { mon: x.mon })}><span><b>${x.mon === cur.mon ? 'This week' : fmtShort(x.mon)}</b><small>${plural(x.full, 'full day')}</small></span>
      <${Levels} w=${x} /><span class="num">${share(x.habits)}</span><${Icon} n="caret-right" s=${15} c="" /></button>`)}</div>
    <button class="btn" style="margin-top:24px" type="button" onClick=${async () => toast(await copyText(report(14)) ? 'Last 14 days copied' : 'Copying is not possible here')}><${Icon} n="copy" s=${18} />Copy the last 14 days as text</button>
    <p class="foot">Every number of two weeks in plain text, for your notes, a coach or a doctor.</p>
  </main>`;
}
const Levels = ({ w }) => html`<span class="lv" aria-hidden="true">${w.days.map(({ d, s }) => html`<i class=${!s || !s.max || s.off || d > V.today ? 'none' : ''} style=${{ '--v': s?.max ? s.pts / s.max : 0 }} />`)}</span>`;

function Body() {
  const t = S.settings, today = V.today, w = weightStats(S), fc = forecast(S), fast = tooFast(S, today), waist = tapeStats(S, 'waist'), bf = tapeStats(S, 'bf'), from = w.list[0]?.date, mon = monday(today);
  return html`<${H2} side=${html`<button class="link" type="button" onClick=${() => open('sheet', CheckIn, { mon })}>${S.weeks[mon]?.waist ? 'Edit measures' : 'Measure'}</button>`}>Body<//>
    <section class="card pad"><button class="stat c-purple" style="width:100%" type="button" onClick=${() => open('page', Metric, { id: 'weight' })}>
        <span><span class="l"><i class="dotc" />Weight</span><span class="v">${w.now == null ? '–' : num(kg.out(w.now), 1)}<small class="u">${kg.unit}</small></span><span class="q">7-day average</span></span>
        ${w.change != null && w.list.length > 1 && html`<span class="r"><b>${signed(kg.out(w.change))}</b>since ${fmtShort(from)}</span>`}</button>
      ${w.list.length > 1 ? html`<div style="margin-top:14px"><${Chart} from=${from} to=${addDays(today, Math.max(2, Math.round(diffDays(today, from) * .05)))} height=${200} dec=${1} unit=${kg.unit} label="Weight over time" lines=${weightLines(from, today)} refs=${goalLine()} />${weightLegend()}</div>`
        : html`<p class="dim" style="font-size:15px;line-height:20px;margin-top:10px">Weigh yourself in the morning and the curve starts here.</p>`}
      ${w.progress != null && html`<div class="c-purple" style="margin-top:18px"><${Meter} value=${w.progress} max=${1} /><p class="dim" style="font-size:13px;line-height:18px;margin-top:8px">${Math.round(w.progress * 100)}% of the way to ${num(kg.out(t.goalWeight), 1)} ${kg.unit}${fc ? `. At the pace of the last 3 weeks, around ${fmtShort(fc.date)}` : w.progress === 1 ? '. Goal reached' : ''}.</p></div>`}
      ${fast && html`<p class="warn" style="font-size:15px;line-height:20px;margin-top:12px">${fastText(fast)}</p>`}</section>
    <div class="grid2 pair">${[['waist', 'Waist', 'teal', waist, cm, t.goalWaist], ['bf', 'Body fat', 'mint', bf, null, t.goalBF]].map(([id, name, c, x, u, goal]) => html`<${Tile} name=${name} c=${c} v=${x.now == null ? null : num(u ? u.out(x.now) : x.now, 1)} unit=${u ? u.unit : '%'} add=${x.now == null} onClick=${() => open('page', Metric, { id })}
        line=${x.list.length > 1 ? `${signed(u ? u.out(x.change) : x.change)} since ${fmtShort(x.list[0].date)}` : isNum(goal) ? `Goal ${num(u ? u.out(goal) : goal, 1)}` : 'Once a week'}/>`)}</div>`;
}

// ---------- One measure in detail ----------

const METRICS = {
  weight: { name: 'Weight', unit: () => kg.unit, dec: 1, c: 'purple', get: d => kg.out(S.days[d]?.weight), sheet: Weight, line: true, part: 'body' },
  score: { name: 'Goals reached', unit: () => '%', dec: 0, c: 'white', get: d => { const x = doneShare(d); return x == null ? null : Math.round(x * 100); }, sheet: Goals, goal: () => 80, hit: v => v >= 80, note: 'Share of the day’s goals that were reached. The line marks 80%.' },
  steps: { name: 'Steps', unit: () => '', dec: 0, c: 'green', get: d => S.days[d]?.steps, sheet: Activity, goal: t => t.steps, hit: (v, t) => v >= t.steps, part: 'activity' },
  move: { name: 'Active calories', unit: () => 'kcal', dec: 0, c: 'red', get: d => S.days[d]?.move, sheet: Activity, goal: t => t.move, hit: (v, t) => v >= t.move, part: 'activity' },
  sleep: { name: 'Sleep', unit: () => 'h', dec: 1, c: 'indigo', get: d => sleepHours(day(S, d)), sheet: Sleep, goal: t => t.sleep, hit: (v, t) => v >= t.sleep, part: 'sleep' },
  kcal: { name: 'Calories', unit: () => 'kcal', dec: 0, c: 'orange', get: d => food(S, d).kcal, band: t => ({ a: t.kcalLow, b: t.kcalHigh }), hit: (v, t) => v >= t.kcalLow && v <= t.kcalHigh, day: true, part: 'food' },
  protein: { name: 'Protein', unit: () => 'g', dec: 0, c: 'cyan', get: d => food(S, d).protein, goal: t => t.protein, hit: (v, t) => v >= t.protein, day: true, part: 'food' },
};
const TAPES = [...TAPE, { id: 'bf', name: 'Body fat' }], nameOf = id => (METRICS[id] || TAPES.find(x => x.id === id)).name;
// Every graph that is switched on, in the order the arrow goes through them
const graphs = () => [['Every day', Object.keys(METRICS).filter(k => k !== 'weight' && (!METRICS[k].part || part(S, METRICS[k].part)))], ['Body', part(S, 'body') ? ['weight', ...TAPES.map(x => x.id)] : []]].filter(g => g[1].length);
const measure = () => open('sheet', CheckIn, { mon: monday(V.today) });

// One page for all of them. The arrow shows the next graph, the title opens the list, and the period stays the same.
export function Metric({ id: first, close }) {
  const [id, setId] = useState(first), [turn, setTurn] = useState({ n: 0, dir: 1, old: null }), [len, setLen] = useState(METRICS[first] && !METRICS[first].line ? 30 : 91), [back, setBack] = useState(0);
  const order = graphs().flatMap(g => g[1]), at = order.indexOf(id), next = order[(at + 1) % order.length];
  const go = (to, dir) => { if (to === id) return; setTurn({ n: turn.n + 1, dir, old: id }); setId(to); };
  useEffect(() => { if (!turn.old) return; const t = setTimeout(() => setTurn(x => ({ ...x, old: null })), 260); return () => clearTimeout(t); }, [turn.n]);
  const layer = (x, n, out) => html`<div key=${n} class=${out ? 'gone' : n ? 'turn' : ''} inert=${out}>${METRICS[x] ? html`<${Daily} ...${{ id: x, len, setLen, back, setBack, close }} />` : html`<${Tape} id=${x} setId=${setId} />`}</div>`;
  return html`<${Page} title=${nameOf(id)} close=${close} turn=${turn.n} pick=${order.length > 1 && (() => open('sheet', Graphs, { id, pick: to => go(to, order.indexOf(to) < at ? -1 : 1) }))}
    right=${html`${!METRICS[id] && html`<button class="round" type="button" aria-label="Measure" onClick=${measure}><${Icon} n="plus" /></button>`}${order.length > 1 && html`<button class="round" type="button" aria-label=${`Next graph, ${nameOf(next)}`} onClick=${() => go(next, 1)}><${Icon} n="arrow-right" /></button>`}`}>
    <div class="turns" style=${{ '--from': turn.dir * 56 + 'px' }}>${turn.old && layer(turn.old, turn.n - 1, true)}${layer(id, turn.n, false)}</div><//>`;
}

function Graphs({ id, pick, close }) {
  return html`<${Sheet} title="Choose a graph" close=${close}>${graphs().map(([name, ids]) => html`<${GH}>${name}<//><div class="chips">${ids.map(x => html`<button class=${'chip' + (x === id ? ' on' : '')} type="button" aria-pressed=${x === id} onClick=${() => { close(); pick(x); }}>${nameOf(x)}</button>`)}</div>`)}<//>`;
}

function Daily({ id, len, setLen, back, setBack, close }) {
  const m = METRICS[id], unit = m.unit(), today = V.today, start = firstDate(S, today), at = d => targets(S, d);
  const all = len === 0, size = all ? diffDays(today, start) + 1 : len, to = addDays(today, -back * size), min = addDays(to, -6), wide = addDays(to, 1 - size), from = [wide > start ? wide : start, min].sort()[0], n = diffDays(to, from) + 1, t = at(to);
  const moved = (S.settings.past || []).filter(x => x.until > from && x.until <= to && JSON.stringify([m.goal?.(at(addDays(x.until, -1))), m.band?.(at(addDays(x.until, -1)))]) !== JSON.stringify([m.goal?.(at(x.until)), m.band?.(at(x.until))])).at(-1);
  const dates = Array.from({ length: n }, (_, i) => addDays(from, i)), pts = dates.map(d => ({ date: d, v: m.get(d) })).filter(p => isNum(p.v)), done = m.day && pts.length > 1 ? pts.filter(p => p.date !== today) : pts, vals = done.map(p => p.v);
  const weekBars = n > 62, bars = weekBars ? (() => { const g = new Map(); for (const p of pts) { const k = monday(p.date); g.set(k, [...(g.get(k) || []), p.v]); } return [...g].map(([k, v]) => ({ date: k, span: 7, v: mean(v), dim: !m.hit?.(mean(v), at(addDays(k, 6))) })); })() : pts.map(p => ({ ...p, dim: !m.hit?.(p.v, at(p.date)) }));
  const goal = m.goal?.(t), show = v => v == null ? '–' : num(v, m.dec), hits = m.hit ? done.filter(p => m.hit(p.v, at(p.date))).length : 0, color = m.c === 'white' ? 'var(--ink)' : `var(--${m.c})`;
  return html`<${Seg} label="Period" value=${len} options=${[[7, 'Week'], [30, 'Month'], [91, '3 months'], [0, 'All']]} onPick=${v => { setLen(v); setBack(0); }} />
    <div class="card pad" style="margin-top:12px"><div class="avg"><span><small>Average</small><b>${show(mean(vals))}${unit && html`<i class="u">${unit}</i>`}</b><small>${fmtRange(from, to)}</small></span>
      ${!all && html`<span class="pager"><button type="button" aria-label="Earlier" disabled=${from <= start} onClick=${() => setBack(back + 1)}><${Icon} n="caret-left" s=${17} /></button><button type="button" aria-label="Later" disabled=${!back} onClick=${() => setBack(back - 1)}><${Icon} n="caret-right" s=${17} /></button></span>`}</div>
      ${m.line ? html`<${Chart} from=${from} to=${to} height=${250} dec=${1} unit=${unit} label=${m.name} lines=${weightLines(from, to)} refs=${goalLine()} />${weightLegend()}`
      : html`<${Chart} from=${weekBars ? monday(from) : from} to=${weekBars ? addDays(monday(to), 6) : to} height=${240} dec=${m.dec} unit=${unit} label=${m.name} bars=${{ name: m.name, color, pts: bars }} refs=${goal ? [{ v: goal }] : []} band=${m.band?.(t)} />
        <${Legend} items=${[['box', color, id === 'kcal' ? 'In the range' : 'Goal reached'], ['box', `color-mix(in srgb, ${color} 38%, transparent)`, id === 'kcal' ? 'Outside it' : 'Not reached'], goal ? ['dash', 'var(--t2)', `Goal ${num(goal, goal % 1 ? 1 : 0)}${unit ? (unit === '%' ? '%' : ' ' + unit) : ''}`] : m.band && ['band', 'var(--fill2)', `${num(t.kcalLow)} to ${num(t.kcalHigh)}`]].filter(Boolean)} />`}</div>
    <div class="card kv">${m.line ? html`<span><small>Weigh-ins</small><b>${vals.length}</b></span>` : html`<span><small>Days at goal</small><b>${hits}/${done.length}</b></span>`}
      <span><small>Highest</small><b>${vals.length ? show(Math.max(...vals)) : '–'}</b></span><span><small>Lowest</small><b>${vals.length ? show(Math.min(...vals)) : '–'}</b></span></div>
    ${(m.note || done.length < pts.length) && html`<p class="foot">${m.note || 'Today is still open, so it is not in the average yet.'}</p>`}
    ${moved && html`<p class="foot">This target changed on ${fmtDay(moved.until)}. Each day is judged by the target it had.</p>`}
    <${H2}>Every day<//>
    ${pts.length ? html`<div class="card rows">${[...pts].reverse().slice(0, 120).map(p => { const vs = m.line ? versusPlan(S, p.date) : null; return html`<button class="row" type="button" onClick=${() => m.sheet ? open('sheet', m.sheet, { date: p.date }) : (V.date = p.date, V.tab = 'food', close())}>
      <span class="lab">${relDay(p.date, today)}</span>${vs != null && html`<span class="dim" style="font-size:15px">${signed(kg.out(vs))} vs plan</span>`}${m.hit?.(p.v, at(p.date)) && html`<${Icon} n="check" s=${16} />`}<span class="num">${num(p.v, m.dec)}${unit && html`<small class="u" style="font-size:13px">${unit}</small>`}</span></button>`; })}</div>`
      : html`<${Empty} title="Nothing in this period">Choose a longer period or log a day.<//>`}`;
}

function Tape({ id, setId }) {
  const bf = id === 'bf', x = TAPE.find(y => y.id === id), raw = tapeSeries(S, id), list = bf ? raw : shown(raw, cm), unit = bf ? '%' : cm.unit, aim = bf ? S.settings.goalBF : id === 'waist' ? cm.out(S.settings.goalWaist) : null, name = nameOf(id), t = S.settings;
  const row = useRef(), moved = useRef(false);
  useLayoutEffect(() => {                                // the chosen name stays in view
    const el = row.current, a = el.getBoundingClientRect(), b = el.querySelector('.on').getBoundingClientRect();
    el.scrollTo({ left: el.scrollLeft + b.left + b.width / 2 - a.left - a.width / 2, behavior: moved.current ? 'smooth' : 'auto' }); moved.current = true;
  }, [id]);
  return html`<div class="hs" ref=${row} style="margin-bottom:12px;gap:8px">${TAPES.map(y => html`<button class=${'chip nowrap' + (y.id === id ? ' on' : '')} style="flex:none" type="button" aria-pressed=${y.id === id} onClick=${() => setId(y.id)}>${y.name}</button>`)}</div>
    ${list.length ? html`<div class="card pad"><div class="avg"><span><small>Latest</small><b>${num(list.at(-1).v, 1)}<i class="u">${unit}</i></b><small>${fmtDay(list.at(-1).date)}</small></span>${list.length > 1 && html`<span style="text-align:right"><small>Change</small><b>${signed(list.at(-1).v - list[0].v)}<i class="u">${bf ? 'points' : unit}</i></b><small>Since ${fmtShort(list[0].date)}</small></span>`}</div>
        ${list.length > 1 && html`<${Chart} from=${addDays(list[0].date, -4)} to=${addDays(list.at(-1).date, 4)} height=${210} dec=${1} unit=${unit} label=${name} lines=${[{ name, color: bf ? 'var(--mint-l)' : 'var(--teal-l)', pts: list, marks: true }]} refs=${isNum(aim) ? [{ v: aim, label: `Goal ${num(aim, 1)}${bf ? '%' : ''}` }] : []} />`}
        ${list.length === 1 && html`<p class="dim" style="font-size:15px;line-height:20px">One more and the curve starts.</p>`}</div>
      <${H2}>Every week<//><div class="card rows">${[...list].reverse().map((p, i, a) => html`<button class="row" type="button" onClick=${() => open('sheet', CheckIn, { mon: p.date })}><span class="lab">${fmtDay(p.date)}</span>${a[i + 1] && html`<span class="dim" style="font-size:15px">${signed(p.v - a[i + 1].v)}</span>`}<span class="num">${num(p.v, 1)}<small class="u" style="font-size:13px">${unit}</small></span></button>`)}</div>`
      : html`<${Empty} title="Not measured yet">${bf ? !t.sex || !t.height ? 'It needs your height and sex in Settings, Body.' : `It needs your waist${t.sex === 'f' ? ', hips' : ''} and neck.` : 'The curve needs two measurements.'}<//><button class="btn" style="margin-top:10px" type="button" onClick=${measure}>Measure now</button>`}
    <p class="foot">${bf ? 'Worked out from your tape measures and height with the U.S. Navy formula. It is an estimate, about 3 to 4 points either way, so watch the trend. Sources are in Settings, Sources and method.' : x.how + '.'}</p>`;
}

export function CheckIn({ mon, close }) {
  const old = S.weeks[mon] || {}, prev = Object.keys(S.weeks).filter(k => k < mon).sort().reverse(), [m, set] = useState({ ...old }), up = p => set(x => ({ ...x, ...p }));
  const before = id => { for (const k of prev) if (isNum(S.weeks[k][id])) return S.weeks[k][id]; return null; }, bf = bodyFat(S, m);
  return html`<${Sheet} tall title=${`Week of ${fmtShort(mon)}`} close=${close} done=${() => { saveWeek(mon, Object.fromEntries([...TAPE.map(t => t.id), 'photo', 'note'].map(k => [k, m[k] ?? null]))); close(); }}>
    <div class="card rows" style="margin-top:4px">${TAPE.map(x => html`<label class="row"><span class="lab"><b>${x.name}</b><small>${x.how}</small></span><${NumIn} id=${'t-' + x.id} dec=${1} value=${cm.out(m[x.id])} live=${v => up({ [x.id]: cm.in(v) })} onSave=${v => up({ [x.id]: cm.in(v) })} placeholder=${before(x.id) != null ? num(cm.out(before(x.id)), 1) : '–'} min=${2} max=${300} label=${x.name} /><span class="unit">${cm.unit}</span></label>`)}</div>
    <p class="foot" style="padding-bottom:12px">Same day and time each week, before eating. Tape snug, not pressing. Fill in only what you follow; grey numbers are from the last time.${bf != null ? ` Body fat from these: ${num(bf, 1)}%.` : ''}</p>
    <div class="card"><label class="row"><span class="lab"><b>Progress photos taken</b><small>Every 4 weeks, same spot and light</small></span><${Switch} on=${!!m.photo} label="Progress photos taken" onChange=${v => up({ photo: v })} /></label></div>
    <div class="card"><textarea class="note" aria-label="Note for the week" placeholder="Note" maxlength="1000" value=${m.note || ''} onInput=${e => up({ note: e.currentTarget.value })} /></div><//>`;
}

// ---------- The weekly review ----------

export function weekData(mon) {
  const today = V.today, w = week(S, mon, today), end = w.end > today ? today : w.end, before = week(S, addDays(mon, -7), today);
  const list = [...inOrder(S.habits.filter(h => !h.until || h.until > mon)), ...measured()].map(h => { const r = rate(S, h, mon, end, today); return { h, ...r, days: Array.from({ length: 7 }, (_, i) => addDays(mon, i)).map(d => d <= today && hitOn(S, h.id, d)) }; }).filter(x => x.all > 0);
  return { w, before, list, title: fmtRange(mon, w.end) };
}

export function Week({ mon: first, close }) {
  const today = V.today, [mon, go] = useState(first), { w, before, list, title } = weekData(mon), diff = w.habits != null && before.habits != null ? (w.habits - before.habits) * 100 : null, t = S.settings, from = monday(firstDate(S, today));
  const rows = [part(S, 'body') && w.weight != null && ['Weight', `${num(kg.out(w.weight), 1)} ${kg.unit}`, before.weight != null && `${signed(kg.out(w.weight - before.weight))}`], part(S, 'activity') && w.steps != null && ['Steps a day', num(w.steps), before.steps != null && signed(w.steps - before.steps, 0)], part(S, 'sleep') && w.sleep != null && ['Sleep a night', `${num(w.sleep, 1)} h`, before.sleep != null && signed(w.sleep - before.sleep)],
    part(S, 'food') && w.kcal != null && ['Calories a day', num(w.kcal), before.kcal != null && signed(w.kcal - before.kcal, 0)], part(S, 'food') && w.protein != null && ['Protein a day', `${num(w.protein)} g`, before.protein != null && signed(w.protein - before.protein, 0)], part(S, 'training') && ['Workouts', `${w.workouts} of ${t.workouts}`, null]].filter(Boolean);
  const sorted = [...list].sort((a, b) => b.pct - a.pct), send = async () => { try { await sharePicture(await weekPicture(weekData(mon)), `Week ${mon}.png`); } catch (e) { toast(e.message || 'The picture could not be made'); } };
  return html`<${Page} title=${title} close=${close} head=${title} right=${html`<div class="group"><button type="button" aria-label="Week before" disabled=${mon <= from} onClick=${() => go(addDays(mon, -7))}><${Icon} n="caret-left" s=${19} /></button><button type="button" aria-label="Week after" disabled=${mon >= monday(today)} onClick=${() => go(addDays(mon, 7))}><${Icon} n="caret-right" s=${19} /></button></div>`}>
    <section class="card hero"><${Wolf} key=${mon} s=${142} parts=${list.map(x => ({ id: x.h.id, color: x.h.color, on: x.pct >= .8 }))} />
      <div><div class="count">${w.habits == null ? '–' : Math.round(w.habits * 100)}<small>%</small></div><div class="what">of your goals</div><span class="more">${[plural(w.full, 'full day'), diff != null && `${signed(diff, 0)} points on the week before`].filter(Boolean).join(', ')}</span></div></section>
    ${list.length > 0 ? html`<div class="card rows" style="padding:4px 0">${sorted.map(x => html`<div class=${'rank c-' + x.h.color}><${Ico} n=${x.h.icon} c=${x.h.color} on=${x.pct >= .8} /><span><b>${x.h.name}</b><${Meter} value=${x.pct} max=${1} /></span><span class="num">${x.hit}/${x.all}</span></div>`)}</div><p class="foot">A colour in the wolf stands for a habit kept at least 4 times out of 5.</p>` : html`<div style="margin-top:10px"><${Empty} title="Nothing logged this week" /></div>`}
    ${rows.length > 0 && html`<${H2} side=${html`<span class="side">vs the week before</span>`}>Averages<//><div class="card rows">${rows.map(([n, v, d]) => html`<div class="row"><span class="lab">${n}</span>${d && html`<span class="dim" style="font-size:15px">${d}</span>`}<span class="num">${v}</span></div>`)}</div>`}
    ${part(S, 'body') && html`<button class="btn" style="margin-top:14px" type="button" onClick=${() => open('sheet', CheckIn, { mon })}><${Icon} n="ruler" s=${18} />${S.weeks[mon]?.waist ? 'Edit body measures' : 'Add body measures'}</button>`}
    ${w.m.note && html`<div class="card pad" style="margin-top:10px">${w.m.note}</div>`}
    ${list.length > 0 && html`<button class="btn go" style="margin-top:14px" type="button" onClick=${send}><${Icon} n="ios-share" s=${19} />Share this week</button><p class="foot center">A picture with your habits and their days. No weight, food or notes on it.</p>`}<//>`;
}

// ---------- Text for a coach or a doctor ----------

export function report(n) {
  const today = V.today, t = S.settings, on = id => part(S, id), from = addDays(today, 1 - n), dash = (v, d = 0) => isNum(v) ? String(round(v, d)) : '-', w = weightStats(S), waist = tapeStats(S, 'waist'), bf = tapeStats(S, 'bf');
  const cols = [on('body') && [kg.unit, k => dash(kg.out(S.days[k]?.weight), 1)], on('activity') && ['steps', k => dash(S.days[k]?.steps)], on('activity') && ['active kcal', k => dash(S.days[k]?.move)], on('sleep') && ['bed-wake', k => { const d = day(S, k); return d.bed && d.wake ? `${d.bed}-${d.wake}` : '-'; }], on('sleep') && ['sleep h', k => dash(sleepHours(day(S, k)), 1)], on('food') && ['kcal', k => dash(food(S, k).kcal)], on('food') && ['protein g', k => dash(food(S, k).protein)]].filter(Boolean);
  const aims = [on('food') && `${t.kcalLow}-${t.kcalHigh} kcal, ${t.protein} g protein`, on('activity') && `${t.steps} steps or ${t.move} active kcal`, on('sleep') && `${t.sleep} h sleep`, on('training') && `${t.workouts} workouts a week`].filter(Boolean);
  const out = [`Diary, ${fmtRange(from, today)} ${today.slice(0, 4)}`, aims.length && `Targets: ${aims.join(', ')}`,
    on('body') && [w.now != null && `Weight: 7-day average ${dash(kg.out(w.now), 1)} ${kg.unit}, start ${dash(kg.out(w.start), 1)}, goal ${dash(kg.out(t.goalWeight), 1)}`, waist.now != null && `waist ${dash(cm.out(waist.now), 1)} ${cm.unit} (start ${dash(cm.out(waist.start), 1)})`, bf.now != null && `body fat about ${dash(bf.now, 1)}% (tape formula)`].filter(Boolean).join('; '), '',
    ['Date', ...cols.map(c => c[0]), 'goals', 'missed'].join(' | ')].filter(x => x !== false && x !== 0);
  for (let i = 0; i < n; i++) {
    const k = addDays(from, i), g = goals(S, k), is = logged(S, k), off = dayOff(S, k);
    out.push([fmtDay(k), ...cols.map(c => c[1](k)), off ? 'day off' : is ? `${g.filter(x => x.ok).length}/${g.filter(x => !x.none).length}` : '-', is && !off ? g.filter(x => !x.ok && !x.none).map(x => x.name).join('; ') || 'none' : '-'].join(' | '));
    if (S.days[k]?.note) out.push(`  Note: ${S.days[k].note.replace(/\s+/g, ' ')}`);
  }
  const names = new Map(S.program.flatMap(d => d.ex.map(e => [e.id, e]))), s = Object.values(S.sessions).filter(x => x.date >= from).sort((a, b) => a.date < b.date ? -1 : 1);
  if (on('training') && s.length) { out.push('', 'Workouts (last set)'); for (const x of s) out.push(`${fmtDay(x.date)}: ` + Object.entries(x.ex).map(([id, v]) => { const e = names.get(id), lift = e?.unit === 'kg'; return `${e?.name || v.n || id} ${dash(lift ? kg.out(v.v) : v.v, 1)} ${lift ? kg.unit : e?.unit || ''}${isNum(v.r) ? ' x ' + v.r : ''}`.trim(); }).join(', ')); }
  return out.join('\n');
}
