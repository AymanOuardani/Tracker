// Files, sharing, the clipboard and photos.
import { call, native } from './native.js';

const b64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
export const isPhone = /iP(hone|od|ad)|Android/.test(navigator.userAgent);

// Hands a file over: the share sheet on iPhone, with "Save to Files", or a download elsewhere. Returns 'saved' or 'cancelled'.
export async function giveFile(blob, name) {
  if (native) return call('file.share', { name, data: await b64(blob) });
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] }) && isPhone) {
    try { await navigator.share({ files: [file] }); return 'saved'; } catch (e) { if (e?.name === 'AbortError') return 'cancelled'; }
  }
  const a = document.createElement('a'), url = URL.createObjectURL(blob);
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return 'saved';
}
export const sharePicture = (blob, name) => giveFile(blob, name);

export async function copyText(text) {
  if (native) { try { await call('copy', { text }); return true; } catch { return false; } }
  try { await navigator.clipboard.writeText(text); return true; } catch { /* older way below */ }
  const t = document.createElement('textarea');
  t.value = text; t.style.cssText = 'position:fixed;opacity:0;top:0'; document.body.append(t); t.select();
  const ok = document.execCommand('copy'); t.remove(); return ok;
}

export async function pasteText() {
  if (native) return (await call('paste')) || '';
  return navigator.clipboard.readText();
}
// A meal photo and a question for whatever assistant is on the phone. The person chooses the app in the share sheet.
export async function askWithPhoto(photo, text) {
  if (native) return call('file.share', { name: 'meal.jpg', data: photo ? await b64(new Blob([photo.buf])) : '', text });
  const file = photo && new File([photo.buf], 'meal.jpg', { type: photo.type || 'image/jpeg' });
  if (file && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], text }); return 'saved'; } catch (e) { if (e?.name === 'AbortError') return 'cancelled'; } }
  return await copyText(text) ? 'copied' : 'failed';
}

export function pickFile(accept) {
  return new Promise(res => {
    const i = document.createElement('input');
    i.type = 'file'; if (accept) i.accept = accept;
    i.style.cssText = 'position:fixed;left:-99px;opacity:0'; document.body.append(i);
    i.onchange = () => { res(i.files[0] || null); i.remove(); };
    i.oncancel = () => { res(null); i.remove(); };
    i.click();
  });
}

async function draw(src, w, h, cover) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'), sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height;
  x.imageSmoothingQuality = 'high';
  if (cover) { const s = Math.min(sw, sh); x.drawImage(src, (sw - s) / 2, (sh - s) / 2, s, s, 0, 0, w, h); } else x.drawImage(src, 0, 0, w, h);
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', cover ? .78 : .82));
  c.width = c.height = 0;                       // frees the memory at once on iPhone
  if (!b) throw new Error('no image');
  return b.arrayBuffer();
}
const image = blob => new Promise((res, rej) => {
  const i = new Image(), u = URL.createObjectURL(blob);
  i.onload = () => { URL.revokeObjectURL(u); res(i); }; i.onerror = () => { URL.revokeObjectURL(u); rej(new Error('This picture could not be read.')); }; i.src = u;
});
const THUMB = 264;
// A 24 MP photo becomes about 200 KB, plus a small square for lists. Drawing it again also drops the place and time stored in the file.
export async function preparePhoto(blob, long = 1280) {
  const i = await image(blob), k = Math.min(1, long / Math.max(i.naturalWidth, i.naturalHeight));
  return { full: await draw(i, Math.round(i.naturalWidth * k), Math.round(i.naturalHeight * k)), thumb: await draw(i, THUMB, THUMB, true), type: 'image/jpeg' };
}
