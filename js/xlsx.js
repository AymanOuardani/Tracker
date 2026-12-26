// Exports the diary as an Excel workbook, written here without any library.
import { TAPE } from './defaults.js';
import { amount, dayOff, expected, food, logged, part, score, sleepHours, weekly } from './model.js';
import { isNum, utc } from './util.js';
import { cm, kg } from './units.js';

const letters = n => { let s = ''; while (n > 0) { s = String.fromCharCode(65 + (n - 1) % 26) + s; n = Math.floor((n - 1) / 26); } return s; };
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
  const M = v => v === 1 ? '✓' : v === 0 ? '✗' : '', on = id => part(S, id), K = kg.unit, C = cm.unit;
  const dates = [...new Set([...Object.keys(S.days), ...[...S.byDate.keys()].filter(Boolean)])].sort();
  const cols = [on('body') && ['Weight ' + K, d => N(kg.out(d.weight), DEC1)], on('body') && ['Plan ' + K, (d, k) => N(kg.out(expected(S, k)), DEC1)], on('activity') && ['Steps', d => N(d.steps)], on('activity') && ['Active kcal', d => N(d.move)],
    on('sleep') && ['Bed time', d => T(d.bed)], on('sleep') && ['Wake time', d => T(d.wake)], on('sleep') && ['Sleep h', d => N(sleepHours(d), DEC1)], on('food') && ['Calories kcal', (d, k) => { const f = food(S, k); return f.kcal != null ? N(f.kcal) : d.kcalOk ? '✓' : ''; }], on('food') && ['Protein g', (d, k) => { const f = food(S, k); return f.protein != null ? N(f.protein) : d.proteinOk ? '✓' : ''; }],
    ...S.habits.map(h => [isNum(h.goal) ? `${h.name}, ${h.unit}` : h.name, (d, k) => isNum(h.goal) && d.q?.[h.id] != null ? N(amount(S, k, h.id), Number.isInteger(d.q[h.id]) ? INT : DEC1) : M(d.h?.[h.id])])].filter(Boolean);
  const daily = [['Date', ...cols.map(c => c[0]), 'Done', 'Out of', 'Notes']];
  for (const k of dates) {
    const d = S.days[k] || {}, s = score(S, k, k === today), is = logged(S, k);
    daily.push([D(k), ...cols.map(c => c[1](d, k)), dayOff(S, k) ? 'Day off' : is ? N(s.pts) : '', is && !dayOff(S, k) ? N(s.max) : '', d.note || '']);
  }
  const weeks = [['Monday', 'Goals reached', 'Full days', ...(on('body') ? ['Avg weight ' + K, ...TAPE.map(t => `${t.name} ${C}`), 'Body fat (Navy)'] : []), ...(on('activity') ? ['Avg steps'] : []), ...(on('sleep') ? ['Avg sleep h'] : []), ...(on('food') ? ['Avg calories', 'Avg protein g'] : []), ...(on('training') ? ['Workouts'] : []), 'Notes'],
    ...weekly(S, today).map(w => [D(w.mon), w.habits != null ? { v: w.habits, s: PCT } : null, N(w.full), ...(on('body') ? [N(kg.out(w.weight), DEC1), ...TAPE.map(t => N(cm.out(w.m[t.id]), DEC1)), w.bf != null ? { v: w.bf / 100, s: PCT } : null] : []),
      ...(on('activity') ? [N(w.steps)] : []), ...(on('sleep') ? [N(w.sleep, DEC1)] : []), ...(on('food') ? [N(w.kcal), N(w.protein)] : []), ...(on('training') ? [N(w.workouts)] : []), w.m.note || ''])];
  const ex = new Map(S.program.flatMap(d => d.ex.map(e => [e.id, { ...e, day: d.name }])));
  const lifts = [['Date', 'Day', 'Exercise', 'Target', 'Value', 'Unit', 'Reps of last set']];
  for (const s of Object.values(S.sessions).sort((a, b) => a.date < b.date ? -1 : 1)) for (const [id, x] of Object.entries(s.ex)) {
    const e = ex.get(id) || { name: x.n || id, target: '', unit: '', day: '' }, w = e.unit === 'kg';
    lifts.push([D(s.date), e.day, e.name, e.target, N(w ? kg.out(x.v) : x.v, DEC1), w ? K : e.unit, N(x.r)]);
  }
  const meals = [['Date', 'Time', 'Meal', 'Calories kcal', 'Protein g', 'Note'],
    ...Object.values(S.meals).sort((a, b) => (a.date + (a.time || '')) < (b.date + (b.time || '')) ? -1 : 1).map(m => [m.date ? D(m.date) : '', T(m.time), m.name, N(m.kcal), N(m.protein), m.note || ''])];
  const sheets = [['Daily', daily, [15, ...cols.map(() => 13), 8, 8, 40]], ['Weekly', weeks, [15, ...Array(weeks[0].length - 2).fill(13), 40]]];
  if (lifts.length > 1) sheets.push(['Workouts', lifts, [15, 12, 28, 16, 9, 8, 16]]);
  if (meals.length > 1) sheets.push(['Meals', meals, [15, 8, 34, 13, 11, 44]]);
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
