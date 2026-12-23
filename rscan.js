// Receipt scanner: take a photo of a receipt and keep it readable.
// - Finds the receipt (light paper on a darker table) and crops to it, so it's not a far-away picture.
// - "Scanned" look: shadows taken out, grey background turned white, faded thermal print darkened (like a scanner app).
// - Long receipts: take it in parts, top to bottom. Each part is kept full width; very tall parts are cut into pages,
//   so the text stays big enough to read when printed (instead of one long picture shrunk to fit).
// scanReceipt({ title }) → Promise of an array of JPEG data URLs (top to bottom), or null if cancelled.
import { esc, toast } from './common.js';

const MAXW = 1100, PAGE_H = 1750, MAX_MB = 0.7;   // pages about 1.6× taller than wide: print big enough to read on a letter page

function loadImg(file) {
  return new Promise((ok, bad) => { const u = URL.createObjectURL(file), i = new Image();
    i.onload = () => { ok(i); setTimeout(() => URL.revokeObjectURL(u), 1000); }; i.onerror = () => { URL.revokeObjectURL(u); bad(new Error('That file isn’t a photo the phone can open.')); }; i.src = u; });
}
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

// Otsu threshold of a grey histogram.
function otsu(hist, n) {
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = 0, t = 128;
  for (let i = 0; i < 256; i++) { wB += hist[i]; if (!wB) continue; const wF = n - wB; if (!wF) break; sB += i * hist[i];
    const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2; if (v > best) { best = v; t = i; } }
  return { t, sep: Math.sqrt(best / (n * n)) };
}
// The longest run of values above the cut.
function run(arr, cut) { let bs = 0, be = -1, s = -1; for (let i = 0; i <= arr.length; i++) { const on = i < arr.length && arr[i] > cut; if (on && s < 0) s = i; if (!on && s >= 0) { if (i - s > be - bs + 1) { bs = s; be = i - 1; } s = -1; } } return [bs, be]; }

// Where the receipt is in the photo (in the photo's own pixels), or the whole photo if it can't tell.
export function findPaper(img) {
  const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height, k = Math.min(1, 700 / Math.max(W, H));
  const w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k)), c = cv(w, h), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h), hist = new Array(256).fill(0);
  for (let i = 0, j = 0; i < d.length; i += 4, j++) { const v = (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10 | 0; g[j] = v; hist[v]++; }
  const { t, sep } = otsu(hist, w * h), whole = { x: 0, y: 0, w: W, h: H, found: false };
  if (sep < 18) return whole;   // no clear light paper on a darker background
  const col = new Float32Array(w); for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (g[yy * w + xx] > t) col[xx]++;
  for (let xx = 0; xx < w; xx++) col[xx] /= h;
  const [c0, c1] = run(col, 0.25); if (c1 - c0 < w * 0.12) return whole;
  const row = new Float32Array(h); for (let yy = 0; yy < h; yy++) { let n = 0; for (let xx = c0; xx <= c1; xx++) if (g[yy * w + xx] > t) n++; row[yy] = n / (c1 - c0 + 1); }
  const [r0, r1] = run(row, 0.45); if (r1 - r0 < h * 0.12) return whole;
  const padX = (c1 - c0) * 0.02, padY = (r1 - r0) * 0.01;
  const bx = Math.max(0, c0 - padX), by = Math.max(0, r0 - padY), bw = Math.min(w, c1 + padX + 1) - bx, bh = Math.min(h, r1 + padY + 1) - by;
  if (bw * bh > w * h * 0.94) return whole;
  return { x: bx / k, y: by / k, w: bw / k, h: bh / k, found: true };
}

// Crop, then the "scanned" look: divide by the blurred background (takes out shadows and the grey of the paper), then darken the print.
export function processPart(img, { scan = true, rect = null } = {}) {
  const r = rect || findPaper(img), k = Math.min(1, MAXW / r.w), w = Math.round(r.w * k), h = Math.round(r.h * k);
  const c = cv(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high';
  x.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, w, h);
  if (!scan) return c;
  const sm = cv(Math.ceil(w / 28), Math.ceil(h / 28)), sx = sm.getContext('2d'); sx.imageSmoothingQuality = 'high'; sx.drawImage(c, 0, 0, sm.width, sm.height);
  // grow the light background over the print (max filter on the small copy) so letters don't get counted as background
  const sd = sx.getImageData(0, 0, sm.width, sm.height), a = sd.data, sw = sm.width, shh = sm.height, gb = new Uint8Array(sw * shh);
  for (let i = 0, j = 0; i < a.length; i += 4, j++) gb[j] = (a[i] * 3 + a[i + 1] * 6 + a[i + 2]) / 10;
  const hs = new Array(256).fill(0); gb.forEach(v => hs[v]++); const T = otsu(hs, gb.length).t;   // paper vs table, on the small copy
  const mx = new Uint8Array(sw * shh); for (let yy = 0; yy < shh; yy++) for (let xx = 0; xx < sw; xx++) { let m = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X2 = xx + dx, Y2 = yy + dy; if (X2 >= 0 && Y2 >= 0 && X2 < sw && Y2 < shh) m = Math.max(m, gb[Y2 * sw + X2]); } mx[yy * sw + xx] = m; }
  for (let j = 0, i = 0; j < mx.length; j++, i += 4) { a[i] = a[i + 1] = a[i + 2] = mx[j]; } sx.putImageData(sd, 0, 0);
  const bg = cv(w, h), bx = bg.getContext('2d', { willReadFrequently: true }); bx.imageSmoothingQuality = 'high'; bx.drawImage(sm, 0, 0, w, h);
  const B = bx.getImageData(0, 0, w, h).data, im = x.getImageData(0, 0, w, h), D = im.data;
  const fx = sw / w, fy = shh / h, N = w * h, G = new Uint8Array(N);
  for (let i = 0, px = 0; px < N; i += 4, px++) G[px] = (D[i] * 3 + D[i + 1] * 6 + D[i + 2]) / 10;
  // the table around the receipt: dark pixels joined to the edge of the picture (the print inside is cut off from the edge by the white paper)
  const out = new Uint8Array(N), T2 = Math.min(200, T + 20), st = [];
  const push = q => { if (!out[q] && G[q] < T2) { out[q] = 1; st.push(q); } };
  for (let xx = 0; xx < w; xx++) { push(xx); push((h - 1) * w + xx); } for (let yy = 0; yy < h; yy++) { push(yy * w); push(yy * w + w - 1); }
  while (st.length) { const q = st.pop(), xx = q % w; if (xx > 0) push(q - 1); if (xx < w - 1) push(q + 1); if (q >= w) push(q - w); if (q < N - w) push(q + w); }
  for (let i = 0, px = 0; i < D.length; i += 4, px++) {
    const v = G[px], cell = gb[Math.min(shh - 1, ((px / w | 0) * fy) | 0) * sw + Math.min(sw - 1, ((px % w) * fx) | 0)];
    const b = out[px] || (cell < T && v < T + 25) ? 0 : B[i];
    // table showing around the edges (dark background, not paper): white, so it prints clean
    const rr = Math.min(1, v / Math.max(40, b) * 1.12), o = b < 95 ? 255 : 255 * Math.pow(rr, 2.9);
    D[i] = D[i + 1] = D[i + 2] = o;
  }
  x.putImageData(im, 0, 0);
  return c;
}

export function rotate(c, deg = 90) {
  const o = cv(deg % 180 ? c.height : c.width, deg % 180 ? c.width : c.height), x = o.getContext('2d');
  x.translate(o.width / 2, o.height / 2); x.rotate(deg * Math.PI / 180); x.drawImage(c, -c.width / 2, -c.height / 2); return o;
}

// One part → one or more pages (JPEG), each small enough for the database.
export function toPages(c) {
  const out = [], n = Math.max(1, Math.ceil(c.height / PAGE_H)), ph = Math.ceil(c.height / n);
  for (let i = 0; i < n; i++) {
    const y = i * ph, hh = Math.min(ph, c.height - y), p = cv(c.width, hh); p.getContext('2d').drawImage(c, 0, y, c.width, hh, 0, 0, c.width, hh);
    let q = 0.78, u = p.toDataURL('image/jpeg', q); while (u.length > MAX_MB * 1.37e6 && q > 0.35) { q -= 0.1; u = p.toDataURL('image/jpeg', q); }
    out.push(u);
  }
  return out;
}

const CSS = `.rsc{position:fixed;inset:0;z-index:9999;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#111a22;color:#fff;display:flex;flex-direction:column;font:15px system-ui,-apple-system,sans-serif}
.rsc .rh{display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top)) 12px 10px;background:#1b2733}.rsc .rh b{flex:1;font-size:17px}
.rsc .rb{flex:1;overflow:auto;padding:12px}.rsc .rf{padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:#1b2733;display:grid;gap:8px}
.rsc button,.rsc label.bt{min-height:46px;border-radius:10px;border:1px solid #3a4b5c;background:#24323f;color:#fff;font:600 15px system-ui;padding:0 14px;display:flex;align-items:center;justify-content:center;gap:6px;cursor:pointer}
.rsc .pri{background:#1f6bb5;border-color:#1f6bb5}.rsc .two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.rsc .tip{background:#1b2733;border-radius:10px;padding:10px 12px;font-size:14px;line-height:1.45;color:#c9d4de}
.rsc .pt{background:#1b2733;border-radius:10px;padding:8px;margin:10px 0}.rsc .pt img{display:block;width:100%;background:#fff;border-radius:4px}
.rsc .pth{display:flex;align-items:center;gap:6px;margin-bottom:6px}.rsc .pth b{flex:1}.rsc .pth button{min-height:36px;padding:0 10px;font-size:14px}
.rsc .sw{display:flex;gap:6px}.rsc .sw button{flex:1;min-height:38px}.rsc .sw .on{background:#fff;color:#111a22}.rsc input[type=file]{display:none}.rsc[open]{display:flex}.rsc::backdrop{background:#111a22}`;

export function scanReceipt({ title = 'Scan the receipt' } = {}) {
  return new Promise(resolve => {
    if (!document.getElementById('rscCss')) { const st = document.createElement('style'); st.id = 'rscCss'; st.textContent = CSS; document.head.appendChild(st); }
    // a dialog of its own, so it shows on top of any open pop-up (the receipt form)
    const ov = document.createElement('dialog'); ov.className = 'rsc'; document.body.appendChild(ov); ov.showModal(); ov.addEventListener('cancel', e => { e.preventDefault(); done(null); });
    const parts = []; let scan = true, busy = false;   // parts: { img, rect, rot, c }
    const done = v => { try { ov.close(); } catch (e) {} ov.remove(); resolve(v); };
    const build = p => { let c = processPart(p.img, { scan, rect: p.rect }); for (let i = 0; i < p.rot; i += 90) c = rotate(c); p.c = c; };
    const draw = () => {
      ov.innerHTML = `<div class="rh"><button type="button" id="rsX">Cancel</button><b>${esc(title)}</b></div>
        <div class="rb">${parts.length ? '' : `<div class="tip"><b>For a readable receipt:</b><br>• Lay it flat on a dark table or the truck seat.<br>• Hold the phone straight above it and fill the screen with the receipt.<br>• <b>Long receipt?</b> Take it in parts, top to bottom, with a little overlap. Tap <b>Add the next part</b> after each one.</div>`}
          ${parts.length ? `<div class="sw"><button type="button" data-sc="1" class="${scan ? 'on' : ''}">📄 Scanned (easier to read)</button><button type="button" data-sc="0" class="${scan ? '' : 'on'}">🖼 Photo</button></div>` : ''}
          ${parts.map((p, i) => `<div class="pt"><div class="pth"><b>${parts.length > 1 ? `Part ${i + 1} of ${parts.length}` : 'Receipt'}${p.rect.found ? '' : ' <span style="font-weight:400;color:#f0c36d">· couldn’t find the edges: use a darker table</span>'}</b><button type="button" data-rot="${i}">↻ Turn</button><button type="button" data-del="${i}">✕</button></div><img src="${p.c.toDataURL('image/jpeg', .6)}" alt="Receipt part ${i + 1}"></div>`).join('')}
          ${busy ? '<p style="text-align:center">Working on the photo…</p>' : ''}</div>
        <div class="rf"><div class="two"><label class="bt ${parts.length ? '' : 'pri'}">📷 ${parts.length ? 'Add the next part' : 'Take a photo'}<input type="file" accept="image/*" capture="environment" id="rsCam"></label><label class="bt">🖼 From photos<input type="file" accept="image/*" multiple id="rsLib"></label></div>
          ${parts.length ? `<button type="button" class="pri" id="rsOk">✓ Use ${parts.length > 1 ? `these ${parts.length} parts` : 'this receipt'}</button>` : ''}</div>`;
      ov.querySelector('#rsX').onclick = () => done(null);
      const add = async files => { busy = true; draw();
        for (const f of files) { try { const img = await loadImg(f), p = { img, rect: findPaper(img), rot: 0 }; build(p); parts.push(p); } catch (e) { toast(e.message || 'Couldn’t read that photo', 'bad'); } }
        busy = false; draw(); const b = ov.querySelector('.rb'); if (b) b.scrollTop = b.scrollHeight; };
      ov.querySelector('#rsCam').onchange = e => { const f = [...e.target.files]; if (f.length) add(f); };
      ov.querySelector('#rsLib').onchange = e => { const f = [...e.target.files]; if (f.length) add(f); };
      ov.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => { scan = b.dataset.sc === '1'; parts.forEach(build); draw(); });
      ov.querySelectorAll('[data-rot]').forEach(b => b.onclick = () => { const p = parts[+b.dataset.rot]; p.rot = (p.rot + 90) % 360; build(p); draw(); });
      ov.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { parts.splice(+b.dataset.del, 1); draw(); });
      const ok = ov.querySelector('#rsOk'); if (ok) ok.onclick = () => done(parts.flatMap(p => toPages(p.c)));
    };
    draw();
  });
}
