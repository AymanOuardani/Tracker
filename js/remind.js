// Reminders and the widget: worked out here from the diary, carried out by the iPhone.
import { S, onSaved, upToDate } from './store.js';
import { V, ask } from './nav.js';
import { call, native, on, tell } from './native.js';
import { FILL } from './colors.js';
import { active, amount, counts, countWeek, dayOff, done, due, full, goalOf, goals, inOrder, score, stepOf, streaks, ver, weeklyGoal } from './model.js';
import { addDays, iso, monday, nowHM, toMin } from './util.js';
import { aim } from './act.js';

const AHEAD = 14, MOST = 60;                              // days, and reminders: iOS keeps 64 at most

// A time before the day changes belongs to the night after: 00:30 on Saturday's list is Sunday, 00:30
const stamp = (date, time) => `${toMin(time) < S.settings.dayStart * 60 ? addDays(date, 1) : date}T${time}`;

// Real, dated reminders. One that is already ticked is not in the list, so it never rings.
export function plan(S, today, now, streak = {}) {
  const out = [];
  for (let i = 0; i < AHEAD; i++) {
    const d = addDays(today, i); if (dayOff(S, d)) continue;
    for (const h of S.habits) {
      if (!h.remind || done(S, d, h.id) || !active(h, d) || !(ver(h, d).weekly ? countWeek(S, h.id, monday(d)) < weeklyGoal(h) : due(h, d))) continue;
      const run = i === 0 && !h.weekly && streak[h.id]?.now > 2 ? `${streak[h.id].now} days in a row so far.` : '', q = amount(S, d, h.id), g = goalOf(h, d);
      for (const t of h.remind) out.push({ id: `${h.id}|${d}|${t}`, at: stamp(d, t), title: h.name, body: [g != null && (q ? `${q} of ${aim(h, d)}.` : `Goal: ${aim(h, d)}.`), run || h.sub].filter(Boolean).join(' ') || 'Ready when you are.', habit: h.id, date: d, tick: g == null });
    }
    if (S.settings.evening && S.habits.some(h => active(h, d))) {
      const left = i ? 0 : goals(S, d).filter(g => g.habit && !g.ok).length;
      if (i || left) out.push({ id: `evening|${d}`, at: stamp(d, S.settings.evening), title: 'How was your day?', body: i ? 'Take a minute to tick what you did.' : 'Some of today’s habits are still open.', date: d });
    }
  }
  return out.filter(x => x.at > now).sort((a, b) => a.at < b.at ? -1 : 1).slice(0, MOST);
}

// What the widget shows: today and the days ahead, so it goes on for two weeks without the app being opened
export function widget(S, today) {
  return { dayStart: S.settings.dayStart, days: Array.from({ length: AHEAD }, (_, i) => {
    const date = addDays(today, i), list = goals(S, date), more = inOrder(S.habits.filter(h => active(h, date) && ver(h, date).weekly && !counts(S, h, date)));
    const item = (h, g) => ({ id: h.id, name: h.name, icon: h.icon, color: FILL[h.color], ok: g ? g.ok : done(S, date, h.id), habit: true, ...(goalOf(h, date) != null && { q: amount(S, date, h.id), goal: goalOf(h, date), step: stepOf(h, date) }), ...(!g && { extra: true }) });
    return { date, off: dayOff(S, date), full: full(score(S, date, true)), items: [...list.map(g => g.habit ? item(S.habits.find(h => h.id === g.id), g) : { id: g.id, name: g.name, icon: g.icon, color: FILL[g.color], ok: g.ok, habit: false }), ...more.map(h => item(h))] };
  }) };
}

let timer = 0;
export function sync() {
  if (!native) return;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    await upToDate();
    if (!S.ready || S.fresh) { tell('notify.set', { list: [] }); tell('widget.set', { json: '' }); return; }
    const today = V.today, now = `${iso(new Date())}T${nowHM()}`;
    tell('notify.set', { list: plan(S, today, now, streaks(S, today)) });
    tell('widget.set', { json: JSON.stringify(widget(S, today)) });
  }, 400);
}
onSaved(sync); on('active', sync);

// Asked when the first reminder is set, never at the start
export async function allowReminders() {
  if (!native) return false;
  const s = await call('notify.status');
  if (s === 'granted') return true;
  if (s === 'ask') { const ok = await call('notify.ask'); sync(); return ok; }
  if (await ask({ title: 'Notifications are off', text: 'Your reminders are saved, but iPhone does not show them until you allow notifications for this app.', actions: [['go', 'Open Settings', 'go'], ['no', 'Not now']] }) === 'go') tell('open.settings');
  return false;
}
