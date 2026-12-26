// The week as a picture to share: black, with the colours of the habits that were kept.
import { BOX, EYE, WOLF } from './mark.js';
import { FILL } from './colors.js';
import { APP } from './config.js';
import { ICONS } from './icons.js';
import { WD } from './util.js';

const FONT = 'Rubik, system-ui, sans-serif';
const cut = (x, text, max) => { if (x.measureText(text).width <= max) return text; let t = text; while (t && x.measureText(t + '…').width > max) t = t.slice(0, -1); return t.trimEnd() + '…'; };

export async function weekPicture({ w, list, title }) {
  await Promise.all([document.fonts.load(`800 40px Rubik`), document.fonts.load('600 40px Rubik')]).catch(() => {});
  const W = 1080, H = 1350, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W; c.height = H;
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  // The wolf, filled from the feet up with every habit kept at least 4 times out of 5
  const k = 470 / BOX.h, mark = new Path2D(WOLF + EYE), kept = list.filter(l => l.pct >= .8), h = BOX.h / Math.max(1, list.length);
  x.save(); x.translate(80, 84); x.scale(k, k); x.translate(-BOX.x, -BOX.y); x.clip(mark, 'evenodd');
  x.fillStyle = '#333'; x.fillRect(BOX.x, BOX.y, BOX.w, BOX.h);
  kept.forEach((l, i) => { x.fillStyle = FILL[l.h.color]; x.fillRect(BOX.x, BOX.y + BOX.h - (i + 1) * h, BOX.w, h + 1); }); x.restore();
  x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.letterSpacing = '-6px';
  x.font = `800 210px ${FONT}`; const pct = w.habits == null ? '–' : String(Math.round(w.habits * 100)); x.fillText(pct, 540, 330); const at = 540 + x.measureText(pct).width; x.letterSpacing = '-2px'; x.font = `700 96px ${FONT}`; x.fillStyle = '#a6a6a6'; x.fillText('%', at + 6, 330);
  x.letterSpacing = '0px'; x.fillStyle = '#fff'; x.font = `700 46px ${FONT}`; x.fillText('of my goals', 546, 404); x.fillStyle = '#a6a6a6'; x.font = `500 40px ${FONT}`; x.fillText(title, 546, 464); x.fillText(`${w.full} full ${w.full === 1 ? 'day' : 'days'}`, 546, 518);
  // One line a habit, seven squares each
  const rows = [...list].sort((a, b) => b.pct - a.pct).slice(0, 8), top = 640, step = Math.min(78, 560 / Math.max(1, rows.length)), box = 48, gap = 10, right = W - 80 - 7 * box - 6 * gap;
  x.font = `600 24px ${FONT}`; x.fillStyle = '#787878'; x.textAlign = 'center'; WD.forEach((d, i) => x.fillText(d[0], right + i * (box + gap) + box / 2, top - 18)); x.textAlign = 'left';
  rows.forEach((l, r) => {
    const y = top + r * step; x.save(); x.translate(80, y + 3); x.scale(42 / 256, 42 / 256); x.fillStyle = FILL[l.h.color]; x.fill(new Path2D(ICONS[l.h.icon])); x.restore();
    x.fillStyle = '#fff'; x.font = `600 36px ${FONT}`; x.fillText(cut(x, l.h.name, right - 80 - 88), 142, y + 37);
    l.days.forEach((on, i) => { x.fillStyle = on ? FILL[l.h.color] : '#262626'; x.beginPath(); x.roundRect(right + i * (box + gap), y, box, box, 14); x.fill(); });
  });
  x.save(); x.translate(80, H - 118); const m = 56 / BOX.h; x.scale(m, m); x.translate(-BOX.x, -BOX.y); x.fillStyle = '#fff'; x.fill(mark, 'evenodd'); x.restore();
  x.fillStyle = '#fff'; x.font = `800 44px ${FONT}`; x.letterSpacing = '-1px'; x.fillText(APP.name, 142, H - 74);
  const b = await new Promise(r => c.toBlob(r, 'image/png')); c.width = c.height = 0;
  if (!b) throw new Error('The picture could not be made.');
  return b;
}
