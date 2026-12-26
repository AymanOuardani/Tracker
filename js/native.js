// The iPhone around the app. In the app, Swift answers these calls; in a browser they are simply not there.
const port = globalThis.webkit?.messageHandlers?.habity;
export const native = !!port;

export async function call(fn, args = {}) {
  if (!port) throw new Error('Only in the iPhone app');
  const r = await port.postMessage({ fn, args });
  if (r && r.error) throw Object.assign(new Error(r.error), { code: r.code });
  return r?.value;
}
// For things that may fail quietly: a missing vibration never stops a tick
export const tell = (fn, args) => { if (port) call(fn, args).catch(e => console.warn(fn, e.message)); };

// Swift speaks back through these: active, changed, open, health
const ears = new Map();
export const on = (name, f) => { ears.set(name, [...(ears.get(name) || []), f]); };
globalThis.habity = { event(name, detail) { for (const f of ears.get(name) || []) f(detail); return true; } };

let feel = true;
export const setHaptics = v => { feel = v; };
// tick: a light tap · done: a goal reached · warn: something stopped
export const haptic = kind => { if (feel) tell('haptic', { kind }); };
