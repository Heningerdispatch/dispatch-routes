// Purchase orders. Anyone can request one (crew app or office). Approval follows each group's dollar limit:
// at or under the requester's own limit it's approved straight away; over it, someone with a high enough limit approves.
// Flow: Waiting for approval → Approved (buy it, quote the PO number) → Received (receipt photo, final amount) → Entered in QuickBooks (closed).
import { $, $$, esc, t12, day, toast, errText, twoTap, shrinkPhoto } from './common.js';
import { groupsCfg, groupOf, canApprove, limitTxt, pvMe } from './groups.js';
import { assetList, assetLabel, assetByUnit, CATS } from './assets.js';
import { loadPdfjs } from './safetydocs.js';
import { header as pkHeader, printDoc as pkPrint } from './printkit.js';

export const PO_CATS = ['Parts & repairs', 'Fuel', 'Salt, sand & ice melt', 'Shop supplies', 'Small tools', 'Equipment rental', 'Subcontractor', 'Safety & PPE', 'Office', 'Other'];
export const PO_ST = { pending: ['Waiting for approval', 'amber'], approved: ['Approved', 'blue'], received: ['Received', 'green'], closed: ['Entered in QuickBooks', 'grey'], rejected: ['Not approved', 'red'], cancelled: ['Cancelled', 'grey'] };
const GST = 0.05;
const money = n => '$' + (Math.round((n || 0) * 100) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const DAY = 864e5;
export const poTotals = po => { const sub = (po.lines || []).reduce((s, l) => s + (+l.qty || 0) * (+l.price || 0), 0), tax = po.gst === false ? 0 : sub * GST; return { sub, tax, total: sub + tax }; };
const finalAmt = po => po.recv && po.recv.amount != null ? +po.recv.amount : poTotals(po).total;
const stTag = po => { const [l, c] = PO_ST[po.status] || [po.status, 'grey']; return `<span class="tag ${c}">${esc(l)}</span>`; };

const X = { pos: [], vendors: [], gcfg: groupsCfg(null), unsubs: [], filter: 'open', q: '', pm: {} };
// How a PO is paid: on account (the vendor bills us) or one of the company credit cards (meta/purchasing.cards: [{ id, name, last4 }]).
export const payTxt = po => po.pay === 'card' ? `Credit card${po.cardName ? ': ' + po.cardName : ''}` : po.pay === 'account' ? 'On account' : '';
export const poCards = () => (X.pm.cards || []);
export const poCanBooks = () => !!(CX && (myGroup().poBooks || pvMe()));
let CX = null;
const me = () => CX.me();
const mePerson = () => CX.people().find(p => p.id === me()) || {};
const myGroup = () => groupOf(X.gcfg, mePerson());
const pn = id => CX.pname(id);
const posFor = () => { resub(); return myGroup().poAll ? X.pos : X.pos.filter(p => p.by === me()); };
// Waiting for me: over the requester's own limit, within mine, and not my own request.
const waitingForMe = () => X.pos.filter(p => p.status === 'pending' && p.by !== me() && canApprove(X.gcfg, mePerson(), poTotals(p).total));
export const allPOs = () => X.pos;
export const setPOStatus = (po, st, what, extra) => setSt(po, st, what, extra);
export const poBadge = () => { resub(); return waitingForMe().length; };

export function startPO(ctx) {
  stopPO(); CX = ctx; const be = ctx.backend, fail = () => {};
  X.unsubs.push(be.watch('meta/groups', d => { X.gcfg = groupsCfg(d); resub(); ctx.changed && ctx.changed(); }, () => resub()));
  X.unsubs.push(be.watch('meta/purchasing', d => { X.pm = d || {}; }, () => {}));
  X.unsubs.push(be.watchList('vendors', [], vs => { X.vendors = vs.sort((a, b) => a.name.localeCompare(b.name)); }, fail));
  return stopPO;
}
let poUnsub = [], subFor = null;
function resub() {
  const all = myGroup().poAll || myGroup().limit !== 0, key = all ? 'all' : 'mine';
  if (key === subFor) return; subFor = key; poUnsub.forEach(u => u()); poUnsub = [];
  const cb = ps => { X.pos = ps.sort((a, b) => (b.at || 0) - (a.at || 0)); CX.changed && CX.changed(); const ae = document.activeElement; if ($('#poDlg') && $('#poDlg').open && X.view && !(ae && ae.id === 'poQ')) X.view(); };
  poUnsub.push(CX.backend.watchList('pos', all ? [['at', '>=', Date.now() - 400 * DAY]] : [['by', '==', me()]], cb, e => toast(errText(e), 'bad')));
}
export function stopPO() { X.unsubs.forEach(u => { try { u(); } catch (e) {} }); X.unsubs = []; poUnsub.forEach(u => u()); poUnsub = []; subFor = null; }

/* ---------- Own dialog (same in both apps) ---------- */
function dlg(title, body, buttons) {
  let d = $('#poDlg');
  if (!d) { d = document.createElement('dialog'); d.id = 'poDlg'; d.innerHTML = '<div class="dh"></div><div class="db"></div><div class="df"></div>'; document.body.appendChild(d); d.addEventListener('close', () => { X.view = null; }); }
  X.view = null; $('.dh', d).textContent = title; $('.db', d).innerHTML = body; const f = $('.df', d); f.innerHTML = '';
  for (const b of buttons) {
    const el = document.createElement('button'); el.type = 'button'; el.className = 'btn ' + (b.cls || ''); el.textContent = b.label;
    if (b.two) twoTap(el, b.two, () => b.run(d)); else el.onclick = () => b.run ? b.run(d) : d.close();
    f.appendChild(el);
  }
  if (!d.open) d.showModal(); $('.db', d).scrollTop = 0; return d;
}

/* ---------- List (crew app: a full-screen dialog; office: the Purchasing tab) ---------- */
function listHTML(rows) {
  return rows.length ? `<div class="polist">${rows.map(p => { const t = poTotals(p); return `<button type="button" class="poitem" data-po="${p.id}">
    <div class="row" style="justify-content:space-between;gap:6px"><b>${esc(p.no || 'PO')} · ${esc(p.vendor || '')}</b><span>${money(finalAmt(p))}</span></div>
    <div class="small muted">${esc(day(p.at))} · ${esc(pn(p.by))} · ${esc(p.cat || '')}${p.jobCode ? ' · ' + esc(p.jobCode) : ''}${p.job ? ' · ' + esc(p.job) : ''}${p.unit ? ' · ' + esc(p.unit) : ''}${p.pay === 'card' ? ' · 💳' : ''}</div><div>${stTag(p)}${p.nPh ? ` <span class="small muted">📎 ${p.nPh}</span>` : ''}</div></button>`; }).join('')}</div>` : '<p class="muted">None.</p>';
}
const FILTERS = [['open', 'Open'], ['mine', 'Mine'], ['wait', 'Waiting for me'], ['books', 'To enter in QuickBooks'], ['all', 'All']];
function filtered() {
  const q = X.q.toLowerCase(), base = posFor();
  const f = { open: p => ['pending', 'approved'].includes(p.status), mine: p => p.by === me(), wait: p => waitingForMe().includes(p), books: p => p.status === 'received', all: () => true }[X.filter] || (() => true);
  return base.filter(f).filter(p => !q || [p.no, p.vendor, p.job, p.jobCode, p.unit, p.cat, pn(p.by), ...(p.lines || []).map(l => l.desc)].join(' ').toLowerCase().includes(q));
}
const filterBar = () => `<div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0">${FILTERS.filter(([k]) => k !== 'books' || myGroup().poBooks).filter(([k]) => k !== 'wait' || myGroup().limit !== 0).map(([k, l]) => `<button class="btn sm ${X.filter === k ? 'primary' : ''}" data-pof="${k}" type="button">${esc(l)}${k === 'wait' && waitingForMe().length ? ` (${waitingForMe().length})` : ''}</button>`).join('')}
  <input id="poQ" placeholder="Search PO #, vendor, job code, item, unit" value="${esc(X.q)}" style="flex:1 1 180px;width:auto"></div>`;
function wireList(root, again) {
  $$('[data-pof]', root).forEach(b => b.onclick = () => { X.filter = b.dataset.pof; again(); });
  const q = $('#poQ', root); if (q) q.oninput = () => { X.q = q.value; const l = $('#poRows', root); if (l) { l.innerHTML = listHTML(filtered()); wireRows(l); } };
  wireRows(root);
}
const wireRows = root => $$('[data-po]', root).forEach(b => b.onclick = () => openPO(b.dataset.po));

// Crew app: Purchase orders screen.
export function crewPOs() {
  if (!myGroup().poAll && X.filter !== 'mine') X.filter = 'mine';
  const d = dlg('Purchase orders', `<button class="btn primary full" id="poNew" type="button">+ New purchase order</button>${filterBar()}<div id="poRows">${listHTML(filtered())}</div>`, [{ label: 'Close' }]);
  d.classList.add('podlg'); X.view = crewPOs;
  $('#poNew').onclick = () => poForm(null);
  wireList(d, crewPOs);
}

// Office app: Purchasing tab.
export function poTab(p) {
  const rows = filtered(), tot = rows.reduce((s, x) => s + finalAmt(x), 0);
  p.innerHTML = `<div class="row" style="justify-content:space-between"><h2 style="margin:0">Purchase orders</h2><div class="row" style="gap:6px"><button class="btn" id="poCsv" type="button">Export CSV</button><button class="btn primary" id="poNew" type="button">+ New PO</button></div></div>
    <p class="small muted">Your group: <b>${esc(myGroup().name)}</b> · approval limit ${esc(limitTxt(myGroup().limit))}. Requests at or under the requester’s own limit are approved straight away.</p>
    ${filterBar()}<div class="card" style="padding:8px"><div class="small muted" style="margin:0 4px 6px">${rows.length} PO${rows.length === 1 ? '' : 's'} · ${money(tot)}</div><div id="poRows">${listHTML(rows)}</div></div>
    ${vendorsCard()}`;
  $('#poNew').onclick = () => poForm(null);
  $('#poCsv').onclick = () => exportCsv(rows);
  wireList(p, () => CX.draw());
  wireVendors(p);
}

/* ---------- New / edit ---------- */
export const newPO = pre => poForm(null, pre);
function poForm(po, pre) {
  const isNew = !po; po = po || { lines: [{ desc: '', qty: 1, price: '' }], gst: true, cat: PO_CATS[0], ...(pre || {}) };
  const sites = Object.values(CX.sites() || {}).filter(s => s.active !== false && !s.archived && s.name).sort((a, b) => (a.jobCode || 'zzz').localeCompare(b.jobCode || 'zzz') || a.name.localeCompare(b.name));
  const units = assetList().filter(a => a.active !== false && !/sold|retired/i.test(a.status || '')).sort((a, b) => String(a.unit).localeCompare(String(b.unit), undefined, { numeric: true }));
  const vend = X.vendors.map(v => v.name), vIn = po.vendor && !vend.some(v => v.toLowerCase() === po.vendor.toLowerCase());
  const siteOf = po.siteId ? sites.find(s => s.id === po.siteId) : sites.find(s => s.name === po.job);
  const jobSel = siteOf ? siteOf.id : po.job === 'Shop / overhead' ? '__shop' : po.job ? '__other' : '';
  const unitIn = po.unit && !units.some(a => a.unit === po.unit);
  const lineRow = (l, i) => `<div class="poline" data-li="${i}"><input data-lf="desc" placeholder="Item / part # / description" value="${esc(l.desc || '')}" aria-label="Item"><input data-lf="qty" type="number" inputmode="decimal" step="any" min="0" value="${esc(l.qty ?? 1)}" aria-label="Quantity" placeholder="Qty"><input data-lf="price" type="number" inputmode="decimal" step="0.01" min="0" placeholder="$ each" value="${esc(l.price ?? '')}" aria-label="Price each"><button class="btn sm" data-ldel="${i}" type="button" aria-label="Remove item">✕</button></div>`;
  const imgs = [];
  const d = dlg(isNew ? 'New purchase order' : `Change ${po.no}`, `
    <label class="f" for="pfVs">Vendor</label><select id="pfVs"><option value="">Pick a vendor…</option>${vend.map(v => `<option ${!vIn && po.vendor && v.toLowerCase() === po.vendor.toLowerCase() ? 'selected' : ''}>${esc(v)}</option>`).join('')}<option value="__new" ${vIn ? 'selected' : ''}>＋ New vendor (type it)</option></select>
    <input id="pfV" value="${esc(vIn ? po.vendor : '')}" placeholder="Type the vendor name, e.g. Brandt, Princess Auto" autocomplete="off" ${vIn ? '' : 'hidden'} style="margin-top:6px">
    <label class="f" for="pfJs">Job site (optional)</label><select id="pfJs"><option value="">None</option><option value="__shop" ${jobSel === '__shop' ? 'selected' : ''}>Shop / overhead</option>
      ${sites.map(s => `<option value="${s.id}" ${jobSel === s.id ? 'selected' : ''}>${esc((s.jobCode ? s.jobCode + ' · ' : '') + s.name)}</option>`).join('')}<option value="__other" ${jobSel === '__other' ? 'selected' : ''}>Something else (type it)</option></select>
    <input id="pfJ" value="${esc(jobSel === '__other' ? po.job : '')}" placeholder="Job or site name" ${jobSel === '__other' ? '' : 'hidden'} style="margin-top:6px"><div class="small" id="pfJc"></div>
    <div class="two"><div><label class="f" for="pfC">Category</label><select id="pfC">${PO_CATS.map(c => `<option ${c === po.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
      <div><label class="f" for="pfUs">Unit / equipment (optional)</label><select id="pfUs"><option value="">None</option>${CATS.map(c => { const l = units.filter(a => (a.cat || 'Other') === c); return l.length ? `<optgroup label="${esc(c)}">${l.map(a => `<option value="${esc(a.unit)}" ${po.unit === a.unit ? 'selected' : ''}>${esc(a.unit + ' · ' + assetLabel(a))}</option>`).join('')}</optgroup>` : ''; }).join('')}
        ${(() => { const rest = units.filter(a => !CATS.includes(a.cat || 'Other')); return rest.length ? `<optgroup label="Other">${rest.map(a => `<option value="${esc(a.unit)}" ${po.unit === a.unit ? 'selected' : ''}>${esc(a.unit + ' · ' + assetLabel(a))}</option>`).join('')}</optgroup>` : ''; })()}<option value="__other" ${unitIn ? 'selected' : ''}>Something else (type it)</option></select>
        <input id="pfU" value="${esc(unitIn ? po.unit : '')}" placeholder="Unit #" ${unitIn ? '' : 'hidden'} style="margin-top:6px"><div class="small muted" id="pfUl"></div></div></div>
    <label class="f" for="pfPay">Payment</label><select id="pfPay"><option value="account" ${po.pay !== 'card' ? 'selected' : ''}>On account (the vendor bills us)</option>${poCards().map(c => `<option value="card:${esc(c.id)}" ${po.pay === 'card' && po.card === c.id ? 'selected' : ''}>Credit card: ${esc(c.name)}${c.last4 ? ' ••' + esc(c.last4) : ''}</option>`).join('')}<option value="card:" ${po.pay === 'card' && !po.card ? 'selected' : ''}>Credit card (another card)</option></select>
    <label class="f">Items</label><div class="polines" id="pfL">${po.lines.map(lineRow).join('')}</div><button class="btn sm" id="pfAdd" type="button">+ Add item</button>
    <label class="chk" style="margin-top:10px"><input type="checkbox" id="pfG" ${po.gst === false ? '' : 'checked'}> Add GST (5%)</label>
    <div class="pototal" id="pfT"></div>
    <label class="f" for="pfN">Notes (optional)</label><textarea id="pfN" rows="2" placeholder="What it’s for, quote #, pickup or delivery">${esc(po.notes || '')}</textarea>
    ${isNew ? photoPicker('Photos (optional): a quote, the part, its label') : ''}
    <p class="small muted" id="pfMsg"></p>`,
    [{ label: 'Cancel', run: d => isNew ? (CX.app === 'crew' ? crewPOs() : d.close()) : openPO(po.id) }, { label: isNew ? 'Submit' : 'Save', cls: 'primary', run: () => save() }]);
  d.classList.add('podlg');
  if (isNew) wirePhotos(po, imgs);
  const toggle = (sel, inp) => { $(sel).onchange = () => { const o = $(sel).value === '__new' || $(sel).value === '__other'; $(inp).hidden = !o; if (o) $(inp).focus(); showJ(); showU(); }; };
  const showJ = () => { const v = $('#pfJs').value, s = sites.find(x => x.id === v); $('#pfJc').innerHTML = s ? (s.jobCode ? `Job code <b>${esc(s.jobCode)}</b>` : '<span class="muted">This site has no job code yet (set it under Addresses).</span>') : ''; };
  const showU = () => { const as = assetByUnit(unitVal()); $('#pfUl').textContent = as ? (as.status && as.status !== 'Operational' ? as.status : '') : ''; };
  const unitVal = () => $('#pfUs').value === '__other' ? $('#pfU').value.trim() : $('#pfUs').value;
  toggle('#pfVs', '#pfV'); toggle('#pfJs', '#pfJ'); toggle('#pfUs', '#pfU'); showJ(); showU();
  const read = () => $$('.poline', d).map(r => ({ desc: $('[data-lf=desc]', r).value.trim(), qty: +$('[data-lf=qty]', r).value || 0, price: +$('[data-lf=price]', r).value || 0 })).filter(l => l.desc || l.price);
  const calc = () => {
    const t = poTotals({ lines: read(), gst: $('#pfG').checked }), self = canApprove(X.gcfg, mePerson(), t.total);
    $('#pfT').innerHTML = `Subtotal ${money(t.sub)} · GST ${money(t.tax)} · <b>Total ${money(t.total)}</b>`;
    $('#pfMsg').textContent = !t.total ? '' : self ? `Within your limit (${limitTxt(myGroup().limit)}): approved as soon as you submit.` : `${myGroup().limit ? `Over your limit (${limitTxt(myGroup().limit)}): a` : 'A'} manager approves it before you buy.`;
  };
  const wireLines = () => { $$('#pfL input', d).forEach(i => i.oninput = calc); $$('[data-ldel]', d).forEach(b => b.onclick = () => { if ($$('.poline', d).length > 1) { b.closest('.poline').remove(); calc(); } }); };
  $('#pfAdd').onclick = () => { $('#pfL').insertAdjacentHTML('beforeend', lineRow({ qty: 1 }, $$('.poline', d).length)); wireLines(); $$('.poline [data-lf=desc]', d).pop().focus(); };
  $('#pfG').onchange = calc; wireLines(); calc();
  async function save() {
    const lines = read(), vendor = $('#pfVs').value === '__new' ? $('#pfV').value.trim() : $('#pfVs').value;
    if (!vendor) return toast('Pick or type the vendor', 'bad');
    if (!lines.length || lines.some(l => !l.desc)) return toast('Each item needs a description', 'bad');
    const js = $('#pfJs').value, site = sites.find(x => x.id === js), job = site ? site.name : js === '__shop' ? 'Shop / overhead' : js === '__other' ? $('#pfJ').value.trim() : '';
    const uv = unitVal(), asset = assetByUnit(uv);
    const data = { vendor, cat: $('#pfC').value, unit: asset ? asset.unit : uv, assetId: asset ? asset.id : null, woId: po.woId || null, woNo: po.woNo || null, job, jobCode: site ? (site.jobCode || '') : '', siteId: site ? site.id : null, lines, gst: $('#pfG').checked, notes: $('#pfN').value.trim(), urgent: false,
      ...(pv => { const [k, id] = pv.split(':'), c = poCards().find(x => x.id === id); return k === 'card' ? { pay: 'card', card: id || '', cardName: c ? c.name + (c.last4 ? ' ••' + c.last4 : '') : '' } : { pay: 'account', card: '', cardName: '' }; })($('#pfPay').value) };
    const t = poTotals(data); data.total = Math.round(t.total * 100) / 100;
    const btns = $$('#poDlg .df button'); btns.forEach(b => b.disabled = true);
    try {
      if (!X.vendors.some(v => v.name.toLowerCase() === vendor.toLowerCase())) CX.backend.set('vendors/' + CX.backend.newId(), { name: vendor, by: me(), at: Date.now() }).catch(() => {});
      if (isNew) {
        const seq = await CX.backend.get('meta/poSeq'), n = ((seq && seq.n) || 1000) + 1;
        await CX.backend.set('meta/poSeq', { n });
        const self = canApprove(X.gcfg, mePerson(), t.total), id = CX.backend.newId(), now = Date.now(), np = { id, no: 'PO-' + n };
        const nPh = imgs.length ? await savePhotos(np, imgs) : 0;
        await CX.backend.set('pos/' + id, { ...data, no: 'PO-' + n, by: me(), at: now, status: self ? 'approved' : 'pending', ...(nPh ? { nPh } : {}), log: [{ by: me(), at: now, what: (self ? 'Requested and approved (within own limit)' : 'Requested') + (nPh ? ` with ${nPh} photo${nPh > 1 ? 's' : ''}` : '') }] });
        toast(self ? `PO-${n} approved. Quote it when you buy.` : `PO-${n} sent for approval`);
        openPO(id);
      } else {
        const over = !canApprove(X.gcfg, mePerson(), t.total) && po.status === 'approved' && t.total > (po.total || 0) + 0.005;
        await CX.backend.update('pos/' + po.id, { ...data, ...(over ? { status: 'pending' } : {}), log: [...(po.log || []), { by: me(), at: Date.now(), what: 'Changed' + (over ? ': total went up, needs approval again' : '') }] });
        toast('Saved'); openPO(po.id);
      }
    } catch (e) { toast(errText(e), 'bad'); btns.forEach(b => b.disabled = false); }
  }
}

/* ---------- One PO ---------- */
export function openPO(id) {
  const po = X.pos.find(p => p.id === id);
  if (!po) { dlg('Purchase order', '<p class="muted">Loading…</p>', [{ label: 'Close' }]); X.view = () => openPO(id); return; }
  const t = poTotals(po), g = myGroup(), mine = po.by === me();
  const canAp = po.status === 'pending' && !mine && canApprove(X.gcfg, mePerson(), t.total);
  const canEdit = ['pending', 'approved'].includes(po.status) && (mine || g.poAll && g.limit !== 0);
  const canRecv = po.status === 'approved' && (mine || g.poReceive);
  const body = `<div class="row" style="justify-content:space-between"><div><b style="font-size:1.15rem">${esc(po.no)}</b> · ${esc(po.vendor)}</div><div>${stTag(po)}</div></div>
    <div class="small muted">${esc(po.cat || '')}${po.jobCode ? ' · <b>' + esc(po.jobCode) + '</b>' : ''}${po.job ? ' · ' + esc(po.job) : ''}${po.unit ? ' · ' + esc(po.unit) : ''}${payTxt(po) ? ' · 💳 ' + esc(payTxt(po)) : ''} · requested by ${esc(pn(po.by))} ${esc(day(po.at))} ${esc(t12(po.at))}</div>
    ${po.status === 'approved' ? `<div class="banner info" style="margin-top:8px">Approved. Give the vendor PO number <b>${esc(po.no)}</b>, then tap <b>Received</b> and add a photo of the receipt.</div>` : ''}
    ${po.status === 'pending' ? `<div class="banner warn" style="margin-top:8px">Waiting for approval. Needs someone with a limit of ${money(t.total)} or more.</div>` : ''}
    <table class="t" style="margin-top:8px"><thead><tr><th>Item</th><th style="text-align:right">Qty</th><th style="text-align:right">Each</th><th style="text-align:right">Amount</th></tr></thead><tbody>
      ${(po.lines || []).map(l => `<tr><td>${esc(l.desc)}</td><td style="text-align:right">${esc(l.qty)}</td><td style="text-align:right">${money(l.price)}</td><td style="text-align:right">${money(l.qty * l.price)}</td></tr>`).join('')}
      <tr><td colspan="3" style="text-align:right">Subtotal</td><td style="text-align:right">${money(t.sub)}</td></tr><tr><td colspan="3" style="text-align:right">GST</td><td style="text-align:right">${money(t.tax)}</td></tr>
      <tr><td colspan="3" style="text-align:right"><b>Total</b></td><td style="text-align:right"><b>${money(t.total)}</b></td></tr></tbody></table>
    ${po.notes ? `<p><b>Notes:</b> ${esc(po.notes)}</p>` : ''}${po.woNo ? `<p class="small">For work order <b>${esc(po.woNo)}</b></p>` : ''}
    ${po.recv ? `<div class="card" style="padding:10px"><b>Received</b> ${esc(day(po.recv.at))} by ${esc(pn(po.recv.by))} · final amount <b>${money(po.recv.amount)}</b>${po.recv.inv ? ' · invoice ' + esc(po.recv.inv) : ''}${po.recv.note ? '<div class="small">' + esc(po.recv.note) + '</div>' : ''}
      ${Math.abs(po.recv.amount - t.total) > 0.01 ? `<div class="small" style="color:#b8323a">${money(po.recv.amount - t.total)} different from the PO</div>` : ''}</div>` : ''}
    <div><b class="small">Photos & files</b><div id="poPh" class="pophs small muted">${po.photo || po.nPh ? 'Loading photos…' : po.status === 'received' || po.status === 'closed' ? 'No receipt or invoice yet. Add it with 📷 Add photo or file.' : 'None yet.'}</div></div>
    ${po.books ? `<p class="small">Entered in QuickBooks by ${esc(pn(po.books.by))} ${esc(day(po.books.at))}${po.books.ref ? ' · bill ' + esc(po.books.ref) : ''}</p>` : ''}
    <details><summary class="small">History</summary>${(po.log || []).map(l => `<div class="small">${esc(day(l.at))} ${esc(t12(l.at))} · ${esc(pn(l.by))}: ${esc(l.what)}</div>`).join('')}</details>`;
  const btns = [];
  if (CX.app === 'crew') btns.push({ label: '‹ All POs', run: () => crewPOs() });
  btns.push({ label: 'Print', run: () => printPO(po) });
  if (canEdit) btns.push({ label: 'Change', run: () => poForm(po) });
  if (['pending', 'approved'].includes(po.status) && (mine || g.poAll && g.limit !== 0)) btns.push({ label: 'Cancel PO', cls: 'danger', two: 'Tap again to cancel', run: () => setSt(po, 'cancelled', 'Cancelled') });
  if (canAp) { btns.push({ label: 'Not approved', cls: 'danger', run: () => reject(po) }); btns.push({ label: 'Approve', cls: 'primary', run: () => setSt(po, 'approved', 'Approved') }); }
  if (canRecv) btns.push({ label: 'Received', cls: 'primary', run: () => receive(po) });
  if (!['cancelled'].includes(po.status) && (mine || g.poReceive || g.poBooks || g.poAll)) btns.push({ label: '📷 Add photo or file', run: () => addPhotos(po) });
  if (CX.app !== 'crew') btns.push({ label: 'Close' });
  const d = dlg(`Purchase order ${po.no}`, body, btns); d.classList.add('podlg'); X.view = () => openPO(id);
  if ((po.photo || po.nPh) && $('#poPh')) Promise.all([po.photo ? CX.backend.get('pophotos/' + po.id) : null, ...Array.from({ length: po.nPh || 0 }, (_, i) => CX.backend.get(`pophotos/${po.id}~${i + 1}`))])
    .then(ps => { const el = $('#poPh'); if (el) el.innerHTML = ps.filter(p => p && p.img).map(p => `<a href="${p.img}" target="_blank" rel="noopener"><img src="${p.img}" alt="Receipt or invoice"></a>`).join('') || 'No photos'; }).catch(() => {});
}
async function setSt(po, status, what, extra = {}) {
  try { await CX.backend.update('pos/' + po.id, { status, ...extra, log: [...(po.log || []), { by: me(), at: Date.now(), what }] }); toast(what); }
  catch (e) { toast(errText(e), 'bad'); }
}
function reject(po) {
  dlg(`Not approving ${po.no}`, `<label class="f" for="rjW">Reason (the requester sees this)</label><input id="rjW" placeholder="e.g. Use the parts in stock; get a second quote">`,
    [{ label: 'Back', run: () => openPO(po.id) }, { label: 'Not approved', cls: 'danger', run: async () => { const w = $('#rjW').value.trim(); if (!w) return toast('Add a reason', 'bad'); await setSt(po, 'rejected', 'Not approved: ' + w); openPO(po.id); } }]);
}
const photoPicker = (label = 'Photos of the receipt, invoice or packing slip') => `<label class="f">${esc(label)}</label><div class="two"><label class="btn full" style="text-align:center">📷 Take a photo<input id="rcP" type="file" accept="image/*" capture="environment" hidden></label>
  <label class="btn full" style="text-align:center">⬆️ Upload photo or PDF<input id="rcU" type="file" accept="image/*,application/pdf,.pdf" multiple hidden></label></div><div id="rcPv" class="pophs small muted">Up to 6 at a time. A PDF is saved as pictures of its pages (first 4).</div>`;
function wirePhotos(po, imgs) {
  const box = () => $('#rcPv'), show = () => { box().innerHTML = imgs.map((i, k) => `<span style="position:relative"><img src="${i}" alt=""><button type="button" class="btn sm" data-rcx="${k}" style="position:absolute;top:2px;right:2px;padding:0 6px" aria-label="Remove">✕</button></span>`).join('') + `<div>${imgs.length} picture${imgs.length === 1 ? '' : 's'} ready to save.</div>`;
    $$('[data-rcx]').forEach(b => b.onclick = () => { imgs.splice(+b.dataset.rcx, 1); show(); }); };
  const stamp = () => `${po.no || 'New PO'} · ${day(Date.now())}`;
  const add = async files => { for (const f of files) {
      if (imgs.length >= 6) { toast('Up to 6 at a time. Save, then add more.', 'bad'); break; }
      box().textContent = 'Reading ' + (f.name || 'photo') + '…';
      try {
        if (/pdf/i.test(f.type) || /\.pdf$/i.test(f.name || '')) { const lib = await loadPdfjs(), pdf = await lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise;
          for (let n = 1; n <= Math.min(4, pdf.numPages) && imgs.length < 6; n++) { const pg = await pdf.getPage(n), v0 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: Math.min(2.5, 1400 / Math.max(v0.width, v0.height)) }), cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height;
            await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise; imgs.push(cv.toDataURL('image/jpeg', 0.7)); } }
        else imgs.push(await shrinkPhoto(f, stamp()));
      } catch (e) { toast('Couldn’t read ' + (f.name || 'that file'), 'bad'); } }
    show(); };
  $('#rcP').onchange = () => { const f = [...$('#rcP').files]; $('#rcP').value = ''; add(f); };
  $('#rcU').onchange = () => { const f = [...$('#rcU').files]; $('#rcU').value = ''; add(f); };
}
async function savePhotos(po, imgs) {
  let n = po.nPh || 0;
  for (const img of imgs) { n++; await CX.backend.set(`pophotos/${po.id}~${n}`, { img, by: me(), at: Date.now() }); }
  return n;
}
function receive(po) {
  const imgs = [];
  dlg(`Received ${po.no}`, `<label class="f" for="rcA">Final amount on the receipt (with GST)</label><input id="rcA" type="number" inputmode="decimal" step="0.01" value="${poTotals(po).total.toFixed(2)}">
    <label class="f" for="rcI">Invoice / receipt # (optional)</label><input id="rcI">${photoPicker()}
    <label class="f" for="rcN">Note (optional)</label><input id="rcN" placeholder="e.g. 1 part back-ordered">
    <p class="small muted">No receipt yet? Save now and use <b>📷 Add photo</b> on the PO when the invoice comes in.</p>`,
    [{ label: 'Back', run: () => openPO(po.id) }, { label: 'Save', cls: 'primary', run: async () => {
      const amount = +$('#rcA').value; if (!(amount >= 0) || $('#rcA').value === '') return toast('Enter the final amount', 'bad');
      try {
        const nPh = await savePhotos(po, imgs);
        await setSt(po, 'received', 'Received' + (imgs.length ? ` with ${imgs.length} photo${imgs.length > 1 ? 's' : ''}` : ''), { nPh, recv: { by: me(), at: Date.now(), amount: Math.round(amount * 100) / 100, inv: $('#rcI').value.trim(), note: $('#rcN').value.trim() } });
        openPO(po.id);
      } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  wirePhotos(po, imgs);
}
function addPhotos(po) {
  const imgs = [];
  dlg(`Photos or files for ${po.no}`, photoPicker('Receipt, invoice, packing slip, quote or a photo of the part'), [{ label: 'Back', run: () => openPO(po.id) }, { label: 'Save photos', cls: 'primary', run: async () => {
    if (!imgs.length) return toast('Take a photo or pick a file first', 'bad');
    try { const nPh = await savePhotos(po, imgs); await setSt(po, po.status, `Added ${imgs.length} photo${imgs.length > 1 ? 's' : ''}`, { nPh }); openPO(po.id); } catch (e) { toast(errText(e), 'bad'); }
  } }]);
  wirePhotos(po, imgs);
}
export function books(po) {
  dlg(`Entered in QuickBooks: ${po.no}`, `<label class="f" for="bkR">QuickBooks bill # or reference (optional)</label><input id="bkR">`,
    [{ label: 'Back', run: () => openPO(po.id) }, { label: 'Mark entered', cls: 'primary', run: async () => { await setSt(po, 'closed', 'Entered in QuickBooks', { books: { by: me(), at: Date.now(), ref: $('#bkR').value.trim() } }); openPO(po.id); } }]);
}

/* ---------- Vendors (office) ---------- */
function vendorsCard() {
  return `<details class="card" data-vend><summary><b>Vendors (${X.vendors.length})</b> <span class="muted small">added automatically the first time someone uses one</span></summary>
    <table class="t">${X.vendors.map(v => `<tr><td>${esc(v.name)}</td><td>${esc(v.phone || '')}</td><td>${esc(v.acct ? 'Acct ' + v.acct : '')}</td><td><button class="btn sm" data-ve="${v.id}" type="button">Edit</button></td></tr>`).join('')}</table></details>`;
}
function wireVendors(p) {
  $$('[data-ve]', p).forEach(b => b.onclick = () => { const v = X.vendors.find(x => x.id === b.dataset.ve);
    dlg('Vendor', `<label class="f" for="vN">Name</label><input id="vN" value="${esc(v.name)}"><label class="f" for="vP">Phone</label><input id="vP" value="${esc(v.phone || '')}"><label class="f" for="vA">Our account #</label><input id="vA" value="${esc(v.acct || '')}">`,
      [{ label: 'Delete', cls: 'danger', two: 'Tap again', run: async d => { await CX.backend.del('vendors/' + v.id); d.close(); } }, { label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async d => {
        try { await CX.backend.update('vendors/' + v.id, { name: $('#vN').value.trim() || v.name, phone: $('#vP').value.trim(), acct: $('#vA').value.trim() }); d.close(); toast('Saved'); } catch (e) { toast(errText(e), 'bad'); } } }]); });
}

/* ---------- Print and export ---------- */
function printPO(po) {
  const w = window.open('', '_blank'); if (!w) return toast('Allow pop-ups to print the PO', 'bad');
  const t = poTotals(po), logo = new URL('logo.png', location.href).href, co = (CX.company && CX.company()) || {};
  const appr = (po.log || []).filter(l => /approved/i.test(l.what) && !/not approved/i.test(l.what)).pop();
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(po.no)}</title><style>body{font:13px/1.4 system-ui,Segoe UI,Arial;margin:30px;color:#111}header{display:flex;gap:14px;align-items:center;border-bottom:2px solid #1f2a36;padding-bottom:10px}header img{height:56px}
    h1{margin:0;font-size:22px}.co{margin-left:auto;text-align:right}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{border-bottom:1px solid #ddd;padding:6px;text-align:left}.n{text-align:right}.meta{display:grid;grid-template-columns:1fr 1fr;gap:6px 20px;margin-top:14px}</style></head><body>
    <header><img src="${logo}" alt=""><div><h1>Purchase Order ${esc(po.no)}</h1><div>${esc(new Date(po.at).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }))}</div></div>
    <div class="co"><b>${esc(co.name || 'Heninger Landscaping')}</b><br>${esc(co.phone || '403-453-1466')}<br>${esc(co.email || 'admin@heningerlandscaping.com')}</div></header>
    <div class="meta"><div><b>Vendor:</b> ${esc(po.vendor)}</div><div><b>Requested by:</b> ${esc(pn(po.by))}</div><div><b>Category:</b> ${esc(po.cat || '')}</div><div><b>Job / unit:</b> ${esc([po.jobCode, po.job, po.unit].filter(Boolean).join(' · '))}</div>
      <div><b>Payment:</b> ${esc(payTxt(po))}</div><div><b>Status:</b> ${esc((PO_ST[po.status] || [po.status])[0])}</div><div><b>Approved by:</b> ${esc(appr ? pn(appr.by) + ' · ' + day(appr.at) : '')}</div></div>
    <table><thead><tr><th>Item</th><th class="n">Qty</th><th class="n">Each</th><th class="n">Amount</th></tr></thead><tbody>${(po.lines || []).map(l => `<tr><td>${esc(l.desc)}</td><td class="n">${esc(l.qty)}</td><td class="n">${money(l.price)}</td><td class="n">${money(l.qty * l.price)}</td></tr>`).join('')}
    <tr><td colspan="3" class="n">Subtotal</td><td class="n">${money(t.sub)}</td></tr><tr><td colspan="3" class="n">GST</td><td class="n">${money(t.tax)}</td></tr><tr><th colspan="3" class="n">Total</th><th class="n">${money(t.total)}</th></tr></tbody></table>
    ${po.notes ? `<p><b>Notes:</b> ${esc(po.notes)}</p>` : ''}<p style="margin-top:30px">Please quote <b>${esc(po.no)}</b> on your invoice.</p><script>setTimeout(()=>print(),400)<\/script></body></html>`);
  w.document.close();
}
function exportCsv(rows) {
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['PO #', 'Date', 'Vendor', 'Requested by', 'Category', 'Payment', 'Job code', 'Job / site', 'Unit', 'Items', 'Subtotal', 'GST', 'PO total', 'Final amount', 'Invoice #', 'Status', 'Approved by', 'Received', 'Entered in QuickBooks', 'QB reference'];
  const lines = rows.map(p => { const t = poTotals(p), ap = (p.log || []).filter(l => /approved/i.test(l.what) && !/not approved/i.test(l.what)).pop();
    return [p.no, new Date(p.at).toLocaleDateString(), p.vendor, pn(p.by), p.cat, payTxt(p), p.jobCode || '', p.job, p.unit, (p.lines || []).map(l => `${l.qty} x ${l.desc}`).join('; '), t.sub.toFixed(2), t.tax.toFixed(2), t.total.toFixed(2), finalAmt(p).toFixed(2),
      p.recv ? p.recv.inv : '', (PO_ST[p.status] || [p.status])[0], ap ? pn(ap.by) : '', p.recv ? new Date(p.recv.at).toLocaleDateString() : '', p.books ? new Date(p.books.at).toLocaleDateString() : '', p.books ? p.books.ref : ''].map(q).join(','); });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([[head.map(q).join(','), ...lines].join('\r\n')], { type: 'text/csv' }));
  a.download = `purchase-orders-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
}

/* ---------- Purchasing dashboard (office) ----------
   Spend for a period, what's waiting at each step, and POs that need fixing: no job or unit, no job code, parts without a unit,
   no receipt, amount far off the PO. Each flagged PO can be allocated in one step. Plus a printed report with the logo. */
const PD = { per: 'month', from: '', to: '', show: '' };
const SHOP = 'Shop / overhead';
const ymd = ms => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function pdRange() {
  const n = new Date(), y = n.getFullYear(), m = n.getMonth(), k = (yy, mm, dd) => ymd(new Date(yy, mm, dd).getTime());
  if (PD.per === 'month') return [k(y, m, 1), k(y, m + 1, 0), 'This month', [k(y, m - 1, 1), k(y, m, 0)]];
  if (PD.per === 'last') return [k(y, m - 1, 1), k(y, m, 0), 'Last month', [k(y, m - 2, 1), k(y, m - 1, 0)]];
  if (PD.per === 'ytd') return [k(y, 0, 1), ymd(Date.now()), 'Year to date', [k(y - 1, 0, 1), k(y - 1, m, n.getDate())]];
  if (PD.per === 'm12') return [k(y, m - 11, 1), ymd(Date.now()), 'Last 12 months', [k(y, m - 23, 1), k(y, m - 11, 0)]];
  if (PD.per === 'lastyr') return [k(y - 1, 0, 1), k(y - 1, 11, 31), 'Last year', [k(y - 2, 0, 1), k(y - 2, 11, 31)]];
  return [PD.from || k(y, m, 1), PD.to || ymd(Date.now()), 'Custom dates', null];
}
const live = p => !['cancelled', 'rejected'].includes(p.status);
const hasPh = p => !!(p.photo || p.nPh);
const FLAGS = [
  ['alloc', 'Not allocated to a job site or unit', p => live(p) && !p.job && !p.unit],
  ['code', 'Job site without a job code', p => live(p) && p.job && p.job !== SHOP && !p.jobCode],
  ['parts', 'Parts & repairs with no unit', p => live(p) && p.cat === 'Parts & repairs' && !p.unit],
  ['other', 'Category “Other”', p => live(p) && (p.cat || 'Other') === 'Other'],
  ['receipt', 'Received with no receipt or invoice', p => ['received', 'closed'].includes(p.status) && !hasPh(p)],
  ['diff', 'Final amount off the PO by 10% or more', p => p.recv && p.recv.amount != null && Math.abs(p.recv.amount - poTotals(p).total) >= Math.max(10, poTotals(p).total * 0.1)]];
const STEPS = [['pending', 'Waiting for approval', 'amber'], ['oldApp', 'Approved over 7 days, not received', 'red'], ['approved', 'Approved, not received yet', 'blue'], ['received', 'Received, not in QuickBooks', 'amber']];
const stepOf = (k, p) => k === 'oldApp' ? p.status === 'approved' && Date.now() - p.at > 7 * DAY : p.status === k;
function groupSum(rows, key) { const o = {}; rows.forEach(p => { const k = key(p) || '(none)'; o[k] = o[k] || { n: 0, amt: 0 }; o[k].n++; o[k].amt += finalAmt(p); }); return Object.entries(o).sort((a, b) => b[1].amt - a[1].amt); }
const unitTxt = p => p.unit ? p.unit + (assetByUnit(p.unit) ? ' · ' + assetLabel(assetByUnit(p.unit)) : '') : '';
const jobTxt = p => p.job ? (p.jobCode ? p.jobCode + ' · ' : '') + p.job : '';
const BYS = [['Category', p => p.cat], ['Job code', jobTxt], ['Unit', unitTxt], ['Vendor', p => p.vendor], ['Requested by', p => pn(p.by)]];
export function poDash(p) {
  const [from, to, lbl, prev] = pdRange(), all = X.pos, inR = (x, a, b) => { const k = ymd(x.at); return k >= a && k <= b; };
  const rows = all.filter(x => live(x) && inR(x, from, to)), spend = rows.reduce((s, x) => s + finalAmt(x), 0);
  const pSpend = prev ? all.filter(x => live(x) && inR(x, prev[0], prev[1])).reduce((s, x) => s + finalAmt(x), 0) : null;
  const flagged = FLAGS.map(([k, l, f]) => [k, l, all.filter(f)]);
  const tile = (k, n, l, c, amt) => `<button type="button" class="sdtile ${n ? c : 'green'} ${PD.show === k ? 'on' : ''}" data-pds="${k}"><b>${n}</b><span>${esc(l)}${amt != null && n ? ' · ' + money(amt) : ''}</span></button>`;
  const shown = PD.show ? (FLAGS.find(f => f[0] === PD.show) ? all.filter(FLAGS.find(f => f[0] === PD.show)[2]) : all.filter(x => stepOf(PD.show, x))) : null;
  const bar = (list) => { const max = Math.max(1, ...list.map(([, v]) => v.amt)); return list.slice(0, 8).map(([k, v]) => `<div class="pdbar"><span class="pdl">${esc(k)}</span><span class="pdb"><i style="width:${Math.max(2, v.amt / max * 100)}%"></i></span><span class="pdv">${money(v.amt)}<small> · ${v.n}</small></span></div>`).join('') || '<p class="muted small">None.</p>'; };
  p.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><h2 style="margin:0">Purchasing dashboard</h2><p class="small muted" style="margin:2px 0 0">Spend, what’s waiting at each step, and POs that need fixing.</p></div>
      <div class="row" style="gap:6px;flex-wrap:wrap"><select id="pdP" style="width:auto">${[['month', 'This month'], ['last', 'Last month'], ['ytd', 'Year to date'], ['m12', 'Last 12 months'], ['lastyr', 'Last year'], ['custom', 'Pick dates']].map(([v, l]) => `<option value="${v}" ${PD.per === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        ${PD.per === 'custom' ? `<input type="date" id="pdF" value="${esc(from)}" style="width:auto"><input type="date" id="pdT" value="${esc(to)}" style="width:auto">` : ''}<button class="btn sm primary" type="button" id="pdRep">🖨 Purchasing report</button><button class="btn sm" type="button" id="pdNew">+ New PO</button></div></div>
    <div class="sdtiles" style="margin-top:10px"><div class="sdtile"><b>${money(spend)}</b><span>Spent · ${esc(lbl)} · ${rows.length} PO${rows.length === 1 ? '' : 's'}</span></div>
      ${pSpend != null ? `<div class="sdtile"><b>${money(pSpend)}</b><span>Same period before${pSpend ? ` · ${spend >= pSpend ? '▲' : '▼'} ${Math.abs(Math.round((spend - pSpend) / pSpend * 100))}%` : ''}</span></div>` : ''}
      <div class="sdtile"><b>${money(rows.filter(x => x.status === 'closed').reduce((s, x) => s + finalAmt(x), 0))}</b><span>Entered in QuickBooks</span></div></div></div>
  <div class="card"><h3 style="margin-top:0">Where things are</h3><div class="sdtiles">${STEPS.map(([k, l, c]) => { const l2 = all.filter(x => stepOf(k, x)); return tile(k, l2.length, l, c, l2.reduce((s, x) => s + finalAmt(x), 0)); }).join('')}</div></div>
  <div class="card"><h3 style="margin-top:0">Needs fixing</h3><p class="small muted" style="margin-top:0">All POs, any date. Tap a box to see them, then <b>Allocate</b> to fix the job, unit or category.</p><div class="sdtiles">${flagged.map(([k, l, list]) => tile(k, list.length, l, 'amber')).join('')}</div></div>
  ${shown ? `<div class="card" id="pdList"><div class="row" style="justify-content:space-between"><h3 style="margin:0">${esc((FLAGS.find(f => f[0] === PD.show) || STEPS.find(s => s[0] === PD.show) || [])[1] || '')} (${shown.length})</h3><button class="link small" type="button" id="pdHide">Hide</button></div>
    <div class="tscroll" style="margin-top:6px"><table class="t"><thead><tr><th>PO</th><th>Date</th><th>Vendor</th><th>By</th><th>Category</th><th>Job</th><th>Unit</th><th class="n">Amount</th><th></th></tr></thead><tbody>
    ${shown.map(x => `<tr><td><button class="link" type="button" data-po="${x.id}"><b>${esc(x.no)}</b></button></td><td>${esc(day(x.at))}</td><td>${esc(x.vendor)}</td><td>${esc(pn(x.by))}</td><td>${esc(x.cat || '')}</td><td>${esc(jobTxt(x))}</td><td>${esc(x.unit || '')}</td><td class="n">${money(finalAmt(x))}</td><td>${FLAGS.find(f => f[0] === PD.show) && PD.show !== 'receipt' && PD.show !== 'diff' ? `<button class="btn sm" type="button" data-pda="${x.id}">Allocate</button>` : PD.show === 'receipt' ? `<button class="btn sm" type="button" data-pdph="${x.id}">📷 Add</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="9" class="muted">None. 👍</td></tr>'}</tbody></table></div></div>` : ''}
  <div class="card"><h3 style="margin-top:0">Spend · ${esc(lbl)}</h3><div class="pdgrid">${BYS.map(([l, f]) => `<div><h4 style="margin:4px 0">${esc(l)}</h4>${bar(groupSum(rows, f))}</div>`).join('')}</div></div>`;
  $('#pdP', p).onchange = e => { PD.per = e.target.value; CX.draw(); };
  const f = $('#pdF', p), t = $('#pdT', p); if (f) f.onchange = () => { PD.from = f.value; CX.draw(); }; if (t) t.onchange = () => { PD.to = t.value; CX.draw(); };
  $$('[data-pds]', p).forEach(b => b.onclick = () => { PD.show = PD.show === b.dataset.pds ? '' : b.dataset.pds; CX.draw(); setTimeout(() => { const el = $('#pdList'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30); });
  const h = $('#pdHide', p); if (h) h.onclick = () => { PD.show = ''; CX.draw(); };
  $$('[data-pda]', p).forEach(b => b.onclick = () => allocate(X.pos.find(x => x.id === b.dataset.pda)));
  $$('[data-pdph]', p).forEach(b => b.onclick = () => addPhotos(X.pos.find(x => x.id === b.dataset.pdph)));
  wireRows(p);
  $('#pdNew', p).onclick = () => poForm(null);
  $('#pdRep', p).onclick = reportForm;
}
// Fix a PO's category, job site (with its job code) or unit, at any stage; the amount doesn't change.
function allocate(po) {
  const sites = Object.values(CX.sites() || {}).filter(s => s.active !== false && !s.archived && s.name).sort((a, b) => (a.jobCode || 'zzz').localeCompare(b.jobCode || 'zzz') || a.name.localeCompare(b.name));
  const units = assetList().filter(a => a.active !== false).sort((a, b) => String(a.unit).localeCompare(String(b.unit), undefined, { numeric: true }));
  const cur = po.siteId || (sites.find(s => s.name === po.job) || {}).id || (po.job === SHOP ? '__shop' : '');
  dlg(`Allocate ${po.no}`, `<p class="small muted" style="margin-top:0">${esc(po.vendor)} · ${money(finalAmt(po))} · ${esc((po.lines || []).map(l => l.desc).join(', '))}</p>
    <label class="f" for="alC">Category</label><select id="alC">${PO_CATS.map(c => `<option ${c === po.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    <label class="f" for="alJ">Job site</label><select id="alJ"><option value="">None</option><option value="__shop" ${cur === '__shop' ? 'selected' : ''}>${SHOP}</option>${sites.map(s => `<option value="${s.id}" ${cur === s.id ? 'selected' : ''}>${esc((s.jobCode ? s.jobCode + ' · ' : '') + s.name)}</option>`).join('')}</select>
    <label class="f" for="alU">Unit / equipment</label><select id="alU"><option value="">None</option>${units.map(a => `<option value="${esc(a.unit)}" ${po.unit === a.unit ? 'selected' : ''}>${esc(a.unit + ' · ' + assetLabel(a))}</option>`).join('')}</select>`,
    [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async d => {
      const j = $('#alJ').value, s = sites.find(x => x.id === j), a = assetByUnit($('#alU').value), what = [];
      const data = { cat: $('#alC').value, job: s ? s.name : j === '__shop' ? SHOP : '', jobCode: s ? (s.jobCode || '') : '', siteId: s ? s.id : null, unit: a ? a.unit : '', assetId: a ? a.id : null };
      if (data.cat !== po.cat) what.push('category ' + data.cat); if (data.job !== (po.job || '')) what.push('job ' + (data.jobCode || data.job || 'none')); if (data.unit !== (po.unit || '')) what.push('unit ' + (data.unit || 'none'));
      try { await CX.backend.update('pos/' + po.id, { ...data, log: [...(po.log || []), { by: me(), at: Date.now(), what: 'Allocated: ' + (what.join(', ') || 'no change') }] }); d.close(); toast('Saved'); CX.draw(); } catch (e) { toast(errText(e), 'bad'); } } }]);
}
// Printed purchasing report (same look as the other reports: logo, company block, green section bars).
function reportForm() {
  const [from, to] = pdRange(), jobs = [...new Set(X.pos.map(jobTxt).filter(Boolean))].sort(), units = [...new Set(X.pos.map(p => p.unit).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), vends = [...new Set(X.pos.map(p => p.vendor).filter(Boolean))].sort();
  dlg('Purchasing report', `<div class="two"><label>From<input type="date" id="rpF" value="${esc(from)}"></label><label>To<input type="date" id="rpT" value="${esc(to)}"></label></div>
    <label>Report on<select id="rpK"><option value="">Everything</option><option value="job">One job site (job costing)</option><option value="unit">One unit</option><option value="vendor">One vendor</option><option value="cat">One category</option></select></label>
    <select id="rpV" hidden></select>
    <label class="chk"><input type="checkbox" id="rpL" checked> Include the list of every PO</label><label class="chk"><input type="checkbox" id="rpA" checked> Include “Needs fixing”</label>`,
    [{ label: 'Cancel' }, { label: '🖨 Print', cls: 'primary', run: d => { const o = { from: $('#rpF').value, to: $('#rpT').value, k: $('#rpK').value, v: $('#rpV').value, list: $('#rpL').checked, fix: $('#rpA').checked }; d.close(); printReport(o); } }]);
  const opts = { job: jobs, unit: units, vendor: vends, cat: PO_CATS };
  $('#rpK').onchange = () => { const k = $('#rpK').value, l = opts[k]; $('#rpV').hidden = !l; if (l) $('#rpV').innerHTML = l.map(v => `<option>${esc(v)}</option>`).join(''); };
}
function printReport(o) {
  const key = { job: jobTxt, unit: p => p.unit, vendor: p => p.vendor, cat: p => p.cat }[o.k], inR = p => { const k = ymd(p.at); return k >= o.from && k <= o.to; };
  const rows = X.pos.filter(p => live(p) && inR(p) && (!key || key(p) === o.v)).sort((a, b) => a.at - b.at), spend = rows.reduce((s, p) => s + finalAmt(p), 0);
  const tax = rows.reduce((s, p) => s + poTotals(p).tax, 0), dl = k => new Date(k + 'T12:00').toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' });
  const title = o.k === 'job' ? 'Job cost: purchases' : o.k === 'unit' ? 'Unit purchases' : o.k === 'vendor' ? 'Vendor purchases' : o.k === 'cat' ? 'Purchases by category' : 'Purchasing report';
  const sumT = (l, list) => `<h2>${esc(l)}</h2><table><thead><tr><th>${esc((x => x[0].toUpperCase() + x.slice(1))(l.replace(/^By /, '')))}</th><th class="n">POs</th><th class="n">Amount</th><th class="n">Share</th></tr></thead><tbody>${list.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n">${v.n}</td><td class="n">${money(v.amt)}</td><td class="n">${spend ? Math.round(v.amt / spend * 100) : 0}%</td></tr>`).join('')}</tbody></table>`;
  const st = Object.entries(PO_ST).map(([k, [l]]) => [l, rows.filter(p => p.status === k)]).filter(([, l]) => l.length);
  const fix = FLAGS.map(([k, l, f]) => [l, rows.filter(f)]).filter(([, l]) => l.length);
  const body = `${pkHeader(title, `${o.v ? esc(o.v) + ' · ' : ''}${esc(dl(o.from))} to ${esc(dl(o.to))}`, CX.company ? CX.company() : {})}
    <table><tbody><tr><td><b>Purchase orders</b></td><td class="n">${rows.length}</td><td><b>Total spent</b> (final amounts, with GST)</td><td class="n"><b>${money(spend)}</b></td></tr><tr><td><b>Entered in QuickBooks</b></td><td class="n">${rows.filter(p => p.status === 'closed').length}</td><td>GST included</td><td class="n">${money(tax)}</td></tr></tbody></table>
    <h2>By status</h2><table><tbody>${st.map(([l, list]) => `<tr><td>${esc(l)}</td><td class="n">${list.length}</td><td class="n">${money(list.reduce((s, p) => s + finalAmt(p), 0))}</td></tr>`).join('')}</tbody></table>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 22px">${BYS.filter(([l]) => !(o.k === 'job' && l === 'Job code') && !(o.k === 'unit' && l === 'Unit') && !(o.k === 'vendor' && l === 'Vendor') && !(o.k === 'cat' && l === 'Category')).map(([l, f]) => `<div>${sumT('By ' + l.toLowerCase(), groupSum(rows, f).slice(0, 12))}</div>`).join('')}</div>
    ${o.fix && fix.length ? `<h2>Needs fixing</h2><table><tbody>${fix.map(([l, list]) => `<tr><td>${esc(l)}</td><td>${list.map(p => esc(p.no)).join(', ')}</td></tr>`).join('')}</tbody></table>` : ''}
    ${o.list ? `<h2>Purchase orders</h2><table><thead><tr><th>PO</th><th>Date</th><th>Vendor</th><th>Requested by</th><th>Category</th><th>Job</th><th>Unit</th><th>Items</th><th class="n">Amount</th><th>Status</th></tr></thead><tbody>
      ${rows.map(p => `<tr><td><b>${esc(p.no)}</b></td><td>${esc(new Date(p.at).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' }))}</td><td>${esc(p.vendor)}</td><td>${esc(pn(p.by))}</td><td>${esc(p.cat || '')}</td><td>${esc(jobTxt(p))}</td><td>${esc(p.unit || '')}</td><td>${esc((p.lines || []).map(l => (l.qty !== 1 ? l.qty + ' × ' : '') + l.desc).join('; '))}</td><td class="n">${money(finalAmt(p))}</td><td>${esc((PO_ST[p.status] || [p.status])[0])}</td></tr>`).join('')}
      <tr><td colspan="8"><b>Total</b></td><td class="n"><b>${money(spend)}</b></td><td></td></tr></tbody></table>` : ''}`;
  pkPrint(title, `<section class="pg">${body}</section>`, { landscape: !!o.list });
}
