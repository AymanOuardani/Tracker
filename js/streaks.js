// Streaks: days in a row for every goal and habit.
import { html, useState } from './vendor.js';
import { S, toggleHabit } from './store.js';
import { V, open } from './nav.js';
import { Bar, H2, Icon, Page } from './ui.js';
import { countWeek, day, firstDate, fullName, hitOn, weeklyGoal } from './model.js';
import { addDays, dayNum, diffDays, fmtDay, fmtMonth, fmtShort, monday, num, weekday, WD } from './util.js';

const MEASURED = () => { const t = S.settings; return [
  { id: 'steps', name: 'Steps or Move', icon: 'footprints', color: 'green', aim: `${num(t.steps)} steps or ${num(t.move)} kcal` },
  { id: 'sleep', name: 'Sleep', icon: 'moon-stars', color: 'indigo', aim: `${t.sleep} h or more` },
  { id: 'kcal', name: 'Calories', icon: 'fork-knife', color: 'orange', aim: `${num(t.kcalLow)} to ${num(t.kcalHigh)} kcal` },
  { id: 'protein', name: 'Protein', icon: 'egg', color: 'cyan', aim: `${num(t.protein)} g or more` }]; };
const days = n => n === 1 ? 'day' : 'days';

function Tile({ x, s, name }) {
  const last = x.weekly ? Array.from({ length: 7 }, (_, i) => countWeek(S, x.id, addDays(monday(V.today), (i - 6) * 7)) >= weeklyGoal(S, x, addDays(monday(V.today), (i - 6) * 7)))
    : Array.from({ length: 7 }, (_, i) => hitOn(S, x.id, addDays(V.today, i - 6)));
  const unit = x.weekly ? (s.now === 1 ? 'week' : 'weeks') : days(s.now);
  return html`<button class="tile streak" type="button" onClick=${() => open('page', Detail, { x: { ...x, name } })}>
    <span class=${'k c-' + x.color} style="align-items:flex-start;line-height:18px;min-height:36px"><${Icon} n=${x.icon} s=${18} />${name}</span>
    <span class="v">${s.now}<small>${unit}</small></span><span class="f">Best ${s.best}</span>
    <span class=${'mini c-' + x.color} aria-label=${`${last.filter(Boolean).length} of the last 7 ${x.weekly ? 'weeks' : 'days'}`}>${last.map(on => html`<i class=${on ? 'on' : ''} />`)}</span></button>`;
}

export function Streaks({ streak }) {
  const daily = S.habits.filter(h => !h.weekly && !h.until), weekly = S.habits.filter(h => h.weekly && !h.until);
  return html`<${Bar} title="Streaks" /><main class="screen"><div class="head"><p class="over">Today counts once it is ticked</p><h1>Streaks</h1></div>
    <div class="grid2" style="margin-top:0">${MEASURED().map(x => html`<${Tile} key=${x.id} x=${x} s=${streak[x.id]} name=${x.name} />`)}</div>
    <${H2}>Habits<//><div class="grid2" style="margin-top:0">${daily.map(h => html`<${Tile} key=${h.id} x=${h} s=${streak[h.id]} name=${fullName(h)} />`)}</div>
    ${weekly.length > 0 && html`<${H2}>Weekly<//><div class="grid2" style="margin-top:0">${weekly.map(h => html`<${Tile} key=${h.id} x=${h} s=${streak[h.id]} name=${h.name} />`)}</div>
      <p class="foot">A week counts from ${weekly.map(h => `${weeklyGoal(S, h)} for ${h.name.toLowerCase()}`).join(', ')}.</p>`}
  </main>`;
}

function Detail({ x, close, streak }) {
  const habit = S.habits.find(h => h.id === x.id), s = streak[x.id], today = V.today, [month, set] = useState(today.slice(0, 7)), from = firstDate(S, today);
  const first = month + '-01', lead = weekday(first), next = addDays(first, 32).slice(0, 7), n = diffDays(next + '-01', first), prev = addDays(first, -1).slice(0, 7);
  const start = Object.keys(S.days).filter(d => habit ? S.days[d].h?.[x.id] != null : true).sort()[0] || today, span = Math.min(30, diffDays(today, start) + 1);
  const hits = Array.from({ length: Math.max(span, 0) }, (_, i) => hitOn(S, x.id, addDays(today, -i))).filter(Boolean).length;
  return html`<${Page} title=${x.name} close=${close} head=${x.name}>
    ${x.aim && html`<p class="foot" style="padding:0 4px 12px;margin-top:-8px">${x.aim}</p>`}
    <div class="card kv"><span><b>${s.now}</b><small>${x.weekly ? 'weeks' : days(s.now)} in a row</small></span><span><b>${s.best}</b><small>best</small></span><span><b>${span > 0 ? Math.round(hits / span * 100) : 0}%</b><small>last ${span} days</small></span></div>
    <div class="card pad" style="margin-top:12px">
      <div class="daynav" style="justify-content:space-between;margin:-6px -8px 8px;color:var(--t1);font-size:17px"><button type="button" aria-label="Month before" disabled=${month <= from.slice(0, 7)} onClick=${() => set(prev)}><${Icon} n="caret-left" s=${18} /></button>${fmtMonth(first)}
        <button type="button" aria-label="Month after" disabled=${month >= today.slice(0, 7)} onClick=${() => set(next)}><${Icon} n="caret-right" s=${18} /></button></div>
      <div class="cal">${WD.map(w => html`<span>${w[0]}</span>`)}${Array.from({ length: lead }, () => html`<span />`)}
        ${Array.from({ length: n }, (_, i) => { const d = addDays(first, i), on = hitOn(S, x.id, d), c = `${on ? 'on' : ''}${d === today ? ' now' : ''}`;
          return d > today ? html`<em class="off">${i + 1}</em>` : habit ? html`<button type="button" class=${c} aria-pressed=${on} aria-label=${fmtDay(d)} onClick=${() => toggleHabit(d, x.id)}>${dayNum(d)}</button>` : html`<em class=${c} style="font-style:normal">${dayNum(d)}</em>`; })}</div></div>
    <p class="foot">${habit ? 'Tap a day to correct it.' : 'Filled days reached the goal. It follows what you log and your targets in Settings.'}${habit?.alt ? ' Every other night keeps the streak going.' : ''}</p><//>`;
}
