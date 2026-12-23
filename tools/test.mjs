// Checks of the calculations and of file reading, with made-up data: node tools/test.mjs
import * as U from '../js/util.js';
import * as M from '../js/model.js';
import { SETTINGS } from '../js/defaults.js';
import { parseBackup } from '../js/store.js';

let ok = 0, bad = 0;
const is = (name, got, want) => {
  if (JSON.stringify(got) === JSON.stringify(want)) ok++;
  else { bad++; console.log(`FAIL ${name}\n  got  ${JSON.stringify(got)}\n  want ${JSON.stringify(want)}`); }
};
const make = (days = {}, meals = [], settings = {}) => {
  const S = { settings: { ...SETTINGS, start: '2026-01-05', ...settings }, days, sessions: {}, weeks: {}, program: [], push: { weeks: [[3, 10], [3, 11]], start: '2026-01-05' },
    meals: Object.fromEntries(meals.map((m, i) => ['m' + i, { id: 'm' + i, ...m }])), habits: [{ id: 'water', name: 'Water', group: 'all', score: true }, { id: 'read', name: 'Read', group: 'all', score: true }, { id: 'floss', name: 'Floss', group: 'pm', alt: true }, { id: 'lift', name: 'Lifting', group: 'all', weekly: true }] };
  S.byDate = M.indexMeals(S); return S;
};
const D = '2026-01-07', pts = s => [s.pts, s.max, s.none, s.logged];

// Dates and times
is('dates that exist', ['2024-02-29', '2026-12-31'].map(U.isDate), [true, true]);
is('dates that do not', ['2025-02-29', '2026-99-99', '2026-00-10', '0001-01-01', '2026-1-1', 'x', null, 20260101].map(U.isDate), Array(8).fill(false));
is('day arithmetic', [U.addDays('2024-02-28', 2), U.addDays('2026-01-01', -1), U.diffDays('2027-01-01', '2026-01-01'), U.monday('2026-01-04')], ['2024-03-01', '2025-12-31', 365, '2025-12-29']);
is('times', ['8:30', '08:30', '08:30:15', '00:00', '23:59'].map(U.toMin), [510, 510, 510, 0, 1439]);
is('times that do not exist', ['25:99', '24:00', '12:60', '8:3', '08:30x', '', null].map(U.toMin), Array(7).fill(null));
is('sleep over midnight', [U.sleepMin('23:30', '07:15'), U.sleepMin('00:10', '07:30'), U.sleepMin('25:99', '07:30')], [465, 440, null]);
is('minutes to a time', [U.fromMin(479.9999), U.fromMin(1439.9), U.fromMin(-30)], ['08:00', '00:00', '23:30']);
is('typed numbers', ['79,1', '79.1', '1 220', '1,220', '12,500', 'abc', ''].map(U.toNum), [79.1, 79.1, 1220, 1220, 12500, null, null]);

// Daily score
is('nothing recorded', pts(M.score(make(), D)), [0, 2, 4, false]);
is('nothing recorded, day still open', pts(M.score(make(), D, true)), [0, 6, 4, false]);
is('only habits', pts(M.score(make({ [D]: { h: { water: 1 } } }), D)), [1, 2, 4, true]);
is('calories without protein', pts(M.score(make({}, [{ date: D, kcal: 2000 }]), D)), [1, 3, 3, true]);
is('calories out of range count as missed', pts(M.score(make({}, [{ date: D, kcal: 900, protein: 40 }]), D)), [0, 4, 2, true]);
is('steps or Move', [{ steps: 13000 }, { steps: 100, move: 600 }, { steps: 100 }].map(d => M.goals(make({ [D]: d }), D)[0].ok), [true, true, false]);
const moved = make({ [D]: { h: { water: 1 } } }, [{ date: D, kcal: 2000, protein: 110 }, { date: '2026-01-10', kcal: 2000, protein: 110 }], { kcalLow: 2300, kcalHigh: 2500 });
moved.settings.past = [{ until: '2026-01-09', steps: 12500, move: 500, sleep: 7, lifts: 2, tennis: 2, kcalLow: 1900, kcalHigh: 2200, protein: 100 }];
is('a new target leaves past days alone', [M.hitOn(moved, 'kcal', D), M.hitOn(moved, 'kcal', '2026-01-10'), M.score(moved, D).pts], [true, false, 3]);
const h = M.setScore({ id: 'read', score: true }, false, '2026-01-09');
is('a habit leaving the score leaves past days alone', [M.counts(h, D), M.counts(h, '2026-01-09')], [true, false]);
is('several meals', [M.food(make({}, [{ date: D, kcal: 500, protein: 20.5 }, { date: D, kcal: 300 }, { date: D, protein: 10 }]), D)].map(f => [f.kcal, f.protein]), [[800, 30.5]]);

// Streaks
is('streaks', [M.runs([1, 1, 0, 1]), M.runs([1, 0, 1, 0, 0, 1], true)], [[1, 2, 0, 1], [1, 1, 2, 2, 0, 1]]);
const run = make({ '2026-01-05': { h: { water: 1, lift: 1 } }, '2026-01-06': { h: { water: 1, lift: 1 } } });
is('today does not break a streak before it is over', M.streaks(run, D).water.now, 2);
is('weekly streak', M.streaks(run, D).lift.now, 1);

// Weight
const daily = (n, f, from = '2026-01-01') => Object.fromEntries(Array.from({ length: n }, (_, i) => [U.addDays(from, i), { weight: f(i) }]));
const goal = { goalWeight: 75, planStart: '2026-01-01', planWeight: 82, planRate: .7 };
is('7-day average', M.weightStats(make(daily(10, i => 80 + i))).now, 86);
is('no forecast from a few weigh-ins', M.forecast(make(daily(5, i => 80 - i * .1), [], goal)), null);
is('no forecast when the weight is stable', M.forecast(make(daily(21, () => 80), [], goal)), null);
is('forecast pace', U.round(M.forecast(make(daily(21, i => 82 - i * .1), [], goal)).perWeek, 2), .7);
is('losing at the planned pace', M.tooFast(make(daily(21, i => 82 - i * .1), [], goal), '2026-01-21'), null);
is('losing too fast', M.tooFast(make(daily(21, i => 82 - i * .15), [], goal), '2026-01-21')?.plan, .7);
is('too fast without a plan', M.tooFast(make(daily(21, i => 82 - i * .15), [], { ...goal, planRate: 0 }), '2026-01-21')?.plan, null);
is('old weigh-ins do not warn', M.tooFast(make(daily(21, i => 82 - i * .15), [], goal), '2026-02-20'), null);
is('against the plan', [M.expected(make({}, [], goal), '2026-01-11'), M.versusPlan(make({ '2026-01-11': { weight: 80.5 } }, [], goal), '2026-01-11')], [81, -.5]);

// Reading files
const file = rows => JSON.stringify([{ app: 'tracker', format: 1 }, ...rows]), fails = t => { try { parseBackup(t); return ''; } catch (e) { return e.message; } };
is('not a backup', ['', '{}', '[]', '[{"app":"other"}]'].map(t => fails(t) !== ''), [true, true, true, true]);
is('from a newer version', fails('[{"app":"tracker","format":2}]').includes('newer version'), true);
const r = parseBackup(file([{ k: 'days', id: '2026-99-99', v: { weight: 80 } }, { k: 'days', id: D, v: { weight: 9999, steps: 'many', bed: '25:99', wake: '07:30', h: { water: 1, read: 'yes' }, extra: 1 } }, { k: 'meals', id: 'a', v: { date: '2025-02-29', kcal: 1 } }, { k: 'meals', id: 'b', v: { date: D, kcal: -5, protein: 20 } }, null, 7, { k: 'unknown', v: 1 }]));
is('a damaged backup keeps only what makes sense', [r.data.days, r.data.meals], [{ [D]: { wake: '07:30', h: { water: 1 } } }, { b: { id: 'b', date: D, name: 'Meal', protein: 20, at: 0 } }]);

console.log(`${ok} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
