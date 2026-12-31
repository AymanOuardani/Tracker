// Every number the app shows is worked out here, from the stored data only.
import { GROUPS } from './defaults.js';
import { addDays, diffDays, monday, weekday, round, mean, isNum, sleepMin, norm, clamp } from './util.js';

// ---------- One day ----------

export function indexMeals(S) {
  const by = new Map();
  for (const m of Object.values(S.meals)) {
    const k = m.date || '';
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(m);
  }
  for (const l of by.values()) l.sort((a, b) => (a.time || '99') < (b.time || '99') ? -1 : (a.time || '99') > (b.time || '99') ? 1 : (a.at || 0) - (b.at || 0));
  return by;
}

export function food(S, date) {
  const list = S.byDate.get(date) || [];
  let k = 0, p = 0, nk = 0, np = 0;
  for (const m of list) {
    if (isNum(m.kcal)) { k += m.kcal; nk++; }
    if (isNum(m.protein)) { p += m.protein; np++; }
  }
  return { list, kcal: nk ? Math.round(k) : null, protein: np ? round(p, 1) : null };
}

export const part = (S, id) => S.settings.parts?.[id] === true;
export const day = (S, date) => S.days[date] || {};
export const dayOff = (S, date) => S.days[date]?.off === 1;
export const sleepMinutes = d => sleepMin(d.bed, d.wake) ?? (isNum(d.sleep) ? d.sleep * 60 : null);
export const sleepHours = d => { const m = sleepMinutes(d); return m == null ? null : round(m / 60, 1); };

// ---------- Habits ----------

export const done = (S, date, id) => S.days[date]?.h?.[id] === 1;
export const amount = (S, date, id) => S.days[date]?.q?.[id] ?? 0;
// Archived and brought back: the days in between are not its days
export const active = (h, date) => (!h.since || date >= h.since) && (!h.until || date < h.until) && !h.pause?.some(([a, b]) => date >= a && date < b);
// How the habit was set up on that day. Changing how often or how much never changes how past days were judged.
export const PLAN = ['weekly', 'perWeek', 'days', 'alt', 'goal', 'unit', 'step', 'sets', 'grow'];
export const ver = (h, date) => { const old = h.was?.find(x => date < x.until); return old ? { ...h, ...old } : h; };
const planOf = h => Object.fromEntries(PLAN.map(k => [k, h[k] ?? null])), same = (a, b) => JSON.stringify(planOf(a)) === JSON.stringify(planOf(b));
export function revise(old, next, today) {
  if (same(old, next) || !old.since || old.since >= today) return { ...next, was: old.was };
  const was = [...(old.was || [])];
  if (was.at(-1)?.until !== today) was.push({ ...planOf(old), until: today });
  if (same(was.at(-1), next)) was.pop();                                     // changed back on the same day
  return { ...next, was: was.length ? was : undefined };
}
// On its days, or every day when none are chosen
export const due = (h, date) => { const v = ver(h, date); return active(h, date) && !v.weekly && (!v.days || v.days.includes(weekday(date))); };
// A counted goal can start small and grow by the week, up to a limit
export function goalOf(habit, date) {
  const h = ver(habit, date);
  if (!isNum(h.goal)) return null;
  const g = h.grow;
  if (!g || !isNum(g.by) || !g.by || !g.from) return h.goal;
  const v = h.goal + Math.max(0, Math.floor(diffDays(date, g.from) / 7)) * g.by;
  return isNum(g.to) ? (g.by > 0 ? Math.min(v, Math.max(g.to, h.goal)) : Math.max(v, Math.min(g.to, h.goal))) : v;
}
// What one tap adds: a fixed step, or one set of the day's goal
export function stepOf(habit, date) { const h = ver(habit, date), g = goalOf(habit, date); return h.sets && g ? Math.ceil(g / h.sets) : h.step || 1; }
// Joining or leaving the score never changes past days: [from, to) spans before the current one stay in "scored"
const scored = (h, date) => (h.score !== false && (!h.scoreSince || date >= h.scoreSince)) || (h.scored || []).some(([a, b]) => date >= a && date < b);
// A habit counted by the week adds to a day it was done on, and never takes away from the others
export const counts = (S, h, date) => scored(h, date) && (ver(h, date).weekly ? active(h, date) && done(S, date, h.id) : due(h, date));
export function setScore(h, on, today) {
  if ((h.score !== false) === on) return h;
  if (on) return { ...h, score: true, scoreSince: today };
  const spans = [...(h.scored || []), [h.scoreSince || '', today]].filter(([a, b]) => a < b);
  return { ...h, score: false, scoreSince: undefined, scored: spans.length ? spans : undefined };
}
const order = Object.fromEntries(GROUPS.map((g, i) => [g.id, i]));
export const inOrder = list => list.map((h, i) => [h, i]).sort((a, b) => (order[a[0].group] ?? 9) - (order[b[0].group] ?? 9) || a[1] - b[1]).map(x => x[0]);

// The targets that were set on that day: changing one never changes how past days were judged
export function targets(S, date) {
  const old = S.settings.past?.find(x => date < x.until);
  return old ? { ...S.settings, ...old } : S.settings;
}
const hitSteps = (t, d) => (d.steps ?? 0) >= t.steps || (d.move ?? 0) >= t.move;
const hitSleep = (t, d) => { const h = sleepHours(d); return h != null && h >= t.sleep; };
const hitKcal = (t, d, f) => d.kcalOk === true || (f.kcal != null && f.kcal >= t.kcalLow && f.kcal <= t.kcalHigh);
const hitProtein = (t, d, f) => d.proteinOk === true || (f.protein != null && f.protein >= t.protein);

export const MEASURES = {
  steps: { part: 'activity', name: 'Steps', icon: 'footprints', color: 'green' },
  sleep: { part: 'sleep', name: 'Sleep', icon: 'moon-stars', color: 'indigo' },
  kcal: { part: 'food', name: 'Calories', icon: 'fork-knife', color: 'orange' },
  protein: { part: 'food', name: 'Protein', icon: 'egg', color: 'cyan' },
};
export const measures = S => Object.keys(MEASURES).filter(k => part(S, MEASURES[k].part));

// The goals of a day: its habits, then the measured ones that are switched on.
// none: nothing was entered for it, which is not the same as missing it
export function goals(S, date) {
  const d = day(S, date), t = targets(S, date), f = food(S, date);
  const out = inOrder(S.habits.filter(h => counts(S, h, date))).map(h => ({ id: h.id, name: h.name, color: h.color, icon: h.icon, ok: d.h?.[h.id] === 1, habit: true }));
  const add = (id, ok, none) => part(S, MEASURES[id].part) && out.push({ id, name: MEASURES[id].name, color: MEASURES[id].color, icon: MEASURES[id].icon, ok, none });
  add('steps', hitSteps(t, d), !isNum(d.steps) && !isNum(d.move));
  add('sleep', hitSleep(t, d), sleepHours(d) == null);
  add('kcal', hitKcal(t, d, f), f.kcal == null && !d.kcalOk);
  add('protein', hitProtein(t, d, f), f.protein == null && !d.proteinOk);
  return out;
}

// Something was entered by hand on that day
export function logged(S, date) {
  const d = day(S, date), f = food(S, date);
  return Object.values(d.h || {}).some(v => v === 0 || v === 1) || Object.keys(d.q || {}).length > 0 || f.kcal != null || f.protein != null || !!d.kcalOk || !!d.proteinOk
    || (sleepHours(d) != null && !d.hk?.sleep) || (isNum(d.steps) && !d.hk?.steps) || (isNum(d.weight) && !d.hk?.weight);
}

// open: the day is not over, so everything can still be reached. After that, untracked measures leave the score.
export function score(S, date, open = false) {
  const all = goals(S, date), g = open ? all : all.filter(x => !x.none), off = dayOff(S, date);
  return { all: g, pts: g.filter(x => x.ok).length, max: g.length, none: all.filter(x => x.none).length, off, logged: g.length > 0 && logged(S, date) };
}
export const full = s => s.max > 0 && s.pts === s.max;

// ---------- Streaks ----------

export function firstDate(S, today) {
  let a = today;
  for (const k in S.days) if (k < a) a = k;
  for (const k of S.byDate.keys()) if (k && k < a) a = k;
  return a;
}

// Running count for each day. null: the day was not one of its days, or a day off, and changes nothing.
// alt = every other day: one day off keeps the count.
export function runs(hits, alt = false) {
  const out = []; let n = 0, gap = false;
  for (const hit of hits) {
    if (hit === true) { n++; gap = false; }
    else if (hit === false) { if (alt && n > 0 && !gap) gap = true; else { n = 0; gap = false; } }
    out.push(n);
  }
  return out;
}
// Today counts once it is done; until then the streak shown is yesterday's
const summary = r => ({ now: (r.at(-1) || r.at(-2) || 0), best: Math.max(0, ...r), run: r });

export function hitOn(S, id, date) {
  const d = day(S, date), t = targets(S, date);
  if (id === 'steps') return hitSteps(t, d);
  if (id === 'sleep') return hitSleep(t, d);
  if (id === 'kcal') return hitKcal(t, d, food(S, date));
  if (id === 'protein') return hitProtein(t, d, food(S, date));
  return d.h?.[id] === 1;
}

export function streaks(S, today) {
  const from = firstDate(S, today), n = diffDays(today, from) + 1;
  const dates = Array.from({ length: n }, (_, i) => addDays(from, i));
  const make = (id, isDue, alt) => summary(runs(dates.map(d => hitOn(S, id, d) ? true : dayOff(S, d) || !isDue(d) ? null : false), alt));
  const out = {};
  for (const id of measures(S)) out[id] = make(id, () => true);
  for (const h of S.habits) {
    if (!h.weekly) { out[h.id] = make(h.id, d => due(h, d) || (!!h.since && d < h.since), h.alt); continue; }
    const w0 = monday(from), nw = diffDays(monday(today), w0) / 7 + 1;
    out[h.id] = { ...summary(runs(Array.from({ length: nw }, (_, i) => { const mon = addDays(w0, i * 7); return countWeek(S, h.id, mon) >= weekNeed(h, mon) ? true : offWeek(S, mon) || !active(h, addDays(mon, 6)) && !active(h, mon) && h.since && mon >= h.since ? null : false; }))), weekly: true };
  }
  out.full = summary(runs(dates.map(d => { const s = score(S, d, d === today); return full(s) ? true : s.off || !s.max ? null : false; })));
  return out;
}

export const weeklyGoal = h => h.perWeek || 1;
// How many ticks a week needed, also for weeks before the habit became a weekly one
export function weekNeed(h, mon) {
  const v = ver(h, addDays(mon, 6));
  if (v.weekly) return v.perWeek || 1;
  let n = 0; for (let i = 0; i < 7; i++) if (due(h, addDays(mon, i))) n++;
  return Math.max(1, n);
}
export function countWeek(S, id, mon) {
  let n = 0;
  for (let i = 0; i < 7; i++) if (done(S, addDays(mon, i), id)) n++;
  return n;
}
// Four days off or more, and a week does not count against a weekly habit
const offWeek = (S, mon) => { let n = 0; for (let i = 0; i < 7; i++) if (dayOff(S, addDays(mon, i))) n++; return n >= 4; };

// How often it was done on the days it was meant to be, today only once it is done
export function rate(S, h, from, to, today = to) {
  let hit = 0, all = 0;
  if (h.weekly) {
    for (let mon = monday(from); mon <= to; mon = addDays(mon, 7)) { if (!active(h, addDays(mon, 6)) && !active(h, mon)) continue; const g = weekNeed(h, mon), c = countWeek(S, h.id, mon); if (addDays(mon, 6) >= today && c < g) { if (!c) continue; } all += g; hit += Math.min(c, g); }
    return { hit, all, pct: all ? hit / all : null };
  }
  const measured = !!MEASURES[h.id];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const ok = hitOn(S, h.id, d);
    if (!measured && !due(h, d)) continue;
    if (!ok && (d === today || dayOff(S, d))) continue;
    all++; if (ok) hit++;
  }
  return { hit, all, pct: all ? hit / all : null };
}

// ---------- Weight, goal, body ----------

export function weights(S) {
  return Object.keys(S.days).filter(k => isNum(S.days[k].weight)).sort().map(date => ({ date, v: S.days[date].weight }));
}

// Mean of the weigh-ins in the 7 days that end on the date
export function avg7(list, date) {
  const from = addDays(date, -7);
  return mean(list.filter(x => x.date > from && x.date <= date).map(x => x.v));
}

export function weightStats(S) {
  const list = weights(S);
  if (!list.length) return { list, now: null, start: null, change: null, progress: null, last: null };
  const last = list.at(-1), first = list[0];
  const now = avg7(list, last.date), end = addDays(first.date, 7);
  const start = mean(list.filter(x => x.date < end).map(x => x.v)), goal = S.settings.goalWeight;
  const from = isNum(S.settings.planWeight) ? S.settings.planWeight : start;
  return { list, last, now, start, change: now - start, progress: isNum(goal) && Math.abs(from - goal) > .05 ? clamp((from - now) / (from - goal), 0, 1) : null };
}

// -1 when the goal is to lose, 1 to gain
export const planWay = S => { const { planWeight: w, goalWeight: g } = S.settings; return isNum(w) && isNum(g) ? Math.sign(g - w) : -1; };
export function expected(S, date) {
  const { planStart: a, planWeight: w, planRate: r, goalWeight: g } = S.settings, way = planWay(S);
  if (!a || !isNum(w) || !r || date < a) return null;
  const v = w + way * (r / 7) * diffDays(date, a);
  return round(isNum(g) ? (way < 0 ? Math.max(v, g) : Math.min(v, g)) : v, 2);
}
export function versusPlan(S, date) {
  const w = S.days[date]?.weight, e = expected(S, date);
  return isNum(w) && e != null ? round(w - e, 2) : null;
}
// Ahead of the plan is only good news when the weight is not coming off too fast
export function planTone(S, d, fast) {
  if (d == null) return '';
  const x = -planWay(S) * d;
  return x <= 0 ? fast ? 'warn' : 'good' : x <= 0.8 ? 'warn' : 'bad';
}

// Straight line through the last three weeks of weigh-ins: kg a day
function slopeOf(list) {
  if (!list.length) return null;
  const last = list.at(-1).date, use = list.filter(x => x.date > addDays(last, -21));
  if (use.length < 8) return null;
  const xs = use.map(x => diffDays(x.date, last)), ys = use.map(x => x.v), mx = mean(xs), my = mean(ys);
  const slope = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  return { slope, last, span: diffDays(last, use[0].date) };
}
export function forecast(S) {
  const { list, now } = weightStats(S), goal = S.settings.goalWeight, s = slopeOf(list);
  if (!s || !isNum(goal) || Math.abs(s.slope) < 0.02 || Math.sign(goal - now) !== Math.sign(s.slope) || Math.abs(goal - now) < .05) return null;
  const days = Math.ceil((goal - now) / s.slope);
  return days > 366 ? null : { date: addDays(s.last, days), perWeek: Math.abs(s.slope) * 7 };
}
// Losing clearly faster than planned, or more than 1% of body weight a week. Needs two weeks of recent weigh-ins.
export function tooFast(S, today) {
  const { list, now } = weightStats(S), s = slopeOf(list), plan = S.settings.planStart && planWay(S) < 0 ? S.settings.planRate : 0;
  if (!s || s.span < 14 || diffDays(today, s.last) > 7) return null;
  const perWeek = -s.slope * 7;
  if (plan > 0 && perWeek > plan + 0.1 && perWeek > 0.5) return { perWeek, plan };
  return perWeek > now * 0.01 ? { perWeek, plan: null } : null;
}

// Body mass index, only used to refuse a goal weight below the healthy range (World Health Organization: 18.5)
export const bmi = (weight, height) => isNum(weight) && isNum(height) ? weight / (height / 100) ** 2 : null;
export const lowestGoal = height => isNum(height) ? round(18.5 * (height / 100) ** 2, 1) : null;

// U.S. Navy tape formulas (Hodgdon and Beckett, 1984), in percent. Women also need the hips.
export function bodyFat(S, m) {
  const { sex, height: h } = S.settings;
  if (!m || !sex || !isNum(h) || !isNum(m.waist) || !isNum(m.neck)) return null;
  if (sex === 'f') return isNum(m.hips) && m.waist + m.hips > m.neck ? 495 / (1.29579 - 0.35004 * Math.log10(m.waist + m.hips - m.neck) + 0.22100 * Math.log10(h)) - 450 : null;
  return m.waist > m.neck ? 495 / (1.0324 - 0.19077 * Math.log10(m.waist - m.neck) + 0.15456 * Math.log10(h)) - 450 : null;
}

export function tapeSeries(S, id) {
  return Object.keys(S.weeks).sort()
    .map(date => ({ date, v: id === 'bf' ? bodyFat(S, S.weeks[date]) : S.weeks[date][id] })).filter(x => isNum(x.v) && x.v > 0);
}
export function tapeStats(S, id, goal) {
  const list = tapeSeries(S, id);
  return list.length ? { list, now: list.at(-1).v, start: list[0].v, change: list.at(-1).v - list[0].v } : { list, now: null, start: null, change: null };
}

// ---------- Weeks ----------

export function week(S, mon, today) {
  const ds = Array.from({ length: 7 }, (_, i) => addDays(mon, i)), end = ds[6], start = firstDate(S, today), m = S.weeks[mon] || {};
  // Today is still open: it counts when it is full, or when it is the only day so far. Days before the first entry and days off never do.
  const sc = ds.map(d => ({ d, s: d > today || d < start ? null : score(S, d, d === today) })), past = sc.filter(({ d, s }) => s && s.max && !s.off && d !== today), now = sc.find(x => x.d === today)?.s, use = now?.max && !now.off && now.logged && (full(now) || !past.length) ? [...past, { d: today, s: now }] : past;
  const max = use.reduce((a, x) => a + x.s.max, 0), avg = get => mean(ds.map(get).filter(isNum));
  // Today is still open, so its food only counts when there is no other day yet
  const eaten = k => { const l = ds.map(d => ({ d, v: food(S, d)[k] })).filter(x => isNum(x.v)), rest = l.filter(x => x.d !== today); return mean((rest.length ? rest : l).map(x => x.v)); };
  return { mon, end, m, days: sc, habits: max ? use.reduce((a, x) => a + x.s.pts, 0) / max : null, full: use.filter(x => full(x.s)).length,
    weight: avg(d => S.days[d]?.weight), waist: isNum(m.waist) ? m.waist : null, bf: bodyFat(S, m), steps: avg(d => S.days[d]?.steps), move: avg(d => S.days[d]?.move), sleep: avg(d => sleepHours(day(S, d))),
    kcal: eaten('kcal'), protein: eaten('protein'), workouts: new Set(Object.values(S.sessions).filter(s => s.date >= mon && s.date <= end && Object.keys(s.ex || {}).length).map(s => s.date)).size };
}
export function weekly(S, today) {
  const cur = monday(today); let mon = monday(firstDate(S, today));
  for (const k in S.weeks) if (k < mon) mon = k;
  const out = [];
  for (; mon <= cur; mon = addDays(mon, 7)) out.push(week(S, mon, today));
  out.forEach((w, i) => { const p = out[i - 1]; for (const k of ['weight', 'waist', 'habits']) w['d_' + k] = p && isNum(w[k]) && isNum(p[k]) ? w[k] - p[k] : null; });
  return out;
}

// ---------- Training ----------

export const allExercises = S => S.program.flatMap(d => d.ex.map(e => ({ ...e, day: d })));

// Same exercise name = same history, whichever day it is trained on
export function history(S, name) {
  const key = norm(name), ids = new Map();
  for (const d of S.program) for (const e of d.ex) ids.set(e.id, norm(e.name));
  const out = [];
  for (const s of Object.values(S.sessions)) for (const [id, x] of Object.entries(s.ex || {})) {
    if ((ids.get(id) ?? norm(x.n)) === key && isNum(x.v)) out.push({ date: s.date, v: x.v, r: isNum(x.r) ? x.r : null, id });
  }
  return out.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
}
export const lastBefore = (hist, date) => hist.filter(x => x.date < date).at(-1) || null;
// Heavier is better; at the same weight, more reps are
export const better = (a, b) => !b ? 0 : a.v !== b.v ? Math.sign(a.v - b.v) : Math.sign((a.r ?? 0) - (b.r ?? 0));

export function repRange(target) {
  const m = /×\s*(\d+)(?:\s*[–-]\s*(\d+))?/.exec(target || '');
  return m ? { low: +m[1], high: +(m[2] || m[1]) } : null;
}
export function nextStep(ex, last) {
  if (!last || ex.unit !== 'kg') return null;
  const range = repRange(ex.target);
  if (!range || !isNum(last.r)) return null;
  return last.r >= range.high ? { up: true, text: 'Target reached. Try a little more weight' } : { up: false, text: `Same weight, aim for ${range.high} reps` };
}

export const sessionKey = (date, dayId) => `${date}|${dayId}`;
export const sessionsOf = (S, dayId) => Object.values(S.sessions).filter(s => s.day === dayId && Object.keys(s.ex || {}).length)
  .sort((a, b) => a.date < b.date ? -1 : 1);
export const planFor = (S, date) => S.program.find(d => d.weekday === weekday(date)) || null;

// ---------- The internship ----------

export const INTERN_MAX = 731;                                                       // days, two years
// Whole days, weekends included. Today counts as passed once it is over.
export function internship(S, today) {
  const { internStart: start, internEnd: end } = S.settings;
  if (!start || !end || end < start || diffDays(end, start) >= INTERN_MAX) return null;
  const total = diffDays(end, start) + 1, passed = clamp(diffDays(today, start), 0, total);
  return { start, end, total, passed, left: total - passed, pct: Math.floor(passed / total * 100) };
}
