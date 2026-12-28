// Inventory: parts and supplies kept in stock (tires, filters, oil, ice melt…).
// Purchases are still expensed when bought (coding stays 5000/6000); this tracks quantities on the shelf and which unit or job used them.
//   inv/{id}   = { name, partNo, cat, uom, loc, min, qty, cost (average), vendor, active, by, at }
//   invtx/{id} = { itemId, item, kind: 'in'|'use'|'return'|'adjust', qty, cost, value, assetId, unit, woId, woNo, poId, poNo, job, note, by, at }
//     in = into stock (from a PO or by hand), use = taken out for a unit / work order / job, return = back on the shelf, adjust = count fix (+/-)
import { $, $$, esc, t12, day, toast, errText, twoTap } from './common.js';
import { assetList, assetLabel, assetByUnit } from './assets.js';
import { unitPick, wirePick } from './unitpick.js';
import { scanCode } from './scan.js';
import { labelDialog, binLink, readScan } from './labels.js';
const assetById = id => assetList().find(a => a.id === id) || null;
import { header as pkHeader, printDoc as pkPrint } from './printkit.js';

// Units of measure: [stored name, short form shown after a number, "per" word for costs]. Liquids are in litres.
export const UOMS = [['each', 'ea', 'each'], ['litre', 'L', 'litre'], ['kg', 'kg', 'kg'], ['tonne', 't', 'tonne'], ['metre', 'm', 'metre'], ['foot', 'ft', 'foot'],
  ['bag', 'bags', 'bag'], ['pail', 'pails', 'pail'], ['jug', 'jugs', 'jug'], ['drum', 'drums', 'drum'], ['tube', 'tubes', 'tube'], ['can', 'cans', 'can'],
  ['box', 'boxes', 'box'], ['case', 'cases', 'case'], ['roll', 'rolls', 'roll'], ['pair', 'pairs', 'pair'], ['set', 'sets', 'set']];
const uomOf = it => { const u = String((it && it.uom) || 'each').toLowerCase().trim(); return u === 'litres' || u === 'liter' || u === 'liters' || u === 'l' ? 'litre' : u; };
export const uomShort = it => { const u = uomOf(it), m = UOMS.find(x => x[0] === u); return m ? m[1] : u; };
const uomPer = it => { const u = uomOf(it), m = UOMS.find(x => x[0] === u); return m ? m[2] : u; };
const UOM_DEF = { 'Oils & fluids': 'litre', 'Ice melt & sand': 'bag' };
const uomSel = (id, sel) => { const v = uomOf({ uom: sel }), known = UOMS.some(x => x[0] === v);
  return `<select id="${id}">${UOMS.map(([k, sh]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${k === 'litre' ? 'litres (L)' : k === 'each' ? 'each (ea)' : k}</option>`).join('')}${known ? '' : `<option value="${esc(v)}" selected>${esc(v)}</option>`}</select>`; };
// Barcodes and supplier SKUs on an item (several allowed). Lookups check the part # too, so the same item is never made twice.
const codesOf = x => [...(x.codes || []), x.partNo].filter(Boolean).map(c => String(c).trim().toUpperCase());
export const findByCode = code => { const r = readScan(code); if (r.inv) return invItems().find(x => x.id === r.inv) || null;   // a bin's QR label
  const c = String(code || '').trim().toUpperCase(); return c ? invItems().find(x => codesOf(x).includes(c)) : null; };
const addCode = async (it, code) => { const c = String(code || '').trim(); if (!c || codesOf(it).includes(c.toUpperCase())) return; const codes = [...(it.codes || []), c];
  await I.ctx.backend.update('inv/' + it.id, { codes }); I.items = I.items.map(x => x.id === it.id ? { ...x, codes } : x); };
// Invoice lines that are usually not shelf stock: freight and fees, and shop consumables. They default to "not for stock" (you can still change it).
export const isSupplyLine = t => /freight|shipping|delivery|courier|environmental|enviro fee|eco ?fee|core (charge|deposit)|handling|surcharge|hazmat|disposal fee|levy|\brags?\b|shop towel|paper towel|gloves?\b|zip ?ties?|cable ties?|brake ?clean|wd-?40|degreaser|cleaner|\bwipes\b|sandpaper|abrasive|duct tape|electrical tape|tape\b|spray paint|marking paint|hand soap|absorbent|loctite|thread ?lock|shrink ?tub|wire nuts?|consumab|shop suppl/i.test(String(t || ''));
export const INV_CATS = ['Tires', 'Filters', 'Oils & fluids', 'Blades & cutting edges', 'Parts', 'Ice melt & sand', 'Shop supplies', 'Other'];
const guessCat = t => { t = String(t || '').toLowerCase(); return /tire|tyre/.test(t) ? 'Tires' : /filter/.test(t) ? 'Filters' : /oil|fluid|grease|coolant|antifreeze|def\b|hydraulic/.test(t) ? 'Oils & fluids' : /blade|edge|tine|chain/.test(t) ? 'Blades & cutting edges' : /salt|ice ?melt|sand|grit/.test(t) ? 'Ice melt & sand' : /glove|rag|shop|towel|cleaner/.test(t) ? 'Shop supplies' : 'Parts'; };
const LOCS = ['Shop', 'Yard', 'Sand yard', 'Truck'];
const I = { ctx: null, items: [], tx: [], unsubs: [], q: '', cat: '' };
const money = n => '$' + (Math.round((n || 0) * 100) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = n => (Math.round((+n || 0) * 100) / 100).toString();
const me = () => I.ctx.me(), pn = id => (I.ctx.pname ? I.ctx.pname(id) : id) || '';
const byName = (a, b) => String(a.name).localeCompare(String(b.name), undefined, { numeric: true });
export const invItems = () => I.items.filter(x => x.active !== false).sort(byName);
export const lowStock = () => invItems().filter(x => +x.min > 0 && (+x.qty || 0) <= +x.min);
// Net value of stock parts on a work order (used minus put back).
export const invWOValue = woId => invForWO(woId).reduce((s, t) => s + (t.kind === 'use' ? 1 : -1) * (t.value || 0), 0);
export const invForWO = woId => I.tx.filter(t => t.woId === woId && (t.kind === 'use' || t.kind === 'return')).sort((a, b) => a.at - b.at);
export const invForUnit = assetId => I.tx.filter(t => t.assetId === assetId && (t.kind === 'use' || t.kind === 'return'));

export function startInv(ctx) {
  stopInv(); I.ctx = ctx; const be = ctx.backend, re = () => { if (ctx.redraw) ctx.redraw(); };
  I.unsubs.push(be.watchList('inv', [], l => { I.items = l; re(); }, () => {}));
  I.unsubs.push(be.watchList('invtx', [['at', '>=', Date.now() - 400 * 864e5]], l => { I.tx = l; re(); }, () => {}));
  return stopInv;
}
export const invReady = () => !!(I.ctx && I.unsubs.length);
export function stopInv() { I.unsubs.forEach(u => { try { u(); } catch (e) {} }); I.unsubs = []; }

function dlg(title, body, buttons) {
  let d = $('#invDlg');
  if (!d) { d = document.createElement('dialog'); d.id = 'invDlg'; d.className = 'podlg'; d.innerHTML = '<div class="dh"></div><div class="db"></div><div class="df"></div>'; document.body.appendChild(d); }
  const dh = $('.dh', d); if (I.ctx.app === 'crew') { dh.innerHTML = `<button type="button" class="dback">‹ Back</button><span>${esc(title)}</span>`; $('.dback', dh).onclick = () => d.close(); } else dh.textContent = title;
  $('.db', d).innerHTML = body; const f = $('.df', d); f.innerHTML = '';
  for (const b of buttons) { const el = document.createElement('button'); el.type = 'button'; el.className = 'btn ' + (b.cls || ''); el.textContent = b.label; if (b.two) twoTap(el, b.two, () => b.run(d)); else el.onclick = () => b.run ? b.run(d) : d.close(); f.appendChild(el); }
  if (!d.open) d.showModal(); $('.db', d).scrollTop = 0; return d;
}
const itemOpts = (sel, withNew) => `${withNew ? '<option value="">Pick an item…</option><option value="__new">＋ New item</option>' : '<option value="">Pick an item…</option>'}${INV_CATS.map(c => { const l = invItems().filter(x => (x.cat || 'Other') === c); return l.length ? `<optgroup label="${esc(c)}">${l.map(x => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${esc((x.partNo ? x.partNo + ' · ' : '') + x.name)} (${num(x.qty)} ${esc(uomShort(x))} on hand)</option>`).join('')}</optgroup>` : ''; }).join('')}`;
const unitOpts = sel => { const all = assetList().filter(a => a.active !== false && a.status !== 'Sold / retired').sort((a, b) => String(a.unit).localeCompare(String(b.unit), undefined, { numeric: true }));
  return `<option value="">No unit</option>${[...new Set(all.map(a => a.cat || 'Other'))].sort().map(c => `<optgroup label="${esc(c)}">${all.filter(a => (a.cat || 'Other') === c).map(a => `<option value="${a.id}" ${a.id === sel ? 'selected' : ''}>${esc(a.unit + ' · ' + assetLabel(a))}</option>`).join('')}</optgroup>`).join('')}`; };

// One movement: writes the transaction and updates the item's quantity (and average cost when stock comes in).
async function move(item, kind, q, extra = {}) {
  const be = I.ctx.backend, now = Date.now(), qty0 = +item.qty || 0, cost0 = +item.cost || 0;
  const delta = kind === 'in' || kind === 'return' ? q : kind === 'use' ? -q : q;
  const cost = kind === 'in' && extra.cost != null ? +extra.cost : cost0;
  const newCost = kind === 'in' && qty0 + q > 0 ? ((Math.max(0, qty0) * cost0) + q * cost) / (Math.max(0, qty0) + q) : cost0;
  const tx = { itemId: item.id, item: item.name, uom: uomOf(item), kind, qty: q, cost, value: Math.round(Math.abs(q) * cost * 100) / 100, by: me(), at: now, ...extra, cost };
  Object.keys(tx).forEach(k => tx[k] === undefined && delete tx[k]);
  await be.set('invtx/' + be.newId(), tx);
  await be.update('inv/' + item.id, { qty: Math.round((qty0 + delta) * 1000) / 1000, cost: Math.round(newCost * 10000) / 10000, lastAt: now });
  I.items = I.items.map(x => x.id === item.id ? { ...x, qty: Math.round((qty0 + delta) * 1000) / 1000, cost: newCost } : x);
}

/* ---------- Office: Purchasing → Inventory ---------- */
export function invTab(p) {
  const all = invItems(), low = lowStock(), w = I.q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = all.filter(x => (!I.cat || (x.cat || 'Other') === I.cat) && w.every(t => [x.name, x.partNo, x.brand, x.cat, x.loc, x.vendor, ...(x.codes || [])].join(' ').toLowerCase().includes(t)));
  const value = all.reduce((s, x) => s + Math.max(0, +x.qty || 0) * (+x.cost || 0), 0);
  p.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h2 style="margin:0">Inventory</h2>
      <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn" id="ivIn" type="button">📥 Receive</button><button class="btn" id="ivOut" type="button">📤 Take out</button><button class="btn" id="ivCount" type="button">🔢 Count</button><button class="btn" id="ivRep" type="button">🖨 Reports</button><button class="btn" id="ivLbl" type="button">🏷️ Bin labels</button><button class="btn primary" id="ivAdd" type="button">+ Add item</button></div></div>
    <div class="astiles" style="margin-top:10px"><div class="astile"><b>${all.length}</b><span>Items</span></div><button type="button" class="astile ${low.length ? 'on' : ''}" id="ivLow"><b>${low.length}</b><span>At or below minimum</span></button><div class="astile"><b>${money(value)}</b><span>Value on hand (avg cost)</span></div></div>
    <p class="small muted" style="margin:6px 0 0">Parts are still expensed when bought. This keeps count of what’s on the shelf and which unit or job used it.</p></div>
    <div class="card"><div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px"><input id="ivQ" type="search" placeholder="🔍 Part #, name, barcode, location, vendor" value="${esc(I.q)}" style="flex:1 1 200px;width:auto"><button class="btn" id="ivScan" type="button">📷 Scan</button>
      <select id="ivC" style="width:auto"><option value="">All categories</option>${INV_CATS.map(c => `<option ${c === I.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
    ${list.length ? `<div class="tscroll"><table class="t"><thead><tr><th>Part #</th><th>Item</th><th>Location</th><th style="text-align:right">On hand</th><th style="text-align:right">Min</th><th style="text-align:right">Avg cost</th><th style="text-align:right">Value</th></tr></thead><tbody>
      ${list.map(x => `<tr data-iv="${x.id}" style="cursor:pointer"><td>${esc(x.partNo || '')}</td><td><b>${esc(x.name)}</b><div class="small muted">${esc(x.cat || '')}</div></td><td>${esc(x.loc || '')}</td>
        <td style="text-align:right"><b>${num(x.qty)}</b> ${esc(uomShort(x))} ${+x.min > 0 && (+x.qty || 0) <= +x.min ? '<span class="tag red">low</span>' : ''}</td><td style="text-align:right">${x.min ? num(x.min) : ''}</td><td style="text-align:right">${money(x.cost)}</td><td style="text-align:right">${money(Math.max(0, +x.qty || 0) * (+x.cost || 0))}</td></tr>`).join('')}</tbody></table></div>`
      : `<p class="muted">${all.length ? 'Nothing matches.' : 'No items yet. Tap <b>+ Add item</b>, or open a received PO and tap <b>📦 Put into inventory</b>.'}</p>`}</div>
    <div class="card"><h3 style="margin-top:0">Latest movements</h3>${txTable(I.tx.slice().sort((a, b) => b.at - a.at).slice(0, 25), true)}</div>
    ${I.ctx.owner && I.ctx.owner() && (I.items.length || I.tx.length) ? '<p style="text-align:right"><button class="btn sm danger" id="ivWipe" type="button">Clear all inventory and start over</button></p>' : ''}`;
  $('#ivAdd', p).onclick = () => itemForm(null);
  $('#ivScan', p).onclick = async () => { const c = await scanCode('Find an item'); if (!c) return; const it = findByCode(c);
    if (it) return itemView(it.id);
    dlg('Not in inventory yet', `<p>No item has the code <b>${esc(c)}</b>.</p><p class="small muted">If it’s something you already stock under another name, open that item, tap ✎ Edit and add this code to it. Otherwise add it as a new item.</p>`,
      [{ label: 'Close' }, { label: '＋ New item with this code', cls: 'primary', run: () => itemForm(null, null, { codes: [c] }) }]); };
  if ($('#ivWipe', p)) $('#ivWipe', p).onclick = () => dlg('Clear all inventory?', `<p>This deletes <b>all ${I.items.length} items</b> and <b>all ${I.tx.length} movements</b> for good, including parts put on work orders (they come off those work orders).</p>
    <p class="small muted">Received POs that were put into stock can be put in again. Nothing else changes: POs, work orders and assets stay.</p><label class="f" for="ivWc">Type CLEAR to confirm</label><input id="ivWc" autocomplete="off">`,
    [{ label: 'Cancel' }, { label: 'Clear all', cls: 'danger', run: async d => { if ($('#ivWc').value.trim().toUpperCase() !== 'CLEAR') return toast('Type CLEAR to confirm', 'bad'); d.close(); await delItems(I.items.slice(), true); } }]);
  $('#ivIn', p).onclick = () => receiveForm();
  $('#ivOut', p).onclick = () => useForm({});
  $('#ivCount', p).onclick = () => countForm();
  $('#ivRep', p).onclick = () => reportForm();
  $('#ivLbl', p).onclick = () => labelDialog(dlg, { title: '🏷️ QR labels for bins', backend: I.ctx.backend, me: () => I.ctx.me(), items: invItems().map(x => ({ id: x.id, group: x.cat || 'Other', big: x.name, sub: [x.partNo, x.loc].filter(Boolean).join(' · '), link: binLink(x.id), foot: 'Scan to take out or count' })),
    foot: 'Scanning a bin label opens that item: Take out in the crew app, the item in HL Office. Every 📷 Scan button in Inventory reads these labels too.' });
  $('#ivLow', p).onclick = () => { I.q = ''; I.cat = ''; lowView(); };
  const q = $('#ivQ', p); q.oninput = () => { I.q = q.value; const pos = q.selectionStart; invTab(p); const n = $('#ivQ', p); n.focus(); n.setSelectionRange(pos, pos); };
  $('#ivC', p).onchange = e => { I.cat = e.target.value; invTab(p); };
  $$('[data-iv]', p).forEach(r => r.onclick = () => itemView(r.dataset.iv));
}
const KTXT = { in: ['In', 'green'], use: ['Used', 'blue'], return: ['Returned', 'green'], adjust: ['Count fix', 'amber'] };
function txTable(L, withItem) {
  if (!L.length) return '<p class="small muted">None yet.</p>';
  return `<div class="tscroll"><table class="t"><thead><tr><th>When</th>${withItem ? '<th>Item</th>' : ''}<th>What</th><th style="text-align:right">Qty</th><th>Unit / WO / job</th><th>Who</th></tr></thead><tbody>${L.map(t => `<tr><td class="small">${esc(day(t.at))} ${esc(t12(t.at))}</td>${withItem ? `<td>${esc(t.item || '')}</td>` : ''}
    <td><span class="tag ${(KTXT[t.kind] || ['', ''])[1]}">${esc((KTXT[t.kind] || [t.kind])[0])}</span>${t.poNo ? ` <span class="small">${esc(t.poNo)}</span>` : ''}${t.note ? `<div class="small muted">${esc(t.note)}</div>` : ''}</td>
    <td style="text-align:right">${t.kind === 'use' || t.qty < 0 ? '−' : '+'}${num(Math.abs(t.qty))} ${esc(uomShort(t.uom ? t : I.items.find(y => y.id === t.itemId) || {}))}</td><td class="small">${esc([t.unit, t.woNo, t.job].filter(Boolean).join(' · '))}</td><td class="small">${esc(pn(t.by).split(' ')[0])}</td></tr>`).join('')}</tbody></table></div>`;
}
function lowView() {
  const L = lowStock();
  dlg('At or below minimum', L.length ? `<ul class="tclist">${L.map(x => `<li><b>${esc(x.name)}</b> ${x.partNo ? `<span class="small muted">${esc(x.partNo)}</span>` : ''}: ${num(x.qty)} ${esc(uomShort(x))} on hand (min ${num(x.min)})${x.vendor ? ` · usually from ${esc(x.vendor)}` : ''}</li>`).join('')}</ul><p class="small muted">Order these with a purchase order; when it comes in, open the PO and tap 📦 Put into inventory.</p>` : '<p>Everything is above its minimum.</p>', [{ label: 'Close' }]);
}
// A bin's QR label: the crew app goes straight to Take out; HL Office opens the item. Returns false until inventory has loaded.
export function openBin(id) { if (!invReady()) return false; const x = invItems().find(y => y.id === id); if (!x) { toast('That bin label’s item isn’t in Inventory any more', 'bad'); return true; }
  if (I.ctx.app === 'crew') useForm({ itemId: id }); else itemView(id); return true; }
export function itemView(id) {
  const x = I.items.find(y => y.id === id); if (!x) return;
  const L = I.tx.filter(t => t.itemId === id).sort((a, b) => b.at - a.at).slice(0, 60);
  dlg(x.name, `<p class="small muted" style="margin-top:0">${esc([x.brand, x.partNo, x.cat, x.loc, x.vendor && 'from ' + x.vendor, x.pack > 1 && `packs of ${num(x.pack)} ${uomShort(x)}`].filter(Boolean).join(' · '))}${(x.codes || []).length ? `<br>Codes: ${x.codes.map(esc).join(', ')}` : ''}</p>
    <div class="astiles"><div class="astile"><b>${num(x.qty)}</b><span>${esc(uomShort(x))} on hand</span></div><div class="astile"><b>${x.min ? num(x.min) : '–'}</b><span>Minimum</span></div><div class="astile"><b>${money(x.cost)}</b><span>Average cost</span></div></div>
    <h3>History</h3>${txTable(L, false)}`,
    [{ label: 'Close' }, ...(I.ctx.canDelete && I.ctx.canDelete() ? [{ label: '🗑 Delete', cls: 'danger', two: 'Tap again: deletes the item and all its movements', run: () => delItems([x]) }] : []), { label: '✎ Edit', run: () => itemForm(x) }, { label: '🔢 Count', run: () => countOne(x) }, { label: '📤 Take out', run: () => useForm({ itemId: x.id }) }, { label: '📥 Receive', cls: 'primary', run: () => receiveForm({ itemId: x.id }) }]);
}
function itemForm(x, after, pre) {
  const isNew = !x; x = x || { uom: 'each', loc: 'Shop', cat: 'Parts', min: '', ...(pre || {}) };
  dlg(isNew ? 'Add an inventory item' : 'Edit ' + x.name, `<label class="f" for="ifN">Item</label><input id="ifN" value="${esc(x.name || '')}" placeholder="e.g. Tire LT275/70R18">
    <div class="two"><div><label class="f" for="ifP">Part # <span class="small muted">(optional)</span></label><input id="ifP" value="${esc(x.partNo || '')}"></div>
      <div><label class="f" for="ifC">Category</label><select id="ifC">${INV_CATS.map(c => `<option ${c === x.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
      <div><label class="f" for="ifU">Unit of measure</label>${uomSel('ifU', x.uom || 'each')}</div>
      <div><label class="f" for="ifL">Kept at</label><input id="ifL" list="ifLL" value="${esc(x.loc || '')}"><datalist id="ifLL">${LOCS.map(u => `<option value="${u}">`).join('')}</datalist></div>
      <div><label class="f" for="ifM">Minimum to keep <span class="small muted">(low-stock alert)</span></label><input id="ifM" type="number" inputmode="decimal" min="0" step="any" value="${esc(x.min ?? '')}"></div>
      <div><label class="f" for="ifV">Usual vendor</label><input id="ifV" value="${esc(x.vendor || '')}"></div>
      <div><label class="f" for="ifB">Brand <span class="small muted">(optional)</span></label><input id="ifB" value="${esc(x.brand || '')}"></div>
      <div><label class="f" for="ifK2">Comes in packs of <span class="small muted">(e.g. a drum = 208, a box = 100)</span></label><input id="ifK2" type="number" inputmode="decimal" min="0" step="any" value="${esc(x.pack ?? '')}" placeholder="1"></div></div>
    <label class="f" for="ifCodes">Amazon ASIN, barcodes and supplier SKUs <span class="small muted">(one per line)</span></label><textarea id="ifCodes" rows="2" placeholder="e.g. B08XYZ1234 (Amazon), NAPA 1515">${esc((x.codes || []).join('\n'))}</textarea>
    <button class="btn sm" type="button" id="ifScan">📷 Scan a barcode into this item</button>
    ${isNew ? `<div class="two"><div><label class="f" for="ifQ">On hand now <span class="small muted" data-uq></span></label><input id="ifQ" type="number" inputmode="decimal" min="0" step="any" placeholder="0"></div><div><label class="f" for="ifK">Cost <span data-up>each</span></label><input id="ifK" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0.00"></div></div>` : ''}`,
    [{ label: 'Cancel', run: d => { d.close(); if (after) after(null); } }, ...(isNew || !(I.ctx.canDelete && I.ctx.canDelete()) ? [] : [{ label: 'Remove item', cls: 'danger', two: 'Tap again to remove it from the list', run: async d => { await I.ctx.backend.update('inv/' + x.id, { active: false }); toast('Removed'); d.close(); } }]),
      { label: 'Save', cls: 'primary', run: async d => {
        const name = $('#ifN').value.trim(); if (!name) return toast('Name the item', 'bad');
        const data = { name, partNo: $('#ifP').value.trim(), cat: $('#ifC').value, uom: $('#ifU').value || 'each', loc: $('#ifL').value.trim(), min: $('#ifM').value === '' ? null : +$('#ifM').value, vendor: $('#ifV').value.trim(),
          brand: $('#ifB').value.trim(), pack: +$('#ifK2').value > 0 ? +$('#ifK2').value : null, codes: [...new Set($('#ifCodes').value.split(/\n|,/).map(c => c.trim()).filter(Boolean))] };
        const dup = data.codes.map(c => findByCode(c)).find(o => o && o.id !== x.id); if (dup) return toast(`That code is already on “${dup.name}”`, 'bad');
        try {
          if (isNew) { const id = I.ctx.backend.newId(), q = +$('#ifQ').value || 0, c = +$('#ifK').value || 0, it = { ...data, qty: 0, cost: c, active: true, by: me(), at: Date.now() };
            await I.ctx.backend.set('inv/' + id, it); const full = { id, ...it }; I.items = [...I.items, full];
            if (q) await move(full, 'adjust', q, { note: 'Starting count', cost: c });
            toast('Item added'); return after ? after(full) : itemView(id); }
          await I.ctx.backend.update('inv/' + x.id, data); toast('Saved'); itemView(x.id);
        } catch (e) { toast(errText(e), 'bad'); } } }]);
  // Labels follow the unit; a new item in Oils & fluids starts in litres (Ice melt & sand in bags).
  let touched = !isNew; const lab = () => { const u = { uom: $('#ifU').value }; $$('[data-uq]').forEach(e => { e.textContent = '(' + uomShort(u) + ')'; }); $$('[data-up]').forEach(e => { e.textContent = 'per ' + uomPer(u); }); };
  $('#ifU').onchange = () => { touched = true; lab(); };
  $('#ifScan').onclick = async () => { const c = await scanCode('Scan this item’s barcode'); if (!c) return; const o = findByCode(c); if (o && o.id !== x.id) return toast(`That code is already on “${o.name}”`, 'bad');
    const t = $('#ifCodes'); if (!t.value.split(/\n|,/).map(v => v.trim().toUpperCase()).includes(c.toUpperCase())) t.value = (t.value.trim() ? t.value.trim() + '\n' : '') + c; toast('Code added: tap Save'); };
  $('#ifC').onchange = () => { if (!touched) { $('#ifU').value = UOM_DEF[$('#ifC').value] || 'each'; lab(); } };
  lab();
}
// Into stock by hand (a PO uses poReceive below).
function receiveForm(pre = {}) {
  dlg('📥 Receive into stock', `<label class="f" for="rvI">Item</label><select id="rvI">${itemOpts(pre.itemId, true)}</select>
    <div class="two"><div><label class="f" for="rvQ">Quantity <span class="small muted" data-uq></span></label><input id="rvQ" type="number" inputmode="decimal" min="0" step="any"></div><div><label class="f" for="rvK">Cost <span data-up>each</span></label><input id="rvK" type="number" inputmode="decimal" min="0" step="0.01"></div></div>
    <label class="f" for="rvN">Note</label><input id="rvN" placeholder="e.g. Found in the back shed; came with the truck">`,
    [{ label: 'Cancel' }, { label: 'Receive', cls: 'primary', run: async d => {
      let id = $('#rvI').value; if (id === '__new') return itemForm(null, it => it ? receiveForm({ itemId: it.id }) : receiveForm());
      const it = I.items.find(x => x.id === id), q = +$('#rvQ').value; if (!it) return toast('Pick the item', 'bad'); if (!(q > 0)) return toast('Enter the quantity', 'bad');
      try { await move(it, 'in', q, { cost: $('#rvK').value === '' ? +it.cost || 0 : +$('#rvK').value, note: $('#rvN').value.trim() }); toast(`${num(q)} ${uomShort(it)} added`); itemView(it.id); } catch (e) { toast(errText(e), 'bad'); } } }]);
  $('#rvI').onchange = () => { const it = I.items.find(x => x.id === $('#rvI').value); if (it && it.cost) $('#rvK').placeholder = money(it.cost).slice(1);
    $$('[data-uq]').forEach(e => { e.textContent = it ? '(' + uomShort(it) + ')' : ''; }); $$('[data-up]').forEach(e => { e.textContent = 'per ' + (it ? uomPer(it) : 'each'); }); };
  $('#rvI').onchange();
}
// Take out of stock for a unit, a work order, or a job. Also used from a work order (pre has woId/woNo/assetId/unit).
export function useForm(pre = {}, back) {
  const fromWO = !!pre.woId;
  dlg('📤 Take parts from stock', `${fromWO ? `<p class="small muted" style="margin-top:0">For ${esc(pre.woNo)} · unit ${esc(pre.unit || '')}</p>` : ''}
    <label class="f" for="usI">Item</label><div class="row" style="gap:6px;flex-wrap:nowrap"><select id="usI" style="flex:1">${itemOpts(pre.itemId, false)}</select><button class="btn" type="button" id="usScan" aria-label="Scan the item's barcode">📷</button></div><div class="small muted" id="usH"></div>
    <label class="f" for="usQ">Quantity <span class="small muted" data-uq></span></label><input id="usQ" type="number" inputmode="decimal" min="0" step="any">
    ${fromWO ? '' : `<label class="f" for="usW">Work order <span class="small muted">(optional: puts the part on that work order and its unit)</span></label><select id="usW"><option value="">Loading work orders…</option></select>
      <label class="f">For unit <span class="small muted">(tap a category, or search)</span></label>${unitPick('usU', pre.assetId ? (assetById(pre.assetId) || {}).unit : '')}
      <label class="f" for="usJ">Or a job / site <span class="small muted">(if not for a unit)</span></label><input id="usJ" placeholder="e.g. Bearspaw ice melt, shop use">`}
    <label class="f" for="usN">Note</label><input id="usN" placeholder="Optional">`,
    [{ label: back ? 'Back' : 'Cancel', run: d => (d.close(), back && back()) }, { label: 'Take out', cls: 'primary', run: async d => {
      const it = I.items.find(x => x.id === $('#usI').value), q = +$('#usQ').value; if (!it) return toast('Pick the item', 'bad'); if (!(q > 0)) return toast('Enter the quantity', 'bad');
      const wo = !fromWO && $('#usW') && $('#usW').value ? wos.find(x => x.id === $('#usW').value) : null;
      const aId = fromWO ? pre.assetId : wo && wo.assetId ? wo.assetId : ((assetByUnit($('#usU').value) || {}).id || ''), a = aId ? assetById(aId) : null, job = fromWO ? '' : $('#usJ').value.trim();
      if (!fromWO && !a && !job && !wo) return toast('Pick the work order or unit, or say which job it’s for', 'bad');
      if (q > (+it.qty || 0)) { if (!d._over) { d._over = 1; return toast(`Only ${num(it.qty)} ${uomShort(it)} on hand. Tap Take out again if the count is wrong and you really have them.`, 'bad'); } }
      try { await move(it, 'use', q, { assetId: a ? a.id : '', unit: a ? a.unit : (wo ? wo.unit || '' : pre.unit || ''), woId: wo ? wo.id : pre.woId || '', woNo: wo ? wo.no : pre.woNo || '', job, note: $('#usN').value.trim() });
        toast(`${num(q)} ${uomShort(it)} of ${it.name} taken out`); (d.close(), back && back()); } catch (e) { toast(errText(e), 'bad'); } } }]);
  $('#usScan').onclick = async () => { const c = await scanCode('Scan the part'); if (!c) return; const it = findByCode(c); if (!it) return toast(`No item has the code ${c}. Add it in Inventory first.`, 'bad');
    $('#usI').value = it.id; $('#usI').dispatchEvent(new Event('change')); $('#usQ').focus(); };
  let wos = [];
  if (!fromWO) { wirePick('usU');
    // Open work orders, newest first; picking one fills in its unit.
    I.ctx.backend.list('wos').then(ws => { wos = ws.filter(w => !['closed', 'cancelled'].includes(w.status)).sort((a, b) => (b.at || 0) - (a.at || 0)); const sel = $('#usW'); if (!sel) return;
      sel.innerHTML = `<option value="">No work order</option>${wos.map(w => `<option value="${esc(w.id)}">${esc(w.no)} · ${esc(w.unit || '')} · ${esc((w.title || '').slice(0, 50))}</option>`).join('')}`;
      sel.onchange = () => { const w = wos.find(x => x.id === sel.value); if (w && w.unit) { $('#usU').value = w.unit; wirePick('usU'); } }; }).catch(() => { const sel = $('#usW'); if (sel) sel.innerHTML = '<option value="">No work order</option>'; }); }
  const h = () => { const it = I.items.find(x => x.id === $('#usI').value); $('#usH').textContent = it ? `${num(it.qty)} ${uomShort(it)} on hand${it.loc ? ' · ' + it.loc : ''}` : ''; $$('[data-uq]').forEach(e => { e.textContent = it ? '(' + uomShort(it) + ')' : ''; }); }; $('#usI').onchange = h; h();
}
// Delete items for good, with every movement on them (so counts and work order parts come off too). POs they came from can be put into stock again.
async function delItems(items, all) {
  const be = I.ctx.backend, ids = new Set(items.map(x => x.id)), txs = I.tx.filter(t => all || ids.has(t.itemId)), pos = [...new Set(txs.map(t => t.poId).filter(Boolean))];
  toast('Deleting…');
  try {
    for (const t of txs) if (t.id) await be.del('invtx/' + t.id);
    for (const x of items) await be.del('inv/' + x.id);
    for (const id of pos) await be.update('pos/' + id, { invAt: null }).catch(() => {});
    I.tx = I.tx.filter(t => !txs.includes(t)); I.items = I.items.filter(x => !ids.has(x.id));
    toast(all ? 'Inventory cleared' : `${items[0].name} deleted`); const d = $('#invDlg'); if (d && d.open) d.close(); I.ctx.redraw && I.ctx.redraw();
  } catch (e) { toast(errText(e), 'bad'); }
}
// Put unused parts back.
export function returnForm(t, back) {
  const it = I.items.find(x => x.id === t.itemId); if (!it) return;
  dlg('↩ Back into stock', `<p>${esc(it.name)} from ${esc([t.unit, t.woNo, t.job].filter(Boolean).join(' · '))}</p><label class="f" for="rtQ">How many go back on the shelf?</label><input id="rtQ" type="number" inputmode="decimal" min="0" step="any" value="${esc(t.qty)}">`,
    [{ label: 'Cancel', run: d => (d.close(), back && back()) }, { label: 'Put back', cls: 'primary', run: async d => { const q = +$('#rtQ').value; if (!(q > 0)) return toast('Enter the quantity', 'bad');
      try { await move(it, 'return', q, { assetId: t.assetId || '', unit: t.unit || '', woId: t.woId || '', woNo: t.woNo || '', job: t.job || '' }); toast('Back in stock'); (d.close(), back && back()); } catch (e) { toast(errText(e), 'bad'); } } }]);
}
function countOne(x) {
  dlg('🔢 Count ' + x.name, `<p>The app says <b>${num(x.qty)} ${esc(uomShort(x))}</b>.</p><label class="f" for="coQ">How many are actually there?</label><input id="coQ" type="number" inputmode="decimal" min="0" step="any"><label class="f" for="coN">Why it’s different <span class="small muted">(if it is)</span></label><input id="coN" placeholder="e.g. used on a job and not recorded">`,
    [{ label: 'Cancel', run: () => itemView(x.id) }, { label: 'Save count', cls: 'primary', run: async () => { if ($('#coQ').value === '') return toast('Enter the count', 'bad'); const diff = +$('#coQ').value - (+x.qty || 0);
      try { if (diff) await move(x, 'adjust', diff, { note: $('#coN').value.trim() || 'Count' }); else await I.ctx.backend.update('inv/' + x.id, { countAt: Date.now() }); toast(diff ? `Adjusted ${diff > 0 ? '+' : ''}${num(diff)}` : 'Count matches 👍'); itemView(x.id); } catch (e) { toast(errText(e), 'bad'); } } }]);
}
// Count everything at once (a shelf count); only the differences are saved.
function countForm() {
  const L = invItems(); if (!L.length) return toast('No items yet', 'bad');
  const d = dlg('🔢 Count the shelf', `<p class="small muted" style="margin-top:0">Scan an item’s barcode (or type its part #, code or name), enter how many are there, then scan the next one. You can also type counts straight into the list. Leave a line blank if you didn’t count it. Only differences are saved, as count fixes.</p>
    <div class="cnbar"><button class="btn primary" type="button" id="cnScan">📷 Scan an item</button><input id="cnFind" type="search" placeholder="…or type a part #, barcode or name, then Enter" autocomplete="off" aria-label="Find an item to count"></div>
    <div id="cnHits" class="cnhits"></div><div id="cnCur"></div>
    <div class="small" id="cnN" style="margin:6px 0"></div>
    <div class="tscroll" style="max-height:46vh"><table class="t"><thead><tr><th>Item</th><th>Kept at</th><th style="text-align:right">App says</th><th>Counted</th></tr></thead><tbody>${L.map(x => `<tr data-cnr="${x.id}"><td>${esc(x.name)}<div class="small muted">${esc(x.partNo || '')}</div></td><td class="small">${esc(x.loc || '')}</td><td style="text-align:right">${num(x.qty)} ${esc(uomShort(x))}</td><td><input data-cnt="${x.id}" type="number" inputmode="decimal" min="0" step="any" style="width:90px" aria-label="Counted ${esc(x.name)}"></td></tr>`).join('')}</tbody></table></div>
    <button class="btn sm" type="button" id="cnPrint" style="margin-top:6px">🖨 Print a count sheet</button>`,
    [{ label: 'Cancel' }, { label: 'Save count', cls: 'primary', run: async d => { let n = 0;
      try { for (const el of $$('[data-cnt]', d)) { if (el.value === '') continue; const x = I.items.find(y => y.id === el.dataset.cnt), diff = +el.value - (+x.qty || 0); if (diff) { await move(x, 'adjust', diff, { note: 'Shelf count' }); n++; } }
        toast(n ? `${n} item${n > 1 ? 's' : ''} adjusted` : 'Everything matches 👍'); d.close(); } catch (e) { toast(errText(e), 'bad'); } } }]);
  const inp = id => $(`[data-cnt="${id}"]`, d), tally = () => { const c = $$('[data-cnt]', d).filter(e => e.value !== '').length; $('#cnN', d).innerHTML = c ? `<b>${c}</b> of ${L.length} counted` : ''; };
  $$('[data-cnt]', d).forEach(e => e.addEventListener('input', () => { e.closest('tr').classList.toggle('cnok', e.value !== ''); tally(); }));
  // One item at a time: shows what the app says, take the count, then back to scanning.
  const pick = x => {
    $('#cnHits', d).innerHTML = ''; $('#cnFind', d).value = '';
    const row = $(`[data-cnr="${x.id}"]`, d), cur = inp(x.id).value;
    $$('tr.cnon', d).forEach(r => r.classList.remove('cnon')); if (row) { row.classList.add('cnon'); row.scrollIntoView({ block: 'nearest' }); }
    $('#cnCur', d).innerHTML = `<div class="cncur"><div><b>${esc(x.name)}</b>${x.partNo ? ` <span class="small muted">${esc(x.partNo)}</span>` : ''}<div class="small muted">${x.loc ? esc(x.loc) + ' · ' : ''}app says ${num(x.qty)} ${esc(uomShort(x))}</div></div>
      <div class="row" style="gap:6px;flex-wrap:nowrap"><input id="cnQ" type="number" inputmode="decimal" min="0" step="any" value="${esc(cur)}" placeholder="How many" style="width:110px" aria-label="How many ${esc(x.name)}">
      <button class="btn primary" type="button" id="cnOk">✓ Next</button>${cur !== '' ? '<button class="btn" type="button" id="cnAdd" title="Add to what you already counted">＋ Add</button>' : ''}</div></div>`;
    const q = $('#cnQ', d); q.focus(); q.select();
    const put = add => { if (q.value === '') return toast('Enter how many', 'bad'); const e = inp(x.id), v = add && e.value !== '' ? +e.value + +q.value : +q.value; e.value = Math.round(v * 1000) / 1000; e.dispatchEvent(new Event('input')); $('#cnCur', d).innerHTML = ''; toast(`${x.name}: ${num(+e.value)}`); $('#cnFind', d).focus(); };
    $('#cnOk', d).onclick = () => put(false); if ($('#cnAdd', d)) $('#cnAdd', d).onclick = () => put(true);
    q.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); put(false); } };
  };
  const find = t => { t = String(t || '').trim(); if (!t) return;
    const hit = findByCode(t); if (hit) return pick(hit);
    const lt = t.toLowerCase(), m = L.filter(x => [x.name, x.partNo, x.loc, x.vendor].some(v => String(v || '').toLowerCase().includes(lt)) || codesOf(x).some(c => c.includes(t.toUpperCase())));
    if (m.length === 1) return pick(m[0]);
    $('#cnHits', d).innerHTML = m.length ? m.slice(0, 12).map(x => `<button type="button" class="btn sm" data-cnh="${x.id}">${esc(x.name)}${x.partNo ? ' · ' + esc(x.partNo) : ''}</button>`).join('') + (m.length > 12 ? `<span class="small muted">${m.length - 12} more: type more of the name</span>` : '') : `<span class="small" style="color:#b8323a">Nothing matches “${esc(t)}”. Check the code, or add the item in Inventory first.</span>`;
    $$('[data-cnh]', d).forEach(b => b.onclick = () => pick(L.find(x => x.id === b.dataset.cnh)));
  };
  $('#cnFind', d).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); find(e.target.value); } };
  $('#cnScan', d).onclick = async () => { const c = await scanCode('Scan the item to count'); if (!c) return; const x = findByCode(c); if (x) pick(x); else { $('#cnFind', d).value = c; find(c); } };
  $('#cnPrint', d).onclick = () => printList(true);
  setTimeout(() => $('#cnFind', d) && $('#cnFind', d).focus(), 50);
}
/* ---------- From a purchase order: put the received lines into stock ---------- */
// Receive into stock: for each line of a received PO, which stock item it is (scan, pick, or a new one), how many came and how many
// each one holds (1 drum × 208 L, 2 boxes × 100 screws). Cost per unit = the line's share of the receipt before GST ÷ what went on the shelf.
// Lines left on "Used now" stay charged to the PO's unit / job, as before.
export function poToStock(po, back) {
  const all = (po.lines && po.lines.length ? po.lines : [{ desc: po.desc || po.vendor || '', qty: 1, price: po.amt || 0 }]).map(l => ({ ...l }));
  // Split POs mark which lines are going into inventory: only those show here (job and shop lines are used now).
  const lines = all.some(l => l.stock != null) ? all.filter(l => l.stock) : all;
  const done = I.tx.filter(t => t.poId === po.id && t.kind === 'in');
  const lineTot0 = l => (+l.qty || 1) * (+l.price || 0), sum0 = all.reduce((a, l) => a + lineTot0(l), 0);
  // The receipt's final amount (with GST) brought back to before GST, shared over the lines like the PO was.
  const g = po.gstMode || (po.gst === false ? 'none' : 'in'), recvPre = po.recv && po.recv.amount != null ? (g === 'none' ? +po.recv.amount : +po.recv.amount / 1.05) : null;
  const lineTot = l => recvPre != null && sum0 ? lineTot0(l) * recvPre / sum0 : lineTot0(l);
  const codes = {};   // barcodes scanned for lines that become new items
  // Each card: the item (pick / new / used now), its cost before GST (editable, so one PO line can be split into several items), how many and how much each holds.
  const rcCard = (l, i) => `<div class="card rcline" style="padding:12px;margin:8px 0" data-rc="${i}"><label class="f" style="margin-top:0">${l.added ? 'What is it?' : 'Item name'} <span class="small muted">(change it to what it should be called in stock)</span></label><input data-pd="${i}" value="${esc(l.desc || '')}" placeholder="e.g. operator switch" autocomplete="off">
      <div class="row" style="gap:6px;align-items:center;margin-top:6px"><label class="small" style="margin:0">Cost before GST $</label><input data-pk="${i}" type="number" inputmode="decimal" min="0" step="0.01" value="${l.cost != null ? (+l.cost).toFixed(2) : l.added ? '' : (Math.round(lineTot(l) * 100) / 100).toFixed(2)}" style="width:120px"></div>
      <div class="row" style="gap:6px;flex-wrap:nowrap;margin-top:8px"><select data-pl="${i}" style="flex:1"><option value="">🧰 Shop supplies / fees: not for stock</option><option value="__new" ${l.added ? 'selected' : ''} data-newopt>＋ New item${l.desc ? ': ' + esc(l.desc.slice(0, 40)) : ' (the name above)'}</option>${itemOpts('', false).replace('<option value="">Pick an item…</option>', '')}</select>
        <button class="btn" type="button" data-ps="${i}" aria-label="Scan the barcode">📷</button></div>
      <div class="small muted" data-pn="${i}" style="margin-top:4px"></div>
      <div style="margin-top:6px"><label class="f" style="margin-top:0">Amazon ASIN or part # <span class="small muted">(optional: matches it next time)</span></label><input data-pa="${i}" value="${esc(l.partNo || '')}" placeholder="e.g. B08XYZ1234" autocomplete="off" style="text-transform:uppercase"></div>
      <div data-pw="${i}" ${l.added ? '' : 'hidden'}><div class="two" style="margin-top:8px"><div><label class="f">How many came</label><input data-pq="${i}" type="number" inputmode="decimal" min="0" step="any" value="${esc(l.qty ?? 1)}"></div>
        <div><label class="f">Each one holds <span class="small muted" data-pu2="${i}"></span></label><input data-ph="${i}" type="number" inputmode="decimal" min="0" step="any" value="1"></div></div>
        <div data-puw="${i}" ${l.added ? '' : 'hidden'} style="margin-top:6px"><label class="f">New item counted in</label>${uomSel('pu' + i, UOM_DEF[guessCat(l.desc)] || 'each')}</div>
        <div class="rcsum" data-pc="${i}"></div></div></div>`;
  const d = dlg(`📦 Receive into stock · ${po.no}`, `${done.length ? `<div class="banner warn small">Already received into stock: ${done.map(t => `${num(t.qty)} ${esc(uomShort(t.uom ? t : I.items.find(y => y.id === t.itemId) || {}))} ${esc(t.item)}`).join(', ')}</div>` : ''}
    <p class="small muted" style="margin-top:0">For each line: scan or pick the stock item (or make a new one), then how many came and how much each holds. Leave a line on <b>Used now</b> if it didn’t go on the shelf.${recvPre != null ? ` Costs use the receipt: ${money(recvPre)} before GST.` : ''}</p>
    <details id="rcInvBox" class="card" style="padding:10px 12px;margin:8px 0"><summary><b>🧾 Type in the invoice lines</b> <span class="small muted">so the PO matches the vendor’s invoice (part #, what, qty, price each)</span></summary>
      <div class="two" style="margin-top:8px"><div><label class="f" style="margin-top:0">Invoice #</label><input id="rcInvNo" value="${esc((po.recv && (po.recv.invNo || po.recv.inv)) || po.invNo || '')}" placeholder="e.g. 530465" autocomplete="off"></div><div></div></div>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">${po.photo || po.nPh ? '<button class="btn sm primary" type="button" id="rcOcrPo">📷 Fill in from the receipt photo on this PO</button>' : ''}<button class="btn sm" type="button" id="rcOcrScan">🧾 Scan the invoice to fill in (long ones in parts)</button></div>
      <div class="small muted" style="margin-top:4px">Long receipt or invoice? Take it in parts, top to bottom, with a little overlap. The lines are joined and the repeats dropped.</div>
      <div class="small" id="rcOcrS" style="margin-top:4px"></div>
      <div class="small muted" style="margin-top:6px"><b>Shipped</b> is what actually came in. A back-ordered line: billed 1, shipped 0. It stays on the PO and doesn’t go on the shelf yet.</div>
      <div id="rcInvL"></div><button class="btn sm" type="button" id="rcInvAdd">+ Add line</button>
      <div class="small" id="rcInvT" style="margin:6px 0"></div><button class="btn primary sm" type="button" id="rcInvUse">Use these lines</button></details>
    <div id="rcLines">${lines.map((l, i) => rcCard(l, i)).join('')}</div>
    <button class="btn sm" type="button" id="rcAdd">＋ Add another item from this order</button> <span class="small muted">One PO line with several things on it? Add each one, with its own cost.</span>
    <div class="small" id="rcTot" style="margin-top:6px"></div>
    ${po.woId ? `<label class="chk" style="display:flex;gap:8px;margin-top:8px"><input type="checkbox" id="ptWo" checked style="width:auto"> <span>Take ${esc(po.no)} off ${esc(po.woNo || 'its work order')}: it’s going into stock, so the work order only gets what’s taken out for it (no double counting).</span></label>` : ''}`,
    [{ label: back ? 'Back' : 'Cancel', run: d => (d.close(), back && back()) }, { label: 'Receive into stock', cls: 'primary', run: async d => { let n = 0;
      if (invRows) { const invNo = $('#rcInvNo', d).value.trim(), nl = invRows.map((r, k) => ({ ...($(`[data-pl="${k}"]`, d) && !$(`[data-pl="${k}"]`, d).value ? { stock: false, to: 'shop', cat: 'Shop supplies' } : { stock: true, to: 'stock' }), desc: r.desc, qty: r.qty, price: r.each, ...(r.part ? { partNo: r.part } : {}), ...(r.ship != null && r.ship !== r.qty ? { shipped: r.ship } : {}) }));
        try { await I.ctx.backend.update('pos/' + po.id, { lines: nl, ...(invNo ? { invNo } : {}), log: [...(po.log || []), { by: me(), at: Date.now(), what: `Lines entered from the invoice${invNo ? ' ' + invNo : ''} (${nl.length})` }] }); } catch (e) { toast('Couldn’t save the invoice lines on the PO: ' + errText(e), 'bad'); return; } }
      try { for (let i = 0; i < lines.length; i++) { const v = $(`[data-pl="${i}"]`, d).value, sh = shelf(i); if (!v || !(sh > 0)) continue; const l = { ...lines[i], desc: nameOf(i) }, holds = +$(`[data-ph="${i}"]`, d).value || 1, ct = costOf(i);
          if (!l.desc) { toast('Give each item a name', 'bad'); return; }
          let it = I.items.find(x => x.id === v);
          if (v === '__new') { const id = I.ctx.backend.newId(), nw = { name: l.desc || 'Item', partNo: '', cat: guessCat(l.desc), uom: ($('#pu' + i, d) || {}).value || 'each', loc: 'Shop', min: null, vendor: po.vendor || '', qty: 0, cost: ct / sh, pack: holds > 1 ? holds : null, codes: codes[i] ? [codes[i]] : [], active: true, by: me(), at: Date.now() };
            await I.ctx.backend.set('inv/' + id, nw); it = { id, ...nw }; I.items = [...I.items, it]; }
          else { if (codes[i]) await addCode(it, codes[i]); if (holds > 1 && +it.pack !== holds) { await I.ctx.backend.update('inv/' + it.id, { pack: holds }); it = { ...it, pack: holds }; } }
          await move(it, 'in', sh, { cost: ct ? ct / sh : +it.cost || 0, poId: po.id, poNo: po.no, note: holds > 1 ? `${num(+$(`[data-pq="${i}"]`, d).value)} × ${num(holds)} ${uomShort(it)}` : undefined }); n++; }
        if (!n && invRows) { toast('Invoice lines saved on the PO. Nothing went into stock (all shop supplies / fees)'); return (d.close(), back && back()); }
        if (!n) return toast('Pick at least one line to receive into stock', 'bad');
        const off = po.woId && $('#ptWo', d) && $('#ptWo', d).checked;
        try { await I.ctx.backend.update('pos/' + po.id, { invAt: Date.now(), ...(off ? { woId: null, woNo: null, log: [...(po.log || []), { by: me(), at: Date.now(), what: `Received into stock; taken off ${po.woNo || 'the work order'}` }] } : {}) }); } catch (e) {}
        toast(`${n} line${n > 1 ? 's' : ''} received into stock`); (d.close(), back && back()); } catch (e) { toast(errText(e), 'bad'); } } }]);
  const shelf = i => (+$(`[data-pq="${i}"]`, d).value || 0) * (+$(`[data-ph="${i}"]`, d).value || 0);
  const costOf = i => { const x = $(`[data-pk="${i}"]`, d); return x && x.value !== '' ? +x.value : lines[i].added ? 0 : lineTot(lines[i]); };
  const nameOf = i => { const x = $(`[data-pd="${i}"]`, d); return x ? x.value.trim() : lines[i].desc; };
  const totNote = () => { const sum = lines.reduce((a, _, i) => a + costOf(i), 0), want = recvPre != null ? recvPre : lines.reduce((a, l) => a + (l.added ? 0 : lineTot(l)), 0), el = $('#rcTot', d); if (!el) return;
    const stk = lines.reduce((a, _, k) => a + ($(`[data-pl="${k}"]`, d) && $(`[data-pl="${k}"]`, d).value && shelf(k) > 0 ? costOf(k) : 0), 0), sup = lines.reduce((a, _, k) => a + ($(`[data-pl="${k}"]`, d) && !$(`[data-pl="${k}"]`, d).value ? costOf(k) : 0), 0);
    el.innerHTML = `<div>📦 Into stock <b>${money(stk)}</b> · 🧰 Shop supplies / fees (not stock) <b>${money(sup)}</b></div>` + (lines.some(l => l.added) ? (Math.abs(sum - want) < 0.01 ? `<span style="color:#1e7b45">✓ Items add up to ${money(sum)}</span>` : `<span style="color:#b45309">Items add up to <b>${money(sum)}</b> of ${money(want)} before GST: lower the first line’s cost by what you gave the others.</span>`) : ''); };
  const itOf = i => { const v = $(`[data-pl="${i}"]`, d).value; return v === '__new' ? { uom: ($('#pu' + i, d) || {}).value } : I.items.find(x => x.id === v); };
  const pc = i => { const it = itOf(i), sh = shelf(i), el = $(`[data-pc="${i}"]`, d), u = it ? uomShort(it) : 'each'; $(`[data-pu2="${i}"]`, d).textContent = `(${u})`;
    el.innerHTML = it && sh > 0 ? `On the shelf: <b>${num(sh)} ${esc(u)}</b>${costOf(i) ? ` · <b>${money(costOf(i) / sh)}</b> per ${esc(u)}` : ''}${codes[i] ? ` · code ${esc(codes[i])}` : ''}` : ''; totNote(); };
  const sel = i => { const v = $(`[data-pl="${i}"]`, d).value, it = I.items.find(x => x.id === v);
    $(`[data-pw="${i}"]`, d).hidden = !v; $(`[data-puw="${i}"]`, d).hidden = v !== '__new'; const pn = $(`[data-pn="${i}"]`, d); if (pn) pn.innerHTML = v ? '' : '🧰 Doesn’t go on the shelf. It stays on the PO as a <b>shop supplies / overhead</b> cost.'; if (it && +it.pack > 1) $(`[data-ph="${i}"]`, d).value = it.pack; pc(i); };
  const wire = i => { const q = k => $(`[${k}="${i}"]`, d);
    q('data-pl').onchange = () => sel(i); q('data-pk').oninput = () => pc(i);
    // The "New item" choice always shows the name typed above, not the PO's old description.
    const nm = q('data-pd'); if (nm) nm.addEventListener('input', () => { const o = $(`[data-pl="${i}"] [data-newopt]`, d); if (o) o.textContent = '＋ New item' + (nm.value.trim() ? ': ' + nm.value.trim().slice(0, 40) : ' (the name above)'); }); const u = $('#pu' + i, d); if (u) u.addEventListener('change', () => pc(i));
    q('data-pq').oninput = () => pc(i); q('data-ph').oninput = () => pc(i);
    q('data-pa').onchange = () => { const c = q('data-pa').value.trim().toUpperCase(); if (!c) { delete codes[i]; return pc(i); } codes[i] = c; const it = findByCode(c); if (it) { q('data-pl').value = it.id; toast(`Found: ${it.name}`); } else if (!q('data-pl').value) q('data-pl').value = '__new'; sel(i); };
    q('data-ps').onclick = async () => { const c = await scanCode('Scan: ' + (nameOf(i) || 'this item')); if (!c) return; const it = findByCode(c); codes[i] = c; q('data-pl').value = it ? it.id : '__new'; sel(i); toast(it ? `Found: ${it.name}` : 'New code: it’ll be saved on the new item'); }; };
  // 🧾 Invoice lines: type them in, then they become the cards (and the PO's lines when you receive).
  let invRows = null, ir = [{ part: '', desc: '', qty: 1, each: '' }];
  // One invoice line: Part # and What, then Billed · Shipped · $ each (each with its label, so it reads on a phone too).
  const irRow = (r, k) => `<div class="irrow" data-ir="${k}"><span class="irn">Line ${k + 1}</span><label class="irp"><span>Part #</span><input data-if="part" value="${esc(r.part)}" placeholder="e.g. 09128500" autocomplete="off" style="text-transform:uppercase"></label>
    <label class="ird"><span>What</span><input data-if="desc" value="${esc(r.desc)}" placeholder="e.g. Twist grip w/ cable" autocomplete="off"></label>
    <label class="irb"><span>Billed</span><input data-if="qty" type="number" inputmode="decimal" min="0" step="any" value="${esc(r.qty)}"></label>
    <label class="irs"><span>Shipped</span><input data-if="ship" type="number" inputmode="decimal" min="0" step="any" value="${esc(r.ship ?? r.qty)}"></label>
    <label class="ire"><span>$ each</span><input data-if="each" type="number" inputmode="decimal" min="0" step="0.0001" value="${esc(r.each)}" placeholder="0.00"></label>
    <button class="btn sm irx" type="button" data-irx="${k}" aria-label="Remove line ${k + 1}">✕</button></div>`;
  const irGrab = () => { ir = $$('#rcInvL [data-ir]', d).map(x => ({ part: $('[data-if=part]', x).value.trim().toUpperCase(), desc: $('[data-if=desc]', x).value.trim(), qty: +$('[data-if=qty]', x).value || 0, ship: $('[data-if=ship]', x).value === '' ? null : +$('[data-if=ship]', x).value, each: $('[data-if=each]', x).value === '' ? '' : +$('[data-if=each]', x).value })); };
  const irTot = () => { const sum = ir.reduce((a, r) => a + (+r.qty || 0) * (+r.each || 0), 0), want = recvPre != null ? recvPre : sum0; $('#rcInvT', d).innerHTML = `Lines total <b>${money(sum)}</b>${want ? Math.abs(sum - want) < 0.01 ? ' <span style="color:#1e7b45">✓ matches the receipt</span>' : ` <span style="color:#b45309">(receipt ${money(want)} before GST)</span>` : ''}`; };
  const irDraw = () => { $('#rcInvL', d).innerHTML = ir.map(irRow).join(''); $$('#rcInvL input', d).forEach(x => x.oninput = () => { irGrab(); irTot(); }); $$('[data-irx]', d).forEach(b => b.onclick = () => { irGrab(); if (ir.length > 1) ir.splice(+b.dataset.irx, 1); irDraw(); }); irTot(); };
  $('#rcInvAdd', d).onclick = () => { irGrab(); ir.push({ part: '', desc: '', qty: 1, each: '' }); irDraw(); $$('#rcInvL [data-if=part]', d).pop().focus(); };
  $('#rcInvUse', d).onclick = () => { irGrab(); const ok = ir.filter(r => r.desc || r.part); if (!ok.length) return toast('Type at least one line', 'bad');
    invRows = ok.map(r => ({ ...r, desc: r.desc || r.part, each: +r.each || 0 }));
    lines.length = 0; invRows.forEach(r => { const sh = r.ship == null ? r.qty : r.ship; lines.push({ desc: r.desc + (sh < r.qty ? ` (back-ordered ${r.qty - sh})` : ''), qty: sh, price: r.each, cost: Math.round(r.qty * r.each * 100) / 100, partNo: r.part }); });
    Object.keys(codes).forEach(k => delete codes[k]); $('#rcLines', d).innerHTML = lines.map((l, i) => rcCard(l, i)).join('');
    lines.forEach((l, i) => { wire(i); const it = l.partNo && findByCode(l.partNo); if (l.partNo) codes[i] = l.partNo; $(`[data-pl="${i}"]`, d).value = !(l.qty > 0) ? '' : it ? it.id : isSupplyLine(l.desc + ' ' + (l.partNo || '')) ? '' : '__new'; sel(i); });
    $('#rcInvBox', d).open = false; toast(`${lines.length} invoice line${lines.length === 1 ? '' : 's'}: pick or check each item below`); };
  irDraw();
  // 📷 Read the invoice photo (on the phone itself) and fill the lines in; always checked by a person before it's used.
  const ocrGo = async src => { const st = $('#rcOcrS', d); st.innerHTML = '⏳ Starting…';
    try { const { readInvoiceParts } = await import('./ocrinv.js'); const r = await readInvoiceParts(Array.isArray(src) ? src : [src], m => { st.textContent = '⏳ ' + m; });
      if (!r.lines.length) { st.innerHTML = '<span style="color:#b45309">Couldn’t find item lines in that picture. Try a straighter, closer photo in good light, or type them in.</span>'; return; }
      ir = r.lines.map(x => ({ part: x.part, desc: x.desc, qty: x.qty, ship: x.ship, each: x.each, fee: x.fee })); if (r.invNo && !$('#rcInvNo', d).value.trim()) $('#rcInvNo', d).value = r.invNo; irDraw();
      const sumAll = ir.reduce((a, x) => a + x.qty * x.each, 0), sumNoFee = ir.reduce((a, x) => a + (x.fee ? 0 : x.qty * x.each), 0), want0 = r.subtotal != null ? r.subtotal : recvPre, sum = want0 != null && Math.abs(sumNoFee - want0) < 0.01 ? sumNoFee : sumAll, want = r.subtotal != null ? r.subtotal : recvPre;
      st.innerHTML = `✓ Read <b>${ir.length} line${ir.length === 1 ? '' : 's'}</b>${r.parts > 1 ? ` from ${r.parts} parts` : ''}${want != null ? Math.abs(sum - want) < 0.01 ? ` · adds up to the invoice (${money(want)})` : ` · <span style="color:#b45309">adds up to ${money(sum)}, invoice says ${money(want)}: a line may be misread or missing</span>` : ''}. <b>Check each line against the invoice</b> (and the Shipped qty for back-orders), fix anything, then tap Use these lines.`;
    } catch (e) { st.innerHTML = `<span style="color:#b42318">${esc(errText(e))}</span>`; } };
  const ob = $('#rcOcrPo', d); if (ob) ob.onclick = async () => { const { poPhotos } = await import('./purchasing.js'); const ph = await poPhotos(po).catch(() => []); if (!ph.length) return toast('No photo on this PO yet', 'bad'); ocrGo(ph); };   // all its pages, top to bottom (a long receipt saved in parts)
  $('#rcOcrScan', d).onclick = async () => { const { scanReceipt } = await import('./rscan.js'); const got = await scanReceipt({ title: 'Scan the invoice' }); if (got && got.length) ocrGo(got); };
  $('#rcAdd', d).onclick = () => { const i = lines.length; lines.push({ desc: '', qty: 1, price: 0, added: true }); $('#rcLines', d).insertAdjacentHTML('beforeend', rcCard(lines[i], i)); wire(i); pc(i); $(`[data-pd="${i}"]`, d).focus(); };
  lines.forEach((_, i) => { wire(i); sel(i); });

  if (lines.some(l => l.stock)) lines.forEach((l, k) => { const it = invItems().find(x => x.name.toLowerCase() === String(l.desc || '').trim().toLowerCase()); $(`[data-pl="${k}"]`, d).value = it ? it.id : '__new'; sel(k); });

}
/* ---------- On a work order: parts taken from stock (shows on the WO and its printout) ---------- */
export function woPartsHTML(w, canAct) {
  const L = invForWO(w.id); if (!L.length && !canAct) return '';
  const tot = L.reduce((s, t) => s + (t.kind === 'use' ? 1 : -1) * (t.value || 0), 0);
  return `<h3>Parts from stock${L.length ? ` <span class="small muted">· ${money(tot)}</span>` : ''}</h3>${L.length ? `<ul class="tclist">${L.map(t => `<li>${t.kind === 'return' ? '↩ ' : ''}${num(t.qty)} ${esc(uomShort(t.uom ? t : I.items.find(y => y.id === t.itemId) || {}))} <b>${esc(t.item)}</b> <span class="small muted">${esc(day(t.at))} · ${esc(pn(t.by).split(' ')[0])}${t.kind === 'return' ? ' · back in stock' : ''}</span>${canAct && t.kind === 'use' ? ` <button class="link small" type="button" data-invret="${t.id || ''}">↩ put back</button>` : ''}</li>`).join('')}</ul>` : ''}
    ${canAct ? '<button class="btn sm" type="button" id="woInv">📦 Use parts from stock</button>' : ''}`;
}
export function wireWOParts(d, w, back) {
  const b = $('#woInv', d); if (b) b.onclick = () => useForm({ woId: w.id, woNo: w.no, assetId: w.assetId, unit: w.unit }, back);
  $$('[data-invret]', d).forEach(x => x.onclick = () => { const t = I.tx.find(y => y.id === x.dataset.invret); if (t) returnForm(t, back); });
}
export const woPartsPrint = w => { const L = invForWO(w.id); return L.length ? `<h2>Parts from stock</h2><table><thead><tr><th>Item</th><th>Qty</th><th>Cost each</th><th>Total</th><th>Date</th></tr></thead><tbody>${L.map(t => `<tr><td>${esc(t.item)}${t.kind === 'return' ? ' (returned)' : ''}</td><td>${t.kind === 'return' ? '−' : ''}${num(t.qty)} ${esc(uomShort(t.uom ? t : I.items.find(y => y.id === t.itemId) || {}))}</td><td>${money(t.cost)}</td><td>${t.kind === 'return' ? '−' : ''}${money(t.value)}</td><td>${esc(day(t.at))}</td></tr>`).join('')}</tbody></table>` : ''; };

/* ---------- Reports (with the logo) ---------- */
function reportForm() {
  const loc = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, d0 = new Date(); d0.setDate(1); const f0 = loc(d0), t0 = loc(new Date());
  dlg('🖨 Inventory reports', `<label class="chk"><input type="radio" name="ivr" value="list" checked> Stock on hand (with value)</label><label class="chk"><input type="radio" name="ivr" value="count"> Count sheet (blank column to write in)</label>
    <label class="chk"><input type="radio" name="ivr" value="unit"> Parts used by unit</label><label class="chk"><input type="radio" name="ivr" value="moves"> All movements</label>
    <div class="two"><div><label class="f" for="irF">From</label><input id="irF" type="date" value="${f0}"></div><div><label class="f" for="irT">To</label><input id="irT" type="date" value="${t0}"></div></div><p class="small muted">Dates are for “by unit” and “movements”.</p>`,
    [{ label: 'Cancel' }, { label: 'Print', cls: 'primary', run: () => { const k = $$('[name="ivr"]').find(x => x.checked).value, f = new Date($('#irF').value + 'T00:00').getTime(), t = new Date($('#irT').value + 'T23:59:59').getTime();
      if (k === 'list') printList(false); else if (k === 'count') printList(true); else if (k === 'unit') printByUnit(f, t, $('#irF').value, $('#irT').value); else printMoves(f, t, $('#irF').value, $('#irT').value); } }]);
}
function printList(count) {
  const L = invItems(), value = L.reduce((s, x) => s + Math.max(0, +x.qty || 0) * (+x.cost || 0), 0);
  pkPrint(count ? 'Inventory count sheet' : 'Stock on hand', `<section class="pg">${pkHeader(count ? 'Inventory count sheet' : 'Stock on hand', esc(new Date().toLocaleDateString('en-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })))}
    ${INV_CATS.map(c => { const l = L.filter(x => (x.cat || 'Other') === c); return l.length ? `<h2>${esc(c)}</h2><table><thead><tr><th>Part #</th><th>Item</th><th>Kept at</th><th>${count ? 'App says' : 'On hand'}</th>${count ? '<th>Counted</th>' : '<th>Min</th><th>Avg cost</th><th>Value</th>'}</tr></thead><tbody>
      ${l.map(x => `<tr><td>${esc(x.partNo || '')}</td><td>${esc(x.name)}</td><td>${esc(x.loc || '')}</td><td>${num(x.qty)} ${esc(uomShort(x))}</td>${count ? '<td style="border-bottom:1px solid #777;width:90px">&nbsp;</td>' : `<td>${x.min ? num(x.min) : ''}</td><td>${money(x.cost)}</td><td>${money(Math.max(0, +x.qty || 0) * (+x.cost || 0))}</td>`}</tr>`).join('')}</tbody></table>` : ''; }).join('')}
    ${count ? '<p style="margin-top:18px">Counted by: ____________________ &nbsp; Date: ____________</p>' : `<p style="margin-top:12px"><b>Total value on hand: ${money(value)}</b> <span style="color:#666">(average cost; parts are expensed when bought)</span></p>`}</section>`);
}
function printByUnit(f, t, fs, ts) {
  const L = I.tx.filter(x => (x.kind === 'use' || x.kind === 'return') && x.at >= f && x.at <= t), by = {};
  L.forEach(x => { const k = x.unit || (x.job ? 'Job: ' + x.job : 'No unit'); (by[k] = by[k] || []).push(x); });
  const keys = Object.keys(by).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), sgn = x => x.kind === 'return' ? -1 : 1;
  pkPrint('Parts used by unit', `<section class="pg">${pkHeader('Parts used by unit', esc(fs + ' to ' + ts))}${keys.length ? keys.map(k => `<h2>${esc(k)} <span style="font-weight:400">· ${money(by[k].reduce((s, x) => s + sgn(x) * (x.value || 0), 0))}</span></h2>
    <table><thead><tr><th>Date</th><th>Item</th><th>Qty</th><th>Cost</th><th>Work order</th><th>By</th></tr></thead><tbody>${by[k].sort((a, b) => a.at - b.at).map(x => `<tr><td>${esc(day(x.at))}</td><td>${esc(x.item)}${x.kind === 'return' ? ' (returned)' : ''}</td><td>${sgn(x) < 0 ? '−' : ''}${num(x.qty)} ${esc(uomShort(x.uom ? x : I.items.find(y => y.id === x.itemId) || {}))}</td><td>${sgn(x) < 0 ? '−' : ''}${money(x.value)}</td><td>${esc(x.woNo || '')}</td><td>${esc(pn(x.by))}</td></tr>`).join('')}</tbody></table>`).join('')
    + `<p style="margin-top:12px"><b>Total: ${money(L.reduce((s, x) => s + sgn(x) * (x.value || 0), 0))}</b></p>` : '<p>No parts taken out in these dates.</p>'}</section>`);
}
function printMoves(f, t, fs, ts) {
  const L = I.tx.filter(x => x.at >= f && x.at <= t).sort((a, b) => a.at - b.at);
  pkPrint('Inventory movements', `<section class="pg">${pkHeader('Inventory movements', esc(fs + ' to ' + ts))}<table><thead><tr><th>Date</th><th>Item</th><th>What</th><th>Qty</th><th>Value</th><th>Unit / WO / job / PO</th><th>By</th></tr></thead><tbody>
    ${L.map(x => `<tr><td>${esc(day(x.at))}</td><td>${esc(x.item)}</td><td>${esc((KTXT[x.kind] || [x.kind])[0])}${x.note ? ' · ' + esc(x.note) : ''}</td><td>${x.kind === 'use' || x.qty < 0 ? '−' : '+'}${num(Math.abs(x.qty))} ${esc(uomShort(x.uom ? x : I.items.find(y => y.id === x.itemId) || {}))}</td><td>${money(x.value)}</td><td>${esc([x.unit, x.woNo, x.job, x.poNo].filter(Boolean).join(' · '))}</td><td>${esc(pn(x.by))}</td></tr>`).join('') || '<tr><td colspan="7">None.</td></tr>'}</tbody></table></section>`);
}

/* ---------- Cancelling or deleting a work order / deleting a PO: what happens to the stock on it ----------
   Work order: each part still counted as used on it (taken out minus put back) can go back on the shelf, stay used (installed or scrapped),
   or move to another open work order. PO: each item received into stock from it can be taken back out or kept as a stand-alone receipt.
   Resolves true to go ahead (choices carried out), false if they backed out. Nothing on it, or inventory not loaded: true straight away. */
const netBy = (L, sgn) => { const m = {}; L.forEach(t => { const k = t.itemId; if (!m[k]) m[k] = { itemId: k, item: t.item, uom: t.uom, cost: t.cost, assetId: t.assetId, unit: t.unit, job: t.job, qty: 0 }; m[k].qty += sgn(t) * (+t.qty || 0); });
  return Object.values(m).map(r => ({ ...r, qty: Math.round(r.qty * 1000) / 1000 })).filter(r => r.qty > 0); };
export const woNetParts = woId => invReady() ? netBy(invForWO(woId), t => t.kind === 'use' ? 1 : -1) : [];
export const poNetStock = poId => invReady() ? netBy(I.tx.filter(t => t.poId === poId && (t.kind === 'in' || t.kind === 'adjust')), () => 1) : [];   // in is +qty, a count fix carries its own sign
const qtyTxt = r => `${num(r.qty)} ${esc(uomShort(r.uom ? r : I.items.find(y => y.id === r.itemId) || {}))}`;
export function settleWOParts(w, how, openWOs = []) {
  const rows = woNetParts(w.id); if (!rows.length) return Promise.resolve(true);
  const verb = how === 'delete' ? 'Deleting' : 'Cancelling', others = openWOs.filter(x => x.id !== w.id);
  return new Promise(res => {
    let done = false; const fin = v => { if (!done) { done = true; res(v); } };
    const d = dlg(`Parts on ${w.no || 'this work order'}`, `<p>${verb} <b>${esc(w.no || 'this work order')}</b>. These parts were taken out of stock for it. What happens to each?</p>
      ${rows.map((r, i) => `<div style="border-bottom:1px solid var(--line);padding:8px 0"><b>${esc(r.item)}</b> · ${qtyTxt(r)}${r.cost ? ` <span class="small muted">· ${money(r.qty * r.cost)}</span>` : ''}
        <select data-sp="${i}" style="margin-top:6px"><option value="back">↩ Put back on the shelf (never used)</option><option value="keep">Leave as used (installed or scrapped)</option>${others.length ? `<optgroup label="Move to another open work order">${others.map(x => `<option value="wo:${x.id}">${esc(x.no || '')} · ${esc(x.unit || '')} · ${esc(x.title || '')}</option>`).join('')}</optgroup>` : ''}</select></div>`).join('')}
      <p class="small muted">Put back adds it to the shelf count. Leave as used keeps the cost on ${esc(w.unit || 'the unit')}${how === 'delete' ? ' (the work order number stays on the movement)' : ''}.</p>`,
      [{ label: 'Back', run: dd => { dd.close(); fin(false); } }, { label: how === 'delete' ? 'Do it and delete' : 'Do it and cancel', cls: 'primary', run: async dd => {
        try {
          for (const [i, r] of rows.entries()) { const c = $(`[data-sp="${i}"]`, dd).value, it = I.items.find(x => x.id === r.itemId); if (c === 'keep' || !it) continue;
            const base = { assetId: r.assetId || w.assetId || '', unit: r.unit || w.unit || '', woId: w.id, woNo: w.no || '', job: r.job || '' };
            if (c === 'back') await move(it, 'return', r.qty, { ...base, note: `${w.no || 'Work order'} ${how === 'delete' ? 'deleted' : 'cancelled'}` });
            else { const to = others.find(x => 'wo:' + x.id === c); if (!to) continue;
              await move(it, 'return', r.qty, { ...base, note: `Moved to ${to.no || 'another work order'}` });
              const it2 = I.items.find(x => x.id === r.itemId) || it;
              await move(it2, 'use', r.qty, { assetId: to.assetId || '', unit: to.unit || '', woId: to.id, woNo: to.no || '', note: `Moved from ${w.no || 'another work order'}` }); } }
          dd.close(); fin(true);
        } catch (e) { toast(errText(e), 'bad'); } } }]);
    d.addEventListener('close', () => fin(false), { once: true });
  });
}
export function settlePOStock(po) {
  const rows = poNetStock(po.id); if (!rows.length) return Promise.resolve(true);
  return new Promise(res => {
    let done = false; const fin = v => { if (!done) { done = true; res(v); } };
    const d = dlg(`Stock from ${po.no}`, `<p>Deleting <b>${esc(po.no)}</b>. These items were received into stock from it. What happens to each?</p>
      ${rows.map((r, i) => { const it = I.items.find(x => x.id === r.itemId), have = it ? +it.qty || 0 : 0;
        return `<div style="border-bottom:1px solid var(--line);padding:8px 0"><b>${esc(r.item)}</b> · ${qtyTxt(r)} received <span class="small muted">· ${num(have)} on the shelf now</span>
        <select data-ps="${i}" style="margin-top:6px"><option value="out">Take it back out of stock (it never came, or went back)</option><option value="keep">Keep it in stock</option></select></div>`; }).join('')}
      <p class="small muted">Take out logs a count fix on the item. Keep leaves the stock as received; the movement keeps the old PO number.</p>`,
      [{ label: 'Back', run: dd => { dd.close(); fin(false); } }, { label: 'Do it and delete', cls: 'primary', run: async dd => {
        try {
          for (const [i, r] of rows.entries()) { if ($(`[data-ps="${i}"]`, dd).value !== 'out') continue; const it = I.items.find(x => x.id === r.itemId); if (!it) continue;
            await move(it, 'adjust', -r.qty, { poId: po.id, poNo: po.no, note: `${po.no} deleted: taken back out` }); }
          dd.close(); fin(true);
        } catch (e) { toast(errText(e), 'bad'); } } }]);
    d.addEventListener('close', () => fin(false), { once: true });
  });
}
