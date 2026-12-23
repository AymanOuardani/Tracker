// The building blocks every screen uses.
import { html, useEffect, useLayoutEffect, useRef, useState } from './vendor.js';
import { ICONS } from './icons.js';
import { cachedURL, photoURL } from './store.js';
import { clamp, num, toNum, isNum, round } from './util.js';

export const Icon = ({ n, s = 22, c }) => html`<svg class=${'i' + (c ? ' c-' + c : '')} width=${s} height=${s} viewBox="0 0 256 256" aria-hidden="true"><path d=${ICONS[n] || ICONS['check-circle']} /></svg>`;

export const Tick = ({ on }) => html`<span class=${'tick' + (on ? ' on' : '')} aria-hidden="true"><${Icon} n="check" s=${17} /></span>`;

export function Ring({ size, w, value, color = 'var(--green)', band, track = 'var(--card3)' }) {
  const r = (size - w) / 2, c = 2 * Math.PI * r, v = clamp(value || 0, 0, 1), m = size / 2;
  return html`<svg class="ring" width=${size} height=${size} viewBox=${`0 0 ${size} ${size}`} aria-hidden="true">
    <circle cx=${m} cy=${m} r=${r} stroke=${track} stroke-width=${w} />
    ${band && html`<circle cx=${m} cy=${m} r=${r} stroke="var(--band2)" stroke-width=${w} style="stroke-linecap:butt"
      stroke-dasharray=${`${(band[1] - band[0]) * c} ${c}`} stroke-dashoffset=${-band[0] * c} />`}
    <circle class="p" cx=${m} cy=${m} r=${r} stroke=${color} stroke-width=${w} stroke-dasharray=${c} stroke-dashoffset=${c * (1 - v)} style=${{ opacity: v > 0 ? 1 : 0 }} />
  </svg>`;
}

// The big ring on Today. Past the end it goes round again on top of itself, with a shadow under its tip.
export function BigRing({ size, w, value = 0, color, band }) {
  const r = (size - w) / 2, c = 2 * Math.PI * r, m = size / 2, over = value > 1, part = over ? Math.min(value - 1, .92) : clamp(value, 0, 1);
  return html`<svg class="ring" width=${size} height=${size} viewBox=${`0 0 ${size} ${size}`} aria-hidden="true">
    <defs><linearGradient id="lap" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style=${{ stopColor: color }} /><stop offset="1" style=${{ stopColor: `color-mix(in srgb, ${color} 74%, #fff)` }} /></linearGradient>
      <mask id="lane"><circle cx=${m} cy=${m} r=${r} stroke="#fff" stroke-width=${w} /></mask><filter id="soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.6" /></filter></defs>
    <circle cx=${m} cy=${m} r=${r} stroke-width=${w} style=${{ stroke: over ? `color-mix(in srgb, ${color} 42%, var(--card))` : 'var(--card3)', transition: 'stroke .5s' }} />
    ${band && !over && html`<circle cx=${m} cy=${m} r=${r} stroke="var(--band2)" stroke-width=${w} style="stroke-linecap:butt"
      stroke-dasharray=${`${(band[1] - band[0]) * c} ${c}`} stroke-dashoffset=${-band[0] * c} />`}
    ${over && html`<g mask="url(#lane)"><g class="tip" style=${{ transform: `rotate(${part * 360}deg)` }}><ellipse cx=${m + 3.5} cy=${m - r} rx=${w / 2 + 1} ry=${w / 2} filter="url(#soft)" /></g></g>`}
    <circle class="p" cx=${m} cy=${m} r=${r} stroke="url(#lap)" stroke-width=${w} stroke-dasharray=${c} stroke-dashoffset=${c * (1 - part)} style=${{ opacity: part > 0 ? 1 : 0 }} />
  </svg>`;
}

export function Meter({ value, max, color, band }) {
  return html`<div class="track" style=${{ color }}>
    ${band && html`<u style=${{ left: band[0] / max * 100 + '%', width: (band[1] - band[0]) / max * 100 + '%' }} />`}
    <i style=${{ width: clamp((value || 0) / max, 0, 1) * 100 + '%' }} /></div>`;
}

export const Dots = ({ n, of, label }) => html`<div class="dots" role="img" aria-label=${label || `${n} of ${of}`}>
  ${Array.from({ length: of }, (_, i) => html`<i class=${i < n ? 'on' : ''} />`)}</div>`;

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

export const Seg = ({ value, options, onPick, label }) => html`<div class="seg" role="group" aria-label=${label}>
  ${options.map(([k, t]) => html`<button type="button" aria-pressed=${k === value} onClick=${() => onPick(k)}>${t}</button>`)}</div>`;

export const Switch = ({ on, onChange, label }) => html`<input class="sw" type="checkbox" role="switch" checked=${on} aria-label=${label} onChange=${e => onChange(e.currentTarget.checked)} />`;

// A number typed with the phone's keypad, with a comma or a point. Saved when the field is left.
export function NumIn({ value, onSave, dec = 0, fix, placeholder = '–', id, label, live, cls = 'in', min, max }) {
  const show = v => { if (!isNum(v)) return ''; let d = fix ? dec : 0; while (d < dec && round(v, d) !== round(v, dec)) d++; return num(v, d); };
  const [text, set] = useState(null);
  const read = t => { const v = toNum(t); return v == null ? null : clamp(round(v, dec), min ?? -1e9, max ?? 1e9); };
  return html`<input id=${id} class=${cls} type="text" inputmode=${dec ? 'decimal' : 'numeric'} autocomplete="off" enterkeyhint="done" aria-label=${label} placeholder=${placeholder}
    value=${text ?? show(value)} onFocus=${e => { set(show(value)); const t = e.currentTarget; requestAnimationFrame(() => t.setSelectionRange(0, 99)); }}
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
  const [on, set] = useState(scrollY > 40);
  useEffect(() => { const f = () => set(scrollY > 40); f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, []);
  return html`<div class=${'bar' + (on ? ' on' : '')}><div class="in">${left}<span class="ttl" aria-hidden="true">${title}</span><span class="grow" />${right}</div></div>`;
}

const settle = e => { if (e.target === e.currentTarget) e.currentTarget.style.animation = 'none'; };

// Slides over the tabs. A swipe from the left edge goes back.
export function Page({ title, close, right, children, head }) {
  const ref = useRef(), d = useRef(null), [on, set] = useState(false);
  const down = e => { if (e.clientX < 26 && e.pointerType !== 'mouse') d.current = { x: e.clientX, y: e.clientY, t: e.timeStamp }; };
  const move = e => {
    const s = d.current; if (!s) return;
    const dx = e.clientX - s.x;
    if (!s.go) { if (Math.abs(e.clientY - s.y) > 14) { d.current = null; return; } if (dx < 8) return; s.go = true; ref.current.classList.add('drag'); }
    s.dx = Math.max(0, dx); ref.current.style.transform = `translateX(${s.dx}px)`;
  };
  const up = e => {
    const s = d.current; d.current = null; if (!s?.go) return;
    ref.current.classList.remove('drag');
    const fast = s.dx / Math.max(1, e.timeStamp - s.t) > .5;
    ref.current.style.transform = '';
    if (s.dx > innerWidth * .36 || fast) close();
  };
  return html`<section class="page" ref=${ref} role="dialog" aria-label=${title} onAnimationEnd=${settle} onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up}
      onScroll=${e => set(e.currentTarget.scrollTop > 6)}>
    <div class=${'bar' + (on ? ' on' : '')}><div class="in"><button class="round" type="button" aria-label="Back" onClick=${close}><${Icon} n="caret-left" /></button><span class="ttl">${title}</span><span class="grow" />${right}</div></div>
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
      <button class="round" type="button" aria-label="Close" onClick=${close}><${Icon} n="x" s=${20} /></button><h2>${title}</h2>
      ${done ? html`<button class="round go" type="button" aria-label=${doneLabel} disabled=${off} onClick=${done}><${Icon} n="check" /></button>` : html`<span style="width:44px" />`}
    </header><div class="body">${children}</div></section>`;
}

export const Empty = ({ title, children }) => html`<div class="card empty"><b>${title}</b>${children}</div>`;
export const H2 = ({ children, side }) => html`<div class="h2"><h2>${children}</h2>${side}</div>`;
export const Chev = () => html`<span class="chev"><${Icon} n="caret-right" s=${16} /></span>`;

// Small line of the last few values, for the tiles
export function Spark({ values, w = 58, h = 26, color }) {
  const v = values.filter(isNum); if (v.length < 2) return null;
  const a = Math.min(...v), b = Math.max(...v), k = b - a || 1;
  const p = v.map((x, i) => [2 + i * (w - 7) / (v.length - 1), 3 + (1 - (x - a) / k) * (h - 6)]);
  return html`<svg class="spark" width=${w} height=${h} aria-hidden="true"><polyline points=${p.map(q => q.map(n => n.toFixed(1)).join()).join(' ')} fill="none" stroke=${color} stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".55" />
    <circle cx=${p.at(-1)[0]} cy=${p.at(-1)[1]} r="3" fill=${color} /></svg>`;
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
