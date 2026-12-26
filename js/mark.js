// The app's mark: a howling wolf that is the letter H. Drawn for this app, on a 1024 grid.
import { html, useState } from './vendor.js';
export const WOLF = 'M232 872V560C232 484 200 440 190 372C184 330 190 288 200 250L216 188C220 172 240 169 249 183L294 254L276 112C274 94 296 85 307 99L392 208C430 216 462 234 486 260L590 236C606 232 617 249 607 262L512 384C484 420 466 458 464 506H612C632 506 648 490 648 470V436C648 318 696 212 796 134C810 123 830 136 824 154C800 224 832 290 832 384V872H728C694 872 666 844 666 810V734C666 674 630 640 574 640H412V810C412 844 384 872 350 872Z';
export const EYE = 'M352 262L424 280C410 306 362 302 352 262Z';
export const BOX = { x: 184, y: 84, w: 652, h: 792 };
const D = WOLF + EYE, VIEW = `${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}`;

export const Mark = ({ s = 40, cls = '' }) => html`<svg class=${'mark ' + cls} width=${s * BOX.w / BOX.h} height=${s} viewBox=${VIEW} aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d=${D} /></svg>`;

let n = 0;
// The wolf of the day. It starts grey, and every goal reached fills one more band of it, from the feet up, in its own colour.
// parts: [{ id, color, on }]
export function Wolf({ parts, s = 150, cls = '' }) {
  const [id] = useState(() => 'wolf' + ++n), h = BOX.h / Math.max(1, parts.length);
  let k = 0;
  return html`<svg class=${'wolf ' + cls} width=${s * BOX.w / BOX.h} height=${s} viewBox=${VIEW} aria-hidden="true">
    <clipPath id=${id}><path clip-rule="evenodd" d=${D} /></clipPath>
    <g clip-path=${`url(#${id})`}><rect class="base" x=${BOX.x} y=${BOX.y} width=${BOX.w} height=${BOX.h} />
      ${parts.map(p => { const at = p.on ? ++k : 0; return html`<rect key=${p.id} class=${'band c-' + p.color} x=${BOX.x} y=${BOX.y + BOX.h} width=${BOX.w} height=${h + 1} style=${{ transform: `translateY(${-at * h}px)` }} />`; })}</g></svg>`;
}
