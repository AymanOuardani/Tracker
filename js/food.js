// Food: what was eaten, one-tap usuals, photos and past days.
import { html, useEffect, useRef, useState } from './vendor.js';
import { S, deleteMeal, putPhoto, readPhoto, save, saveDraft, saveMeal } from './store.js';
import { V, goDate, open, toast } from './nav.js';
import { Bar, Chev, Count, Empty, foodIcon, H2, Head, Icon, Meter, NumIn, Page, Pic, Seg, Sheet, Swipe, Switch, Tick } from './ui.js';
import { copyText, preparePhoto, preview } from './platform.js';
import { day, food, targets } from './model.js';
import { addDays, fmtDay, fmtLong, fmtMonth, isNum, norm, nowHM, num, relDay, round, toNum, uid } from './util.js';

const grams = p => isNum(p) ? `${num(p, Number.isInteger(p) ? 0 : 1)} g` : '';
export const facts = m => [isNum(m.kcal) && `${num(m.kcal)} kcal`, isNum(m.protein) && `${grams(m.protein)} protein`].filter(Boolean).join(' · ');

export function addUsual(f, date = V.date) {
  const m = saveMeal({ date, time: date === V.today ? nowHM() : undefined, name: f.name, kcal: f.kcal, protein: f.protein, photo: f.photo, food: f.id });
  toast(`${f.name} added`, 'Undo', () => deleteMeal(m.id));
}

export function Food() {
  const date = V.date, t = targets(S, date), f = food(S, date), d = day(S, date), k = f.kcal ?? 0, p = f.protein ?? 0;
  const ok = k >= t.kcalLow && k <= t.kcalHigh, max = Math.max(t.kcalHigh * 1.12, k), rel = relDay(date, V.today);
  const add = () => open('sheet', Meal, { date });
  return html`<${Bar} title="Food" right=${html`<div class="group"><button type="button" aria-label="Day before" onClick=${() => goDate(addDays(date, -1))}><${Icon} n="caret-left" s=${19} /></button>
      <button type="button" aria-label="Day after" disabled=${date >= V.today} onClick=${() => goDate(addDays(date, 1))}><${Icon} n="caret-right" s=${19} /></button></div><button class="round go" type="button" aria-label="Add a meal" onClick=${add}><${Icon} n="plus" /></button>`} />
  <main class="screen"><${Head} title="Food" sub=${rel === fmtDay(date) ? fmtLong(date) : `${rel}, ${fmtDay(date)}`} />

    <section class="card pad">
      <div class=${'sumrow c-' + (ok ? 'green' : 'orange')}><div><div class="l">Calories</div><div class="n">${f.kcal == null && d.kcalOk ? 'Done' : html`<${Count} value=${k} /><small class="u">kcal</small>`}</div></div>
        <div class="r"><b class=${ok ? 'good' : ''}>${f.kcal == null && d.kcalOk ? 'On target' : k > t.kcalHigh ? `${num(k - t.kcalHigh)} over` : k >= t.kcalLow ? 'On target' : `${num(t.kcalLow - k)} to go`}</b>${num(t.kcalLow)} to ${num(t.kcalHigh)}</div></div>
      <div class=${'c-' + (ok ? 'green' : 'orange')}><${Meter} value=${k} max=${max} band=${[t.kcalLow, t.kcalHigh]} /></div>
      <div class="sumrow sm c-cyan" style="margin-top:18px"><div><div class="l">Protein</div><div class="n">${f.protein == null && d.proteinOk ? 'Done' : html`<${Count} value=${p} dec=${Number.isInteger(p) ? 0 : 1} /><small class="u">g</small>`}</div></div>
        <div class="r"><b class=${p >= t.protein ? 'good' : ''}>${p >= t.protein || (f.protein == null && d.proteinOk) ? 'Goal reached' : `${num(Math.ceil(t.protein - p))} g to go`}</b>Goal ${num(t.protein)} g</div></div>
      <div class="c-cyan"><${Meter} value=${p} max=${t.protein} /></div>
    </section>

    <${H2} side=${html`<button class="link" type="button" onClick=${() => open('page', Usuals)}>Edit</button>`}>Usuals<//>
    ${S.foods.length ? html`<div class="hs">${S.foods.map(x => html`<button class="usual" key=${x.id} type="button" aria-label=${`Add ${x.name}, ${facts(x)}`} onClick=${() => addUsual(x)}>
      <${Pic} id=${x.photo} icon=${foodIcon(x.name)} /><span class="add"><${Icon} n="plus" s=${16} /></span><span class="tx"><b>${x.name}</b><small>${num(x.kcal)}<span class="u">kcal</span></small></span></button>`)}</div>`
    : html`<${Empty} title="No usuals yet">Add the things you eat often, then log them with one tap.<//>`}

    <${H2}>${rel === 'Today' ? 'Eaten today' : 'Eaten'}<//>
    ${f.list.length > 0 && html`<div class="card rows">${f.list.map(m => html`<${Swipe} key=${m.id} onDelete=${() => remove(m)}><${Eaten} m=${m} /><//>`)}</div>`}
    <div class="fields" style=${f.list.length ? 'margin-top:10px' : ''}><button class="btn" type="button" onClick=${add}><${Icon} n="plus" s=${18} />Add a meal</button>
      <button class="btn" type="button" onClick=${() => open('sheet', CopyMeals, { date })}><${Icon} n="copy" s=${18} />Copy meals</button></div>

    <${Past} />
  </main>`;
}

// Logs meals of another day again, one or several at a time
function CopyMeals({ date, close }) {
  const of = d => S.byDate.get(d).filter(m => isNum(m.kcal) || isNum(m.protein));
  const days = [...S.byDate.keys()].filter(d => d && d !== date && d <= V.today && of(d).length).sort().reverse().slice(0, 14);
  const [d, go] = useState(days[0]), list = d ? of(d) : [], [sel, setSel] = useState(() => new Set(list.length === 1 ? [list[0].id] : [])), on = list.filter(m => sel.has(m.id));
  const pick = x => { go(x); const l = of(x); setSel(new Set(l.length === 1 ? [l[0].id] : [])); };
  const flip = id => { const n = new Set(sel); n.has(id) ? n.delete(id) : n.add(id); setSel(n); };
  const name = m => m.src === 'excel' ? 'Day total' : m.name, sum = k => on.reduce((a, m) => a + (m[k] || 0), 0);
  const done = () => {
    const at = Date.now(), ids = on.map((m, i) => saveMeal({ at: at + i, date, time: m.time, name: name(m), kcal: m.kcal, protein: m.protein, photo: m.photo, food: m.food }).id);
    close(); toast(ids.length === 1 ? 'Meal copied' : `${ids.length} meals copied`, 'Undo', () => ids.forEach(id => deleteMeal(id)));
  };
  return html`<${Sheet} tall title="Copy meals" close=${close} off=${!on.length} done=${done}>
    ${!days.length ? html`<${Empty} title="Nothing to copy yet">Meals you log on other days show up here.<//>` : html`
    <div class="hs" style="gap:8px;margin-bottom:12px">${days.map(x => html`<button key=${x} class=${'chip nowrap' + (x === d ? ' on' : '')} style="flex:none" type="button" aria-pressed=${x === d} onClick=${() => pick(x)}>${relDay(x, V.today)}</button>`)}</div>
    <div class="card">${list.map(m => html`<button key=${m.id} class=${'row th' + (sel.has(m.id) ? ' on' : '')} style="padding-left:14px" type="button" aria-pressed=${sel.has(m.id)} onClick=${() => flip(m.id)}>
      <${Pic} id=${m.photo} cls="thumb" icon=${foodIcon(m.name)} s=${22} /><span class="lab"><b>${name(m)}</b><small>${facts(m)}</small></span><${Tick} /></button>`)}</div>
    ${list.length > 1 && html`<button class="btn sub" type="button" onClick=${() => setSel(new Set(on.length === list.length ? [] : list.map(m => m.id)))}>${on.length === list.length ? 'Select none' : 'Select all'}</button>`}
    <p class="foot" style="text-align:center">${on.length ? `Adds ${facts({ kcal: sum('kcal'), protein: round(sum('protein'), 1) })} to ${relDay(date, V.today).replace(/^(Today|Yesterday)$/, x => x.toLowerCase())}` : 'Choose what you ate again'}</p>`}<//>`;
}

const remove = m => { const undo = deleteMeal(m.id); toast('Meal deleted', 'Undo', undo); };
const Eaten = ({ m }) => html`<button class="row th" style="padding-left:14px" type="button" onClick=${() => open('sheet', Meal, { meal: m })}>
  <${Pic} id=${m.photo} cls="thumb" icon=${m.src === 'excel' && !m.photo ? 'file-xls' : foodIcon(m.name)} s=${22} />
  <span class="lab"><b>${m.name}</b><small>${[m.time, isNum(m.protein) && `${grams(m.protein)} protein`, m.note].filter(Boolean).join(' · ') || (isNum(m.kcal) ? '' : 'No calories entered')}</small></span>
  <span class="num nowrap c-orange">${isNum(m.kcal) ? html`${num(m.kcal)}<small class="u">kcal</small>` : '–'}</span></button>`;

// ---------- Past days and photos ----------

// A usual logged again carries the same picture, so each picture is shown once, on the day it was taken
function photos(list) {
  const when = m => (m.date || '0') + (m.time || '') + String(m.at || 0).padStart(15, '0'), first = new Map();
  for (const m of list.filter(x => x.photo).sort((a, b) => when(a) < when(b) ? -1 : 1)) if (!first.has(m.photo)) first.set(m.photo, m);
  return [...first.values()];
}

function Past() {
  const days = [...S.byDate.keys()].filter(k => k && k < V.today).sort().reverse(), any = Object.values(S.meals).some(m => m.photo);
  if (!days.length && !any) return null;
  return html`<${H2} side=${any && html`<button class="link" type="button" onClick=${() => open('page', Gallery)}>All photos</button>`}>Past days<//>
    ${days.length > 0 && html`<div class="card rows">${days.slice(0, 7).map(d => html`<${PastDay} key=${d} d=${d} />`)}</div>`}`;
}
function PastDay({ d }) {
  const f = food(S, d);
  return html`<button class="row" type="button" onClick=${() => { goDate(d); scrollTo({ top: 0, behavior: 'smooth' }); }}>
    <span class="lab"><b>${fmtDay(d)}</b><small>${isNum(f.kcal) ? `${num(f.kcal)} kcal${isNum(f.protein) ? ` · ${grams(f.protein)}` : ''}` : 'No total'}</small></span>
    <span style="display:flex;gap:4px;flex:none">${photos(f.list).slice(0, 3).map(m => html`<${Pic} id=${m.photo} cls="thumb" s=${18} />`)}</span></button>`;
}
export function Gallery({ close }) {
  const shots = photos(Object.values(S.meals)).reverse();
  const groups = new Map(); for (const m of shots) { const k = m.date ? fmtMonth(m.date) : 'Before the tracker'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(m); }
  return html`<${Page} title="Photos" close=${close} head="Photos">${[...groups].map(([k, l]) => html`<${H2} side=${html`<span class="side">${l.length}</span>`}>${k}<//>
    <div class="gal">${l.map(m => html`<button type="button" aria-label=${`${m.name}${m.date ? ', ' + fmtDay(m.date) : ''}`} onClick=${() => open('viewer', Viewer, { id: m.id })}><${Pic} id=${m.photo} /></button>`)}</div>`)}
    ${!shots.length && html`<${Empty} title="No photos yet">Photos you add to meals show up here.<//>`}<//>`;
}
export function Viewer({ id, close, out }) {
  const m = S.meals[id], [url, set] = useState(null);
  useEffect(() => { let u; readPhoto(m?.photo, 'photos').then(p => { if (p) { u = URL.createObjectURL(new Blob([p.buf], { type: p.type })); set(u); } }); return () => u && URL.revokeObjectURL(u); }, []);
  if (!m) return null;
  return html`<section class=${'viewer' + (out ? ' out' : '')} role="dialog" aria-label=${m.name}><button class="round" type="button" aria-label="Close" onClick=${close}><${Icon} n="x" s=${20} /></button>
    ${url ? html`<img src=${url} alt=${m.name} />` : html`<div class="grow" />`}
    <div class="cap"><b>${m.name}</b><p class="dim" style="font-size:15px;margin-top:2px">${[m.date && fmtDay(m.date), facts(m), m.note].filter(Boolean).join(' · ')}</p>
      <button class="link" style="margin-top:8px" type="button" onClick=${() => { close(); open('sheet', Meal, { meal: m }); }}>Edit</button></div></section>`;
}

// ---------- One meal ----------

// Finds "~960 kcal, ~52 g protein" or a "Total" row in text copied from a chat. For a range it takes the higher number.
export function readEstimate(text) {
  const s = String(text || '').replace(/\*\*|__|`/g, '').replace(/[\u00a0\u202f]/g, ' ');
  const N = '(\\d{1,3}(?:[ ,.]\\d{3})+(?!\\d)|\\d+(?:[.,]\\d+)?)', R = `${N}(?:\\s*(?:–|-|to|à)\\s*~?\\s*${N})?`;
  const val = m => m ? toNum((m[2] ?? m[1]).replace(/[ ,.](?=\d{3}\b)/g, '')) : null;
  const row = s.split('\n').filter(l => /\btotal\b/i.test(l) && /\d/.test(l)).at(-1);
  let kcal = null, protein = null;
  if (row) {
    kcal = val(new RegExp(R + '\\s*(?:k?cal)', 'i').exec(row)) ?? [...row.matchAll(new RegExp(R + '(?!\\s*g\\b)(?![\\d.,])', 'gi'))].map(val).find(v => v >= 30) ?? null;
    protein = val(new RegExp(R + '\\s*g\\b', 'i').exec(row));
  }
  kcal ??= val(new RegExp(R + '\\s*(?:kcal|calories|cal\\b)', 'i').exec(s));
  protein ??= val(new RegExp(R + '\\s*g\\s*(?:of |de )?prot', 'i').exec(s)) ?? val(new RegExp('prot\\w*[^\\d\\n]{0,14}' + R + '\\s*g\\b', 'i').exec(s));
  return kcal == null && protein == null ? null : { kcal, protein };
}

const QUESTION = 'Estimate the calories and protein of this meal. Use the highest realistic estimate. End with one line: Total: X kcal, Y g protein.';

export function Meal({ meal, date, draft, close }) {
  const [m, set] = useState(() => draft || (meal ? { ...meal } : { date, time: date === V.today ? nowHM() : '', name: '', kcal: null, protein: null, photo: null }));
  const [busy, wait] = useState(false), [keep, setKeep] = useState(!!draft?.keep), base = useRef(null), [part, setPart] = useState(1), file = useRef();
  const now = useRef(m); now.current = m;
  const put = p => { const x = { ...now.current, ...p }; now.current = x; set(x); if (!meal) saveDraft({ ...x, keep }); };
  const typed = () => { const x = now.current; return x.name.trim() || x.photo || isNum(x.kcal) || isNum(x.protein); };
  const leave = () => { const x = { ...now.current, keep }; saveDraft(null); close(); if (!meal && typed()) toast('Meal not saved', 'Reopen', () => open('sheet', Meal, { draft: x, date: x.date })); };
  const ok = (m.name.trim() || isNum(m.kcal) || isNum(m.protein) || m.photo) && !busy;

  const shot = async f => {
    if (!f) return; wait(true);
    try { put({ photo: await putPhoto(await preparePhoto(f)) }); } catch (e) { toast(e?.message?.includes('picture') ? e.message : 'The photo could not be saved'); }
    wait(false);
  };
  const askClaude = async () => {
    const p = await readPhoto(m.photo, 'photos').catch(() => null), pic = p && new File([p.buf], 'meal.jpg', { type: p.type });
    try { if (pic && navigator.canShare?.({ files: [pic] })) { await navigator.share({ files: [pic], text: QUESTION }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
    toast(await copyText(QUESTION) ? 'Question copied. Send it to Claude with the photo' : 'Sharing is not possible here');
  };
  const paste = async () => {
    if (preview) { toast('Pasting works in the installed app'); return; }
    let t = ''; try { t = await navigator.clipboard.readText(); } catch { toast('Allow pasting, or type the numbers'); return; }
    const e = readEstimate(t);
    if (!e) { toast('No calories found in the copied text'); return; }
    base.current = null; setPart(1); put({ kcal: e.kcal ?? m.kcal, protein: e.protein ?? m.protein });
  };
  const like = q => { const n = norm(q); if (n.length < 2) return []; const seen = new Set([n]); return [...S.foods, ...Object.values(S.meals).filter(x => isNum(x.kcal) && x.src !== 'excel').sort((a, b) => b.at - a.at)]
    .filter(x => { const k = norm(x.name); return k.includes(n) && !seen.has(k) && seen.add(k); }).slice(0, 4); };
  const choose = x => { base.current = { kcal: x.kcal, protein: x.protein }; setPart(1); put({ name: x.name, kcal: x.kcal, protein: x.protein, photo: m.photo || x.photo || null }); };
  const portion = k => { setPart(k); const b = base.current; if (b) put({ kcal: isNum(b.kcal) ? Math.round(b.kcal * k) : null, protein: isNum(b.protein) ? round(b.protein * k, 1) : null }); };

  const done = () => {
    const name = m.name.trim() || 'Meal', x = { ...m, name, time: m.time || undefined, date: m.date || '' };
    delete x.keep; saveMeal(x); saveDraft(null);
    if (keep && isNum(m.kcal)) { const f = { id: uid(), name, kcal: m.kcal, protein: m.protein ?? 0, photo: m.photo || undefined }, i = S.foods.findIndex(y => norm(y.name) === norm(name)); save('foods', i < 0 ? [f, ...S.foods] : S.foods.map((y, j) => j === i ? { ...f, id: y.id, photo: f.photo || y.photo } : y)); }
    close();
  };
  const hints = like(m.name);
  return html`<${Sheet} tall title=${meal ? 'Meal' : 'New meal'} close=${leave} off=${!ok} done=${done}>
    <label class=${'photo' + (m.photo ? ' has' : '')} style=${m.photo ? null : 'height:116px'}><input ref=${file} class="sr" type="file" accept="image/*" onChange=${e => { shot(e.currentTarget.files[0]); e.currentTarget.value = ''; }} />
      ${busy ? html`<div class="spin" />` : m.photo ? html`<${Pic} key=${m.photo} id=${m.photo} size="photos" cls="fill" /><span class="corner"><${Icon} n="camera" s=${17} />Change</span>` : html`<span class="in-ph"><${Icon} n="camera" s=${30} />Take or choose a photo</span>`}</label>
    <div class="card" style="margin-top:14px">
      <label class="row big"><span class="lab">Calories</span><${NumIn} id="kcal" value=${m.kcal} live=${v => { base.current = null; put({ kcal: v }); }} onSave=${v => put({ kcal: v })} placeholder="0" min=${0} max=${20000} /><span class="unit">kcal</span></label>
      <label class="row big"><span class="lab">Protein</span><${NumIn} id="protein" dec=${1} value=${m.protein} live=${v => { base.current = null; put({ protein: v }); }} onSave=${v => put({ protein: v })} placeholder="0" min=${0} max=${2000} /><span class="unit">g</span></label>
      <label class="row"><span>Name</span><input id="mname" class="text r" type="text" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" maxlength="120" placeholder="Chicken and rice" value=${m.name} onInput=${e => put({ name: e.currentTarget.value })} onKeyDown=${e => e.key === 'Enter' && e.currentTarget.blur()} /></label></div>
    ${hints.length > 0 && html`<div class="chips" style="margin-top:10px">${hints.map(x => html`<button class="chip" type="button" onClick=${() => choose(x)}>${x.name} · ${num(x.kcal)}</button>`)}</div>`}
    ${base.current && html`<div style="margin-top:10px"><${Seg} label="Portion" value=${part} onPick=${portion} options=${[[.5, 'Half'], [1, 'One'], [1.5, 'One and a half'], [2, 'Two']]} /></div>`}
    <div class="chips" style="margin-top:12px">${m.photo && html`<button class="chip" type="button" onClick=${askClaude}><${Icon} n="ios-share" s=${17} />Ask Claude</button>`}
      <button class="chip" type="button" onClick=${paste}><${Icon} n="clipboard-text" s=${17} />Paste estimate</button></div>
    <div class="card" style="margin-top:14px"><label class="row"><span class="lab">Day</span><input id="mdate" class="pick" type="date" max=${V.today} value=${m.date || ''} onInput=${e => e.currentTarget.value && put({ date: e.currentTarget.value })} /></label>
      <label class="row"><span class="lab">Time</span><input id="mtime" class="pick" type="time" value=${m.time || ''} onInput=${e => put({ time: e.currentTarget.value })} /></label></div>
    <div class="card" style="margin-top:14px"><label class="row"><span class="lab">Keep in usuals</span><${Switch} on=${keep} label="Keep in usuals" onChange=${v => { setKeep(v); if (!meal) saveDraft({ ...now.current, keep: v }); }} /></label></div>
    ${m.note && html`<p class="foot">${m.note}</p>`}
    ${meal && html`<button class="btn sub red" style="margin-top:8px" type="button" onClick=${() => { close(); remove(meal); }}>Delete</button>`}<//>`;
}

// ---------- Usuals ----------

export const Usuals = ({ close }) => html`<${Page} title="Usuals" close=${close} head="Usuals">
  <div class="card rows">${S.foods.map(f => html`<button class="row th" style="padding-left:14px" type="button" onClick=${() => open('sheet', Usual, { id: f.id })}><${Pic} id=${f.photo} cls="thumb" icon=${foodIcon(f.name)} s=${22} />
    <span class="lab"><b>${f.name}</b><small>${facts(f)}</small></span><${Chev} /></button>`)}
    <button class="row act" type="button" onClick=${() => open('sheet', Usual, {})}><${Icon} n="plus" s=${18} />Add a usual</button></div>
  <p class="foot">Tap one on the Food screen to log it. Changing the numbers here does not change past days.</p><//>`;

function Usual({ id, close }) {
  const old = S.foods.find(f => f.id === id), i = S.foods.indexOf(old), [f, set] = useState(old || { name: '', kcal: null, protein: null }), up = p => set(x => ({ ...x, ...p })), [busy, wait] = useState(false);
  const shift = k => { const l = [...S.foods], at = l.findIndex(x => x.id === id); l.splice(Math.min(l.length - 1, Math.max(0, at + k)), 0, l.splice(at, 1)[0]); save('foods', l); };
  const shot = async x => { if (!x) return; wait(true); try { const p = await putPhoto(await preparePhoto(x)); up({ photo: p }); } catch { toast('The photo could not be saved'); } wait(false); };
  const done = () => { const x = { ...f, name: f.name.trim(), protein: f.protein ?? 0, id: old?.id || uid() }; save('foods', old ? S.foods.map(y => y.id === id ? x : y) : [x, ...S.foods]); close(); };
  return html`<${Sheet} title=${old ? 'Usual' : 'New usual'} close=${close} off=${!f.name.trim() || !isNum(f.kcal) || busy} done=${done}>
    <label class=${'photo' + (f.photo ? ' has' : '')} style=${f.photo ? 'height:150px' : 'height:96px'}><input class="sr" type="file" accept="image/*" onChange=${e => { shot(e.currentTarget.files[0]); e.currentTarget.value = ''; }} />
      ${busy ? html`<div class="spin" />` : f.photo ? html`<${Pic} key=${f.photo} id=${f.photo} size="photos" cls="fill" /><span class="corner"><${Icon} n="camera" s=${17} />Change</span>` : html`<span class="in-ph"><${Icon} n="camera" s=${26} />Photo</span>`}</label>
    <div class="card" style="margin:14px 0"><label class="row"><span>Name</span><input id="uname" class="text r" type="text" maxlength="80" autocapitalize="sentences" value=${f.name} placeholder="Greek yogurt" onInput=${e => up({ name: e.currentTarget.value })} /></label>
      <label class="row big"><span class="lab">Calories</span><${NumIn} id="ukcal" value=${f.kcal} live=${v => up({ kcal: v })} onSave=${v => up({ kcal: v })} placeholder="0" min=${0} max=${20000} /><span class="unit">kcal</span></label>
      <label class="row big"><span class="lab">Protein</span><${NumIn} id="uprot" dec=${1} value=${f.protein} live=${v => up({ protein: v })} onSave=${v => up({ protein: v })} placeholder="0" min=${0} max=${2000} /><span class="unit">g</span></label></div>
    ${old && html`<div class="fields" style="margin-bottom:10px"><button class="btn" type="button" disabled=${i <= 0} onClick=${() => shift(-1)}><${Icon} n="arrow-up" s=${18} />Earlier</button><button class="btn" type="button" disabled=${i === S.foods.length - 1} onClick=${() => shift(1)}><${Icon} n="arrow-down" s=${18} />Later</button></div>
      <button class="btn sub red" type="button" onClick=${() => { const before = S.foods; close(); save('foods', S.foods.filter(x => x.id !== id)); toast(`${old.name} removed`, 'Undo', () => save('foods', before)); }}>Remove</button>`}<//>`;
}
