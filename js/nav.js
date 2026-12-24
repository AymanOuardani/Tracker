// What is on screen: the tab, the chosen day, and the pages, sheets and messages on top.
import { useEffect, useState } from './vendor.js';

export const V = { tab: 'today', date: null, today: null, stack: [], toast: null, alert: null };
const subs = new Set();
export const onView = f => { subs.add(f); return () => subs.delete(f); };
export const refresh = () => subs.forEach(f => f());
let n = 0;

// kind: 'page' slides in from the right, 'sheet' comes up from the bottom, 'viewer' covers the screen
export function open(kind, view, props = {}) {
  document.activeElement?.blur?.();
  const id = ++n;
  V.stack = [...V.stack, { id, kind, view, props }];
  refresh();
  return () => close(id);
}
export function close(id) {
  const x = V.stack.find(s => s.id === id);
  if (!x || x.out) return;
  document.activeElement?.blur?.();
  x.out = true; refresh();
  setTimeout(() => { V.stack = V.stack.filter(s => s.id !== id); refresh(); }, 320);
}
export const closeTop = () => { const x = V.stack.filter(s => !s.out).at(-1); if (x) close(x.id); return !!x; };

const scrolls = {};
// Another tab opens at once. The tab already open goes back to its first screen, then to its top.
export function goTab(tab) {
  const pages = V.stack.filter(s => s.kind === 'page' && !s.out), last = pages.pop();
  if (tab === V.tab && last) { V.stack = V.stack.filter(s => !pages.includes(s)); close(last.id); return; }
  if (tab === V.tab) { scrollTo({ top: 0, behavior: 'smooth' }); return; }
  document.activeElement?.blur?.();
  scrolls[V.tab] = scrollY; V.tab = tab; V.stack = V.stack.filter(s => s.kind !== 'page'); refresh();
  scrollTo(0, scrolls[tab] || 0);
}
export function goDate(date) { V.date = date; refresh(); }

let timer = 0;
export function toast(text, label, run) {
  clearTimeout(timer);
  V.toast = { id: ++n, text, label, run }; refresh();
  timer = setTimeout(hideToast, label ? 6000 : 2600);
}
export function hideToast() {
  if (!V.toast || V.toast.out) return;
  const t = V.toast; t.out = true; refresh();
  setTimeout(() => { if (V.toast === t) { V.toast = null; refresh(); } }, 220);
}

// Resolves with the key of the button that was tapped
export function ask({ title, text, actions }) {
  return new Promise(res => {
    const a = { id: ++n, title, text, actions, pick: key => { if (a.out) return; a.out = true; refresh(); setTimeout(() => { if (V.alert === a) { V.alert = null; refresh(); } }, 200); res(key); } };
    V.alert = a; refresh();
  });
}

export function useView() {
  const [, set] = useState(0);
  useEffect(() => onView(() => set(x => x + 1)), []);
}
