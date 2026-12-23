// Every number the app shows is worked out here, from the stored data only.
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

export const day = (S, date) => S.days[date] || {};
export const sleepMinutes = d => sleepMin(d.bed, d.wake) ?? (isNum(d.sleep) ? d.sleep * 60 : null);
export const sleepHours = d => { const m = sleepMinutes(d); return m == null ? null : round(m / 60, 1); };
export const done = (S, date, id) => S.days[date]?.h?.[id] === 1;
export const active = (h, date) => (!h.since || date >= h.since) && (!h.until || date < h.until);
// Joining or leaving the score never changes past days: [from, to) spans before the current one stay in "scored"
export const counts = (h, date) => active(h, date)
  && ((h.score && (!h.scoreSince || date >= h.scoreSince)) || (h.scored || []).some(([a, b]) => date >= a && date < b));
export function setScore(h, on, today) {
  if (!!h.score === on) return h;
  if (on) return { ...h, score: true, scoreSince: today };
  const spans = [...(h.scored || []), [h.scoreSince || '', today]].filter(([a, b]) => a < b);
  return { ...h, score: false, scoreSince: undefined, scored: spans.length ? spans : undefined };
}

// The targets that were set on that day: changing one never changes how past days were judged
export function targets(S, date) {
  const old = S.settings.past?.find(x => date < x.until);
  return old ? { ...S.settings, ...old } : S.settings;
}
const hitSteps = (t, d) => (d.steps ?? 0) >= t.steps || (d.move ?? 0) >= t.move;
const hitSleep = (t, d) => { const h = sleepHours(d); return h != null && h >= t.sleep; };
const hitKcal = (t, d, f) => d.kcalOk === true || (f.kcal != null && f.kcal >= t.kcalLow && f.kcal <= t.kcalHigh);
const hitProtein = (t, d, f) => d.proteinOk === true || (f.protein != null && f.protein >= t.protein);

// The daily goals: four measured ones, then every habit that counts in the score.
// none: nothing was entered for it, which is not the same as missing it
export function goals(S, date) {
  const d = day(S, date), f = food(S, date), t = targets(S, date);
  return [
    { id: 'steps', name: 'Steps or Move', ok: hitSteps(t, d), none: !isNum(d.steps) && !isNum(d.move) },
    { id: 'sleep', name: 'Sleep', ok: hitSleep(t, d), none: sleepHours(d) == null },
    { id: 'kcal', name: 'Calories in range', ok: hitKcal(t, d, f), none: f.kcal == null && !d.kcalOk },
    { id: 'protein', name: 'Protein', ok: hitProtein(t, d, f), none: f.protein == null && !d.proteinOk },
    ...S.habits.filter(h => counts(h, date)).map(h => ({ id: h.id, name: fullName(h), ok: d.h?.[h.id] === 1 })),
  ];
}

// A day counts in the weekly average as soon as anything but weight, steps or Move is logged
export function logged(S, date) {
  const d = day(S, date), f = food(S, date);
  return sleepHours(d) != null || f.kcal != null || f.protein != null || !!d.kcalOk || !!d.proteinOk
    || Object.values(d.h || {}).some(v => v === 0 || v === 1);
}

// open: the day is not over, so everything can still be reached. After that, untracked goals leave the score.
export function score(S, date, open = false) {
  const all = goals(S, date), g = open ? all : all.filter(x => !x.none);
  return { pts: g.filter(x => x.ok).length, max: g.length, none: all.filter(x => x.none).length, logged: g.length > 0 && logged(S, date) };
}

const PERIOD = { am: 'morning', noon: 'midday', pm: 'evening' };
export const period = h => PERIOD[h.group] || '';
// "Brush teeth" exists three times a day: the period tells them apart outside the checklist
export const fullName = h => PERIOD[h.group] && !h.alone ? `${h.name}, ${PERIOD[h.group]}` : h.name;

// ---------- Streaks ----------

export function firstDate(S, today) {
  let a = today;
  for (const k in S.days) if (k < a) a = k;
  for (const k of S.byDate.keys()) if (k && k < a) a = k;
  return a;
}

// Running count for each day. alt = every other night: one night off keeps the count.
export function runs(hits, alt = false) {
  const out = []; let prev = 0;
  hits.forEach((hit, i) => { prev = hit ? prev + 1 : alt && i > 0 && hits[i - 1] ? prev : 0; out.push(prev); });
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
  const make = (id, alt) => summary(runs(dates.map(d => hitOn(S, id, d)), alt));
  const out = {};
  for (const id of ['steps', 'sleep', 'kcal', 'protein']) out[id] = make(id);
  for (const h of S.habits) {
    if (!h.weekly) { out[h.id] = make(h.id, h.alt); continue; }
    const w0 = monday(from), nw = diffDays(monday(today), w0) / 7 + 1;
    out[h.id] = { ...summary(runs(Array.from({ length: nw }, (_, i) => { const mon = addDays(w0, i * 7); return countWeek(S, h.id, mon) >= weeklyGoal(S, h, mon); }))), weekly: true };
  }
  return out;
}

// A week is judged by the targets set on its Sunday
export function weeklyGoal(S, h, mon) {
  const t = mon ? targets(S, addDays(mon, 6)) : S.settings;
  return h.id === 'lift' ? t.lifts : h.id === 'tennis' ? t.tennis : h.perWeek || 1;
}
export function countWeek(S, id, mon) {
  let n = 0;
  for (let i = 0; i < 7; i++) if (done(S, addDays(mon, i), id)) n++;
  return n;
}

// ---------- Weight, plan, body ----------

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
  if (!list.length) return { list, now: null, start: null, lost: null, progress: null, last: null };
  const last = list.at(-1), first = list[0];
  const now = avg7(list, last.date);
  const end = addDays(first.date, 7);
  const start = mean(list.filter(x => x.date < end).map(x => x.v));
  const lost = start - now, goal = S.settings.goalWeight;
  return { list, last, now, start, lost, progress: isNum(goal) && start > goal ? clamp(lost / (start - goal), 0, 1) : null };
}

export function expected(S, date) {
  const { planStart: a, planWeight: w, planRate: r } = S.settings;
  return !a || !isNum(w) || date < a ? null : round(w - (r / 7) * diffDays(date, a), 1);
}
export function versusPlan(S, date) {
  const w = S.days[date]?.weight, e = expected(S, date);
  return isNum(w) && e != null ? round(w - e, 1) : null;
}
// Below the plan is only good news when the weight is not coming off too fast
export const planTone = (d, fast) => d == null ? '' : d <= 0 ? fast ? 'warn' : 'good' : d <= 0.8 ? 'warn' : 'bad';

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
  if (!s || !isNum(goal) || now <= goal || !(s.slope < -0.02)) return null;
  const days = Math.ceil((now - goal) / -s.slope);
  return days > 366 ? null : { date: addDays(s.last, days), perWeek: -s.slope * 7 };
}
// Losing clearly faster than planned, or more than 1% of body weight a week. Needs two weeks of recent weigh-ins.
export function tooFast(S, today) {
  const { list, now } = weightStats(S), s = slopeOf(list), plan = S.settings.planRate;
  if (!s || s.span < 14 || diffDays(today, s.last) > 7) return null;
  const perWeek = -s.slope * 7;
  if (plan > 0 && perWeek > plan + 0.1) return { perWeek, plan };
  return perWeek > now * 0.01 ? { perWeek, plan: null } : null;
}

// U.S. Navy tape formula for men, in percent
export function bodyFat(S, m) {
  if (!m || !isNum(m.waist) || !isNum(m.neck) || m.waist <= m.neck || !isNum(S.settings.height)) return null;
  return 495 / (1.0324 - 0.19077 * Math.log10(m.waist - m.neck) + 0.15456 * Math.log10(S.settings.height)) - 450;
}

export function tapeSeries(S, id) {
  return Object.keys(S.weeks).sort()
    .map(date => ({ date, v: id === 'bf' ? bodyFat(S, S.weeks[date]) : S.weeks[date][id] })).filter(x => isNum(x.v));
}
export function tapeStats(S, id, goal) {
  const list = tapeSeries(S, id);
  if (!list.length) return { list, now: null, start: null, lost: null, progress: null };
  const start = list[0].v, now = list.at(-1).v;
  return { list, now, start, lost: start - now, progress: isNum(goal) && start > goal ? clamp((start - now) / (start - goal), 0, 1) : null };
}

// ---------- Weeks ----------

export const weekNo = (S, date) => S.settings.start ? Math.floor(diffDays(date, S.settings.start) / 7) + 1 : null;

export function weekly(S, today) {
  const list = weights(S), cur = monday(today);
  let mon = monday(firstDate(S, today));
  for (const k in S.weeks) if (k < mon) mon = k;
  const out = [];
  for (; mon <= cur; mon = addDays(mon, 7)) {
    const ds = Array.from({ length: 7 }, (_, i) => addDays(mon, i)), end = ds[6];
    const steps = ds.map(d => S.days[d]?.steps).filter(isNum);
    const sc = ds.filter(d => d <= today).map(d => score(S, d, d === today)).filter(s => s.logged);
    const max = sc.reduce((a, s) => a + s.max, 0);
    // Today is still open, so its food only counts when there is no other day yet
    const eaten = k => { const l = ds.map(d => ({ d, v: food(S, d)[k] })).filter(x => isNum(x.v)), full = l.filter(x => x.d !== today); return (full.length ? full : l).map(x => x.v); };
    const kcal = eaten('kcal'), prot = eaten('protein');
    const sl = ds.map(d => sleepHours(day(S, d))).filter(isNum);
    const m = S.weeks[mon] || {};
    out.push({
      mon, end, no: weekNo(S, mon), m,
      weight: mean(list.filter(x => x.date >= mon && x.date <= end).map(x => x.v)),
      waist: isNum(m.waist) ? m.waist : null, bf: bodyFat(S, m),
      steps: mean(steps), kcal: mean(kcal), protein: mean(prot), sleep: mean(sl),
      lifts: countWeek(S, 'lift', mon), tennis: countWeek(S, 'tennis', mon),
      habits: max ? sc.reduce((a, s) => a + s.pts, 0) / max : null,
    });
  }
  out.forEach((w, i) => {
    const p = out[i - 1];
    w.dWeight = p && isNum(w.weight) && isNum(p.weight) ? w.weight - p.weight : null;
    w.dWaist = p && isNum(w.waist) && isNum(p.waist) ? w.waist - p.waist : null;
  });
  return out;
}

// ---------- Training ----------

export function pushPlan(S, date) {
  const { start, weeks } = S.push;
  if (!weeks?.length) return null;
  const i = start ? clamp(Math.floor(diffDays(date, start) / 7), 0, weeks.length - 1) : 0;
  const [sets, reps] = weeks[i];
  return { i, sets, reps, text: `${sets} × ${reps}` };
}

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
// "When you hit the top of the rep target with good form, add 1–2 kg (upper body) or 2–4 kg (legs)"
export function nextStep(ex, last) {
  if (!last || ex.unit !== 'kg') return null;
  const range = repRange(ex.target);
  if (!range || !isNum(last.r)) return null;
  const legs = /squat|leg|hip|glute|calf|deadlift|lunge/i.test(ex.name);
  return last.r >= range.high
    ? { up: true, text: `Target reached: add ${legs ? '2–4' : '1–2'} kg` }
    : { up: false, text: `Same weight, aim for ${range.high} reps` };
}

export const sessionKey = (date, dayId) => `${date}|${dayId}`;
export const sessionsOf = (S, dayId) => Object.values(S.sessions).filter(s => s.day === dayId && Object.keys(s.ex || {}).length)
  .sort((a, b) => a.date < b.date ? -1 : 1);
export const planFor = (S, date) => S.program.find(d => d.weekday === weekday(date)) || null;
