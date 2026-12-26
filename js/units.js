// Numbers are stored in kg and cm. This file turns them into what the person reads, and back.
import { S } from './store.js';
import { isNum, num, round, signed } from './util.js';

const LB = 2.2046226218, IN = 2.54;
const us = () => S.settings.units === 'imperial';
export const kg = { get unit() { return us() ? 'lb' : 'kg'; }, out: v => isNum(v) ? (us() ? v * LB : v) : v, in: v => isNum(v) ? (us() ? round(v / LB, 4) : v) : v };
export const cm = { get unit() { return us() ? 'in' : 'cm'; }, out: v => isNum(v) ? (us() ? v / IN : v) : v, in: v => isNum(v) ? (us() ? round(v * IN, 3) : v) : v };

// "70.0 kg" or "154.3 lb"
export const mass = (v, dec = 1) => isNum(v) ? `${num(kg.out(v), dec)} ${kg.unit}` : '–';
export const massDiff = (v, dec = 1) => isNum(v) ? `${signed(kg.out(v), dec)} ${kg.unit}` : '–';
export const size = (v, dec = 1) => isNum(v) ? `${num(cm.out(v), dec)} ${cm.unit}` : '–';
// The same date list in the unit on screen, for charts
export const shown = (list, u) => list.map(p => ({ ...p, v: u.out(p.v) }));
export const guess = () => /^(en-US|en-LR|my)/i.test(globalThis.navigator?.language || '') ? 'imperial' : 'metric';
