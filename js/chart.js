// One chart for everything: dates along the bottom, values on the right. Touch or drag to read a day.
import { html, useEffect, useState } from './vendor.js';
import { useWidth } from './ui.js';
import { addDays, clamp, diffDays, fmtDay, fmtRange, fmtShort, isNum, MO, num, WD, weekday } from './util.js';

function nice(lo, hi, n) {
  const raw = (hi - lo) / n || 1, p = 10 ** Math.floor(Math.log10(raw)), f = raw / p;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  const a = Math.floor(lo / step + 1e-9) * step, b = Math.ceil(hi / step - 1e-9) * step, t = [];
  for (let v = a; v <= b + step / 1e6; v += step) t.push(+v.toFixed(6));
  return { a, b, t };
}


function xLabels(from, n, slot) {
  const out = [];
  if (n <= 8) { for (let i = 0; i < n; i++) out.push([i, WD[weekday(addDays(from, i))]]); return out; }
  if (n <= 200) {
    const k = Math.max(1, Math.ceil(48 / (slot * 7)));                       // room for "14 Dec"
    let i = (7 - weekday(from)) % 7;
    for (; i < n; i += 7 * k) if ((i + .5) * slot > 17 && (n - i) * slot > 14) out.push([i, fmtShort(addDays(from, i))]);
    return out;
  }
  const k = Math.ceil(34 / (slot * 30));
  for (let i = 0; i < n; i++) { const d = addDays(from, i); if (d.endsWith('-01') && (+d.slice(5, 7) - 1) % k === 0 && (n - i) * slot > 20) out.push([i, MO[+d.slice(5, 7) - 1]]); }
  return out;
}

// lines: [{ name, color, pts: [{date, v}], dash, dots, quiet }]   bars: { name, color, pts: [{date, v, dim, span}] }
// refs: [{ v, label }]   band: { a, b, label }
export function Chart({ from, to, height = 200, lines = [], bars, refs = [], band, zero, dec = 0, unit = '', label }) {
  const [ref, w] = useWidth(), [sel, pick] = useState(null);
  useEffect(() => {
    if (sel == null) return;
    const off = e => { if (!ref.current?.contains(e.target)) pick(null); };
    addEventListener('pointerdown', off); return () => removeEventListener('pointerdown', off);
  }, [sel]);
  useEffect(() => pick(null), [from, to]);

  const n = diffDays(to, from) + 1, top = 20, bottom = 22, right = 38, H = height, base = H - bottom, W = Math.max(0, w - right), slot = W / n;
  const inside = p => p.date >= from && p.date <= to && isNum(p.v);
  const L = lines.map(l => ({ ...l, pts: l.pts.filter(inside) })), B = bars ? bars.pts.filter(p => addDays(p.date, (p.span || 1) - 1) >= from && p.date <= to && isNum(p.v)) : [];
  const vals = [...L.flatMap(l => l.pts.map(p => p.v)), ...B.map(p => p.v), ...refs.map(r => r.v), ...(band ? [band.a, band.b] : [])];
  if (!w || !vals.some(isNum)) return html`<div class="chart" ref=${ref} style=${{ height: H + 'px' }}>${w ? html`<p class="empty">Nothing logged in this period</p>` : null}</div>`;

  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (zero || bars) lo = 0; else { const m = Math.max((hi - lo) * .08, .2); lo -= m; hi += m; }
  const ax = nice(lo, hi, H < 170 ? 3 : 4);
  if (!bars && !zero) { ax.a = Math.max(ax.a, lo); ax.b = Math.min(ax.b, hi); }
  const X = d => (diffDays(d, from) + .5) * slot, Y = v => base - (v - ax.a) / (ax.b - ax.a || 1) * (base - top);
  const ticks = ax.t.filter(t => t >= ax.a - 1e-9 && t <= ax.b + 1e-9), big = Math.max(...ticks) >= 10000;
  const short = v => big ? (v ? num(v / 1000, v % 1000 ? 1 : 0) + 'K' : '0') : num(v, Number.isInteger(v) ? 0 : 1);

  // What a touch can land on
  const days = [...new Set([...B.map(p => p.date), ...L.filter(l => !l.quiet).flatMap(l => l.pts.map(p => p.date))])].sort();
  const mid = d => { const b = B.find(p => p.date === d); return b?.span ? X(b.date) + (b.span - 1) / 2 * slot : X(d); };
  const touch = e => {
    const x = e.clientX - ref.current.getBoundingClientRect().left;
    let best = null; for (const d of days) if (best == null || Math.abs(mid(d) - x) < Math.abs(mid(best) - x)) best = d;
    pick(best);
  };
  const say = v => num(v, dec) + (unit ? ' ' + unit : '');
  const rows = sel == null ? [] : [...B.filter(p => p.date === sel).map(p => ({ name: p.span ? 'Average a day' : bars.name, color: bars.color, v: p.v })),
    ...L.map(l => ({ name: l.name, color: l.color, v: l.pts.find(p => p.date === sel)?.v })).filter(r => isNum(r.v))];
  const span = sel && B.find(p => p.date === sel)?.span;
  const bw = p => clamp(slot * (p.span || 1) * .64, 2, 24);
  const bar = p => {
    const b = bw(p), cx = mid(p.date), x = cx - b / 2, y = Math.min(Y(p.v), base - 1), r = Math.min(4, b / 2, base - y);
    return `M${x} ${base}V${y + r}q0 ${-r} ${r} ${-r}h${b - 2 * r}q${r} 0 ${r} ${r}V${base}Z`;
  };
  const path = pts => pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.date).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('');

  return html`<div class="chart" ref=${ref}>
    <svg height=${H} viewBox=${`0 0 ${w} ${H}`} role="img" aria-label=${label} onPointerDown=${e => { touch(e); e.currentTarget.setPointerCapture?.(e.pointerId); }} onPointerMove=${e => (e.buttons || e.pointerType === 'mouse') && touch(e)}
      onPointerLeave=${e => e.pointerType === 'mouse' && pick(null)}>
      ${band && html`<rect x="0" y=${Y(band.b)} width=${W} height=${Y(band.a) - Y(band.b)} fill="var(--fill3)" />`}
      ${ticks.map(t => html`<g><line x1="0" x2=${W} y1=${Y(t)} y2=${Y(t)} stroke="var(--grid)" stroke-width="1" /><text x=${W + 7} y=${Y(t) + 4}>${short(t)}</text></g>`)}
      ${xLabels(from, n, slot).map(([i, t]) => html`<line x1=${(i + .5) * slot} x2=${(i + .5) * slot} y1=${top} y2=${base} stroke="var(--grid)" stroke-width="1" stroke-dasharray="2 3" /><text x=${(i + .5) * slot} y=${H - 5} text-anchor="middle">${t}</text>`)}
      ${B.map(p => html`<path d=${bar(p)} fill=${bars.color} opacity=${sel === p.date ? 1 : p.dim ? .38 : sel ? .8 : 1} />`)}
      ${refs.map(r => html`<line x1="0" x2=${W} y1=${Y(r.v)} y2=${Y(r.v)} stroke="var(--t2)" stroke-width="1.5" stroke-dasharray="6 4" />`)}
      ${sel && html`<line x1=${mid(sel)} x2=${mid(sel)} y1=${top - 6} y2=${base} stroke="var(--t3)" stroke-width="1" />`}
      ${L.map(l => html`<g>
        ${l.dots ? l.pts.map(p => html`<circle cx=${X(p.date)} cy=${Y(p.v)} r=${n > 100 ? 1.6 : 2.6} fill=${l.color} opacity=".5" />`)
          : html`<path d=${path(l.pts)} fill="none" stroke=${l.color} stroke-width=${l.dash ? 1.5 : 2.5} stroke-linejoin="round" stroke-linecap="round" stroke-dasharray=${l.dash ? '6 5' : null} />`}
        ${l.marks && l.pts.map(p => html`<circle cx=${X(p.date)} cy=${Y(p.v)} r="4" fill=${l.color} stroke="var(--card)" stroke-width="2" />`)}
        ${!l.dash && !l.dots && !l.marks && l.pts.length > 0 && html`<circle cx=${X(l.pts.at(-1).date)} cy=${Y(l.pts.at(-1).v)} r="5" fill=${l.color} stroke="var(--card)" stroke-width="2" />`}
      </g>`)}
      ${sel && L.filter(l => !l.dash).map(l => { const p = l.pts.find(q => q.date === sel); return p && html`<circle cx=${X(sel)} cy=${Y(p.v)} r="5" fill=${l.color} stroke="var(--t1)" stroke-width="2" />`; })}
      ${refs.filter(r => r.label).map(r => html`<text class="ref" x="2" y=${Y(r.v) - 6}>${r.label}</text>`)}
    </svg>
    ${sel && html`<div class="callout" style=${{ left: clamp(mid(sel), 62, Math.max(62, w - 66)) + 'px' }}>${span ? fmtRange(sel, addDays(sel, span - 1)) : fmtDay(sel)}
      ${rows.map(r => html`<div><i style=${{ background: r.color }} /><b>${say(r.v)}</b> ${rows.length > 1 ? r.name : ''}</div>`)}</div>`}
  </div>`;
}

export const Legend = ({ items }) => html`<div class="legend">${items.map(([kind, color, text]) => html`<span>
  ${kind === 'dot' ? html`<i style=${{ width: '7px', height: '7px', borderRadius: '4px', background: color, opacity: .6 }} />`
    : kind === 'box' ? html`<i style=${{ width: '10px', height: '10px', borderRadius: '3px', background: color }} />`
    : kind === 'band' ? html`<i style=${{ width: '16px', height: '10px', borderRadius: '2px', background: color }} />`
    : html`<i style=${{ width: '16px', height: 0, borderTop: `2.5px ${kind === 'dash' ? 'dashed' : 'solid'} ${color}` }} />`}${text}</span>`)}</div>`;
