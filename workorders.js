// Shop: pre-use inspections, repair reports and work orders.
// A work order starts from a crew report, a failed pre-use item, scheduled maintenance (service due) or the office/shop.
// It carries: what's wrong, repairs to do, an optional maintenance checklist (A–D), parts (POs), the record of work, and the office check.
import { $, $$, esc, t12, day, toast, errText, twoTap, shrinkPhoto, getGeo } from './common.js';
import { groupsCfg, groupOf } from './groups.js';
import { assetList, assetByUnit, assetLabel } from './assets.js';
import { MAINT, maintFor, PREUSE, preuseFor, RATINGS } from './checklists.js';
import { allPOs, newPO, openPO } from './purchasing.js';
import { header, printDoc } from './printkit.js';
import { CATS, assetPapers } from './assets.js';

const DAY = 864e5;
export const WO_ST = { new: ['New', 'amber'], progress: ['In progress', 'blue'], parts: ['Waiting for parts', 'amber'], done: ['Done – office to check', 'green'], closed: ['Closed', 'grey'], cancelled: ['Cancelled', 'grey'] };
const PRI = { urgent: ['Urgent – unit down', 'red'], high: ['High', 'amber'], normal: ['Normal', 'blue'], low: ['Low', 'grey'] };
const KIND = { repair: 'Repair', scheduled: 'Scheduled maintenance', inspection: 'Inspection' };
const SRC = { report: 'Crew report', preuse: 'Pre-use inspection', schedule: 'Service due', shop: 'Shop / office' };
const ASTAT = ['Operational', 'Operating with Defects', 'Non Operational', 'On Hold'];
const W = { wos: [], pre: [], gcfg: groupsCfg(null), unsubs: [], filter: 'open', q: '', preDay: null };
let CX = null;
const me = () => CX.me();
const mePerson = () => CX.people().find(p => p.id === me()) || {};
export const canShop = () => !!groupOf(W.gcfg, mePerson()).assets;
const canCheck = () => !!groupOf(W.gcfg, mePerson()).office;
const pn = id => CX.pname(id);
const assetById = id => assetList().find(a => a.id === id) || null;
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ymdMs = s => { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
const tag = ([l, c]) => `<span class="tag ${c}" style="margin:2px 4px 2px 0">${esc(l)}</span>`;
const isOpen = w => !['closed', 'cancelled'].includes(w.status);
export const allWOs = () => W.wos;
export const wosFor = assetId => W.wos.filter(w => w.assetId === assetId);

export function startWO(ctx) {
  stopWO(); CX = ctx; const be = ctx.backend, fail = () => {};
  W.unsubs.push(be.watch('meta/groups', d => { W.gcfg = groupsCfg(d); resub(); }, () => resub()));
  return stopWO;
}
let sub = [], subKey = null;
function resub() {
  const key = canShop() || canCheck() ? 'all' : 'mine'; if (key === subKey) return; subKey = key; sub.forEach(u => u()); sub = [];
  const be = CX.backend, after = () => { CX.changed && CX.changed(); const ae = document.activeElement; if (W.view && $('#woDlg') && $('#woDlg').open && !(ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName) && $('#woDlg').contains(ae))) W.view(); };
  sub.push(be.watchList('wos', key === 'all' ? [['at', '>=', Date.now() - 400 * DAY]] : [['by', '==', me()]], ws => { W.wos = ws.sort(woSort); after(); }, () => {}));
  sub.push(be.watchList('preuse', key === 'all' ? [['at', '>=', Date.now() - 45 * DAY]] : [['by', '==', me()]], ps => { W.pre = ps.sort((a, b) => b.at - a.at); after(); }, () => {}));
}
export function stopWO() { W.unsubs.forEach(u => { try { u(); } catch (e) {} }); W.unsubs = []; sub.forEach(u => u()); sub = []; subKey = null; }
const PRIO = { urgent: 0, high: 1, normal: 2, low: 3 };
const woSort = (a, b) => (isOpen(b) - isOpen(a)) || (PRIO[a.pri] ?? 2) - (PRIO[b.pri] ?? 2) || (b.at || 0) - (a.at || 0);

/* ---------- Dialog ---------- */
function dlg(title, body, buttons) {
  let d = $('#woDlg');
  if (!d) { d = document.createElement('dialog'); d.id = 'woDlg'; d.className = 'podlg'; d.innerHTML = '<div class="dh"></div><div class="db"></div><div class="df"></div>'; document.body.appendChild(d); d.addEventListener('close', () => { W.view = null; }); }
  W.view = null; $('.dh', d).textContent = title; $('.db', d).innerHTML = body; const f = $('.df', d); f.innerHTML = '';
  for (const b of buttons) { const el = document.createElement('button'); el.type = 'button'; el.className = 'btn ' + (b.cls || ''); el.textContent = b.label; if (b.two) twoTap(el, b.two, () => b.run(d)); else el.onclick = () => b.run ? b.run(d) : d.close(); f.appendChild(el); }
  if (!d.open) d.showModal(); $('.db', d).scrollTop = 0; return d;
}
const unitInput = (id, val) => `<input id="${id}" list="${id}L" value="${esc(val || '')}" placeholder="Unit #, e.g. HV-021" autocomplete="off" autocapitalize="characters"><div class="small muted" id="${id}Lb"></div>
  <datalist id="${id}L">${assetList().filter(a => a.active !== false).map(a => `<option value="${esc(a.unit)}">${esc(assetLabel(a) + (a.desc && a.desc !== a.type ? ' · ' + a.desc : ''))}</option>`).join('')}</datalist>`;
function wireUnit(id, onPick) {
  const el = $('#' + id), show = () => { const a = assetByUnit(el.value); $('#' + id + 'Lb').innerHTML = a ? `<b>${esc(assetLabel(a))}</b>${a.status && a.status !== 'Operational' ? ' · ' + esc(a.status) : ''}` : el.value ? 'Not in the asset list' : ''; onPick && onPick(a); };
  el.oninput = show; show();
}
async function photosFrom(input, prefix, max) {
  const out = [];
  for (const f of [...input.files].slice(0, max)) out.push(await shrinkPhoto(f, prefix + ' · ' + day(Date.now()) + ' ' + t12(Date.now())));
  return out;
}
const recentUnits = () => { try { return JSON.parse(localStorage.getItem('hl-recent-units') || '[]'); } catch (e) { return []; } };
const rememberUnit = u => { try { localStorage.setItem('hl-recent-units', JSON.stringify([u, ...recentUnits().filter(x => x !== u)].slice(0, 6))); } catch (e) {} };

/* ---------- Crew app: Equipment menu ---------- */
export function equipMenu() {
  const today = ymd(new Date()), mineToday = W.pre.filter(p => p.by === me() && p.day === today);
  const myOpen = W.wos.filter(w => isOpen(w) && (w.by === me() || w.tech === me()));
  const shopOpen = canShop() ? W.wos.filter(isOpen) : [];
  dlg('Equipment', `<div class="acts" style="display:grid;gap:8px">
      <button class="btn primary full" id="eqPre" type="button">✅ Pre-use inspection</button>
      <button class="btn full" id="eqRep" type="button">⚠️ Report a problem / request a repair</button>
      ${canShop() ? '<button class="btn full" id="eqPap" type="button">📷 Unit photos, insurance & registration</button>' : ''}
      <button class="btn full" id="eqList" type="button">🔧 ${canShop() ? `Work orders (${shopOpen.length} open)` : `My reports (${myOpen.length} open)`}</button></div>
    ${mineToday.length ? `<p class="small">Today you inspected: ${mineToday.map(p => `<b>${esc(p.unit)}</b>${p.fails && p.fails.length ? ' ⚠️' : ' ✓'}`).join(', ')}</p>` : '<p class="small muted">Do a pre-use inspection on each unit before you use it.</p>'}`, [{ label: 'Close' }]);
  $('#eqPre').onclick = () => preuseForm();
  $('#eqRep').onclick = () => reportForm();
  $('#eqList').onclick = () => crewList();
  const pp = $('#eqPap'); if (pp) pp.onclick = () => assetPapers();
}

/* ---------- Pre-use inspection ---------- */
export function preuseForm(unit) {
  const rec = recentUnits();
  dlg('Pre-use inspection', `<label class="f" for="puU">Unit</label>${unitInput('puU', unit)}
    ${rec.length ? `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">${rec.map(u => `<button class="btn sm" data-ru="${esc(u)}" type="button">${esc(u)}</button>`).join('')}</div>` : ''}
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
      const photos = $('#puP').files.length ? await photosFrom($('#puP'), asset.unit, 2) : [], geo = await getGeo(), id = CX.backend.newId(), now = Date.now();
      let wo = null;
      if (fails.length || status !== 'Operational') wo = await createWO({ assetId: asset.id, unit: asset.unit, kind: 'repair', src: 'preuse', pri: status === 'Non Operational' ? 'urgent' : 'normal',
        title: fails.length ? 'Pre-use defects: ' + fails.join(', ') : 'Pre-use: ' + status, desc: defects, astat: status, repairs: fails.map(f => ({ t: f, done: false })), photos, preuseId: id });
      await CX.backend.set('preuse/' + id, { assetId: asset.id, unit: asset.unit, kind, day: ymd(new Date(now)), at: now, by: me(), geo: geo || null, job: $('#puJ').value.trim(), meter, meterKind: truck ? 'km' : 'hrs',
        items: items.map((it, i) => ({ t: it, ok: ans[i] })), fails, defects, status, woId: wo ? wo.id : null, woNo: wo ? wo.no : null });
      const ch = {}; if (meter != null) ch[truck ? 'odo' : 'hours'] = meter;
      if (status !== (asset.status || 'Operational') && (status !== 'Operational' || !W.wos.some(w => w.assetId === asset.id && isOpen(w)))) ch.status = status;
      if (Object.keys(ch).length) await CX.backend.update('assets/' + asset.id, { ...ch, log: [...(asset.log || []), { by: me(), at: now, what: `Pre-use inspection${ch.status ? ': ' + ch.status : ''}${meter != null ? ` · ${truck ? 'km' : 'hours'} ${meter}` : ''}` }] });
      rememberUnit(asset.unit);
      toast(wo ? `Saved. ${wo.no} opened for the shop.` : `${asset.unit} inspected: all OK`);
      equipBack();
    } catch (e) { toast(errText(e), 'bad'); if (btn) { btn.disabled = false; btn.textContent = 'Submit'; } }
  }
}
const equipBack = () => CX.app === 'crew' ? equipMenu() : $('#woDlg').close();

/* ---------- Report a problem ---------- */
export function reportForm(unit) {
  dlg('Report a problem', `<label class="f" for="rpU">Unit</label>${unitInput('rpU', unit)}
    <label class="f" for="rpD">What’s wrong?</label><textarea id="rpD" rows="3" placeholder="e.g. Hydraulic leak at the bucket cylinder, getting worse"></textarea>
    <label class="f" for="rpS">Can it be used?</label><select id="rpS">${ASTAT.slice(1).map(s => `<option>${esc(s)}</option>`).join('')}</select>
    <label class="f">Photos (up to 3)</label><input id="rpP" type="file" accept="image/*" capture="environment" multiple>`,
    [{ label: 'Cancel', run: () => equipBack() }, { label: 'Send to shop', cls: 'primary', run: async () => {
      const a = assetByUnit($('#rpU').value), desc = $('#rpD').value.trim(), st = $('#rpS').value;
      if (!a) return toast('Pick the unit from the list', 'bad'); if (!desc) return toast('Say what’s wrong', 'bad');
      try {
        const photos = $('#rpP').files.length ? await photosFrom($('#rpP'), a.unit, 3) : [];
        const wo = await createWO({ assetId: a.id, unit: a.unit, kind: 'repair', src: 'report', pri: st === 'Non Operational' ? 'urgent' : 'normal', title: desc.split('\n')[0].slice(0, 80), desc, astat: st, photos });
        if (st !== a.status) await CX.backend.update('assets/' + a.id, { status: st, log: [...(a.log || []), { by: me(), at: Date.now(), what: `${wo.no}: ${st}` }] });
        rememberUnit(a.unit); toast(`${wo.no} sent to the shop`); equipBack();
      } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  wireUnit('rpU');
}

/* ---------- Create ---------- */
async function createWO(d) {
  const seq = await CX.backend.get('meta/woSeq'), n = ((seq && seq.n) || 1000) + 1; await CX.backend.set('meta/woSeq', { n });
  const id = CX.backend.newId(), now = Date.now(), { photos = [], ...rest } = d;
  const wo = { no: 'WO-' + n, by: me(), at: now, status: 'new', pri: 'normal', tech: null, due: '', repairs: [], desc: '', nPhotos: photos.length, log: [{ by: me(), at: now, what: 'Opened (' + (SRC[d.src] || d.src) + ')' }], ...rest };
  await CX.backend.set('wos/' + id, wo);
  for (let i = 0; i < photos.length; i++) await CX.backend.set(`wophotos/${id}~${i + 1}`, { img: photos[i], by: me(), at: now });
  return { id, ...wo };
}
export function newWOForm(pre = {}) {
  const techs = CX.people().filter(p => p.active !== false && groupOf(W.gcfg, p).assets);
  dlg('New work order', `<label class="f" for="nwU">Unit</label>${unitInput('nwU', pre.unit)}
    <div class="two"><div><label class="f" for="nwK">Kind</label><select id="nwK">${Object.entries(KIND).map(([k, l]) => `<option value="${k}" ${k === (pre.kind || 'repair') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      <div><label class="f" for="nwP">Priority</label><select id="nwP">${Object.entries(PRI).map(([k, [l]]) => `<option value="${k}" ${k === (pre.pri || 'normal') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div></div>
    <label class="f" for="nwT">Title</label><input id="nwT" value="${esc(pre.title || '')}" placeholder="e.g. 250 hr service, replace cutting edge">
    <label class="f" for="nwD">Details</label><textarea id="nwD" rows="3">${esc(pre.desc || '')}</textarea>
    <div class="two"><div><label class="f" for="nwA">Assign to</label><select id="nwA"><option value="">–</option>${techs.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></div>
      <div><label class="f" for="nwDue">Target date</label><input id="nwDue" type="date" value="${esc(pre.due || '')}"></div></div>
    <label class="chk"><input type="checkbox" id="nwC" ${pre.kind === 'scheduled' || pre.kind === 'inspection' ? 'checked' : ''}> Add the maintenance inspection checklist for this kind of unit</label>`,
    [{ label: 'Cancel' }, { label: 'Create', cls: 'primary', run: async () => {
      const a = assetByUnit($('#nwU').value), title = $('#nwT').value.trim(); if (!a) return toast('Pick the unit from the list', 'bad'); if (!title) return toast('Add a title', 'bad');
      try {
        const wo = await createWO({ assetId: a.id, unit: a.unit, kind: $('#nwK').value, src: pre.src || 'shop', pri: $('#nwP').value, title, desc: $('#nwD').value.trim(), tech: $('#nwA').value || null, due: $('#nwDue').value,
          ...($('#nwC').checked ? { check: { tpl: maintFor(a), r: {}, misc: [] } } : {}), ...(pre.svc ? { svc: pre.svc } : {}) });
        toast(`${wo.no} created`); openWO(wo.id);
      } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  wireUnit('nwU', a => { if (a && !$('#nwT').value && pre.kind === 'scheduled') $('#nwT').value = 'Scheduled service'; });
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
  return W.wos.filter(f).filter(w => !q || [w.no, w.unit, w.title, w.desc, pn(w.by), pn(w.tech)].join(' ').toLowerCase().includes(q));
}
function crewList() {
  if (!canShop()) W.filter = 'all';
  const list = canShop() ? filtered() : W.wos.filter(w => w.by === me());
  const d = dlg(canShop() ? 'Work orders' : 'My reports', `${canShop() ? `<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px">${FILT.map(([k, l]) => `<button class="btn sm ${W.filter === k ? 'primary' : ''}" data-wf="${k}" type="button">${esc(l)}</button>`).join('')}</div>
    <button class="btn full" id="wlNew" type="button">+ New work order</button>` : ''}<div class="polist" style="margin-top:8px">${list.map(rowHTML).join('') || '<p class="muted">None.</p>'}</div>`, [{ label: '‹ Back', run: () => equipMenu() }]);
  W.view = crewList;
  $$('[data-wf]', d).forEach(b => b.onclick = () => { W.filter = b.dataset.wf; crewList(); });
  if ($('#wlNew')) $('#wlNew').onclick = () => newWOForm();
  $$('[data-wo]', d).forEach(b => b.onclick = () => openWO(b.dataset.wo));
}

// Office: Work orders tab.
export function woTab(p) {
  const open = W.wos.filter(isOpen), due = serviceDue(), today = ymd(new Date()), dayKey = W.preDay || today, pre = W.pre.filter(x => x.day === dayKey), shop = canShop();
  const rows = filtered();
  p.innerHTML = `<div class="row" style="justify-content:space-between"><h2 style="margin:0">Work orders</h2><div class="row" style="gap:6px">
      <button class="btn" id="woRpt" type="button">🖨 Report</button>${shop ? '<button class="btn" id="woPre" type="button">Pre-use inspection</button><button class="btn" id="woRep" type="button">Report a problem</button><button class="btn primary" id="woNew" type="button">+ New work order</button>' : ''}</div></div>
    <div class="astiles">${[['open', open.length, 'Open'], ['urgent', open.filter(w => w.pri === 'urgent').length, 'Urgent'], ['parts', open.filter(w => w.status === 'parts').length, 'Waiting for parts'], ['done', W.wos.filter(w => w.status === 'done').length, 'To check'],
      ['', due.filter(x => !x.wo).length, 'Service due (no WO yet)'], ['', W.pre.filter(x => x.day === today).length, 'Pre-use today']].map(([k, n, l]) => `<button type="button" class="astile ${k && W.filter === k ? 'on' : ''}" ${k ? `data-wf="${k}"` : 'disabled'}><b>${n}</b><span>${esc(l)}</span></button>`).join('')}</div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:8px 0">${FILT.map(([k, l]) => `<button class="btn sm ${W.filter === k ? 'primary' : ''}" data-wf="${k}" type="button">${esc(l)}</button>`).join('')}
      <input id="woQ" placeholder="Search WO #, unit, problem, person" value="${esc(W.q)}" style="flex:1 1 200px;width:auto"></div>
    <div class="card" style="padding:8px"><div class="polist" id="woRows">${rows.map(rowHTML).join('') || '<p class="muted">None.</p>'}</div></div>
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
  $('#woQ').oninput = () => { W.q = $('#woQ').value; $('#woRows').innerHTML = filtered().map(rowHTML).join('') || '<p class="muted">None.</p>'; $$('[data-wo]', $('#woRows')).forEach(b => b.onclick = () => openWO(b.dataset.wo)); };
  if ($('#woNew')) $('#woNew').onclick = () => newWOForm();
  if ($('#woPre')) $('#woPre').onclick = () => preuseForm();
  if ($('#woRep')) $('#woRep').onclick = () => reportForm();
  $('#woRpt').onclick = () => woReportForm();
}
function viewPreuse(id) {
  const x = W.pre.find(y => y.id === id); if (!x) return;
  dlg(`Pre-use: ${x.unit}`, `<p>${esc(day(x.at))} ${esc(t12(x.at))} · ${esc(pn(x.by))}${x.job ? ' · ' + esc(x.job) : ''}${x.meter != null ? ' · ' + esc(x.meter + ' ' + x.meterKind) : ''}</p>
    <table class="t">${x.items.map(i => `<tr><td>${esc(i.t)}</td><td>${i.ok ? '✓' : i.ok === false ? '<b style="color:#b8323a">✗ defect</b>' : '<span class="muted">not ticked</span>'}</td></tr>`).join('')}</table>${x.imported ? `<p class="small muted">From Nektar${x.nPhotos ? ` · ${x.nPhotos} defect photo${x.nPhotos > 1 ? 's' : ''} in Nektar` : ''}</p>` : ''}
    ${x.defects ? `<p><b>Defects:</b> ${esc(x.defects)}</p>` : ''}<p>Status: <b>${esc(x.status)}</b>${x.woNo ? ' · ' + esc(x.woNo) : ''}</p>`, [{ label: 'Close' }]);
}

/* ---------- One work order ---------- */
export function openWO(id) {
  const w = W.wos.find(x => x.id === id); if (!w) { dlg('Work order', '<p class="muted">Loading…</p>', [{ label: 'Close' }]); W.view = () => openWO(id); return; }
  const a = assetById(w.assetId), shop = canShop(), open = isOpen(w), pos = allPOs().filter(p => p.woId === w.id);
  const parts = pos.filter(p => ['approved', 'received', 'closed'].includes(p.status)).reduce((s, p) => s + (+(p.recv ? p.recv.amount : p.total) || 0), 0);
  const techs = CX.people().filter(p => p.active !== false && groupOf(W.gcfg, p).assets);
  const ck = w.check, tpl = ck && MAINT[ck.tpl], rated = ck ? Object.keys(ck.r || {}).length : 0, total = tpl ? tpl.sections.reduce((s, [, it]) => s + it.length, 0) : 0;
  const body = `<div class="row" style="justify-content:space-between"><div><b style="font-size:1.15rem">${esc(w.no)} · ${esc(w.unit)}</b><div class="small muted">${esc(a ? assetLabel(a) : '')}${a && a.desc ? ' · ' + esc(a.desc) : ''}</div></div>
      <div>${tag(WO_ST[w.status] || [w.status, 'grey'])}${tag(PRI[w.pri] || ['', 'grey'])}</div></div>
    <p style="margin:8px 0 2px"><b>${esc(w.title || '')}</b></p>${w.desc && w.desc !== w.title ? `<p style="margin:2px 0;white-space:pre-wrap">${esc(w.desc)}</p>` : ''}
    <div class="small muted">${esc(KIND[w.kind] || '')} · ${esc(SRC[w.src] || '')} · opened by ${esc(pn(w.by))} ${esc(day(w.at))} ${esc(t12(w.at))}${w.astat ? ' · reported as ' + esc(w.astat) : ''}</div>
    ${w.nPhotos ? `<div class="wophotos" id="woPh">${Array.from({ length: w.nPhotos }, () => '<span class="small muted">Loading photo…</span>').join('')}</div>` : ''}
    ${shop && open ? `<div class="two" style="margin-top:8px"><div><label class="f" for="woS">Status</label><select id="woS">${Object.entries(WO_ST).filter(([k]) => k === w.status || !['closed', 'done'].includes(k)).map(([k, [l]]) => `<option value="${k}" ${k === w.status ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      <div><label class="f" for="woA">Assigned to</label><select id="woA"><option value="">–</option>${techs.map(p => `<option value="${p.id}" ${p.id === w.tech ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
      <div><label class="f" for="woPr">Priority</label><select id="woPr">${Object.entries(PRI).map(([k, [l]]) => `<option value="${k}" ${k === w.pri ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      <div><label class="f" for="woDue">Target date</label><input id="woDue" type="date" value="${esc(w.due || '')}"></div></div>` : `<p class="small">${w.tech ? 'Assigned to ' + esc(pn(w.tech)) : 'Not assigned yet'}${w.due ? ' · target ' + esc(day(ymdMs(w.due))) : ''}</p>`}
    <h3>Repairs to do</h3><div id="woR">${(w.repairs || []).map((r, i) => `<label class="chk" style="display:flex"><input type="checkbox" data-rd="${i}" ${r.done ? 'checked' : ''} ${shop && open ? '' : 'disabled'}> <span>${esc(r.t)}${r.from ? ` <span class="small muted">(${esc(r.from)})</span>` : ''}</span></label>`).join('') || '<p class="small muted">None listed.</p>'}</div>
    ${shop && open ? '<div class="row" style="gap:6px"><input id="woRn" placeholder="Add a repair" style="flex:1"><button class="btn sm" id="woRa" type="button">Add</button></div>' : ''}
    <h3>Checklist</h3>${ck ? `<p>${esc(tpl.name)}: <b>${rated} of ${total}</b> rated${rated ? ' · ' + RATINGS.map(([k]) => `${k} ${Object.values(ck.r).filter(v => v === k).length}`).join(' · ') : ''}</p>` : '<p class="small muted">No checklist on this work order.</p>'}
    <div class="row" style="gap:6px;flex-wrap:wrap">${ck && shop && open ? '<button class="btn sm primary" id="woCk" type="button">Fill out checklist</button>' : ''}${!ck && shop && open ? `<button class="btn sm" id="woCkAdd" type="button">Add ${esc(MAINT[maintFor(a)].name.toLowerCase())}</button>` : ''}</div>
    <h3>Parts (purchase orders)</h3>${pos.length ? pos.map(p => `<div class="small"><button class="link" data-po="${p.id}" type="button">${esc(p.no)}</button> ${esc(p.vendor)} · $${(+(p.recv ? p.recv.amount : p.total) || 0).toFixed(2)} · ${esc(p.status)}</div>`).join('') + `<p class="small">Parts total: <b>$${parts.toFixed(2)}</b></p>` : '<p class="small muted">None.</p>'}
    ${shop && open ? '<button class="btn sm" id="woPo" type="button">+ Order parts (PO)</button>' : ''}
    ${w.work ? `<div class="card" style="padding:10px;margin-top:10px"><b>Record of work</b> · ${esc(pn(w.work.by))} ${esc(day(w.work.at))}<div class="small">Tech hours ${esc(w.work.tech ?? '')}${w.work.meter != null ? ` · ${esc(w.work.meter)} ${a && a.cat === 'Trucks' ? 'km' : 'hrs'}` : ''} · back in service as <b>${esc(w.work.astat || '')}</b></div>
      ${w.work.notes ? `<div style="white-space:pre-wrap">${esc(w.work.notes)}</div>` : ''}${w.work.nextDate || w.work.nextHrs || w.work.nextKm ? `<div class="small">Next service: ${esc([w.work.nextDate ? day(ymdMs(w.work.nextDate)) : '', w.work.nextHrs ? w.work.nextHrs + ' hrs' : '', w.work.nextKm ? Number(w.work.nextKm).toLocaleString() + ' km' : ''].filter(Boolean).join(' · '))}</div>` : ''}</div>` : ''}
    ${w.nektar ? `<p class="small muted">From Nektar${[w.nektar.reportPhotos ? w.nektar.reportPhotos + ' report photo(s)' : '', w.nektar.repairPhotos ? w.nektar.repairPhotos + ' repair photo(s)' : '', w.nektar.invoicePhotos ? w.nektar.invoicePhotos + ' invoice photo(s)' : ''].filter(Boolean).map(x => ' · ' + x).join('')}${w.nektar.repairPhotos || w.nektar.invoicePhotos || w.nektar.reportPhotos ? ' stay in Nektar' : ''}</p>` : ''}
    ${w.checked ? `<p class="small">✓ Checked by ${esc(pn(w.checked.by))} ${esc(day(w.checked.at))}</p>` : ''}
    <details><summary class="small">History</summary>${(w.log || []).slice().reverse().map(l => `<div class="small">${esc(day(l.at))} ${esc(t12(l.at))} · ${esc(pn(l.by))}: ${esc(l.what)}</div>`).join('')}</details>`;
  const btns = [];
  if (CX.app === 'crew') btns.push({ label: '‹ List', run: () => crewList() });
  btns.push({ label: 'Print', run: () => printSheet(w) });
  if (w.check) btns.push({ label: 'Print checklist', run: () => printChecklist(w) });
  if (shop && open && w.status !== 'done') btns.push({ label: 'Cancel WO', cls: 'danger', two: 'Tap again to cancel', run: () => upd(w, { status: 'cancelled' }, 'Cancelled') });
  if (shop && open) btns.push({ label: w.status === 'done' ? 'Change record of work' : 'Record work & finish', cls: w.status === 'done' ? '' : 'primary', run: () => finishForm(w) });
  if (w.status === 'done' && canCheck()) btns.push({ label: 'Office check ✓', cls: 'primary', run: () => upd(w, { status: 'closed', checked: { by: me(), at: Date.now() } }, 'Checked by office and closed') });
  if (w.status === 'closed' && shop) btns.push({ label: 'Reopen', run: () => upd(w, { status: 'progress', checked: null }, 'Reopened') });
  if (CX.app !== 'crew') btns.push({ label: 'Close' });
  const d = dlg(`Work order ${w.no}`, body, btns); W.view = () => openWO(id);
  if (w.nPhotos) Promise.all(Array.from({ length: w.nPhotos }, (_, i) => CX.backend.get(`wophotos/${w.id}~${i + 1}`))).then(ps => { const el = $('#woPh'); if (el) el.innerHTML = ps.filter(Boolean).map(p => `<img src="${p.img}" alt="">`).join(''); }).catch(() => {});
  const ch = (sel, key, what) => { const el = $(sel, d); if (el) el.onchange = () => upd(w, { [key]: el.value || (key === 'tech' ? null : '') }, what(el)); };
  ch('#woS', 'status', el => 'Status: ' + WO_ST[el.value][0]); ch('#woA', 'tech', el => el.value ? 'Assigned to ' + pn(el.value) : 'Unassigned'); ch('#woPr', 'pri', el => 'Priority: ' + PRI[el.value][0]); ch('#woDue', 'due', el => 'Target date ' + (el.value || 'cleared'));
  $$('[data-rd]', d).forEach(c => c.onchange = () => { const r = (w.repairs || []).map((x, i) => i === +c.dataset.rd ? { ...x, done: c.checked } : x); upd(w, { repairs: r }, (c.checked ? 'Done: ' : 'Not done: ') + r[+c.dataset.rd].t, true); });
  const ra = $('#woRa', d); if (ra) ra.onclick = () => { const t = $('#woRn').value.trim(); if (t) upd(w, { repairs: [...(w.repairs || []), { t, done: false }] }, 'Added repair: ' + t, true); };
  const cb = $('#woCk', d); if (cb) cb.onclick = () => checklistForm(w.id);
  const ca = $('#woCkAdd', d); if (ca) ca.onclick = async () => { await upd(w, { check: { tpl: maintFor(a), r: {}, misc: [] } }, 'Checklist added', true); checklistForm(w.id); };
  const pb = $('#woPo', d); if (pb) pb.onclick = () => newPO({ unit: w.unit, woId: w.id, woNo: w.no, cat: 'Parts & repairs', notes: `For ${w.no}: ${w.title || ''}` });
  $$('[data-po]', d).forEach(b => b.onclick = () => openPO(b.dataset.po));
}
async function upd(w, data, what, quiet) {
  try { await CX.backend.update('wos/' + w.id, { ...data, log: [...(w.log || []), { by: me(), at: Date.now(), what }] }); if (!quiet) toast(what); } catch (e) { toast(errText(e), 'bad'); }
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
function finishForm(w) {
  const a = assetById(w.assetId), truck = a && a.cat === 'Trucks', left = (w.repairs || []).filter(r => !r.done);
  dlg(`Record work: ${w.no}`, `${left.length ? `<div class="banner warn small">${left.length} repair${left.length > 1 ? 's' : ''} not ticked off: ${esc(left.map(r => r.t).join(', '))}</div>` : ''}
    <div class="two"><div><label class="f" for="fwT">Tech hours</label><input id="fwT" type="number" inputmode="decimal" step="0.25" min="0"></div>
      <div><label class="f" for="fwM">${truck ? 'Odometer (km)' : 'Hours'} now</label><input id="fwM" type="number" inputmode="decimal" step="any" value="${esc((truck ? a.odo : a && a.hours) ?? '')}"></div></div>
    <label class="f" for="fwN">What was done</label><textarea id="fwN" rows="3"></textarea>
    <label class="f">Repair / invoice photos (up to 5)</label><input id="fwP" type="file" accept="image/*" capture="environment" multiple>
    <label class="f" for="fwS">Back in service as</label><select id="fwS">${ASTAT.map(s => `<option ${s === 'Operational' ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
    <h3>Next service due</h3><div class="two"><div><label class="f" for="fwD">Date</label><input id="fwD" type="date"></div><div><label class="f" for="fwH">${truck ? 'At km' : 'At hours'}</label><input id="fwH" type="number" inputmode="decimal" step="any"></div></div>
    <p class="small muted">The unit’s status, ${truck ? 'odometer' : 'hours'} and next service are updated when you save. The office checks it after.</p>`,
    [{ label: 'Back', run: () => openWO(w.id) }, { label: 'Save & mark done', cls: 'primary', run: async () => {
      const tech = $('#fwT').value, m = $('#fwM').value, notes = $('#fwN').value.trim(), astat = $('#fwS').value, nd = $('#fwD').value, nh = $('#fwH').value;
      if (!notes) return toast('Say what was done', 'bad');
      try {
        const photos = $('#fwP').files.length ? await photosFrom($('#fwP'), w.no, 5) : [];
        for (let i = 0; i < photos.length; i++) await CX.backend.set(`wophotos/${w.id}~${(w.nPhotos || 0) + i + 1}`, { img: photos[i], by: me(), at: Date.now() });
        const work = { by: me(), at: Date.now(), tech: tech === '' ? null : +tech, meter: m === '' ? null : +m, notes, astat, nextDate: nd, [truck ? 'nextKm' : 'nextHrs']: nh === '' ? null : +nh };
        await upd(w, { status: 'done', work, nPhotos: (w.nPhotos || 0) + photos.length }, 'Work recorded, marked done');
        if (a) {
          const ch = { status: astat }; if (m !== '') ch[truck ? 'odo' : 'hours'] = +m;
          if (nd) ch.svcNext = nd; if (nh !== '') ch[truck ? 'svcNextKm' : 'svcNextHrs'] = +nh; if (w.kind === 'scheduled' || nd || nh !== '') ch.svcDate = ymd(new Date());
          await CX.backend.update('assets/' + a.id, { ...ch, log: [...(a.log || []), { by: me(), at: Date.now(), what: `${w.no} done: ${astat}${notes ? ' · ' + notes.slice(0, 80) : ''}` }] });
        }
        openWO(w.id);
      } catch (e) { toast(errText(e), 'bad'); }
    } }]);
}

/* ---------- Printing ---------- */
const printWin = (title, html, opt) => printDoc(title, `<section class="pg">${html}</section>`, opt);
const head = (t, sub) => header(t, sub);
function checklistHTML(tplKey, ck) {
  const tpl = MAINT[tplKey], r = (ck && ck.r) || {};
  return `<h2>${esc(tpl.name)}</h2><p style="margin:2px 0 6px">${RATINGS.map(([k, l]) => `<b>${k}</b> ${esc(l)}`).join(' &nbsp; ')}</p><div class="cols">${tpl.sections.map(([sec, items], si) => `<table><thead><tr><th>${esc(sec)}</th>${RATINGS.map(([k]) => `<th class="r">${k}</th>`).join('')}</tr></thead><tbody>
    ${items.map((it, ii) => `<tr><td>${esc(it)}</td>${RATINGS.map(([k]) => `<td class="r ${r[si + '.' + ii] === k ? 'on' : ''}">${r[si + '.' + ii] === k ? k : ''}</td>`).join('')}</tr>`).join('')}</tbody></table>`).join('')}
    <table><thead><tr><th>Other items</th>${RATINGS.map(([k]) => `<th class="r">${k}</th>`).join('')}</tr></thead><tbody>${[...((ck && ck.misc) || []), ...Array(Math.max(0, 5 - ((ck && ck.misc) || []).length)).fill(null)].map(m => `<tr><td>${m ? esc(m.t) : '&nbsp;'}</td>${RATINGS.map(([k]) => `<td class="r ${m && m.v === k ? 'on' : ''}">${m && m.v === k ? k : ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    ${ck && ck.notes ? `<p><b>Checklist notes:</b> ${esc(ck.notes)}</p>` : ''}`;
}
// A work order with its checklist (filled in, or blank to fill by hand), or a blank checklist on its own.
export function printSheet(w, blankTpl) {
  if (!w) {
    const tpl = MAINT[blankTpl];
    return printWin(tpl.name, head(tpl.name, 'Work order # ________ &nbsp; Unit # ________') + `<div class="meta"><div>Date of inspection: ________</div><div>Hours: ________</div><div>Odometer: ________</div><div>Inspected by: ____________</div><div>Target date for repairs: ________</div><div></div></div>`
      + checklistHTML(blankTpl, null) + `<h2>Notes</h2><div class="line"></div><div class="line"></div><div class="sig"><div>Back in service date: ________</div><div>Operational status: ____________</div><div>Signature: ____________</div></div>`);
  }
  const a = assetById(w.assetId), pos = allPOs().filter(p => p.woId === w.id), tplKey = (w.check && w.check.tpl) || maintFor(a);
  printWin(w.no, head(`Work order ${w.no}`, `${esc(w.unit)} · ${esc(a ? assetLabel(a) : '')} · ${esc((WO_ST[w.status] || [w.status])[0])}`)
    + `<div class="meta"><div><b>Kind:</b> ${esc(KIND[w.kind] || '')}</div><div><b>Priority:</b> ${esc((PRI[w.pri] || [''])[0])}</div><div><b>From:</b> ${esc(SRC[w.src] || '')}</div>
      <div><b>Opened:</b> ${esc(day(w.at))} by ${esc(pn(w.by))}</div><div><b>Assigned to:</b> ${esc(w.tech ? pn(w.tech) : '____________')}</div><div><b>Target date:</b> ${esc(w.due ? day(ymdMs(w.due)) : '________')}</div>
      <div><b>Serial / VIN:</b> ${esc(a && a.vin || '')}</div><div><b>Plate:</b> ${esc(a && a.plate || '')}</div><div><b>${a && a.cat === 'Trucks' ? 'Odometer' : 'Hours'}:</b> ${esc((a && (a.cat === 'Trucks' ? a.odo : a.hours)) ?? '________')}</div></div>
    <h2>${esc(w.title || 'Problem')}</h2><p style="white-space:pre-wrap">${esc(w.desc || '')}</p>
    <h2>Repairs</h2><table><tbody>${[...(w.repairs || []), ...Array(Math.max(0, 4 - (w.repairs || []).length)).fill(null)].map(r => `<tr><td class="r">${r && r.done ? '✓' : '☐'}</td><td>${r ? esc(r.t) : '&nbsp;'}</td></tr>`).join('')}</tbody></table>
    <h2>Parts</h2><table><thead><tr><th>PO #</th><th>Vendor</th><th>Items</th><th>Amount</th></tr></thead><tbody>${pos.map(p => `<tr><td>${esc(p.no)}</td><td>${esc(p.vendor)}</td><td>${esc((p.lines || []).map(l => l.qty + ' × ' + l.desc).join('; '))}</td><td>$${(+(p.recv ? p.recv.amount : p.total) || 0).toFixed(2)}</td></tr>`).join('')}${pos.length ? '' : '<tr><td>&nbsp;</td><td></td><td></td><td></td></tr><tr><td>&nbsp;</td><td></td><td></td><td></td></tr>'}</tbody></table>
    <h2>Record of work</h2>${w.work ? `<p>${esc(w.work.notes)}</p><div class="meta"><div>Tech hours: ${esc(w.work.tech ?? '')}</div><div>${a && a.cat === 'Trucks' ? 'Km' : 'Hours'}: ${esc(w.work.meter ?? '')}</div><div>Back in service: ${esc(w.work.astat)} · ${esc(day(w.work.at))}</div></div>`
      : '<div class="line"></div><div class="line"></div><div class="meta" style="margin-top:6px"><div>Tech hours: ________</div><div>Hours / km: ________</div><div>Next service: ________</div></div>'}
    ${checklistHTML(tplKey, w.check)}
    <div class="sig"><div>Mechanic: ____________</div><div>Back in service: ${esc(w.work ? day(w.work.at) : '________')}</div><div>Office check: ${esc(w.checked ? pn(w.checked.by) + ' ' + day(w.checked.at) : '____________')}</div></div>`);
}
function printPreuseBlank() {
  printWin('Pre-use inspection', head('Pre-use inspection', 'Unit # ________ &nbsp; Date ________ &nbsp; Operator ____________') + `<div class="meta"><div>Job / location: ________</div><div>Hours: ________</div><div>Odometer: ________</div></div>
    <p>✓ = checked and OK &nbsp; ✗ = defect (describe below)</p><div class="cols">${Object.values(PREUSE).map(([n, items]) => `<table><thead><tr><th>${esc(n)}</th><th class="r">✓</th><th class="r">✗</th></tr></thead><tbody>${items.map(i => `<tr><td>${esc(i)}</td><td class="r"></td><td class="r"></td></tr>`).join('')}</tbody></table>`).join('')}</div>
    <h2>Defects</h2><div class="line"></div><div class="line"></div><div class="sig"><div>Operational status: ____________</div><div>Signature: ____________</div><div></div></div>`);
}

/* ---------- Office: Fleet & Shop → Pre-use inspections (last 45 days) ---------- */
export function preTab(p) {
  const rows = W.pre;
  p.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><h2 style="margin:0">Pre-use inspections</h2><p class="small muted" style="margin:2px 0 0">Done on the HL crew app (🔧 button) before each unit is used. Defects open a work order by themselves. Last 45 days; older ones are in Reports.</p></div>
      <button class="btn primary" type="button" id="ptNew">+ Pre-use inspection</button></div>
    ${rows.length ? `<div class="tscroll" style="margin-top:10px"><table class="t"><thead><tr><th>When</th><th>Unit</th><th>Checklist</th><th>By</th><th>Result</th><th>Work order</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td style="white-space:nowrap">${esc(new Date(r.at).toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))}</td><td><b>${esc(r.unit || '')}</b></td><td>${esc((PREUSE[r.kind] || [r.kind])[0] || '')}</td><td>${esc(pn(r.by))}</td>
        <td>${(r.fails || []).length ? `<span class="tag red">⚠️ ${r.fails.length} defect${r.fails.length === 1 ? '' : 's'}</span> <span class="small">${esc(r.fails.join(', '))}</span>` : r.status && r.status !== 'Operational' ? `<span class="tag amber">${esc(r.status)}</span>` : '<span class="tag green">✓ OK</span>'}</td>
        <td>${r.woId ? `<button class="link" type="button" data-ptwo="${r.woId}">WO ${esc(String(r.woNo || ''))}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted small">No pre-use inspections in the last 45 days.</p>'}</div>`;
  $('#ptNew', p).onclick = () => preuseForm();
  $$('[data-ptwo]', p).forEach(b => b.onclick = () => openWO(b.dataset.ptwo));
}

// The maintenance checklist on its own (filled in), with the unit and who did it.
export function printChecklist(w) {
  const a = assetById(w.assetId), tplKey = (w.check && w.check.tpl) || maintFor(a), ck = w.check || {}, rated = Object.values(ck.r || {});
  printWin(`${MAINT[tplKey].name} – ${w.unit}`, head(MAINT[tplKey].name, `${esc(w.unit)} · ${esc(a ? assetLabel(a) : '')} · Work order ${esc(w.no)}`)
    + `<div class="meta"><div><b>Date:</b> ${esc(day(ck.at || (w.work && w.work.at) || w.at))}</div><div><b>Inspected by:</b> ${esc(pn(ck.by || w.tech || (w.work && w.work.by) || ''))}</div><div><b>${a && a.cat === 'Trucks' ? 'Odometer' : 'Hours'}:</b> ${esc((w.work && w.work.meter) ?? (a && (a.cat === 'Trucks' ? a.odo : a.hours)) ?? '')}</div>
      <div><b>Serial / VIN:</b> ${esc(a && a.vin || '')}</div><div><b>Plate:</b> ${esc(a && a.plate || '')}</div><div><b>Result:</b> ${RATINGS.map(([k]) => `${k} ${rated.filter(v => v === k).length}`).join(' · ')}</div></div>`
    + checklistHTML(tplKey, ck)
    + `<div class="sig"><div>Mechanic: ${esc(pn(ck.by || w.tech || '')) || '____________'}</div><div>Back in service: ${esc(w.work ? day(w.work.at) : '________')}</div><div>Office check: ${esc(w.checked ? pn(w.checked.by) + ' ' + day(w.checked.at) : '____________')}</div></div>`);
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
      printWin('Work order report', head('WORK ORDER REPORT', sub) + `<table><thead><tr><th>WO #</th><th>Opened</th><th>Unit</th><th>Asset</th><th>Problem</th><th>Kind</th><th>Status</th><th>Tech</th><th class="n">Tech hrs</th><th class="n">Parts</th><th>Finished</th></tr></thead><tbody>
        ${ws.map(w => { const a = assetById(w.assetId); return `<tr><td>${esc(w.no)}</td><td>${esc(day(w.at))}</td><td><b>${esc(w.unit || '')}</b></td><td>${esc(a ? assetLabel(a) : '')}</td><td>${esc(w.title || '')}</td><td>${esc(KIND[w.kind] || '')}</td><td>${esc((WO_ST[w.status] || [w.status])[0])}</td><td>${esc(w.tech ? pn(w.tech) : (w.work && w.work.by ? pn(w.work.by) : ''))}</td><td class="n">${hrs(w) || ''}</td><td class="n">${parts(w) ? '$' + parts(w).toFixed(2) : ''}</td><td>${esc(w.work ? day(w.work.at) : '')}</td></tr>`; }).join('') || '<tr><td colspan="11" class="muted">None.</td></tr>'}
        <tr><th colspan="8">Totals</th><th class="n">${ws.reduce((s2, w) => s2 + hrs(w), 0).toFixed(1)}</th><th class="n">$${ws.reduce((s2, w) => s2 + parts(w), 0).toFixed(2)}</th><th></th></tr></tbody></table>
        ${$('#wrD').checked && ws.length ? '<h2>Work orders in full</h2>' + ws.map(woBlockHTML).join('') : ''}`, { landscape: true });
      dd.close();
    } }]);
  $('#wrP', d).onchange = () => { $('#wrC', d).hidden = $('#wrP', d).value !== 'c'; };
}
