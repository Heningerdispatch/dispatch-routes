// Read a vendor invoice from a photo, on the phone or computer itself (Tesseract, free, nothing sent anywhere):
// the invoice #, and each item line (part #, what, qty, price each, amount). Always shown for checking before it's used.
const LIB = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
let libP = null, workerP = null;
const loadLib = () => libP || (libP = new Promise((ok, no) => { if (window.Tesseract) return ok(window.Tesseract); const s = document.createElement('script'); s.src = LIB; s.onload = () => ok(window.Tesseract); s.onerror = () => { libP = null; no(new Error('Couldn’t load the invoice reader. Check the connection and try again.')); }; document.head.appendChild(s); }));
const getWorker = async onStep => { if (!workerP) workerP = (async () => { const T = await loadLib(); return T.createWorker('eng', 1, { logger: m => onStep && m.status && onStep(m.status, m.progress) }); })().catch(e => { workerP = null; throw e; }); return workerP; };

// Grey, contrast-stretched and at a readable size: much better reads from phone photos.
async function prep(src) {
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Couldn’t open that picture')); i.src = typeof src === 'string' ? src : URL.createObjectURL(src); });
  const w = Math.min(2400, Math.max(1400, img.naturalWidth)), h = Math.round(img.naturalHeight * w / img.naturalWidth);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h), p = d.data; let lo = 255, hi = 0; const gr = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < p.length; i += 4, j++) { const v = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) | 0; gr[j] = v; }
  const hist = new Array(256).fill(0); gr.forEach(v => hist[v]++); let acc = 0; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > gr.length * 0.005) { lo = v; break; } } acc = 0; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > gr.length * 0.005) { hi = v; break; } }
  lo = Math.min(lo, 110); hi = Math.max(hi, 190);   // paper is mostly white: never stretch so far that the print disappears
  const k = 255 / Math.max(1, hi - lo); for (let i = 0, j = 0; i < p.length; i += 4, j++) { const v = Math.max(0, Math.min(255, (gr[j] - lo) * k)); p[i] = p[i + 1] = p[i + 2] = v; }
  g.putImageData(d, 0, 0); return c;
}

const MONEY = /\$?\s?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}(?!\d)/g;
const money = s => +String(s).replace(/[$,\s]/g, '');
const TOTALS = /\b(sub\s*-?\s*total|invoice\s+total|grand\s+total|total|sales\s+tax|gst|pst|hst|tax|balance|amount\s+due|freight|shipping|deposit|paid|change|tendered)\b/i;

// One invoice's text → { invNo, lines, subtotal, total }
export function parseInvoice(text) {
  const rows = String(text || '').split(/\r?\n/).map(l => l.replace(/[|]/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  let invNo = '', subtotal = null, total = null; const lines = [];
  for (const [i, l] of rows.entries()) {
    if (!invNo) { const m = l.match(/\binvoice\b\s*(?:#|no\.?|number)?\s*:?\s*([A-Z]{0,3}-?\d{4,}[A-Z0-9-]*)/i) || (/^invoice\b/i.test(l) ? (rows[i + 1] || '').match(/^\s*([A-Z]{0,3}-?\d{4,})\b/) : null); if (m) invNo = m[1]; }
    const ms = l.match(MONEY) || [];
    // Freight / shipping / fees at the bottom: a cost line of its own (not stock), not a total.
    if (/\b(freight|shipping|delivery|courier|environmental|eco ?fee|handling|surcharge|core charge)\b/i.test(l) && !/sub\s*-?\s*total|grand|invoice\s+total|amount\s+due|balance/i.test(l) && ms.length) { const v = money(ms[ms.length - 1]); if (v > 0) { const nm = (l.slice(0, l.search(/\$?\s?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}(?!\d)/)).replace(/[:\s\d]+$/, '').trim()) || 'Freight'; lines.push({ part: '', desc: nm, qty: 1, ship: 1, each: v, amount: v, fee: true }); } continue; }
    if (TOTALS.test(l)) { const v = ms.length ? money(ms[ms.length - 1]) : null; if (v != null) { if (/sub|invoice\s+total/i.test(l) && subtotal == null) subtotal = v; else if (/grand|amount due|balance|^total/i.test(l)) total = v; } continue; }
    if (ms.length < 2) continue;
    const amount = money(ms[ms.length - 1]), each = money(ms[ms.length - 2]); if (!(amount > 0)) continue;
    const head = l.slice(0, l.search(/\$?\s?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}(?!\d)/)).trim();
    let toks = head.split(' ').filter(Boolean);
    // Trailing whole numbers before the prices are the quantities (ordered / back-ordered / shipped).
    const ints = []; while (toks.length && /^\d{1,4}$/.test(toks[toks.length - 1])) ints.unshift(+toks.pop());
    let part = ''; if (toks.length > 1 && /\d/.test(toks[0]) && toks[0].length >= 4) part = toks.shift().toUpperCase();
    if (part && toks.length > 1 && /^[A-Z]{2,5}$/.test(toks[0])) toks.shift();   // a vendor line / class code like "GRAP"
    const desc = toks.join(' ').replace(/^[^A-Za-z0-9(]+|[-–:.,\s]+$/g, '');
    let qty = each > 0 ? Math.round(amount / each * 100) / 100 : (ints[0] || 1); if (Math.abs(qty - Math.round(qty)) < 0.02) qty = Math.round(qty);
    const ship = ints.length >= 2 && ints[ints.length - 1] <= qty ? ints[ints.length - 1] : qty;
    lines.push({ part, desc: desc || part, qty, ship, each: Math.round((each > 0 ? each : amount / (qty || 1)) * 10000) / 10000, amount });
  }
  return { invNo, lines, subtotal, total };
}

export async function readInvoice(src, onStep) {
  onStep && onStep('Getting the reader ready (first time can take a minute)…');
  const w = await getWorker((s, p) => onStep && onStep(/recogn/i.test(s) ? `Reading the invoice… ${Math.round((p || 0) * 100)}%` : 'Getting the reader ready…'));
  const c = await prep(src); const { data } = await w.recognize(c);
  return { ...parseInvoice(data.text), text: data.text };
}

// A long invoice or receipt taken in parts (top to bottom, with some overlap): read each part, join the text,
// and drop the lines repeated where one part overlaps the next, so no item is counted twice.
const norm = l => String(l).toLowerCase().replace(/[^a-z0-9]/g, '');
export function joinParts(texts) {
  let out = [];
  for (const t of texts) {
    const rows = String(t || '').split(/\r?\n/).filter(x => x.trim());
    if (!out.length) { out = rows; continue; }
    // Longest run at the start of this part that matches the end of what we have (up to 15 lines of overlap).
    const tail = out.slice(-15).map(norm); let skip = 0;
    for (let k = Math.min(15, rows.length); k > 0; k--) { const head = rows.slice(0, k).map(norm); const at = tail.length - k; if (at >= 0 && head.every((h, j) => h === tail[at + j] || (h.length > 6 && tail[at + j] && (h.includes(tail[at + j]) || tail[at + j].includes(h))))) { skip = k; break; } }
    // Otherwise any single line that's already among the last lines (OCR'd the same way twice).
    const recent = new Set(tail.filter(x => x.length > 6));
    out = out.concat(rows.slice(skip).filter((r, j) => !(j < 6 && recent.has(norm(r)))));
  }
  return out.join('\n');
}
export async function readInvoiceParts(srcs, onStep) {
  srcs = (srcs || []).filter(Boolean); if (srcs.length < 2) return readInvoice(srcs[0], onStep);
  onStep && onStep('Getting the reader ready (first time can take a minute)…');
  let part = 1; const w = await getWorker((s, p) => onStep && onStep(/recogn/i.test(s) ? `Reading part ${part} of ${srcs.length}… ${Math.round((p || 0) * 100)}%` : 'Getting the reader ready…'));
  const texts = []; for (const s of srcs) { const c = await prep(s); const { data } = await w.recognize(c); texts.push(data.text); part++; }
  const text = joinParts(texts); return { ...parseInvoice(text), text, parts: srcs.length };
}
