// The calculations, checked against numbers worked out by hand
const checker = name => { let n = 0; const bad = []; return { ok(v, what) { n++; if (!v) { bad.push(what); console.log('  ✗', what); } }, is(a, b, what) { this.ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + JSON.stringify(a) + ' should be ' + JSON.stringify(b)); }, end() { console.log(name + ': ' + (n - bad.length) + ' of ' + n + ' passed'); if (bad.length) process.exitCode = 1; } }; };
globalThis.location ??= { href: '' };
const M = await import('../js/model.js'), U = await import('../js/util.js'), { SETTINGS, FOODS } = await import('../js/defaults.js');
const t = checker('model'), add = U.addDays, T = '2027-03-10';                        // a Wednesday
const make = (o = {}) => { const S = { settings: { ...SETTINGS, parts: { ...SETTINGS.parts, ...o.parts }, ...o.settings }, habits: o.habits || [], foods: FOODS, program: o.program || [], days: o.days || {}, meals: o.meals || {}, sessions: o.sessions || {}, weeks: o.weeks || {} }; S.byDate = M.indexMeals(S); return S; };
const H = (id, o = {}) => ({ id, name: id, icon: 'drop', color: 'blue', group: 'all', score: true, since: '2027-02-01', ...o });
const tick = (id, dates) => Object.fromEntries(dates.map(d => [d, { h: { [id]: 1 } }])), back = (...n) => n.map(i => add(T, -i));

// --- when a habit is due
const wk = H('a', { days: [0, 2, 4] });
t.is([0, 1, 2, 3, 4, 5, 6].map(i => M.due(wk, add('2027-03-08', i))), [true, false, true, false, true, false, false], 'chosen days');
t.is(M.due(H('a', { since: '2027-03-11' }), T), false, 'not due before it began'); t.is(M.due(H('a', { until: T }), T), false, 'archived today: gone today'); t.is(M.due(H('a', { until: T }), add(T, -1)), true, 'archived today: still there yesterday');
t.is(M.active(H('a', { pause: [['2027-02-10', '2027-02-20']] }), '2027-02-15'), false, 'between archiving and bringing back'); t.is(M.active(H('a', { pause: [['2027-02-10', '2027-02-20']] }), '2027-02-20'), true, 'back on the day it returns');

// --- goals that grow
const grow = H('p', { goal: 20, unit: 'reps', grow: { by: 2, to: 30, from: '2027-02-01' } });
t.is(['2027-02-01', '2027-02-07', '2027-02-08', '2027-03-01', '2027-03-08', '2027-03-15', '2027-06-01'].map(d => M.goalOf(grow, d)), [20, 20, 22, 28, 30, 30, 30], 'growing goal'); t.is(M.goalOf(grow, '2027-01-01'), 20, 'before it starts to grow');
t.is(M.goalOf(H('p', { goal: 10, unit: 'x', grow: { by: 5, to: 5, from: '2027-02-01' } }), '2027-03-01'), 10, 'a limit under the goal never lowers it');

// --- changing the rules keeps the past
const old = H('r', { goal: 10, unit: 'pages' }), now = M.revise(old, { ...old, goal: 20 }, T);
t.is([M.goalOf(now, add(T, -1)), M.goalOf(now, T)], [10, 20], 'a new goal counts from today'); t.is(M.revise(now, { ...now, goal: 10 }, T).was, undefined, 'changed back on the same day leaves nothing'); t.is(M.revise(now, { ...now, goal: 30 }, T).was.length, 1, 'two changes on one day are one');
const later = M.revise(now, { ...now, goal: 25 }, add(T, 5)); t.is(['2027-03-09', T, add(T, 4), add(T, 5)].map(d => M.goalOf(later, d)), [10, 20, 20, 25], 'two changes on two days');
t.is(M.revise(H('n', { since: T }), H('n', { since: T, goal: 5, unit: 'x' }), T).was, undefined, 'a habit made today has no past');
const sched = M.revise(H('s'), H('s', { days: [0] }), T); t.is([M.due(sched, add(T, -1)), M.due(sched, T)], [true, false], 'a new schedule counts from today');

// --- streaks
const st = (h, days, o = {}) => { const x = M.streaks(make({ habits: [h], days, ...o }), T)[h.id]; return [x.now, x.best]; };
t.is(st(H('a'), tick('a', back(3, 2, 1, 0))), [4, 4], 'four days with today'); t.is(st(H('a'), tick('a', back(3, 2, 1))), [3, 3], 'today still open keeps yesterday’s'); t.is(st(H('a'), tick('a', back(5, 4, 3, 1))), [1, 3], 'a miss starts over'); t.is(st(H('a'), {}), [0, 0], 'nothing yet');
t.is(st(wk, tick('a', ['2027-03-01', '2027-03-03', '2027-03-05', '2027-03-08'])), [4, 4], 'days it is not due do not break it'); t.is(st(wk, tick('a', ['2027-03-01', '2027-03-05', '2027-03-08'])), [2, 2], 'a missed due day does');
t.is(st(H('a', { alt: true }), tick('a', back(6, 4, 2, 0))), [4, 4], 'every other day'); t.is(st(H('a', { alt: true }), tick('a', back(6, 3, 1))), [2, 2], 'two days off break it');
t.is(st(H('a'), { ...tick('a', back(4, 3, 0)), [add(T, -2)]: { off: 1 }, [add(T, -1)]: { off: 1 } }), [3, 3], 'days off hold the streak'); t.is(st(H('a'), { ...tick('a', back(2, 0)), [add(T, -1)]: { off: 1, h: { a: 1 } } }), [3, 3], 'a tick on a day off still counts');
t.is(st(H('a', { since: add(T, -1) }), tick('a', back(3, 2, 1, 0))), [4, 4], 'days ticked before it began count'); t.is(st(H('a', { until: add(T, -1) }), tick('a', back(4, 3, 2))), [3, 3], 'archived with its streak');
const W = H('g', { weekly: true, perWeek: 2 }); t.is(st(W, tick('g', ['2027-02-22', '2027-02-24', '2027-03-01', '2027-03-05'])), [2, 2], 'weeks in a row, this week open'); t.is(st(W, tick('g', ['2027-02-22', '2027-02-24', '2027-03-01', '2027-03-08', '2027-03-09'])), [1, 1], 'a short week starts over');
t.is(st(W, { ...tick('g', ['2027-02-22', '2027-02-24', '2027-03-08', '2027-03-09']), ...Object.fromEntries([1, 2, 3, 4].map(i => [`2027-03-0${i}`, { off: 1 }])) }), [2, 2], 'a week mostly off is held');
t.is(M.streaks(make({ habits: [H('a'), H('b')], days: { [add(T, -2)]: { h: { a: 1, b: 1 } }, [add(T, -1)]: { h: { a: 1, b: 1 } }, [T]: { h: { a: 1 } } } }), T).full.now, 2, 'full days in a row, today open');

// --- the score of a day
const S1 = make({ parts: { activity: true, sleep: true, food: true }, habits: [H('a'), H('b', { score: false }), H('c', { days: [0] }), W], days: { [T]: { h: { a: 1, g: 1 }, steps: 9000, bed: '23:30', wake: '06:00' } }, meals: { m: { id: 'm', date: T, name: 'x', kcal: 2100, protein: 60 } } });
const sc = M.score(S1, T, true); t.is([sc.pts, sc.max], [4, 6], 'habit, weekly habit done, steps, sleep, calories, protein'); t.is(sc.all.map(x => x.ok), [true, true, true, false, true, false], 'which of them');
t.is(M.score(make({ parts: { activity: true, food: true }, habits: [H('a')], days: { [T]: { h: { a: 1 } } } }), T, false), { all: [{ id: 'a', name: 'a', color: 'blue', icon: 'drop', ok: true, habit: true }], pts: 1, max: 1, none: 3, off: false, logged: true }, 'what was not tracked does not lower a past day');
t.is(M.goals(make({ habits: [H('a')] }), T).length, 1, 'nothing switched on: habits only');
const j = M.setScore(H('a'), false, T); t.is([M.counts(make(), j, add(T, -1)), M.counts(make(), j, T)], [true, false], 'leaving the score keeps past days'); const j2 = M.setScore(j, true, add(T, 3)); t.is([add(T, -1), T, add(T, 2), add(T, 3)].map(d => M.counts(make(), j2, d)), [true, false, false, true], 'coming back later');

// --- targets keep their dates
const S2 = make({ parts: { activity: true }, settings: { steps: 10000, past: [{ until: T, steps: 5000, move: 400, sleep: 7, kcalLow: 2000, kcalHigh: 2400, protein: 100 }] }, days: { [add(T, -1)]: { steps: 6000 }, [T]: { steps: 6000 } } }); t.is([M.hitOn(S2, 'steps', add(T, -1)), M.hitOn(S2, 'steps', T)], [true, false], 'a new target counts from today');

// --- how often it was done
const r = M.rate(make({ habits: [H('a')], days: tick('a', back(3, 1)) }), H('a'), add(T, -4), T); t.is([r.hit, r.all], [2, 4], 'rate leaves today out while it is open'); const r2 = M.rate(make({ days: tick('a', back(3, 1, 0)) }), H('a'), add(T, -4), T); t.is([r2.hit, r2.all], [3, 5], 'and counts it once done');
const r3 = M.rate(make({ days: { ...tick('a', ['2027-03-08']), '2027-03-05': { off: 1 } } }), wk, '2027-03-01', T); t.is([r3.hit, r3.all], [1, 3], 'rate: chosen days, one day off'); const r4 = M.rate(make({ days: tick('g', ['2027-03-01', '2027-03-08']) }), W, '2027-03-01', T); t.is([r4.hit, r4.all], [2, 4], 'rate of a weekly habit');

// --- weeks
const S3 = make({ habits: [H('a'), H('b')], days: { '2027-03-08': { h: { a: 1, b: 1 } }, '2027-03-09': { h: { a: 1 } }, [T]: { h: { a: 1 } } } }), w3 = M.weekly(S3, T).at(-1); t.is([w3.habits, w3.full], [.75, 1], 'this week without today, which is still open');
t.is(M.weekly(make({ habits: [H('a'), H('b')], days: { '2027-03-08': { h: { a: 1 } } } }), '2027-03-08').at(-1).habits, .5, 'on a Monday, today is all there is'); t.is(M.weekly(make({ habits: [H('a')], days: { '2027-03-01': { h: { a: 1 } }, '2027-03-02': { off: 1 }, '2027-03-07': { h: { a: 1 } } } }), T).at(-2).habits, 2 / 6, 'a day off is left out');

// --- body
const fem = make({ settings: { sex: 'f', height: 168 } }), male = make({ settings: { sex: 'm', height: 180 } });
t.is(U.round(M.bodyFat(fem, { waist: 80, hips: 100, neck: 33 }), 2), U.round(495 / (1.29579 - .35004 * Math.log10(147) + .221 * Math.log10(168)) - 450, 2), 'body fat, women'); t.is(U.round(M.bodyFat(male, { waist: 90, neck: 38 }), 2), U.round(495 / (1.0324 - .19077 * Math.log10(52) + .15456 * Math.log10(180)) - 450, 2), 'body fat, men');
const inch = x => x / 2.54, usF = 163.205 * Math.log10(inch(147)) - 97.684 * Math.log10(inch(168)) - 78.387, usM = 86.010 * Math.log10(inch(52)) - 70.041 * Math.log10(inch(180)) + 36.76;
t.ok(Math.abs(M.bodyFat(fem, { waist: 80, hips: 100, neck: 33 }) - usF) < .6 && Math.abs(M.bodyFat(male, { waist: 90, neck: 38 }) - usM) < .6, `the same as the published formulas in inches: ${usF.toFixed(1)} and ${usM.toFixed(1)}`); t.is([M.bodyFat(fem, { waist: 80, neck: 33 }), M.bodyFat(make(), { waist: 80, neck: 33 }), M.bodyFat(male, { waist: 30, neck: 38 })], [null, null, null], 'body fat needs everything it needs');
t.is([M.lowestGoal(168), M.lowestGoal(null)], [52.2, null], 'lowest goal weight at BMI 18.5');
const plan = make({ settings: { planStart: T, planWeight: 80, planRate: .7, goalWeight: 78 } }); t.is([0, 10, 20, 40].map(i => M.expected(plan, add(T, i))), [80, 79, 78, 78], 'the plan stops at the goal'); const up = make({ settings: { planStart: T, planWeight: 60, planRate: .35, goalWeight: 62 } }); t.is([0, 20, 60].map(i => M.expected(up, add(T, i))), [60, 61, 62], 'a plan to gain goes up'); t.is([M.planTone(plan, -.5), M.planTone(plan, .5), M.planTone(plan, 1), M.planTone(up, -.5), M.planTone(up, .5)], ['good', 'warn', 'bad', 'warn', 'good'], 'what is good depends on the way');
const line = (per, n = 21, a = 80) => Object.fromEntries(Array.from({ length: n }, (_, i) => [add(T, i - n + 1), { weight: a - per / 7 * i }]));
t.ok(M.tooFast(make({ days: line(1.2) }), T)?.perWeek > 1.1, 'more than 1% a week is flagged'); t.is(M.tooFast(make({ days: line(.5) }), T), null, 'half a kilo is not'); t.is(M.tooFast(make({ days: line(-1.2) }), T), null, 'gaining is not');
const f = M.forecast(make({ settings: { goalWeight: 77 }, days: line(.7) })); t.is(f && U.diffDays(f.date, T) > 5 && U.diffDays(f.date, T) < 16, true, 'forecast to lose'); t.ok(M.forecast(make({ settings: { goalWeight: 84 }, days: line(-.7) })), 'forecast to gain'); t.is(M.forecast(make({ settings: { goalWeight: 84 }, days: line(.7) })), null, 'no forecast the wrong way');
const ws = M.weightStats(make({ settings: { goalWeight: 84 }, days: line(-.7) })); t.ok(ws.progress > .2 && ws.progress < .6, 'progress towards a higher weight');

// --- summer time: 28 March 2027 has 23 hours
t.is([add('2027-03-27', 1), add('2027-03-28', 1), U.diffDays('2027-03-29', '2027-03-27')], ['2027-03-28', '2027-03-29', 2], 'the clock change does not move days');

// --- the internship
const intern = (a, b, d) => { const x = M.internship(make({ settings: { internStart: a, internEnd: b } }), d); return x && [x.passed, x.left, x.total, x.pct]; };
t.is(intern('2027-03-01', '2027-03-20', T), [9, 11, 20, 45], 'nine days are over on the tenth'); t.is([intern('2027-03-10', '2027-03-19', T), intern('2027-03-01', '2027-03-10', T)], [[0, 10, 10, 0], [9, 1, 10, 90]], 'on its first and on its last day');
t.is([intern('2027-04-01', '2027-04-10', T), intern('2027-02-01', '2027-02-10', T)], [[0, 10, 10, 0], [10, 0, 10, 100]], 'before it starts and after it ends'); t.is([intern(null, null, T), intern('2027-03-20', '2027-03-01', T), intern('2027-01-01', '2099-01-01', T)], [null, null, null], 'no dates, the wrong way round, or far too long');
t.end();
