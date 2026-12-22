// Shop: pre-use inspections, repair reports and work orders.
// A work order starts from a crew report, a failed pre-use item, scheduled maintenance (service due) or the office/shop.
// It carries: what's wrong, repairs to do, an optional maintenance checklist (A–D), parts (POs), the record of work, the work order total (shop hours × shop rate + parts), and the Shop Foreman's signed check & close.
import { $, $$, esc, t12, day, toast, errText, twoTap, shrinkPhoto, getGeo, retainNote, YARD, docWin, openFile } from './common.js';
import { groupsCfg, groupOf, groupId, isOwner } from './groups.js';
import { assetList, assetByUnit, assetLabel, newAssets, setupMissing, markSetup, assetAdded } from './assets.js';
import { MAINT, maintFor, PREUSE, preuseFor, RATINGS } from './checklists.js';
import { unitPick, wirePick, recentUnits, rememberUnit, catOf, catSelect } from './unitpick.js';
import { allPOs, newPO, openPO } from './purchasing.js';
import { header, printDoc, formTable } from './printkit.js';
import { CATS, assetPapers, alertsOf } from './assets.js';
import { catIcon } from './caticons.js';
import { clockInfo } from './timeclock.js';
import { woPartsHTML, wireWOParts, woPartsPrint, startInv, invWOValue, settleWOParts } from './inventory.js';
import { putFile, fileURL, delFile } from './filestore.js';

const DAY = 864e5;
export const WO_ST = { new: ['New', 'amber'], progress: ['In progress', 'blue'], parts: ['Waiting for parts', 'amber'], done: ['Done – to check & close', 'green'], closed: ['Closed', 'grey'], cancelled: ['Cancelled', 'grey'] };
const PRI = { urgent: ['Urgent – unit down', 'red'], high: ['High', 'amber'], normal: ['Normal', 'blue'], low: ['Low', 'grey'] };
const KIND = { repair: 'Repair', scheduled: 'Scheduled maintenance', inspection: 'Inspection', service: 'Service' };
const SRC = { report: 'Repair request', preuse: 'Pre-use inspection', schedule: 'Service due', shop: 'Shop / office', inspection: 'Maintenance inspection' };
const ASTAT = ['Operational', 'Operating with Defects', 'Non Operational', 'On Hold'];
const W = { wos: [], pre: [], times: [], insp: [], gcfg: groupsCfg(null), unsubs: [], filter: 'open', q: '', preDay: null };
let CX = null;
const me = () => CX.me();
const mePerson = () => CX.people().find(p => p.id === me()) || {};
export const canShop = () => !!groupOf(W.gcfg, mePerson()).assets;
const canCheck = () => !!groupOf(W.gcfg, mePerson()).office;
// Shop labour rate used until the office sets another (Fleet & Shop → Work orders → 💲 Shop rate); any work order can have its own.
const SHOP_RATE = 25;
// Who checks, signs and closes a finished work order: the Shop Foreman (and the office / owner).
const canClose = () => isOwner(mePerson()) || canCheck() || groupId(mePerson()) === 'shop';
// Crew doing shop work (Mechanic group or a person's shop switch) fill in everything on a work order, but finishing it,
// changing the unit's status, cancelling, closing and reopening stay with the Shop Foreman (and the office / owner).
const isFore = () => canClose();
// Who's working on a work order: w.team = [{ pid, scope }] set by the Shop Foreman (w.crewIds = their ids, so each person's crew app finds it).
// Older work orders have just w.tech.
export const teamOf = w => w.team && w.team.length ? w.team : w.tech ? [{ pid: w.tech, scope: '' }] : [];
export const onTeam = (w, pid = me()) => teamOf(w).some(t => t.pid === pid);
const teamData = team => ({ team, crewIds: team.map(t => t.pid), tech: team.length ? team[0].pid : null });
// Assigned to me and still open: for the crew app home screen.
export const myWOs = () => W.wos.filter(w => isOpen(w) && onTeam(w)).sort(woSort);
// The work order's total: shop hours × the shop rate (kept on the work order when it's closed), plus parts from stock and parts on POs.
const money2 = n => '$' + (Math.round((+n || 0) * 100) / 100).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function woCost(w) {
  const tl = W.times.filter(t => t.woId === w.id), timed = tl.reduce((a, t) => a + tMs(t), 0) / 36e5, hrs = timed || (+(w.work && w.work.tech) || 0);
  const rate = w.rate != null ? +w.rate : W.rate || SHOP_RATE, labour = rate ? hrs * rate : null, stock = invWOValue(w.id);
  const po = allPOs().filter(p => p.woId === w.id && ['approved', 'received', 'coded', 'closed'].includes(p.status)).reduce((s, p) => s + (+(p.recv ? p.recv.amount : p.total) || 0), 0);
  return { hrs, timed: !!timed, rate, labour, stock, po, total: (labour || 0) + stock + po };
}
function costHTML(w) {
  const c = woCost(w), office = CX.app !== 'crew' && (isOwner(mePerson()) || canCheck());
  return `<div class="card" style="padding:10px;margin-top:10px"><b>💲 Work order total: ${money2(c.total)}</b>
    <table class="t" style="margin-top:6px"><tbody><tr><td>Labour</td><td>${c.hrs.toFixed(2)} hrs${c.timed ? '' : c.hrs ? ' (tech hours)' : ''} × ${c.rate ? money2(c.rate) + '/hr' : '<span class="tag amber">no shop rate set</span>'}</td><td class="n">${c.labour != null ? money2(c.labour) : '–'}</td></tr>
      <tr><td>Parts from stock</td><td></td><td class="n">${money2(c.stock)}</td></tr><tr><td>Parts on POs</td><td></td><td class="n">${money2(c.po)}</td></tr>
      <tr><th>Total</th><th></th><th class="n">${money2(c.total)}</th></tr></tbody></table>
    <div class="small muted">${w.rate != null ? `This work order’s rate: ${money2(w.rate)}/hr${w.status === 'closed' ? ' (kept when it was closed)' : ''}` : `Shop rate ${money2(W.rate || SHOP_RATE)}/hr`}${office || canClose() ? `${office ? ' · <button class="link small" type="button" id="woRate">change shop rate</button>' : ''}${w.status !== 'closed' ? ` · <button class="link small" type="button" id="woRateW">${w.rate != null ? 'change' : 'use a different rate'} for this WO</button>` : ''}` : ''}</div></div>`;
}
export function rateForm(after) {
  dlg('Shop rate', `<p class="small muted" style="margin-top:0">What an hour of shop time costs (starts at ${money2(SHOP_RATE)}/hr). Each work order’s labour is its shop hours × this rate, unless that work order has its own rate. The rate is kept on a work order when it’s closed.</p>
    <label class="f" for="srR">Dollars per hour</label><input id="srR" type="number" inputmode="decimal" min="0" step="0.01" value="${esc(W.rate ?? SHOP_RATE)}" placeholder="25.00">`,
    [{ label: 'Cancel', run: () => after && after() }, { label: 'Save', cls: 'primary', run: async () => { const r = +$('#srR').value; if (!(r > 0)) return toast('Enter the rate', 'bad');
      try { await CX.backend.set('meta/shop', { rate: Math.round(r * 100) / 100, by: me(), at: Date.now() }); W.rate = r; toast('Shop rate saved'); after ? after() : $('#woDlg').close(); } catch (e) { toast(errText(e), 'bad'); } } }]);
}
// ✓ Check & close: the Shop Foreman looks it over and signs with a finger.
function closeForm(w) {
  const d = dlg(`Check & close ${w.no}`, `<p class="small muted" style="margin-top:0">Look over the record of work, parts and shop time, then sign to close it.</p>
    <p><b>Total: ${money2(woCost(w).total)}</b></p>
    <label class="f">Signature, ${esc(pn(me()))}</label><canvas id="wcSig" width="520" height="150" style="width:100%;aspect-ratio:520/150;border:1px solid var(--line);border-radius:8px;background:#fff;touch-action:none"></canvas>
    <div class="row" style="justify-content:space-between"><span class="small muted">Sign with your finger (or mouse).</span><button class="btn sm" type="button" id="wcSigC">Clear</button></div>`,
    [{ label: 'Back', run: () => openWO(w.id) }, { label: '✓ Sign & close', cls: 'primary', run: async () => {
      const sc = $('#wcSig'); if (!sc.dataset.ink) return toast('Sign in the box first', 'bad');
      const rate = w.rate != null ? w.rate : W.rate || SHOP_RATE;
      const b = $$('#woDlg .df button'); b.forEach(x => { x.disabled = true; });
      const ok = await upd(w, { status: 'closed', checked: { by: me(), at: Date.now(), sig: sc.toDataURL('image/png') }, ...(rate ? { rate } : {}) }, 'Checked, signed and closed by ' + pn(me()), true);
      if (!ok) { b.forEach(x => { x.disabled = false; }); return; }
      toast(`✓ ${w.no} closed`); W.wos = W.wos.map(x => x.id === w.id ? { ...x, status: 'closed' } : x); openWO(w.id);
    } }]);
  const sc = $('#wcSig', d), g = sc.getContext('2d'); g.lineWidth = 2.4; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#14202b'; let on = false;
  const pt = e => { const b = sc.getBoundingClientRect(); return [(e.clientX - b.left) * sc.width / b.width, (e.clientY - b.top) * sc.height / b.height]; };
  sc.onpointerdown = e => { on = true; sc.setPointerCapture(e.pointerId); const [x, y] = pt(e); g.beginPath(); g.moveTo(x, y); };
  sc.onpointermove = e => { if (!on) return; const [x, y] = pt(e); g.lineTo(x, y); g.stroke(); sc.dataset.ink = '1'; };
  sc.onpointerup = sc.onpointercancel = () => { on = false; };
  $('#wcSigC', d).onclick = () => { g.clearRect(0, 0, sc.width, sc.height); sc.dataset.ink = ''; };
}
const signOffHTML = w => `<h2>Sign-off</h2><div class="sigline"><div>${w.checked && w.checked.sig ? `<img src="${w.checked.sig}" alt="">` : '<span class="sigblank"></span>'}<span>Checked & closed by: ${esc(w.checked ? pn(w.checked.by) + ' · ' + day(w.checked.at) : '')}</span></div>
  <div><span class="sigblank" style="height:20px;border:0"></span><span>Mechanic: ${esc(w.work && w.work.by ? pn(w.work.by) + ' · ' + day(w.work.at) : '')}</span></div></div>`;
const pn = id => CX.pname(id);
const assetById = id => assetList().find(a => a.id === id) || null;
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ymdMs = s => { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
const tag = ([l, c]) => `<span class="tag ${c}" style="margin:2px 4px 2px 0">${esc(l)}</span>`;
const isOpen = w => !['closed', 'cancelled'].includes(w.status);
export const allWOs = () => W.wos;
export const myPreToday = () => { const t = ymd(new Date()); return W.pre.filter(p => p.by === me() && p.day === t); };
export const wosFor = assetId => W.wos.filter(w => w.assetId === assetId);

export function startWO(ctx) {
  stopWO(); CX = ctx; const be = ctx.backend, fail = () => {};
  if (ctx.app === 'crew') { const h = () => clockedOut(); window.addEventListener('hlclockout', h); W.unsubs.push(() => window.removeEventListener('hlclockout', h)); }
  W.unsubs.push(be.watch('meta/shop', d => { W.rate = d && +d.rate > 0 ? +d.rate : SHOP_RATE; CX.changed && CX.changed(); }, () => {}));
  W.unsubs.push(be.watch('meta/groups', d => { W.gcfg = groupsCfg(d); W.gmeta = d || {}; resub(); }, () => resub()));
  return stopWO;
}
let sub = [], subKey = null;
function resub() {
  const key = canShop() || canCheck() ? 'all' : 'mine'; if (key === subKey) return; subKey = key; sub.forEach(u => u()); sub = [];
  const be = CX.backend, after = () => { CX.changed && CX.changed(); const ae = document.activeElement; if (W.view && $('#woDlg') && $('#woDlg').open && !(ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName) && $('#woDlg').contains(ae))) W.view(); };
  if (key === 'all') sub.push(be.watchList('wos', [['at', '>=', Date.now() - 400 * DAY]], ws => { W.wos = ws.sort(woSort); after(); }, () => {}));
  else { const got = { a: [], b: [], c: [] }, mix = () => { const m = new Map(); [...got.c, ...got.a, ...got.b].forEach(w => m.set(w.id, w)); W.wos = [...m.values()].sort(woSort); after(); };
    sub.push(be.watchList('wos', [['by', '==', me()]], ws => { got.a = ws; mix(); }, () => {}));
    sub.push(be.watchList('wos', [['crewIds', 'array-contains', me()]], ws => { got.b = ws; mix(); }, () => {}));
    // New field repairs (a crew waiting with a down unit): every office login sees the red alert on My day, so load them for everyone.
    if (CX.app === 'office') sub.push(be.watchList('wos', [['src', '==', 'report'], ['status', '==', 'new']], ws => { got.c = ws.filter(w => w.where === 'field'); mix(); }, () => {})); }
  if (CX.app === 'crew' && canShop()) sub.push(startInv({ ...CX, redraw: after }));
  if (canShop() || canCheck()) sub.push(be.watchList('minsp', [['at', '>=', Date.now() - 800 * DAY]], l => { W.insp = l; after(); }, () => {}));
  sub.push(be.watchList('wotime', key === 'all' ? [['startMs', '>=', Date.now() - 400 * DAY]] : [['pid', '==', me()]], ts => { W.times = ts; after(); try { window.dispatchEvent(new Event('hlwotime')); } catch (e) {} }, () => {}));
  sub.push(be.watchList('preuse', key === 'all' ? [['at', '>=', Date.now() - 45 * DAY]] : [['by', '==', me()]], ps => { W.pre = ps.sort((a, b) => b.at - a.at); after(); }, () => {}));
}
export function stopWO() { W.unsubs.forEach(u => { try { u(); } catch (e) {} }); W.unsubs = []; sub.forEach(u => u()); sub = []; subKey = null; }
const PRIO = { urgent: 0, high: 1, normal: 2, low: 3 };
const woSort = (a, b) => (isOpen(b) - isOpen(a)) || (PRIO[a.pri] ?? 2) - (PRIO[b.pri] ?? 2) || (b.at || 0) - (a.at || 0);

/* ---------- Dialog ---------- */
function dlg(title, body, buttons) {
  let d = $('#woDlg');
  if (!d) { d = document.createElement('dialog'); d.id = 'woDlg'; d.className = 'podlg'; d.innerHTML = '<div class="dh"></div><div class="db"></div><div class="df"></div>'; document.body.appendChild(d); d.addEventListener('close', () => { W.view = null; }); }
  W.view = null; const dh = $('.dh', d); if (CX.app === 'crew') { dh.innerHTML = `<button type="button" class="dback">‹ Back</button><span>${esc(title)}</span>`; $('.dback', dh).onclick = () => d.close(); } else dh.textContent = title;
  $('.db', d).innerHTML = body; const f = $('.df', d); f.innerHTML = '';
  for (const b of buttons) { const el = document.createElement('button'); el.type = 'button'; el.className = 'btn ' + (b.cls || ''); el.textContent = b.label; if (b.two) twoTap(el, b.two, () => b.run(d)); else el.onclick = () => b.run ? b.run(d) : d.close(); f.appendChild(el); }
  if (!d.open) d.showModal(); $('.db', d).scrollTop = 0; return d;
}
const unitInput = (id, val) => `<input id="${id}" list="${id}L" value="${esc(val || '')}" placeholder="Unit #, e.g. HV-021" autocomplete="off" autocapitalize="characters"><div class="small muted" id="${id}Lb"></div>
  <datalist id="${id}L">${assetList().filter(a => a.active !== false).map(a => `<option value="${esc(a.unit)}">${esc(assetLabel(a) + (a.desc && a.desc !== a.type ? ' · ' + a.desc : ''))}</option>`).join('')}</datalist>`;
// A plain drop-down of every unit: the ones this phone used lately first, then by category.
const unitSelect = (id, val) => { const all = assetList().filter(a => a.active !== false && a.status !== 'Sold / retired').sort((a, b) => String(a.unit).localeCompare(String(b.unit), undefined, { numeric: true }));
  const opt = a => `<option value="${esc(a.unit)}" ${a.unit === val ? 'selected' : ''}>${esc([a.unit, ...new Set([assetLabel(a), a.desc].filter(x => x && x !== a.unit))].join(' · '))}</option>`;
  const rec = recentUnits().map(u => all.find(a => a.unit === u)).filter(Boolean), cats = [...new Set(all.map(a => a.cat || 'Other'))].sort();
  return `<select id="${id}"><option value="">Pick the unit…</option>${rec.length ? `<optgroup label="Used lately">${rec.map(opt).join('')}</optgroup>` : ''}${cats.map(c => `<optgroup label="${esc(c)}">${all.filter(a => (a.cat || 'Other') === c).map(opt).join('')}</optgroup>`).join('')}</select><div class="small muted" id="${id}Lb"></div>`; };
// Pick a unit with taps: units used lately on this phone, then the categories (Trucks, Trailers…) each opening its own list, or search.
// The chosen unit # goes in a hidden input #id, so wireUnit and the forms read it the same way as before.
// Who can delete a work order's photos and files: the office, and shop staff (same people who can add them).
const canDelAtt = () => canShop() || CX.app !== 'crew';
const CAT_IC = { Trucks: '🛻', Trailers: '🚚', 'Heavy equipment': '🚜', Tractors: '🚜', Sweepers: '🧹', Mowers: '🌱', Attachments: '🔩', 'Small equipment': '🧰' };
function wireUnit(id, onPick) {
  const el = $('#' + id), show = () => { const a = assetByUnit(el.value); $('#' + id + 'Lb').innerHTML = a ? `<b>${esc(assetLabel(a))}</b>${a.status && a.status !== 'Operational' ? ' · ' + esc(a.status) : ''}` : el.value ? 'Not in the asset list' : ''; onPick && onPick(a); };
  el.oninput = show; show();
}
async function photosFrom(input, prefix, max) {
  const out = [];
  for (const f of [...input.files].slice(0, max)) out.push(await shrinkPhoto(f, prefix + ' · ' + day(Date.now()) + ' ' + t12(Date.now())));
  return out;
}

/* ---------- Crew app: Equipment menu ---------- */
export function equipMenu() {
  const today = ymd(new Date()), mineToday = W.pre.filter(p => p.by === me() && p.day === today);
  const myOpen = W.wos.filter(w => isOpen(w) && (w.by === me() || w.tech === me()));
  const shopOpen = canShop() ? W.wos.filter(isOpen) : [];
  dlg('Equipment', `<div class="acts" style="display:grid;gap:8px">
      <button class="btn primary full" id="eqPre" type="button">✅ Pre-use inspection</button>
      <button class="btn full" id="eqRep" type="button">🛠️ Repair request</button>
      ${canShop() && groupId(mePerson()) !== 'mech' ? '<button class="btn full" id="eqPap" type="button">📷 Unit photos, insurance & registration</button>' : ''}
      ${canShop() || canCheck() ? '<button class="btn full" id="eqIns" type="button">🔍 Maintenance inspections</button>' : ''}
      <button class="btn full" id="eqList" type="button">🔧 ${canShop() ? `Work orders (${shopOpen.length} open)` : `My reports (${myOpen.length} open)`}</button></div>
    ${mineToday.length ? `<p class="small">Today you inspected: ${mineToday.map(p => `<b>${esc(p.unit)}</b>${p.fails && p.fails.length ? ' ⚠️' : ' ✓'}`).join(', ')}</p>` : '<p class="small muted">Do a pre-use inspection on each unit before you use it.</p>'}`, [{ label: 'Close' }]);
  $('#eqPre').onclick = () => preuseForm();
  $('#eqRep').onclick = () => reportForm();
  $('#eqList').onclick = () => crewList();
  if ($('#eqIns')) $('#eqIns').onclick = () => crewInsp();
  const pp = $('#eqPap'); if (pp) pp.onclick = () => assetPapers();
}

/* ---------- Scanned a unit's QR label (or opened ?u=HV-004): one screen for that unit ---------- */
// gate(fn, what) is the crew app's "clock in first" check; the office passes none.
export function unitMenu(unit, gate = (fn) => fn()) {
  const a = assetByUnit(unit); if (!a) return toast(`No unit “${unit}” in the app. Ask the shop to check the label.`, 'bad');
  const truck = a.cat === 'Trucks', key = truck ? 'odo' : 'hours', today = ymd(new Date());
  const pre = W.pre.filter(p => p.assetId === a.id).sort((x, y) => y.at - x.at), done = pre.find(p => p.day === today), open = wosFor(a.id).filter(isOpen);
  const stc = { 'Operational': 'green', 'Operating with Defects': 'amber', 'Non Operational': 'red' }[a.status] || 'grey';
  dlg(`${a.unit} · ${assetLabel(a)}`, `${a.status ? `<span class="tag ${stc}">${esc(a.status)}</span>` : ''} ${a[key] != null ? `<span class="small muted">${truck ? Number(a.odo).toLocaleString() + ' km' : a.hours + ' hrs'}</span>` : ''}
    ${a.status === 'Non Operational' ? '<div class="banner bad small" style="margin-top:8px">This unit is marked <b>down</b>. Don’t use it until the shop clears it.</div>' : ''}
    <div class="acts" style="display:grid;gap:8px;margin-top:10px">
      <button class="btn primary full" id="umPre" type="button">✅ Pre-use inspection${done ? ' <small>(done today ✓)</small>' : ''}</button>
      <button class="btn full" id="umRep" type="button">🛠️ Report a problem</button>
      <button class="btn full" id="umMtr" type="button">🔢 Update ${truck ? 'km' : 'hours'}</button>
      <button class="btn full" id="umHis" type="button">📋 History</button></div>
    ${done ? `<p class="small">Inspected today by ${esc(pn(done.by))} at ${esc(t12(done.at))}${done.fails && done.fails.length ? ' ⚠️' : ' ✓'}</p>` : ''}${open.length ? `<p class="small">🔧 ${open.length} open repair${open.length > 1 ? 's' : ''}: ${open.slice(0, 3).map(w => esc(w.title || w.no || '')).join(', ')}</p>` : ''}`, [{ label: 'Close' }]);
  $('#umPre').onclick = () => gate(() => preuseForm(a.unit), 'A pre-use inspection');
  $('#umRep').onclick = () => gate(() => reportForm(a.unit), 'A repair request');
  $('#umHis').onclick = () => dlg(`${a.unit} · history`, `<h3 style="margin-top:0">Pre-use inspections</h3>${pre.slice(0, 8).map(p => `<div class="small">${esc(day(p.at))} ${esc(t12(p.at))} · ${esc(pn(p.by))} ${p.fails && p.fails.length ? `⚠️ ${p.fails.length} problem${p.fails.length > 1 ? 's' : ''}` : '✓'}</div>`).join('') || '<p class="small muted">None yet.</p>'}
    <h3>Repairs</h3>${wosFor(a.id).slice().sort((x, y) => (y.at || 0) - (x.at || 0)).slice(0, 8).map(w => `<div class="small">${esc(w.no || '')} ${esc(w.title || '')} · <b>${esc(w.status || '')}</b></div>`).join('') || '<p class="small muted">None.</p>'}
    <h3>Notes</h3>${(a.log || []).slice(-8).reverse().map(l => `<div class="small">${esc(day(l.at))} · ${esc(pn(l.by))}: ${esc(l.what)}</div>`).join('') || '<p class="small muted">None.</p>'}`, [{ label: '‹ Back', run: () => unitMenu(a.unit, gate) }]);
  $('#umMtr').onclick = () => { const cur = a[key];
    dlg(`${a.unit} · ${truck ? 'odometer' : 'hours'}`, `<label class="f" for="umV">${truck ? 'Odometer (km), from the dash' : 'Hours, from the hour meter'}</label><input id="umV" type="number" inputmode="decimal" step="any" placeholder="${esc(cur ?? '')}">
      ${cur != null ? `<p class="small muted">Last reading: ${esc(truck ? Number(cur).toLocaleString() + ' km' : cur + ' hrs')}</p>` : ''}<div class="small" id="umE" style="color:var(--bad)"></div>`,
      [{ label: '‹ Back', run: () => unitMenu(a.unit, gate) }, { label: 'Save', cls: 'primary', run: async () => { const v = +$('#umV').value;
        if (!$('#umV').value || !(v >= 0)) return ($('#umE').textContent = 'Type the reading');
        if (cur != null && v < +cur) return ($('#umE').textContent = `That’s lower than the last reading (${cur}). Check it.`);
        try { await CX.backend.update('assets/' + a.id, { [key]: v, log: [...(a.log || []), { by: me(), at: Date.now(), what: `${truck ? 'Odometer' : 'Hours'}: ${v} (scanned)` }] }); toast('Saved'); unitMenu(a.unit, gate); }
        catch (e) { $('#umE').textContent = 'Couldn’t save: ' + errText(e) + '. Tap Save to try again.'; } } }]);
    setTimeout(() => { const i = $('#umV'); if (i) i.focus(); }, 60); };
}

/* ---------- Pre-use inspection ---------- */
export function preuseForm(unit) {
  const rec = recentUnits(), formId = CX.backend.newId(); let madeWo = null;   // one record per form: tapping Submit again (or Try again) can't make a second one
  dlg('Pre-use inspection', `<label class="f">Which unit?</label>${unitPick('puU', unit)}
    <div id="puBody"></div>`, [{ label: 'Cancel', run: () => equipBack() }, { label: 'Submit', cls: 'primary', run: () => submit() }]);
  let asset = null, kind = null, ans = {};
  const draw = () => {
    const b = $('#puBody'); if (!asset) { b.innerHTML = ''; return; }
    kind = preuseFor(asset); const [name, items] = PREUSE[kind], truck = asset.cat === 'Trucks';
    const done = W.pre.find(p => p.assetId === asset.id && p.day === ymd(new Date()));
    b.innerHTML = `${done ? `<div class="banner info small" style="margin-top:8px">Already inspected today by ${esc(pn(done.by))} at ${esc(t12(done.at))}. You can do it again if you’re taking it over.</div>` : ''}
      <div class="two" style="margin-top:6px"><div><label class="f" for="puH">${truck ? 'Odometer (km)' : 'Hours'}</label><input id="puH" type="number" inputmode="decimal" step="any" placeholder="${esc((truck ? asset.odo : asset.hours) ?? '')}"></div>
        <div><label class="f" for="puJ">Job / location</label><input id="puJ" placeholder="e.g. Shop, Chinook route"></div></div>
      <div class="row" style="justify-content:space-between;margin-top:10px"><b>${esc(name)} checklist</b><button class="btn sm" id="puAll" type="button">All OK</button></div>
      <div class="pulist">${items.map((it, i) => `<div class="puitem" data-pi="${i}"><span>${esc(it)}</span><button type="button" data-ok="${i}" class="${ans[i] === true ? 'on ok' : ''}">✓</button><button type="button" data-bad="${i}" class="${ans[i] === false ? 'on bad' : ''}">✗</button></div>`).join('')}</div>
      <p class="small muted">✓ = checked and OK. ✗ = a defect: say what’s wrong below.</p>
      <label class="f" for="puD">Defects (report any problems to your supervisor)</label><textarea id="puD" rows="2"></textarea>
      <label class="f">Photos of defects (up to 2)</label><input id="puP" type="file" accept="image/*" capture="environment" multiple>
      <label class="f" for="puS">Can it be used?</label><select id="puS">${ASTAT.map(s => `<option ${s === 'Operational' ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>`;
    const mark = () => { $$('[data-ok]', b).forEach(x => x.className = ans[x.dataset.ok] === true ? 'on ok' : ''); $$('[data-bad]', b).forEach(x => x.className = ans[x.dataset.bad] === false ? 'on bad' : '');
      if (Object.values(ans).includes(false) && $('#puS').value === 'Operational') $('#puS').value = 'Operating with Defects'; };
    $$('[data-ok]', b).forEach(x => x.onclick = () => { ans[x.dataset.ok] = true; mark(); });
    $$('[data-bad]', b).forEach(x => x.onclick = () => { ans[x.dataset.bad] = false; mark(); });
    $('#puAll').onclick = () => { items.forEach((_, i) => { if (ans[i] !== false) ans[i] = true; }); mark(); };
  };
  wirePick('puU');
  wireUnit('puU', a => { if ((a && a.id) !== (asset && asset.id)) { asset = a; ans = {}; draw(); } });
  $$('[data-ru]').forEach(x => x.onclick = () => { $('#puU').value = x.dataset.ru; $('#puU').dispatchEvent(new Event('input')); });
  async function submit() {
    if (!asset) return toast('Pick the unit from the list', 'bad');
    const items = PREUSE[kind][1];
    if (items.some((_, i) => ans[i] == null)) return toast('Tap ✓ or ✗ on every item (or All OK)', 'bad');
    const fails = items.filter((_, i) => ans[i] === false), defects = $('#puD').value.trim(), status = $('#puS').value, hv = $('#puH').value;
    if ((fails.length || status !== 'Operational') && !defects) return toast('Say what’s wrong in Defects', 'bad');
    const truck = asset.cat === 'Trucks', meter = hv === '' ? null : +hv;
    if (meter != null && (truck ? asset.odo : asset.hours) != null && meter < +(truck ? asset.odo : asset.hours)) return toast(`That’s lower than the last reading (${truck ? asset.odo : asset.hours}). Check it.`, 'bad');
    const btn = $$('#woDlg .df .btn.primary')[0]; if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
    try {
      const photos = $('#puP').files.length ? await photosFrom($('#puP'), asset.unit, 2) : [], geo = await getGeo(), id = formId, now = Date.now();
      let wo = madeWo;
      if (!wo && (fails.length || status !== 'Operational')) wo = madeWo = await createWO({ assetId: asset.id, unit: asset.unit, kind: 'repair', src: 'preuse', pri: status === 'Non Operational' ? 'urgent' : 'normal',
        title: fails.length ? 'Pre-use defects: ' + fails.join(', ') : 'Pre-use: ' + status, desc: defects, astat: status, repairs: fails.map(f => ({ t: f, done: false })), photos, preuseId: id });
      await CX.backend.set('preuse/' + id, { assetId: asset.id, unit: asset.unit, kind, day: ymd(new Date(now)), at: now, by: me(), geo: geo || null, job: $('#puJ').value.trim(), meter, meterKind: truck ? 'km' : 'hrs',
        items: items.map((it, i) => ({ t: it, ok: ans[i] })), fails, defects, status, woId: wo ? wo.id : null, woNo: wo ? wo.no : null });
      const ch = {}; if (meter != null) ch[truck ? 'odo' : 'hours'] = meter;
      if (!wo && status !== (asset.status || 'Operational') && (status !== 'Operational' || !W.wos.some(w => w.assetId === asset.id && isOpen(w)))) ch.status = status;   // a new work order already took it out of service
      // The inspection is saved at this point. Updating the unit's km / hours is extra: if that's refused, don't fail the inspection.
      if (Object.keys(ch).length) await CX.backend.update('assets/' + asset.id, { ...ch, log: [...(asset.log || []), { by: me(), at: now, what: `Pre-use inspection${ch.status ? ': ' + ch.status : ''}${meter != null ? ` · ${truck ? 'km' : 'hours'} ${meter}` : ''}` }] }).catch(e => console.warn('asset meter update', e));
      rememberUnit(asset.unit);
      toast(wo ? `Saved. ${wo.no} opened for the shop.` : `${asset.unit} inspected: all OK`);
      equipBack();
    } catch (e) { toast('Couldn’t save: ' + String(errText(e)).replace(/\.\s*$/, '') + '. Tap Try again.', 'bad'); if (btn) { btn.disabled = false; btn.textContent = 'Try again'; } }
  }
}
const equipBack = () => $('#woDlg').close();   // back to wherever they came from (the crew app's home screen has the buttons)

/* ---------- Repair request (crew app and office) ----------
   Field repair (fix it where it is: sends a map pin of where the unit is) or Shop repair (bring it in).
   Picked people get it in the office app (My day) and, with one tap, a text from the sender's phone with the details and the map link. */
const RR_WHO = 'dr-rr-who';
// Who a crew can send a repair request to: the list set in Admin → Groups & access (meta/groups.rrWho). Until it's set: the Shop Foreman and Operations groups.
export const rrDefault = (cfg, p) => ['shop', 'ops'].includes(groupId(p));
const rrPeople = () => { const list = W.gmeta && Array.isArray(W.gmeta.rrWho) ? W.gmeta.rrWho : null;
  return CX.people().filter(p => p.active !== false && p.id !== me() && (list ? list.includes(p.id) : rrDefault(W.gcfg, p))).sort((a, b) => a.name.localeCompare(b.name)); };
export const mapUrl = l => l ? `https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lon}` : '';
export function reportForm(unit) {
  let last = []; try { last = JSON.parse(localStorage.getItem(RR_WHO) || '[]'); } catch (e) {}
  const ppl = rrPeople(); let loc = null, locBusy = false, madeWo = null, busy = false;   // Send again after an error reuses the work order already opened; busy = a second tap while sending does nothing
  dlg('Repair request', `<label class="f">Which unit?</label>${unitPick('rpU', unit)}
    <label class="f">Where will it be fixed?</label>
    <div class="seg2" id="rpW"><button type="button" data-rw="field" aria-pressed="false">🚧 Field repair<br><span class="small">fix it where it is, now</span></button><button type="button" data-rw="shop" aria-pressed="false">🏭 Shop repair<br><span class="small">bring it in to the shop</span></button></div>
    <div id="rpLoc" class="small" hidden style="margin-top:6px"></div>
    <label class="f" for="rpD">What’s wrong?</label><textarea id="rpD" rows="3" placeholder="e.g. Hydraulic leak at the bucket cylinder, getting worse"></textarea>
    <label class="f" for="rpS">Can it be used?</label><select id="rpS">${ASTAT.slice(1).map(s => `<option>${esc(s)}</option>`).join('')}</select>
    <label class="f">Photos (up to 3)</label><input id="rpP" type="file" accept="image/*" capture="environment" multiple>
    <label class="f">Let them know</label><div class="row" style="gap:4px 14px;flex-wrap:wrap">${ppl.map(p => `<label class="chk"><input type="checkbox" data-rn="${p.id}" ${last.includes(p.id) ? 'checked' : ''}> ${esc(p.name.split(' ')[0])} <span class="small muted">${esc(p.position || groupOf(W.gcfg, p).name)}</span></label>`).join('') || '<span class="small muted">Nobody to pick</span>'}</div>`,
    [{ label: 'Cancel', run: () => equipBack() }, { label: 'Send request', cls: 'primary', run: async () => {
      if (busy) return;
      const a = assetByUnit($('#rpU').value), desc = $('#rpD').value.trim(), st = $('#rpS').value, where = ($('#rpW [aria-pressed="true"]') || {}).dataset?.rw;
      if (!a) return toast('Pick the unit', 'bad'); if (!where) return toast('Pick Field repair or Shop repair', 'bad'); if (!desc) return toast('Say what’s wrong', 'bad');
      if (where === 'field' && !loc && locBusy) return toast('Still finding your location: one moment', 'bad');
      if (where === 'field' && !loc) { box.hidden = false; box.innerHTML = '📍 Finding where you are…'; locBusy = true; loc = await getGeo(); locBusy = false; showLoc();
        if (!loc) return toast('A field repair needs your location. Turn on location for the app, then tap Send again.', 'bad'); }
      const notify = $$('[data-rn]').filter(c => c.checked).map(c => c.dataset.rn), pIn = $('#rpP'), btn = $$('#woDlg .df .btn.primary')[0];
      const setBusy = on => { busy = on; if (btn && btn.isConnected) { btn.disabled = on; btn.textContent = on ? 'Sending…' : 'Send request'; } };
      setBusy(true);
      // Already sent? An open repair request for this unit from the last 3 days (anyone's): ask before making a second one.
      if (!madeWo) {
        let dups = [];
        try { dups = await CX.backend.list('wos', [['assetId', '==', a.id]]); } catch (e) { dups = W.wos.filter(w => w.assetId === a.id); }
        dups = dups.filter(w => w.src === 'report' && isOpen(w) && w.status !== 'done' && (w.at || 0) > Date.now() - 3 * DAY).sort((x, y) => (y.at || 0) - (x.at || 0));
        if (dups.length) { setBusy(false); return askDup(dups[0], { a, desc, st, where, notify, pIn }); }
      }
      return send({ a, desc, st, where, notify, pIn });
    } }]);
  async function addTo(w, v) {
    const cur = (await CX.backend.get('wos/' + w.id).catch(() => null)) || w, now = Date.now();
    try {
      const photos = v.pIn && v.pIn.files.length ? await photosFrom(v.pIn, v.a.unit, 3) : [];
      const ch = { log: [...(cur.log || []), { by: me(), at: now, what: 'Added to the repair request: ' + v.desc + (photos.length ? ` (${photos.length} photo${photos.length > 1 ? 's' : ''})` : '') }] };
      if (photos.length) ch.photos = [...(cur.photos || []), ...photos];
      if (v.where === 'field' && loc && !cur.loc) { ch.loc = loc; ch.locAt = now; }
      const nf = v.notify.filter(id => !(cur.notify || []).includes(id)); if (nf.length) ch.notify = [...(cur.notify || []), ...nf];
      await CX.backend.update('wos/' + w.id, ch);
      dlg(`Added to ${w.no}`, `<p>✓ Your note${photos.length ? ' and photos are' : ' is'} on <b>${esc(w.no)}</b> now. Nothing new was sent, so the shop won’t get it twice.</p>`, [{ label: 'Done', run: () => equipBack() }]);
    } catch (e) { toast(errText(e), 'bad'); }
  }
  function askDup(w, v) {
    const mine = w.by === me(), seen = Object.keys(w.seenBy || {}).map(pn).join(', ');
    dlg('Already sent', `<div class="banner warn"><b>${mine ? 'You already sent' : esc(pn(w.by)) + ' already sent'} a repair request for unit ${esc(w.unit)}.</b></div>
      <p><b>${esc(w.no)}</b> · ${w.where === 'field' ? '🚧 Field repair' : w.where === 'shop' ? '🏭 Shop repair' : 'Repair'} · sent ${esc(day(w.at))} ${esc(t12(w.at))}<br>“${esc(w.desc || w.title || '')}”</p>
      <p class="small">Status: <b>${esc((WO_ST[w.status] || [w.status])[0] || w.status)}</b>${seen ? ` · seen by ${esc(seen)}` : ' · not seen yet'}${(w.notify || []).length ? ` · sent to ${esc(w.notify.map(pn).join(', '))}` : ''}</p>
      <p>It’s already in the shop’s work orders. <b>Is this the same problem?</b></p>
      <div style="display:grid;gap:8px"><button type="button" class="btn full" id="rdSame">Same problem: don’t send it again</button>
      <button type="button" class="btn primary full" id="rdAdd">Same problem: add my note${v.pIn && v.pIn.files.length ? ' and photos' : ''} to ${esc(w.no)}</button>
      <button type="button" class="btn full" id="rdNew">Different problem: send a new request</button></div>`, []);
    $('#rdSame').onclick = () => { equipBack(); toast(`OK: nothing new sent. ${w.no} is already with the shop.`); };
    $('#rdAdd').onclick = e => { e.target.disabled = true; e.target.textContent = 'Adding…'; addTo(w, v); };
    $('#rdNew').onclick = e => { e.target.disabled = true; e.target.textContent = 'Sending…'; busy = true; send(v); };
  }
  async function send({ a, desc, st, where, notify, pIn }) {
      try {
        const photos = pIn && pIn.files.length ? await photosFrom(pIn, a.unit, 3) : [];
        const wo = madeWo || (madeWo = await createWO({ assetId: a.id, unit: a.unit, kind: 'repair', src: 'report', where, ...(where === 'field' && loc ? { loc } : {}), notify, pri: where === 'field' || st === 'Non Operational' ? 'urgent' : 'normal',
          title: `${where === 'field' ? 'Field repair' : 'Shop repair'}: ${desc.split('\n')[0].slice(0, 70)}`, desc, astat: st, photos }));
        // (opening the work order already took the unit out of service)   // crew can’t change a unit’s status; the shop does it from the work order
        rememberUnit(a.unit); try { localStorage.setItem(RR_WHO, JSON.stringify(notify)); } catch (e) {}
        const to = CX.people().filter(p => notify.includes(p.id)), phones = to.map(p => String(p.phone || '').replace(/[^0-9+]/g, '')).filter(Boolean);
        if (!phones.length) return dlg(`${wo.no} sent`, `<p>It’s in the shop’s work orders${to.length ? ` and on ${esc(to.map(p => p.name.split(' ')[0]).join(', '))}’s My day` : ''}.</p>${tagNote(wo.no, a.unit)}`, [{ label: 'Done', run: () => equipBack() }]);
        const msg = `${where === 'field' ? '🚧 FIELD REPAIR' : '🏭 Shop repair'} ${wo.no} · Unit ${a.unit}${a.desc ? ' (' + a.desc + ')' : ''}\n${desc}\n${st}${where === 'field' && loc ? '\nLocation: ' + mapUrl(loc) : ''}\n– ${pn(me())}`;
        const ios = /iphone|ipad|mac/i.test(navigator.userAgent), href = ios ? `sms:/open?addresses=${phones.join(',')}&body=${encodeURIComponent(msg)}` : `sms:${phones.join(',')}?body=${encodeURIComponent(msg)}`;
        dlg(`${wo.no} sent`, `<p>It’s in the shop’s work orders${to.length ? ` and on ${esc(to.map(p => p.name.split(' ')[0]).join(', '))}’s My day` : ''}.</p><p><b>Text ${esc(to.filter(p => p.phone).map(p => p.name.split(' ')[0]).join(', '))} now?</b> It opens your messages with the details${where === 'field' && loc ? ' and the map pin' : ''} filled in.</p>
          ${tagNote(wo.no, a.unit)}${to.some(p => !p.phone) ? `<p class="small muted">No phone number on file for ${esc(to.filter(p => !p.phone).map(p => p.name.split(' ')[0]).join(', '))}.</p>` : ''}<a class="btn primary full" href="${esc(href)}" id="rpTxt">📱 Text them</a>`,
          [{ label: 'Done', run: () => equipBack() }, ...(where === 'field' ? [{ label: '📍 Send my location again', run: () => sendPin(wo) }] : [])]);
        $('#rpTxt').addEventListener('click', () => setTimeout(() => equipBack(), 800));
      } catch (e) { toast(errText(e), 'bad'); busy = false; const b = $$('#woDlg .df .btn.primary')[0]; if (b) { b.disabled = false; b.textContent = 'Send again'; } }
  }
  wirePick('rpU'); wireUnit('rpU');
  const box = $('#rpLoc');
  $$('[data-rw]').forEach(b => b.onclick = async () => { $$('[data-rw]').forEach(x => x.setAttribute('aria-pressed', x === b)); const field = b.dataset.rw === 'field'; box.hidden = !field;
    if (field && !loc && !locBusy) { locBusy = true; box.innerHTML = '📍 Finding where you are…'; loc = await getGeo(); locBusy = false;
      showLoc(); } });
  function showLoc() { box.innerHTML = loc ? `📍 Location saved${loc.acc ? ` (within ${loc.acc} m)` : ''} · <a href="${esc(mapUrl(loc))}" target="_blank" rel="noopener">check on the map</a>` : '<span style="color:#b8323a"><b>Your location is needed for a field repair.</b> Turn on location for the app (Settings → the browser or HL → Location → Allow), then tap <b>Send request</b> again.</span>'; }
}

/* ---------- Create ---------- */
// Send (or re-send) where a field repair is: saves the pin on the work order, then offers to text it to the people it was sent to.
export async function sendPin(wo) {
  toast('📍 Finding where you are…'); const loc = await getGeo();
  if (!loc) return toast('Couldn’t get your location. Turn on location for the app and try again.', 'bad');
  const cur = W.wos.find(x => x.id === wo.id) || wo;
  try { await CX.backend.update('wos/' + wo.id, { loc, locAt: Date.now(), log: [...(cur.log || []), { by: me(), at: Date.now(), what: 'Location sent' + (loc.acc ? ` (within ${loc.acc} m)` : '') }] }); } catch (e) { return toast(errText(e), 'bad'); }
  const to = CX.people().filter(p => (cur.notify || []).includes(p.id)), phones = to.map(p => String(p.phone || '').replace(/[^0-9+]/g, '')).filter(Boolean);
  const msg = `📍 ${wo.no} · Unit ${wo.unit} is here: ${mapUrl(loc)}\n– ${pn(me())}`;
  const ios = /iphone|ipad|mac/i.test(navigator.userAgent), href = ios ? `sms:/open?addresses=${phones.join(',')}&body=${encodeURIComponent(msg)}` : `sms:${phones.join(',')}?body=${encodeURIComponent(msg)}`;
  dlg('📍 Location sent', `<p>It’s on ${esc(wo.no)} now${to.length ? `, so ${esc(to.map(p => p.name.split(' ')[0]).join(', '))} can see it` : ''}. <a href="${esc(mapUrl(loc))}" target="_blank" rel="noopener">Check it on the map</a>${loc.acc ? ` (within ${loc.acc} m)` : ''}.</p>
    ${phones.length ? `<a class="btn primary full" href="${esc(href)}">📱 Text the pin to ${esc(to.filter(p => p.phone).map(p => p.name.split(' ')[0]).join(', '))}</a>` : ''}`, [{ label: 'Done', run: () => CX.app === 'crew' ? equipBack() : openWO(wo.id) }]);
}
// Crew Home: a field repair I sent that's still open, so I can send (or re-send) where I am any time, e.g. if I forgot.
export function myPinHTML() {
  const L = (W.wos || []).filter(w => w.src === 'report' && w.where === 'field' && w.by === me() && isOpen(w) && w.status !== 'done');
  return L.map(w => `<div class="banner ${w.loc ? 'info' : 'warn'} small" style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap"><span>🚧 <b>${esc(w.no)}</b> · Unit ${esc(w.unit)}: field repair ${w.loc ? 'sent with your location' : '<b>has no location yet</b>'}</span><button class="btn sm ${w.loc ? '' : 'primary'}" type="button" data-mypin="${w.id}">📍 ${w.loc ? 'Send my location again' : 'Send my location'}</button></div>`).join('');
}
export function wireMyPin(el) { $$('[data-mypin]', el).forEach(b => b.onclick = () => { const w = W.wos.find(x => x.id === b.dataset.mypin); if (w) sendPin(w); }); }
async function createWO(d) {
  const seq = await CX.backend.get('meta/woSeq'), n = ((seq && seq.n) || 1000) + 1; await CX.backend.set('meta/woSeq', { n });
  const id = CX.backend.newId(), now = Date.now(), { photos = [], ...rest } = d;
  const wo = { no: 'WO-' + n, by: me(), at: now, status: 'new', pri: 'normal', tech: null, due: '', repairs: [], desc: '', nPhotos: photos.length, log: [{ by: me(), at: now, what: 'Opened (' + (SRC[d.src] || d.src) + ')' }], ...rest };
  await CX.backend.set('wos/' + id, wo);
  for (let i = 0; i < photos.length; i++) await CX.backend.set(`wophotos/${id}~${i + 1}`, { img: photos[i], by: me(), at: now });
  // A unit with an open repair work order is out of service. Ruben puts it back in service himself (Record work / the unit's status).
  const a = wo.assetId && assetById(wo.assetId);
  if (a && a.status !== 'Non Operational' && wo.kind === 'repair') {   // repairs only: scheduled maintenance / inspections / services set up ahead don't take it out of service
    try { await CX.backend.update('assets/' + a.id, { status: 'Non Operational', statusAt: now, statusNote: `Out of service: ${wo.no} open`, oosWo: wo.no, log: [...(a.log || []), { by: me(), at: now, what: `${wo.no} opened: out of service` }] }); a.status = 'Non Operational'; } catch (e) {}
  }
  return { id, ...wo };
}
export function newWOForm(pre = {}) {
  const techs = CX.people().filter(p => p.active !== false && groupOf(W.gcfg, p).assets);
  dlg('New work order', `<label class="f">Unit</label>${unitPick('nwU', pre.unit)}
    <div class="two"><div><label class="f" for="nwK">Kind</label><select id="nwK">${Object.entries(KIND).map(([k, l]) => `<option value="${k}" ${k === (pre.kind || 'repair') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      <div><label class="f" for="nwP">Priority</label><select id="nwP">${Object.entries(PRI).map(([k, [l]]) => `<option value="${k}" ${k === (pre.pri || 'normal') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div></div>
    <label class="f" for="nwT">Title</label><input id="nwT" value="${esc(pre.title || '')}" placeholder="e.g. 250 hr service, replace cutting edge">
    <label class="f" for="nwD">Details</label><textarea id="nwD" rows="3">${esc(pre.desc || '')}</textarea>
    <label class="f" for="nwDue">Target date</label><input id="nwDue" type="date" value="${esc(pre.due || '')}">
    <label class="f">Assign (you can add more people after)</label><div class="row" style="gap:6px;flex-wrap:wrap"><select id="nwA" style="flex:1;min-width:150px"><option value="">– nobody yet –</option>${CX.people().filter(p => p.active !== false).sort((a, b) => a.name.localeCompare(b.name)).map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select>
      <input id="nwS" placeholder="Their part of the job (scope)" style="flex:2;min-width:160px"></div>
    <p class="small muted">To check a unit over first, do a maintenance inspection: it makes the work order for you from anything that needs fixing.</p>`,
    [{ label: 'Cancel' }, { label: 'Create', cls: 'primary', run: async () => {
      const a = assetByUnit($('#nwU').value), title = $('#nwT').value.trim(); if (!a) return toast('Pick the unit from the list', 'bad'); if (!title) return toast('Add a title', 'bad');
      try {
        const wo = await createWO({ assetId: a.id, unit: a.unit, kind: $('#nwK').value, src: pre.src || 'shop', pri: $('#nwP').value, title, desc: $('#nwD').value.trim(), ...teamData($('#nwA').value ? [{ pid: $('#nwA').value, scope: $('#nwS').value.trim() }] : []), due: $('#nwDue').value,
          ...(pre.svc ? { svc: pre.svc } : {}) });
        toast(`${wo.no} created`); openWO(wo.id);
      } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  wirePick('nwU'); wireUnit('nwU', a => { if (a && !$('#nwT').value && pre.kind === 'scheduled') $('#nwT').value = 'Scheduled service'; });
}

/* ---------- Service due (scheduled maintenance) ---------- */
export function serviceDue() {
  const now = Date.now(), soon = now + 14 * DAY;
  return assetList().filter(a => a.active !== false && a.status !== 'Sold / retired').map(a => {
    const why = [], d = ymdMs(a.svcNext);
    if (d && d <= soon) why.push(d < now ? `date passed (${day(d)})` : `due ${day(d)}`);
    if (a.svcNextHrs && a.hours != null && +a.hours >= +a.svcNextHrs - 10) why.push(`hours ${a.hours} / ${a.svcNextHrs}`);
    if (a.svcNextKm && a.odo != null && +a.odo >= +a.svcNextKm - 500) why.push(`km ${Number(a.odo).toLocaleString()} / ${Number(a.svcNextKm).toLocaleString()}`);
    return why.length ? { a, why, wo: W.wos.find(w => w.assetId === a.id && w.kind === 'scheduled' && isOpen(w)) } : null;
  }).filter(Boolean);
}
async function createDue(list) {
  let n = 0;
  for (const { a, why } of list) {
    try { await createWO({ assetId: a.id, unit: a.unit, kind: 'scheduled', src: 'schedule', pri: 'normal', title: 'Scheduled service', desc: 'Service due: ' + why.join(', '), due: a.svcNext || '', check: { tpl: maintFor(a), r: {}, misc: [] } }); n++; }
    catch (e) { toast(errText(e), 'bad'); break; }
  }
  toast(`${n} scheduled work order${n === 1 ? '' : 's'} created`);
}

/* ---------- Lists ---------- */
function rowHTML(w) {
  const a = assetById(w.assetId);
  return `<button type="button" class="poitem" data-wo="${w.id}"><div class="row" style="justify-content:space-between;gap:6px"><b>${esc(w.no)} · ${esc(w.unit)}</b><span class="small muted">${esc(day(w.at))}</span></div>
    <div>${esc(w.title || '')}</div><div class="small muted">${esc(a ? assetLabel(a) : '')} · ${esc(KIND[w.kind] || '')} · ${esc(SRC[w.src] || '')}${w.tech ? ' · ' + esc(pn(w.tech)) : ''}${w.due ? ' · by ' + esc(day(ymdMs(w.due))) : ''}</div>
    <div>${tag(WO_ST[w.status] || [w.status, 'grey'])}${w.pri !== 'normal' ? tag(PRI[w.pri] || ['', 'grey']) : ''}${w.check ? tag(['Checklist', 'grey']) : ''}</div></button>`;
}
const FILT = [['open', 'Open'], ['urgent', 'Urgent'], ['parts', 'Waiting for parts'], ['done', 'To check'], ['mine', 'Assigned to me'], ['closed', 'Closed'], ['all', 'All']];
function filtered() {
  const q = W.q.toLowerCase(), f = { open: isOpen, urgent: w => isOpen(w) && w.pri === 'urgent', parts: w => w.status === 'parts', done: w => w.status === 'done', mine: w => isOpen(w) && w.tech === me(), closed: w => w.status === 'closed', all: () => true }[W.filter] || isOpen;
  return W.wos.filter(f).filter(w => !W.acat || catOf(w.unit) === W.acat).filter(w => !q || [w.no, w.unit, w.title, w.desc, pn(w.by), pn(w.tech)].join(' ').toLowerCase().includes(q));
}
// Repair tag reminder: the crew member writes the WO number on a repair tag at the shop and hangs it on the unit.
const tagNote = (no, unit) => `<div class="rrtag"><span>🏷️ Tag it</span><div>Write <b>${esc(no)}</b> on a repair tag at the shop and put it on <b>${esc(unit)}</b>.<div class="small">You can find this number anytime under <b>My repair requests</b> on Home.</div></div></div>`;

// Crew: the repair requests I sent, newest first, with the WO number big enough to copy onto a tag.
export function myRepairs() {
  const list = W.wos.filter(w => w.by === me() && w.src === 'report').sort((a, b) => (b.at || 0) - (a.at || 0));
  const d = dlg('🏷️ My repair requests', `<p class="small muted" style="margin:0 0 8px">Write the work order number on a repair tag at the shop and put the tag on the unit.</p>
    <div class="polist">${list.map(w => { const a = assetById(w.assetId); return `<button type="button" class="poitem myrr" data-wo="${w.id}"><div class="myrrno">${esc(w.no)}</div>
      <div class="myrrb"><b>Unit ${esc(w.unit || '')}</b>${a ? ` <span class="small muted">${esc(assetLabel(a))}</span>` : ''}<div class="small">${esc((w.desc || w.title || '').split('\n')[0].slice(0, 90))}</div>
      <div class="small muted">${esc(day(w.at))} · ${w.where === 'field' ? 'Field repair' : 'Shop repair'}</div><div>${tag(WO_ST[w.status] || [w.status, 'grey'])}</div></div></button>`; }).join('') || '<p class="muted">You haven’t sent any repair requests yet.</p>'}</div>`, [{ label: 'Close' }]);
  W.view = myRepairs;
  $$('[data-wo]', d).forEach(b => b.onclick = () => openWO(b.dataset.wo));
}

// The crew on a work order: the Shop Foreman adds each person with their part of the job (scope). One work order per unit job:
// no more one each that then has to be merged. Each person sees it in their crew app and records their own time on it.
function teamHTML(w, open) {
  const t = teamOf(w), edit = open && isFore(), ppl = CX.people().filter(p => p.active !== false && !t.some(x => x.pid === p.id)).sort((a, b) => a.name.localeCompare(b.name));
  const hrsBy = pid => W.times.filter(x => x.woId === w.id && x.pid === pid).reduce((s, x) => s + tMs(x), 0) / 36e5;
  return `<div class="woteam"><h3 style="margin:10px 0 4px">👷 Who’s working on it</h3>
    ${t.length ? t.map((x, i) => `<div class="wotm ${x.pid === me() ? 'me' : ''}"><div class="wotmn"><b>${esc(pn(x.pid))}</b>${x.pid === me() ? ' <span class="tag blue" style="margin-left:0">You</span>' : ''} <span class="small muted">${hrsBy(x.pid) ? hrsTxt(hrsBy(x.pid)) : 'no time yet'}</span></div>
      ${edit ? `<div class="row" style="gap:6px"><input data-tms="${i}" value="${esc(x.scope || '')}" placeholder="Their part of the job (scope)" style="flex:1"><button type="button" class="btn sm danger" data-tmx="${i}" aria-label="Take ${esc(pn(x.pid))} off">✕</button></div>`
        : `<div class="small">${x.scope ? esc(x.scope) : '<span class="muted">No scope written</span>'}</div>`}</div>`).join('') : '<p class="small muted" style="margin:2px 0">Nobody assigned yet.</p>'}
    ${edit ? `<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><select id="tmP" style="flex:1;min-width:150px"><option value="">+ Add a person…</option>${ppl.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select>
      <input id="tmS" placeholder="Their part (e.g. brakes and hoses)" style="flex:2;min-width:160px"><button type="button" class="btn sm primary" id="tmAdd">Assign</button></div>
      <div class="small muted" style="margin-top:4px">They’ll see it in their crew app under <b>My work orders</b> and can start and stop their time on it.</div>` : ''}</div>`;
}
function wireTeam(d, w) {
  const t = () => teamOf(w).map(x => ({ ...x }));
  const add = $('#tmAdd', d); if (add) add.onclick = () => { const pid = $('#tmP', d).value, scope = $('#tmS', d).value.trim(); if (!pid) return toast('Pick a person', 'bad');
    const nt = [...t(), { pid, scope }]; upd(w, teamData(nt), `Assigned ${pn(pid)}${scope ? ': ' + scope : ''}`); };
  $$('[data-tmx]', d).forEach(b => b.onclick = () => { const i = +b.dataset.tmx, x = t()[i]; const nt = t().filter((_, j) => j !== i); upd(w, teamData(nt), `Took ${pn(x.pid)} off`); });
  $$('[data-tms]', d).forEach(inp => inp.onchange = () => { const nt = t(); nt[+inp.dataset.tms].scope = inp.value.trim(); upd(w, teamData(nt), `Scope for ${pn(nt[+inp.dataset.tms].pid)}: ${inp.value.trim() || '(none)'}`); });
}
// Crew app: the work orders I'm assigned to, with my part of the job and my time so far.
export function myWorkOrders() {
  const L = myWOs(), run = myRun();
  const d = dlg('🔧 My work orders', L.length ? `<div class="polist">${L.map(w => { const a = assetById(w.assetId), mine = teamOf(w).find(x => x.pid === me()) || {}, h = W.times.filter(x => x.woId === w.id && x.pid === me()).reduce((s, x) => s + tMs(x), 0) / 36e5;
      return `<button type="button" class="poitem myrr" data-wo="${w.id}"><div class="myrrno" style="border-color:#1d5fa8;color:#1d5fa8">${esc(w.no)}</div><div class="myrrb"><b>Unit ${esc(w.unit || '')}</b>${a ? ` <span class="small muted">${esc(assetLabel(a))}</span>` : ''}
        <div class="small">${esc(w.title || '')}</div>${mine.scope ? `<div class="small"><b>Your part:</b> ${esc(mine.scope)}</div>` : ''}
        <div class="small muted">${run && run.woId === w.id ? '<b style="color:#c0392b">● Your time is running</b>' : h ? 'Your time: ' + hrsTxt(h) : 'No time yet'}${w.due ? ' · target ' + esc(day(ymdMs(w.due))) : ''}</div></div></button>`; }).join('')}</div>`
    : '<p class="muted">Nothing assigned to you right now. The Shop Foreman assigns work orders.</p>', [{ label: 'Close' }]);
  W.view = myWorkOrders;
  $$('[data-wo]', d).forEach(b => b.onclick = () => openWO(b.dataset.wo));
}
export function crewList() {
  if (!canShop()) W.filter = 'all';
  const list = canShop() ? filtered() : W.wos.filter(w => w.by === me());
  const d = dlg(canShop() ? 'Work orders' : 'My reports', `${canShop() ? `<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px">${FILT.map(([k, l]) => `<button class="btn sm ${W.filter === k ? 'primary' : ''}" data-wf="${k}" type="button">${esc(l)}</button>`).join('')}${catSelect('wlCat', W.acat)}</div>
    <div class="two"><button class="btn full" id="wlIns" type="button">🔍 Maintenance inspections</button>${isFore() ? '<button class="btn full primary" id="wlNew" type="button">+ New work order</button>' : '<span></span>'}</div>${isFore() ? '' : '<p class="small muted" style="margin:6px 0 0">The Shop Foreman starts work orders and assigns them. For something broken, send a 🛠️ Repair request from Home.</p>'}` : ''}<div class="polist" style="margin-top:8px">${list.map(rowHTML).join('') || '<p class="muted">None.</p>'}</div>`, [{ label: 'Close' }]);
  W.view = crewList;
  $$('[data-wf]', d).forEach(b => b.onclick = () => { W.filter = b.dataset.wf; crewList(); });
  if ($('#wlCat', d)) $('#wlCat', d).onchange = e => { W.acat = e.target.value; crewList(); };
  if ($('#wlNew')) $('#wlNew').onclick = () => newWOForm();
  if ($('#wlIns')) $('#wlIns').onclick = () => crewInsp();
  $$('[data-wo]', d).forEach(b => b.onclick = () => openWO(b.dataset.wo));
}

// Office: Work orders tab.
export function woTab(p) {
  const open = W.wos.filter(isOpen), due = serviceDue(), today = ymd(new Date()), dayKey = W.preDay || today, pre = W.pre.filter(x => x.day === dayKey), shop = canShop();
  const rows = filtered();
  p.innerHTML = `<div class="row" style="justify-content:space-between"><h2 style="margin:0">Work orders</h2><div class="row" style="gap:6px">
      ${isOwner(mePerson()) || canCheck() ? `<button class="btn" id="woRateB" type="button">💲 Shop rate: ${money2(W.rate || SHOP_RATE)}/hr</button>` : ''}<button class="btn" id="woRpt" type="button">🖨 Report</button>${shop ? '<button class="btn" id="woPre" type="button">Pre-use inspection</button><button class="btn" id="woRep" type="button">Repair request</button><button class="btn primary" id="woNew" type="button">+ New work order</button>' : ''}</div></div>
    <div class="astiles">${[['open', open.length, 'Open'], ['urgent', open.filter(w => w.pri === 'urgent').length, 'Urgent'], ['parts', open.filter(w => w.status === 'parts').length, 'Waiting for parts'], ['done', W.wos.filter(w => w.status === 'done').length, 'To check'],
      ['', due.filter(x => !x.wo).length, 'Service due (no WO yet)'], ['', W.pre.filter(x => x.day === today).length, 'Pre-use today']].map(([k, n, l]) => `<button type="button" class="astile ${k && W.filter === k ? 'on' : ''}" ${k ? `data-wf="${k}"` : 'disabled'}><b>${n}</b><span>${esc(l)}</span></button>`).join('')}</div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:8px 0">${FILT.map(([k, l]) => `<button class="btn sm ${W.filter === k ? 'primary' : ''}" data-wf="${k}" type="button">${esc(l)}</button>`).join('')}
      ${catSelect('woCat', W.acat)}<input id="woQ" placeholder="Search WO #, unit, problem, person" value="${esc(W.q)}" style="flex:1 1 200px;width:auto"></div>
    ${workingNowCard()}<div class="card" style="padding:8px"><div class="polist" id="woRows">${rows.map(rowHTML).join('') || '<p class="muted">None.</p>'}</div></div>
    ${shopTimeCard()}
    <details class="card" ${due.length ? 'open' : ''}><summary><b>Scheduled maintenance: service due (${due.length})</b> <span class="small muted">from each unit’s next service date, hours or km</span></summary>
      ${due.length ? `<div class="tscroll" style="margin-top:8px"><table class="t"><thead><tr><th>Unit</th><th>Asset</th><th>Why</th><th></th></tr></thead><tbody>${due.map(({ a, why, wo }) => `<tr><td><b>${esc(a.unit)}</b></td><td>${esc(assetLabel(a))}</td><td class="small">${esc(why.join(' · '))}</td>
        <td>${wo ? `<button class="btn sm" data-wo="${wo.id}" type="button">${esc(wo.no)}</button>` : shop ? `<button class="btn sm" data-due="${a.id}" type="button">Create WO</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
        ${shop && due.some(x => !x.wo) ? `<button class="btn primary" id="woDueAll" type="button" style="margin-top:8px">Create work orders for all ${due.filter(x => !x.wo).length}</button>` : ''}` : '<p class="small muted">Nothing due in the next 14 days.</p>'}
      <p class="small muted">Closing a work order with the next service date, hours or km updates the unit, so the next one comes up here on time.</p></details>
    <details class="card" ${W.preDay ? 'open' : ''}><summary><b>Pre-use inspections</b> <span class="small muted">${esc(day(ymdMs(dayKey)))}: ${pre.length} done, ${pre.filter(x => x.fails.length || x.status !== 'Operational').length} with defects</span></summary>
      <div class="row" style="gap:6px;margin:8px 0"><input id="woPD" type="date" value="${dayKey}" style="width:auto"></div>
      ${pre.length ? `<div class="tscroll"><table class="t"><thead><tr><th>Time</th><th>Unit</th><th>By</th><th>Result</th><th>${'Meter'}</th><th></th></tr></thead><tbody>${pre.map(x => `<tr><td>${esc(t12(x.at))}</td><td><b>${esc(x.unit)}</b></td><td>${esc(pn(x.by))}</td>
        <td>${x.fails.length || x.status !== 'Operational' ? tag([x.status, x.status === 'Non Operational' ? 'red' : 'amber']) + `<div class="small">${esc(x.fails.join(', '))}${x.defects ? ' · ' + esc(x.defects) : ''}</div>` : tag(['All OK', 'green'])}</td>
        <td>${x.meter != null ? esc(x.meter + ' ' + x.meterKind) : ''}</td><td>${x.woId ? `<button class="btn sm" data-wo="${x.woId}" type="button">${esc(x.woNo || 'WO')}</button>` : ''} <button class="btn sm" data-pu="${x.id}" type="button">View</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="small muted">None that day.</p>'}</details>
    <details class="card"><summary><b>Print a blank checklist</b> <span class="small muted">to clip to a work order</span></summary><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">
      ${Object.entries(MAINT).map(([k, t]) => `<button class="btn sm" data-blank="${k}" type="button">${esc(t.name)}</button>`).join('')}<button class="btn sm" data-blankpu type="button">Pre-use inspection (all equipment)</button></div></details>`;
  $$('[data-wf]', p).forEach(b => b.onclick = () => { W.filter = b.dataset.wf; CX.draw(); });
  $$('[data-wo]', p).forEach(b => b.onclick = () => openWO(b.dataset.wo));
  $$('[data-due]', p).forEach(b => b.onclick = () => { const x = due.find(y => y.a.id === b.dataset.due); createDue([x]); });
  $$('[data-pu]', p).forEach(b => b.onclick = () => viewPreuse(b.dataset.pu));
  $$('[data-blank]', p).forEach(b => b.onclick = () => printSheet(null, b.dataset.blank));
  const bp = $('[data-blankpu]', p); if (bp) bp.onclick = () => printPreuseBlank();
  if ($('#woDueAll')) twoTap($('#woDueAll'), 'Tap again to create them', () => createDue(due.filter(x => !x.wo)));
  $('#woPD').onchange = () => { W.preDay = $('#woPD').value || null; CX.draw(); };
  $('#woCat').onchange = e => { W.acat = e.target.value; woTab(p); };
  $('#woQ').oninput = () => { W.q = $('#woQ').value; $('#woRows').innerHTML = filtered().map(rowHTML).join('') || '<p class="muted">None.</p>'; $$('[data-wo]', $('#woRows')).forEach(b => b.onclick = () => openWO(b.dataset.wo)); };
  if ($('#woNew')) $('#woNew').onclick = () => newWOForm();
  $$('[data-insp]', p).forEach(b => b.onclick = () => viewInsp(b.dataset.insp));
  if ($('#woPre')) $('#woPre').onclick = () => preuseForm();
  if ($('#woRep')) $('#woRep').onclick = () => reportForm();
  $('#woRpt').onclick = () => woReportForm();
  if ($('#woRateB')) $('#woRateB').onclick = () => rateForm(() => woTab(p));
}
function viewPreuse(id) {
  const x = W.pre.find(y => y.id === id); if (!x) return;
  dlg(`Pre-use: ${x.unit}`, `<p>${esc(day(x.at))} ${esc(t12(x.at))} · ${esc(pn(x.by))}${x.job ? ' · ' + esc(x.job) : ''}${x.meter != null ? ' · ' + esc(x.meter + ' ' + x.meterKind) : ''}</p>
    <table class="t">${x.items.map(i => `<tr><td>${esc(i.t)}</td><td>${i.ok ? '✓' : i.ok === false ? '<b style="color:#b8323a">✗ defect</b>' : '<span class="muted">not ticked</span>'}</td></tr>`).join('')}</table>${x.imported ? `<p class="small muted">From Nektar${x.nPhotos ? ` · ${x.nPhotos} defect photo${x.nPhotos > 1 ? 's' : ''} in Nektar` : ''}</p>` : ''}
    ${x.defects ? `<p><b>Defects:</b> ${esc(x.defects)}</p>` : ''}<p>Status: <b>${esc(x.status)}</b>${x.woNo ? ' · ' + esc(x.woNo) : ''}</p>`, [{ label: '🖨 Print', run: () => printInspection(x) }, ...(canCheck() || isOwner(mePerson()) ? [{ label: '✎ Edit', run: () => editPreuse(x) }] : []), ...(canCheck() || isOwner(mePerson()) ? [{ label: 'Delete for good', cls: 'danger', two: 'Tap again: deletes this inspection for good. ' + retainNote('preuse', x.day), run: async d => { try { await CX.backend.del('preuse/' + x.id); d.close(); toast('Inspection deleted'); } catch (e) { toast(errText(e), 'bad'); } } }] : []), { label: 'Close' }]);
}

// Office: fix a pre-use inspection (wrong unit, time, person, a tick, the defects). Every change is kept in edits.
function editPreuse(x) {
  const ppl = CX.people().filter(p => p.active !== false || p.id === x.by).sort((a, b) => a.name.localeCompare(b.name)), items = x.items.map(i => ({ ...i }));
  const loc = ms => { const d = new Date(ms - new Date(ms).getTimezoneOffset() * 6e4); return d.toISOString().slice(0, 16); };
  const d = dlg(`Edit pre-use: ${x.unit}`, `<label class="f">Unit</label>${unitPick('peU', x.unit)}
    <div class="two"><div><label class="f" for="peT">Date and time</label><input id="peT" type="datetime-local" value="${loc(x.at)}"></div>
      <div><label class="f" for="peB">Done by</label><select id="peB">${ppl.map(p => `<option value="${p.id}" ${p.id === x.by ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
      <div><label class="f" for="peM">${esc(x.meterKind === 'km' ? 'Odometer (km)' : 'Hours')}</label><input id="peM" type="number" inputmode="decimal" step="any" value="${x.meter ?? ''}"></div>
      <div><label class="f" for="peJ">Job / location</label><input id="peJ" value="${esc(x.job || '')}"></div></div>
    <h3>Checklist</h3><div class="pulist">${items.map((it, i) => `<div class="puitem"><span>${esc(it.t)}</span><button type="button" data-eok="${i}" class="${it.ok === true ? 'on ok' : ''}">✓</button><button type="button" data-ebad="${i}" class="${it.ok === false ? 'on bad' : ''}">✗</button></div>`).join('')}</div>
    <label class="f" for="peD">Defects</label><textarea id="peD" rows="2">${esc(x.defects || '')}</textarea>
    <label class="f" for="peS">Status</label><select id="peS">${ASTAT.map(s => `<option ${s === x.status ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
    <label class="f" for="peW">Reason for the change</label><input id="peW" placeholder="e.g. Crew picked the wrong unit">
    ${(x.edits || []).length ? `<details><summary class="small">Changes</summary>${x.edits.map(e => `<div class="small">${esc(day(e.at))} · ${esc(pn(e.by))}: ${esc(e.why)}</div>`).join('')}</details>` : ''}
    <p class="small muted">This doesn’t change any work order already made from it.</p>`,
    [{ label: 'Back', run: () => viewPreuse(x.id) }, { label: 'Save', cls: 'primary', run: async () => {
      const a = assetByUnit($('#peU').value), at = new Date($('#peT').value).getTime(), why = $('#peW').value.trim(), mv = $('#peM').value;
      if (!a) return toast('Pick the unit', 'bad'); if (!at) return toast('Check the date and time', 'bad'); if (!why) return toast('Add a reason for the change', 'bad');
      const fails = items.filter(i => i.ok === false).map(i => i.t);
      const data = { assetId: a.id, unit: a.unit, at, day: ymd(new Date(at)), by: $('#peB').value, meter: mv === '' ? null : +mv, job: $('#peJ').value.trim(), items, fails, defects: $('#peD').value.trim(), status: $('#peS').value,
        edits: [...(x.edits || []), { by: me(), at: Date.now(), why, was: { unit: x.unit, at: x.at, by: x.by, status: x.status } }] };
      try { await CX.backend.update('preuse/' + x.id, data); toast('Inspection updated'); W.pre = W.pre.map(p => p.id === x.id ? { ...p, ...data } : p); viewPreuse(x.id); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  wirePick('peU'); wireUnit('peU');
  const mark = () => { $$('[data-eok]', d).forEach(b => b.className = items[b.dataset.eok].ok === true ? 'on ok' : ''); $$('[data-ebad]', d).forEach(b => b.className = items[b.dataset.ebad].ok === false ? 'on bad' : ''); };
  $$('[data-eok]', d).forEach(b => b.onclick = () => { items[b.dataset.eok].ok = true; mark(); });
  $$('[data-ebad]', d).forEach(b => b.onclick = () => { items[b.dataset.ebad].ok = false; mark(); });
}

/* ---------- One work order ---------- */
export function openWO(id) {
  if (String(id).startsWith('insp:')) return viewInsp(String(id).slice(5));
  const w = W.wos.find(x => x.id === id); if (!w) { dlg('Work order', '<p class="muted">Loading…</p>', [{ label: 'Close' }]); W.view = () => openWO(id); return; }
  const a = assetById(w.assetId), shop = canShop() || onTeam(w), open = isOpen(w), pos = allPOs().filter(p => p.woId === w.id);
  const parts = pos.filter(p => ['approved', 'received', 'closed'].includes(p.status)).reduce((s, p) => s + (+(p.recv ? p.recv.amount : p.total) || 0), 0);
  const techs = CX.people().filter(p => p.active !== false && groupOf(W.gcfg, p).assets);
  const ck = w.check, tpl = ck && MAINT[ck.tpl], rated = ck ? Object.keys(ck.r || {}).length : 0, total = tpl ? tpl.sections.reduce((s, [, it]) => s + it.length, 0) : 0;
  const body = `${w.ready && open && w.status !== 'done' ? `<div class="banner ${isFore() ? 'warn' : 'info'} small" style="margin-bottom:8px">🔧 <b>${isFore() ? 'Ready for you to finish' : 'Sent to the Shop Foreman to finish'}</b>: work recorded by ${esc(pn(w.ready.by))} ${esc(new Date(w.ready.at).toLocaleString('en-CA', { weekday: 'short', hour: 'numeric', minute: '2-digit' }))}${w.work && w.work.astat ? ` · suggests <b>${esc(w.work.astat)}</b>` : ''}</div>` : ''}<div class="row" style="justify-content:space-between"><div><b style="font-size:1.15rem">${esc(w.no)} · ${esc(w.unit)}</b><div class="small muted">${esc(a ? assetLabel(a) : '')}${a && a.desc ? ' · ' + esc(a.desc) : ''}</div></div>
      <div>${tag(WO_ST[w.status] || [w.status, 'grey'])}${tag(PRI[w.pri] || ['', 'grey'])}</div></div>
    <p style="margin:8px 0 2px"><b>${esc(w.title || '')}</b></p>${w.desc && w.desc !== w.title ? `<p style="margin:2px 0;white-space:pre-wrap">${esc(w.desc)}</p>` : ''}
    ${w.where ? `<p style="margin:4px 0">${w.where === 'field' ? '<span class="tag red">🚧 Field repair</span>' : '<span class="tag blue">🏭 Shop repair</span>'}${w.loc ? ` <a class="btn sm" href="${esc(mapUrl(w.loc))}" target="_blank" rel="noopener">📍 Where it is</a>` : ''}${(w.notify || []).length ? ` <span class="small muted">Sent to ${esc(w.notify.map(id => pn(id).split(' ')[0]).join(', '))}</span>` : ''}</p>` : ''}
    <div class="small muted">${esc(KIND[w.kind] || '')} · ${esc(SRC[w.src] || '')} · opened by ${esc(pn(w.by))} ${esc(day(w.at))} ${esc(t12(w.at))}${w.astat ? ' · reported as ' + esc(w.astat) : ''}</div>
    ${shopTopHTML(w, shop)}
    ${w.nPhotos ? `<div class="wophotos" id="woPh">${Array.from({ length: w.nPhotos }, () => '<span class="small muted">Loading photo…</span>').join('')}</div>` : ''}
    ${(w.files || []).length ? `<div class="wofiles">${w.files.map((f, i) => `<span class="wofile"><button type="button" class="btn sm" data-wof="${i}">📄 ${esc(f.name)} <span class="small muted">${esc(day(f.at))}</span></button>${canDelAtt() ? `<button type="button" class="btn sm danger" data-wofx="${i}" aria-label="Delete ${esc(f.name)}">🗑 Delete</button>` : ''}</span>`).join('')}</div>` : ''}
    ${canShop() || CX.app !== 'crew' ? `<label class="btn sm" style="cursor:pointer;margin-top:6px">📎 Add photos of the work or a PDF<input type="file" id="woAtt" accept="image/*,application/pdf,.pdf" multiple hidden></label> <span class="small muted" id="woAttMsg"></span><div class="small muted">Photos of the work only. Receipts and invoices go on the purchase order.</div>` : ''}
    ${shop && open ? `<div class="two" style="margin-top:8px"><div><label class="f" for="woS">Status</label><select id="woS">${Object.entries(WO_ST).filter(([k]) => k === w.status || !['closed', 'done', ...(isFore() ? [] : ['cancelled'])].includes(k)).map(([k, [l]]) => `<option value="${k}" ${k === w.status ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      <div><label class="f" for="woPr">Priority</label><select id="woPr">${Object.entries(PRI).map(([k, [l]]) => `<option value="${k}" ${k === w.pri ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      <div><label class="f" for="woDue">Target date</label><input id="woDue" type="date" value="${esc(w.due || '')}"></div></div>` : `${w.due ? `<p class="small">Target ${esc(day(ymdMs(w.due)))}</p>` : ''}`}
    ${teamHTML(w, open)}
    <h3>Repairs to do</h3><div id="woR">${(w.repairs || []).map((r, i) => `<label class="chk" style="display:flex"><input type="checkbox" data-rd="${i}" ${r.done ? 'checked' : ''} ${shop && open ? '' : 'disabled'}> <span>${esc(r.t)}${r.from ? ` <span class="small muted">(${esc(r.from)})</span>` : ''}</span></label>`).join('') || '<p class="small muted">None listed.</p>'}</div>
    ${shop && open ? '<div class="row" style="gap:6px"><input id="woRn" placeholder="Add a repair" style="flex:1"><button class="btn sm" id="woRa" type="button">Add</button></div>' : ''}
    <h3>Checklist</h3>${ck ? `<p>${esc(tpl.name)}: <b>${rated} of ${total}</b> rated${rated ? ' · ' + RATINGS.map(([k]) => `${k} ${Object.values(ck.r).filter(v => v === k).length}`).join(' · ') : ''}</p>` : '<p class="small muted">No checklist on this work order.</p>'}
    <div class="row" style="gap:6px;flex-wrap:wrap">${ck && shop && open ? '<button class="btn sm primary" id="woCk" type="button">Fill out checklist</button>' : ''}${w.inspId ? `<button class="btn sm" type="button" data-insp="${esc(w.inspId)}">🔍 From ${esc(w.inspNo || 'maintenance inspection')}</button>` : ''}</div>
    <h3>Parts (purchase orders)</h3>${pos.length ? pos.map(p => `<div class="small"><button class="link" data-po="${p.id}" type="button">${esc(p.no)}</button> ${esc(p.vendor)} · $${(+(p.recv ? p.recv.amount : p.total) || 0).toFixed(2)} · ${esc(p.status)}${canClose() || canShop() && open ? ` · <button class="link small" type="button" data-pox="${p.id}">take off this WO</button>` : ''}</div>`).join('') + `<p class="small">Parts total: <b>$${parts.toFixed(2)}</b></p>` : '<p class="small muted">None.</p>'}
    ${''}
    ${woPartsHTML(w, shop && open)}
    ${shopTimeHTML(w, shop)}
    ${w.work ? `<div class="card" style="padding:10px;margin-top:10px"><b>Record of work</b> · ${esc(pn(w.work.by))} ${esc(day(w.work.at))}<div class="small">Tech hours ${esc(w.work.tech ?? '')}${w.work.meter != null ? ` · ${esc(w.work.meter)} ${a && a.cat === 'Trucks' ? 'km' : 'hrs'}` : ''} · back in service as <b>${esc(w.work.astat || '')}</b></div>
      ${w.work.notes ? `<div style="white-space:pre-wrap">${esc(w.work.notes)}</div>` : ''}${w.work.nextDate || w.work.nextHrs || w.work.nextKm ? `<div class="small">Next service: ${esc([w.work.nextDate ? day(ymdMs(w.work.nextDate)) : '', w.work.nextHrs ? w.work.nextHrs + ' hrs' : '', w.work.nextKm ? Number(w.work.nextKm).toLocaleString() + ' km' : ''].filter(Boolean).join(' · '))}</div>` : ''}</div>` : ''}
    ${w.nektar ? `<p class="small muted">From Nektar${[w.nektar.reportPhotos ? w.nektar.reportPhotos + ' report photo(s)' : '', w.nektar.repairPhotos ? w.nektar.repairPhotos + ' repair photo(s)' : '', w.nektar.invoicePhotos ? w.nektar.invoicePhotos + ' invoice photo(s)' : ''].filter(Boolean).map(x => ' · ' + x).join('')}${w.nektar.repairPhotos || w.nektar.invoicePhotos || w.nektar.reportPhotos ? ' stay in Nektar' : ''}</p>` : ''}
    ${costHTML(w)}
    ${w.checked ? `<p class="small">✓ Checked & closed by ${esc(pn(w.checked.by))} ${esc(day(w.checked.at))}${w.checked.sig ? ' · signed' : ''}</p>` : ''}
    <details><summary class="small">History</summary>${(w.log || []).slice().reverse().map(l => `<div class="small">${esc(day(l.at))} ${esc(t12(l.at))} · ${esc(pn(l.by))}: ${esc(l.what)}</div>`).join('')}</details>`;
  const btns = [];
  if (CX.app === 'crew') btns.push({ label: '‹ List', run: () => crewList() });
  if (w.src === 'report' && w.where === 'field' && open && (w.by === me() || CX.app === 'crew')) btns.push({ label: w.loc ? '📍 Send my location again' : '📍 Send my location', cls: w.loc ? '' : 'primary', run: () => sendPin(w) });
  if (w.src === 'report') btns.push({ label: '🖨 Repair request report', run: () => printRepairRequest(w) });
  btns.push({ label: 'Print', run: () => printSheet(w) });
  if (w.check) btns.push({ label: 'Print checklist', run: () => printChecklist(w) });
  if (w.inspId && W.insp.find(x => x.id === w.inspId)) btns.push({ label: `🖨 Print with ${w.inspNo || 'inspection'}`, run: () => printInsp(W.insp.find(x => x.id === w.inspId), true, w) });
  if (CX.app === 'office' && isOwner(mePerson())) btns.push({ label: 'Delete for good', cls: 'danger', two: 'Tap again: deletes this work order for good. ' + retainNote('wo'), run: async d => { try { if (!(await settleWOParts(w, 'delete', W.wos.filter(isOpen)))) return openWO(w.id); await CX.backend.del('wos/' + w.id); d.close(); toast('Work order deleted'); } catch (e) { toast(errText(e), 'bad'); } } });
  // Mechanics (shop switch or Mechanic group) work on work orders but don't cancel them: the Shop Foreman and office do.
  if (shop && open && w.status !== 'done' && isFore()) btns.push({ label: 'Cancel WO', cls: 'danger', two: 'Tap again to cancel', run: async () => { if (!(await settleWOParts(w, 'cancel', W.wos.filter(isOpen)))) return openWO(w.id); await upd(w, { status: 'cancelled' }, 'Cancelled'); } });
  if (shop && open && isFore()) btns.push({ label: w.status === 'done' ? 'Change record of work' : w.ready ? 'Check work & finish' : 'Record work & finish', cls: w.status === 'done' ? '' : 'primary', run: () => finishForm(w) });
  else if (shop && open && w.status !== 'done') btns.push({ label: w.work ? '✎ Change recorded work' : 'Record work', cls: 'primary', run: () => finishForm(w, true) });
  if (w.status === 'done' && canClose()) btns.push({ label: '✓ Check & close', cls: 'primary', run: () => closeForm(w) });
  if (w.status === 'closed' && shop && isFore()) btns.push({ label: 'Reopen', run: () => upd(w, { status: 'progress', checked: null }, 'Reopened') });
  if (CX.app !== 'crew') btns.push({ label: 'Close' });
  const d = dlg(`Work order ${w.no}`, body, btns); W.view = () => openWO(id);
  if ($('#woRate', d)) $('#woRate', d).onclick = () => rateForm(() => openWO(id));
  if ($('#woRateW', d)) $('#woRateW', d).onclick = () => dlg(`Rate for ${w.no}`, `<p class="small muted" style="margin-top:0">Labour on this work order only. Leave it blank to use the shop rate (${money2(W.rate || SHOP_RATE)}/hr).</p>
    <label class="f" for="wrR">Dollars per hour</label><input id="wrR" type="number" inputmode="decimal" min="0" step="0.01" value="${esc(w.rate ?? '')}" placeholder="${esc(W.rate || SHOP_RATE)}">`,
    [{ label: 'Back', run: () => openWO(id) }, { label: 'Save', cls: 'primary', run: async () => { const v = $('#wrR').value.trim(), r = v === '' ? null : Math.round(+v * 100) / 100; if (r != null && !(r > 0)) return toast('Enter the rate, or leave it blank', 'bad');
      await upd(w, { rate: r }, r == null ? 'Back to the shop rate' : `Rate for this work order: ${money2(r)}/hr`); } }]);
  // A PO that isn't really for this work order (e.g. a barrel of oil that went into stock): take it off, so its cost leaves the total.
  $$('[data-pox]', d).forEach(b => twoTap(b, 'Tap again to take it off', async () => { const p = pos.find(x => x.id === b.dataset.pox); if (!p) return;
    try { await CX.backend.update('pos/' + p.id, { woId: null, woNo: null, log: [...(p.log || []), { by: me(), at: Date.now(), what: `Taken off ${w.no}` }] }); await upd(w, {}, `${p.no} (${p.vendor || ''}) taken off this work order`, true); toast(`${p.no} taken off ${w.no}`); openWO(w.id); } catch (e) { toast(errText(e), 'bad'); } }));
  if (w.nPhotos) Promise.all(Array.from({ length: w.nPhotos }, (_, i) => CX.backend.get(`wophotos/${w.id}~${i + 1}`).catch(() => null))).then(ps => { const el = $('#woPh'); if (!el) return;
    el.innerHTML = ps.map((p, i) => p && p.img ? `<span class="woph"><img src="${p.img}" alt="Photo ${i + 1}"><label class="small" style="display:flex;gap:5px;align-items:center;margin:0;font-weight:600"><input type="checkbox" data-wopp="${i + 1}" ${p.noPrint ? '' : 'checked'} style="width:auto;margin:0;min-height:0"> 🖨 On report</label>${canDelAtt() ? `<button type="button" class="btn danger" data-wopx="${i + 1}" aria-label="Delete photo ${i + 1}">🗑 Delete photo</button>` : ''}</span>` : '').join('') || '<span class="small muted">No photos.</span>';
    // 🖨 On report: untick to leave a photo off the printed work order and repair request (it stays on the work order).
    $$('[data-wopp]', el).forEach(c => c.onchange = async () => { try { await CX.backend.update(`wophotos/${w.id}~${c.dataset.wopp}`, { noPrint: !c.checked }); toast(c.checked ? 'Photo will print' : 'Photo left off the report'); } catch (e) { c.checked = !c.checked; toast(errText(e), 'bad'); } });
    // Delete a photo (e.g. put on the wrong work order): two taps, then it's gone and the history says so.
    $$('[data-wopx]', el).forEach(b => twoTap(b, 'Tap again to delete', async () => { try { await CX.backend.del(`wophotos/${w.id}~${b.dataset.wopx}`); await upd(w, {}, `Deleted photo ${b.dataset.wopx}`, true); toast('Photo deleted'); openWO(w.id); } catch (e) { toast(errText(e), 'bad'); } }));
  }).catch(() => {});
  $$('[data-wofx]', d).forEach(b => twoTap(b, 'Tap again to delete', async () => { const files = [...(w.files || [])], f = files[+b.dataset.wofx]; if (!f) return;
    try { await delFile(CX.backend, f.id, f.parts).catch(() => {}); files.splice(+b.dataset.wofx, 1); await upd(w, { files }, `Deleted file ${f.name}`, true); toast('File deleted'); openWO(w.id); } catch (e) { toast(errText(e), 'bad'); } }));
  // Attachments: photos of the work go with the work order's photos; PDFs (manuals, quotes) are kept as private files. Receipts/invoices belong on the PO.
  $$('[data-wof]', d).forEach(b => b.onclick = async () => { const f = (w.files || [])[+b.dataset.wof]; if (!f) return; b.disabled = true; try { const u = await fileURL(CX.backend, f.id); openFile(u, f.name || 'File'); } catch (e) { toast(errText(e), 'bad'); } b.disabled = false; });
  const att = $('#woAtt', d); if (att) att.onchange = async () => {
    const fs = [...att.files]; att.value = ''; if (!fs.length) return; const msg = $('#woAttMsg', d);
    const imgs = fs.filter(f => /^image\//.test(f.type)), docs = fs.filter(f => !/^image\//.test(f.type));
    if (docs.some(f => f.size > 15e6)) return toast('A file is over 15 MB. Save a smaller copy and try again.', 'bad');
    try {
      let nP = w.nPhotos || 0; const files = [...(w.files || [])];
      for (const f of imgs) { if (msg) msg.textContent = 'Saving photo…'; const img = await shrinkPhoto(f, `${w.unit || ''} · ${w.no} · ${new Date().toLocaleDateString()}`); nP++; await CX.backend.set(`wophotos/${w.id}~${nP}`, { img, by: me(), at: Date.now() }); }
      for (const f of docs) { const fid = `wo-${w.id}-${Date.now().toString(36)}`; const up = await putFile(CX.backend, fid, f, p => { if (msg) msg.textContent = `Uploading ${f.name}… ${Math.round(p * 100)}%`; }); files.push({ id: fid, name: f.name || 'file.pdf', type: f.type || 'application/pdf', size: up.size, parts: up.parts, by: me(), at: Date.now() }); }
      await upd(w, { nPhotos: nP, files }, `Added ${[imgs.length ? imgs.length + ' photo' + (imgs.length > 1 ? 's' : '') : '', docs.length ? docs.length + ' file' + (docs.length > 1 ? 's' : '') : ''].filter(Boolean).join(' and ')}`);
      toast('Added to the work order');
    } catch (e) { toast(errText(e), 'bad'); if (msg) msg.textContent = ''; }
  };
  const ch = (sel, key, what) => { const el = $(sel, d); if (el) el.onchange = () => upd(w, { [key]: el.value || (key === 'tech' ? null : '') }, what(el)); };
  wireTeam(d, w);
  ch('#woS', 'status', el => 'Status: ' + WO_ST[el.value][0]); ch('#woA', 'tech', el => el.value ? 'Assigned to ' + pn(el.value) : 'Unassigned'); ch('#woPr', 'pri', el => 'Priority: ' + PRI[el.value][0]); ch('#woDue', 'due', el => 'Target date ' + (el.value || 'cleared'));
  $$('[data-rd]', d).forEach(c => c.onchange = () => { const r = (w.repairs || []).map((x, i) => i === +c.dataset.rd ? { ...x, done: c.checked } : x); upd(w, { repairs: r }, (c.checked ? 'Done: ' : 'Not done: ') + r[+c.dataset.rd].t, true); });
  const ra = $('#woRa', d); if (ra) ra.onclick = () => { const t = $('#woRn').value.trim(); if (t) upd(w, { repairs: [...(w.repairs || []), { t, done: false }] }, 'Added repair: ' + t, true); };
  const cb = $('#woCk', d); if (cb) cb.onclick = () => checklistForm(w.id);
  const ca = $('#woCkAdd', d); if (ca) ca.onclick = async () => { await upd(w, { check: { tpl: maintFor(a), r: {}, misc: [] } }, 'Checklist added', true); checklistForm(w.id); };
  const pb = $('#woPo', d); if (pb) pb.onclick = () => newPO({ unit: w.unit, woId: w.id, woNo: w.no, cat: 'Parts & repairs', notes: `For ${w.no}: ${w.title || ''}` });
  $$('[data-po]', d).forEach(b => b.onclick = () => openPO(b.dataset.po));
  $$('[data-insp]', d).forEach(b => b.onclick = () => viewInsp(b.dataset.insp));
  wireShopTime(d, w); wireWOParts(d, w, () => openWO(w.id));
}
async function upd(w, data, what, quiet) {
  try { await CX.backend.update('wos/' + w.id, { ...data, log: [...(w.log || []), { by: me(), at: Date.now(), what }] }); if (!quiet) toast(what); return true; } catch (e) { toast(errText(e), 'bad'); return false; }
}

/* ---------- Checklist (A–D per item) ---------- */
function checklistForm(id) {
  const w = W.wos.find(x => x.id === id); if (!w || !w.check) return;
  const tpl = MAINT[w.check.tpl], r = { ...(w.check.r || {}) }, misc = [...(w.check.misc || [])];
  const d = dlg(`${w.no} · ${tpl.name}`, `<p class="small">${RATINGS.map(([k, l, c]) => `<span class="tag ${c}" style="margin:2px">${k}</span> ${esc(l)}`).join(' &nbsp; ')}</p>
    <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn sm" id="ckAllC" type="button">Mark the rest C (OK)</button></div>
    ${tpl.sections.map(([sec, items], si) => `<h3 style="margin:14px 0 4px">${esc(sec)}</h3>${items.map((it, ii) => { const k = si + '.' + ii; return `<div class="ckitem"><span>${esc(it)}</span><span class="ckr">${RATINGS.map(([x, , c]) => `<button type="button" data-ck="${k}" data-v="${x}" class="${r[k] === x ? 'on ' + c : ''}">${x}</button>`).join('')}</span></div>`; }).join('')}`).join('')}
    <h3 style="margin:14px 0 4px">Other items</h3><div id="ckMisc">${misc.map((m, i) => `<div class="small">${esc(m.t)}: <b>${esc(m.v)}</b></div>`).join('')}</div>
    <div class="row" style="gap:6px"><input id="ckMt" placeholder="Other item checked" style="flex:1"><select id="ckMv" style="width:auto">${RATINGS.map(([x]) => `<option>${x}</option>`).join('')}</select><button class="btn sm" id="ckMa" type="button">Add</button></div>
    <label class="f" for="ckN">Notes</label><textarea id="ckN" rows="2">${esc(w.check.notes || '')}</textarea>`,
    [{ label: 'Back', run: () => openWO(id) }, { label: 'Save checklist', cls: 'primary', run: () => save() }]);
  $$('[data-ck]', d).forEach(b => b.onclick = () => { const k = b.dataset.ck; r[k] = r[k] === b.dataset.v ? undefined : b.dataset.v; if (!r[k]) delete r[k];
    $$(`[data-ck="${k}"]`, d).forEach(x => x.className = r[k] === x.dataset.v ? 'on ' + RATINGS.find(y => y[0] === x.dataset.v)[2] : ''); });
  $('#ckAllC').onclick = () => { tpl.sections.forEach(([, items], si) => items.forEach((_, ii) => { const k = si + '.' + ii; if (!r[k]) r[k] = 'C'; })); $$('[data-ck]', d).forEach(x => x.className = r[x.dataset.ck] === x.dataset.v ? 'on ' + RATINGS.find(y => y[0] === x.dataset.v)[2] : ''); };
  $('#ckMa').onclick = () => { const t = $('#ckMt').value.trim(); if (!t) return; misc.push({ t, v: $('#ckMv').value }); $('#ckMisc').insertAdjacentHTML('beforeend', `<div class="small">${esc(t)}: <b>${esc($('#ckMv').value)}</b></div>`); $('#ckMt').value = ''; };
  async function save() {
    const cur = W.wos.find(x => x.id === id), have = new Set((cur.repairs || []).map(x => x.t)), adds = [];
    tpl.sections.forEach(([sec, items], si) => items.forEach((it, ii) => { if (r[si + '.' + ii] === 'A' && !have.has(it)) adds.push({ t: it, done: false, from: 'checklist A' }); }));
    misc.filter(m => m.v === 'A' && !have.has(m.t)).forEach(m => adds.push({ t: m.t, done: false, from: 'checklist A' }));
    await upd(cur, { check: { ...cur.check, r, misc, notes: $('#ckN').value.trim(), by: me(), at: Date.now() }, ...(adds.length ? { repairs: [...(cur.repairs || []), ...adds] } : {}) }, `Checklist saved (${Object.keys(r).length} rated${adds.length ? `, ${adds.length} A item${adds.length > 1 ? 's' : ''} added to repairs` : ''})`);
    openWO(id);
  }
}

/* ---------- Record of work and finish ---------- */
function finishForm(w, mech = false) {
  const pw = w.work || {};
  const a = assetById(w.assetId), truck = a && a.cat === 'Trucks', left = (w.repairs || []).filter(r => !r.done);
  const other = W.wos.filter(x => x.id !== w.id && x.assetId === w.assetId && isOpen(x) && x.status !== 'done'), downOther = other.filter(x => x.astat === 'Non Operational' || x.pri === 'urgent');
  const defSt = downOther.length ? (a && a.status) || 'Non Operational' : other.length && a && a.status === 'Operating with Defects' ? 'Operating with Defects' : 'Operational';
  dlg(`Record work: ${w.no}`, `${other.length ? `<div class="banner warn small">Unit ${esc(w.unit)} still has ${other.length} other open work order${other.length > 1 ? 's' : ''}: ${other.map(x => `<b>${esc(x.no)}</b> ${esc(x.title || '')}`).join('; ')}. Only mark it Operational if it’s really safe to use.</div>` : ''}${left.length ? `<div class="banner warn small">${left.length} repair${left.length > 1 ? 's' : ''} not ticked off: ${esc(left.map(r => r.t).join(', '))}</div>` : ''}
    <div class="two"><div><label class="f" for="fwT">Tech hours</label><input id="fwT" type="number" inputmode="decimal" step="0.25" min="0" value="${pw.tech != null ? pw.tech : (h => h ? (Math.round(h * 4) / 4) : '')(woHrs(w.id))}"></div>
      <div><label class="f" for="fwM">${truck ? 'Odometer (km)' : 'Hours'} now</label><input id="fwM" type="number" inputmode="decimal" step="any" value="${esc(pw.meter ?? (truck ? a.odo : a && a.hours) ?? '')}"></div></div>
    <label class="f" for="fwN">What was done</label><textarea id="fwN" rows="3">${esc(pw.notes || '')}</textarea>
    <label class="f">Photos of the work (up to 5)</label><div class="small muted">Photos of the work only. Receipts and invoices go on the purchase order.</div><input id="fwP" type="file" accept="image/*" capture="environment" multiple>
    <label class="f" for="fwS">${mech ? 'Should it go back in service as' : 'Back in service as'}</label><select id="fwS">${ASTAT.map(s => `<option ${s === (pw.astat || defSt) ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
    <h3>Next service due</h3><div class="two"><div><label class="f" for="fwD">Date</label><input id="fwD" type="date" value="${esc(pw.nextDate || '')}"></div><div><label class="f" for="fwH">${truck ? 'At km' : 'At hours'}</label><input id="fwH" type="number" inputmode="decimal" step="any" value="${esc(pw[truck ? 'nextKm' : 'nextHrs'] ?? '')}"></div></div>
    ${mech ? '<p class="small muted">Saving keeps your work on the work order. The Shop Foreman finishes it: he sets the unit’s status and marks it done, then it’s checked and closed. Tap <b>Send to the Shop Foreman</b> when you’re done working on it.</p>' : `<p class="small muted">The unit’s status changes right away when you save, so Operations can see it’s back. Its ${truck ? 'odometer' : 'hours'} and next service update too. The office then checks the work order and closes it.</p>`}`,
    [{ label: 'Back', run: () => openWO(w.id) }, ...(mech ? [{ label: 'Save', run: () => mechSave(w, false) }, { label: 'Save & send to the Shop Foreman', cls: 'primary', run: () => mechSave(w, true) }] : []), ...(mech ? [] : [{ label: 'Save & mark done', cls: 'primary', run: async () => {
      const tech = $('#fwT').value, m = $('#fwM').value, notes = $('#fwN').value.trim(), astat = $('#fwS').value, nd = $('#fwD').value, nh = $('#fwH').value;
      if (!notes) return toast('Say what was done', 'bad');
      try {
        const photos = $('#fwP').files.length ? await photosFrom($('#fwP'), w.no, 5) : [];
        for (let i = 0; i < photos.length; i++) await CX.backend.set(`wophotos/${w.id}~${(w.nPhotos || 0) + i + 1}`, { img: photos[i], by: me(), at: Date.now() });
        const work = { by: me(), at: Date.now(), tech: tech === '' ? null : +tech, meter: m === '' ? null : +m, notes, astat, nextDate: nd, [truck ? 'nextKm' : 'nextHrs']: nh === '' ? null : +nh };
        await upd(w, { status: 'done', work, ready: null, nPhotos: (w.nPhotos || 0) + photos.length }, 'Work recorded, marked done');
        if (a) {
          const ch = { status: astat }; if (m !== '') ch[truck ? 'odo' : 'hours'] = +m;
          if (nd) ch.svcNext = nd; if (nh !== '') ch[truck ? 'svcNextKm' : 'svcNextHrs'] = +nh; if (w.kind === 'scheduled' || nd || nh !== '') ch.svcDate = ymd(new Date());
          await CX.backend.update('assets/' + a.id, { ...ch, log: [...(a.log || []), { by: me(), at: Date.now(), what: `${w.no} done: ${astat}${notes ? ' · ' + notes.slice(0, 80) : ''}` }] });
        }
        openWO(w.id);
      } catch (e) { toast(errText(e), 'bad'); }
    } }])]);
  // Mechanic's save: the same fields go on the work order (status In progress), nothing changes on the unit.
  async function mechSave(w, send) {
    const tech = $('#fwT').value, m = $('#fwM').value, notes = $('#fwN').value.trim(), astat = $('#fwS').value, nd = $('#fwD').value, nh = $('#fwH').value;
    if (!notes) return toast('Say what was done', 'bad');
    try {
      const photos = $('#fwP').files.length ? await photosFrom($('#fwP'), w.no, 5) : [];
      for (let i = 0; i < photos.length; i++) await CX.backend.set(`wophotos/${w.id}~${(w.nPhotos || 0) + i + 1}`, { img: photos[i], by: me(), at: Date.now() });
      const work = { by: me(), at: Date.now(), tech: tech === '' ? null : +tech, meter: m === '' ? null : +m, notes, astat, nextDate: nd, [truck ? 'nextKm' : 'nextHrs']: nh === '' ? null : +nh };
      await upd(w, { status: w.status === 'new' ? 'progress' : w.status, work, nPhotos: (w.nPhotos || 0) + photos.length, ...(send ? { ready: { by: me(), at: Date.now() } } : {}) }, send ? 'Work recorded, sent to the Shop Foreman to finish' : 'Work recorded (not finished)');
      toast(send ? 'Sent to the Shop Foreman' : 'Saved'); openWO(w.id);
    } catch (e) { toast(errText(e), 'bad'); }
  }
}

/* ---------- Printing ---------- */
const printWin = (title, html, opt) => printDoc(title, `<section class="pg">${html}</section>`, opt);
const head = (t, sub) => header(t, sub);
// Printed maintenance checklist: sections in two columns, a box for each rating (A B C D) to tick by hand, or filled in when done in the app.
function checklistHTML(tplKey, ck, cols = 2, title = true) {
  const tpl = MAINT[tplKey], r = (ck && ck.r) || {}, misc = (ck && ck.misc) || [];
  const boxes = v => `<span class="ckb">${RATINGS.map(([k]) => `<span class="bx ${v === k ? 'on' : ''}">${v === k ? k : ''}</span>`).join('')}</span>`;
  const hd = t => `<div class="ckhead"><b>${esc(t)}</b><span class="ckb">${RATINGS.map(([k]) => `<span class="bxh">${k}</span>`).join('')}</span></div>`;
  const secs = [...tpl.sections.map(([sec, items], si) => ({ n: items.length, h: `<div class="cksec">${hd(sec)}${items.map((it, ii) => `<div class="ckrow"><span>${esc(it)}</span>${boxes(r[si + '.' + ii])}</div>`).join('')}</div>` })),
    { n: 4, h: `<div class="cksec">${hd('Other items')}${[...misc, ...Array(Math.max(0, 4 - misc.length)).fill(null)].map(m => `<div class="ckrow"><span>${m ? esc(m.t) : '<span class="wline"></span>'}</span>${boxes(m && m.v)}</div>`).join('')}</div>` }];
  // Split the sections, in order, into columns of about the same height (so there are no big gaps).
  const tot = secs.reduce((x, c) => x + c.n + 1.5, 0), out = Array.from({ length: cols }, () => []); let ci = 0, acc = 0;
  secs.forEach(c => { const w2 = c.n + 1.5; if (ci < cols - 1 && acc > 0 && acc + w2 / 2 > tot / cols * (ci + 1)) ci++; out[ci].push(c.h); acc += w2; });
  return `${title ? `<h2>${esc(tpl.name)}</h2>` : ''}
    <div class="cklegend">${RATINGS.map(([k, l]) => `<span><span class="bx on">${k}</span> ${esc(l)}</span>`).join('')}</div>
    <div class="ckcols" style="grid-template-columns:repeat(${cols},1fr)">${out.map(c => `<div>${c.join('')}</div>`).join('')}</div>
    ${ck && ck.notes ? `<p><b>Checklist notes:</b> ${esc(ck.notes)}</p>` : ''}`;
}
// A work order with its checklist (filled in, or blank to fill by hand), or a blank checklist on its own.
export function printSheet(w, blankTpl) {
  if (!w) {
    const tpl = MAINT[blankTpl];
    return printWin(tpl.name, head(tpl.name, 'Fill in by hand, or do it in the app: Work order → Fill out checklist')
      + formTable([['Work order #', ''], ['Unit #', ''], ['Date of inspection', ''], ['Inspected by', ''], ['Hours', ''], ['Odometer', ''], ['Serial / VIN', ''], ['Target date for repairs', '']])
      + `<div class="ckc">${checklistHTML(blankTpl, null, 3, false)}</div>` + `<h2>Notes</h2><div class="line"></div><div class="line"></div><div class="line"></div>`
      + formTable([['Back in service date', ''], ['Operational status', ''], ['Mechanic', ''], ['Signature', '']]));
  }
  printWO(w);
}
// The printed work order, with the photos ticked "On report" (two across, after the work done).
async function printWO(w) {
  const win = docWin(w.no); if (win && w.nPhotos) win.document.write('<p style="font:14px sans-serif;padding:20px">Getting the photos ready…</p>');
  const ps = w.nPhotos ? await Promise.all(Array.from({ length: w.nPhotos }, (_, i) => CX.backend.get(`wophotos/${w.id}~${i + 1}`).catch(() => null))) : [];
  const imgs = ps.filter(p => p && p.img && !p.noPrint);
  const ph = imgs.length ? `<h2>Photos (${imgs.length})</h2><div class="rrph">${imgs.map((p, i) => `<figure><img src="${p.img}" alt="Photo ${i + 1}"><figcaption>Photo ${i + 1}</figcaption></figure>`).join('')}</div>
    <style>.rrph{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:6px}.rrph figure{margin:0;break-inside:avoid}.rrph img{width:100%;max-height:300px;object-fit:contain;border:1px solid #c9d3cb;border-radius:4px}.rrph figcaption{font-size:10px;color:#555}</style>` : '';
  printWin(w.no, woSheetHTML(w) + ph, win ? { win } : undefined);
}
// One work order on its own page(s): problem, repairs, parts, record of work, checklist (blank boxes if not done yet when blankCk), sign-off.
export function woSheetHTML(w, blankCk = false) {
  const a = assetById(w.assetId), pos = allPOs().filter(p => p.woId === w.id), tplKey = (w.check && w.check.tpl) || maintFor(a), truck = a && a.cat === 'Trucks';
  const stc = { new: 'amber', progress: 'blue', parts: 'amber', done: 'green', closed: 'grey', cancelled: 'grey' }[w.status] || 'grey', pc = { urgent: 'red', high: 'amber' }[w.pri] || 'grey';
  const tl = W.times.filter(t => t.woId === w.id).sort((x, y) => x.startMs - y.startMs), reps = w.repairs || [];
  const insp = w.inspId ? W.insp.find(x => x.id === w.inspId) : null;
  return head(`Work order ${w.no}`, `${esc(KIND[w.kind] || 'Work order')} · ${esc(SRC[w.src] || '')}${w.inspNo ? ' · from inspection ' + esc(w.inspNo) : ''}`)
    + `<div class="sumbar"><div><span>Unit</span><b>${esc(w.unit || '')}</b><div class="muted">${esc(a ? assetLabel(a) : '')}</div></div>
      <div><span>Status</span><span class="pill ${stc}">${esc((WO_ST[w.status] || [w.status])[0])}</span></div>
      <div><span>Priority</span><span class="pill ${pc}">${esc((PRI[w.pri] || ['Normal'])[0])}</span></div>
      <div><span>Opened</span><b style="font-size:12px">${esc(day(w.at))}</b><div class="muted">by ${esc(pn(w.by))}</div></div></div>
    <div class="info"><div><span>Assigned to</span>${esc(w.tech ? pn(w.tech) : '–')}</div><div><span>Target date</span>${esc(w.due ? day(ymdMs(w.due)) : '–')}</div><div><span>${truck ? 'Odometer' : 'Hours'}</span>${esc((a && (truck ? (a.odo ?? a.meter) : (a.hours ?? a.meter))) ?? '–')}</div>
      <div><span>Serial / VIN</span>${esc(a && a.vin || '–')}</div><div><span>Where</span>${esc(w.where === 'field' ? 'Field repair' : w.where === 'shop' ? 'Shop repair' : '–')}</div></div>
    <h2>Problem</h2><p style="margin:4px 0"><b>${esc(w.title || '')}</b></p>${w.desc && w.desc !== w.title ? `<p class="pre" style="margin:2px 0">${esc(w.desc)}</p>` : ''}
    <h2>Repairs</h2><table><tbody>${[...reps, ...Array(Math.max(0, (reps.length ? 1 : 3))).fill(null)].map(r => `<tr><td class="r">${r && r.done ? '✓' : '☐'}</td><td>${r ? esc(r.t) + (r.from ? ` <span class="muted">(${esc(r.from)})</span>` : '') : '&nbsp;'}</td></tr>`).join('')}</tbody></table>
    ${pos.length ? `<h2>Parts ordered</h2><table><thead><tr><th>PO #</th><th>Vendor</th><th>Items</th><th class="n">Amount</th></tr></thead><tbody>${pos.map(p => `<tr><td>${esc(p.no)}</td><td>${esc(p.vendor)}</td><td>${esc((p.lines || []).map(l => l.qty + ' × ' + l.desc).join('; '))}</td><td class="n">$${(+(p.recv ? p.recv.amount : p.total) || 0).toFixed(2)}</td></tr>`).join('')}</tbody></table>` : ''}
    ${woPartsPrint(w)}
    ${tl.length ? `<h2>Shop time</h2><table><thead><tr><th>Who</th><th>Day</th><th>Start – stop</th><th class="n">Hours</th><th>What was done</th></tr></thead><tbody>${tl.map(t => `<tr><td>${esc(pn(t.pid))}</td><td>${esc(day(t.startMs))}</td><td>${esc(t12(t.startMs))} – ${t.endMs ? esc(t12(t.endMs)) : 'running'}</td><td class="n">${(tMs(t) / 36e5).toFixed(2)}</td><td>${esc(t.note || '')}</td></tr>`).join('')}
      <tr><th colspan="3">Total</th><th class="n">${(tl.reduce((x, t) => x + tMs(t), 0) / 36e5).toFixed(2)}</th><th></th></tr></tbody></table>` : ''}
    <h2>Record of work</h2>${w.work ? `<p class="pre" style="margin:4px 0">${esc(w.work.notes || '')}</p><div class="info"><div><span>Tech hours</span>${esc(w.work.tech ?? '–')}</div><div><span>${truck ? 'Km' : 'Hours'} at finish</span>${esc(w.work.meter ?? '–')}</div><div><span>Back in service as</span>${esc(w.work.astat || '')}</div>
        <div><span>Finished</span>${esc(day(w.work.at))}</div><div><span>Next service</span>${esc(w.work.nextDate ? day(ymdMs(w.work.nextDate)) : '–')}</div><div><span>Next at</span>${esc(w.work.nextHrs ?? w.work.nextKm ?? '–')}</div></div>`
      : '<div class="line"></div><div class="line"></div>' + formTable([['Tech hours', ''], ['Hours / km', ''], ['Back in service as', ''], ['Next service', '']])}
    ${(w.files || []).length ? `<p style="margin:6px 0"><b>Attached files:</b> ${w.files.map(f => esc(f.name)).join(', ')}</p>` : ''}
    ${insp ? `<h2>From maintenance inspection ${esc(inspNoOf(insp))}</h2><p style="margin:4px 0">${esc(day(insp.at))} by ${esc(pn(insp.by))}. Items rated A or B: ${inspItems(insp).filter(i => i.v === 'A' || i.v === 'B').map(i => `<b>${i.v}</b> ${esc(i.t)}`).join(' · ') || 'none'}.</p>` : ''}
    ${(c => `<h2>Work order total</h2><table><tbody><tr><td>Labour: ${c.hrs.toFixed(2)} hrs × ${c.rate ? money2(c.rate) + '/hr' : '(no shop rate set)'}</td><td class="n">${c.labour != null ? money2(c.labour) : '–'}</td></tr>
      <tr><td>Parts from stock</td><td class="n">${money2(c.stock)}</td></tr><tr><td>Parts on purchase orders</td><td class="n">${money2(c.po)}</td></tr><tr><th>Total</th><th class="n">${money2(c.total)}</th></tr></tbody></table>`)(woCost(w))}
    ${w.check ? `<div class="ckc">${checklistHTML(tplKey, w.check, 3)}</div>` : ''}
    ${signOffHTML(w)}`;
}
function printPreuseBlank() {
  printWin('Pre-use inspection', head('Pre-use inspection', 'Fill in by hand, or do it in the crew app') + formTable([['Unit #', ''], ['Date', ''], ['Operator', ''], ['Job / location', ''], ['Hours', ''], ['Odometer', '']]) + `
    <p>✓ = checked and OK &nbsp; ✗ = defect (describe below)</p><div class="cols">${Object.values(PREUSE).map(([n, items]) => `<table><thead><tr><th>${esc(n)}</th><th class="r">✓</th><th class="r">✗</th></tr></thead><tbody>${items.map(i => `<tr><td>${esc(i)}</td><td class="r"></td><td class="r"></td></tr>`).join('')}</tbody></table>`).join('')}</div>
    <h2>Defects</h2><div class="line"></div><div class="line"></div>` + formTable([['Operational status', ''], ['Signature', '']]));
}

/* ---------- Office: Fleet & Shop → Pre-use inspections (last 45 days) ---------- */
export function preTab(p) {
  const rows = W.pre;
  p.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><h2 style="margin:0">Pre-use inspections</h2><p class="small muted" style="margin:2px 0 0">Done on the HL crew app (🔧 button) before each unit is used. Defects open a work order by themselves. Last 45 days; older ones are in Reports.</p></div>
      <div class="row" style="gap:6px"><button class="btn" type="button" id="ptRpt">🖨 Reports</button><button class="btn primary" type="button" id="ptNew">+ Pre-use inspection</button></div></div>
    ${rows.length ? `<div class="tscroll" style="margin-top:10px"><table class="t"><thead><tr><th>When</th><th>Unit</th><th>Checklist</th><th>By</th><th>Result</th><th>Work order</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td style="white-space:nowrap">${esc(new Date(r.at).toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))}</td><td><b>${esc(r.unit || '')}</b></td><td>${esc((PREUSE[r.kind] || [r.kind])[0] || '')} <button class="link small" type="button" data-ptp="${r.id}">🖨</button></td><td>${esc(pn(r.by))}</td>
        <td>${(r.fails || []).length ? `<span class="tag red">⚠️ ${r.fails.length} defect${r.fails.length === 1 ? '' : 's'}</span> <span class="small">${esc(r.fails.join(', '))}</span>` : r.status && r.status !== 'Operational' ? `<span class="tag amber">${esc(r.status)}</span>` : '<span class="tag green">✓ OK</span>'}</td>
        <td>${r.woId ? `<button class="link" type="button" data-ptwo="${r.woId}">WO ${esc(String(r.woNo || ''))}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted small">No pre-use inspections in the last 45 days.</p>'}</div>`;
  $('#ptNew', p).onclick = () => preuseForm();
  $('#ptRpt', p).onclick = () => preReportForm();
  $$('[data-ptp]', p).forEach(b => b.onclick = () => { const r = W.pre.find(x => x.id === b.dataset.ptp); if (r) printInspection(r); });
  $$('[data-ptwo]', p).forEach(b => b.onclick = () => openWO(b.dataset.ptwo));
}

// The maintenance checklist on its own (filled in), with the unit and who did it.
export function printChecklist(w) {
  const a = assetById(w.assetId), tplKey = (w.check && w.check.tpl) || maintFor(a), ck = w.check || {}, rated = Object.values(ck.r || {});
  printWin(`${MAINT[tplKey].name} – ${w.unit}`, head(MAINT[tplKey].name, `${esc(w.unit)} · ${esc(a ? assetLabel(a) : '')} · Work order ${esc(w.no)}`)
    + formTable([['Date', esc(day(ck.at || (w.work && w.work.at) || w.at))], ['Inspected by', esc(pn(ck.by || w.tech || (w.work && w.work.by) || ''))], [a && a.cat === 'Trucks' ? 'Odometer' : 'Hours', esc((w.work && w.work.meter) ?? (a && (a.cat === 'Trucks' ? a.odo : a.hours)) ?? '')],
        ['Serial / VIN', esc(a && a.vin || '')], ['Result', RATINGS.map(([k]) => `${k} ${rated.filter(v => v === k).length}`).join(' · ')]])
    + checklistHTML(tplKey, ck)
    + formTable([['Mechanic', esc(pn(ck.by || w.tech || ''))], ['Back in service', esc(w.work ? day(w.work.at) : '')]]) + signOffHTML(w));
}
const poCost = p => +(p.recv ? p.recv.amount : p.total) || 0;
// Compact summary of one work order, for reports and an asset's history.
export function woBlockHTML(w) {
  const pos = allPOs().filter(p => p.woId === w.id), ck = w.check, rated = ck ? Object.values(ck.r || {}) : [];
  return `<div style="border-bottom:1px solid #dde3e8;padding:6px 0;break-inside:avoid"><b>${esc(w.no)}</b> · ${esc(day(w.at))} · <b>${esc(w.title || KIND[w.kind] || 'Work order')}</b> <span class="muted">· ${esc(KIND[w.kind] || '')} · ${esc((WO_ST[w.status] || [w.status])[0])}</span>
    ${w.desc ? `<div class="pre">${esc(w.desc)}</div>` : ''}
    ${(w.repairs || []).length ? `<div>Repairs: ${w.repairs.map(r => `${r.done ? '✓' : '☐'} ${esc(r.t)}`).join(' · ')}</div>` : ''}
    ${w.work ? `<div><b>Work done</b> ${esc(day(w.work.at))}${w.work.by ? ' by ' + esc(pn(w.work.by)) : ''}${w.work.tech != null ? ` · ${esc(w.work.tech)} tech hrs` : ''}${w.work.meter != null ? ` · at ${esc(w.work.meter)}` : ''}${w.work.notes ? `: <span class="pre">${esc(w.work.notes)}</span>` : ''}</div>` : ''}
    ${ck ? `<div>Checklist (${esc(MAINT[ck.tpl] ? MAINT[ck.tpl].name : '')}): ${RATINGS.map(([k]) => `${k} ${rated.filter(v => v === k).length}`).join(' · ')}</div>` : ''}
    ${pos.length ? `<div>Parts: ${pos.map(p => `${esc(p.no)} ${esc(p.vendor || '')} $${poCost(p).toFixed(2)}`).join('; ')}</div>` : ''}${w.nektar ? '<div class="muted">From Nektar</div>' : ''}</div>`;
}
// Work order report for a period: list (and optionally each work order in full), with totals.
export function woReportForm() {
  const t = new Date(), k = d => ymd(d), m0 = new Date(t.getFullYear(), t.getMonth(), 1);
  const d = dlg('Work order report', `<div class="two"><div><label class="f" for="wrP">Period</label><select id="wrP"><option value="m">This month</option><option value="m3">Last 3 months</option><option value="y" selected>Year to date</option><option value="12">Last 12 months</option><option value="c">Pick dates</option></select></div>
      <div><label class="f" for="wrS">Which</label><select id="wrS"><option value="">All</option><option value="open">Open</option><option value="done">Done or closed</option></select></div></div>
    <div class="two" id="wrC" hidden><div><label class="f" for="wrF">From</label><input type="date" id="wrF" value="${k(m0)}"></div><div><label class="f" for="wrT">To</label><input type="date" id="wrT" value="${k(t)}"></div></div>
    <div class="two"><div><label class="f" for="wrK">Category</label><select id="wrK"><option value="">All categories</option>${CATS.map(c => `<option>${esc(c)}</option>`).join('')}</select></div><div><label class="f" for="wrU">Unit (optional)</label><input id="wrU" placeholder="e.g. HV-011"></div></div>
    <label class="chk"><input type="checkbox" id="wrD"> Include each work order in full (problem, repairs, work done, checklist, parts)</label>
    <p class="small muted">Covers work orders opened in the last 13 months.</p>`,
    [{ label: 'Cancel' }, { label: 'Print', cls: 'primary', run: dd => {
      const p = $('#wrP').value, from = p === 'm' ? k(m0) : p === 'm3' ? k(new Date(t.getFullYear(), t.getMonth() - 2, 1)) : p === 'y' ? `${t.getFullYear()}-01-01` : p === '12' ? k(new Date(t.getFullYear() - 1, t.getMonth(), t.getDate() + 1)) : $('#wrF').value, to = p === 'c' ? $('#wrT').value : k(t);
      const st = $('#wrS').value, cat = $('#wrK').value, u = $('#wrU').value.trim().toUpperCase();
      const ws = W.wos.filter(w => w.status !== 'cancelled').filter(w => { const dk = ymd(new Date(w.at)); return dk >= from && dk <= to; }).filter(w => !st || (st === 'open' ? isOpen(w) : !isOpen(w)))
        .filter(w => !cat || (assetById(w.assetId) || {}).cat === cat).filter(w => !u || (w.unit || '').toUpperCase() === u).sort((a, b) => a.at - b.at);
      const parts = w => allPOs().filter(x => x.woId === w.id).reduce((s2, x) => s2 + poCost(x), 0), hrs = w => +(w.work && w.work.tech) || 0;
      const sub = `${esc(day(ymdMs(from)))} to ${esc(day(ymdMs(to)))}${cat ? ' · ' + esc(cat) : ''}${u ? ' · ' + esc(u) : ''}${st ? ' · ' + (st === 'open' ? 'open' : 'done / closed') : ''} · ${ws.length} work orders`;
      printWin('Work order report', head('WORK ORDER REPORT', sub) + `<table class="tight"><thead><tr><th>WO #</th><th>Opened</th><th>Unit</th><th>Asset</th><th>Problem</th><th>Kind</th><th>Status</th><th>Tech</th><th class="n">Tech hrs</th><th class="n">Parts</th><th>Finished</th></tr></thead><tbody>
        ${ws.map(w => { const a = assetById(w.assetId); return `<tr><td>${esc(w.no)}</td><td>${esc(day(w.at))}</td><td><b>${esc(w.unit || '')}</b></td><td>${esc(a ? assetLabel(a) : '')}</td><td>${esc(w.title || '')}</td><td>${esc(KIND[w.kind] || '')}</td><td>${esc((WO_ST[w.status] || [w.status])[0])}</td><td>${esc(w.tech ? pn(w.tech) : (w.work && w.work.by ? pn(w.work.by) : ''))}</td><td class="n">${hrs(w) || ''}</td><td class="n">${parts(w) ? '$' + parts(w).toFixed(2) : ''}</td><td>${esc(w.work ? day(w.work.at) : '')}</td></tr>`; }).join('') || '<tr><td colspan="11" class="muted">None.</td></tr>'}
        <tr><th colspan="8">Totals</th><th class="n">${ws.reduce((s2, w) => s2 + hrs(w), 0).toFixed(1)}</th><th class="n">$${ws.reduce((s2, w) => s2 + parts(w), 0).toFixed(2)}</th><th></th></tr></tbody></table>
        ${$('#wrD').checked && ws.length ? '<h2>Work orders in full</h2>' + ws.map(woBlockHTML).join('') : ''}`);
      dd.close();
    } }]);
  $('#wrP', d).onchange = () => { $('#wrC', d).hidden = $('#wrP', d).value !== 'c'; };
}

/* ---------- Pre-trip (pre-use) reports ---------- */
const who = by => (CX.pname && CX.pname(by)) || by || '';
const preDefects = r => (r.fails || []).length ? r.fails : (r.defects && !/^(none|n\/?a|no|nil|-)$/i.test(r.defects.trim()) && r.status && r.status !== 'Operational' ? [r.defects] : []);
const tplName = r => (PREUSE[r.kind] || [r.kind || 'Pre-use'])[0];
const woOf = r => r.woId ? W.wos.find(w => w.id === r.woId) : null;
const dLong = k => k ? new Date(ymdMs(k)).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : '';
export function preSheetHTML(r) {
  const a = assetById(r.assetId), w = woOf(r), def = preDefects(r), items = r.items || [], bad = items.filter(i => i.ok === false), st = r.status || 'Operational';
  const stc = st === 'Operational' ? 'green' : st === 'Non Operational' ? 'red' : 'amber', half = Math.ceil(items.length / 2);
  const col = L => `<div class="cksec">${L.map(i => `<div class="ckrow"><span>${esc(i.t)}</span><span class="pmk ${i.ok === true ? 'ok' : i.ok === false ? 'no' : ''}">${i.ok === true ? '✓' : i.ok === false ? '✗' : '–'}</span></div>`).join('')}</div>`;
  return `<section class="pg page">${head('Pre-use inspection', `${esc(tplName(r))} · ${esc(dLong(r.day))}${r.imported ? '' : ' · ' + esc(t12(r.at))}`)}
    <div class="sumbar"><div><span>Unit</span><b>${esc(r.unit || '')}</b><div class="muted">${esc(a ? assetLabel(a) : '')}</div></div>
      <div><span>Result</span><span class="pill ${def.length ? 'red' : 'green'}">${def.length ? `${Math.max(bad.length, 1)} defect${Math.max(bad.length, 1) > 1 ? 's' : ''}` : 'All OK'}</span></div>
      <div><span>Can it be used?</span><span class="pill ${stc}">${esc(st)}</span></div>
      <div><span>Operator</span><b style="font-size:12px">${esc(who(r.by))}</b></div></div>
    <div class="info"><div><span>${r.meterKind === 'km' ? 'Odometer' : 'Hours'}</span>${esc(r.meter ?? '–')}</div><div><span>Job / location</span>${esc(r.job || '–')}</div><div><span>Serial / VIN</span>${esc(a && a.vin || '–')}</div>
      <div><span>Plate</span>${esc(a && a.plate || '–')}</div><div><span>Work order</span>${esc(r.woNo || '–')}${w ? ' · ' + esc((WO_ST[w.status] || [w.status])[0]) : ''}</div><div><span>Items checked</span>${items.length}</div></div>
    ${def.length ? `<div class="defbox"><b>Defects found</b>${bad.length ? `<ul>${bad.map(i => `<li>${esc(i.t)}</li>`).join('')}</ul>` : ''}${r.defects ? `<p class="pre">${esc(r.defects)}</p>` : ''}</div>` : ''}
    <h2>Checklist</h2><div class="ckc"><div class="pre2">${col(items.slice(0, half))}${col(items.slice(half))}</div></div>
    ${r.imported ? '<p class="muted">Imported from Nektar.</p>' : ''}
    ${formTable([['Operator', esc(who(r.by))], ['Date', esc(dLong(r.day))], ['Reviewed by', ''], ['Signature', '']])}</section>`;
}
export function printInspection(r) { printDoc(`Pre-use ${r.unit} ${r.day}`, preSheetHTML(r)); }
async function preIn(from, to) { const rs = await CX.backend.list('preuse', [['day', '>=', from], ['day', '<=', to]]); return rs.sort((a, b) => a.at - b.at); }
export function preReportForm() {
  const t = new Date(), k = d => ymd(d), units = assetList().filter(a => a.active !== false);
  const d = dlg('Pre-use inspection reports', `<label class="f" for="prK">Report</label><select id="prK">
      <option value="sum">Summary: by unit, by operator, totals (the main COR report)</option><option value="def">Defect follow-up: each defect, its work order and days to fix</option>
      <option value="day">Daily packet: every inspection in full, one page each</option><option value="unit">Unit history: one unit, one line per inspection</option>
      <option value="late">Not inspected lately: active units with no recent pre-use</option></select>
    <div id="prRange"><div class="two"><div><label class="f" for="prP">Period</label><select id="prP"><option value="d">Today</option><option value="w">Last 7 days</option><option value="m" selected>This month</option><option value="m3">Last 3 months</option><option value="y">Year to date</option><option value="12">Last 12 months</option><option value="c">Pick dates</option></select></div>
      <div><label class="f" for="prC">Category</label><select id="prC"><option value="">All categories</option>${CATS.map(c => `<option>${esc(c)}</option>`).join('')}</select></div></div>
      <div class="two" id="prCd" hidden><div><label class="f" for="prF">From</label><input type="date" id="prF" value="${k(new Date(t.getFullYear(), t.getMonth(), 1))}"></div><div><label class="f" for="prT">To</label><input type="date" id="prT" value="${k(t)}"></div></div></div>
    <div id="prUnit" hidden><label class="f" for="prU">Unit</label><select id="prU">${units.map(a => `<option value="${a.id}">${esc(a.unit)} · ${esc(assetLabel(a))}</option>`).join('')}</select></div>
    <div id="prLate" hidden><label class="f" for="prN">No pre-use in the last</label><select id="prN"><option>7</option><option selected>14</option><option>30</option></select> days</div>
    <p class="small muted" id="prHint">A single inspection prints from the Pre-use inspections page (tap one, then Print).</p>`,
    [{ label: 'Cancel' }, { label: 'Print', cls: 'primary', run: async dd => {
      const kind = $('#prK').value, p = $('#prP').value, cat = $('#prC').value;
      const from = p === 'd' ? k(t) : p === 'w' ? k(new Date(Date.now() - 6 * DAY)) : p === 'm' ? k(new Date(t.getFullYear(), t.getMonth(), 1)) : p === 'm3' ? k(new Date(t.getFullYear(), t.getMonth() - 2, 1)) : p === 'y' ? `${t.getFullYear()}-01-01` : p === '12' ? k(new Date(t.getFullYear() - 1, t.getMonth(), t.getDate() + 1)) : $('#prF').value;
      const to = p === 'c' ? $('#prT').value : k(t), btn = $$('.df button', dd).pop(); btn.disabled = true; btn.textContent = 'Getting it ready…';
      try { await runPreReport(kind, from, to, cat, $('#prU').value, +$('#prN').value); dd.close(); } catch (e) { toast(errText(e), 'bad'); btn.disabled = false; btn.textContent = 'Print'; }
    } }]);
  const sync = () => { const v = $('#prK', d).value; $('#prRange', d).hidden = v === 'late'; $('#prUnit', d).hidden = v !== 'unit'; $('#prLate', d).hidden = v !== 'late'; $('#prCd', d).hidden = $('#prP', d).value !== 'c'; $('#prC', d).disabled = v === 'unit'; };
  $('#prK', d).onchange = sync; $('#prP', d).onchange = sync; sync();
}
async function runPreReport(kind, from, to, cat, unitId, days) {
  const inCat = r => !cat || ((assetById(r.assetId) || {}).cat === cat), range = `${esc(dLong(from))}${from !== to ? ' to ' + esc(dLong(to)) : ''}${cat ? ' · ' + esc(cat) : ''}`;
  const pg = (t, sub, body, opt) => printDoc(t, `<section class="pg tight">${head(t, sub)}${body}</section>`, opt);
  if (kind === 'late') {
    const since = k2(Date.now() - days * DAY), rs = await preIn(k2(Date.now() - 400 * DAY), k2(Date.now()));
    const last = {}; rs.forEach(r => { if (!last[r.assetId] || r.at > last[r.assetId].at) last[r.assetId] = r; });
    const L = assetList().filter(a => a.active !== false && !['On Hold', 'Sold / retired'].includes(a.status)).filter(a => !last[a.id] || last[a.id].day < since).sort((a, b) => ((last[a.id] || {}).day || '').localeCompare((last[b.id] || {}).day || ''));
    return pg('Units not inspected lately', `No pre-use inspection in the last ${days} days · ${L.length} units (on hold and retired units left out)`, `<table><thead><tr><th>Unit</th><th>Asset</th><th>Category</th><th>Status</th><th>Last pre-use</th><th>By</th></tr></thead><tbody>
      ${L.map(a => { const r = last[a.id]; return `<tr><td><b>${esc(a.unit)}</b></td><td>${esc(assetLabel(a))}</td><td>${esc(a.cat || '')}</td><td>${esc(a.status || '')}</td><td>${r ? esc(dLong(r.day)) : '<span class="red">Never</span>'}</td><td>${r ? esc(who(r.by)) : ''}</td></tr>`; }).join('') || '<tr><td colspan="6" class="muted">Every active unit has a recent pre-use inspection.</td></tr>'}</tbody></table>
      <p class="muted">Seasonal units (e.g. mowers in winter) will show here; put them On Hold to leave them out.</p>`);
  }
  if (kind === 'unit') {
    const a = assetById(unitId); if (!a) throw new Error('Pick a unit');
    const rs = (await CX.backend.list('preuse', [['assetId', '==', a.id]])).filter(r => r.day >= from && r.day <= to).sort((x, y) => x.at - y.at);
    return pg(`Pre-use history: ${a.unit}`, `${esc(assetLabel(a))} · ${esc(dLong(from))} to ${esc(dLong(to))} · ${rs.length} inspections`, `<table><thead><tr><th>Date</th><th>Operator</th><th class="n">${a.cat === 'Trucks' ? 'Km' : 'Hours'}</th><th>Result</th><th>Defects</th><th>Work order</th></tr></thead><tbody>
      ${rs.map(r => { const def = preDefects(r), w = woOf(r); return `<tr><td>${esc(dLong(r.day))}</td><td>${esc(who(r.by))}</td><td class="n">${esc(r.meter ?? '')}</td><td>${def.length ? `<span class="red">${esc(r.status || 'Defects')}</span>` : '<span class="ok">OK</span>'}</td><td>${esc(def.join(', '))}${r.defects && (r.fails || []).length ? ' · ' + esc(r.defects) : ''}</td><td>${esc(r.woNo || '')}${w ? ' · ' + esc((WO_ST[w.status] || [w.status])[0]) : ''}</td></tr>`; }).join('') || '<tr><td colspan="6" class="muted">None in this period.</td></tr>'}</tbody></table>`);
  }
  const rs = (await preIn(from, to)).filter(inCat);
  if (kind === 'day') {
    if (!rs.length) throw new Error('No inspections in that period');
    if (rs.length > 300) throw new Error(`${rs.length} inspections is too many to print at once. Pick a shorter period or one category.`);
    return printDoc('Pre-use inspections', rs.map(preSheetHTML).join(''));
  }
  if (kind === 'def') {
    const rows = rs.filter(r => preDefects(r).length);
    return pg('Pre-use defect follow-up', `${range} · ${rows.length} inspections with defects`, `<table><thead><tr><th>Date</th><th>Unit</th><th>Found by</th><th>Defects</th><th>Status reported</th><th>Work order</th><th>WO status</th><th>Fixed</th><th class="n">Days to fix</th></tr></thead><tbody>
      ${rows.map(r => { const w = woOf(r), fixed = w && w.work ? w.work.at : null, dd = fixed ? Math.max(0, Math.round((fixed - r.at) / DAY)) : null, open = w && isOpen(w);
        return `<tr><td>${esc(dLong(r.day))}</td><td><b>${esc(r.unit)}</b></td><td>${esc(who(r.by))}</td><td>${esc(preDefects(r).join(', '))}${r.defects && (r.fails || []).length ? `<div class="muted">${esc(r.defects)}</div>` : ''}</td><td>${esc(r.status || '')}</td><td>${esc(r.woNo || (r.imported ? 'Nektar' : ''))}</td>
          <td class="${open ? 'red' : ''}">${w ? esc((WO_ST[w.status] || [w.status])[0]) : r.woNo ? '' : '<span class="muted">No work order</span>'}</td><td>${fixed ? esc(day(fixed)) : ''}</td><td class="n">${dd ?? ''}</td></tr>`; }).join('') || '<tr><td colspan="9" class="muted">No defects found in this period.</td></tr>'}</tbody></table>
      ${(() => { const f = rows.map(r => { const w = woOf(r); return w && w.work ? (w.work.at - r.at) / DAY : null; }).filter(x => x != null); const open = rows.filter(r => { const w = woOf(r); return w && isOpen(w); }).length;
        const nw = rows.filter(r => !woOf(r)).length;
        return rows.length ? `<p><b>${rows.length - open - nw}</b> of ${rows.length} fixed through a work order${nw ? ` · ${nw} with no work order linked (e.g. from Nektar, or fixed on the spot)` : ''}${f.length ? ` · average <b>${(f.reduce((a, b) => a + b, 0) / f.length).toFixed(1)} days</b> to fix` : ''}${open ? ` · <span class="red">${open} still open</span>` : ''}.</p>` : ''; })()}`);
  }
  // Summary
  const byU = {}, byP = {}; rs.forEach(r => { const u = byU[r.assetId] = byU[r.assetId] || { r: [], days: new Set() }; u.r.push(r); u.days.add(r.day); const pk = who(r.by) || '—'; byP[pk] = byP[pk] || { n: 0, def: 0, units: new Set() }; byP[pk].n++; if (preDefects(r).length) byP[pk].def++; byP[pk].units.add(r.unit); });
  const def = rs.filter(r => preDefects(r).length), openDef = def.filter(r => { const w = woOf(r); return w && isOpen(w); }).length, noWO = def.filter(r => !woOf(r)).length, fixedN = def.length - openDef - noWO;
  const units = Object.entries(byU).map(([id, u]) => ({ a: assetById(id), unit: u.r[0].unit, ...u })).sort((x, y) => String(x.unit).localeCompare(String(y.unit), undefined, { numeric: true }));
  const kpi = (n, l, c) => `<div class="kpi ${c || ''}"><b>${n}</b><span>${l}</span></div>`;
  pg('Pre-use inspection summary', range, `<div class="kpis">${kpi(rs.length, 'Inspections')}${kpi(units.length, 'Units inspected')}${kpi(Object.keys(byP).length, 'Operators')}${kpi((rs.length ? Math.round((rs.length - def.length) / rs.length * 100) : 0) + '%', 'With no defects', 'green')}${kpi(def.length, 'With defects found', def.length ? 'amber' : '')}${kpi(fixedN, 'Fixed')}${kpi(openDef, 'Still open', openDef ? 'red' : '')}</div>
      ${noWO ? `<p class="muted" style="margin:2px 0">${noWO} defect${noWO > 1 ? 's' : ''} with no work order linked (e.g. from Nektar, or fixed on the spot).</p>` : ''}
      ${def.length ? `<h2>Defects found</h2><table><thead><tr><th>Date</th><th>Unit</th><th>Found by</th><th>Defects</th><th>Work order</th><th>Status</th></tr></thead><tbody>${def.map(r => { const w = woOf(r); return `<tr><td>${esc(dLong(r.day))}</td><td><b>${esc(r.unit)}</b></td><td>${esc(who(r.by))}</td><td>${esc(preDefects(r).join(', '))}</td><td>${esc(r.woNo || '')}</td><td class="${w && isOpen(w) ? 'red' : 'ok'}">${w ? esc((WO_ST[w.status] || [w.status])[0]) : ''}</td></tr>`; }).join('')}</tbody></table>` : ''}
    <h2>By unit</h2><table><thead><tr><th>Unit</th><th>Asset</th><th>Category</th><th class="n">Inspections</th><th class="n">Days inspected</th><th>Last inspected</th><th class="n">Defects found</th><th class="n">Still open</th></tr></thead><tbody>
      ${units.map(u => { const d2 = u.r.filter(r => preDefects(r).length), op = d2.filter(r => { const w = woOf(r); return w && isOpen(w); }).length; return `<tr><td><b>${esc(u.unit)}</b></td><td>${esc(u.a ? assetLabel(u.a) : '')}</td><td>${esc(u.a ? u.a.cat || '' : '')}</td><td class="n">${u.r.length}</td><td class="n">${u.days.size}</td><td>${esc(dLong(u.r[u.r.length - 1].day))}</td><td class="n">${d2.length || ''}</td><td class="n ${op ? 'red' : ''}">${op || ''}</td></tr>`; }).join('') || '<tr><td colspan="8" class="muted">None in this period.</td></tr>'}</tbody></table>
    <h2>By operator</h2><table><thead><tr><th>Operator</th><th class="n">Inspections</th><th class="n">With defects</th><th>Units</th></tr></thead><tbody>
      ${Object.entries(byP).sort((a, b) => b[1].n - a[1].n).map(([n, v]) => `<tr><td>${esc(n)}</td><td class="n">${v.n}</td><td class="n">${v.def || ''}</td><td>${esc([...v.units].sort().join(', '))}</td></tr>`).join('')}</tbody></table>`);
}
const k2 = ms => ymd(new Date(ms));

/* ---------- Fleet & Shop dashboard ----------
   Down now, operating with defects, back in service (so Operations can dispatch it), due soon, open work orders, today's pre-use. */
const DOWN = ['Non Operational', 'On Hold', 'Operating with Defects'];
// A unit's status changes, read from its history (quick updates, work orders finished, pre-use inspections, repair reports).
export function statusChanges(a) {
  const re = /\b(Operating with Defects|Non Operational|On Hold|Sold \/ retired|Operational)\b/;
  return (a.log || []).map(l => { const m = String(l.what || '').match(re); return m ? { st: m[1], at: l.at, by: l.by, what: l.what } : null; }).filter(Boolean).sort((x, y) => x.at - y.at);
}
export function backInService(days = 7) {
  const cut = Date.now() - days * DAY;
  return assetList().filter(a => a.active !== false && (a.status || 'Operational') === 'Operational').map(a => { const ch = statusChanges(a); const i = ch.length - 1; if (i < 1 || ch[i].st !== 'Operational' || ch[i].at < cut) return null;
    let j = i - 1; while (j >= 0 && ch[j].st === 'Operational') j--; if (j < 0 || !DOWN.includes(ch[j].st)) return null; const firstDown = ch.slice(0, j + 1).reverse().findIndex(x => !DOWN.includes(x.st)); const downAt = firstDown < 0 ? ch[0].at : ch[j - firstDown + 1].at;
    return { a, at: ch[i].at, by: ch[i].by, was: ch[j].st, downAt }; }).filter(Boolean).sort((x, y) => y.at - x.at);
}
const downSince = a => { const ch = statusChanges(a); let i = ch.length - 1; if (i < 0 || ch[i].st !== a.status) return null; while (i > 0 && ch[i - 1].st === a.status) i--; return ch[i].at; };
const ago = ms => { const d = Math.floor((Date.now() - ms) / DAY); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago'; };
export function fleetDash(p) {
  const L = assetList().filter(a => a.active !== false), today = ymd(new Date());
  const down = L.filter(a => ['Non Operational', 'On Hold'].includes(a.status)), defects = L.filter(a => a.status === 'Operating with Defects');
  const back = backInService(7), due = serviceDue(), soon = L.map(a => ({ a, al: alertsOf(a).filter(x => /^(Registration|Insurance)/.test(x[1])) })).filter(x => x.al.length);
  const open = W.wos.filter(isOpen), preToday = W.pre.filter(x => x.day === today), defToday = preToday.filter(r => preDefects(r).length);
  const woFor = a => open.filter(w => w.assetId === a.id), fresh = newAssets();
  const tile = (n, l, c, go) => `<button type="button" class="sdtile ${c}" ${go ? `data-fgo="${go}"` : ''}><b>${n}</b><span>${l}</span></button>`;
  const unitRow = (a, extra) => `<li><button class="link" type="button" data-fa="${a.id}"><b>${esc(a.unit)}</b></button> ${esc(assetLabel(a))} ${extra || ''}</li>`;
  p.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h2 style="margin:0">Fleet & Shop dashboard</h2><button class="btn" type="button" id="fdPre">🖨 Pre-use reports</button></div>
    <div class="sdtiles" style="margin-top:10px">${tile(down.length, 'Out of service', down.length ? 'red' : 'green', 'down')}${tile(defects.length, 'Operating with defects', defects.length ? 'amber' : 'green', 'def')}
      ${tile(back.length, 'Back in service (last 7 days)', back.length ? 'blue' : 'green', 'back')}${tile(due.length, 'Service due', due.length ? 'amber' : 'green', 'due')}${tile(soon.length, 'Registration / insurance due', soon.some(x => x.al.some(y => y[0] === 'red')) ? 'red' : soon.length ? 'amber' : 'green', 'papers')}
      ${fresh.length ? tile(fresh.length, 'New assets to set up', 'blue', 'new') : ''}${tile(open.length, `Open work orders${open.filter(w => w.pri === 'urgent').length ? ` (${open.filter(w => w.pri === 'urgent').length} urgent)` : ''}`, open.some(w => w.pri === 'urgent') ? 'red' : 'blue', 'wo')}${tile(preToday.length, `Pre-use today${defToday.length ? ` · ${defToday.length} with defects` : ''}`, defToday.length ? 'amber' : 'green', 'pre')}</div></div>
    ${rrFleetHTML()}${workingNowCard()}
    ${fresh.length ? `<div class="card" id="fd_new"><h3 style="margin-top:0">🆕 New assets to set up (${fresh.length})</h3><p class="small muted" style="margin-top:0">Added lately. Fill in what’s missing, then mark it set up.</p><ul class="tclist">${fresh.map(a => { const m = setupMissing(a), ad = assetAdded(a);
      return unitRow(a, `<span class="tag blue">NEW</span> <span class="small muted">added ${esc(day(ad.at))}${ad.by ? ' by ' + esc(who(ad.by)) : ''}</span>${m.length ? `<div class="small">Missing: ${m.map(x => `<span class="tag amber">${esc(x)}</span>`).join(' ')}</div>` : '<div class="small" style="color:var(--ok)">✓ Everything filled in</div>'}
        <button class="btn sm ${m.length ? '' : 'primary'}" type="button" data-fsu="${a.id}">✓ Set up</button>`); }).join('')}</ul></div>` : ''}
    ${back.length ? `<div class="card" id="fd_back"><h3 style="margin-top:0">✅ Back in service: ready to dispatch</h3><ul class="tclist">${back.map(x => unitRow(x.a, `<span class="tag green">back ${esc(ago(x.at))}</span> <span class="small muted">was ${esc(x.was)} since ${esc(day(x.downAt))}${x.by ? ' · by ' + esc(who(x.by)) : ''}</span>`)).join('')}</ul></div>` : ''}
    <div class="card" id="fd_down"><h3 style="margin-top:0">⛔ Out of service (${down.length})</h3>${down.length ? `<ul class="tclist">${down.map(a => { const ds = downSince(a), ws = woFor(a); return unitRow(a, `<span class="tag ${a.status === 'On Hold' ? 'grey' : 'red'}">${esc(a.status)}</span>${ds ? ` <span class="small muted">since ${esc(day(ds))} (${esc(ago(ds))})</span>` : ''}${ws.map(w => ` <button class="btn sm" type="button" data-wo="${w.id}">${esc(w.no)} · ${esc((WO_ST[w.status] || [w.status])[0])}</button>`).join('')}`); }).join('')}</ul>` : '<p class="muted small" style="margin:0">Everything is in service.</p>'}</div>
    ${defects.length ? `<div class="card" id="fd_def"><h3 style="margin-top:0">⚠️ Operating with defects (${defects.length})</h3><ul class="tclist">${defects.map(a => unitRow(a, woFor(a).map(w => `<button class="btn sm" type="button" data-wo="${w.id}">${esc(w.no)}</button>`).join(' '))).join('')}</ul></div>` : ''}
    ${due.length ? `<div class="card" id="fd_due"><h3 style="margin-top:0">🔧 Service due (${due.length})</h3><ul class="tclist">${due.map(({ a, why, wo }) => unitRow(a, `<span class="small">${esc(why.join(', '))}</span> ${wo ? `<button class="btn sm" type="button" data-wo="${wo.id}">${esc(wo.no)}</button>` : canShop() ? `<button class="btn sm" type="button" data-due="${a.id}">Create WO</button>` : ''}`)).join('')}</ul></div>` : ''}
    ${soon.length ? `<div class="card" id="fd_papers"><h3 style="margin-top:0">📄 Registration & insurance</h3><ul class="tclist">${soon.map(x => unitRow(x.a, x.al.map(y => `<span class="tag ${y[0]}">${esc(y[1])}</span>`).join(' '))).join('')}</ul></div>` : ''}
    <div class="card" id="fd_pre"><h3 style="margin-top:0">✅ Pre-use today (${preToday.length})</h3>${preToday.length ? `<ul class="tclist">${preToday.map(r => `<li><b>${esc(r.unit)}</b> ${esc(t12(r.at))} · ${esc(who(r.by))} ${preDefects(r).length ? `<span class="tag amber">⚠️ ${esc(preDefects(r).join(', '))}</span>` : '<span class="tag green">OK</span>'}</li>`).join('')}</ul>` : '<p class="muted small" style="margin:0">None yet today.</p>'}</div>`;
  $('#fdPre', p).onclick = () => preReportForm();
  $$('[data-fgo]', p).forEach(b => b.onclick = () => { const g = b.dataset.fgo; if (g === 'wo') return CX.go && CX.go('wo'); const el = $('#fd_' + g, p); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  $$('[data-fa]', p).forEach(b => b.onclick = () => CX.openAsset && CX.openAsset(b.dataset.fa));
  $$('[data-fsu]', p).forEach(b => { const a = assetList().find(x => x.id === b.dataset.fsu); if (a) twoTap(b, setupMissing(a).length ? 'Tap again: mark set up anyway' : 'Tap again to confirm', () => markSetup(a)); });
  $$('[data-wo]', p).forEach(b => b.onclick = () => openWO(b.dataset.wo));
  wireRR(p);
  $$('[data-due]', p).forEach(b => b.onclick = () => { const x = serviceDue().find(y => y.a.id === b.dataset.due); if (x) createDue([x]); });
}
// For the Fleet & Shop tab badge: units back in service in the last 2 days.
export const fleetNews = () => backInService(2).length;

/* =====================================================================================
   Shop time: a mechanic taps Start on a work order when they start on the unit and Stop when they're done, so the shop's hours
   land on that unit. It has nothing to do with the time clock (that's payroll). wotime/{id}:
   { woId, woNo, assetId, unit, pid, startMs, endMs (null while running), by, at, src: 'timer' | 'manual', late?: { by, at }, edits: [] }
   Forgot to stop? Over 10 hours shows a warning on their home screen and here; clocking out asks if they want to stop it too;
   the office (and the Shop Foreman) can fix any entry.
   ===================================================================================== */
const LONG = 10 * 36e5;
const hm2 = ms => { const m = Math.max(0, Math.round(ms / 6e4)); return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`; };
const hrsTxt = h => (Math.round(h * 100) / 100).toFixed(2) + ' hrs';
const tMs = t => (t.endMs || Date.now()) - t.startMs;
const kmTo = (a, b, c, d) => { const R = 6371, r = x => x * Math.PI / 180, dl = r(c - a), dn = r(d - b), h = Math.sin(dl / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const offTag = t => t.where && t.where.off ? ` <span class="tag" title="Started ${t.where.km} km from the shop">📍 away ${t.where.km} km</span>` : '';
export const woHrs = woId => W.times.filter(t => t.woId === woId).reduce((a, t) => a + tMs(t), 0) / 36e5;
export const assetShopHrs = assetId => W.times.filter(t => t.assetId === assetId).reduce((a, t) => a + tMs(t), 0) / 36e5;
export const timeFlag = t => !t.endMs ? (Date.now() - t.startMs > LONG ? 'Still running after 10 hrs: forgot to stop?' : '')
  : t.endMs - t.startMs > LONG ? 'Over 10 hrs' : new Date(t.startMs).toDateString() !== new Date(t.endMs).toDateString() ? 'Ran past midnight' : t.late ? `Stop time put in after (by ${pn(t.late.by)})` : '';
const canEditTime = () => isOwner(mePerson()) || canCheck() || groupId(mePerson()) === 'shop';
const myRun = () => W.times.filter(t => t.pid === me() && !t.endMs).sort((a, b) => b.startMs - a.startMs)[0] || null;
// For the crew home screen.
export const LATE_HR = 17;   // after 5 pm a running timer gets a reminder
export const runningWork = () => { const t = myRun(); if (!t) return null; const n = new Date();
  return { ...t, long: Date.now() - t.startMs > LONG || new Date(t.startMs).toDateString() !== n.toDateString(), late: n.getHours() >= LATE_HR }; };
// Crew app: once per timer, a pop-up after 5 pm if shop time is still running.
export function lateReminder() {
  const t = runningWork(); if (!t || !(t.late || t.long) || $('#woDlg') && $('#woDlg').open) return;
  const k = 'hl-late-' + t.id + '-' + new Date().toDateString(); try { if (localStorage.getItem(k)) return; localStorage.setItem(k, '1'); } catch (e) {}
  dlg('Still working?', `<p>It’s after ${LATE_HR > 12 ? LATE_HR - 12 : LATE_HR}:00 pm and your shop time on <b>${esc(t.woNo)} · unit ${esc(t.unit)}</b> is still running (since ${esc(t12(t.startMs))}).</p>`,
    [{ label: 'Yes, keep it running' }, { label: '■ Stop now', cls: 'danger', run: () => stopFlow(myRun()) }]);
}
const hhmm = ms => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const atTime = (dayStr, hm) => { const [y, mo, dd] = dayStr.split('-').map(Number), [h, mi] = hm.split(':').map(Number); return new Date(y, mo - 1, dd, h, mi).getTime(); };

// Top of the work order (crew app): who's working on it right now, and the big Start / Stop button, before anything else.
function shopTopHTML(w, shop) {
  const now = W.times.filter(t => t.woId === w.id && !t.endMs), run = myRun(), mine = run && run.woId === w.id;
  const others = now.filter(t => t.pid !== me());
  const who = now.length ? `<div class="small" style="margin:6px 0">👷 Working on it now: ${now.map(t => `<b>${esc(t.pid === me() ? 'you' : pn(t.pid).split(' ')[0])}</b> since ${esc(t12(t.startMs))}`).join(', ')}</div>` : '';
  if (!(CX.app === 'crew' && shop)) return who;
  return `<div class="wotop">${who}${mine ? `<button class="btn danger full big" id="wtStop" type="button">■ Stop work · running ${hm2(Date.now() - run.startMs)}</button><div class="small muted" style="margin-top:4px">You can close this and use your phone or the app: your time keeps running. Stop it here or from the Home screen.</div>`
    : isOpen(w) ? `<button class="btn primary full big" id="wtStart" type="button">▶ Start work on unit ${esc(w.unit)}</button>${run ? `<div class="small muted" style="margin-top:4px">This stops your time on ${esc(run.woNo)} (unit ${esc(run.unit)}).</div>` : ''}${others.length ? `<div class="small muted" style="margin-top:4px">You can both work on it: each person’s time is kept separately.</div>` : ''}`
    : '<div class="small muted">This work order is closed. Ask the office to reopen it to add time.</div>'}</div>`;
}
function shopTimeHTML(w, shop) {
  if (!shop && !canCheck()) return '';
  const tl = W.times.filter(t => t.woId === w.id).sort((a, b) => b.startMs - a.startMs), tot = tl.reduce((a, t) => a + tMs(t), 0), run = myRun(), mine = run && run.woId === w.id;
  const btn = '';   // Start / Stop is at the top of the work order now (shopTopHTML)
  return `<h3>Shop time${tot ? ` · ${hrsTxt(tot / 36e5)}` : ''}</h3>${btn}
    ${tl.length ? `<div class="tscroll"><table class="t"><thead><tr><th>Who</th><th>Day</th><th>Start – stop</th><th>Hrs</th><th></th></tr></thead><tbody>${tl.map(t => { const f = timeFlag(t);
      return `<tr><td>${esc(pn(t.pid))}</td><td>${esc(day(t.startMs))}</td><td>${esc(t12(t.startMs))} – ${t.endMs ? esc(t12(t.endMs)) : '<b>running</b>'}${f ? `<div><span class="tag amber">⚠️ ${esc(f)}</span></div>` : ''}${t.src === 'manual' ? ' <span class="small muted">(added)</span>' : ''}${offTag(t)}${t.note ? `<div class="small">📝 ${esc(t.note)}</div>` : ''}${t.photo ? `<div><button class="link small" type="button" data-wtph="${t.id}">📷 Photo of the work</button></div>` : ''}</td>
        <td>${hrsTxt(tMs(t) / 36e5)}</td><td>${canEditTime() ? `<button class="btn sm" data-wt="${t.id}" type="button">Fix</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>`
      : '<p class="small muted">No shop time on this work order yet.</p>'}
    ${canEditTime() ? '<button class="btn sm" id="wtAdd" type="button">+ Add shop time</button>' : ''}
    <p class="small muted">Shop time puts the hours on the unit. It doesn’t change anyone’s time clock or pay.</p>`;
}
function wireShopTime(d, w) {
  const st = $('#wtStart', d); if (st) st.onclick = () => { if (st.disabled) return; st.disabled = true; st.textContent = 'Starting…'; startWork(w).finally(() => { if (document.body.contains(st)) { st.disabled = false; st.textContent = `▶ Start work on unit ${w.unit}`; } }); };
  const sp = $('#wtStop', d); if (sp) sp.onclick = () => { const t = myRun(); if (t) stopFlow(t, () => openWO(w.id)); };
  wireTimePhotos(d);
  $$('[data-wt]', d).forEach(b => b.onclick = () => editTime(W.times.find(t => t.id === b.dataset.wt), w));
  const ad = $('#wtAdd', d); if (ad) ad.onclick = () => editTime(null, w);
}
export async function startWork(w, ok) {
  return startTimer({ woId: w.id, woNo: w.no, assetId: w.assetId || '', unit: w.unit || '', reopen: () => openWO(w.id) }, ok, async () => {
    const ch = {}; if (w.status === 'new') ch.status = 'progress'; if (!w.tech) ch.tech = me();
    if (Object.keys(ch).length) await upd(w, ch, 'Work started by ' + pn(me()), true);
    toast(`Started on ${w.no} · unit ${w.unit}`); openWO(w.id); });
}
// Shop time on a work order or a maintenance inspection (tg: { woId, inspId?, woNo, assetId, unit, reopen }).
async function startTimer(tg, ok, done) {
  // One tap = one timer. Checking the location can take a few seconds; taps during that wait used to start extra timers.
  if (W.starting && Date.now() - W.starting < 30000) return toast('Starting your time… one moment');
  const run = myRun();
  if (run && (tg.inspId ? run.inspId === tg.inspId : !run.inspId && run.woId === tg.woId)) { toast(`Your time on ${run.woNo} is already running`); return done ? done() : null; }
  // Already running on something else: stop that first (with its photo), then start this.
  if (run && !(ok && ok.stopped)) return stopFlow(run, () => startTimer(tg, { ...(ok || {}), stopped: true }, done), { back: () => openTimeItem(run), why: `To start on ${tg.woNo}, first stop your time on ${run.woNo} (unit ${run.unit}).` });
  // Safeguard: someone on the time clock should be clocked in before starting shop time (it still doesn't change their pay).
  const ck = (() => { try { return clockInfo(); } catch (e) { return {}; } })();
  if (!(ok && ok.clockOk) && ck.user && !ck.salary && !ck.on) return dlg('You’re not clocked in', `<p>You’re not clocked in on the time clock. Shop time shows where your hours went; your pay comes from the time clock.</p><p class="small muted">Clock in from the bar at the top of the home screen.</p>`,
    [{ label: 'Cancel', run: () => tg.reopen() }, { label: 'Start anyway', cls: 'primary', run: () => startTimer(tg, { ...(ok || {}), clockOk: true }, done) }]);
  // Safeguard: is the phone at the shop? If not (more than ~400 m away), they confirm they're working somewhere else; the entry is marked.
  let where = ok && ok.where !== undefined ? ok.where : undefined;
  if (where === undefined) { toast('Checking your location…'); W.starting = Date.now(); let g = null; try { g = await getGeo(); } finally { W.starting = 0; } const km = g ? kmTo(g.lat, g.lon, YARD.lat, YARD.lon) : null;
    where = g ? { lat: g.lat, lon: g.lon, acc: g.acc, km: Math.round(km * 10) / 10, off: km > 0.4 } : { none: true };
    if (where.off) return dlg('You’re not at the shop', `<p>Your phone shows you about <b>${where.km} km</b> from the shop.</p><p>Are you working on unit ${esc(tg.unit)} somewhere else (a job site, roadside)?</p>`,
      [{ label: 'Cancel', run: () => tg.reopen() }, { label: 'Yes, I’m working away from the shop', cls: 'primary', run: () => startTimer(tg, { ...(ok || {}), where }, done) }]); }
  const now = Date.now();
  // Last check: nothing started meanwhile (another tap, or this person on another phone).
  if (myRun()) { const r2 = myRun(); toast(`Your time on ${r2.woNo} is already running`); return; }
  if (W.starting) return; W.starting = now;
  try {
    const id = CX.backend.newId(), t = { woId: tg.woId || '', ...(tg.inspId ? { inspId: tg.inspId } : {}), woNo: tg.woNo, assetId: tg.assetId || '', unit: tg.unit || '', pid: me(), startMs: now, endMs: null, by: me(), at: now, src: 'timer', edits: [], where };
    await CX.backend.set('wotime/' + id, t); W.times = [...W.times.filter(x => x.id !== id), { id, ...t }];
    window.dispatchEvent(new Event('hlwotime'));
    W.starting = 0; await done();
  } catch (e) { toast(errText(e), 'bad'); } finally { W.starting = 0; }
}
// Stopping shop time (crew app): a photo of the work is required (Shop Foreman's rule), plus a note on work orders.
// The photo is kept in wophotos/wt-{timeId}; the time entry gets photo: true.
export function stopFlow(t, after, opt = {}) {
  if (!t) return; const isWO = !t.inspId, w = isWO ? W.wos.find(x => x.id === t.woId) : null; let img = null, busy = false;
  const back = opt.back || (() => (isWO ? openWO(t.woId) : viewInsp(t.inspId)));
  const d = dlg('Stop work', `${opt.why ? `<div class="banner info small">${esc(opt.why)}</div>` : ''}<p>${esc(t.woNo)} · unit ${esc(t.unit)} · ${hm2(Date.now() - t.startMs)} so far.</p>
    <label class="f">📷 Photo of your work <span class="small muted">(needed to stop)</span></label><div id="wsPh"></div>
    <label class="f" for="wsNote">What did you get done?${isWO ? '' : ' <span class="small muted">(optional)</span>'}</label><textarea id="wsNote" rows="2" placeholder="${isWO ? 'e.g. Replaced the hose, still need to bleed the system' : 'e.g. Inspection done, A items written up'}"></textarea>`,
    [{ label: 'Keep working', run: () => back() }, { label: '■ Stop', cls: 'danger', run: async () => {
      if (busy) return; const note = $('#wsNote').value.trim();
      if (!img) { toast('Take a photo of your work first', 'bad'); return; }
      if (isWO && note.length < 3) { toast('Write a few words about what you did', 'bad'); $('#wsNote').focus(); return; }
      busy = true; toast('Saving photo…');
      try { await CX.backend.set('wophotos/wt-' + t.id, { img, by: me(), at: Date.now(), timeId: t.id, woId: t.woId || '', inspId: t.inspId || '', unit: t.unit || '' }); }
      catch (e) { busy = false; return toast(errText(e), 'bad'); }
      if (isWO && note && w) { try { await upd(w, {}, `${pn(me())}: ${note}`, true); } catch (e) {} }
      stopWork(t, after, note, true); } }]);
  const box = $('#wsPh', d), paint = () => { box.innerHTML = img ? `<div style="position:relative;display:inline-block"><img src="${img}" alt="Photo of the work" style="max-height:160px;border-radius:8px;display:block"><button type="button" class="btn sm" id="wsPx" style="position:absolute;top:4px;right:4px">Retake</button></div>`
      : '<label class="btn primary full" style="cursor:pointer;text-align:center">📷 Take a photo<input type="file" accept="image/*" capture="environment" id="wsPf" hidden></label>';
    const pf = $('#wsPf', box); if (pf) pf.onchange = async () => { const file = pf.files && pf.files[0]; if (!file) return;
      try { img = await shrinkPhoto(file, `${t.unit || ''} · ${t.woNo} · ${new Date().toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`); } catch (e) { toast(e.message || 'Couldn’t use that photo', 'bad'); } paint(); };
    const px = $('#wsPx', box); if (px) px.onclick = () => { img = null; paint(); }; };
  paint();
}
// "📷 Photo of the work" links in shop time lists: load the photo in place.
function wireTimePhotos(root) {
  $$('[data-wtph]', root).forEach(b => b.onclick = async () => { b.disabled = true; const p = await CX.backend.get('wophotos/wt-' + b.dataset.wtph).catch(() => null);
    b.outerHTML = p && p.img ? `<img src="${p.img}" alt="Photo of the work" style="max-width:100%;max-height:260px;border-radius:6px;display:block;margin-top:4px">` : '<span class="small muted">Photo not found</span>'; });
}
export const openTimeItem = t => t && (t.inspId ? viewInsp(t.inspId) : openWO(t.woId));
// Stop: straight away, unless it's been running a long time or since another day, then ask when they really stopped.
export function stopWork(t, after, note, photo) {
  if (!t) return; const now = Date.now(), long = now - t.startMs > LONG || new Date(t.startMs).toDateString() !== new Date(now).toDateString();
  const save = async (endMs, late) => { try { await CX.backend.update('wotime/' + t.id, { endMs, ...(note ? { note } : {}), ...(photo ? { photo: true } : {}), ...(late ? { late: { by: me(), at: now } } : {}) }); W.times = W.times.map(x => x.id === t.id ? { ...x, endMs, ...(note ? { note } : {}), ...(photo ? { photo: true } : {}) } : x);
    toast(`Stopped ${t.woNo} · ${hm2(endMs - t.startMs)}`); window.dispatchEvent(new Event('hlwotime')); after ? after() : $('#woDlg') && $('#woDlg').open && $('#woDlg').close(); } catch (e) { toast(errText(e), 'bad'); } };
  if (!long) return save(now);
  const sd = ymd(new Date(t.startMs));
  dlg('Did you forget to stop?', `<div class="banner warn">Your time on <b>${esc(t.woNo)} · unit ${esc(t.unit)}</b> has been running since <b>${esc(day(t.startMs))} ${esc(t12(t.startMs))}</b> (${hm2(now - t.startMs)}).</div>
    <p>When did you stop working on it?</p><div class="two"><div><label class="f" for="wsD">Day</label><input id="wsD" type="date" value="${sd}"></div><div><label class="f" for="wsT">Time</label><input id="wsT" type="time" value="${hhmm(Math.min(now, t.startMs + 4 * 36e5))}"></div></div>
    <p class="small muted">The office sees that the stop time was put in after.</p>`,
    [{ label: 'Stop now instead', run: () => save(now) }, { label: 'Save stop time', cls: 'primary', run: () => { const e = atTime($('#wsD').value, $('#wsT').value);
      if (!(e > t.startMs) || e > now) return toast('The stop time has to be after the start and not in the future', 'bad'); save(e, true); } }]);
}
// When they clock out on the time clock with shop time still running.
function clockedOut() {
  const t = myRun(); if (!t) return;
  setTimeout(() => dlg('Stop your shop time too?', `<p>You’re clocked out, but your time on <b>${esc(t.woNo)} · unit ${esc(t.unit)}</b> is still running (since ${esc(t12(t.startMs))}).</p>`,
    [{ label: 'Keep it running' }, { label: 'Stop it now', cls: 'primary', run: () => stopFlow(t) }]), 400);
}
// Office / Shop Foreman: fix or add an entry.
function editTime(t, w) {
  const techs = CX.people().filter(p => p.active !== false && (groupOf(W.gcfg, p).assets || onTeam(w, p.id) || (t && p.id === t.pid))).sort((a, b) => a.name.localeCompare(b.name));
  const s0 = t ? t.startMs : Date.now() - 36e5, e0 = t ? t.endMs : Date.now();
  dlg(t ? 'Fix shop time' : 'Add shop time', `<p class="small muted">${esc(w.no)} · unit ${esc(w.unit)}</p>
    <label class="f" for="weP">Who</label><select id="weP">${techs.map(p => `<option value="${p.id}" ${p.id === (t ? t.pid : w.tech || me()) ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
    <div class="two"><div><label class="f" for="weD">Day</label><input id="weD" type="date" value="${ymd(new Date(s0))}"></div><div></div>
      <div><label class="f" for="weS">Start</label><input id="weS" type="time" value="${hhmm(s0)}"></div><div><label class="f" for="weE">Stop ${t && !t.endMs ? '<span class="small muted">(still running: leave blank to keep it running)</span>' : ''}</label><input id="weE" type="time" value="${e0 ? hhmm(e0) : ''}"></div></div>
    <label class="f" for="weW">Why the change</label><input id="weW" placeholder="${t ? 'e.g. forgot to stop, left at 4:30' : 'e.g. forgot to start the timer'}">
    <p class="small muted">A stop time earlier than the start counts as the next day.</p>${t && t.edits && t.edits.length ? `<details><summary class="small">Changes</summary>${t.edits.map(x => `<div class="small">${esc(day(x.at))} · ${esc(pn(x.by))}: ${esc(x.what)}</div>`).join('')}</details>` : ''}`,
    [{ label: 'Back', run: () => openWO(w.id) }, ...(t ? [{ label: 'Delete', cls: 'danger', two: 'Tap again to delete this time', run: async () => { try { await CX.backend.del('wotime/' + t.id); W.times = W.times.filter(x => x.id !== t.id); toast('Deleted'); openWO(w.id); } catch (e) { toast(errText(e), 'bad'); } } }] : []),
      { label: 'Save', cls: 'primary', run: async () => {
        const dd = $('#weD').value, sv = $('#weS').value, ev = $('#weE').value, why = $('#weW').value.trim();
        if (!dd || !sv) return toast('Put in the day and start time', 'bad'); if (!t && !ev) return toast('Put in the stop time', 'bad');
        const sMs = atTime(dd, sv); let eMs = ev ? atTime(dd, ev) : null; if (eMs != null && eMs <= sMs) eMs += DAY;
        if (eMs && eMs > Date.now() + 6e4) return toast('The stop time is in the future', 'bad');
        const pid = $('#weP').value, clash = W.times.find(x => x.pid === pid && (!t || x.id !== t.id) && x.startMs < (eMs || Date.now()) && (x.endMs || Date.now()) > sMs);
        if (clash && !$('#weOk')) { $('#weW').insertAdjacentHTML('afterend', `<div class="banner warn small" id="weOk">${esc(pn(pid).split(' ')[0])} already has time on ${esc(clash.woNo)} (${esc(t12(clash.startMs))}–${clash.endMs ? esc(t12(clash.endMs)) : 'running'}) that overlaps this. Press Save again to keep both.</div>`); return; }
        const what = `${t ? 'Changed to' : 'Added'} ${day(sMs)} ${t12(sMs)} – ${eMs ? t12(eMs) : 'running'}${why ? ' · ' + why : ''}`;
        try {
          if (t) await CX.backend.update('wotime/' + t.id, { pid: $('#weP').value, startMs: sMs, endMs: eMs, edits: [...(t.edits || []), { by: me(), at: Date.now(), what, was: { pid: t.pid, startMs: t.startMs, endMs: t.endMs } }] });
          else await CX.backend.set('wotime/' + CX.backend.newId(), { woId: w.id, woNo: w.no, assetId: w.assetId || '', unit: w.unit || '', pid: $('#weP').value, startMs: sMs, endMs: eMs, by: me(), at: Date.now(), src: 'manual', edits: [{ by: me(), at: Date.now(), what }] });
          toast('Saved'); openWO(w.id);
        } catch (e) { toast(errText(e), 'bad'); }
      } }]);
}
// Office: shop time to look at (running too long, past midnight, stop time put in after), on the Work orders tab.
// Office: who's on the clock in the shop right now (live; updates as they start and stop).
export function workingNowCard() {
  const run = W.times.filter(t => !t.endMs).sort((a, b) => a.startMs - b.startMs);
  return `<div class="card"><h3 style="margin-top:0">🔧 In the shop right now ${run.length ? `<span class="tag blue">${run.length}</span>` : ''}</h3>${run.length ? `<ul class="tclist">${run.map(t => `<li><b>${esc(pn(t.pid))}</b> on <button class="link" type="button" data-wo="${t.inspId ? 'insp:' + t.inspId : t.woId}">${esc(t.woNo)}</button> · unit ${esc(t.unit)} · since ${esc(t12(t.startMs))} <span class="small muted">(${hm2(Date.now() - t.startMs)})</span>${offTag(t)}${timeFlag(t) ? ` <span class="tag amber">⚠️ ${esc(timeFlag(t))}</span>` : ''}</li>`).join('')}</ul>` : '<p class="small muted" style="margin:0">Nobody has shop time running.</p>'}</div>`;
}
export function shopTimeCard() {
  const since = Date.now() - 14 * DAY, list = W.times.filter(t => t.startMs >= since).sort((a, b) => (!!timeFlag(b) - !!timeFlag(a)) || b.startMs - a.startMs), flagged = list.filter(t => timeFlag(t));
  const byP = {}; list.forEach(t => { byP[t.pid] = (byP[t.pid] || 0) + tMs(t); });
  return `<details class="card" ${flagged.length ? 'open' : ''}><summary><b>Shop time</b> <span class="small muted">last 14 days: ${hrsTxt(list.reduce((a, t) => a + tMs(t), 0) / 36e5)}${flagged.length ? ` · <span class="tag amber">${flagged.length} to check</span>` : ''}</span></summary>
    ${Object.keys(byP).length ? `<p class="small">${Object.entries(byP).map(([p, ms]) => `${esc(pn(p))} ${hrsTxt(ms / 36e5)}`).join(' · ')}</p>` : ''}
    ${list.length ? `<div class="tscroll"><table class="t"><thead><tr><th>Who</th><th>WO / unit</th><th>Day</th><th>Start – stop</th><th>Hrs</th></tr></thead><tbody>${list.slice(0, 80).map(t => { const f = timeFlag(t);
      return `<tr><td>${esc(pn(t.pid))}</td><td><button class="link" data-wo="${t.inspId ? 'insp:' + t.inspId : t.woId}" type="button">${esc(t.woNo)}</button> · ${esc(t.unit)}</td><td>${esc(day(t.startMs))}</td><td>${esc(t12(t.startMs))} – ${t.endMs ? esc(t12(t.endMs)) : '<b>running</b>'}${f ? `<div><span class="tag amber">⚠️ ${esc(f)}</span></div>` : ''}</td><td>${hrsTxt(tMs(t) / 36e5)}</td></tr>`; }).join('')}</tbody></table></div>
      <p class="small muted">Open the work order to fix a time.</p>` : '<p class="small muted">No shop time in the last 14 days. Mechanics tap ▶ Start on a work order in the crew app.</p>'}</details>`;
}

/* =====================================================================================
   Maintenance inspection, on its own (not part of a work order): pick a unit, rate every item A–D, and anything rated A or B
   becomes a work order's repairs with one tap. minsp/{id}:
   { no, assetId, unit, tpl, r: { 'section.item': 'A'|'B'|'C'|'D' }, misc: [{ t, v }], notes, meter, by, at, status: 'draft'|'done', doneAt, woId, woNo }
   ===================================================================================== */
const inspNoOf = x => 'MI-' + ymd(new Date(x.at)).slice(2).replace(/-/g, '') + '-' + String(x.id || '').slice(-3).toUpperCase();
const inspItems = x => { const tpl = MAINT[x.tpl] || { sections: [] }, out = [];
  tpl.sections.forEach(([sec, items], si) => items.forEach((it, ii) => { const v = (x.r || {})[si + '.' + ii]; if (v) out.push({ sec, t: it, v }); }));
  (x.misc || []).forEach(m => out.push({ sec: 'Other', t: m.t, v: m.v })); return out; };
// Start = when "Start inspection" was tapped; finish = when it was signed and finished.
const inspEnd = x => x.status === 'done' ? (x.doneAt || x.sigAt || null) : null;
const inspTimes = x => { const e = inspEnd(x), same = e && new Date(e).toDateString() === new Date(x.at).toDateString();
  return e ? `${t12(x.at)} – ${same ? t12(e) : day(e) + ' ' + t12(e)} (${hm2(e - x.at)})` : `started ${t12(x.at)}, not finished`; };
export const inspFor = assetId => W.insp.filter(x => x.assetId === assetId).sort((a, b) => b.at - a.at);
const IF = { f: 'all', q: '', cat: '' };
const INSP_F = [['all', 'All'], ['open', 'Not finished'], ['fix', 'Needs work, no WO yet'], ['wo', 'Repairs open'], ['ok', 'All OK'], ['done', 'Finished']];
const inspWoOpen = x => { const w = x.woId && W.wos.find(y => y.id === x.woId); return !!(w && isOpen(w)); };
function inspRows() {
  const bad = x => inspItems(x).filter(i => i.v === 'A' || i.v === 'B'), w = IF.q.toLowerCase().split(/\s+/).filter(Boolean);
  const f = { open: x => x.status !== 'done', fix: x => x.status === 'done' && bad(x).length && !x.woId, wo: inspWoOpen, ok: x => x.status === 'done' && !bad(x).length, done: x => x.status === 'done', all: () => true }[IF.f] || (() => true);
  return W.insp.filter(f).filter(x => !IF.cat || catOf(x.unit) === IF.cat).filter(x => w.every(t => [inspNoOf(x), x.unit, pn(x.by), x.woNo].join(' ').toLowerCase().includes(t))).sort((a, b) => b.at - a.at);
}
function inspRowHTML(x) {
  const bad = inspItems(x).filter(i => i.v === 'A' || i.v === 'B'), a = assetById(x.assetId);
  return `<button type="button" class="porow" data-insp="${x.id}" style="text-align:left;display:block;width:100%"><div class="row" style="justify-content:space-between;gap:6px"><b>${esc(inspNoOf(x))} · ${esc(x.unit)}</b><span class="small">${esc(day(x.at))} · ${esc(inspTimes(x))}</span></div>
    <div class="small">${esc(a ? assetLabel(a) : '')} · ${esc(pn(x.by))}</div>
    <div>${x.status !== 'done' ? '<span class="tag amber">not finished</span>' : bad.length ? `<span class="tag ${bad.some(i => i.v === 'A') ? 'red' : 'amber'}">${bad.length} to fix</span>` : '<span class="tag green">all OK</span>'}${x.woNo ? ` <span class="tag blue">→ ${esc(x.woNo)}</span>` : x.status === 'done' && bad.length ? ' <span class="tag grey">no work order yet</span>' : ''}</div></button>`;
}
const inspFiltHTML = () => `<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px">${INSP_F.map(([k, l]) => `<button class="btn sm ${IF.f === k ? 'primary' : ''}" data-if="${k}" type="button">${esc(l)} (${(IF.f = k, inspRows().length)})</button>`).join('')}</div>`;
// Office: Fleet & Shop → Maintenance inspections tab. Laid out like Work orders: tiles, filters, the list, then units due and blank checklists.
const inspLast = () => { const m = {}; W.insp.forEach(x => { if (x.status === 'done' && (!m[x.assetId] || x.at > m[x.assetId].at)) m[x.assetId] = x; }); return m; };
function inspDue() {   // units not inspected in the last 12 months (or never), oldest first
  const last = inspLast(), yr = Date.now() - 365 * DAY;
  return assetList().filter(a => a.unit && a.active !== false && a.status !== 'Sold / retired' && MAINT[maintFor(a)] && (!IF.cat || (a.cat || 'Other') === IF.cat)).map(a => ({ a, last: last[a.id] || null }))
    .filter(r => !r.last || r.last.at < yr).sort((x, y) => (x.last ? x.last.at : 0) - (y.last ? y.last.at : 0) || String(x.a.unit).localeCompare(String(y.a.unit), undefined, { numeric: true }));
}
export function inspTab(p) {
  const keep = IF.f, filt = inspFiltHTML(); IF.f = keep; const L = inspRows(), can = canShop() || canCheck(), due = inspDue(), m0 = new Date(); m0.setDate(1); m0.setHours(0, 0, 0, 0);
  const bad = x => inspItems(x).some(i => i.v === 'A' || i.v === 'B');
  const tiles = [['open', W.insp.filter(x => x.status !== 'done').length, 'Not finished'], ['fix', W.insp.filter(x => x.status === 'done' && bad(x) && !x.woId).length, 'Needs work, no WO yet'], ['wo', W.insp.filter(inspWoOpen).length, 'Repairs open'],
    ['', W.insp.filter(x => x.at >= m0.getTime()).length, 'Done this month'], ['due', due.length, 'Units due (12 months)']];
  p.innerHTML = `<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h2 style="margin:0">Maintenance inspections</h2><div class="row" style="gap:6px"><button class="btn" id="miRpt" type="button">🖨 Report</button>${can ? '<button class="btn primary" id="miNew" type="button">🔍 Start an inspection</button>' : ''}</div></div>
    <p class="small muted">Check a unit over and rate each item A–D. Anything rated A or B can become a work order with one tap. Work orders can still be made without an inspection.</p>
    <div class="astiles">${tiles.map(([k, n, l]) => `<button type="button" class="astile ${k && IF.f === k ? 'on' : ''}" ${k ? `data-ift="${k}"` : 'disabled'}><b>${n}</b><span>${esc(l)}</span></button>`).join('')}</div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:8px 0;align-items:center">${filt.replace(/^<div[^>]*>|<\/div>$/g, '')}${catSelect('miCat', IF.cat)}<input id="miQ" type="search" placeholder="🔍 Inspection #, unit, who, WO" value="${esc(IF.q)}" style="flex:1 1 200px;width:auto"></div>
    <div class="card" style="padding:8px"><div class="polist">${L.map(inspRowHTML).join('') || '<p class="muted">None.</p>'}</div></div>
    <details class="card" id="miDueC" ${IF.f === 'due' ? 'open' : ''}><summary><b>Units due for an inspection (${due.length})</b> <span class="small muted">not inspected in the last 12 months, or never</span></summary>
      ${due.length ? `<div class="tscroll" style="margin-top:8px"><table class="t"><thead><tr><th>Unit</th><th>Asset</th><th>Checklist</th><th>Last inspected</th><th></th></tr></thead><tbody>${due.map(({ a, last }) => `<tr><td><b>${esc(a.unit)}</b></td><td>${esc(assetLabel(a))}</td><td class="small">${esc(MAINT[maintFor(a)].name)}</td>
        <td>${last ? `<button class="link" type="button" data-insp="${last.id}">${esc(day(last.at))}</button>` : '<span class="tag amber">never</span>'}</td><td>${can ? `<button class="btn sm" type="button" data-midue="${esc(a.unit)}">Start</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="small muted">Every unit has been inspected in the last 12 months.</p>'}</details>
    <details class="card"><summary><b>Last inspection by unit</b> <span class="small muted">${(n => n + (n === 1 ? " unit" : " units"))(Object.keys(inspLast()).length)}</span></summary>${(r => r.length ? `<div class="tscroll" style="margin-top:8px"><table class="t"><thead><tr><th>Unit</th><th>Asset</th><th>Last inspected</th><th>By</th><th>Result</th><th>Work order</th></tr></thead><tbody>${r.map(x => { const a = assetById(x.assetId), b = inspItems(x).filter(i => i.v === 'A' || i.v === 'B');
      return `<tr><td><b>${esc(x.unit)}</b></td><td>${esc(a ? assetLabel(a) : '')}</td><td><button class="link" type="button" data-insp="${x.id}">${esc(day(x.at))}</button></td><td>${esc(pn(x.by))}</td><td>${b.length ? `<span class="tag ${b.some(i => i.v === 'A') ? 'red' : 'amber'}">${b.length} to fix</span>` : '<span class="tag green">all OK</span>'}</td><td>${x.woId ? `<button class="link" type="button" data-wo="${x.woId}">${esc(x.woNo || 'WO')}</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="small muted">No finished inspections yet.</p>')(Object.values(inspLast()).filter(x => !IF.cat || catOf(x.unit) === IF.cat).sort((a, b) => String(a.unit).localeCompare(String(b.unit), undefined, { numeric: true })))}</details>
    <details class="card"><summary><b>Print a blank checklist</b> <span class="small muted">to do an inspection on paper</span></summary><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">${Object.entries(MAINT).map(([k, t]) => `<button class="btn sm" data-miblank="${k}" type="button">${esc(t.name)}</button>`).join('')}</div></details>`;
  if ($('#miNew', p)) $('#miNew', p).onclick = () => inspStart();
  $$('[data-if]', p).forEach(b => b.onclick = () => { IF.f = b.dataset.if; inspTab(p); });
  $$('[data-ift]', p).forEach(b => b.onclick = () => { IF.f = b.dataset.ift === IF.f ? 'all' : b.dataset.ift; inspTab(p); if (IF.f === 'due') { const c = $('#miDueC', p); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
  $('#miCat', p).onchange = e => { IF.cat = e.target.value; inspTab(p); };
  const q = $('#miQ', p); q.oninput = () => { IF.q = q.value; inspTab(p); const n = $('#miQ', p); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
  $$('[data-insp]', p).forEach(b => b.onclick = () => viewInsp(b.dataset.insp));
  $$('[data-wo]', p).forEach(b => b.onclick = () => openWO(b.dataset.wo));
  $$('[data-midue]', p).forEach(b => b.onclick = () => inspStart(b.dataset.midue));
  $$('[data-miblank]', p).forEach(b => b.onclick = () => printSheet(null, b.dataset.miblank));
  $('#miRpt', p).onclick = () => CX.go && CX.go('rep:Fleet & Shop#minsp');
}
// Crew app: its own screen, before Work orders
export function crewInsp() {
  const keep = IF.f, filt = inspFiltHTML(); IF.f = keep;
  const d = dlg('Maintenance inspections', `${filt}<button class="btn primary full" id="ciNew" type="button">🔍 Start an inspection</button><div class="polist" style="margin-top:8px">${inspRows().map(inspRowHTML).join('') || '<p class="muted">None.</p>'}</div>`, [{ label: 'Close' }]);
  W.view = crewInsp;
  $('#ciNew', d).onclick = () => inspStart();
  $$('[data-if]', d).forEach(b => b.onclick = () => { IF.f = b.dataset.if; crewInsp(); });
  $$('[data-insp]', d).forEach(b => b.onclick = () => viewInsp(b.dataset.insp));
}
export function inspStart(unit) {
  dlg('🔍 Maintenance inspection', `<label class="f">Which unit?</label>${unitPick('miU', unit)}<div id="miT"></div>`,
    [{ label: 'Cancel' }, { label: 'Start inspection', cls: 'primary', run: async () => {
      const a = assetByUnit($('#miU').value); if (!a) return toast('Pick the unit', 'bad');
      const tpl = $('#miTpl') ? $('#miTpl').value : maintFor(a), id = CX.backend.newId(), now = Date.now();
      const x = { assetId: a.id, unit: a.unit, tpl, r: {}, misc: [], notes: '', meter: null, by: me(), at: now, status: 'draft' };
      try { await CX.backend.set('minsp/' + id, x); W.insp = [...W.insp.filter(y => y.id !== id), { id, ...x }]; inspGo(id); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  wirePick('miU');
  wireUnit('miU', a => { $('#miT').innerHTML = a ? `<label class="f" for="miTpl">Checklist</label><select id="miTpl">${Object.entries(MAINT).map(([k, t]) => `<option value="${k}" ${k === maintFor(a) ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>
    ${inspFor(a.id)[0] ? `<p class="small muted">Last inspected ${esc(day(inspFor(a.id)[0].at))} by ${esc(pn(inspFor(a.id)[0].by))}.</p>` : ''}` : ''; });
}
// Crew app (shop people): opening an inspection to work on it starts shop time on that unit, like ▶ Start on a work order.
const inspTimed = () => CX.app === 'crew' && canShop();
function inspGo(id) {
  const x = W.insp.find(y => y.id === id); if (!x) return;
  const run = myRun(); if (!inspTimed() || (run && run.inspId === id)) return inspForm(id);
  startTimer({ woId: '', inspId: id, woNo: inspNoOf({ ...x, id }), assetId: x.assetId, unit: x.unit, reopen: () => viewInsp(id) }, null, () => { toast(`Shop time started · ${x.unit}`); inspForm(id); });
}
function inspForm(id) {
  const x = W.insp.find(y => y.id === id); if (!x) return;
  const a = assetById(x.assetId), tpl = MAINT[x.tpl], r = { ...(x.r || {}) }, misc = [...(x.misc || [])], truck = a && a.cat === 'Trucks';
  const total = tpl.sections.reduce((n, [, it]) => n + it.length, 0);
  const d = dlg(`${x.unit} · ${tpl.name}`, `<p class="small" style="margin:0 0 4px">🕒 Started <b>${esc(day(x.at))} ${esc(t12(x.at))}</b>. The finish time is stamped when you sign and finish.</p><p class="small">${RATINGS.map(([k, l, c]) => `<span class="tag ${c}" style="margin:2px">${k}</span> ${esc(l)}`).join(' &nbsp; ')}</p>
    <div class="two"><div><label class="f" for="miM">${truck ? 'Odometer (km)' : 'Hours'}</label><input id="miM" type="number" inputmode="decimal" step="any" value="${esc(x.meter ?? (truck ? a && (a.odo ?? a.meter) : a && (a.hours ?? a.meter)) ?? '')}"></div>
      <div style="align-self:end"><button class="btn sm" id="ckAllC" type="button">Mark the rest C (OK)</button></div></div>
    <p class="small muted" id="miCnt"></p>
    ${tpl.sections.map(([sec, items], si) => `<h3 style="margin:14px 0 4px">${esc(sec)}</h3>${items.map((it, ii) => { const k = si + '.' + ii; return `<div class="ckitem"><span>${esc(it)}</span><span class="ckr">${RATINGS.map(([v, , c]) => `<button type="button" data-ck="${k}" data-v="${v}" class="${r[k] === v ? 'on ' + c : ''}">${v}</button>`).join('')}</span></div>`; }).join('')}`).join('')}
    <h3 style="margin:14px 0 4px">Other items</h3><div id="ckMisc">${misc.map(m => `<div class="small">${esc(m.t)}: <b>${esc(m.v)}</b></div>`).join('')}</div>
    <div class="row" style="gap:6px"><input id="ckMt" placeholder="Other item checked" style="flex:1"><select id="ckMv" style="width:auto">${RATINGS.map(([v]) => `<option>${v}</option>`).join('')}</select><button class="btn sm" id="ckMa" type="button">Add</button></div>
    <label class="f" for="ckN">Notes</label><textarea id="ckN" rows="2">${esc(x.notes || '')}</textarea>
    <label class="f">Inspector signature, ${esc(pn(me()))}</label><canvas id="miSig" width="520" height="150" style="width:100%;aspect-ratio:520/150;border:1px solid var(--line);border-radius:8px;background:#fff;touch-action:none"></canvas>
    <div class="row" style="justify-content:space-between"><span class="small muted">Sign with your finger. Needed to finish.</span><button class="btn sm" type="button" id="miSigC">Clear</button></div>`,
    [{ label: 'Save for later', run: () => save(false) }, { label: 'Finish inspection', cls: 'primary', run: () => save(true) }]);
  const sc = $('#miSig', d), sg = sc.getContext('2d'); sg.lineWidth = 2.4; sg.lineCap = 'round'; sg.lineJoin = 'round'; sg.strokeStyle = '#14202b'; let son = false;
  const spt = e => { const b = sc.getBoundingClientRect(); return [(e.clientX - b.left) * sc.width / b.width, (e.clientY - b.top) * sc.height / b.height]; };
  sc.onpointerdown = e => { son = true; sc.setPointerCapture(e.pointerId); const [px, py] = spt(e); sg.beginPath(); sg.moveTo(px, py); };
  sc.onpointermove = e => { if (!son) return; const [px, py] = spt(e); sg.lineTo(px, py); sg.stroke(); sc.dataset.ink = '1'; };
  sc.onpointerup = sc.onpointercancel = () => { son = false; };
  $('#miSigC', d).onclick = () => { sg.clearRect(0, 0, sc.width, sc.height); sc.dataset.ink = ''; };
  const cnt = () => { $('#miCnt').textContent = `${Object.keys(r).length} of ${total} items rated`; }; cnt();
  const paint = k => $$(`[data-ck="${k}"]`, d).forEach(b => b.className = r[k] === b.dataset.v ? 'on ' + RATINGS.find(y => y[0] === b.dataset.v)[2] : '');
  $$('[data-ck]', d).forEach(b => b.onclick = () => { const k = b.dataset.ck; if (r[k] === b.dataset.v) delete r[k]; else r[k] = b.dataset.v; paint(k); cnt(); });
  $('#ckAllC', d).onclick = () => { tpl.sections.forEach(([, items], si) => items.forEach((_, ii) => { const k = si + '.' + ii; if (!r[k]) { r[k] = 'C'; paint(k); } })); cnt(); };
  $('#ckMa', d).onclick = () => { const t = $('#ckMt').value.trim(); if (!t) return; misc.push({ t, v: $('#ckMv').value }); $('#ckMisc').insertAdjacentHTML('beforeend', `<div class="small">${esc(t)}: <b>${esc($('#ckMv').value)}</b></div>`); $('#ckMt').value = ''; };
  async function save(done) {
    if (done && Object.keys(r).length < total) return toast(`Rate every item first (${total - Object.keys(r).length} left), or tap “Mark the rest C”`, 'bad');
    if (done && !sc.dataset.ink) { sc.scrollIntoView({ block: 'center' }); return toast('Sign in the box to finish', 'bad'); }
    const mv = $('#miM').value, data = { r, misc, notes: $('#ckN').value.trim(), meter: mv === '' ? null : +mv }, sig = done ? sc.toDataURL('image/png') : null;
    const fin = async () => { const f = done ? { status: 'done', doneAt: Date.now(), sig, sigBy: me(), sigAt: Date.now() } : {};
      try { if (done) await CX.backend.update('minsp/' + id, f); W.insp = W.insp.map(y => y.id === id ? { ...y, ...data, ...f } : y); toast(done ? 'Inspection finished' : 'Saved: finish it later from Maintenance inspections'); }
      catch (e) { return toast(errText(e), 'bad'); }
      done ? inspStatus(id) : $('#woDlg').close(); };
    try { await CX.backend.update('minsp/' + id, data); W.insp = W.insp.map(y => y.id === id ? { ...y, ...data } : y); } catch (e) { return toast(errText(e), 'bad'); }
    // Shop time running on this inspection: stop it (photo of the work required) before saving / finishing.
    const run = myRun(); if (inspTimed() && run && run.inspId === id) return stopFlow(run, fin, { back: () => inspForm(id), why: done ? 'Finishing the inspection stops your shop time.' : 'Saving for later stops your shop time. It starts again when you continue.' });
    fin();
  }
}
// After finishing: any A (critical) or B items → ask what the unit's status is now, so Operations sees it right away.
function inspStatus(id) {
  const x = W.insp.find(y => y.id === id), a = x && assetById(x.assetId); if (!x || !a) return viewInsp(id);
  const bad = inspItems(x).filter(i => i.v === 'A' || i.v === 'B'), nA = bad.filter(i => i.v === 'A').length; if (!bad.length) return viewInsp(id);
  const cur = a.status || 'Operational', def = nA ? 'Non Operational' : cur === 'Operational' ? 'Operating with Defects' : cur;
  dlg(`Unit ${x.unit}: status now?`, `<p>${nA ? `<b>${nA} item${nA > 1 ? 's' : ''} rated A (critical: must repair)</b>` : ''}${nA && bad.length > nA ? ' and ' : ''}${bad.length > nA ? `${bad.length - nA} rated B (signs of wear)` : ''}.</p>
    <p class="small">It’s ${esc(cur)} now. ${nA ? 'With a critical item, it usually shouldn’t be used until it’s fixed.' : 'B items can usually wait for the repair, but you decide.'}</p>
    ${ASTAT.map(st => `<label class="chk" style="display:flex;margin:6px 0"><input type="radio" name="miSt" value="${esc(st)}" ${st === def ? 'checked' : ''}> ${esc(st)}${st === cur ? ' <span class="small muted">(no change)</span>' : ''}</label>`).join('')}
    <p class="small muted">It goes back to Operational when the mechanic records the work on the work order.</p>`,
    [{ label: 'Save', cls: 'primary', run: async () => { const st = ($$('[name="miSt"]').find(y => y.checked) || {}).value || cur;
      if (st !== cur) try { await CX.backend.update('assets/' + a.id, { status: st, statusAt: Date.now(), log: [...(a.log || []), { by: me(), at: Date.now(), what: `Maintenance inspection ${inspNoOf(x)}: ${st}` }] }); toast(`${x.unit} marked ${st}`); } catch (e) { toast(errText(e), 'bad'); }
      try { await CX.backend.update('minsp/' + id, { astat: st }); W.insp = W.insp.map(y => y.id === id ? { ...y, astat: st } : y); } catch (e) {}
      viewInsp(id); } }]);
}
export function viewInsp(id) {
  const x = W.insp.find(y => y.id === id); if (!x) return toast('That inspection isn’t loaded', 'bad');
  const items = inspItems(x), bad = items.filter(i => i.v === 'A' || i.v === 'B'), shop = canShop(), tpl = MAINT[x.tpl] || { name: 'Maintenance inspection' };
  const d = dlg(`${inspNoOf(x)} · ${x.unit}`, `<p class="small muted" style="margin-top:0">${esc(tpl.name)} · ${esc(day(x.at))} · 🕒 ${esc(inspTimes(x))} · ${esc(pn(x.by))}${x.meter != null ? ' · meter ' + esc(x.meter) : ''}</p>
    ${x.status !== 'done' ? '<div class="banner warn">Not finished yet.</div>' : ''}
    ${(tl => tl.length ? `<h3>Shop time · ${hrsTxt(tl.reduce((a, t) => a + tMs(t), 0) / 36e5)}</h3><ul class="tclist">${tl.map(t => `<li>${esc(pn(t.pid))} · ${esc(day(t.startMs))} ${esc(t12(t.startMs))} – ${t.endMs ? esc(t12(t.endMs)) : '<b>running</b>'} (${hrsTxt(tMs(t) / 36e5)})${t.note ? ` · 📝 ${esc(t.note)}` : ''}${t.photo ? ` · <button class="link small" type="button" data-wtph="${t.id}">📷 Photo of the work</button>` : ''}</li>`).join('')}</ul>` : '')(W.times.filter(t => t.inspId === x.id).sort((a, b) => a.startMs - b.startMs))}
    <h3>Needs work (${bad.length})</h3>${bad.length ? `<ul class="tclist">${bad.map(i => `<li><span class="tag ${i.v === 'A' ? 'red' : 'amber'}">${i.v}</span> ${esc(i.t)} <span class="small muted">${esc(i.sec)}</span></li>`).join('')}</ul>` : '<p class="small">Nothing rated A or B. 👍</p>'}
    ${x.notes ? `<p><b>Notes:</b> ${esc(x.notes)}</p>` : ''}
    ${x.woNo ? `<p>Work order: <button class="link" type="button" data-wo="${x.woId}">${esc(x.woNo)}</button></p>` : ''}
    <details><summary class="small">All ${items.length} items</summary>${items.map(i => `<div class="small">${esc(i.sec)} · ${esc(i.t)}: <b>${esc(i.v)}</b></div>`).join('')}</details>`,
    [{ label: '🖨 Print', run: () => printInsp(x) }, ...(x.woId && woById(x.woId) ? [{ label: `🖨 Print with ${x.woNo || 'work order'}`, run: () => printInsp(x, true) }] : []),
      ...(x.status !== 'done' && shop ? [{ label: 'Continue', cls: 'primary', run: () => inspGo(id) }] : []),
      ...(x.status === 'done' && bad.length && !x.woId && shop ? [{ label: `🔧 Create work order (${bad.length} repair${bad.length > 1 ? 's' : ''})`, cls: 'primary', run: () => inspToWO(x, bad) }] : []),
      ...(isOwner(mePerson()) || canCheck() ? [{ label: 'Delete', cls: 'danger', two: 'Tap again to delete', run: async () => { try { await CX.backend.del('minsp/' + id); W.insp = W.insp.filter(y => y.id !== id); toast('Deleted'); $('#woDlg').close(); } catch (e) { toast(errText(e), 'bad'); } } }] : [])]);
  $$('[data-wo]', d).forEach(b => b.onclick = () => openWO(b.dataset.wo));
  wireTimePhotos(d);
}
async function inspToWO(x, bad) {
  const a = assetById(x.assetId), crit = bad.some(i => i.v === 'A');
  try {
    const wo = await createWO({ assetId: x.assetId, unit: x.unit, kind: 'repair', src: 'inspection', pri: crit ? 'high' : 'normal', title: `Repairs from maintenance inspection ${inspNoOf(x)}`,
      desc: bad.map(i => `${i.v}: ${i.t}`).join('\n'), repairs: bad.map(i => ({ t: i.t, done: false, from: 'inspection ' + i.v })), inspId: x.id, inspNo: inspNoOf(x) });
    await CX.backend.update('minsp/' + x.id, { woId: wo.id, woNo: wo.no }); W.insp = W.insp.map(y => y.id === x.id ? { ...y, woId: wo.id, woNo: wo.no } : y);
    toast(`${wo.no} created with ${bad.length} repair${bad.length > 1 ? 's' : ''}`);
    if (crit && a && !x.astat && a.status !== 'Non Operational') return dlg('Take the unit out of service?', `<p>${esc(x.unit)} has ${bad.filter(i => i.v === 'A').length} item${bad.filter(i => i.v === 'A').length > 1 ? 's' : ''} rated <b>A (critical: must repair)</b>.</p>`,
      [{ label: 'Leave it as is', run: () => openWO(wo.id) }, { label: 'Mark Non Operational', cls: 'danger', run: async () => { try { await CX.backend.update('assets/' + a.id, { status: 'Non Operational', statusAt: Date.now() }); toast(x.unit + ' marked Non Operational'); } catch (e) { toast(errText(e), 'bad'); } openWO(wo.id); } }]);
    openWO(wo.id);
  } catch (e) { toast(errText(e), 'bad'); }
}

// Finished work orders waiting for the Shop Foreman / office to check and close.
export const woToClose = () => canClose() ? W.wos.filter(w => w.status === 'done').length : 0;

/* ---------- New repair requests: My day alert (shop people, and anyone it was sent to) + Fleet & Shop card + printable report ----------
   A crew's repair request is already a work order (WO-###, source "Repair request"), so the report carries that number and
   prints straight onto the work order. "Got it" hides it from that person's My day only; it stays on the Fleet & Shop card until
   the work order moves past New. */
const rrNew = () => (W.wos || []).filter(w => w.src === 'report' && w.status === 'new').sort((a, b) => (b.at || 0) - (a.at || 0));   // newest first
const rrAge = ms => { const m = Math.round((Date.now() - ms) / 6e4); return m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
const rrRow = (w, myDay) => { const a = assetById(w.assetId);
  return `<div class="rrrow"><div class="rrtx"><b>${esc(w.no)}</b> · Unit <b>${esc(w.unit || '')}</b>${a ? ` <span class="muted">${esc(assetLabel(a))}</span>` : ''} ${w.where === 'field' ? '<span class="tag red" style="margin:0">🚧 Field repair</span>' : '<span class="tag amber" style="margin:0">🏭 Shop repair</span>'}${w.astat ? ` <span class="small muted">· ${esc(w.astat)}</span>` : ''}
    <div class="small">${esc((w.desc || w.title || '').split('\n')[0].slice(0, 140))}</div>${myDay ? rrSeen(w) : ''}<div class="small muted">from ${esc(pn(w.by))} · ${esc(rrAge(w.at))}${w.nPhotos ? ` · 📷 ${w.nPhotos}` : ''}${w.where === 'field' && w.loc ? ` · <a href="${esc(mapUrl(w.loc))}" target="_blank" rel="noopener">map ↗</a>` : ''}</div></div>
    <span class="row" style="gap:4px;flex-wrap:wrap">${w.where === 'field' ? (w.loc ? `<a class="btn sm" href="${esc(mapUrl(w.loc))}" target="_blank" rel="noopener" style="background:#b91c1c;color:#fff;border-color:#b91c1c">📍 Pin</a>` : '<span class="btn sm" style="opacity:.6;cursor:default" title="The crew hasn’t sent a location yet">📍 No pin yet</span>') : ''}<button class="btn sm" type="button" data-rrp="${w.id}">🖨 Report</button><button class="btn sm primary" type="button" data-rro="${w.id}">Open ›</button>${myDay ? `<button class="btn sm" type="button" data-rrk="${w.id}">Got it</button>` : ''}</span></div>`; };
// Field repairs (fix it where it is: a crew waiting with a down unit) are an urgent alert at the top of My day, between Notices and
// the forecast; shop repairs stay in the alerts under the tiles.
// Field repairs: everyone in the office until they tap Got it. Shop repairs: shop people and anyone it was sent to.
const rrMine = () => rrNew().filter(w => !(w.seenBy || {})[me()] && (w.where === 'field' || canShop() || (w.notify || []).includes(me())));
const rrSeen = w => { const s = Object.entries(w.seenBy || {}).filter(([id]) => id !== me()).sort((a, b) => a[1] - b[1]);
  return w.where === 'field' ? `<div class="small" style="margin-top:2px">${s.length ? '✓ Got it: ' + s.map(([id, t]) => esc(pn(id)) + ' ' + esc(t12(t))).join(', ') : '<b style="color:#b91c1c">Nobody has tapped Got it yet</b>'}</div>` : ''; };
export function rrUrgentHTML() {
  const L = rrMine().filter(w => w.where === 'field');
  if (!L.length) return '';
  return `<div class="card rrcard rrurgent" role="alert"><b>🚨 ${L.length === 1 ? 'Field repair: a crew needs help' : L.length + ' field repairs: crews need help'}</b>${L.map(w => rrRow(w, true)).join('')}</div>`;
}
// Shop repairs (bring it in) on My day: the Shop Foreman only. Everyone else gets only the red field-repair alert.
export function rrAlertHTML() {
  if (groupId(mePerson()) !== 'shop') return '';
  const L = rrMine().filter(w => w.where !== 'field');
  if (!L.length) return '';
  return `<div class="card rrcard"><b>🛠️ ${L.length === 1 ? 'New repair request' : L.length + ' new repair requests'}</b>${L.map(w => rrRow(w, true)).join('')}</div>`;
}
export function rrFleetHTML() {
  const L = rrNew(); if (!L.length) return '';
  return `<div class="card rrcard" id="fd_rr"><h3 style="margin:0 0 4px">🛠️ New repair requests from crews (${L.length})</h3><p class="small muted" style="margin:0">Each one is already a work order. Open it to assign it, or print the report to attach.</p>${L.map(w => rrRow(w, false)).join('')}</div>`;
}
export function wireRR(p) {
  $$('[data-rrp]', p).forEach(b => b.onclick = () => { const w = W.wos.find(x => x.id === b.dataset.rrp); if (w) printRepairRequest(w); });
  $$('[data-rro]', p).forEach(b => b.onclick = () => openWO(b.dataset.rro));
  $$('[data-rrk]', p).forEach(b => b.onclick = async () => { const w = W.wos.find(x => x.id === b.dataset.rrk); if (!w) return; b.disabled = true;
    try { await CX.backend.update('wos/' + w.id, { seenBy: { ...(w.seenBy || {}), [me()]: Date.now() } }); } catch (e) { toast(errText(e), 'bad'); b.disabled = false; } });
}
// A small map picture for the printout: OpenStreetMap tiles around the pin, drawn onto a canvas with a red pin in the middle.
async function staticMap(loc, z = 16, W2 = 600, H2 = 380) {
  const n = 2 ** z, xf = (loc.lon + 180) / 360 * n, lat = loc.lat * Math.PI / 180, yf = (1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2 * n;
  const cx = xf * 256, cy = yf * 256, x0 = cx - W2 / 2, y0 = cy - H2 / 2, cv = document.createElement('canvas'); cv.width = W2; cv.height = H2; const g = cv.getContext('2d');
  g.fillStyle = '#e8ecef'; g.fillRect(0, 0, W2, H2);
  const tiles = []; for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x0 + W2) / 256); tx++) for (let ty = Math.floor(y0 / 256); ty <= Math.floor((y0 + H2) / 256); ty++) tiles.push([tx, ty]);
  await Promise.all(tiles.map(([tx, ty]) => new Promise(res => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { g.drawImage(im, tx * 256 - x0, ty * 256 - y0); res(); }; im.onerror = res; im.src = `https://tile.openstreetmap.org/${z}/${tx}/${ty}.png`; setTimeout(res, 6000); })));
  const px = W2 / 2, py = H2 / 2; g.fillStyle = '#b91c1c'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(px, py - 18, 11, Math.PI, 0); g.lineTo(px, py); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(px, py - 18, 4, 0, 2 * Math.PI); g.fill();
  g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(W2 - 150, H2 - 16, 150, 16); g.fillStyle = '#333'; g.font = '10px sans-serif'; g.fillText('© OpenStreetMap contributors', W2 - 146, H2 - 5);
  return cv.toDataURL('image/jpeg', .85);
}
// The report: one page per request, photos included, work order number on top. Shop notes and sign-off go on the work order itself.
export async function printRepairRequest(w) {
  const win = docWin(`${w.no} repair request`); if (win) win.document.write('<p style="font:14px sans-serif;padding:20px">Getting the photos ready…</p>');
  const ps = w.nPhotos ? await Promise.all(Array.from({ length: w.nPhotos }, (_, i) => CX.backend.get(`wophotos/${w.id}~${i + 1}`).catch(() => null))) : [];
  const a = assetById(w.assetId), truck = a && a.cat === 'Trucks', when = new Date(w.at).toLocaleString('en-CA', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  const imgs = ps.filter(p => p && p.img && !p.noPrint), mapImg = w.where === 'field' && w.loc ? await staticMap(w.loc).catch(() => '') : '';
  const html = head(`Repair request · ${w.no}`, `${w.where === 'field' ? 'Field repair (fix it where it is)' : 'Shop repair (bring it in)'} · attach to work order ${w.no}`)
    + `<div class="sumbar"><div><span>Unit</span><b>${esc(w.unit || '')}</b><div class="muted">${esc(a ? assetLabel(a) : '')}</div></div>
      <div><span>Work order</span><b>${esc(w.no)}</b></div>
      <div><span>Priority</span><span class="pill ${w.pri === 'urgent' ? 'red' : 'grey'}">${esc((PRI[w.pri] || ['Normal'])[0])}</span></div>
      <div><span>Can it be used?</span><b style="font-size:12px">${esc(w.astat || '–')}</b></div></div>
    <div class="info"><div><span>Reported by</span>${esc(pn(w.by))}</div><div><span>When</span>${esc(when)}</div><div><span>Sent to</span>${esc((w.notify || []).map(id => pn(id).split(' ')[0]).join(', ') || 'the shop')}</div>
      <div><span>Serial / VIN</span>${esc(a && a.vin || '–')}</div><div><span>${truck ? 'Odometer' : 'Hours'}</span>${esc(a ? String((truck ? (a.odo ?? a.meter) : (a.hours ?? a.meter)) ?? '–') : '–')}</div>
      <div><span>Location</span>${w.where === 'field' && w.loc ? `${esc(w.loc.lat.toFixed(5))}, ${esc(w.loc.lon.toFixed(5))}` : w.where === 'shop' ? 'Shop' : '–'}</div></div>
    ${w.where === 'field' ? `<h2>Location (GPS)</h2>${w.loc ? `<div class="rrloc">${mapImg ? `<img src="${mapImg}" alt="Map">` : ''}<div><b>${esc(w.loc.lat.toFixed(6))}, ${esc(w.loc.lon.toFixed(6))}</b>${w.loc.acc ? `<div class="muted">within ${esc(w.loc.acc)} m</div>` : ''}${w.locAt ? `<div class="muted">pin sent ${esc(new Date(w.locAt).toLocaleString('en-CA', { weekday: 'short', hour: 'numeric', minute: '2-digit' }))}</div>` : `<div class="muted">pin sent with the request</div>`}<div style="margin-top:4px"><a href="${esc(mapUrl(w.loc))}">${esc(mapUrl(w.loc))}</a></div></div></div>` : '<p class="muted">No location was sent with this request.</p>'}` : ''}
    <h2>What’s wrong</h2><p class="pre" style="margin:4px 0;font-size:12px">${esc(w.desc || w.title || '')}</p>
    ${imgs.length ? `<h2>Photos (${imgs.length})</h2><div class="rrph">${imgs.map((p, i) => `<figure><img src="${p.img}" alt="Photo ${i + 1}"><figcaption>Photo ${i + 1}</figcaption></figure>`).join('')}</div>` : '<h2>Photos</h2><p class="muted">No photos were sent with this request.</p>'}
    <style>.rrloc{display:flex;gap:12px;align-items:flex-start;margin:6px 0;font-size:12px}.rrloc img{width:300px;height:190px;object-fit:cover;border:1px solid #c9d3cb;border-radius:4px}.rrloc a{color:#1d5fa8;word-break:break-all}.rrph{display:grid;grid-template-columns:repeat(${Math.min(3, Math.max(1, imgs.length))},1fr);gap:8px;margin:6px 0}.rrph figure{margin:0;border:1px solid #c9d3cb;border-radius:4px;padding:4px;break-inside:avoid}.rrph img{width:100%;max-height:${imgs.length > 1 ? 230 : 380}px;object-fit:contain;display:block}.rrph figcaption{font-size:10px;color:#5b6a77;text-align:center;margin-top:2px}</style>`;
  printDoc(`${w.no} repair request`, `<section class="pg">${html}</section>`, { win });
}

// The printed maintenance inspection: logo header, unit and times, what needs work, the A–D checklist, notes and signature.
export function inspSheetHTML(x) {
  const tpl = MAINT[x.tpl] || { name: 'Maintenance inspection' }, bad = inspItems(x).filter(i => i.v === 'A' || i.v === 'B');
  return head(tpl.name, `${esc(inspNoOf(x))}`) + `<div class="info"><div><span>Unit</span><b>${esc(x.unit)}</b></div><div><span>Inspected by</span>${esc(pn(x.by))}</div><div><span>Date</span>${esc(day(x.at))}</div><div><span>Started</span>${esc(t12(x.at))}</div><div><span>Finished</span>${inspEnd(x) ? esc((new Date(inspEnd(x)).toDateString() === new Date(x.at).toDateString() ? '' : day(inspEnd(x)) + ' ') + t12(inspEnd(x))) : '–'}</div><div><span>Shop time</span>${(tl => tl.length ? esc(hm2(tl.reduce((a, t) => a + tMs(t), 0))) : inspEnd(x) ? esc(hm2(inspEnd(x) - x.at)) : '–')(W.times.filter(t => t.inspId === x.id))}</div><div><span>Hours / km</span>${esc(x.meter ?? '–')}</div><div><span>Work order</span>${esc(x.woNo || '–')}</div><div><span>Status</span>${x.status === 'done' ? 'Finished' : 'Not finished'}</div></div>
        <h2>Needs work (${bad.length})</h2>${bad.length ? `<p style="margin:4px 0">${bad.map(i => `<span class="pill ${i.v === 'A' ? 'red' : 'amber'}">${i.v}</span> ${esc(i.t)} <span class="muted">(${esc(i.sec)})</span>`).join(' &nbsp; ')}</p>` : '<p style="margin:4px 0">Nothing rated A or B.</p>'}
        <h2>Checklist</h2><div class="ckc">${checklistHTML(x.tpl, { r: x.r, misc: x.misc }, 3, false)}</div>` + (x.notes ? `<h2>Notes</h2><p>${esc(x.notes)}</p>` : '') + `<div class="sigline"><div>${x.sig ? `<img src="${x.sig}" alt="">` : '<span class="sigblank"></span>'}<span>Inspector: ${esc(pn(x.sigBy || x.by))}${x.sigAt ? ' · signed ' + esc(day(x.sigAt)) + ' ' + esc(t12(x.sigAt)) : ''}</span></div>${x.astat ? `<div><b>Unit status after inspection:</b> ${esc(x.astat)}</div>` : ''}</div>`;
}
const woById = id => W.wos.find(w => w.id === id);
// One inspection, or the inspection and its work order together (each on its own page). wo can be passed in when it isn't loaded here.
export async function printInsp(x, withWO = false, wo = null) {
  const w = withWO ? (wo || woById(x.woId)) : null;
  if (!w) return printWin(inspNoOf(x), inspSheetHTML(x));
  printDoc(`${inspNoOf(x)} and ${w.no}`, `<section class="pg page">${inspSheetHTML(x)}</section><section class="pg page">${woSheetHTML(w)}</section>`);
}
// Several inspections in one printout (Reports), each on its own page, with its work order after it if asked.
export function printInspList(list, withWO, wos = []) {
  if (!list.length) return toast('No inspections to print', 'bad');
  printDoc(`Maintenance inspections (${list.length})`, list.map(x => { const w = withWO && x.woId ? (woById(x.woId) || wos.find(y => y.id === x.woId)) : null;
    return `<section class="pg page">${inspSheetHTML(x)}</section>${w ? `<section class="pg page">${woSheetHTML(w)}</section>` : ''}`; }).join(''));
}
export { inspNoOf, inspItems };
export const inspLoaded = id => W.insp.some(x => x.id === id);
