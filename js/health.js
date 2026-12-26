// Apple Health, read only. A number typed by hand always wins over the one from Health.
import { S, saveSettings, setDay, upToDate } from './store.js';
import { V } from './nav.js';
import { call, native, on } from './native.js';
import { part } from './model.js';
import { addDays, isDate, isNum, round, sleepMin } from './util.js';

const NEED = { activity: ['steps', 'move'], sleep: ['sleep'], body: ['weight'] };
export const wanted = () => Object.keys(NEED).filter(p => part(S, p)).flatMap(p => NEED[p]);

export function merge(days) {
  let n = 0;
  for (const [date, v] of Object.entries(days || {})) {
    if (!isDate(date) || date > V.today) continue;
    const d = S.days[date] || {}, mine = k => d.hk?.[k] === 1, p = {}, hk = {};
    const put = (k, x) => { if (isNum(x) && x > 0 && (d[k] == null || mine(k)) && d[k] !== x) { p[k] = x; hk[k] = 1; } };
    if (part(S, 'activity')) { put('steps', Math.round(v.steps)); put('move', Math.round(v.move)); }
    if (part(S, 'body')) put('weight', isNum(v.weight) ? round(v.weight, 2) : null);
    if (part(S, 'sleep') && v.bed && v.wake && sleepMin(v.bed, v.wake) > 0 && ((d.bed == null && d.wake == null && d.sleep == null) || mine('sleep')) && (d.bed !== v.bed || d.wake !== v.wake)) { p.bed = v.bed; p.wake = v.wake; hk.sleep = 1; }
    if (Object.keys(p).length) { setDay(date, { ...p, hk }); n++; }
  }
  return n;
}

export async function readHealth(back = 3) {
  if (!native || !S.settings.health || !wanted().length) return 0;
  try { const days = await call('health.read', { from: addDays(V.today, -back), to: V.today, kinds: wanted() }); await upToDate(); return merge(days); }
  catch (e) { console.warn('Health', e.message); return 0; }
}
// Shows Apple's own permission sheet, then brings in the last month
export async function connectHealth() {
  await call('health.ask', { kinds: wanted() });
  saveSettings({ health: true });
  return readHealth(30);
}
on('active', () => readHealth()); on('health', () => readHealth(1));
