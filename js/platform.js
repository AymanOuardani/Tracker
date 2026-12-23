// The phone around the app: files, sharing, clipboard, photos.
export const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const isIOS = /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const embedded = (() => { try { return self !== top; } catch { return true; } })();
export const preview = !!document.querySelector('meta[name="tracker-seed"]');

// Hands a file to the phone: the share sheet on iPhone ("Save to Files"), a download elsewhere.
// Returns 'saved' or 'cancelled'. Call it straight from a tap.
export async function giveFile(blob, name) {
  if (preview) {
    const d = await globalThis.claude?.use?.('downloads').catch(() => null);
    if (!d) throw new Error('Saving files is not possible in this preview.');
    try { await d.save({ filename: name, data: blob }); return 'saved'; }
    catch (e) { if (e?.code === 'declined') return 'cancelled'; throw new Error('The file could not be saved here.'); }
  }
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] }) && (isIOS || /Android/.test(navigator.userAgent))) {
    try { await navigator.share({ files: [file] }); return 'saved'; }
    catch (e) { if (e?.name === 'AbortError') return 'cancelled'; if (standalone() && isIOS) throw new Error('The share sheet did not open. Try again.'); }
  }
  const a = document.createElement('a'), url = URL.createObjectURL(blob);
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return 'saved';
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* older way below */ }
  const t = document.createElement('textarea');
  t.value = text; t.style.cssText = 'position:fixed;opacity:0;top:0'; document.body.append(t); t.select();
  const ok = document.execCommand('copy'); t.remove(); return ok;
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
// A 24 MP photo becomes about 200 KB, plus a small square for lists
export async function preparePhoto(blob, long = 1280) {
  const i = await image(blob), k = Math.min(1, long / Math.max(i.naturalWidth, i.naturalHeight));
  return { full: await draw(i, Math.round(i.naturalWidth * k), Math.round(i.naturalHeight * k)), thumb: await draw(i, THUMB, THUMB, true), type: 'image/jpeg' };
}
export const thumbOf = async (buf, type) => draw(await image(new Blob([buf], { type })), THUMB, THUMB, true);
