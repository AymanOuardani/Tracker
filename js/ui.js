// The building blocks every screen uses.
import { html, useEffect, useLayoutEffect, useRef, useState } from './vendor.js';
import { ICONS, LINES } from './icons.js';
import { cachedURL, photoURL } from './store.js';
import { clamp, num, toNum, isNum, round, WD, weekday } from './util.js';

// Lines (chevrons, plus, check) are strokes on a 24 grid, the rest are filled shapes on a 256 grid
export const Icon = ({ n, s = 22, c }) => LINES[n]
  ? html`<svg class=${'i l' + (c ? ' c-' + c : '')} width=${s} height=${s} viewBox="0 0 24 24" aria-hidden="true"><path d=${LINES[n]} /></svg>`
  : html`<svg class=${'i' + (c ? ' c-' + c : '')} width=${s} height=${s} viewBox="0 0 256 256" aria-hidden="true"><path d=${ICONS[n] || ICONS['check-circle']} /></svg>`;

export const Tick = ({ on }) => html`<span class=${'tick' + (on ? ' on' : '')} aria-hidden="true"><${Icon} n="check" s=${15} /></span>`;
// White symbol on a coloured square, as in the iPhone's Settings
export const Ico = ({ n, c }) => html`<span class=${'ico c-' + c} aria-hidden="true"><${Icon} n=${n} s=${19} /></span>`;

const soft = c => `color-mix(in srgb, ${c} var(--tint), transparent)`;
export function Ring({ size, w, value, color = 'var(--accent)' }) {
  const r = (size - w) / 2, c = 2 * Math.PI * r, v = clamp(value || 0, 0, 1), m = size / 2;
  return html`<svg class="ring" width=${size} height=${size} viewBox=${`0 0 ${size} ${size}`} aria-hidden="true">
    <circle cx=${m} cy=${m} r=${r} stroke-width=${w} style=${{ stroke: soft(color) }} />
    <circle class="p" cx=${m} cy=${m} r=${r} stroke-width=${w} stroke-dasharray=${c} stroke-dashoffset=${c * (1 - v)} style=${{ stroke: color, opacity: v > 0 ? 1 : 0 }} />
  </svg>`;
}

// The big ring on Today. Past the end it goes round again on top of itself, with a shadow under its tip.
export function BigRing({ size, w, value = 0, color, band }) {
  const r = (size - w) / 2, c = 2 * Math.PI * r, m = size / 2, over = value > 1, part = over ? Math.min(value - 1, .94) : clamp(value, 0, 1), zone = band && (band[1] - band[0]) * c;
  return html`<svg class="ring" width=${size} height=${size} viewBox=${`0 0 ${size} ${size}`} aria-hidden="true">
    <defs><mask id="lane"><circle cx=${m} cy=${m} r=${r} stroke="#fff" stroke-width=${w} style="stroke-linecap:butt" /></mask><filter id="soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.4" /></filter></defs>
    <circle cx=${m} cy=${m} r=${r} stroke-width=${w} style=${{ stroke: over ? color : soft(color), transition: 'stroke .4s' }} />
    ${band && !over && html`<circle cx=${m} cy=${m} r=${r} stroke-width=${w} stroke-dasharray=${`${zone} ${c}`} stroke-dashoffset=${-band[0] * c} style=${{ stroke: soft(color), strokeLinecap: 'butt' }} />`}
    <g mask="url(#lane)"><g class="shade2" style=${{ transform: `rotate(${part * 360}deg)`, opacity: over ? 1 : 0 }}><ellipse cx=${m + 3} cy=${m - r} rx=${w / 2} ry=${w / 2 - .5} fill="#000" opacity=".62" filter="url(#soft)" /></g></g>
    <circle class="p" cx=${m} cy=${m} r=${r} stroke-width=${w} stroke-dasharray=${c} stroke-dashoffset=${c * (1 - part)} style=${{ stroke: color, opacity: part > 0 ? 1 : 0 }} />
  </svg>`;
}

export function Meter({ value, max, band }) {
  return html`<div class="track">
    ${band && html`<u style=${{ left: band[0] / max * 100 + '%', width: (band[1] - band[0]) / max * 100 + '%' }} />`}
    <i style=${{ width: clamp((value || 0) / max, 0, 1) * 100 + '%' }} /></div>`;
}

const GO = html`<svg class="go18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="var(--go)" /><path d="M7.4 5.2 11.1 9 7.4 12.8" fill="none" stroke="var(--gomark)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" /></svg>`;
const ADD = html`<svg class="go18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="var(--accent)" /><path d="M9 5.2v7.6M5.2 9h7.6" fill="none" stroke="var(--on)" stroke-width="1.9" stroke-linecap="round" /></svg>`;
// A square card with one number: name, a short line, the number, and what follows. A plus instead of the arrow means there is nothing yet.
export const Tile = ({ name, c, line, v, unit, add, cls = '', onClick, children }) => html`<button class=${`tile c-${c} ${cls}`} type="button" onClick=${onClick}>
  <span class="k"><span>${name}</span>${add ? ADD : GO}</span>${line && html`<span class="f">${line}</span>`}
  <span class=${'v' + (v == null ? ' none' : '')}>${v == null ? '–' : v}${v != null && unit && html`<small class="u">${unit}</small>`}</span>${children}</button>`;

// The last seven days, small, as bars or as a line of points. days: [{ date, v }], letters below.
export function Seven({ days, line, today }) {
  const v = days.map(d => d.v).filter(isNum), hi = Math.max(...v, 0), lo = Math.min(...v), H = 45, room = H - 6, k = hi - lo || 1;
  const y = x => line ? hi === lo ? 20 : 6 + (x - lo) / k * (room - 10) : x / (hi || 1) * room, pts = days.map((d, i) => isNum(d.v) && [(i + .5) * 100 / 7, H - y(d.v)]).filter(Boolean);
  return html`<span class="seven" aria-hidden="true">${line && pts.length > 1 && html`<svg viewBox="0 0 100 45" preserveAspectRatio="none"><polyline vector-effect="non-scaling-stroke" points=${pts.map(p => p.map(n => n.toFixed(1)).join()).join(' ')} /></svg>`}
    ${days.map(d => html`<span class=${d.date === today ? 'now' : ''}>${isNum(d.v) && html`<i class=${line ? 'dot' : ''} style=${line ? { bottom: 15 + y(d.v) + 'px' } : { height: Math.max(3, y(d.v)) + 'px' }} />`}${WD[weekday(d.date)][0]}</span>`)}</span>`;
}

// A short message with one thing to do, like the tips on iPhone
export const Tip = ({ icon, c, title, text, label, run, hide, hideLabel }) => html`<div class=${'card tip' + (text ? '' : ' one')}><${Icon} n=${icon} c=${c} s=${text ? 26 : 22} />
  <div class="tx"><b>${title}</b>${text && html`<p>${text}</p><button class="link" type="button" onClick=${run}>${label}</button>`}</div>
  ${!text && html`<button class="small" type="button" onClick=${run}>${label}</button>`}<button class="x" type="button" aria-label=${hideLabel} onClick=${hide}><${Icon} n="x" s=${14} /></button></div>`;

export function Pic({ id, size = 'thumbs', cls = '', icon = 'fork-knife', s = 24 }) {
  const [url, set] = useState(() => id ? cachedURL(id, size) : null);
  useEffect(() => {
    let live = true;
    set(id ? cachedURL(id, size) : null);
    if (id) photoURL(id, size).then(u => live && set(u));
    return () => { live = false; };
  }, [id, size]);
  return html`<div class=${'ph ' + cls} style=${url ? { backgroundImage: `url("${url}")` } : null}>${url ? null : html`<${Icon} n=${icon} s=${s} />`}</div>`;
}
export const foodIcon = name => /cappuc|coffee|caf|latte|\btea|atay|espresso/i.test(name) ? 'coffee' : /\beggs?\b|oeuf|omelet/i.test(name) ? 'egg'
  : /whey|shake|milk|lait|juice|water|lben/i.test(name) ? 'pint-glass' : /cake|gateau|pastr|chocol|biscuit|cookie|bar\b/i.test(name) ? 'cookie' : /salad|vegetab|fruit|banana|apple/i.test(name) ? 'carrot' : 'fork-knife';

// options: [[key, text, spoken name]]
export const Seg = ({ value, options, onPick, label }) => html`<div class="seg" role="group" aria-label=${label} style=${{ '--n': options.length, '--i': Math.max(0, options.findIndex(o => o[0] === value)) }}>
  ${options.map(([k, t, say]) => html`<button type="button" aria-pressed=${k === value} aria-label=${say} onClick=${() => onPick(k)}>${t}</button>`)}</div>`;

export const Switch = ({ on, onChange, label }) => html`<input class="sw" type="checkbox" role="switch" checked=${on} aria-label=${label} onChange=${e => onChange(e.currentTarget.checked)} />`;

// A number typed with the phone's keypad, with a comma or a point. Saved when the field is left.
export function NumIn({ value, onSave, dec = 0, fix, placeholder = '–', id, label, live, cls = 'in', min, max }) {
  const show = v => { if (!isNum(v)) return ''; let d = fix ? dec : 0; while (d < dec && round(v, d) !== round(v, dec)) d++; return num(v, d); };
  const [text, set] = useState(null);
  const read = t => { const v = toNum(t); return v == null ? null : clamp(round(v, dec), min ?? -1e9, max ?? 1e9); };
  return html`<input id=${id} class=${cls} type="text" inputmode=${dec ? 'decimal' : 'numeric'} autocomplete="off" enterkeyhint="done" aria-label=${label} placeholder=${placeholder}
    value=${text ?? show(value)} onFocus=${e => { const t = e.currentTarget, was = show(value); set(was); requestAnimationFrame(() => t.value === was && t.setSelectionRange(0, 99)); }}
    onInput=${e => { set(e.currentTarget.value); live?.(read(e.currentTarget.value)); }}
    onBlur=${e => { const v = read(e.currentTarget.value); set(null); if (v !== (value ?? null)) onSave?.(v); }}
    onKeyDown=${e => e.key === 'Enter' && e.currentTarget.blur()} />`;
}

// Big number with minus and plus, for the entries made every day
export function Dial({ value, onChange, step, dec = 0, unit, label, min = 0, max = 1e6 }) {
  const move = s => onChange(clamp(round((value ?? 0) + s, 2), min, max));
  return html`<div class="dial"><div class="n">
    <${Hold} label=${'Less ' + label} run=${() => move(-step)}><${Icon} n="minus" /><//>
    <label><${NumIn} cls="" value=${value} dec=${dec} fix live=${onChange} onSave=${onChange} label=${label} min=${min} max=${max} /><span>${unit}</span></label>
    <${Hold} label=${'More ' + label} run=${() => move(step)}><${Icon} n="plus" /><//>
  </div></div>`;
}

// Repeats while held down
export function Hold({ run, label, children }) {
  const t = useRef(0), f = useRef(run); f.current = run;
  const stop = () => { clearTimeout(t.current); clearInterval(t.current); };
  useEffect(() => stop, []);
  return html`<button type="button" aria-label=${label} onClick=${() => f.current()} onPointerDown=${() => { stop(); t.current = setTimeout(() => { t.current = setInterval(() => f.current(), 90); }, 420); }}
    onPointerUp=${stop} onPointerLeave=${stop} onPointerCancel=${stop} onContextMenu=${e => e.preventDefault()}>${children}</button>`;
}

export function Bar({ title, left, right }) {
  const [on, set] = useState(scrollY > 26);
  useEffect(() => { const f = () => set(scrollY > 26); f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, []);
  return html`<div class=${'bar' + (on ? ' on' : '')}><div class="in">${left}<span class="ttl" aria-hidden="true">${title}</span><span class="grow" />${right}</div></div>`;
}
export const Head = ({ title, sub }) => html`<div class="head"><h1>${title}</h1>${sub && html`<p class="sub">${sub}</p>`}</div>`;

const settle = e => { if (e.target === e.currentTarget) e.currentTarget.style.animation = 'none'; };

const pull = k => { const r = document.documentElement; r.classList.toggle('pulling', k != null); if (k == null) r.style.removeProperty('--pull'); else r.style.setProperty('--pull', k); };

// Slides in from the right, under the tab bar. A swipe from the left edge goes back.
// pick: what a tap on the title opens · turn: changes when the page shows something else, which starts at its top
export function Page({ title, close, right, children, head, pick, turn }) {
  const ref = useRef(), d = useRef(null), [on, set] = useState(false);
  useLayoutEffect(() => { const el = ref.current; el.style.setProperty('--was', -el.scrollTop + 'px'); el.scrollTop = 0; }, [turn]);
  const down = e => { if (e.clientX < 26 && e.pointerType !== 'mouse') d.current = { x: e.clientX, y: e.clientY, t: e.timeStamp }; };
  const move = e => {
    const s = d.current; if (!s) return;
    const dx = e.clientX - s.x;
    if (!s.go) { if (Math.abs(e.clientY - s.y) > 14) { d.current = null; return; } if (dx < 8) return; s.go = true; ref.current.classList.add('drag'); }
    s.dx = Math.max(0, dx); ref.current.style.transform = `translateX(${s.dx}px)`; pull(s.dx / innerWidth);
  };
  const up = e => {
    const s = d.current; d.current = null; if (!s?.go) return;
    ref.current.classList.remove('drag'); pull(null);
    const fast = s.dx / Math.max(1, e.timeStamp - s.t) > .5;
    ref.current.style.transform = '';
    if (s.dx > innerWidth * .36 || fast) close();
  };
  return html`<section class="page" ref=${ref} role="dialog" aria-label=${title} onAnimationEnd=${settle} onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up}
      onScroll=${e => set(e.currentTarget.scrollTop > (head ? 30 : 4))}>
    <div class=${'bar' + (on ? ' on' : '') + (head ? '' : ' still')}><div class="in"><button class="round" type="button" aria-label="Back" onClick=${close}><${Icon} n="caret-left" s=${21} /></button><span class="ttl" aria-live=${pick ? 'polite' : null}>${pick ? html`<button type="button" aria-haspopup="dialog" onClick=${pick}>${title}${GO}</button>` : title}</span><span class="grow" />${right}</div></div>
    <div class="in-page">${head && html`<h1>${head}</h1>`}${children}</div></section>`;
}

// Comes up from the bottom; drag the top down to close it
export function Sheet({ title, close, done, doneLabel = 'Save', off, tall, children }) {
  const ref = useRef(), d = useRef(null);
  const down = e => { if (e.target.closest('button')) return; d.current = { y: e.clientY, t: e.timeStamp, dy: 0 }; e.currentTarget.setPointerCapture(e.pointerId); ref.current.classList.add('drag'); };
  const move = e => { const s = d.current; if (!s) return; s.dy = Math.max(0, e.clientY - s.y); ref.current.style.transform = `translateY(${s.dy}px)`; };
  const up = e => {
    const s = d.current; d.current = null; if (!s) return;
    ref.current.classList.remove('drag'); ref.current.style.transform = '';
    if (s.dy > 110 || (s.dy > 24 && s.dy / Math.max(1, e.timeStamp - s.t) > .55)) close();
  };
  return html`<section class=${'sheet' + (tall ? ' tall' : '')} ref=${ref} role="dialog" aria-modal="true" aria-label=${title} onAnimationEnd=${settle}>
    <header onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up}>
      <button class="round" type="button" aria-label="Close" onClick=${close}><${Icon} n="x" s=${18} /></button><h2>${title}</h2>
      ${done ? html`<button class="round go" type="button" aria-label=${doneLabel} disabled=${off} onClick=${done}><${Icon} n="check" /></button>` : html`<span style="width:44px" />`}
    </header><div class="body">${children}</div></section>`;
}

// A list row that slides left to show Delete. Pulled most of the way, it deletes at once.
export function Swipe({ onDelete, children }) {
  const ref = useRef(), d = useRef(null), last = useRef(0), [shown, show] = useState(false), W = 82;
  const at = x => ref.current.style.setProperty('--x', x + 'px'), shut = () => { show(false); at(0); };
  useEffect(() => { if (!shown) return; const f = e => { if (!ref.current?.contains(e.target)) shut(); }; addEventListener('pointerdown', f); return () => removeEventListener('pointerdown', f); }, [shown]);
  const down = e => { d.current = { x: e.clientX, y: e.clientY, from: shown ? -W : 0 }; };
  const move = e => {
    const s = d.current; if (!s) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.go) { if (Math.abs(dy) > 9 || (dx > 9 && !shown)) { d.current = null; return; } if (Math.abs(dx) < 9) return; s.go = true; ref.current.classList.add('drag'); try { ref.current.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ } }
    s.v = Math.min(0, s.from + dx); s.far = s.v < -ref.current.clientWidth * .55; at(s.v); ref.current.classList.toggle('far', s.far);
  };
  const up = e => {
    const s = d.current; d.current = null; if (!s?.go) return;
    last.current = Date.now(); ref.current.classList.remove('drag');
    if (s.far && e.type === 'pointerup') { at(-ref.current.clientWidth); setTimeout(onDelete, 190); return; }
    ref.current.classList.remove('far'); const stay = s.v < -W / 2; show(stay); at(stay ? -W : 0);
  };
  const tap = e => { if (e.target.closest('.bin')) return; if (shown || Date.now() - last.current < 400) { e.stopPropagation(); e.preventDefault(); if (Date.now() - last.current >= 400) shut(); } };
  return html`<div class="swipe" ref=${ref} onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up} onClickCapture=${tap}>
    <button class="bin" type="button" tabindex="-1" aria-hidden="true" onClick=${onDelete}><span><${Icon} n="trash" s=${22} /></span></button><div class="over">${children}</div></div>`;
}

// A number that counts to its new value
export function Count({ value, dec = 0 }) {
  const ref = useRef(), last = useRef(value);
  useLayoutEffect(() => {
    const el = ref.current, a = last.current, b = value, put = v => { el.textContent = num(round(v, dec), dec); };
    last.current = b;
    if (a === b || matchMedia('(prefers-reduced-motion: reduce)').matches) { put(b); return; }
    let id, t0; const step = t => { t0 ??= t; const k = Math.min(1, (t - t0) / 650); put(a + (b - a) * (1 - (1 - k) ** 3)); if (k < 1) id = requestAnimationFrame(step); };
    put(a); id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [value, dec]);
  return html`<span ref=${ref} />`;
}

export const Empty = ({ title, children }) => html`<div class="card empty"><b>${title}</b>${children}</div>`;
export const H2 = ({ children, side }) => html`<div class="h2"><h2>${children}</h2>${side}</div>`;
export const GH = ({ children }) => html`<h2 class="gh">${children}</h2>`;
export const Chev = () => html`<span class="chev"><${Icon} n="caret-right" s=${15} /></span>`;

// Small line of the last few values, for lists
export function Spark({ values, w = 58, h = 26 }) {
  const v = values.filter(isNum); if (v.length < 2) return null;
  const a = Math.min(...v), b = Math.max(...v), k = b - a || 1;
  const p = v.map((x, i) => [2 + i * (w - 7) / (v.length - 1), 3 + (1 - (x - a) / k) * (h - 6)]);
  return html`<svg class="spark" width=${w} height=${h} aria-hidden="true"><polyline points=${p.map(q => q.map(n => n.toFixed(1)).join()).join(' ')} fill="none" stroke="var(--g)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".55" />
    <circle cx=${p.at(-1)[0]} cy=${p.at(-1)[1]} r="3" fill="var(--g)" /></svg>`;
}

export function useWidth() {
  const ref = useRef(), [w, set] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current, f = () => set(el.clientWidth); f();
    const ro = new ResizeObserver(f); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}
