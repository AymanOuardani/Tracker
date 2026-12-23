// Reads the Excel tracker (.xlsx) and writes the app's data as an Excel file. No library: an .xlsx file is a zip of XML.
import { FOODS, HABITS, PROGRAM, PUSH, SETTINGS, TAPE } from './defaults.js';
import { addDays, dayNum, fmtDay, fromUTC, isNum, monday, norm, pad, round, toNum, utc, uid, MO } from './util.js';
import { bodyFat, expected, food, fullName, logged, score, sleepHours, weekly } from './model.js';

// ---------- Zip ----------

async function inflate(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
export async function unzip(buffer) {
  const u8 = new Uint8Array(buffer), dv = new DataView(buffer);
  let end = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65558); i--) if (dv.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error('This is not an Excel file.');
  const files = new Map(), text = new TextDecoder();
  let p = dv.getUint32(end + 16, true);
  for (let n = dv.getUint16(end + 10, true); n > 0 && dv.getUint32(p, true) === 0x02014b50; n--) {
    const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true), at = dv.getUint32(p + 42, true);
    const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
    const name = text.decode(u8.subarray(p + 46, p + 46 + nl));
    files.set(name, async () => {
      const start = at + 30 + dv.getUint16(at + 26, true) + dv.getUint16(at + 28, true), raw = u8.subarray(start, start + size);
      return method === 8 ? inflate(raw) : raw;
    });
    p += 46 + nl + xl + cl;
  }
  return {
    has: n => files.has(n),
    bytes: n => files.get(n)?.() ?? null,
    xml: async n => files.has(n) ? new DOMParser().parseFromString(text.decode(await files.get(n)()), 'application/xml') : null,
  };
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = b => { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
export function zip(entries) {
  const enc = new TextEncoder(), out = [], dir = [];
  let at = 0;
  for (const [name, body] of entries) {
    const n = enc.encode(name), b = typeof body === 'string' ? enc.encode(body) : body, crc = crc32(b);
    const h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 0x5c21, true);
    h.setUint32(14, crc, true); h.setUint32(18, b.length, true); h.setUint32(22, b.length, true); h.setUint16(26, n.length, true);
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true); c.setUint16(14, 0x5c21, true);
    c.setUint32(16, crc, true); c.setUint32(20, b.length, true); c.setUint32(24, b.length, true); c.setUint16(28, n.length, true); c.setUint32(42, at, true);
    out.push(new Uint8Array(h.buffer), n, b); dir.push(new Uint8Array(c.buffer), n);
    at += 30 + n.length + b.length;
  }
  const size = dir.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, entries.length, true); e.setUint16(10, entries.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  return [...out, ...dir, new Uint8Array(e.buffer)];
}

// ---------- Reading a workbook ----------

const colOf = ref => { let n = 0; for (const c of ref.replace(/\d+/g, '')) n = n * 26 + c.charCodeAt(0) - 64; return n; };
const letters = n => { let s = ''; while (n > 0) { s = String.fromCharCode(65 + (n - 1) % 26) + s; n = Math.floor((n - 1) / 26); } return s; };
const rels = async (z, path) => {
  const i = path.lastIndexOf('/'), x = await z.xml(`${path.slice(0, i)}/_rels/${path.slice(i + 1)}.rels`), out = {};
  for (const r of x?.getElementsByTagName('Relationship') || []) {
    const t = r.getAttribute('Target'), seg = t.startsWith('/') ? [] : path.slice(0, i).split('/');
    for (const s of t.split('/')) if (s === '..') seg.pop(); else if (s && s !== '.') seg.push(s);
    out[r.getAttribute('Id')] = { path: seg.join('/'), type: r.getAttribute('Type') || '' };
  }
  return out;
};
const textOf = node => [...node.getElementsByTagNameNS('*', 't')].filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');

async function workbook(buffer) {
  const z = await unzip(buffer), wb = await z.xml('xl/workbook.xml');
  if (!wb) throw new Error('This is not an Excel file.');
  const rel = await rels(z, 'xl/workbook.xml'), shared = [];
  for (const si of (await z.xml('xl/sharedStrings.xml'))?.getElementsByTagNameNS('*', 'si') || []) shared.push(textOf(si));
  const paths = {};
  for (const s of wb.getElementsByTagNameNS('*', 'sheet'))
    paths[s.getAttribute('name')] = rel[s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')]?.path;
  return {
    z, names: Object.keys(paths), path: n => paths[n],
    async sheet(name) {
      const x = paths[name] && await z.xml(paths[name]);
      if (!x) return null;
      const rows = [];                                   // rows[r][c], both from 1
      for (const c of x.getElementsByTagNameNS('*', 'c')) {
        const v = c.getElementsByTagNameNS('*', 'v')[0], t = c.getAttribute('t'), ref = c.getAttribute('r');
        let val = t === 'inlineStr' ? textOf(c) : v ? v.textContent : null;
        if (val == null || t === 'e') continue;
        if (t === 's') val = shared[+val] ?? '';
        else if (t === 'b') val = val === '1';
        else if (t !== 'str' && t !== 'inlineStr') val = Number(val);
        if (val === '') continue;
        const r = +/\d+/.exec(ref)[0];
        (rows[r] ??= [])[colOf(ref)] = val;
      }
      return rows;
    },
  };
}

// Excel counts days from 30 Dec 1899
const serial = n => isNum(n) && n > 30000 && n < 80000 ? fromUTC(Date.UTC(1899, 11, 30) + Math.floor(n) * 864e5) : null;
const clock = n => { if (!isNum(n) || n < 0) return null; const m = Math.round((n % 1) * 1440) % 1440; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
const mark = v => v === '✓' || v === true ? 1 : v === '✗' || v === false ? 0 : null;

const DAILY = [ // header text in the tracker -> where it goes
  [/^weight/, 'weight'], [/^steps/, 'steps'], [/^move/, 'move'], [/^bed/, 'bed'], [/^wake/, 'wake'], [/^sleep/, 'sleep'],
  [/^calories/, 'kcal'], [/^protein/, 'protein'], [/^notes?$/, 'note'],
  [/^(expected|vs plan|wk|score|date)/, null], [/^push ups plan/, null],
  [/^water/, 'h.water'], [/sugary/, 'h.soda'], [/sweet/, 'h.sweet'], [/magnesium/, 'h.mag'], [/^lift/, 'h.lift'], [/^tennis/, 'h.tennis'],
  [/^push ups/, 'h.push'], [/^apt/, 'h.apt'], [/^foaming gel am/, 'h.gelAM'], [/^spf/, 'h.spf'], [/^brush teeth am/, 'h.brushAM'],
  [/^brush teeth mid/, 'h.brushNoon'], [/^foaming gel pm/, 'h.gelPM'], [/^blemish/, 'h.blemish'], [/^moistur/, 'h.moist'],
  [/^brush teeth pm/, 'h.brushPM'],
];
const TARGETS = [
  [/^height/, 'height'], [/^start date/, 'start'], [/^goal weight/, 'goalWeight'], [/^goal waist/, 'goalWaist'], [/^goal body fat/, 'goalBF'],
  [/^steps/, 'steps'], [/^move/, 'move'], [/^sleep/, 'sleep'], [/^lifting/, 'lifts'], [/^calories.*from/, 'kcalLow'], [/^calories.*to$/, 'kcalHigh'],
  [/^protein/, 'protein'], [/^plan start date/, 'planStart'], [/^plan start weight/, 'planWeight'], [/^plan loss/, 'planRate'],
];
const sentence = s => { const t = s.replace(/\s+/g, ' ').trim(); return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase(); };

export async function readTracker(buffer, makeThumb) {
  const wb = await workbook(buffer), daily = await wb.sheet('Daily');
  const head = daily?.findIndex(r => r && r.some(v => norm(v) === 'date') && r.some(v => /^weight/.test(norm(v)))) ?? -1;
  if (head < 0) throw new Error('This Excel file has no “Daily” sheet from the tracker.');
  if (daily[head].some(v => norm(v) === 'out of')) throw new Error('This Excel file was exported from the app. To bring data back, choose a backup made in Settings, Back up.');
  const data = { days: {}, meals: {}, sessions: {}, weeks: {}, settings: {}, habits: HABITS.map(h => ({ ...h })), foods: FOODS.map(f => ({ ...f })), push: { ...PUSH } };
  const S = data, photos = [];

  // Targets
  for (const r of (await wb.sheet('Dashboard')) || []) for (let c = 1; r && c < 5; c++) {
    if (typeof r[c] !== 'string') continue;
    const key = TARGETS.find(([re]) => re.test(norm(r[c])))?.[1], v = r[5];
    if (!key || !isNum(v)) continue;
    S.settings[key] = key === 'start' || key === 'planStart' ? serial(v) : key === 'goalBF' ? round(v < 1 ? v * 100 : v, 1) : v;
  }
  if (S.settings.planStart) S.push.start = monday(S.settings.planStart);

  // Daily log
  const H = daily[head], cols = [];
  const dateCol = H.findIndex(v => norm(v) === 'date');
  H.forEach((v, c) => {
    if (typeof v !== 'string' || c === dateCol) return;
    const n = norm(v), hit = DAILY.find(([re]) => re.test(n));
    if (hit) { if (hit[1]) cols.push([c, hit[1]]); }
    else cols.push([c, 'h.x-' + n.replace(/ /g, '-'), sentence(v)]);
  });
  const extra = new Map();
  for (const row of daily.slice(head + 1)) {
    const date = row && serial(row[dateCol]);
    if (!date) continue;
    const d = {}, h = {};
    let kcal = null, protein = null;
    for (const [c, key, name] of cols) {
      const v = row[c];
      if (v == null) continue;
      if (key.startsWith('h.')) {
        const m = mark(v); if (m == null) continue;
        h[key.slice(2)] = m; if (name) extra.set(key.slice(2), name);
      }
      else if (key === 'bed' || key === 'wake') { const t = isNum(v) ? clock(v) : /^\d\d?:\d\d/.test(v) ? v.slice(0, 5).padStart(5, '0') : null; if (t) d[key] = t; }
      else if (key === 'note') d.note = String(v);
      else if (key === 'kcal') { if (mark(v) === 1) d.kcalOk = true; else if (isNum(toNum(v)) && mark(v) == null) kcal = toNum(v); }
      else if (key === 'protein') { if (mark(v) === 1) d.proteinOk = true; else if (isNum(toNum(v)) && mark(v) == null) protein = toNum(v); }
      else if (isNum(v)) d[key] = key === 'steps' || key === 'move' ? Math.round(v) : round(v, 2);
    }
    if (d.bed && d.wake) delete d.sleep;
    if (Object.keys(h).length) d.h = h;
    if (Object.keys(d).length) S.days[date] = d;
    if (kcal != null || protein != null) S.meals['xl-' + date] = { id: 'xl-' + date, date, name: 'Day total from Excel', kcal, protein, src: 'excel', at: 0 };
  }
  // Any other column of ticks becomes a habit under its own name
  for (const [id, name] of extra) S.habits.splice(S.habits.findIndex(h => h.id === 'push'), 0, { id, name, icon: /^no /i.test(name) ? 'shield-check' : 'check-circle', color: 'purple', group: 'all', score: true });
  // "One sweet at most" joined the score on the Monday after it was first filled in
  const firstSweet = Object.keys(S.days).filter(k => S.days[k].h?.sweet != null).sort()[0];
  if (firstSweet) S.habits.find(h => h.id === 'sweet').scoreSince = monday(firstSweet) === firstSweet ? firstSweet : addDays(monday(firstSweet), 7);

  await readWeeks(wb, S);
  await readLifts(wb, S);
  await readMeals(wb, S, photos, makeThumb);
  return { data, photos };
}

async function readWeeks(wb, S) {
  const w = await wb.sheet('Weekly'), hr = w?.findIndex(r => r && r.some(v => norm(v) === 'monday')) ?? -1;
  if (hr < 0) return;
  const H = w[hr].map(norm), dc = H.findIndex(v => v === 'monday');
  for (const r of w.slice(hr + 1)) {
    const mon = r && serial(r[dc]); if (!mon) continue;
    const o = {};
    H.forEach((h, c) => {
      const t = TAPE.find(x => h === x.id || h === x.id + ' navel');
      if (t && isNum(r[c])) o[t.id] = r[c];
      if (/^every 4/.test(h) && mark(r[c]) === 1) o.photo = true;
      if (h === 'notes' && typeof r[c] === 'string') o.note = r[c];
    });
    if (Object.keys(o).some(k => k !== 'note') || (o.note && !/photo week/i.test(o.note))) S.weeks[mon] = o;
  }
}

async function readLifts(wb, S) {
  const L = await wb.sheet('Lifts'); if (!L) return;
  const program = []; let cur = null;
  for (const r of L) {
    if (!r) continue;
    const a = r[2], m = typeof a === 'string' && /^day\s*(\d+)\s*·?\s*(\w+)?/i.exec(a);
    if (m) {
      const wd = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].indexOf((m[2] || '').toLowerCase());
      cur = { id: 'd' + m[1], name: 'Day ' + m[1], weekday: wd < 0 ? null : wd, ex: [], dates: [] };
      r.forEach((v, c) => { const d = c > 6 && serial(v); if (d) cur.dates.push([c, d]); });
      program.push(cur); continue;
    }
    if (!cur || typeof a !== 'string' || a.length > 60 || !(r[3] || r[4])) continue;
    let unit = String(r[4] || 'kg');
    // rows that once held a bodyweight move keep "reps" as unit; a machine or dumbbell move is in kg
    if (/reps/i.test(unit) && /curl|press|deck|pulldown|row|raise|squat|pull/i.test(a)) unit = 'kg';
    const target = String(r[3] ?? '').replace(/^(\d+)$/, `$1 ${unit}`).replace('3 × max−2', '3 × 10');
    const ex = { id: `${cur.id}-${norm(a).replace(/ /g, '-')}`, name: a.trim(), target, unit };
    cur.ex.push(ex);
    for (const [c, date] of cur.dates) {
      const v = r[c], reps = r[c + 1];
      if (!isNum(v)) continue;
      const key = `${date}|${cur.id}`;
      (S.sessions[key] ??= { date, day: cur.id, ex: {} }).ex[ex.id] = isNum(reps) ? { v, r: reps } : { v };
    }
  }
  if (program.length) S.program = program.map(({ dates, ...d }) => d);
  else S.program = PROGRAM;
}

async function readMeals(wb, S, photos, makeThumb) {
  const M = await wb.sheet('Meals'); if (!M) return;
  const path = wb.path('Meals'), draw = Object.values(await rels(wb.z, path)).find(r => /\/drawing$/.test(r.type));
  if (!draw) return;
  const x = await wb.z.xml(draw.path), rel = await rels(wb.z, draw.path);
  if (!x) return;
  const start = S.settings.start || Object.keys(S.days).sort()[0] || '2026-01-01', year = +start.slice(0, 4), tag = (n, t) => n.getElementsByTagNameNS('*', t)[0];
  const shots = [];
  for (const a of [...x.documentElement.children]) {
    const from = tag(a, 'from'), blip = tag(a, 'blip'); if (!from || !blip) continue;
    const id = blip.getAttribute('r:embed') || blip.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed');
    shots.push({ c: +tag(from, 'col').textContent + 1, r: +tag(from, 'row').textContent + 1, file: rel[id]?.path });
  }
  let n = 0;
  for (const s of shots) {
    const bytes = s.file && await wb.z.bytes(s.file); if (!bytes) continue;
    const text = String(M[s.r + 1]?.[s.c] ?? M[s.r]?.[s.c] ?? 'Meal').split('\n');
    let date = '';
    for (let r = s.r; r > 0; r--) {
      const h = M[r]?.[2], m = typeof h === 'string' && !h.includes('\n') && /(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/.exec(h);
      if (m) {
        const mo = MO.indexOf(m[2]) + 1, d = `${mo < +start.slice(5, 7) - 2 ? year + 1 : year}-${pad(mo)}-${pad(+m[1])}`;
        date = /before/i.test(h) ? '' : d; break;
      }
    }
    const full = bytes.slice().buffer, type = /png$/i.test(s.file) ? 'image/png' : 'image/jpeg', id = 'xl-p' + (++n);
    photos.push({ id, type, full, thumb: makeThumb ? await makeThumb(full, type).catch(() => null) : null });
    S.meals['xl-m' + n] = { id: 'xl-m' + n, date, name: text[0].trim(), note: text.slice(1).join(' ').trim() || undefined, photo: id, src: 'excel', at: n };
  }
  // Give the everyday foods the photos already taken of them
  const pick = (re, note) => Object.values(S.meals).find(m => m.photo && re.test(m.name) && (!note || note.test(m.note || '')))?.photo;
  const set = (id, p) => { const f = S.foods.find(x => x.id === id); if (f && p) f.photo = p; };
  set('cappuccino', pick(/^cappuccino/i)); set('sandwich-cheese', pick(/^chicken sandwich/i, /cheese/i));
  set('sandwich', pick(/^chicken sandwich/i, /850/) || pick(/^chicken sandwich/i)); set('shakshuka', pick(/shakshuka/i));
}

// ---------- Writing an Excel file ----------

const esc = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const DATE = 2, DEC1 = 3, INT = 4, TIME = 5, PCT = 6;
const toSerial = date => Math.round((utc(date) - Date.UTC(1899, 11, 30)) / 864e5);
const D = d => ({ v: toSerial(d), s: DATE }), T = t => t ? { v: (+t.slice(0, 2) * 60 + +t.slice(3)) / 1440, s: TIME } : null;
const N = (v, s = INT) => isNum(v) ? { v, s } : null;

function sheetXML(rows, widths) {
  const body = rows.map((r, i) => `<row r="${i + 1}">${r.map((c, j) => {
    const ref = letters(j + 1) + (i + 1);
    if (c == null || c === '') return '';
    if (typeof c === 'object') return `<c r="${ref}" s="${c.s}"><v>${c.v}</v></c>`;
    return `<c r="${ref}" t="inlineStr"${i ? '' : ' s="1"'}><is><t xml:space="preserve">${esc(c)}</t></is></c>`;
  }).join('')}</row>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${body}</sheetData></worksheet>`;
}

export function writeWorkbook(S, today) {
  const M = v => v === 1 ? '✓' : v === 0 ? '✗' : '';
  const dates = [...new Set([...Object.keys(S.days), ...[...S.byDate.keys()].filter(Boolean)])].sort();
  const daily = [['Date', 'Weight kg', 'Expected kg', 'Steps', 'Move kcal', 'Bed time', 'Wake time', 'Sleep h', 'Calories kcal', 'Protein g',
    ...S.habits.map(fullName), 'Score', 'Out of', 'Notes']];
  for (const k of dates) {
    const d = S.days[k] || {}, f = food(S, k), s = score(S, k, k === today);
    daily.push([D(k), N(d.weight, DEC1), N(expected(S, k), DEC1), N(d.steps), N(d.move), T(d.bed), T(d.wake), N(sleepHours(d), DEC1),
      f.kcal != null ? N(f.kcal) : d.kcalOk ? '✓' : '', f.protein != null ? N(f.protein) : d.proteinOk ? '✓' : '',
      ...S.habits.map(h => M(d.h?.[h.id])), logged(S, k) ? N(s.pts) : '', logged(S, k) ? N(s.max) : '', d.note || '']);
  }
  const weeks = [['Week', 'Monday', 'Avg weight kg', 'Change kg', ...TAPE.map(t => t.name + ' cm'), 'Body fat (Navy)', 'Avg steps', 'Avg calories', 'Avg protein g', 'Lifting', 'Tennis', 'Goals reached', 'Notes'],
    ...weekly(S, today).map(w => [N(w.no), D(w.mon), N(w.weight, DEC1), N(w.dWeight, DEC1), ...TAPE.map(t => N(w.m[t.id], DEC1)), w.bf != null ? { v: w.bf / 100, s: PCT } : null,
      N(w.steps), N(w.kcal), N(w.protein), N(w.lifts), N(w.tennis), w.habits != null ? { v: w.habits, s: PCT } : null, w.m.note || ''])];
  const ex = new Map(S.program.flatMap(d => d.ex.map(e => [e.id, { ...e, day: d.name }])));
  const lifts = [['Date', 'Day', 'Exercise', 'Target', 'Value', 'Unit', 'Reps of last set']];
  for (const s of Object.values(S.sessions).sort((a, b) => a.date < b.date ? -1 : 1)) for (const [id, x] of Object.entries(s.ex)) {
    const e = ex.get(id) || { name: x.n || id, target: '', unit: '', day: s.day };
    lifts.push([D(s.date), e.day, e.name, e.target, N(x.v, DEC1), e.unit, N(x.r)]);
  }
  const meals = [['Date', 'Time', 'Meal', 'Calories kcal', 'Protein g', 'Note'],
    ...Object.values(S.meals).sort((a, b) => (a.date + (a.time || '')) < (b.date + (b.time || '')) ? -1 : 1)
      .map(m => [m.date ? D(m.date) : '', T(m.time), m.name, N(m.kcal), N(m.protein), m.note || ''])];
  const t = S.settings, targets = [['Target', 'Value'], ...[['Height cm', t.height], ['Goal weight kg', t.goalWeight], ['Goal waist cm', t.goalWaist], ['Goal body fat %', t.goalBF],
    ['Steps a day', t.steps], ['Move kcal', t.move], ['Sleep h', t.sleep], ['Lifting a week', t.lifts], ['Tennis a week', t.tennis], ['Calories from', t.kcalLow], ['Calories to', t.kcalHigh],
    ['Protein g', t.protein], ['Plan start weight kg', t.planWeight], ['Plan loss kg a week', t.planRate]].map(([a, v]) => [a, isNum(v) ? { v, s: 0 } : ''])];

  const sheets = [['Daily', daily, [13, ...Array(9).fill(11), ...S.habits.map(() => 13), 8, 8, 40]], ['Weekly', weeks, [7, 13, ...Array(18).fill(12), 40]],
    ['Lifts', lifts, [13, 9, 28, 16, 9, 8, 16]], ['Meals', meals, [13, 8, 34, 13, 11, 44]], ['Targets', targets, [24, 12]]];
  const ns = 'http://schemas.openxmlformats.org', head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const files = [
    ['[Content_Types].xml', `${head}<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${head}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${head}<workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets>${sheets.map(([n], i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${head}<Relationships xmlns="${ns}/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId99" Type="${ns}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${head}<styleSheet xmlns="${ns}/spreadsheetml/2006/main"><numFmts count="4"><numFmt numFmtId="164" formatCode="ddd\\ d\\ mmm\\ yyyy"/><numFmt numFmtId="165" formatCode="0.0"/><numFmt numFmtId="166" formatCode="#,##0"/><numFmt numFmtId="167" formatCode="hh:mm"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>${[164, 165, 166, 167, 9].map(f => `<xf numFmtId="${f}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...sheets.map(([, rows, widths], i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXML(rows, widths)]),
  ];
  return new Blob(zip(files), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
