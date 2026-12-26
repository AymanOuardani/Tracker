// Ticking, counting and timing habits, and the words that describe them.
import { S, saveMeta, saveTimer, setDay } from './store.js';
import { amount, done, full, goalOf, score, stepOf } from './model.js';
import { haptic, native, tell } from './native.js';
import { clamp, diffDays, isNum, num, round, trim0, WD } from './util.js';
import { V, toast } from './nav.js';

// ---------- Changing a day ----------

function felt(date, on, was) {
  if (!on) return haptic('light');
  const now = score(S, date, date === V.today);
  if (!full(now) || was) return haptic('tick');
  haptic('done');
  if (date === V.today) askReview();
}
const wasFull = date => full(score(S, date, date === V.today));

export function tick(h, date, on = !done(S, date, h.id)) {
  const g = goalOf(h, date), was = wasFull(date);
  setDay(date, { h: { [h.id]: on ? 1 : null }, ...(g != null && { q: { [h.id]: on ? Math.max(g, amount(S, date, h.id)) : null } }) });
  felt(date, on, was);
}
export function setAmount(h, date, n) {
  const v = clamp(round(n || 0, 2), 0, 1e6), was = wasFull(date), before = amount(S, date, h.id);
  setDay(date, { q: { [h.id]: v || null }, h: { [h.id]: v >= goalOf(h, date) ? 1 : null } });
  if (v !== before) felt(date, v > before, was);
}
export const addAmount = (h, date, k = stepOf(h, date)) => setAmount(h, date, amount(S, date, h.id) + k);

// Apple shows its own question, at most a few times a year. It is only asked after a good day, never after a bad one.
function askReview() {
  if (!native) return;
  const n = (S.meta.fulls || 0) + 1, due = n >= 7 && (!S.meta.asked || diffDays(V.today, S.meta.asked) > 120);
  setTimeout(() => { saveMeta({ fulls: n, ...(due && { asked: V.today }) }); if (due) tell('review'); }, 1600);
}

// ---------- Timer ----------

export const elapsed = t => t ? t.before + (t.start ? Math.max(0, Date.now() - t.start) / 1000 : 0) : 0;
export const running = h => S.timer?.id === h.id ? S.timer : null;
const alarm = (t, h) => { if (native) t ? tell('notify.timer', { seconds: Math.max(1, Math.ceil(t.goal - elapsed(t))), title: h.name, body: 'Time is up. Well done.' }) : tell('notify.timer', { seconds: 0 }); };

export function startTimer(h, date) {
  const left = Math.max(1, (goalOf(h, date) || 10) - amount(S, date, h.id));
  const t = { id: h.id, date, goal: Math.round(left * 60), before: 0, start: Date.now() };
  saveTimer(t); alarm(t, h); haptic('tick');
}
export function pauseTimer(h) { const t = S.timer; if (!t) return; const next = t.start ? { ...t, before: elapsed(t), start: null } : { ...t, start: Date.now() }; saveTimer(next); alarm(next.start ? next : null, h); haptic('light'); }
export function stopTimer(h, keep = true) {
  const t = S.timer; if (!t) return;
  const min = Math.floor(Math.min(elapsed(t), t.goal) / 60 + 1e-6);
  saveTimer(null); alarm(null, h);
  if (keep && min > 0) { setAmount(h, t.date, amount(S, t.date, h.id) + min); toast(`${plain(min, 'min')} added to ${h.name}`); }
}
// Runs once a second while a timer is on, and once when the app is opened again
export function checkTimer() {
  const t = S.timer; if (!t) return;
  const h = S.habits.find(x => x.id === t.id);
  if (!h) return saveTimer(null);
  if (elapsed(t) >= t.goal) stopTimer(h);
}

// ---------- Words ----------

const one = u => /sses$/.test(u) ? u.slice(0, -2) : /[^s]s$/.test(u) ? u.slice(0, -1) : u;
export const plain = (n, unit) => `${trim0(n)} ${n === 1 ? one(unit) : unit}`;
export const aim = (h, date) => isNum(h.goal) ? plain(goalOf(h, date), h.unit) : '';
export function when(h) {
  if (h.weekly) return h.perWeek === 1 ? 'Once a week' : h.perWeek === 2 ? 'Twice a week' : `${h.perWeek} times a week`;
  if (h.alt) return 'Every other day';
  if (!h.days) return 'Every day';
  const k = h.days.join('');
  return k === '01234' ? 'Weekdays' : k === '56' ? 'Weekends' : h.days.map(d => WD[d]).join(', ');
}
// "10 min, every day"
export const sets = (h, date) => h.sets > 1 ? `${h.sets} × ${trim0(stepOf(h, date))}` : '';
export const rule = (h, date) => { const a = [aim(h, date), sets(h, date)].filter(Boolean).join(', '), w = when(h); return a ? `${a}, ${/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)/.test(w) ? w : w.toLowerCase()}` : w; };
export const label = h => S.habits.some(x => x.id !== h.id && x.name === h.name && !x.until) ? `${h.name}, ${({ am: 'morning', noon: 'afternoon', pm: 'evening' })[h.group] || 'any time'}` : h.name;
export const dayWord = n => n === 1 ? 'day' : 'days';
export const share = x => x == null ? '–' : `${num(Math.round(x * 100))}%`;
