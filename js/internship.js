// Internship: how far along it is, one square for every day from the first to the last.
import { html } from './vendor.js';
import { S, saveSettings } from './store.js';
import { V, toast } from './nav.js';
import { Bar, H2, Head, Meter } from './ui.js';
import { INTERN_MAX, internship } from './model.js';
import { addDays, diffDays, fmtDay, isDate, MO, monday, plural } from './util.js';

function setDate(k, e) {
  const el = e.currentTarget, v = el.value, next = { start: S.settings.internStart, end: S.settings.internEnd, [k]: v }, back = why => { toast(why); el.value = S.settings[k === 'start' ? 'internStart' : 'internEnd'] || ''; };
  if (!isDate(v)) return;
  if (next.start && next.end && next.end < next.start) return back('The last day comes before the first');
  if (next.start && next.end && diffDays(next.end, next.start) >= INTERN_MAX) return back('Two years at most');
  saveSettings({ internStart: next.start, internEnd: next.end });
}

export function Internship() {
  const today = V.today, t = S.settings, x = internship(S, today);
  const sub = !x ? 'Choose the first and the last day' : today < x.start ? `Starts in ${plural(diffDays(x.start, today), 'day')}` : today > x.end ? 'Finished' : `Day ${x.passed + 1} of ${x.total}`;
  return html`<${Bar} title="Internship" /><main class="screen">
    <${Head} title="Internship" sub=${sub} />
    ${x && html`<section class="card pad" style="--g:var(--ink)"><div class="stat">
        <span><span class="l">Completed</span><span class="v">${x.pct}<small class="u">%</small></span></span></div>
      <div style="margin-top:12px"><${Meter} value=${x.passed} max=${x.total} /></div>
      <div style="margin-top:20px"><${Days} ...${x} today=${today} /></div></section>
    <div class="card kv"><span><small>Passed</small><b>${x.passed}</b></span><span><small>Left</small><b>${x.left}</b></span><span><small>Total</small><b>${x.total}<i class="u">days</i></b></span></div>
    <p class="foot">Weekends are counted. Today is still among the days left.</p>`}
    <${H2}>Dates<//>
    <div class="card rows"><label class="row"><span class="lab">First day</span><input id="istart" class="pick" type="date" max=${t.internEnd} value=${t.internStart || ''} onChange=${e => setDate('start', e)} /></label>
      <label class="row"><span class="lab">Last day</span><input id="iend" class="pick" type="date" min=${t.internStart} value=${t.internEnd || ''} onChange=${e => setDate('end', e)} /></label></div>
  </main>`;
}

// The calendar of Progress, from the first day to the last: a column a week, Monday on top
function Days({ start, end, passed, total, today }) {
  const from = monday(start), weeks = Math.floor(diffDays(end, from) / 7) + 1, names = [];
  for (let w = 0; w < weeks; w++) { const d = addDays(from, w * 7), e = addDays(d, 6); if ((d.slice(0, 7) !== e.slice(0, 7) || d.endsWith('-01')) && w < weeks - 1) names.push([w, MO[+e.slice(5, 7) - 1]]); }
  if (!names.length || names[0][0] > 2) names.unshift([0, MO[+start.slice(5, 7) - 1]]);
  return html`<div class="months" aria-hidden="true">${names.map(([w, m]) => html`<span style=${{ left: w / weeks * 100 + '%' }}>${m}</span>`)}</div>
    <div class="heat days" style=${{ '--w': weeks }} role="img" aria-label=${`${passed} of ${total} days passed, from ${fmtDay(start)} to ${fmtDay(end)}`}>${Array.from({ length: weeks * 7 }, (_, i) => { const d = addDays(from, i); return html`<i class=${d < start || d > end ? 'x' : d < today ? 'v' : d === today ? 'now' : ''} />`; })}</div>
    <div class="legend"><span><i class="sq v" />Passed</span><span><i class="sq now" />Today</span><span><i class="sq" />Left</span></div>`;
}
