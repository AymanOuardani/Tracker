// Dates, numbers and text. Dates are local 'YYYY-MM-DD' strings everywhere.

export const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const WDL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MOL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December'];

export const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// A day that exists, in this century: 30 February or the year 1 in a damaged file is refused
export const isDate = s => typeof s === 'string' && /^20\d\d-\d\d-\d\d$/.test(s) && Number.isFinite(utc(s)) && fromUTC(utc(s)) === s;

const parts = s => s.split('-').map(Number);
export const utc = s => { const [y, m, d] = parts(s); return Date.UTC(y, m - 1, d); };
export const fromUTC = t => new Date(t).toISOString().slice(0, 10);
export const addDays = (s, n) => fromUTC(utc(s) + n * 864e5);
export const diffDays = (a, b) => Math.round((utc(a) - utc(b)) / 864e5);
export const weekday = s => (new Date(utc(s)).getUTCDay() + 6) % 7;        // Monday = 0
export const monday = s => addDays(s, -weekday(s));

export const dayNum = s => parts(s)[2];
export const fmtShort = s => `${parts(s)[2]} ${MO[parts(s)[1] - 1]}`;                       // 23 Dec
export const fmtDay = s => `${WD[weekday(s)]} ${fmtShort(s)}`;                               // Wed 23 Dec
export const fmtLong = s => `${WDL[weekday(s)]} ${parts(s)[2]} ${MOL[parts(s)[1] - 1]}`;     // Wednesday 23 December
export const fmtMonth = s => `${MOL[parts(s)[1] - 1]} ${parts(s)[0]}`;
export const fmtRange = (a, b) => parts(a)[1] === parts(b)[1] && parts(a)[0] === parts(b)[0]
  ? `${parts(a)[2]}–${fmtShort(b)}` : `${fmtShort(a)} – ${fmtShort(b)}`;
export function relDay(s, today) {
  const n = diffDays(today, s);
  return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : fmtDay(s);
}

// The day changes a few hours after midnight, so an evening routine ticked at 00:30 still counts for that evening.
export const todayISO = (dayStart = 0, now = Date.now()) => iso(new Date(now - dayStart * 36e5));
export const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

// Half away from zero, like Excel; the tiny term absorbs binary noise (79.4499999 is 79.45)
export const round = (x, d = 0) => { const p = 10 ** d; return Math.sign(x) * Math.round(Math.abs(x) * p + 1e-7) / p || 0; };
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const sum = a => a.reduce((s, x) => s + x, 0);
export const mean = a => a.length ? sum(a) / a.length : null;
export const isNum = x => typeof x === 'number' && Number.isFinite(x);

export function num(x, dec = 0) {
  if (!isNum(x)) return '–';
  const [i, f] = Math.abs(round(x, dec)).toFixed(dec).split('.');
  return (round(x, dec) < 0 ? '−' : '') + i.replace(/\B(?=(\d{3})+$)/g, ',') + (f ? '.' + f : '');
}
export const trim0 = x => isNum(x) ? num(x, Number.isInteger(x) ? 0 : round(x, 1) === x ? 1 : 2) : '–';
export const signed = (x, dec = 1) => !isNum(x) ? '–' : round(x, dec) === 0 ? num(0, dec) : (x > 0 ? '+' : '') + num(x, dec);

// Accepts "79.1", "79,1", "1 220" and "1,220"
export function toNum(v) {
  if (isNum(v)) return v;
  let s = String(v ?? '').replace(/[\s\u00a0\u202f']/g, '').replace('−', '-');
  if (!s) return null;
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s) && !/^-?\d{1,2},\d{3}$/.test(s)) s = s.replace(/,/g, '');
  else if (/^-?\d{1,2},\d{3}$/.test(s)) s = s.replace(',', '');
  else s = s.replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export const toMin = hm => { const m = /^([01]?\d|2[0-3]):([0-5]\d)(:[0-5]\d(\.\d+)?)?$/.exec(hm || ''); return m ? +m[1] * 60 + +m[2] : null; };
export const fromMin = m => { const x = ((Math.round(m) % 1440) + 1440) % 1440; return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`; };
export const sleepMin = (bed, wake) => {
  const a = toMin(bed), b = toMin(wake);
  return a == null || b == null ? null : (b - a + 1440) % 1440;
};
export const durText = min => {
  const m = Math.round(min), h = Math.floor(m / 60);
  return `${h} h${m % 60 ? ' ' + pad(m % 60) : ''}`;
};

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, ' ').trim();
