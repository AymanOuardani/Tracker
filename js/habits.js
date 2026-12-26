// Habits: the week at a glance, each habit in detail, the editor, counters and the timer.
import { html, useState } from './vendor.js';
import { S, deleteHabit, save } from './store.js';
import { V, ask, open, toast } from './nav.js';
import { Bar, Chev, Dial, Empty, GH, H2, Head, Ico, Icon, Meter, NumIn, Page, Seg, Sheet, Switch } from './ui.js';
import { COLORS, GROUPS, HABIT_ICONS, LIBRARY } from './defaults.js';
import { active, amount, countWeek, done, due, firstDate, goalOf, hitOn, inOrder, MEASURES, measures, part, rate, revise, setScore, stepOf, weekNeed } from './model.js';
import { addDays, clamp, dayNum, diffDays, fmtDay, fmtMonth, fmtRange, fmtShort, isNum, monday, MO, num, plural, relDay, round, trim0, uid, WD, weekday } from './util.js';
import { dayWord, elapsed, label, pauseTimer, plain, rule, running, setAmount, share, startTimer, stopTimer, tick } from './act.js';
import { Clock } from './today.js';
import { Chart } from './chart.js';
import { native } from './native.js';
import { allowReminders } from './remind.js';

export const measured = () => { const t = S.settings, text = { steps: `${num(t.steps)} steps or ${num(t.move)} active kcal`, sleep: `${t.sleep} h or more`, kcal: `${num(t.kcalLow)} to ${num(t.kcalHigh)} kcal`, protein: `${num(t.protein)} g or more` };
  return measures(S).map(id => ({ id, ...MEASURES[id], aim: text[id] })); };

// ---------- The week ----------

export function Habits({ streak }) {
  const today = V.today, cur = monday(today), [mon, go] = useState(cur), days = Array.from({ length: 7 }, (_, i) => addDays(mon, i)), first = monday(firstDate(S, today));
  const list = inOrder(S.habits.filter(h => !h.until || h.until > mon)), old = S.habits.filter(h => h.until), ms = measured();
  return html`<${Bar} title="Habits" right=${html`<div class="group"><button type="button" aria-label="Week before" disabled=${mon <= first} onClick=${() => go(addDays(mon, -7))}><${Icon} n="caret-left" s=${19} /></button>
      <button type="button" aria-label="Week after" disabled=${mon >= cur} onClick=${() => go(addDays(mon, 7))}><${Icon} n="caret-right" s=${19} /></button></div><button class="round go" type="button" aria-label="New habit" onClick=${() => open('sheet', HabitSheet, {})}><${Icon} n="plus" /></button>`} />
  <main class="screen"><${Head} title="Habits" sub=${mon === cur ? `This week, ${fmtRange(mon, days[6])}` : fmtRange(mon, days[6])} />
    ${list.length + ms.length > 0 && html`<div class="days7 names" aria-hidden="true">${days.map((d, i) => html`<span class=${d === today ? 'now' : ''}>${WD[i]}<b>${dayNum(d)}</b></span>`)}</div>`}
    <div class="stack">${list.map(h => html`<${Board} key=${h.id} h=${h} days=${days} s=${streak[h.id]} />`)}</div>
    ${!list.length && html`<${Empty} title="No habits yet">Each one gets its own week, streak and calendar here.<button class="btn go" type="button" onClick=${() => open('sheet', HabitSheet, {})}>Add a habit</button><//>`}
    ${ms.length > 0 && html`<${H2}>Measured<//><div class="stack">${ms.map(x => html`<${Board} key=${x.id} h=${x} days=${days} s=${streak[x.id]} fixed />`)}</div>`}
    ${old.length > 0 && html`<button class="btn" style="margin-top:24px" type="button" onClick=${() => open('page', Archive)}><${Icon} n="archive" s=${18} />Archived, ${old.length}</button>`}
  </main>`;
}

const pctOf = (h, d) => { const g = goalOf(h, d); return done(S, d, h.id) ? 1 : g ? Math.min(.94, amount(S, d, h.id) / g) : 0; };

function Board({ h, days, s, fixed }) {
  const today = V.today, week = days[0], sub = fixed ? h.aim : h.weekly ? `${countWeek(S, h.id, week)} of ${weekNeed(h, week)} this week` : rule(h, today);
  return html`<section class="card hab"><button class="t" type="button" onClick=${() => open('page', Detail, { id: h.id })}><${Ico} n=${h.icon} c=${h.color} /><span class="lab"><b>${fixed ? h.name : label(h)}</b><small>${sub}</small></span>
      <span class="run">${s?.now || 0}<small class="u">${h.weekly ? (s?.now === 1 ? 'week' : 'weeks') : dayWord(s?.now)}</small></span></button>
    <div class=${`days7 c-${h.color}`}>${days.map(d => html`<${Cell} h=${h} d=${d} fixed=${fixed} />`)}</div></section>`;
}
export function Cell({ h, d, fixed }) {
  const today = V.today, later = d > today, p = later ? 0 : fixed ? (hitOn(S, h.id, d) ? 1 : 0) : pctOf(h, d), rest = !later && !p && !fixed && (h.weekly ? !active(h, d) : !due(h, d));
  const cls = `cell${d === today ? ' now' : ''}${later ? ' next' : ''}${rest ? ' rest' : ''}`, text = `${h.name}, ${fmtDay(d)}`, inside = html`${p > 0 && html`<i style=${{ height: p * 100 + '%' }} />`}${p === 1 && html`<${Icon} n="check" s=${16} />`}`;
  if (fixed || later) return html`<span class=${cls} role="img" aria-label=${text + (p ? ', reached' : '')}>${inside}</span>`;
  return html`<button type="button" class=${cls} aria-pressed=${p === 1} aria-label=${text} onClick=${() => isNum(goalOf(h, d)) && !done(S, d, h.id) ? open('sheet', AmountSheet, { id: h.id, date: d }) : tick(h, d)}>${inside}</button>`;
}

// ---------- One habit ----------

const DAYS = [3, 7, 14, 21, 30, 50, 66, 100, 150, 200, 300, 365, 500, 730, 1000, 1500, 2000, 3000], WEEKS = [2, 4, 8, 12, 26, 52, 78, 104, 156, 208];
export const nextMark = (n, weekly) => (weekly ? WEEKS : DAYS).find(x => x > n);

export function Detail({ id, close, streak }) {
  const today = V.today, habit = S.habits.find(h => h.id === id), x = habit || measured().find(m => m.id === id), s = streak[id];
  const [month, set] = useState(today.slice(0, 7)), from = firstDate(S, today);
  if (!x || !s) return html`<${Page} title="Habit" close=${close} />`;
  const unit = n => x.weekly ? (n === 1 ? 'week' : 'weeks') : dayWord(n), first = month + '-01', lead = weekday(first), next = addDays(first, 32).slice(0, 7), n = diffDays(next + '-01', first), prev = addDays(first, -1).slice(0, 7);
  const born = habit ? [habit.since || from, Object.keys(S.days).filter(d => done(S, d, id)).sort()[0] || today].sort()[0] : from, since = addDays(today, -29) > born ? addDays(today, -29) : born, r = rate(S, x, since, today, today), mark = nextMark(s.now, x.weekly);
  const all = Object.keys(S.days).filter(d => hitOn(S, id, d)).length, sum = habit?.unit ? Object.values(S.days).reduce((a, d) => a + (d.q?.[id] || 0), 0) : 0;
  const by = WD.map((_, i) => { let hit = 0, k = 0; for (let j = 0; j < 84; j++) { const d = addDays(today, -j); if (weekday(d) !== i || d < born || (d === today && !hitOn(S, id, d)) || (habit && !habit.weekly && !due(habit, d))) continue; k++; if (hitOn(S, id, d)) hit++; } return k ? hit / k : null; });
  const best = by.reduce((a, v, i) => v != null && v > (by[a] ?? -1) ? i : a, 0);
  return html`<${Page} title=${x.name} close=${close} head=${x.name} right=${habit && html`<button class="pill" type="button" onClick=${() => open('sheet', HabitSheet, { id })}>Edit</button>`}>
    <p class="dim" style="padding:0 2px 16px;margin-top:-8px">${habit ? [rule(habit, today), habit.sub].filter(Boolean).join(' · ') : x.aim}</p>
    <div class="card kv"><span><small>In a row</small><b>${s.now}<i class="u">${unit(s.now)}</i></b></span><span><small>Best</small><b>${s.best}</b></span><span><small>Last ${plural(diffDays(today, since) + 1, 'day')}</small><b>${share(r.pct)}</b></span></div>
    ${mark && html`<div class=${'card pad c-' + x.color}><div class="ct" style="margin-bottom:10px"><span>Next: ${mark} ${unit(mark)}</span><span class="dim" style="font:15px/20px var(--font)">${mark - s.now} to go</span></div><${Meter} value=${s.now} max=${mark} /></div>`}
    <div class=${'card pad c-' + x.color}>
      <div class="ct" style="margin:-4px -4px 12px 0">${fmtMonth(first)}<div class="pager"><button type="button" aria-label="Month before" disabled=${month <= addDays(from, -31).slice(0, 7)} onClick=${() => set(prev)}><${Icon} n="caret-left" s=${17} /></button>
        <button type="button" aria-label="Month after" disabled=${month >= today.slice(0, 7)} onClick=${() => set(next)}><${Icon} n="caret-right" s=${17} /></button></div></div>
      <div class="cal">${WD.map(w => html`<span>${w}</span>`)}${Array.from({ length: lead }, () => html`<span />`)}
        ${Array.from({ length: n }, (_, i) => { const d = addDays(first, i), p = d > today ? 0 : habit ? pctOf(habit, d) : hitOn(S, id, d) ? 1 : 0, c = `${p === 1 ? 'on' : ''}${d === today ? ' now' : ''}${habit && !p && !habit.weekly && !due(habit, d) ? ' rest' : ''}`;
          return d > today ? html`<em class="off">${i + 1}</em>` : habit ? html`<button type="button" class=${c} aria-pressed=${p === 1} aria-label=${fmtDay(d)} onClick=${() => isNum(goalOf(habit, d)) ? open('sheet', AmountSheet, { id, date: d }) : tick(habit, d)}>${p > 0 && p < 1 && html`<i style=${{ height: p * 100 + '%', opacity: .45 }} />`}<b>${i + 1}</b></button>` : html`<em class=${c} style="font-style:normal"><b>${i + 1}</b></em>`; })}</div></div>
    <p class="foot">${habit ? 'Tap a day to correct it.' : 'Filled days reached the goal. It follows what you log and your targets in Settings.'}${habit?.alt ? ' Every other day keeps the streak going.' : ''}</p>
    ${habit?.unit && sum > 0 && html`<${H2}>Amounts<//><div class="card pad"><${Chart} from=${addDays(today, -29)} to=${today} height=${190} dec=${1} unit=${habit.unit} label=${`${habit.name}, last 30 days`} bars=${{ name: habit.name, color: `var(--${x.color})`, pts: Array.from({ length: 30 }, (_, i) => { const d = addDays(today, i - 29), v = amount(S, d, id); return { date: d, v: v || null, dim: !done(S, d, id) }; }).filter(p => p.v) }} refs=${[{ v: goalOf(habit, today) }]} /></div>`}
    <${H2}>The last year<//><div class=${'card pad c-' + x.color}><${Heat} get=${d => habit ? pctOf(habit, d) : hitOn(S, id, d) ? 1 : 0} /></div>
    ${diffDays(today, born) >= 13 && html`<${H2}>By weekday<//><div class=${'card pad c-' + x.color}><div class="bars7">${by.map((v, i) => html`<span class=${v ? '' : 'no'}><i style=${{ height: Math.round((v || 0) * 74) + 'px' }} />${WD[i]}</span>`)}</div></div><p class="foot">Last 12 weeks. ${by[best] ? `Strongest on ${['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'][best]}, ${share(by[best])}.` : ''}</p>`}
    <p class="foot" style="padding-top:18px">${habit ? 'Done' : 'Reached'} ${plural(all, 'time')} since ${fmtShort(born)} ${born.slice(0, 4)}${sum ? `, ${num(sum, sum % 1 ? 1 : 0)} ${habit.unit} in all` : ''}.</p><//>`;
}

// A year in small squares, a week to a column
export function Heat({ get }) {
  const today = V.today, start = addDays(monday(today), -7 * 52), names = [];
  for (let w = 0; w < 53; w++) { const d = addDays(start, w * 7), e = addDays(d, 6); if (d.slice(0, 7) !== e.slice(0, 7) || d.endsWith('-01')) { if (w < 51) names.push([w, MO[+e.slice(5, 7) - 1]]); } }
  return html`<div class="months" aria-hidden="true">${names.map(([w, m]) => html`<span style=${{ left: w / 53 * 100 + '%' }}>${m}</span>`)}</div>
    <div class="heat" role="img" aria-label="The last 12 months, one square a day">${Array.from({ length: 371 }, (_, i) => { const d = addDays(start, i), v = d > today ? null : get(d); return html`<i class=${v == null ? 'x' : v > 0 ? 'v' : ''} style=${v > 0 && v < 1 ? { opacity: .25 + v * .55 } : null} />`; })}</div>`;
}

// ---------- Amounts and time ----------

export function AmountSheet({ id, date, close }) {
  const h = S.habits.find(x => x.id === id), g = h ? goalOf(h, date) : 1, q = h ? amount(S, date, id) : 0, step = h ? stepOf(h, date) : 1, [v, set] = useState(q);
  if (!h) return null;
  return html`<${Sheet} title=${h.name} close=${close} off=${!isNum(v)} done=${() => { setAmount(h, date, v); close(); }}>
    <${Dial} value=${v} onChange=${set} step=${step} dec=${step % 1 ? 1 : 0} unit=${h.unit} label=${h.name} min=${0} max=${100000} />
    <p class="foot center" style="padding:0 12px 16px">${relDay(date, V.today)} · goal ${plain(g, h.unit)}</p>
    <div class="fields"><button class="btn" type="button" onClick=${() => { setAmount(h, date, Math.max(g, v || 0)); close(); }}><${Icon} n="check" s=${18} />Goal reached</button>
      ${h.unit === 'min' && date === V.today ? html`<button class="btn" type="button" onClick=${() => { startTimer(h, date); close(); open('sheet', TimerSheet, { id }); }}><${Icon} n="timer" s=${19} />Start timer</button>`
        : html`<button class="btn" type="button" disabled=${!q} onClick=${() => { setAmount(h, date, 0); close(); }}>Clear</button>`}</div><//>`;
}

export function TimerSheet({ id, close }) {
  const h = S.habits.find(x => x.id === id), t = h && running(h);
  if (!t) return html`<${Sheet} title=${h?.name || 'Timer'} close=${close}><div class="focus"><div class="t">Done</div><p>${h ? `${trim0(amount(S, V.today, id))} of ${plain(goalOf(h, V.today), h.unit)}` : ''}</p></div><button class="btn go" type="button" onClick=${close}>Close</button><//>`;
  const min = Math.floor(elapsed(t) / 60);
  return html`<${Sheet} title=${h.name} close=${close}><div class="focus"><div class="t"><${Clock} t=${t} /></div><p>${t.start ? 'You can close this. It keeps running.' : 'Paused'}</p></div>
    <button class="btn go" type="button" onClick=${() => pauseTimer(h)}><${Icon} n=${t.start ? 'pause' : 'play'} s=${18} />${t.start ? 'Pause' : 'Go on'}</button>
    <div class="fields" style="margin-top:10px"><button class="btn" type="button" onClick=${() => { stopTimer(h, false); close(); }}>Cancel</button><button class="btn" type="button" onClick=${() => { stopTimer(h); close(); if (min < 1) toast('Less than a minute, nothing added'); }}>Finish now</button></div><//>`;
}

// ---------- The editor ----------

const BLANK = { name: '', icon: 'check-circle', color: 'green', group: 'all' };
const EVERY = [['day', 'Every day'], ['days', 'Chosen days'], ['week', 'Per week']], KIND = [['tick', 'Yes or no'], ['count', 'A number'], ['time', 'Minutes']];

const Row = ({ title, note, children }) => html`<label class="row"><span class="lab"><b>${title}</b>${note && html`<small>${note}</small>`}</span>${children}</label>`;

export function HabitSheet({ id, idea, close }) {
  const old = S.habits.find(h => h.id === id), [h, set] = useState(old || (idea ? { ...BLANK, ...idea } : BLANK)), up = p => set(x => ({ ...x, ...p })), [chosen, choose] = useState(!!old || !!idea);
  const every = h.weekly ? 'week' : h.days ? 'days' : 'day', kind = !isNum(h.goal) ? 'tick' : h.unit === 'min' ? 'time' : 'count', times = h.remind || [], from = V.today;
  const peers = S.habits.filter(x => x.group === old?.group && !x.until), i = peers.indexOf(old);
  const shift = k => { const l = [...S.habits], a = l.findIndex(x => x.id === id), b = l.indexOf(peers[clamp(i + k, 0, peers.length - 1)]); [l[a], l[b]] = [l[b], l[a]]; save('habits', l); };
  const often = k => up({ weekly: k === 'week' || undefined, perWeek: k === 'week' ? h.perWeek || 3 : undefined, days: k === 'days' ? h.days || [0, 1, 2, 3, 4] : undefined, alt: k === 'day' ? h.alt : undefined });
  const as = k => up(k === 'tick' ? { goal: undefined, unit: undefined, step: undefined, sets: undefined, grow: undefined } : k === 'time' ? { goal: h.goal || 10, unit: 'min', step: 5, sets: undefined, grow: h.grow } : { goal: h.goal || 8, unit: h.unit === 'min' || !h.unit ? 'times' : h.unit, step: h.unit === 'min' ? 1 : h.step || 1 });
  const pick = x => { set({ ...BLANK, ...x }); choose(true); };
  const flip = d => { const l = h.days.includes(d) ? h.days.filter(x => x !== d) : [...h.days, d].sort(); if (l.length) up({ days: l }); };
  const keep = () => {
    const x = { ...h, name: h.name.trim(), sub: h.sub?.trim() || undefined, unit: isNum(h.goal) ? h.unit?.trim() || 'times' : undefined, days: h.days?.length === 7 ? undefined : h.days, score: h.score !== false, remind: times.length ? [...new Set(times)].sort() : undefined };
    if (x.grow) x.grow = { ...x.grow, from: x.grow.from || monday(from) };
    const list = old ? S.habits.map(y => y.id === id ? { ...revise(old, setScore({ ...x, score: old.score, scoreSince: old.scoreSince, scored: old.scored }, x.score, from), from) } : y) : [...S.habits, { ...x, id: 'h' + uid(), since: from }];
    save('habits', list); close(); if (x.remind) allowReminders();
  };
  const archive = () => { const before = S.habits; close(); save('habits', S.habits.map(y => y.id === id ? { ...y, until: V.today } : y)); toast(`${old.name} archived`, 'Undo', () => save('habits', before)); };
  const remove = async () => {
    if (await ask({ title: `Delete ${old.name}?`, text: 'Every tick of it is deleted too. To keep its history, archive it instead.', actions: [['yes', 'Delete', 'red'], ['no', 'Cancel']] }) !== 'yes') return;
    close(); const undo = deleteHabit(id); V.stack.filter(s => s.kind === 'page').forEach(s => s.props.id === id && setTimeout(() => (V.stack = V.stack.filter(y => y !== s)), 0)); toast(`${old.name} deleted`, 'Undo', undo);
  };

  return html`<${Sheet} tall title=${old ? 'Habit' : 'New habit'} close=${close} off=${!h.name.trim()} done=${keep}>
    <div class="card" style="margin-top:4px"><div class="row"><${Ico} n=${h.icon} c=${h.color} /><input id="hname" class="text" type="text" maxlength="60" autocapitalize="sentences" autocomplete="off" enterkeyhint="done" aria-label="Name" placeholder="Name of the habit" value=${h.name} onInput=${e => { up({ name: e.currentTarget.value }); if (e.currentTarget.value) choose(true); }} onKeyDown=${e => e.key === 'Enter' && e.currentTarget.blur()} /></div></div>
    ${!chosen ? html`<p class="foot">Write your own, or start from an idea. You can change everything about it.</p>${LIBRARY.map(g => html`<${GH}>${g.name}<//><div class="chips">${g.list.filter(x => !S.habits.some(y => y.name === x.name && !y.until)).map(x => html`<button class="chip" type="button" onClick=${() => pick(x)}><${Icon} n=${x.icon} s=${18} c=${x.color} />${x.name}</button>`)}</div>`)}` : html`

    <${GH}>How often<//><${Seg} label="How often" value=${every} options=${EVERY} onPick=${often} />
    ${every === 'days' && html`<div class="dow" style="margin-top:10px">${WD.map((w, d) => html`<button type="button" class=${'chip' + (h.days.includes(d) ? ' on' : '')} aria-pressed=${h.days.includes(d)} aria-label=${w} onClick=${() => flip(d)}>${w[0]}</button>`)}</div>`}
    ${every === 'week' && html`<div class="card" style="margin-top:10px"><${Row} title="Times a week"><${NumIn} id="hweek" value=${h.perWeek} min=${1} max=${7} label="Times a week" live=${v => v && up({ perWeek: clamp(v, 1, 7) })} onSave=${v => up({ perWeek: v || 1 })} /><//></div>`}
    ${every === 'day' && html`<div class="card" style="margin-top:10px"><${Row} title="Every other day is enough" note="One day off keeps the streak"><${Switch} on=${!!h.alt} label="Every other day is enough" onChange=${v => up({ alt: v || undefined })} /><//></div>`}

    <${GH}>What counts as done<//><${Seg} label="What counts as done" value=${kind} options=${KIND} onPick=${as} />
    ${kind !== 'tick' && html`<div class="card" style="margin-top:10px"><${Row} title="Goal"><${NumIn} id="hgoal" value=${h.goal} dec=${1} min=${1} max=${100000} label="Goal" live=${v => v && up({ goal: v })} onSave=${v => up({ goal: v || 1 })} />${kind === 'time' && html`<span class="unit">min</span>`}<//>
      ${kind === 'count' && html`<${Row} title="Of what"><input id="hunit" class="text r" type="text" maxlength="16" autocapitalize="none" autocomplete="off" placeholder="glasses" value=${h.unit === 'times' ? '' : h.unit} onInput=${e => up({ unit: e.currentTarget.value })} /><//>${!h.sets && html`<${Row} title="One tap adds"><${NumIn} id="hstep" value=${h.step || 1} dec=${1} min=${.1} max=${10000} label="One tap adds" onSave=${v => up({ step: v || 1 })} /><//>`}<${Row} title="In sets" note="One tap adds one set"><${NumIn} id="hsets" value=${h.sets} min=${1} max=${50} placeholder="–" label="In sets" onSave=${v => up({ sets: v > 1 ? v : undefined })} /><//>`}
      <${Row} title="Raise it every week" note="Start small and let the goal grow"><${Switch} on=${!!h.grow} label="Raise it every week" onChange=${v => up({ grow: v ? { by: 1, to: round((h.goal || 1) * 2) } : undefined })} /><//>
      ${h.grow && html`<${Row} title="More each week"><${NumIn} id="hby" value=${h.grow.by} dec=${1} min=${.1} max=${10000} label="More each week" onSave=${v => up({ grow: { ...h.grow, by: v || 1 } })} /><//><${Row} title="Up to"><${NumIn} id="hto" value=${h.grow.to} dec=${1} min=${1} max=${100000} label="Up to" onSave=${v => up({ grow: { ...h.grow, to: v || h.goal } })} /><//>`}</div>`}

    <${GH}>When<//><${Seg} label="Time of day" value=${h.group} options=${GROUPS.map(g => [g.id, g.name])} onPick=${v => up({ group: v })} />
    <div class="card" style="margin-top:10px">${times.map((t, k) => html`<div class="row"><span class="lab">Reminder</span><input class="pick" type="time" aria-label=${`Reminder ${k + 1}`} value=${t} onChange=${e => e.currentTarget.value && up({ remind: times.map((y, j) => j === k ? e.currentTarget.value : y) })} /><button type="button" aria-label="Remove reminder" style="padding:8px" onClick=${() => up({ remind: times.filter((_, j) => j !== k) })}><${Icon} n="x" s=${16} /></button></div>`)}
      ${times.length < 4 && html`<button class="row act" type="button" onClick=${() => up({ remind: [...times, { am: '08:00', noon: '13:00', pm: '21:00' }[h.group] || '18:00'] })}><${Icon} n="bell" s=${19} />Add a reminder</button>`}</div>
    ${times.length > 0 && !native && html`<p class="foot">Reminders arrive in the iPhone app.</p>`}

    <${GH}>More<//><div class="card"><${Row} title="Detail"><input id="hsub" class="text r" type="text" maxlength="80" placeholder="Optional" value=${h.sub || ''} onInput=${e => up({ sub: e.currentTarget.value })} /><//>
      <${Row} title="Counts in the day"><${Switch} on=${h.score !== false} label="Counts in the day" onChange=${v => up({ score: v })} /><//>
      ${kind === 'tick' && part(S, 'training') && html`<${Row} title="Tick when I log a workout"><${Switch} on=${h.auto === 'workout'} label="Tick when I log a workout" onChange=${v => up({ auto: v ? 'workout' : undefined })} /><//>`}</div>
    <div class="icons swatches" style="margin:18px 0 10px">${COLORS.map(c => html`<button type="button" class=${`c-${c}${h.color === c ? ' on' : ''}`} aria-label=${c === 'white' ? 'grey' : c} aria-pressed=${h.color === c} onClick=${() => up({ color: c })}><i /></button>`)}</div>
    <div class="icons" style="margin-bottom:18px">${HABIT_ICONS.map(n => html`<button type="button" class=${`c-${h.color}${h.icon === n ? ' on' : ''}`} aria-label=${n.replace(/-/g, ' ')} aria-pressed=${h.icon === n} onClick=${() => up({ icon: n })}><${Icon} n=${n} s=${24} /></button>`)}</div>
    ${old && !old.until && html`<div class="fields" style="margin-bottom:10px"><button class="btn" type="button" disabled=${i <= 0} onClick=${() => shift(-1)}><${Icon} n="arrow-up" s=${18} />Move up</button><button class="btn" type="button" disabled=${i === peers.length - 1} onClick=${() => shift(1)}><${Icon} n="arrow-down" s=${18} />Move down</button></div>
      <button class="btn" type="button" onClick=${archive}><${Icon} n="archive" s=${18} />Archive</button><p class="foot center">It leaves your day and keeps its history.</p><button class="btn sub red" type="button" onClick=${remove}>Delete for good</button>`}`}<//>`;
}

function Archive({ close }) {
  const old = S.habits.filter(h => h.until);
  const back = h => { const before = S.habits; save('habits', S.habits.map(y => y.id === h.id ? { ...y, until: undefined, pause: h.until < V.today ? [...(h.pause || []), [h.until, V.today]] : h.pause } : y)); toast(`${h.name} is back`, 'Undo', () => save('habits', before)); if (old.length === 1) close(); };
  const remove = async h => { if (await ask({ title: `Delete ${h.name}?`, text: 'Every tick of it is deleted too.', actions: [['yes', 'Delete', 'red'], ['no', 'Cancel']] }) !== 'yes') return; const undo = deleteHabit(h.id); toast(`${h.name} deleted`, 'Undo', undo); if (old.length === 1) close(); };
  return html`<${Page} title="Archived" close=${close} head="Archived"><div class="stack">${old.map(h => html`<div class="card"><button class="row sq" type="button" onClick=${() => open('page', Detail, { id: h.id })}><${Ico} n=${h.icon} c=${h.color} /><span class="lab"><b>${h.name}</b><small>Until ${fmtShort(h.until)} ${h.until.slice(0, 4)}</small></span><${Chev} /></button>
    <div class="fields" style="padding:0 14px 14px"><button class="btn" style="background:var(--fill)" type="button" onClick=${() => back(h)}>Bring back</button><button class="btn red" style="background:var(--fill)" type="button" onClick=${() => remove(h)}>Delete</button></div></div>`)}</div><//>`;
}
