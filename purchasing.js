// Purchase orders. Anyone can request one (crew app or office). Approval follows each group's dollar limit:
// at or under the requester's own limit it's approved straight away; over it, someone with a high enough limit approves.
// Flow: Waiting for approval → Approved (buy it, quote the PO number) → Received (receipt photo, final amount) → Coded (accounting checked GL, GST, job; or sent back to fix) → Entered in QuickBooks (closed).
import { scanReceipt } from './rscan.js';
import { poToStock, invReady, settlePOStock } from './inventory.js';
import { $, $$, esc, t12, day, toast, errText, twoTap, shrinkPhoto } from './common.js';
import { groupsCfg, groupOf, canApprove, limitTxt, pvMe, isOwner } from './groups.js';
import { assetList, assetLabel, assetByUnit, CATS } from './assets.js';
import { unitPick, wirePick, catOf, catSelect } from './unitpick.js';
import { loadPdfjs } from './safetydocs.js';
import { header as pkHeader, printDoc as pkPrint, printWin } from './printkit.js';

// Job costs (pick a job site with these) first, then shop & overhead. Old POs may still say "Subcontractor".
export const JOB_CATS = ['Materials - Summer', 'Materials - Winter', 'Sub-Contractor - Summer', 'Sub-Contractor - Winter'];
const seasonMat = () => { const m = new Date().getMonth(); return m >= 10 || m <= 2 ? 'Materials - Winter' : 'Materials - Summer'; };   // Nov–Mar winter
export const SHOP_CATS = ['Parts & repairs', 'Fuel', 'Shop supplies', 'Small tools', 'Safety & PPE', 'Office', 'Other'];
export const PO_CATS = [...JOB_CATS, ...SHOP_CATS];
export const catOpts = (sel, blank) => `${blank ? `<option value="">${blank}</option>` : ''}<optgroup label="For a job site">${JOB_CATS.map(c => `<option ${c === sel ? 'selected' : ''}>${esc(c)}</option>`).join('')}</optgroup><optgroup label="Shop & overhead">${SHOP_CATS.map(c => `<option ${c === sel ? 'selected' : ''}>${esc(c)}</option>`).join('')}</optgroup>${sel && !PO_CATS.includes(sel) ? `<option selected>${esc(sel)}</option>` : ''}`;
const GST_MODES = [['in', 'Amount includes GST'], ['plus', 'Add GST on top (5%)'], ['none', 'No GST']];
export const PO_ST = { pending: ['Waiting for approval', 'amber'], approved: ['Approved', 'blue'], received: ['Received', 'green'], coded: ['Coded', 'green'], closed: ['Entered in QuickBooks', 'grey'], rejected: ['Not approved', 'red'], cancelled: ['Cancelled', 'grey'] };
const GST = 0.05;
const money = n => '$' + (Math.round((n || 0) * 100) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const DAY = 864e5;
// New POs: one total amount (amt) and whether it includes GST (gstMode in / plus / none). Older POs have item lines.
export const poTotals = po => { if (po.amt != null && po.amt !== '') { const a = +po.amt || 0, m = po.gstMode || 'in', tax = m === 'in' ? Math.round(a * 500 / 105) / 100 : m === 'plus' ? Math.round(a * GST * 100) / 100 : 0; return m === 'in' ? { sub: a - tax, tax, total: a } : { sub: a, tax, total: a + tax }; }
  const sub = (po.lines || []).reduce((s, l) => s + (+l.qty || 0) * (+l.price || 0), 0), tax = po.gst === false ? 0 : sub * GST; return { sub, tax, total: sub + tax }; };
export const poDesc = po => po.desc || (po.lines || []).map(l => l.desc).filter(Boolean).join(', ');
const finalAmt = po => po.recv && po.recv.amount != null ? +po.recv.amount : poTotals(po).total;
// What a PO costs the job before GST (the received amount when there is one): for job P&Ls.
export const poCost = po => { const t = poTotals(po), f = finalAmt(po); return Math.round((t.total ? f * t.sub / t.total : f) * 100) / 100; };
// "Which work is it for?" at a job site: its contract, a job or a project. CX.workFor(siteId) lists them (office only).
const workOpts = (siteId, cur) => { const L = siteId && CX.workFor ? CX.workFor(siteId) : []; if (!L.length) return '';
  return `<option value="">Not sure / leave for the office</option>${L.map(w => `<option value="${esc(w.id)}" ${cur === w.id ? 'selected' : ''}>${esc(w.label)}</option>`).join('')}`; };
const workOf = (siteId, id) => { const w = id && siteId && CX.workFor ? CX.workFor(siteId).find(x => x.id === id) : null; return w ? { id: w.id, label: w.label } : null; };
const stTag = po => { const [l, c] = PO_ST[po.status] || [po.status, 'grey']; return po.back && po.status === 'received' ? '<span class="tag red">Sent back to fix</span>' : `<span class="tag ${c}">${esc(l)}</span>`; };
export const poBackList = () => (X ? X.pos : []).filter(p => p.back && p.status === 'received' && p.by === me()).sort((a, b) => (b.back.at || 0) - (a.back.at || 0));
export const poBackMine = () => poBackList().length;
// Red card listing the POs accounting sent back to me (My day, PO dashboard, crew Home). Wire it with wirePoBack.
export function poBackHTML() {
  const L = poBackList(); if (!L.length) return '';
  return `<div class="card pobk"><h3 style="margin:0 0 4px">↩ ${L.length === 1 ? 'A PO was' : L.length + ' POs were'} sent back to you by accounting</h3><p class="small muted" style="margin:0 0 6px">Fix each one (add the receipt with 📷, or Change), then tap <b>Fixed: back to accounting</b>.</p>
    ${L.map(p => `<div class="pobkrow"><div><b>${esc(p.no)}</b> · ${esc(p.vendor || '')} · ${money(finalAmt(p))}<div class="small"><b>Why:</b> ${esc(p.back.note || '')}</div><div class="small muted">${esc(CX.pname ? (CX.pname(p.back.by) || '').split(' ')[0] : '')} · ${esc(day(p.back.at))} ${esc(t12(p.back.at))}</div></div><button class="btn sm primary" type="button" data-pobk="${p.id}">Open</button></div>`).join('')}</div>`;
}
export const wirePoBack = root => $$('[data-pobk]', root).forEach(b => b.onclick = () => openPO(b.dataset.pobk));
// Pop-up the first time this phone/computer sees a PO sent back to me.
function backPopup() {
  let seen = {}; try { seen = JSON.parse(localStorage.getItem('hl-poback-seen') || '{}'); } catch (e) {}
  const L = poBackList().filter(p => !seen[p.id + '_' + (p.back.at || 0)]); if (!L.length || document.querySelector('.remov.pobkpop')) return;
  L.forEach(p => { seen[p.id + '_' + (p.back.at || 0)] = 1; }); try { localStorage.setItem('hl-poback-seen', JSON.stringify(seen)); } catch (e) {}
  const ov = document.createElement('div'); ov.className = 'remov pobkpop';
  ov.innerHTML = `<div class="remcard" style="text-align:left"><h3 style="margin-top:0">↩ Accounting sent back ${L.length === 1 ? 'a PO' : L.length + ' POs'}</h3>${L.map(p => `<p style="margin:6px 0"><b>${esc(p.no)}</b> · ${esc(p.vendor || '')}<br><span class="small"><b>Why:</b> ${esc(p.back.note || '')}</span></p>`).join('')}
    <div class="row" style="gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn" type="button" data-pb="later">Later</button><button class="btn primary" type="button" data-pb="open">Open ${esc(L[0].no)}</button></div></div>`;
  document.body.appendChild(ov);
  ov.onclick = e => { const b = e.target.closest('[data-pb]'); if (!b) return; ov.remove(); if (b.dataset.pb === 'open') openPO(L[0].id); };
}
export const poPhotos = async po => (await Promise.all([po.photo ? CX.backend.get('pophotos/' + po.id) : null, ...Array.from({ length: po.nPh || 0 }, (_, i) => CX.backend.get(`pophotos/${po.id}~${i + 1}`))])).filter(p => p && p.img).map(p => p.img);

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
  const cb = ps => { X.pos = ps.sort((a, b) => (b.at || 0) - (a.at || 0)); CX.changed && CX.changed(); setTimeout(backPopup, 400); const ae = document.activeElement; if ($('#poDlg') && $('#poDlg').open && X.view && !(ae && ae.id === 'poQ')) X.view(); };
  poUnsub.push(CX.backend.watchList('pos', all ? [['at', '>=', Date.now() - 400 * DAY]] : [['by', '==', me()]], cb, e => toast(errText(e), 'bad')));
}
export function stopPO() { X.unsubs.forEach(u => { try { u(); } catch (e) {} }); X.unsubs = []; poUnsub.forEach(u => u()); poUnsub = []; subFor = null; }

/* ---------- Own dialog (same in both apps) ---------- */
function dlg(title, body, buttons) {
  let d = $('#poDlg');
  if (!d) { d = document.createElement('dialog'); d.id = 'poDlg'; d.innerHTML = '<div class="dh"></div><div class="db"></div><div class="df"></div>'; document.body.appendChild(d); d.addEventListener('close', () => { X.view = null; }); }
  X.view = null; const dh = $('.dh', d); if (CX.app === 'crew') { dh.innerHTML = `<button type="button" class="dback">‹ Back</button><span>${esc(title)}</span>`; $('.dback', dh).onclick = () => d.close(); } else dh.textContent = title; $('.db', d).innerHTML = body; const f = $('.df', d); f.innerHTML = '';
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
const FILTERS = [['open', 'Open'], ['mine', 'Mine'], ['wait', 'Waiting for me'], ['books', 'With accounting'], ['back', 'Sent back to fix'], ['all', 'All']];
// Which months the list shows: '' = this month plus anything still open from before (not entered in QuickBooks yet); 'YYYY-MM' = that month; 'all' = everything.
const OPEN_ST = ['pending', 'approved', 'received', 'coded'];
const mkOf = ms => { const d = new Date(ms || 0); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
const inMonth = p => { const m = X.month || '', now = mkOf(Date.now()); return m === 'all' ? true : m ? mkOf(p.at) === m : mkOf(p.at) === now || OPEN_ST.includes(p.status); };
const monthSel = () => { const opts = [['', 'This month + still open'], ...Array.from({ length: 13 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); const k = mkOf(d.getTime()); return [k, d.toLocaleDateString('en-CA', { month: 'long', year: 'numeric' })]; }), ['all', 'All months']];
  return `<select id="poMon" aria-label="Which month" style="width:auto">${opts.map(([v, l]) => `<option value="${v}" ${(X.month || '') === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`; };
function filtered() {
  const q = X.q.toLowerCase(), base = posFor().filter(inMonth);
  const f = { open: p => ['pending', 'approved'].includes(p.status), mine: p => p.by === me(), wait: p => waitingForMe().includes(p), books: p => ['received', 'coded'].includes(p.status), back: p => p.back && p.status === 'received', all: () => true }[X.filter] || (() => true);
  return base.filter(f).filter(p => !X.acat || catOf(p.unit) === X.acat).filter(p => !q || [p.no, p.vendor, p.job, p.jobCode, p.unit, p.cat, pn(p.by), poDesc(p)].join(' ').toLowerCase().includes(q));
}
const filterBar = () => `<div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0">${FILTERS.filter(([k]) => k !== 'books' || myGroup().poBooks).filter(([k]) => k !== 'wait' || myGroup().limit !== 0).map(([k, l]) => `<button class="btn sm ${X.filter === k ? 'primary' : ''}" data-pof="${k}" type="button">${esc(l)}${k === 'wait' && waitingForMe().length ? ` (${waitingForMe().length})` : ''}</button>`).join('')}
  ${monthSel()}${catSelect('poCat', X.acat)}<input id="poQ" placeholder="Search PO #, vendor, job code, what it’s for" value="${esc(X.q)}" style="flex:1 1 180px;width:auto"></div>`;
function wireList(root, again) {
  $$('[data-pof]', root).forEach(b => b.onclick = () => { X.filter = b.dataset.pof; again(); });
  const pc = $('#poCat', root); if (pc) pc.onchange = () => { X.acat = pc.value; again(); };
  const pm = $('#poMon', root); if (pm) pm.onchange = () => { X.month = pm.value; again(); };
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
    ${filterBar()}<div class="card" style="padding:8px"><div class="small muted" style="margin:0 4px 6px">${rows.length} PO${rows.length === 1 ? '' : 's'} · ${money(tot)}${!X.month ? ` <span class="muted">(this month’s POs, plus older ones not entered in QuickBooks yet)</span>` : ''}</div><div id="poRows">${listHTML(rows)}</div></div>
    ${vendorsCard()}`;
  $('#poNew').onclick = () => poForm(null);
  $('#poCsv').onclick = () => exportCsv(rows);
  wireList(p, () => CX.draw());
  wireVendors(p);
}

/* ---------- New / edit ---------- */
export const newPO = pre => poForm(null, pre);
function poForm(po, pre) {
  const isNew = !po; po = po || { gstMode: 'in', cat: '', ...(pre || {}) };
  const amt0 = po.amt != null ? po.amt : (po.lines || []).length ? Math.round(poTotals(po).total * 100) / 100 : '', mode0 = po.gstMode || (po.lines && po.gst === false ? 'none' : 'in');
  const sites = Object.values(CX.sites() || {}).filter(s => s.active !== false && !s.archived && s.name).sort((a, b) => (a.jobCode || 'zzz').localeCompare(b.jobCode || 'zzz') || a.name.localeCompare(b.name));
  let mode1 = po.parts && po.parts.length > 1 ? 'split' : 'one';
  // Every line goes to one place: a job site, inventory (stock) or the shop / general. Not to a unit or work order: parts for a unit are bought into inventory and taken out on the work order.
  const toOf = x => x.to || (x.stock ? 'stock' : x.siteId || (po.forStock ? 'stock' : po.siteId || 'shop'));
  let parts = po.parts && po.parts.length > 1 ? po.parts.map(x => ({ ...x, qty: x.qty || 1, to: toOf(x) })) : [{ desc: '', qty: 1, cat: po.cat || '', amt: '', to: po.forStock ? 'stock' : po.siteId || 'shop' }, { desc: '', qty: 1, cat: '', amt: '', to: 'shop' }];
  const toOpts = v => `<option value="shop" ${v === 'shop' ? 'selected' : ''}>Shop / general</option><option value="stock" ${v === 'stock' ? 'selected' : ''}>📦 Into inventory</option><optgroup label="Job site">${sites.map(s => `<option value="${s.id}" ${v === s.id ? 'selected' : ''}>${esc((s.jobCode ? s.jobCode + ' · ' : '') + s.name)}</option>`).join('')}</optgroup>`;
  const vend = X.vendors.map(v => v.name), vIn = po.vendor && !vend.some(v => v.toLowerCase() === po.vendor.toLowerCase());
  const siteOf = po.siteId ? sites.find(s => s.id === po.siteId) : sites.find(s => s.name === po.job);
  const jobSel = po.forStock && !siteOf ? '__stock' : siteOf ? siteOf.id : po.job === 'Shop / overhead' ? '__shop' : po.job ? '__other' : '';
  const imgs = [];
  const d = dlg(isNew ? 'New purchase order' : `Change ${po.no}`, `
    <label class="f" for="pfVs">Vendor</label><select id="pfVs"><option value="">Pick a vendor…</option>${vend.map(v => `<option ${!vIn && po.vendor && v.toLowerCase() === po.vendor.toLowerCase() ? 'selected' : ''}>${esc(v)}</option>`).join('')}<option value="__new" ${vIn ? 'selected' : ''}>＋ New vendor (type it)</option></select>
    <input id="pfV" value="${esc(vIn ? po.vendor : '')}" placeholder="Type the vendor name, e.g. Brandt, Princess Auto" autocomplete="off" ${vIn ? '' : 'hidden'} style="margin-top:6px">
    <div class="seg2" id="pfMode" style="margin:12px 0 2px"><button type="button" data-pm="one" aria-pressed="${mode1 === 'one'}">One total</button><button type="button" data-pm="split" aria-pressed="${mode1 === 'split'}">Item lines</button></div>
    <div class="small muted" style="margin-bottom:2px">Use <b>Item lines</b> for an order with several items: each line has its own quantity and price (each), and can go to its own place or category.</div>
    <div id="pfOneA" ${mode1 === 'one' ? '' : 'hidden'}><label class="f" for="pfD">What it’s for</label><input id="pfD" value="${esc(po.parts && po.parts.length > 1 ? '' : poDesc(po))}" placeholder="e.g. 20 yards of mulch, filters and oil, sod for the front lawn">
      <label class="f" for="pfA">Total amount ($)</label><input id="pfA" type="number" inputmode="decimal" step="0.01" min="0" value="${esc(mode1 === 'one' ? amt0 : '')}" placeholder="0.00"></div>
    <div id="pfSpl" ${mode1 === 'split' ? '' : 'hidden'}><label class="f">Items (what, how many, price each, category, where it goes)</label><div class="spline spline2 sphead small muted" aria-hidden="true"><span>What</span><span>Qty</span><span>$ Each</span><span>Category</span><span>Line total</span><span>Goes to</span><span></span></div><div id="pfSL"></div><button class="btn sm" type="button" id="pfSAdd">+ Add line</button></div>
    <label class="f" for="pfGm">GST</label><select id="pfGm">${GST_MODES.map(([v, l]) => `<option value="${v}" ${mode0 === v ? 'selected' : ''}>${l}</option>`).join('')}</select><div class="small muted" id="pfGmS" ${mode1 === 'split' ? '' : 'hidden'}>Applies to every line: type each line the same way (all with GST, or all before GST).</div>
    <div class="pototal" id="pfT"></div>
    <div id="pfOneJ" ${mode1 === 'one' ? '' : 'hidden'}><label class="f" for="pfJs">Where it goes</label><select id="pfJs"><option value="">Pick where it goes…</option><option value="__shop" ${jobSel === '__shop' ? 'selected' : ''}>Shop / general</option>${invReady() ? `<option value="__stock" ${jobSel === '__stock' ? 'selected' : ''}>📦 Into inventory</option>` : ''}
      ${sites.map(s => `<option value="${s.id}" ${jobSel === s.id ? 'selected' : ''}>${esc((s.jobCode ? s.jobCode + ' · ' : '') + s.name)}</option>`).join('')}<option value="__other" ${jobSel === '__other' ? 'selected' : ''}>Something else (type it)</option></select>
    <input id="pfJ" value="${esc(jobSel === '__other' ? po.job : '')}" placeholder="Job or site name" ${jobSel === '__other' ? '' : 'hidden'} style="margin-top:6px"><div class="small" id="pfJc"></div>
      <div id="pfWB" hidden><label class="f" for="pfW">Which work is it for?</label><select id="pfW"></select><div class="small muted">So the cost lands on the right contract, job or project for its P&amp;L.</div></div></div>
    ${po.unit || po.woNo ? `<div class="small muted" style="margin-top:6px">From before: ${esc([po.unit ? 'unit ' + po.unit : '', po.woNo || ''].filter(Boolean).join(' · '))}</div>` : ''}
    <div id="pfOneC" ${mode1 === 'one' ? '' : 'hidden'}><label class="f" for="pfC">Category</label><select id="pfC">${catOpts(po.cat, 'Pick a category…')}</select><div class="small muted" id="pfCm"></div></div>
    <label class="f" for="pfPay">Payment</label><select id="pfPay"><option value="account" ${po.pay !== 'card' ? 'selected' : ''}>On account (the vendor bills us)</option>${poCards().map(c => `<option value="card:${esc(c.id)}" ${po.pay === 'card' && po.card === c.id ? 'selected' : ''}>Credit card: ${esc(c.name)}${c.last4 ? ' ••' + esc(c.last4) : ''}</option>`).join('')}<option value="card:" ${po.pay === 'card' && !po.card ? 'selected' : ''}>Credit card (another card)</option></select>
    <div class="small muted" id="pfSm">Anything going 📦 into inventory: when it comes in, tap <b>Received</b> and the stock screen opens to put it on the shelf (you can add the Amazon ASIN there). Parts for a unit come out of inventory on its work order.</div>
    <label class="f" for="pfN">Notes (optional)</label><textarea id="pfN" rows="2" placeholder="Quote #, pickup or delivery, who it’s for">${esc(po.notes || '')}</textarea>
    <p class="small muted" id="pfMsg"></p>`,
    [{ label: 'Cancel', run: d => isNew ? (CX.app === 'crew' ? crewPOs() : d.close()) : openPO(po.id) }, { label: isNew ? 'Submit' : 'Save', cls: 'primary', run: () => save() }]);
  d.classList.add('podlg');
  const toggle = (sel, inp) => { $(sel).onchange = () => { const o = $(sel).value === '__new' || $(sel).value === '__other'; $(inp).hidden = !o; if (o) $(inp).focus(); showJ(); }; };
  const showW = () => { const v = $('#pfJs').value, o = workOpts(sites.some(x => x.id === v) ? v : '', (po.work && po.siteId === v) ? po.work.id : ''); $('#pfWB').hidden = !o; $('#pfW').innerHTML = o;
    if (o && !(po.work && po.siteId === v)) { const L = CX.workFor(v), cs = L.filter(w => w.kind === 'c'); if (L.length === 1) $('#pfW').value = L[0].id; else if (cs.length === 1 && L.every(w => w.kind === 'c')) $('#pfW').value = cs[0].id; } };
  const showJ = () => { showW(); const v = $('#pfJs').value, s = sites.find(x => x.id === v); $('#pfJc').innerHTML = s ? (s.jobCode ? `Job code <b>${esc(s.jobCode)}</b>` : '<span class="muted">This site has no job code yet (set it under Addresses).</span>') : ''; };
  const showC = () => { const j = $('#pfJs').value, c = $('#pfC').value; $('#pfCm').textContent = JOB_CATS.includes(c) && (!j || j === '__shop' || j === '__stock') ? 'Pick the job site above so this goes to the right job.' : ''; };
  toggle('#pfVs', '#pfV'); toggle('#pfJs', '#pfJ'); showJ(); showC();
  $('#pfJs').addEventListener('change', () => { const j = $('#pfJs').value, c = $('#pfC'); if (j && !['__shop', '__stock', '__other'].includes(j) && !JOB_CATS.includes(c.value)) c.value = seasonMat(); showC(); });
  $('#pfC').onchange = showC;
  const spRow = (x, i) => `<div class="spline spline2" data-sp="${i}"><input data-sf="desc" value="${esc(x.desc || '')}" placeholder="What, e.g. wiper blades 22in" aria-label="What"><input data-sf="qty" type="number" inputmode="decimal" step="any" min="0" value="${esc(x.qty ?? 1)}" aria-label="How many" title="How many"><input data-sf="price" type="number" inputmode="decimal" step="0.0001" min="0" value="${esc(x.price ?? '')}" placeholder="$ each" aria-label="Price each" title="Price each"><select data-sf="cat" aria-label="Category">${catOpts(x.cat, 'Category…')}</select><input data-sf="amt" type="number" inputmode="decimal" step="0.01" min="0" value="${esc(x.amt ?? '')}" placeholder="$ total" aria-label="Line total" title="Line total (qty × price each)"><select data-sf="to" aria-label="Where it goes">${toOpts(x.to || 'shop')}</select><button class="btn sm" type="button" data-spx="${i}" aria-label="Remove line">✕</button></div>`;
  const grab = () => { parts = $$('#pfSL .spline', d).map(r => ({ desc: $('[data-sf=desc]', r).value.trim(), qty: +$('[data-sf=qty]', r).value || 1, price: $('[data-sf=price]', r).value === '' ? '' : +$('[data-sf=price]', r).value, cat: $('[data-sf=cat]', r).value, amt: $('[data-sf=amt]', r).value === '' ? '' : Math.round(+$('[data-sf=amt]', r).value * 100) / 100, to: $('[data-sf=to]', r).value })); };
  // Qty × price each fills the line total; typing a line total yourself clears the price each.
  const drawSp = () => { $('#pfSL').innerHTML = parts.map(spRow).join(''); $$('#pfSL input, #pfSL select', d).forEach(i => i.addEventListener(i.tagName === 'SELECT' ? 'change' : 'input', () => {
      const r = i.closest('.spline'), f = i.dataset.sf, pr = $('[data-sf=price]', r);
      if ((f === 'qty' || f === 'price') && pr.value !== '') $('[data-sf=amt]', r).value = (Math.round((+$('[data-sf=qty]', r).value || 1) * +pr.value * 100) / 100).toFixed(2);
      if (f === 'amt') pr.value = '';
      grab(); calc(); }));
    $$('[data-spx]', d).forEach(b => b.onclick = () => { grab(); if (parts.length > 1) parts.splice(+b.dataset.spx, 1); drawSp(); calc(); }); };
  $('#pfSAdd').onclick = () => { grab(); const lt = parts[parts.length - 1] || {}; parts.push({ desc: '', qty: 1, price: '', cat: lt.cat || '', amt: '', to: lt.to || 'shop' }); drawSp(); $$('#pfSL [data-sf=desc]', d).pop().focus(); };
  $$('[data-pm]', d).forEach(b => b.onclick = () => { if (mode1 === 'split') grab(); mode1 = b.dataset.pm; $$('[data-pm]', d).forEach(x => x.setAttribute('aria-pressed', x.dataset.pm === mode1));
    $('#pfOneA').hidden = $('#pfOneC').hidden = $('#pfOneJ').hidden = mode1 !== 'one'; $('#pfSpl').hidden = $('#pfGmS').hidden = mode1 !== 'split';
    if (mode1 === 'split' && !parts.some(x => x.desc || x.amt) && $('#pfD').value) { parts[0] = { desc: $('#pfD').value.trim(), qty: 1, cat: $('#pfC').value, amt: $('#pfA').value === '' ? '' : +$('#pfA').value, to: ({ __shop: 'shop', __stock: 'stock' })[$('#pfJs').value] || (sites.some(s => s.id === $('#pfJs').value) ? $('#pfJs').value : 'shop') }; drawSp(); }
    calc(); });
  drawSp();
  const live2 = () => parts.filter(x => x.desc || x.amt);
  const read = () => mode1 === 'split' ? { amt: Math.round(live2().reduce((a, x) => a + (+x.amt || 0), 0) * 100) / 100, gstMode: $('#pfGm').value } : ({ amt: $('#pfA').value === '' ? '' : Math.round(+$('#pfA').value * 100) / 100, gstMode: $('#pfGm').value });
  const calc = () => {
    const t = poTotals({ ...read(), amt: +read().amt || 0 }), self = canApprove(X.gcfg, mePerson(), t.total);
    $('#pfT').innerHTML = `Before GST ${money(t.sub)} · GST ${money(t.tax)} · <b>Total ${money(t.total)}</b>`;
    $('#pfMsg').textContent = !t.total ? '' : self ? `Within your limit (${limitTxt(myGroup().limit)}): approved as soon as you submit.` : `${myGroup().limit ? `Over your limit (${limitTxt(myGroup().limit)}): a` : 'A'} manager approves it before you buy.`;
  };
  $('#pfA').oninput = calc; $('#pfGm').onchange = calc; calc();
  async function save() {
    const { amt, gstMode } = read(), desc = $('#pfD').value.trim(), vendor = $('#pfVs').value === '__new' ? $('#pfV').value.trim() : $('#pfVs').value;
    if (!vendor) return toast('Pick or type the vendor', 'bad');
    let desc2 = desc, cat = $('#pfC').value, sp = null;
    if (mode1 === 'split') { grab(); sp = live2(); if (!sp.length) return toast('Add the lines', 'bad');
      if (sp.some(x => !x.desc || !x.cat || !(+x.amt > 0))) return toast('Each line needs what it is, a category and an amount', 'bad');
      if (sp.some(x => !x.to)) return toast('Pick where each line goes', 'bad');
      desc2 = sp.map(x => x.desc).join('; '); cat = [...sp].sort((a, b) => b.amt - a.amt)[0].cat;
    } else { if (!cat) return toast('Pick a category', 'bad'); if (!desc) return toast('Say what it’s for', 'bad'); if (!$('#pfJs').value) return toast('Pick where it goes', 'bad'); }
    if (!(amt > 0)) return toast('Enter the total amount', 'bad');
    const t0 = poTotals({ amt, gstMode }), lines = sp ? sp.map(x => ({ desc: x.desc, qty: x.qty || 1, price: Math.round(poTotals({ amt: x.amt, gstMode }).sub / (x.qty || 1) * 10000) / 10000, stock: x.to === 'stock' })) : [{ desc, qty: 1, price: Math.round(t0.sub * 100) / 100 }];   // kept so older screens and exports still read it
    // One total: where it goes is picked above. Split: each line has its own place; the PO shows the job when every job line is the same site.
    const same = sp && sp.every(x => x.to === sp[0].to), js = sp ? (same ? ({ stock: '__stock', shop: '__shop' })[sp[0].to] || sp[0].to : '') : $('#pfJs').value;
    const site = sites.find(x => x.id === js), job = site ? site.name : js === '__shop' ? 'Shop / overhead' : js === '__other' ? $('#pfJ').value.trim() : sp && !same ? 'Split: see the lines' : '';
    const partOut = x => { const s = sites.find(y => y.id === x.to); return { desc: x.desc, qty: x.qty || 1, ...(x.price !== '' && x.price != null ? { price: +x.price } : {}), cat: x.cat, amt: +x.amt, to: x.to, stock: x.to === 'stock', siteId: s ? s.id : null, job: s ? s.name : x.to === 'stock' ? 'Inventory' : 'Shop / overhead', jobCode: s ? s.jobCode || '' : '' }; };
    const data = { vendor, cat, unit: po.unit || '', assetId: po.assetId || null, desc: desc2, amt, gstMode, parts: sp && sp.length > 1 ? sp.map(partOut) : null, woId: po.woId || null, woNo: po.woNo || null, job, jobCode: site ? (site.jobCode || '') : '', siteId: site ? site.id : null, work: !sp && site ? workOf(site.id, $('#pfW').value) : (sp ? null : null), lines, gst: gstMode !== 'none', notes: $('#pfN').value.trim(), urgent: false, forStock: sp ? sp.some(x => x.to === 'stock') : js === '__stock',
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
        await CX.backend.update('pos/' + po.id, { ...data, ...(over ? { status: 'pending' } : {}), log: [...(po.log || []), { by: me(), at: Date.now(), what: 'Changed' + (po.status === 'received' ? ' after it was received' : '') + (over ? ': total went up, needs approval again' : '') }] });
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
  // Change a PO until accounting codes it: the person who asked, anyone who sees every PO (Shop Foreman, managers), accounting and the owners.
  // Received POs too (e.g. split the lines, fix what it was for or where it goes); once coded or entered in QuickBooks it's locked.
  const canEdit = ['pending', 'approved', 'received'].includes(po.status) && (mine || g.poAll || g.poBooks || isOwner(mePerson()));
  const canRecv = po.status === 'approved' && (mine || g.poReceive);
  const body = `<div class="row" style="justify-content:space-between"><div><b style="font-size:1.15rem">${esc(po.no)}</b> · ${esc(po.vendor)}</div><div>${stTag(po)}</div></div>
    <div class="small muted">${esc(po.parts && po.parts.length > 1 ? 'Split: ' + [...new Set(po.parts.map(x => x.cat))].join(', ') : po.cat || '')}${po.jobCode ? ' · <b>' + esc(po.jobCode) + '</b>' : ''}${po.work ? ' · 🎯 ' + esc(po.work.label) : ''}${po.job ? ' · ' + esc(po.job) : ''}${po.unit ? ' · ' + esc(po.unit) : ''}${payTxt(po) ? ' · 💳 ' + esc(payTxt(po)) : ''} · requested by ${esc(pn(po.by))} ${esc(day(po.at))} ${esc(t12(po.at))}</div>
    ${po.status === 'approved' ? `<div class="banner info" style="margin-top:8px">Approved. Give the vendor PO number <b>${esc(po.no)}</b>, then tap <b>Received</b> and add a photo of the receipt.</div>` : ''}
    ${po.back && po.status === 'received' ? `<div class="banner warn" style="margin-top:8px">↩ <b>Accounting sent this back:</b> ${esc(po.back.note)}<div class="small">Fix it (add the receipt with 📷, or Change), then tap <b>Fixed</b>.</div></div>` : ''}
    ${po.acct && ['coded', 'closed'].includes(po.status) ? `<div class="small muted" style="margin-top:6px">Coded by ${esc(pn(po.acct.by))} ${esc(day(po.acct.at))}: <b>${esc(po.acct.gl)}</b> · ${money(po.acct.amt)} · GST ${money(po.acct.gst)}</div>` : ''}
    ${po.status === 'pending' ? `<div class="banner warn" style="margin-top:8px">Waiting for approval. Needs someone with a limit of ${money(t.total)} or more.</div>` : ''}
    ${po.parts && po.parts.length > 1 ? `<table class="t" style="margin-top:8px"><thead><tr><th>What</th><th style="text-align:right">Qty</th><th style="text-align:right">Each</th><th>Category</th><th>Goes to</th><th style="text-align:right">Amount</th></tr></thead><tbody>${po.parts.map(x => `<tr><td>${esc(x.desc)}</td><td style="text-align:right">${esc(x.qty || 1)}</td><td style="text-align:right">${x.price != null ? money(x.price) : x.qty > 1 ? money(x.amt / x.qty) : ''}</td><td>${esc(x.cat)}</td><td>${x.to ? (x.to === 'stock' ? '📦 Inventory' : x.to === 'shop' ? 'Shop / general' : esc((x.jobCode ? x.jobCode + ' · ' : '') + (x.job || ''))) : '<span class="muted">–</span>'}</td><td style="text-align:right">${money(x.amt)}</td></tr>`).join('')}` : po.amt != null ? `<p style="margin:10px 0 0"><b>For:</b> ${esc(poDesc(po))}</p><table class="t" style="margin-top:4px"><tbody>` : `<table class="t" style="margin-top:8px"><thead><tr><th>Item</th><th style="text-align:right">Qty</th><th style="text-align:right">Each</th><th style="text-align:right">Amount</th></tr></thead><tbody>
      ${(po.lines || []).map(l => `<tr><td>${esc(l.desc)}</td><td style="text-align:right">${esc(l.qty)}</td><td style="text-align:right">${money(l.price)}</td><td style="text-align:right">${money(l.qty * l.price)}</td></tr>`).join('')}`}
      <tr><td colspan="3" style="text-align:right">${po.amt != null ? 'Before GST' : 'Subtotal'}</td><td style="text-align:right">${money(t.sub)}</td></tr><tr><td colspan="3" style="text-align:right">GST${po.amt != null ? ` <span class="small muted">(${esc((GST_MODES.find(x => x[0] === (po.gstMode || 'in')) || [])[1] || '')})</span>` : ''}</td><td style="text-align:right">${money(t.tax)}</td></tr>
      <tr><td colspan="3" style="text-align:right"><b>Total</b></td><td style="text-align:right"><b>${money(t.total)}</b></td></tr></tbody></table>
    ${po.forStock ? `<p class="small"><span class="tag blue" style="margin-left:0">📦 Going into stock</span>${po.invAt ? ' · received into stock ✓' : po.status === 'approved' ? ' · tap <b>Received</b> when it comes in to put it on the shelf' : ''}</p>` : ''}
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
  if (po.back && po.status === 'received' && (mine || g.poAll || g.poBooks)) btns.push({ label: '✓ Fixed: back to accounting', cls: 'primary', run: async () => { await setSt(po, 'received', 'Fixed, sent back to accounting', { back: null }); openPO(po.id); } });
  if (['received', 'coded', 'closed'].includes(po.status) && invReady()) btns.push({ label: po.invAt ? '📦 In stock ✓ (receive more)' : '📦 Receive into stock', run: () => poToStock(po, () => openPO(po.id)) });
  if (['received', 'coded', 'closed'].includes(po.status) && (mine || g.poReceive || g.poBooks || g.poAll)) btns.push({ label: '📷 Add photo or file', run: () => addPhotos(po) });
  if (CX.app === 'office' && isOwner(mePerson())) btns.push({ label: 'Delete for good', cls: 'danger', two: 'Tap again: deletes this PO and its photos for good', run: async d => { if ((await delPO(po)) !== false) d.close(); } });
  if (CX.app !== 'crew') btns.push({ label: 'Close' });
  const d = dlg(`Purchase order ${po.no}`, body, btns); d.classList.add('podlg'); X.view = () => openPO(id);
  if ((po.photo || po.nPh) && $('#poPh')) Promise.all([po.photo ? CX.backend.get('pophotos/' + po.id) : null, ...Array.from({ length: po.nPh || 0 }, (_, i) => CX.backend.get(`pophotos/${po.id}~${i + 1}`))])
    .then(ps => { const el = $('#poPh'); if (el) el.innerHTML = ps.filter(p => p && p.img).map(p => `<a href="${p.img}" data-img="${esc(po.no)} receipt" target="_blank" rel="noopener"><img src="${p.img}" alt="Receipt or invoice"></a>`).join('') || 'No photos'; }).catch(() => {});
}
// Owner only: erase a PO and its photos (for test POs and mistakes). Nothing is kept.
async function delPO(po) { try { if (!(await settlePOStock(po))) return false; const ids = [...(po.photo ? ['pophotos/' + po.id] : []), ...Array.from({ length: po.nPh || 0 }, (_, i) => `pophotos/${po.id}~${i + 1}`)];
  for (const x of ids) await CX.backend.del(x).catch(() => {}); await CX.backend.del('pos/' + po.id); toast(`${po.no} deleted`); CX.draw && CX.draw(); } catch (e) { toast(errText(e), 'bad'); } }
async function setSt(po, status, what, extra = {}) {
  try { await CX.backend.update('pos/' + po.id, { status, ...extra, log: [...(po.log || []), { by: me(), at: Date.now(), what }] }); toast(what); }
  catch (e) { toast(errText(e), 'bad'); }
}
function reject(po) {
  dlg(`Not approving ${po.no}`, `<label class="f" for="rjW">Reason (the requester sees this)</label><input id="rjW" placeholder="e.g. Use the parts in stock; get a second quote">`,
    [{ label: 'Back', run: () => openPO(po.id) }, { label: 'Not approved', cls: 'danger', run: async () => { const w = $('#rjW').value.trim(); if (!w) return toast('Add a reason', 'bad'); await setSt(po, 'rejected', 'Not approved: ' + w); openPO(po.id); } }]);
}
const photoPicker = (label = 'Photos of the receipt, invoice or packing slip') => `<label class="f">${esc(label)}</label><button type="button" class="btn primary full" id="rcScan" style="margin-bottom:6px">🧾 Scan a receipt (cropped and easy to read; long receipts in parts)</button><div class="two"><label class="btn full" style="text-align:center">📷 Take a photo<input id="rcP" type="file" accept="image/*" capture="environment" hidden></label>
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
  $('#rcScan').onclick = async () => { const got = await scanReceipt({ title: 'Scan the receipt' }); if (!got || !got.length) return; if (imgs.length + got.length > 10) return toast('That’s more than 10 pictures. Save these first, then add the receipt.', 'bad'); imgs.push(...got); show(); };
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
    <p class="small muted">No receipt yet? Save now and use <b>📷 Add photo</b> on the PO when the invoice comes in.</p>
    ${invReady() ? `<label class="f">Anything going on the shelf (parts inventory)?</label><div class="seg2" id="rcS"><button type="button" data-rs="no" aria-pressed="${!po.forStock}">No, used now</button><button type="button" data-rs="yes" aria-pressed="${!!po.forStock}">Yes, into stock</button></div>` : ''}`,
    [{ label: 'Back', run: () => openPO(po.id) }, { label: 'Save', cls: 'primary', run: async () => {
      const amount = +$('#rcA').value; if (!(amount >= 0) || $('#rcA').value === '') return toast('Enter the final amount', 'bad');
      try {
        const nPh = await savePhotos(po, imgs);
        await setSt(po, 'received', 'Received' + (imgs.length ? ` with ${imgs.length} photo${imgs.length > 1 ? 's' : ''}` : ''), { nPh, recv: { by: me(), at: Date.now(), amount: Math.round(amount * 100) / 100, inv: $('#rcI').value.trim(), note: $('#rcN').value.trim() } });
        const toStock = $('#rcS [data-rs="yes"]') && $('#rcS [data-rs="yes"]').getAttribute('aria-pressed') === 'true';
        if (toStock) { const fresh = allPOs().find(x => x.id === po.id) || po; return poToStock({ ...fresh, status: 'received', recv: { amount: Math.round(amount * 100) / 100 } }, () => openPO(po.id)); }
        openPO(po.id);
      } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  $$('#rcS [data-rs]').forEach(b => b.onclick = () => $$('#rcS [data-rs]').forEach(x => x.setAttribute('aria-pressed', String(x === b))));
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
  return `<details class="card" data-vend><summary><b>Vendors (${X.vendors.length})</b> <span class="muted small">added automatically the first time someone uses one. Tap Edit to fix a name: its POs change too.</span></summary>
    <table class="t">${[...X.vendors].sort((a, b) => a.name.localeCompare(b.name)).map(v => `<tr><td>${esc(v.name)}</td><td>${esc(v.phone || '')}</td><td>${esc(v.acct ? 'Acct ' + v.acct : '')}</td><td><button class="btn sm" data-ve="${v.id}" type="button">Edit</button></td></tr>`).join('')}</table></details>`;
}
function wireVendors(p) {
  $$('[data-ve]', p).forEach(b => b.onclick = () => { const v = X.vendors.find(x => x.id === b.dataset.ve);
    dlg('Vendor', `<label class="f" for="vN">Name</label><input id="vN" value="${esc(v.name)}"><label class="f" for="vP">Phone</label><input id="vP" type="tel" value="${esc(v.phone || '')}"><label class="f" for="vA">Our account #</label><input id="vA" value="${esc(v.acct || '')}">`,
      [{ label: 'Delete', cls: 'danger', two: 'Tap again', run: async d => { await CX.backend.del('vendors/' + v.id); d.close(); } }, { label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async d => {
        const nm = $('#vN').value.trim() || v.name, lc = s => String(s || '').trim().toLowerCase(), same = X.vendors.find(x => x.id !== v.id && lc(x.name) === lc(nm)), pos = X.pos.filter(x => lc(x.vendor) === lc(v.name));
        try {
          // Renaming fixes the vendor on its POs too; renaming to a vendor that already exists merges the two.
          if (nm !== v.name) for (const x of pos) await CX.backend.update('pos/' + x.id, { vendor: same ? same.name : nm, log: [...(x.log || []), { by: me(), at: Date.now(), what: `Vendor renamed from “${v.name}”` }] });
          if (same) { await CX.backend.update('vendors/' + same.id, { phone: same.phone || $('#vP').value.trim(), acct: same.acct || $('#vA').value.trim() }); await CX.backend.del('vendors/' + v.id); }
          else await CX.backend.update('vendors/' + v.id, { name: nm, phone: $('#vP').value.trim(), acct: $('#vA').value.trim() });
          d.close(); toast(same ? `Merged into ${same.name}${pos.length ? `: ${pos.length} PO${pos.length > 1 ? 's' : ''} updated` : ''}` : nm !== v.name && pos.length ? `Saved: ${pos.length} PO${pos.length > 1 ? 's' : ''} now say ${nm}` : 'Saved');
        } catch (e) { toast(errText(e), 'bad'); } } }]);
    $('#vN').insertAdjacentHTML('afterend', `<div class="small muted">${X.pos.filter(x => String(x.vendor || '').trim().toLowerCase() === v.name.trim().toLowerCase()).length} PO(s) use this name. Typing the name of another vendor merges them.</div>`); });
}

/* ---------- Print and export ---------- */
// One PO: the vendor copy before it's received; after that it also shows the receiving / coding trail and the receipt photos (office copy).
async function printPO(po) {
  const win = printWin('Getting the PO ready…'); if (!win) return;
  let ims = []; if (hasPh(po)) { try { ims = await poPhotos(po); } catch (e) {} }
  const body = `${RCSS}${pkHeader('Purchase Order ' + po.no, esc(new Date(po.at).toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' })), CX.company ? CX.company() : {})}
    ${poBlock(po, ims, { phs: ims.length > 4 ? 'sm' : '' })}
    ${['pending', 'approved'].includes(po.status) ? `<p style="margin-top:24px;font-size:13px">Please quote <b>${esc(po.no)}</b> on your invoice.</p>` : ''}`;
  pkPrint('Purchase Order ' + po.no, `<section class="pg">${body}</section>`, { win });
}
function exportCsv(rows) {
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['PO #', 'Date', 'Vendor', 'Requested by', 'Category', 'Payment', 'Job code', 'Job / site', 'For', 'Before GST', 'GST', 'PO total', 'Final amount', 'Invoice #', 'Status', 'Approved by', 'Received', 'GL account (coded)', 'Coded GST', 'Entered in QuickBooks', 'QB reference'];
  const lines = rows.map(p => { const t = poTotals(p), ap = (p.log || []).filter(l => /approved/i.test(l.what) && !/not approved/i.test(l.what)).pop();
    return [p.no, new Date(p.at).toLocaleDateString(), p.vendor, pn(p.by), p.cat, payTxt(p), p.jobCode || '', p.job, poDesc(p), t.sub.toFixed(2), t.tax.toFixed(2), t.total.toFixed(2), finalAmt(p).toFixed(2),
      p.recv ? p.recv.inv : '', (PO_ST[p.status] || [p.status])[0], ap ? pn(ap.by) : '', p.recv ? new Date(p.recv.at).toLocaleDateString() : '', p.acct ? p.acct.gl : '', p.acct ? (+p.acct.gst).toFixed(2) : '', p.books ? new Date(p.books.at).toLocaleDateString() : '', p.books ? p.books.ref : ''].map(q).join(','); });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([[head.map(q).join(','), ...lines].join('\r\n')], { type: 'text/csv' }));
  a.download = `purchase-orders-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
}

/* ---------- Purchasing dashboard (office) ----------
   Spend for a period, what's waiting at each step, and POs that need fixing: no job site, no job code, job category without a job site,
   no receipt, amount far off the PO. Each flagged PO can be allocated in one step. Plus a printed report with the logo. */
const PD = { per: 'month', from: '', to: '', show: '' };
const SHOP = 'Shop / overhead';
const ymd = ms => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function pdRange() {
  const n = new Date(), y = n.getFullYear(), m = n.getMonth(), k = (yy, mm, dd) => ymd(new Date(yy, mm, dd).getTime());
  if (PD.per === 'month') return [k(y, m, 1), k(y, m + 1, 0), 'This month', [k(y, m - 1, 1), k(y, m, 0)]];
  if (PD.per === 'last') return [k(y, m - 1, 1), k(y, m, 0), 'Last month', [k(y, m - 2, 1), k(y, m - 1, 0)]];
  const fy = m >= 7 ? y : y - 1;   // fiscal year starts Aug 1 (year end July 31)
  if (PD.per === 'ytd') return [k(fy, 7, 1), ymd(Date.now()), 'Fiscal year to date (from Aug 1)', [k(fy - 1, 7, 1), k(y - 1, m, n.getDate())]];
  if (PD.per === 'lastfy') return [k(fy - 1, 7, 1), k(fy, 6, 31), `Last fiscal year (Aug ${fy - 1} to Jul ${fy})`, [k(fy - 2, 7, 1), k(fy - 1, 6, 31)]];
  if (PD.per === 'm12') return [k(y, m - 11, 1), ymd(Date.now()), 'Last 12 months', [k(y, m - 23, 1), k(y, m - 11, 0)]];
  if (PD.per === 'lastyr') return [k(y - 1, 0, 1), k(y - 1, 11, 31), 'Last year', [k(y - 2, 0, 1), k(y - 2, 11, 31)]];
  return [PD.from || k(y, m, 1), PD.to || ymd(Date.now()), 'Custom dates', null];
}
const live = p => !['cancelled', 'rejected'].includes(p.status);
const hasPh = p => !!(p.photo || p.nPh);
const FLAGS = [
  ['alloc', 'Not allocated to a job site or shop', p => live(p) && !p.job && !p.unit && !p.forStock && !(p.parts && p.parts.length && p.parts.every(x => x.to))],
  ['jobcat', 'Job category but no job site', p => live(p) && JOB_CATS.includes(p.cat) && (!p.job || p.job === SHOP)],
  ['code', 'Job site without a job code', p => live(p) && p.job && p.job !== SHOP && !p.jobCode],
  ['other', 'Category “Other”', p => live(p) && (p.cat || 'Other') === 'Other'],
  ['back', 'Sent back by accounting, not fixed yet', p => p.back && p.status === 'received'],
  ['nostmt', 'Paid by card, not entered from a statement after 45 days', p => p.pay === 'card' && ['received', 'coded'].includes(p.status) && Date.now() - ((p.recv && p.recv.at) || p.at) > 45 * DAY],
  ['receipt', 'Received with no receipt or invoice', p => ['received', 'coded', 'closed'].includes(p.status) && !hasPh(p)],
  ['diff', 'Final amount off the PO by 10% or more', p => p.recv && p.recv.amount != null && Math.abs(p.recv.amount - poTotals(p).total) >= Math.max(10, poTotals(p).total * 0.1)]];
const STEPS = [['pending', 'Waiting for approval', 'amber'], ['oldApp', 'Approved over 7 days, not received', 'red'], ['approved', 'Approved, not received yet', 'blue'], ['received', 'Received, waiting for coding review', 'amber'], ['coded', 'Coded, not in QuickBooks yet', 'blue']];
const stepOf = (k, p) => k === 'oldApp' ? p.status === 'approved' && Date.now() - p.at > 7 * DAY : p.status === k;
function groupSum(rows, key) { const o = {}, add = (k, a) => { k = k || '(none)'; o[k] = o[k] || { n: 0, amt: 0 }; o[k].n++; o[k].amt += a; };
  rows.forEach(p => { if ((key === catKey || (key === jobTxt && p.parts && p.parts.some(x => x.to))) && p.parts && p.parts.length > 1) { const tot = p.parts.reduce((a, x) => a + (+x.amt || 0), 0) || 1; p.parts.forEach(x => add(key === catKey ? x.cat : (x.jobCode ? x.jobCode + ' · ' : '') + (x.job || ''), finalAmt(p) * (+x.amt || 0) / tot)); } else add(key(p), finalAmt(p)); }); return Object.entries(o).sort((a, b) => b[1].amt - a[1].amt); }
const unitTxt = p => p.unit ? p.unit + (assetByUnit(p.unit) ? ' · ' + assetLabel(assetByUnit(p.unit)) : '') : '';
const jobTxt = p => p.job ? (p.jobCode ? p.jobCode + ' · ' : '') + p.job : '';
const catKey = p => p.cat;   // split POs share their amount across their categories
const BYS = [['Category', catKey], ['Job code', jobTxt], ['Unit', unitTxt], ['Vendor', p => p.vendor], ['Requested by', p => pn(p.by)]];
// Owner only (bottom of the Purchasing dashboard): set the next PO number, and erase POs in bulk.
async function ownerTools(p) {
  const seq = await CX.backend.get('meta/poSeq').catch(() => null), next = ((seq && seq.n) || 1000) + 1, nums = X.pos.map(x => +String(x.no || '').replace(/\D/g, '')).filter(Boolean), hi = nums.length ? Math.max(...nums) : 0;
  if (!p.isConnected || $('#poOwn', p)) return;
  p.insertAdjacentHTML('beforeend', `<div class="card" id="poOwn"><h3 style="margin-top:0">🔒 Owner tools</h3><p class="small muted" style="margin-top:0">Only you see this. Deleting erases the PO and its photos for good (tap twice). You can also delete from inside a PO.</p>
    <div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end"><label>Next PO number<input id="poNx" type="number" min="1" step="1" value="${next}" style="width:130px"></label><button class="btn sm" type="button" id="poNxS">Save</button>
      <span class="small muted">${X.pos.length} PO${X.pos.length === 1 ? '' : 's'} in the app${hi ? `, highest PO-${hi}` : ''}.</span></div>
    <h3 style="margin:14px 0 4px">Delete POs one at a time</h3>
    ${X.pos.length ? `<div class="tscroll" style="max-height:360px"><table class="t small"><thead><tr><th>PO</th><th>Date</th><th>Vendor</th><th>For</th><th class="n">Amount</th><th>Status</th><th></th></tr></thead><tbody>${[...X.pos].sort((a, b) => b.at - a.at).map(x => `<tr><td><button class="link" type="button" data-po="${x.id}"><b>${esc(x.no)}</b></button></td><td>${esc(day(x.at))}</td><td>${esc(x.vendor || '')}</td><td>${esc(poDesc(x))}</td><td class="n">${money(finalAmt(x))}</td><td>${stTag(x)}</td><td><button class="btn sm danger" type="button" data-podel="${x.id}">🗑 Delete</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="small muted">No POs.</p>'}
    <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn sm danger" type="button" id="poWipe" ${X.pos.length ? '' : 'disabled'}>Delete ALL ${X.pos.length} POs and start numbering again</button></div></div>`);
  $$('#poOwn [data-po]', p).forEach(b => b.onclick = () => openPO(b.dataset.po));
  $$('[data-podel]', p).forEach(b => twoTap(b, 'Tap again to delete', async () => { const po = X.pos.find(x => x.id === b.dataset.podel); if (po) await delPO(po); }));
  $('#poNxS', p).onclick = async () => { const n = Math.floor(+$('#poNx', p).value); if (!(n > 0)) return toast('Enter a number', 'bad');
    if (n <= hi) return toast(`PO-${hi} already exists: pick a number above it, or delete those POs first`, 'bad');
    try { await CX.backend.set('meta/poSeq', { n: n - 1 }); toast(`Next PO will be PO-${n}`); } catch (e) { toast(errText(e), 'bad'); } };
  let arm = 0; $('#poWipe', p).onclick = async e => { const b = e.target;
    if (arm < 2) { arm++; b.textContent = arm === 1 ? `Sure? This erases all ${X.pos.length} POs and their photos for good` : 'Last chance: tap once more to erase everything'; return; }
    b.disabled = true; b.textContent = 'Deleting…'; for (const po of [...X.pos]) await delPO(po);
    try { await CX.backend.set('meta/poSeq', { n: 1000 }); } catch (er) {} toast('All POs deleted. The next PO will be PO-1001'); CX.draw && CX.draw(); };
}
export function poDash(p) {
  const [from, to, lbl, prev] = pdRange(), all = X.pos, inR = (x, a, b) => { const k = ymd(x.at); return k >= a && k <= b; };
  const rows = all.filter(x => live(x) && inR(x, from, to)), spend = rows.reduce((s, x) => s + finalAmt(x), 0);
  const pSpend = prev ? all.filter(x => live(x) && inR(x, prev[0], prev[1])).reduce((s, x) => s + finalAmt(x), 0) : null;
  const flagged = FLAGS.map(([k, l, f]) => [k, l, all.filter(f)]);
  // Money already promised: approved but not received (any date), plus what's waiting for approval. And spend since Aug 1 (fiscal year).
  const commit = all.filter(x => x.status === 'approved'), pend = all.filter(x => x.status === 'pending');
  const fyStart = (() => { const n = new Date(), fy = n.getMonth() >= 7 ? n.getFullYear() : n.getFullYear() - 1; return ymd(new Date(fy, 7, 1).getTime()); })(), fySpend = all.filter(x => live(x) && ymd(x.at) >= fyStart).reduce((s, x) => s + finalAmt(x), 0);
  const tile = (k, n, l, c, amt) => `<button type="button" class="sdtile ${n ? c : 'green'} ${PD.show === k ? 'on' : ''}" data-pds="${k}"><b>${n}</b><span>${esc(l)}${amt != null && n ? ' · ' + money(amt) : ''}</span></button>`;
  const shown = PD.show ? (FLAGS.find(f => f[0] === PD.show) ? all.filter(FLAGS.find(f => f[0] === PD.show)[2]) : all.filter(x => stepOf(PD.show, x))) : null;
  const bar = (list) => { const max = Math.max(1, ...list.map(([, v]) => v.amt)); return list.slice(0, 8).map(([k, v]) => `<div class="pdbar"><span class="pdl">${esc(k)}</span><span class="pdb"><i style="width:${Math.max(2, v.amt / max * 100)}%"></i></span><span class="pdv">${money(v.amt)}<small> · ${v.n}</small></span></div>`).join('') || '<p class="muted small">None.</p>'; };
  p.innerHTML = `${poBackHTML()}<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><h2 style="margin:0">Purchasing dashboard</h2><p class="small muted" style="margin:2px 0 0">Spend, what’s waiting at each step, and POs that need fixing.</p></div>
      <div class="row" style="gap:6px;flex-wrap:wrap"><select id="pdP" style="width:auto">${[['month', 'This month'], ['last', 'Last month'], ['ytd', 'Fiscal year to date'], ['lastfy', 'Last fiscal year'], ['m12', 'Last 12 months'], ['lastyr', 'Last calendar year'], ['custom', 'Pick dates']].map(([v, l]) => `<option value="${v}" ${PD.per === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        ${PD.per === 'custom' ? `<input type="date" id="pdF" value="${esc(from)}" style="width:auto"><input type="date" id="pdT" value="${esc(to)}" style="width:auto">` : ''}<button class="btn sm primary" type="button" id="pdRep">🖨 Purchasing report</button><button class="btn sm" type="button" id="pdNew">+ New PO</button></div></div>
    <div class="sdtiles" style="margin-top:10px"><div class="sdtile"><b>${money(spend)}</b><span>Spent · ${esc(lbl)} · ${rows.length} PO${rows.length === 1 ? '' : 's'}</span></div>
      ${pSpend != null ? `<div class="sdtile"><b>${money(pSpend)}</b><span>${PD.per === 'month' ? 'Last month' : 'Same period before'}${pSpend ? ` · ${spend >= pSpend ? '▲' : '▼'} ${Math.abs(Math.round((spend - pSpend) / pSpend * 100))}%` : ''}</span></div>` : ''}
      <div class="sdtile"><b>${money(commit.reduce((s, x) => s + finalAmt(x), 0))}</b><span>Open commitments · ${commit.length} approved, not received yet${pend.length ? ` <br>+ ${money(pend.reduce((s, x) => s + finalAmt(x), 0))} waiting for approval` : ''}</span></div>
      ${PD.per !== 'ytd' ? `<div class="sdtile"><b>${money(fySpend)}</b><span>Fiscal year to date · since Aug 1</span></div>` : ''}
      <div class="sdtile"><b>${money(rows.filter(x => x.status === 'closed').reduce((s, x) => s + finalAmt(x), 0))}</b><span>Entered in QuickBooks · ${esc(lbl)}</span></div></div></div>
  <div class="card"><h3 style="margin-top:0">Where things are</h3><div class="sdtiles">${STEPS.map(([k, l, c]) => { const l2 = all.filter(x => stepOf(k, x)); return tile(k, l2.length, l, c, l2.reduce((s, x) => s + finalAmt(x), 0)); }).join('')}</div></div>
  <div class="card"><h3 style="margin-top:0">Needs fixing</h3><p class="small muted" style="margin-top:0">All POs, any date. Tap a box to see them, then <b>Allocate</b> to fix the job site or category.</p><div class="sdtiles">${flagged.map(([k, l, list]) => tile(k, list.length, l, 'amber')).join('')}</div></div>
  ${shown ? `<div class="card" id="pdList"><div class="row" style="justify-content:space-between"><h3 style="margin:0">${esc((FLAGS.find(f => f[0] === PD.show) || STEPS.find(s => s[0] === PD.show) || [])[1] || '')} (${shown.length})</h3><button class="link small" type="button" id="pdHide">Hide</button></div>
    <div class="tscroll" style="margin-top:6px"><table class="t"><thead><tr><th>PO</th><th>Date</th><th>Vendor</th><th>By</th><th>Category</th><th>Job</th><th>Unit</th><th class="n">Amount</th><th></th></tr></thead><tbody>
    ${shown.map(x => `<tr><td><button class="link" type="button" data-po="${x.id}"><b>${esc(x.no)}</b></button></td><td>${esc(day(x.at))}</td><td>${esc(x.vendor)}</td><td>${esc(pn(x.by))}</td><td>${esc(x.cat || '')}</td><td>${esc(jobTxt(x))}</td><td>${esc(x.unit || '')}</td><td class="n">${money(finalAmt(x))}</td><td>${FLAGS.find(f => f[0] === PD.show) && PD.show !== 'receipt' && PD.show !== 'diff' ? `<button class="btn sm" type="button" data-pda="${x.id}">Allocate</button>` : PD.show === 'receipt' ? `<button class="btn sm" type="button" data-pdph="${x.id}">📷 Add</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="9" class="muted">None. 👍</td></tr>'}</tbody></table></div></div>` : ''}
  <div class="card"><h3 style="margin-top:0">Spend · ${esc(lbl)}</h3><div class="pdgrid">${BYS.filter(([l]) => l !== 'Unit').map(([l, f]) => `<div><h4 style="margin:4px 0">${esc(l)}</h4>${bar(groupSum(rows, f))}</div>`).join('')}</div></div>`;
  wirePoBack(p);
  $('#pdP', p).onchange = e => { PD.per = e.target.value; CX.draw(); };
  const f = $('#pdF', p), t = $('#pdT', p); if (f) f.onchange = () => { PD.from = f.value; CX.draw(); }; if (t) t.onchange = () => { PD.to = t.value; CX.draw(); };
  $$('[data-pds]', p).forEach(b => b.onclick = () => { PD.show = PD.show === b.dataset.pds ? '' : b.dataset.pds; CX.draw(); setTimeout(() => { const el = $('#pdList'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30); });
  const h = $('#pdHide', p); if (h) h.onclick = () => { PD.show = ''; CX.draw(); };
  $$('[data-pda]', p).forEach(b => b.onclick = () => allocate(X.pos.find(x => x.id === b.dataset.pda)));
  $$('[data-pdph]', p).forEach(b => b.onclick = () => addPhotos(X.pos.find(x => x.id === b.dataset.pdph)));
  wireRows(p);
  $('#pdNew', p).onclick = () => poForm(null);
  if (CX.app === 'office' && isOwner(mePerson())) ownerTools(p);
  $('#pdRep', p).onclick = () => CX.go ? CX.go('porep') : reportForm();
}
// Fix a PO's category or job site (with its job code), at any stage; the amount doesn't change.
function allocate(po) {
  const sites = Object.values(CX.sites() || {}).filter(s => s.active !== false && !s.archived && s.name).sort((a, b) => (a.jobCode || 'zzz').localeCompare(b.jobCode || 'zzz') || a.name.localeCompare(b.name));
  const cur = po.siteId || (sites.find(s => s.name === po.job) || {}).id || (po.job === SHOP ? '__shop' : '');
  dlg(`Allocate ${po.no}`, `<p class="small muted" style="margin-top:0">${esc(po.vendor)} · ${money(finalAmt(po))} · ${esc(poDesc(po))}</p>
    <label class="f" for="alC">Category</label><select id="alC">${catOpts(po.cat)}</select>
    <div id="alWB" hidden></div>
    <label class="f" for="alJ">Job site</label><select id="alJ"><option value="">None</option><option value="__shop" ${cur === '__shop' ? 'selected' : ''}>${SHOP}</option>${sites.map(s => `<option value="${s.id}" ${cur === s.id ? 'selected' : ''}>${esc((s.jobCode ? s.jobCode + ' · ' : '') + s.name)}</option>`).join('')}</select>
`,
    [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async d => {
      const j = $('#alJ').value, s = sites.find(x => x.id === j), what = [];
      const data = { cat: $('#alC').value, job: s ? s.name : j === '__shop' ? SHOP : '', jobCode: s ? (s.jobCode || '') : '', siteId: s ? s.id : null, work: s && $('#alW') ? workOf(s.id, $('#alW').value) : null };
      if ((data.work && data.work.id) !== (po.work && po.work.id)) what.push('work ' + (data.work ? data.work.label : 'none'));
      if (data.cat !== po.cat) what.push('category ' + data.cat); if (data.job !== (po.job || '')) what.push('job ' + (data.jobCode || data.job || 'none')); 
      try { await CX.backend.update('pos/' + po.id, { ...data, log: [...(po.log || []), { by: me(), at: Date.now(), what: 'Allocated: ' + (what.join(', ') || 'no change') }] }); d.close(); toast('Saved'); CX.draw(); } catch (e) { toast(errText(e), 'bad'); } } }]);
  const alJ = $('#alJ'), wb = $('#alWB'); wb.hidden = false; alJ.insertAdjacentElement('afterend', wb);
  const alW = () => { const o = workOpts(alJ.value && !alJ.value.startsWith('__') ? alJ.value : '', po.work && po.siteId === alJ.value ? po.work.id : ''); wb.innerHTML = o ? `<label class="f" for="alW">Which work is it for?</label><select id="alW">${o}</select>` : ''; };
  alJ.addEventListener('change', alW); alW();
}
// Purchasing → Reports: printed reports with the logo (same look as the other reports), optionally each PO with its receipts and photos.
const RO = { k: '', v: '', st: 'all', sum: true, fix: true, list: true, det: true, phs: 'norm', pg: false };
const RKINDS = [['', 'Everything'], ['job', 'One job site (job costing)'], ['vendor', 'One vendor'], ['cat', 'One category'], ['by', 'One person (requested by)'], ['card', 'One credit card']];
const RKEY = { job: jobTxt, vendor: p => p.vendor, cat: p => p.cat, by: p => pn(p.by), card: p => p.pay === 'card' ? payTxt(p) : '' };
const RST = [['all', 'All except cancelled and not approved'], ['open', 'Waiting: for approval or not received'], ['done', 'Received and later'], ['back', 'With accounting: received or coded'], ['closed', 'Entered in QuickBooks']];
const RSTF = { all: p => live(p), open: p => ['pending', 'approved'].includes(p.status), done: p => ['received', 'coded', 'closed'].includes(p.status), back: p => ['received', 'coded'].includes(p.status), closed: p => p.status === 'closed' };
const repRows = o => { const key = RKEY[o.k], inR = p => { const k = ymd(p.at); return k >= o.from && k <= o.to; }; return X.pos.filter(p => RSTF[o.st || 'all'](p) && inR(p) && (!key || key(p) === o.v)).sort((a, b) => a.at - b.at); };
export function poReportTab(p) {
  const [f0, t0] = pdRange(); RO.from = RO.from || f0; RO.to = RO.to || t0;
  const vals = RO.k ? [...new Set(X.pos.map(RKEY[RO.k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) : [];
  if (RO.k && !vals.includes(RO.v)) RO.v = vals[0] || '';
  const rows = repRows(RO), spend = rows.reduce((s, x) => s + finalAmt(x), 0), nPh = rows.filter(hasPh).length;
  const ck = (k, l, sub = '') => `<label class="chk"><input type="checkbox" data-ro="${k}" ${RO[k] ? 'checked' : ''}> ${l}${sub ? ` <span class="small muted">${sub}</span>` : ''}</label>`;
  p.innerHTML = `<div class="card"><h2 style="margin:0">Purchasing reports</h2><p class="small muted" style="margin:2px 0 10px">Printed with the logo and company details. Pick the dates and what to report on, then Print (or save as PDF from the print window).</p>
    <div class="two"><label>From<input type="date" data-rv="from" value="${esc(RO.from)}"></label><label>To<input type="date" data-rv="to" value="${esc(RO.to)}"></label></div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:4px 0">${[['This month', 0], ['Last month', 1], ['This year', 'y'], ['Last 30 days', 30]].map(([l, v]) => `<button class="btn sm" type="button" data-rq="${v}">${l}</button>`).join('')}</div>
    <div class="two"><label>Report on<select data-rv="k">${RKINDS.map(([v, l]) => `<option value="${v}" ${RO.k === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      ${RO.k ? `<label>${esc((RKINDS.find(x => x[0] === RO.k) || [])[1].replace(/^One /, '').replace(/ \(.*\)$/, ''))}<select data-rv="v">${vals.map(v => `<option ${v === RO.v ? 'selected' : ''}>${esc(v)}</option>`).join('') || '<option value="">None in these dates</option>'}</select></label>` : '<div></div>'}</div>
    <label>Which POs<select data-rv="st">${RST.map(([v, l]) => `<option value="${v}" ${RO.st === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <h3 style="margin:14px 0 4px">Include</h3>
    ${ck('sum', 'Summary', 'totals, by status, category, job, vendor, person')}${ck('fix', 'Needs fixing')}${ck('list', 'List of every PO')}${ck('det', 'Each PO in full with its receipt or invoice and photos', nPh ? `${nPh} of ${rows.length} have a receipt, invoice or photos captured` : 'nothing captured on these yet')}
    ${RO.det ? `<div style="margin-left:26px">${ck('pg', 'Start each PO on a new page')}<label class="small">Photo size <select data-rv="phs" style="width:auto">${[['norm', 'Normal (2 across)'], ['sm', 'Small (3 across, saves paper)'], ['lg', 'Large (1 across)']].map(([v, l]) => `<option value="${v}" ${RO.phs === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>` : ''}
    <div class="banner info" style="margin:12px 0 0"><b>${rows.length}</b> PO${rows.length === 1 ? '' : 's'} · <b>${money(spend)}</b> (final amounts with GST)</div>
    <div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap"><button class="btn primary" type="button" id="roPr" ${rows.length ? '' : 'disabled'}>🖨 Print report</button><button class="btn" type="button" id="roCsv" ${rows.length ? '' : 'disabled'}>Save list for Excel (.csv)</button></div></div>`;
  $$('[data-ro]', p).forEach(c => c.onchange = () => { RO[c.dataset.ro] = c.checked; CX.draw(); });
  $$('[data-rv]', p).forEach(i => i.onchange = () => { RO[i.dataset.rv] = i.value; if (i.dataset.rv === 'k') RO.v = ''; CX.draw(); });
  $$('[data-rq]', p).forEach(b => b.onclick = () => { const v = b.dataset.rq, d = new Date(), k = (y, m, dd) => ymd(new Date(y, m, dd).getTime());
    if (v === '0') { RO.from = k(d.getFullYear(), d.getMonth(), 1); RO.to = ymd(Date.now()); } else if (v === '1') { RO.from = k(d.getFullYear(), d.getMonth() - 1, 1); RO.to = k(d.getFullYear(), d.getMonth(), 0); }
    else if (v === 'y') { RO.from = k(d.getFullYear(), 0, 1); RO.to = ymd(Date.now()); } else { RO.from = ymd(Date.now() - 30 * DAY); RO.to = ymd(Date.now()); } CX.draw(); });
  $('#roPr', p).onclick = () => printReport({ ...RO });
  $('#roCsv', p).onclick = () => exportCsv(rows);
}
function reportForm() { if (CX.go) CX.go('porep'); }
const RCSS = `<style>.poc{border:1px solid #c9d3cc;border-radius:6px;padding:8px 10px;margin:10px 0;break-inside:avoid-page}.poc.np{break-before:page;margin-top:0}.poc .hd{display:flex;justify-content:space-between;align-items:baseline;gap:10px;border-bottom:2px solid #2f6b3a;padding-bottom:3px;margin-bottom:6px}
  .poc .hd b{font-size:14px}.tg{border:1px solid #2f6b3a;color:#20412a;border-radius:10px;padding:0 8px;font-size:10px;white-space:nowrap}.tg.red{border-color:#a2410f;color:#a2410f}.poc .for{margin:6px 0 2px;font-size:12.5px}
  .amt{width:auto;min-width:260px;margin:4px 0 0 auto}.amt td{border:0;padding:1px 6px}.amt tr.t td{border-top:1.5px solid #14202b;font-weight:700}.lg{font-size:10px;color:#4a5a68;margin-top:4px}
  .phs{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}.phs img{width:100%;max-height:4.3in;object-fit:contain;border:1px solid #dde3e8;border-radius:4px;break-inside:avoid;background:#fafafa}
  .phs.sm{grid-template-columns:repeat(3,1fr)}.phs.sm img{max-height:2.6in}.phs.lg{grid-template-columns:1fr}.phs.lg img{max-height:8in}.tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:6px 0}.tiles div{border:1px solid #c9d3cc;border-radius:6px;padding:6px 8px}.tiles b{display:block;font-size:15px}.tiles span{font-size:10px;color:#4a5a68}</style>`;
const lastLog = (po, re) => (po.log || []).filter(l => re.test(l.what) && !/not approved/i.test(l.what)).pop();
// One PO in full: who, what, where, amounts, approval / receiving / coding trail, then its photos.
function poBlock(po, ims, o = {}) {
  const t = poTotals(po), ap = lastLog(po, /approved/i), gm = (GST_MODES.find(x => x[0] === (po.gstMode || 'in')) || [])[1];
  const kv = [['Date', day(po.at)], ['Requested by', pn(po.by)], ['Category', po.parts && po.parts.length > 1 ? 'Split: ' + [...new Set(po.parts.map(x => x.cat))].join(', ') : po.cat || ''], ['Job', jobTxt(po) || '–'], ['Payment', payTxt(po) || 'On account'], ['Approved by', ap ? `${pn(ap.by)} · ${day(ap.at)}` : '–'],
    ...(po.recv ? [['Received', `${pn(po.recv.by)} · ${day(po.recv.at)}`], ['Invoice / receipt #', po.recv.inv || '–']] : []), ...(po.acct ? [['Coded', `${pn(po.acct.by)} · ${day(po.acct.at)}`], ['GL account', po.acct.gl]] : []), ...(po.unit ? [['Unit', unitTxt(po)]] : [])];
  return `<div class="poc ${o.np ? 'np' : ''}"><div class="hd"><div><b>${esc(po.no)}</b> · ${esc(po.vendor)}</div><span class="tg ${po.back && po.status === 'received' ? 'red' : ''}">${esc(po.back && po.status === 'received' ? 'Sent back to fix' : (PO_ST[po.status] || [po.status])[0])}</span></div>
    ${po.parts && po.parts.length > 1 ? `<table style="margin:6px 0"><thead><tr><th>What</th><th class="n">Qty</th><th class="n">Each</th><th>Category</th><th>Coded to</th><th class="n">Amount</th></tr></thead><tbody>${po.parts.map((x, i) => `<tr><td>${esc(x.desc)}</td><td class="n">${esc(x.qty || 1)}</td><td class="n">${x.price != null ? money(x.price) : x.qty > 1 ? money(x.amt / x.qty) : ''}</td><td>${esc(x.cat)}</td><td>${esc(po.acct && po.acct.lines && po.acct.lines[i] ? po.acct.lines[i].gl : '')}</td><td class="n">${money(x.amt)}</td></tr>`).join('')}</tbody></table>` : `<div class="for"><b>For:</b> ${esc(poDesc(po))}</div>`}
    <div class="kv">${kv.map(([a, b]) => `<div><span>${esc(a)}</span>${esc(b)}</div>`).join('')}</div>
    <table class="amt"><tbody>${po.amt != null ? `<tr><td>Before GST</td><td class="n">${money(t.sub)}</td></tr><tr><td>GST <span class="muted">(${esc(gm || '')})</span></td><td class="n">${money(t.tax)}</td></tr>` : `${(po.lines || []).map(l => `<tr><td>${esc((l.qty !== 1 ? l.qty + ' × ' : '') + l.desc)}</td><td class="n">${money(l.qty * l.price)}</td></tr>`).join('')}<tr><td>GST</td><td class="n">${money(t.tax)}</td></tr>`}
      <tr class="t"><td>PO total</td><td class="n">${money(t.total)}</td></tr>${po.recv && po.recv.amount != null ? `<tr class="t"><td>Final amount (receipt)</td><td class="n">${money(po.recv.amount)}</td></tr>` : ''}${po.acct ? `<tr><td class="muted">Coded: amount / GST</td><td class="n muted">${money(po.acct.amt)} / ${money(po.acct.gst)}</td></tr>` : ''}</tbody></table>
    ${po.notes ? `<div class="lg"><b>Notes:</b> ${esc(po.notes)}</div>` : ''}${po.recv && po.recv.note ? `<div class="lg"><b>Receiving note:</b> ${esc(po.recv.note)}</div>` : ''}${po.back && po.status === 'received' ? `<div class="lg red">Sent back by accounting: ${esc(po.back.note)}</div>` : ''}
    ${ims && ims.length ? `<div class="phs ${o.phs || ''}">${ims.map(src => `<img src="${src}" alt="">`).join('')}</div>` : o.noPhNote ? `<div class="lg">${['received', 'coded', 'closed'].includes(po.status) ? '<span class="red">No receipt or photos attached.</span>' : 'No photos.'}</div>` : ''}</div>`;
}
async function photosFor(rows, win) { const out = {}; let n = 0; const need = rows.filter(hasPh);
  for (const po of need) { try { out[po.id] = await poPhotos(po); } catch (e) { out[po.id] = []; } n++; try { win.document.body.innerHTML = `<p style="font:16px system-ui;padding:30px">Loading photos… ${n} of ${need.length} POs</p>`; } catch (e) {} }
  return out; }
async function printReport(o) {
  const rows = repRows(o), spend = rows.reduce((s, p) => s + finalAmt(p), 0), win = printWin(); if (!win) return;
  const tax = rows.reduce((s, p) => s + (p.acct && p.acct.gst != null ? +p.acct.gst : poTotals(p).tax), 0), dl = k => new Date(k + 'T12:00').toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' });
  const title = { job: 'Job cost: purchases', vendor: 'Vendor purchases', cat: 'Purchases by category', by: 'Purchases by person', card: 'Credit card purchases' }[o.k] || 'Purchasing report';
  const sumT = (l, list) => `<h2>${esc(l)}</h2><table><thead><tr><th>${esc((x => x[0].toUpperCase() + x.slice(1))(l.replace(/^By /, '')))}</th><th class="n">POs</th><th class="n">Amount</th><th class="n">Share</th></tr></thead><tbody>${list.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n">${v.n}</td><td class="n">${money(v.amt)}</td><td class="n">${spend ? Math.round(v.amt / spend * 100) : 0}%</td></tr>`).join('')}</tbody></table>`;
  const st = Object.entries(PO_ST).map(([k, [l]]) => [l, rows.filter(p => p.status === k)]).filter(([, l]) => l.length);
  const fix = FLAGS.map(([, l, f]) => [l, rows.filter(f)]).filter(([, l]) => l.length);
  const sub = `${o.v ? esc(o.v) + ' · ' : ''}${esc(dl(o.from))} to ${esc(dl(o.to))}${o.st && o.st !== 'all' ? ' · ' + esc((RST.find(x => x[0] === o.st) || [])[1]) : ''}`;
  const ims = o.det ? await photosFor(rows, win) : {};
  const bys = BYS.filter(([l]) => l !== 'Unit' && !(o.k === 'job' && l === 'Job code') && !(o.k === 'vendor' && l === 'Vendor') && !(o.k === 'cat' && l === 'Category') && !(o.k === 'by' && l === 'Requested by'));
  const body = `${RCSS}${pkHeader(title, sub, CX.company ? CX.company() : {})}
    <div class="tiles"><div><b>${rows.length}</b><span>Purchase orders</span></div><div><b>${money(spend)}</b><span>Total spent (final, with GST)</span></div><div><b>${money(tax)}</b><span>GST</span></div><div><b>${money(spend - tax)}</b><span>Before GST</span></div></div>
    ${o.sum ? `<h2>By status</h2><table><tbody>${st.map(([l, list]) => `<tr><td>${esc(l)}</td><td class="n">${list.length}</td><td class="n">${money(list.reduce((s, p) => s + finalAmt(p), 0))}</td></tr>`).join('')}</tbody></table>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 22px">${bys.map(([l, f]) => `<div>${sumT('By ' + l.toLowerCase(), groupSum(rows, f).slice(0, 12))}</div>`).join('')}</div>` : ''}
    ${o.fix && fix.length ? `<h2>Needs fixing</h2><table><tbody>${fix.map(([l, list]) => `<tr><td>${esc(l)}</td><td>${list.map(p => esc(p.no)).join(', ')}</td></tr>`).join('')}</tbody></table>` : ''}
    ${o.list ? `<h2>Purchase orders</h2><table><thead><tr><th>PO</th><th>Date</th><th>Vendor</th><th>For</th><th>Job</th><th>Category</th><th>By</th><th class="n">Amount</th><th>Status</th></tr></thead><tbody>
      ${rows.map(p => `<tr><td><b>${esc(p.no)}</b></td><td>${esc(new Date(p.at).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' }))}</td><td>${esc(p.vendor)}</td><td>${esc(poDesc(p))}</td><td>${esc(p.jobCode || p.job || '')}</td><td>${esc(p.cat || '')}</td><td>${esc((pn(p.by) || '').split(' ')[0])}</td><td class="n">${money(finalAmt(p))}</td><td>${esc((PO_ST[p.status] || [p.status])[0])}</td></tr>`).join('')}
      <tr><td colspan="7"><b>Total</b></td><td class="n"><b>${money(spend)}</b></td><td></td></tr></tbody></table>` : ''}
    ${o.det ? `<h2${o.pg ? ' style="break-before:page"' : ''}>Each purchase order, with receipts and invoices</h2>${rows.map((p, i) => poBlock(p, ims[p.id], { phs: o.phs === 'norm' ? '' : o.phs, np: o.pg && i > 0, noPhNote: true })).join('')}` : ''}
    <div class="foot">Printed ${esc(new Date().toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' }))}</div>`;
  pkPrint(title, `<section class="pg">${body}</section>`, { win });
}

// Start a new PO from anywhere (the phone's ＋ New).
export const newPOForm = () => poForm(null);
