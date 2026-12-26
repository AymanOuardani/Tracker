// Progress: weight against the plan, tape, averages and the weekly check-in.
import { html, useEffect, useLayoutEffect, useRef, useState } from './vendor.js';
import { S, saveWeek } from './store.js';
import { V, open, toast } from './nav.js';
import { Bar, Chev, Empty, GH, H2, Head, Ico, Icon, Meter, NumIn, Page, Seg, Seven, Sheet, Switch, Tile } from './ui.js';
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
  return [{ name: 'Plan', color: 'var(--t3)', pts: plan.length > 1 ? plan : [], dash: true, quiet: true }, { name: 'Weigh-in', color: 'var(--purple)', pts: list, dots: true }, { name: '7-day average', color: 'var(--purple)', pts: avg }];
}
const weightLegend = () => html`<${Legend} items=${[['line', 'var(--purple)', '7-day average'], ['dot', 'var(--purple)', 'Weigh-in'], S.settings.planStart && ['dash', 'var(--t3)', 'Plan']].filter(Boolean)} />`;

export function Progress() {
  const t = S.settings, today = V.today, w = weightStats(S), fc = forecast(S), fast = tooFast(S, today), waist = tapeStats(S, 'waist', t.goalWaist), bf = tapeStats(S, 'bf', t.goalBF);
  const weeks = weekly(S, today), cur = weeks.at(-1), no = weekNo(S, today), from = w.list[0]?.date, mon = monday(today), checked = !!S.weeks[mon]?.waist;
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const seven = get => last7.map(d => ({ date: d, v: get(d) }));
  const tiles = [
    ['steps', 'Steps', 'green', cur.steps == null ? null : num(Math.round(cur.steps)), '', `Goal ${num(t.steps)}`, seven(d => S.days[d]?.steps)], ['kcal', 'Calories', 'orange', cur.kcal == null ? null : num(cur.kcal), 'kcal', `${num(t.kcalLow)} to ${num(t.kcalHigh)}`, seven(d => food(S, d).kcal)],
    ['sleep', 'Sleep', 'indigo', cur.sleep == null ? null : num(cur.sleep, 1), 'h', `Goal ${t.sleep} h`, seven(d => sleepHours(day(S, d)))], ['score', 'Goals', 'goal', cur.habits == null ? null : String(Math.round(cur.habits * 100)), '%', 'Of the daily goals', seven(d => { const x = day0(d); return x.logged ? x.pts / x.max : null; })]];
  return html`<${Bar} title="Progress" /><main class="screen">
    <${Head} title="Progress" sub=${no > 0 && no <= t.weeks ? `Week ${no} of ${t.weeks}, day ${diffDays(today, t.start) + 1}` : fmtDay(today)} />

    <section class="card pad" style="padding-top:12px"><button class="stat c-purple" style="width:100%" type="button" onClick=${() => open('page', Metric, { id: 'weight' })}>
        <span><span class="l">Weight</span><span class="q">7-day average</span><span class="v">${w.now == null ? '–' : num(w.now, 1)}<small class="u">kg</small></span></span>
        ${w.lost != null && html`<span class="r"><b>${signed(-w.lost)} kg</b>since ${fmtShort(from)}</span>`}</button>
      ${w.list.length > 1 ? html`<div style="margin-top:14px"><${Chart} from=${from} to=${addDays(today, Math.max(2, Math.round(diffDays(today, from) * .05)))} height=${210} dec=${1} unit="kg" label="Weight over time" lines=${weightLines(from, today)} refs=${isNum(t.goalWeight) ? [{ v: t.goalWeight, label: `Goal ${num(t.goalWeight, 1)}` }] : []} />${weightLegend()}</div>`
        : html`<p class="dim" style="font-size:15px;margin-top:10px">Weigh yourself in the morning and the curve starts here.</p>`}
      ${w.progress != null && html`<div class="c-purple" style="margin-top:18px"><${Meter} value=${w.progress} max=${1} /><p class="dim" style="font-size:13px;line-height:18px;margin-top:8px">${Math.round(w.progress * 100)}% of the way to ${num(t.goalWeight, 1)} kg${fc ? `. At the pace of the last 3 weeks, around ${fmtShort(fc.date)}` : w.now <= t.goalWeight ? '. Goal reached' : ''}.</p></div>`}
      ${fast && html`<p class="warn" style="font-size:15px;line-height:20px;margin-top:12px">${fastText(fast)}</p>`}</section>

    <div class="grid2 pair">
      ${[['waist', 'Waist', 'teal', waist, 'cm', t.goalWaist], ['bf', 'Body fat', 'mint', bf, '%', t.goalBF]].map(([id, name, c, x, unit, goal]) => html`<${Tile} name=${name} c=${c} v=${x.now == null ? null : num(x.now, 1)} unit=${unit} onClick=${() => open('page', Metric, { id })}
        line=${x.list.length > 1 ? `${signed(-x.lost)} since ${fmtShort(x.list[0].date)}` : isNum(goal) ? `Goal ${num(goal, goal % 1 ? 1 : 0)} ${unit}` : 'Measure on Mondays'}/>`)}
    </div>

    <${H2}>Averages this week<//>
    <div class="grid2" style="margin-top:0">${tiles.map(([id, name, c, v, unit, line, days]) => html`<${Tile} name=${name} c=${c} v=${v} unit=${unit} line=${line} onClick=${() => open('page', Metric, { id })}><${Seven} days=${days} today=${today} /><//>`)}</div>

    <${H2} side=${html`<button class="link" type="button" onClick=${() => open('sheet', CheckIn, { mon })}>${checked ? 'Edit this week' : 'Check in'}</button>`}>Weeks<//>
    ${!checked && html`<button class="card press row" style="display:flex;margin-bottom:10px;padding:12px 16px" type="button" onClick=${() => open('sheet', CheckIn, { mon })}><${Ico} n="ruler" c="teal" /><span class="lab"><b>Monday check-in</b><small>Waist and neck, before eating</small></span><${Chev} /></button>`}
    <div class="card rows"><div class="wk hd"><span>Week</span><span>Weight</span><span>Waist</span><span>Steps</span><span>Goals</span></div>
      ${[...weeks].reverse().map(x => html`<button class="wk" type="button" onClick=${() => open('sheet', CheckIn, { mon: x.mon })}><span>${x.no > 0 ? `Week ${x.no}` : 'Before'}<small>${fmtShort(x.mon)}</small></span>
        <span>${x.weight == null ? '–' : num(x.weight, 1)}<small>${x.dWeight == null ? ' ' : signed(x.dWeight)}</small></span><span>${x.waist == null ? '–' : num(x.waist, 1)}<small>${x.dWaist == null ? ' ' : signed(x.dWaist)}</small></span>
        <span>${kilo(x.steps)}<small class="ses">${x.lifts > 0 && html`<${Icon} n="barbell" s=${14} />${x.lifts}`}</small></span><span>${pct(x.habits)}<small class="ses">${x.tennis > 0 && html`<${Icon} n="tennis-ball" s=${12} />${x.tennis}`}</small></span></button>`)}</div>

    <button class="btn" style="margin-top:24px" type="button" onClick=${async () => toast(await copyText(report(14)) ? 'Last 14 days copied. Paste them to Claude' : 'Copying is not possible here')}><${Icon} n="copy" s=${18} />Copy the last 14 days for Claude</button>
  </main>`;
}

// ---------- One measure in detail ----------

const METRICS = {
  weight: { name: 'Weight', unit: 'kg', dec: 1, c: 'purple', get: d => S.days[d]?.weight, sheet: Weight, line: true },
  steps: { name: 'Steps', unit: '', dec: 0, c: 'green', get: d => S.days[d]?.steps, sheet: Activity, goal: t => t.steps, hit: (v, t) => v >= t.steps },
  move: { name: 'Move', unit: 'kcal', dec: 0, c: 'move', get: d => S.days[d]?.move, sheet: Activity, goal: t => t.move, hit: (v, t) => v >= t.move },
  sleep: { name: 'Sleep', unit: 'h', dec: 1, c: 'indigo', get: d => sleepHours(day(S, d)), sheet: Sleep, goal: t => t.sleep, hit: (v, t) => v >= t.sleep },
  kcal: { name: 'Calories', unit: 'kcal', dec: 0, c: 'orange', get: d => food(S, d).kcal, band: t => ({ a: t.kcalLow, b: t.kcalHigh }), hit: (v, t) => v >= t.kcalLow && v <= t.kcalHigh, day: true },
  protein: { name: 'Protein', unit: 'g', dec: 0, c: 'cyan', get: d => food(S, d).protein, goal: t => t.protein, hit: (v, t) => v >= t.protein, day: true },
  score: { name: 'Goals', unit: '%', dec: 0, c: 'goal', get: d => { const s = day0(d); return s.logged ? Math.round(s.pts / s.max * 100) : null; }, sheet: Goals, goal: () => 80, hit: v => v >= 80, note: 'Share of the daily goals reached. The line marks 80%.' },
};
const TWIN = { steps: [['steps', 'Steps'], ['move', 'Move']], move: [['steps', 'Steps'], ['move', 'Move']], kcal: [['kcal', 'Calories'], ['protein', 'Protein']], protein: [['kcal', 'Calories'], ['protein', 'Protein']] };

// Every graph, in the order the arrow goes through them: the body, then what changes from day to day
const TAPES = [...TAPE, { id: 'bf', name: 'Body fat' }];
const GRAPHS = [['Body', ['weight', ...TAPES.map(x => x.id)]], ['Every day', Object.keys(METRICS).filter(k => k !== 'weight')]], ORDER = GRAPHS.flatMap(g => g[1]);
const nameOf = id => (METRICS[id] || TAPES.find(x => x.id === id)).name;
const measure = () => open('sheet', CheckIn, { mon: monday(V.today) });

// One page for all of them. The arrow shows the next graph, the title opens the list, and the period stays the same.
export function Metric({ id: first, close }) {
  const [id, setId] = useState(first), [turn, setTurn] = useState({ n: 0, dir: 1, old: null }), [len, setLen] = useState(METRICS[first] && !METRICS[first].line ? 30 : 91), [back, setBack] = useState(0);
  const at = ORDER.indexOf(id), next = ORDER[(at + 1) % ORDER.length];
  const go = (to, dir) => { if (to === id) return; setTurn({ n: turn.n + 1, dir, old: id }); setId(to); };
  useEffect(() => { if (!turn.old) return; const t = setTimeout(() => setTurn(x => ({ ...x, old: null })), 260); return () => clearTimeout(t); }, [turn.n]);
  // While one graph slides in, the one before it slides out underneath
  const layer = (x, n, out) => html`<div key=${n} class=${out ? 'gone' : n ? 'turn' : ''} inert=${out}>${METRICS[x] ? html`<${Daily} ...${{ id: x, setId, len, setLen, back, setBack, close }} />` : html`<${Tape} id=${x} setId=${setId} />`}</div>`;
  return html`<${Page} title=${nameOf(id)} close=${close} turn=${turn.n} pick=${() => open('sheet', Graphs, { id, pick: to => go(to, ORDER.indexOf(to) < at ? -1 : 1) })}
    right=${html`${!METRICS[id] && html`<button class="round" type="button" aria-label="Check in" onClick=${measure}><${Icon} n="plus" /></button>`}<button class="round" type="button" aria-label=${`Next graph, ${nameOf(next)}`} onClick=${() => go(next, 1)}><${Icon} n="arrow-right" /></button>`}>
    <div class="turns" style=${{ '--from': turn.dir * 56 + 'px' }}>${turn.old && layer(turn.old, turn.n - 1, true)}${layer(id, turn.n, false)}</div><//>`;
}

function Graphs({ id, pick, close }) {
  return html`<${Sheet} title="Choose a graph" close=${close}><div class="graphs">${GRAPHS.map(([name, ids]) => html`<${GH}>${name}<//><div class="chips">${ids.map(x => html`<button class=${'chip' + (x === id ? ' on' : '')} type="button" aria-pressed=${x === id} onClick=${() => { close(); pick(x); }}>${nameOf(x)}</button>`)}</div>`)}</div><//>`;
}

function Daily({ id, setId, len, setLen, back, setBack, close }) {
  const m = METRICS[id], today = V.today, start = firstDate(S, today), at = d => targets(S, d);
  const all = len === 0, size = all ? diffDays(today, start) + 1 : len, to = addDays(today, -back * size), min = addDays(to, -6), wide = addDays(to, 1 - size), from = [wide > start ? wide : start, min].sort()[0], n = diffDays(to, from) + 1, t = at(to);
  const moved = (S.settings.past || []).filter(x => x.until > from && x.until <= to && JSON.stringify([m.goal?.(at(addDays(x.until, -1))), m.band?.(at(addDays(x.until, -1)))]) !== JSON.stringify([m.goal?.(at(x.until)), m.band?.(at(x.until))])).at(-1);
  const dates = Array.from({ length: n }, (_, i) => addDays(from, i)), pts = dates.map(d => ({ date: d, v: m.get(d) })).filter(p => isNum(p.v)), full = m.day && pts.length > 1 ? pts.filter(p => p.date !== today) : pts, vals = full.map(p => p.v);
  const weekBars = n > 62, bars = weekBars ? (() => { const g = new Map(); for (const p of pts) { const k = monday(p.date); g.set(k, [...(g.get(k) || []), p.v]); } return [...g].map(([k, v]) => ({ date: k, span: 7, v: mean(v), dim: !m.hit?.(mean(v), at(addDays(k, 6))) })); })() : pts.map(p => ({ ...p, dim: !m.hit?.(p.v, at(p.date)) }));
  const goal = m.goal?.(t), show = v => v == null ? '–' : num(v, m.dec), hits = m.hit ? full.filter(p => m.hit(p.v, at(p.date))).length : 0;
  const color = m.c === 'goal' ? 'var(--accent)' : `var(--${m.c})`;
  return html`${TWIN[id] && html`<div style="margin-bottom:10px"><${Seg} label="Measure" value=${id} options=${TWIN[id]} onPick=${setId} /></div>`}
    <${Seg} label="Period" value=${len} options=${[[7, 'W', 'Week'], [30, 'M', 'Month'], [91, '3M', '3 months'], [0, 'All']]} onPick=${v => { setLen(v); setBack(0); }} />
    <div class="card pad" style="margin-top:16px"><div class="avg"><span><small class="up">Average</small><b>${show(mean(vals))}<i class="u">${m.unit}</i></b><small>${fmtRange(from, to)}</small></span>
      ${!all && html`<span class="pager"><button type="button" aria-label="Earlier" disabled=${from <= start} onClick=${() => setBack(back + 1)}><${Icon} n="caret-left" s=${17} /></button><button type="button" aria-label="Later" disabled=${!back} onClick=${() => setBack(back - 1)}><${Icon} n="caret-right" s=${17} /></button></span>`}</div>
      ${m.line ? html`<${Chart} from=${from} to=${to} height=${250} dec=${1} unit="kg" label=${m.name} lines=${weightLines(from, to)} refs=${isNum(t.goalWeight) ? [{ v: t.goalWeight, label: `Goal ${num(t.goalWeight, 1)}` }] : []} />${weightLegend()}`
      : html`<${Chart} from=${weekBars ? monday(from) : from} to=${weekBars ? addDays(monday(to), 6) : to} height=${240} dec=${m.dec} unit=${m.unit} label=${m.name} bars=${{ name: m.name, color, pts: bars }} refs=${goal ? [{ v: goal }] : []} band=${m.band?.(t)} />
        <${Legend} items=${[['box', color, id === 'kcal' ? 'In the range' : 'Goal reached'], ['box', `color-mix(in srgb, ${color} 38%, transparent)`, id === 'kcal' ? 'Outside it' : 'Not reached'], goal ? ['dash', 'var(--t2)', `Goal ${num(goal, goal % 1 ? 1 : 0)}${m.unit ? (m.unit === '%' ? '%' : ' ' + m.unit) : ''}`] : m.band && ['band', 'var(--fill2)', `${num(t.kcalLow)} to ${num(t.kcalHigh)}`]].filter(Boolean)} />`}</div>
    <div class=${'card kv c-' + m.c}>${m.line ? html`<span><small>Weigh-ins</small><b>${vals.length}</b></span>` : html`<span><small>Days at goal</small><b>${hits}/${full.length}</b></span>`}
      <span><small>Highest</small><b>${vals.length ? show(Math.max(...vals)) : '–'}</b></span><span><small>Lowest</small><b>${vals.length ? show(Math.min(...vals)) : '–'}</b></span></div>
    ${(m.note || full.length < pts.length) && html`<p class="foot">${m.note || 'Today is still open, so it is not in the average yet.'}</p>`}
    ${moved && html`<p class="foot">This target changed on ${fmtDay(moved.until)}. Each day is judged by the target it had.</p>`}
    <${H2}>Every day<//>
    ${pts.length ? html`<div class="card rows">${[...pts].reverse().slice(0, 120).map(p => { const vs = m.line ? versusPlan(S, p.date) : null; return html`<button class="row" type="button" onClick=${() => m.sheet ? open('sheet', m.sheet, { date: p.date }) : (V.date = p.date, V.tab = 'food', close())}>
      <span class="lab">${relDay(p.date, today)}</span>${vs != null && html`<span class="dim" style="font-size:15px">${signed(vs)} vs plan</span>`}${m.hit?.(p.v, at(p.date)) && html`<${Icon} n="check" s=${15} c="green" />`}<span class=${'num c-' + m.c}>${num(p.v, m.dec)}${m.unit && html`<small class="u">${m.unit}</small>`}</span></button>`; })}</div>`
      : html`<${Empty} title="Nothing in this period">Choose a longer period or log a day.<//>`}`;
}

function Tape({ id, setId }) {
  const bf = id === 'bf', x = TAPE.find(y => y.id === id), list = tapeSeries(S, id), unit = bf ? '%' : 'cm', goal = bf ? S.settings.goalBF : id === 'waist' ? S.settings.goalWaist : null, name = nameOf(id);
  const row = useRef(), moved = useRef(false);
  useLayoutEffect(() => {                                // the chosen name stays in view
    const el = row.current, a = el.getBoundingClientRect(), b = el.querySelector('.on').getBoundingClientRect();
    el.scrollTo({ left: el.scrollLeft + b.left + b.width / 2 - a.left - a.width / 2, behavior: moved.current ? 'smooth' : 'auto' }); moved.current = true;
  }, [id]);
  return html`<div class="hs" ref=${row} style="margin-bottom:14px;gap:8px">${TAPES.map(y => html`<button class=${'chip nowrap' + (y.id === id ? ' on' : '')} style="flex:none" type="button" aria-pressed=${y.id === id} onClick=${() => setId(y.id)}>${y.name}</button>`)}</div>
    ${list.length ? html`<div class="card pad"><div class="avg"><span><small class="up">Latest</small><b>${num(list.at(-1).v, 1)}<i class="u">${unit}</i></b><small>${fmtDay(list.at(-1).date)}</small></span>${list.length > 1 && html`<span style="text-align:right"><small class="up">Change</small><b>${signed(list.at(-1).v - list[0].v)}<i class="u">${bf ? 'points' : 'cm'}</i></b><small>Since ${fmtShort(list[0].date)}</small></span>`}</div>
        ${list.length > 1 && html`<${Chart} from=${addDays(list[0].date, -4)} to=${addDays(list.at(-1).date, 4)} height=${210} dec=${1} unit=${unit} label=${name} lines=${[{ name, color: bf ? 'var(--mint)' : 'var(--teal)', pts: list, marks: true }]} refs=${isNum(goal) ? [{ v: goal, label: `Goal ${num(goal, goal % 1 ? 1 : 0)}${bf ? '%' : ''}` }] : []} />`}
        ${list.length === 1 && html`<p class="dim" style="font-size:15px;line-height:20px">One more and the curve starts.</p>`}</div>
      <${H2}>Every week<//><div class="card rows">${[...list].reverse().map((p, i, a) => html`<button class="row" type="button" onClick=${() => open('sheet', CheckIn, { mon: p.date })}><span class="lab">${fmtDay(p.date)}</span>${a[i + 1] && html`<span class="dim" style="font-size:15px">${signed(p.v - a[i + 1].v)}</span>`}<span class=${'num c-' + (bf ? 'mint' : 'teal')}>${num(p.v, 1)}<small class="u">${unit}</small></span></button>`)}</div>`
      : html`<${Empty} title="Not measured yet">${bf ? 'It needs your waist and neck.' : 'The curve needs two measurements.'}<//><button class="btn" style="margin-top:10px" type="button" onClick=${measure}>Measure now</button>`}
    <p class="foot">${bf ? 'Worked out from waist, neck and height with the U.S. Navy formula. It is an estimate, about 3 to 4 points either way, so watch the trend.' : x.how + '.'}</p>`;
}

export function CheckIn({ mon, close }) {
  const old = S.weeks[mon] || {}, prev = Object.keys(S.weeks).filter(k => k < mon).sort().reverse(), [m, set] = useState({ ...old }), up = p => set(x => ({ ...x, ...p }));
  const before = id => { for (const k of prev) if (isNum(S.weeks[k][id])) return S.weeks[k][id]; return null; }, bf = bodyFat(S, m), w = weekly(S, V.today).find(x => x.mon === mon);
  return html`<${Sheet} tall title=${`Week of ${fmtShort(mon)}`} close=${close} done=${() => { saveWeek(mon, Object.fromEntries([...TAPE.map(t => t.id), 'photo', 'note'].map(k => [k, m[k] ?? null]))); close(); }}>
    ${w && w.weight != null && html`<div class="card kv" style="margin:4px 0 14px"><span class="c-purple"><small>Average</small><b>${num(w.weight, 1)}<i class="u">kg</i></b></span><span class="c-mint"><small>Body fat</small><b>${bf == null ? '–' : html`${num(bf, 1)}<i class="u">%</i>`}</b></span><span class="c-goal"><small>Goals</small><b>${w.habits == null ? '–' : html`${Math.round(w.habits * 100)}<i class="u">%</i>`}</b></span></div>`}
    <div class="card rows">${TAPE.map(x => html`<label class="row"><span class="lab"><b>${x.name}</b><small>${x.how}</small></span><${NumIn} id=${'t-' + x.id} dec=${1} value=${m[x.id]} live=${v => up({ [x.id]: v })} onSave=${v => up({ [x.id]: v })} placeholder=${before(x.id) != null ? num(before(x.id), 1) : '–'} min=${5} max=${300} label=${x.name} /><span class="unit">cm</span></label>`)}</div>
    <p class="foot" style="padding-bottom:12px">Monday morning, before eating. Tape snug, not pressing. Grey numbers are from the last time.</p>
    <div class="card"><label class="row"><span class="lab"><b>Progress photos taken</b><small>Every 4 weeks, same spot and light</small></span><${Switch} on=${!!m.photo} label="Progress photos taken" onChange=${v => up({ photo: v })} /></label></div>
    <div class="card"><textarea class="note" aria-label="Note for the week" placeholder="Note" maxlength="1000" value=${m.note || ''} onInput=${e => up({ note: e.currentTarget.value })} /></div><//>`;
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
