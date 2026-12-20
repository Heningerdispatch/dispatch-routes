// Fixed assets: trucks, trailers, heavy equipment, mowers, sweepers, attachments and small equipment.
// Office: the Assets tab (register, status, hours/km, service and registration dates, linked POs). Imports Nektar's AssetsList CSV exports.
// Crew app: the asset list feeds the unit picker on purchase orders (and work orders, next).
import { $, $$, esc, day, toast, errText, slug, twoTap, docWin, openFile } from './common.js';
import { groupsCfg, groupOf, isOwner } from './groups.js';
import { putFile, getFileBlob, delFile } from './filestore.js';
import { header, printDoc } from './printkit.js';
import { labelDialog, unitLink } from './labels.js';

const BASE_CATS = ['Trucks', 'Trailers', 'Heavy equipment', 'Tractors', 'Sweepers', 'Mowers', 'Attachments', 'Small equipment'];
// Asset categories: the built-in ones plus any the office adds (meta/assets.cats). Kept as one live list so every screen sees added ones.
export const CATS = [...BASE_CATS];
const setCats = custom => { CATS.splice(0, CATS.length, ...BASE_CATS, ...(custom || []).filter(c => c && !BASE_CATS.includes(c))); };
export const STATUS = { 'Operational': 'green', 'Operating with Defects': 'amber', 'Non Operational': 'red', 'On Hold': 'grey', 'Sold / retired': 'grey' };
const DAY = 864e5;
const A = { list: [], gcfg: groupsCfg(null), unsubs: [], cat: '', st: '', q: '', only: '', sel: new Set(), custom: [], open: new Set() };
let CX = null;
export const assetList = () => A.list;
// New assets: added by hand (not the Nektar import) in the last 60 days and not yet marked "set up" by the office.
const addedAt = a => a.addedAt || ((a.log || [])[0] && a.log[0].what === 'Added' ? a.log[0].at : 0);
export const newAssets = () => A.list.filter(a => a.active !== false && !a.setupOk && addedAt(a) > Date.now() - 60 * 864e5).sort((a, b) => addedAt(b) - addedAt(a));
export const assetAdded = a => ({ at: addedAt(a), by: a.addedBy || ((a.log || [])[0] || {}).by });
// What's still missing on a new unit (road units need plate, registration and insurance).
export function setupMissing(a) {
  const road = ['Trucks', 'Trailers'].includes(a.cat), m = [];
  if (!a.photoId) m.push('photo'); if (!a.vin) m.push('serial / VIN');
  if (road && !a.plate) m.push('plate'); if (road && !a.regExp) m.push('registration expiry'); if (road && !a.insExp && !a.pinkId) m.push('insurance');
  if (!a.svcNext && !a.svcNextHrs && !a.svcNextKm) m.push('service schedule'); if (a.hours == null && a.odo == null) m.push(a.cat === 'Trucks' ? 'odometer' : 'hours');
  return m;
}
export async function markSetup(a) { try { await CX.backend.update('assets/' + a.id, { setupOk: { by: me(), at: Date.now() }, log: [...(a.log || []), { by: me(), at: Date.now(), what: 'Marked set up' }] }); toast(`${a.unit} marked set up`); } catch (e) { toast(errText(e), 'bad'); } }
export const assetLabel = a => [a.year, a.make, a.model].filter(Boolean).join(' ') || a.desc || a.type || '';
export const assetByUnit = u => A.list.find(a => (a.unit || '').toLowerCase() === String(u || '').trim().toLowerCase()) || null;

export function startAssets(ctx) {
  stopAssets(); CX = ctx;
  A.unsubs.push(ctx.backend.watchList('assets', [], as => { A.list = as.sort((a, b) => (a.unit || '').localeCompare(b.unit || '', undefined, { numeric: true })); ctx.changed && ctx.changed(); if (A.view && $('#asDlg') && $('#asDlg').open && !typing()) A.view(); }, () => {}));
  A.unsubs.push(ctx.backend.watch('meta/groups', d => { A.gcfg = groupsCfg(d); }, () => {}));
  A.unsubs.push(ctx.backend.watch('meta/assets', d => { A.custom = (d && d.cats) || []; setCats(A.custom); ctx.changed && ctx.changed(); }, () => {}));
  return stopAssets;
}
export function stopAssets() { A.unsubs.forEach(u => { try { u(); } catch (e) {} }); A.unsubs = []; }
const typing = () => { const ae = document.activeElement; return ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName) && $('#asDlg').contains(ae); };
const me = () => CX.me();
const canEdit = () => { const p = CX.people().find(x => x.id === me()); return !!groupOf(A.gcfg, p).assets; };

/* ---------- Alerts ---------- */
const ymdMs = s => { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
export function alertsOf(a) {
  const out = [], now = Date.now(), reg = ymdMs(a.regExp), svc = ymdMs(a.svcNext);
  if (a.status && a.status !== 'Operational' && a.status !== 'Sold / retired') out.push([STATUS[a.status] || 'grey', a.status]);
  if (reg && reg < now) out.push(['red', 'Registration expired ' + day(reg)]); else if (reg && reg - now < 30 * DAY) out.push(['amber', 'Registration due ' + day(reg)]);
  const ins = ymdMs(a.insExp); if (ins && ins < now) out.push(['red', 'Insurance expired ' + day(ins)]); else if (ins && ins - now < 30 * DAY) out.push(['amber', 'Insurance due ' + day(ins)]);
  if (svc && svc < now) out.push(['red', 'Service overdue since ' + day(svc)]); else if (svc && svc - now < 14 * DAY) out.push(['amber', 'Service due ' + day(svc)]);
  if (a.svcNextHrs && a.hours && +a.hours >= +a.svcNextHrs) out.push(['red', `Service due at ${a.svcNextHrs} hrs (now ${a.hours})`]);
  return out;
}

const dueAlerts = a => alertsOf(a).filter(x => /^(Registration|Service|Insurance)/.test(x[1]));
/* ---------- Nektar CSV import ---------- */
function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}
const COLS = { 'asset number': 'nektarNo', 'status': 'status', 'unit #': 'unit', 'year': 'year', 'make': 'make', 'model': 'model', 'color': 'color', 'type': 'type', 'description': 'desc',
  'license plate #': 'plate', 'w&r number': 'wr', 'vin': 'vin', 'serial number/vin': 'vin', 'registration number': 'reg', 'expiry': 'regExp', 'service date': 'svcDate', 'next service date': 'svcNext',
  'current odo': 'odo', 'current hours': 'hours', 'nsd hours': 'svcNextHrs', 'current location': 'loc', 'current supervisor': 'sup' };
const DATES = ['regExp', 'svcDate', 'svcNext'], NUMS = ['odo', 'hours', 'svcNextHrs'];
const mdy = s => { const m = String(s || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (!m || +m[3] < 2000) return ''; return `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`; };
const SMALL = /BLOWER|TRIMMER|CHAINSAW|EDGER|SNOW THROWER|POWER RAKE|TAMPER|PRES+URE WASHER|MULCHER/i;
// Guess a category from Nektar's unit number and type. guessCat says whether it was a real match or just the fallback.
export function catOf(a) { return guessCat(a)[0]; }
export function guessCat(a) {
  const c = catRule(a); return c ? [c, true] : ['Small equipment', false];
}
function catRule(a) {
  const u = (a.unit || '').toUpperCase(), t = (a.type || '').toUpperCase();
  for (const c of CATS.slice(BASE_CATS.length)) { const w = c.toUpperCase().replace(/S$/, ''); if (w.length > 2 && t.includes(w)) return c; }   // added categories win when the type names them
  if (/^HAE/.test(u)) return 'Attachments';
  if (/TRAILER|FLAT DECK/.test(t)) return 'Trailers';
  if (/PICK-?UP|TRUCK/.test(t)) return 'Trucks';
  if (/TRACTOR/.test(t)) return 'Tractors';
  if (/SWEEPER/.test(t)) return 'Sweepers';
  if (/MOWER/.test(t)) return 'Mowers';
  if (SMALL.test(t)) return 'Small equipment';
  if (/LOADER|SKID|DOZER|EXCAVATOR|ROLLER|FORK LIFT/.test(t)) return 'Heavy equipment';
  return '';
}
const titleCase = s => String(s || '').trim();
export function rowsFromNektar(text) {
  const rows = parseCSV(text.replace(/^﻿/, '')); if (rows.length < 2) return [];
  const head = rows[0].map(h => h.trim().toLowerCase().replace(/\s+/g, ' '));
  if (!head.includes('unit #')) return null;   // a site/job list, not equipment
  return rows.slice(1).map(r => {
    const a = {};
    head.forEach((h, i) => { const k = COLS[h]; if (k && r[i] != null && String(r[i]).trim() !== '' && !/^-+$/.test(String(r[i]).trim())) a[k] = String(r[i]).trim(); });
    if (!a.unit) return null;
    a.unit = a.unit.toUpperCase();
    DATES.forEach(k => { if (a[k]) a[k] = mdy(a[k]); if (!a[k]) delete a[k]; });
    NUMS.forEach(k => { if (a[k] != null) { const n = parseFloat(String(a[k]).replace(/,/g, '')); if (isFinite(n)) a[k] = n; else delete a[k]; } });
    if (a.status) a.status = titleCase(a.status); if (a.status && !STATUS[a.status]) a.status = Object.keys(STATUS).find(s => s.toLowerCase() === a.status.toLowerCase()) || a.status;
    const [gc, sure] = guessCat(a); a.cat = gc; a.catSure = sure; a.active = true;
    return a;
  }).filter(Boolean);
}
export async function importFiles(files) {
  let all = [], skipped = [];
  for (const f of files) { const rows = rowsFromNektar(await f.text()); if (rows === null) skipped.push(f.name); else all = all.concat(rows); }
  const byUnit = new Map(); all.forEach(a => byUnit.set(a.unit, a)); all = [...byUnit.values()];
  if (!all.length) return toast(skipped.length ? 'Those files are site lists, not equipment' : 'No assets found in those files', 'bad');
  const isNew = a => !A.list.some(x => x.unit === a.unit);
  // Category for each unit: one already here keeps the category it has (yours, if you changed it); a new one gets the guess. You can change any before saving.
  all.forEach(a => { const cur = A.list.find(x => x.unit === a.unit); if (cur && cur.cat) { a.cat = cur.cat; a.catSure = true; a.kept = true; } });
  const vins = {}; all.forEach(a => { if (a.vin) (vins[a.vin] = vins[a.vin] || []).push(a.unit); });
  const dup = Object.entries(vins).filter(([, u]) => u.length > 1);
  const opts = sel => CATS.map(c => `<option ${c === sel ? 'selected' : ''}>${esc(c)}</option>`).join('');
  const body = () => { const groups = CATS.map(c => [c, all.filter(a => a.cat === c)]).filter(x => x[1].length), unsure = all.filter(a => !a.catSure);
    return `<p><b>${all.length} assets</b> found: ${all.filter(isNew).length} new, ${all.filter(a => !isNew(a)).length} already here (their Nektar details are updated; your category, notes and history stay).</p>
    ${unsure.length ? `<div class="banner warn small">⚠️ ${unsure.length} couldn’t be sorted from Nektar’s type and went into Small equipment. Check them below.</div>` : ''}
    <p class="small muted" style="margin:4px 0">Check the categories, then Import. Change one unit, or a whole group with “Move all”.</p>
    <div class="imgroups">${groups.map(([c, list]) => `<details ${list.some(a => !a.catSure) || groups.length <= 3 ? 'open' : ''}><summary><b>${esc(c)}</b> (${list.length})
      <select data-gmove="${esc(c)}" style="width:auto;margin-left:8px" aria-label="Move all ${esc(c)}"><option value="">Move all to…</option>${CATS.filter(x => x !== c).map(x => `<option>${esc(x)}</option>`).join('')}</select></summary>
      <table class="t"><tbody>${list.map(a => `<tr><td style="white-space:nowrap"><b>${esc(a.unit)}</b>${a.catSure ? '' : ' ⚠️'}</td><td class="small">${esc([a.type, assetLabel(a)].filter(Boolean).join(' · '))}${a.kept ? ' <span class="muted">(already here)</span>' : ''}</td>
        <td><select data-ucat="${esc(a.unit)}" style="width:auto" aria-label="Category for ${esc(a.unit)}">${opts(a.cat)}</select></td></tr>`).join('')}</tbody></table></details>`).join('')}</div>
    ${skipped.length ? `<p class="small muted">Skipped (site lists, not equipment): ${esc(skipped.join(', '))}</p>` : ''}
    ${dup.length ? `<div class="banner warn small">Same serial/VIN on more than one unit: ${dup.map(([v, u]) => esc(`${u.join(' & ')} (${v})`)).join('; ')}. Worth checking in Nektar.</div>` : ''}`; };
  const paint = d => { const db = $('.db', d); db.innerHTML = body();
    $$('[data-ucat]', db).forEach(x => x.onchange = () => { const a = all.find(y => y.unit === x.dataset.ucat); a.cat = x.value; a.catSure = true; paint(d); });
    $$('[data-gmove]', db).forEach(x => x.onchange = () => { if (!x.value) return; all.filter(a => a.cat === x.dataset.gmove).forEach(a => { a.cat = x.value; a.catSure = true; }); paint(d); }); };
  const dd = dlg('Import assets from Nektar', '',
    [{ label: 'Cancel' }, { label: 'Import', cls: 'primary', run: async d => {
      try {
        const ops = all.map(({ catSure, kept, ...a }) => { const cur = A.list.find(x => x.unit === a.unit); return { op: 'set', path: 'assets/' + (cur ? cur.id : slug(a.unit)), data: { ...a, ...(cur ? {} : { log: [{ by: me(), at: Date.now(), what: 'Imported from Nektar' }] }) }, merge: true }; });
        for (let i = 0; i < ops.length; i += 400) await CX.backend.batch(ops.slice(i, i + 400));
        d.close(); toast(`Imported ${all.length} assets`);
      } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  paint(dd);
}

/* ---------- Dialog ---------- */
function dlg(title, body, buttons) {
  let d = $('#asDlg');
  if (!d) { d = document.createElement('dialog'); d.id = 'asDlg'; d.className = 'podlg'; d.innerHTML = '<div class="dh"></div><div class="db"></div><div class="df"></div>'; document.body.appendChild(d); d.addEventListener('close', () => { A.view = null; }); }
  A.view = null; $('.dh', d).textContent = title; $('.db', d).innerHTML = body; const f = $('.df', d); f.innerHTML = '';
  for (const b of buttons) { const el = document.createElement('button'); el.type = 'button'; el.className = 'btn ' + (b.cls || ''); el.textContent = b.label; if (b.two) twoTap(el, b.two, () => b.run(d)); else el.onclick = () => b.run ? b.run(d) : d.close(); f.appendChild(el); }
  if (!d.open) d.showModal(); return d;
}
const tag = (c, l) => `<span class="tag ${c}" style="margin:2px 4px 2px 0">${esc(l)}</span>`;

/* ---------- Office: Assets tab ---------- */
function filtered() {
  const q = A.q.toLowerCase();
  return A.list.filter(a => a.active !== false || A.st === 'Sold / retired').filter(a => !A.catOn || (A.cat ? a.cat === A.cat : !CATS.includes(a.cat))).filter(a => !A.st || (a.status || '') === A.st)
    .filter(a => !A.only || dueAlerts(a).length)
    .filter(a => !q || [a.unit, a.type, a.desc, a.make, a.model, a.year, a.vin, a.plate, a.loc, a.sup].join(' ').toLowerCase().includes(q));
}
export function assetsTab(p) {
  const L = A.list.filter(a => a.active !== false), rows = filtered(), ed = canEdit();
  const cnt = s => L.filter(a => (a.status || '') === s).length, alerts = L.filter(a => dueAlerts(a).length).length;
  p.innerHTML = `<div class="row" style="justify-content:space-between"><h2 style="margin:0">Assets</h2><div class="row" style="gap:6px">
      ${ed ? `<label class="btn">Import Nektar CSV<input type="file" id="asImp" accept=".csv,text/csv" multiple hidden></label><button class="btn" id="asCats" type="button">Categories</button><button class="btn primary" id="asNew" type="button">+ Add asset</button>` : ''}<button class="btn" id="asLbl" type="button">🏷️ QR labels</button><button class="btn" id="asPrint" type="button">🖨 Print</button><button class="btn" id="asCsv" type="button">Export CSV</button></div></div>
    <div class="assec">Overview</div>
    <div class="astiles">${[['', `${L.length}`, 'Assets'], ['Operational', cnt('Operational'), 'Operational'], ['Operating with Defects', cnt('Operating with Defects'), 'With defects'], ['Non Operational', cnt('Non Operational'), 'Down'], ['On Hold', cnt('On Hold'), 'On hold'], ['alerts', alerts, 'Service / registration due']]
      .map(([k, n, l]) => `<button type="button" class="astile ${({ Operational: 'st-ok', 'Operating with Defects': 'st-am', 'Non Operational': 'st-rd', alerts: 'st-bl' })[k] || ''} ${(k === 'alerts' ? A.only === 'alerts' : !A.only && A.st === k) ? 'on' : ''}" data-ast="${esc(k)}"><b>${n}</b><span>${esc(l)}</span></button>`).join('')}</div>
    <div class="assec">By category</div>
    <div class="ascats">${CATS.concat(L.some(a => !CATS.includes(a.cat)) ? [''] : []).map(c => { const g = L.filter(a => c ? a.cat === c : !CATS.includes(a.cat)); if (!g.length && c) return '';
        const dn = g.filter(a => a.status === 'Non Operational').length, df = g.filter(a => a.status === 'Operating with Defects').length, du = g.filter(a => dueAlerts(a).length).length;
        return `<button type="button" class="ascat ${A.catOn && A.cat === c ? 'on' : ''}" data-acat="${esc(c)}"><b>${esc(c || 'No category')}</b><span class="ascn">${g.length}</span><small>unit${g.length === 1 ? '' : 's'}</small>
          <span class="ascnt">${dn ? `<i class="red">${dn} down</i>` : ''}${df ? `<i class="amber">${df} defects</i>` : ''}${du ? `<i class="blue">${du} due</i>` : ''}</span></button>`; }).join('')}</div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:8px 0">${A.catOn ? `<button class="btn sm" data-acat="__all" type="button">‹ All categories</button>` : `<button class="btn sm" id="asExp" type="button">${grpsOpen() ? 'Collapse all' : 'Expand all'}</button>`}
      <input id="asQ" type="search" placeholder="🔍 Search unit, make, model, VIN, plate, location" value="${esc(A.q)}" style="flex:1 1 220px;width:auto"></div>
    ${ed ? `<div class="asbulk" id="asBulk" ${A.sel.size ? '' : 'hidden'}><b id="asSelN">${A.sel.size} selected</b><select id="asMove" style="width:auto"><option value="">Move to category…</option>${CATS.map(c => `<option>${esc(c)}</option>`).join('')}</select><button class="btn sm" id="asSelClr" type="button">Clear</button></div>` : ''}
    <div class="tscroll"><table class="t"><thead><tr>${ed ? '<th style="width:28px"><input type="checkbox" id="asSelAll" aria-label="Select all shown"></th>' : ''}<th>Unit</th><th>Asset</th><th>Type</th><th>Status</th><th>Hours / km</th><th>Location</th><th>Next service</th><th>Registration</th><th></th></tr></thead><tbody id="asRows">${rowsHTML(rows)}</tbody></table></div>
    ${!A.list.length ? `<p class="muted">No assets yet. ${ed ? 'Tap <b>Import Nektar CSV</b> and pick the AssetsList files exported from Nektar (you can pick them all at once).' : ''}</p>` : ''}`;
  $$('[data-acat]', p).forEach(b => b.onclick = () => { const c = b.dataset.acat; if (c === '__all' || (A.catOn && A.cat === c)) { A.cat = ''; A.catOn = false; } else { A.cat = c; A.catOn = true; } A.sel.clear(); CX.draw(); });
  if ($('#asExp')) $('#asExp').onclick = () => { if (grpsOpen()) A.open.clear(); else CATS.concat(['']).forEach(c => A.open.add(c)); CX.draw(); };
  $$('[data-ast]', p).forEach(b => b.onclick = () => { const k = b.dataset.ast; if (k === 'alerts') { A.only = A.only === 'alerts' ? '' : 'alerts'; A.st = ''; } else { A.only = ''; A.st = A.st === k ? '' : k; } CX.draw(); });
  $('#asQ').oninput = () => { A.q = $('#asQ').value; $('#asRows').innerHTML = rowsHTML(filtered()); wireRows(p); };
  if ($('#asImp')) $('#asImp').onchange = () => { const fs = [...$('#asImp').files]; $('#asImp').value = ''; if (fs.length) importFiles(fs).catch(e => toast(errText(e), 'bad')); };
  if ($('#asNew')) $('#asNew').onclick = () => editAsset(null);
  if ($('#asCats')) $('#asCats').onclick = () => manageCats();
  if (ed) {
    const upd = () => { $('#asBulk').hidden = !A.sel.size; $('#asSelN').textContent = `${A.sel.size} selected`; };
    p.addEventListener('change', e => { const el = e.target; if (el.dataset.asel) { el.checked ? A.sel.add(el.dataset.asel) : A.sel.delete(el.dataset.asel); upd(); }
      if (el.id === 'asSelAll') { $$('[data-asel]', p).forEach(x => { x.checked = el.checked; el.checked ? A.sel.add(x.dataset.asel) : A.sel.delete(x.dataset.asel); }); upd(); } });
    $('#asSelClr').onclick = () => { A.sel.clear(); CX.draw(); };
    $('#asMove').onchange = async () => { const c = $('#asMove').value; if (!c || !A.sel.size) return; const ids = [...A.sel];
      try { await CX.backend.batch(ids.map(id => { const a = A.list.find(x => x.id === id); return { op: 'update', path: 'assets/' + id, data: { cat: c, log: [...((a && a.log) || []), { by: me(), at: Date.now(), what: `Category → ${c}` }] } }; }));
        A.sel.clear(); toast(`Moved ${ids.length} to ${c}`); CX.draw(); } catch (e) { toast(errText(e), 'bad'); } };
  }
  $('#asCsv').onclick = () => exportCsv(rows);
  $('#asPrint').onclick = () => printForm(rows, false);
  $('#asLbl').onclick = () => assetLabels([...A.sel]);
  wireRows(p);
}
function rowsHTML(rows) {
  const ed = canEdit(), cols = ed ? 10 : 9;
  const one = a => { const al = alertsOf(a).filter(x => !STATUS[x[1]]); return `<tr>${ed ? `<td><input type="checkbox" data-asel="${a.id}" ${A.sel.has(a.id) ? 'checked' : ''} aria-label="Select ${esc(a.unit)}"></td>` : ''}<td style="white-space:nowrap"><b>${esc(a.unit)}</b>${!a.setupOk && addedAt(a) > Date.now() - 60 * 864e5 ? ' <span class="tag blue" title="Added lately, not marked set up yet">NEW</span>' : ''}</td><td>${esc(assetLabel(a))}${a.desc && a.desc !== a.type ? `<div class="small muted">${esc(a.desc)}</div>` : ''}</td><td class="small">${esc(a.type || '')}<div class="muted">${esc(a.cat || '')}</div></td>
    <td>${a.status ? tag(STATUS[a.status] || 'grey', a.status) : '<span class="muted small">–</span>'}</td><td>${[a.hours != null ? a.hours + ' h' : '', a.odo != null ? Number(a.odo).toLocaleString() + ' km' : ''].filter(Boolean).join('<br>')}</td>
    <td class="small">${esc(a.loc || '')}</td><td class="small">${a.svcNext ? esc(day(ymdMs(a.svcNext))) : ''}${a.svcNextHrs ? `<div>at ${esc(a.svcNextHrs)} h</div>` : ''}</td><td class="small">${a.regExp ? esc(day(ymdMs(a.regExp))) : ''}</td>
    <td>${al.length ? al.map(x => tag(x[0], x[1].split(' ')[0] === 'Registration' ? 'Reg.' : x[1].split(' ')[0] === 'Insurance' ? 'Ins.' : 'Service')).join('') : ''} <button class="btn sm" data-asset="${a.id}" type="button">Open</button></td></tr>`; };
  if (!rows.length) return '<tr><td colspan="9" class="muted">None match.</td></tr>';
  if (A.catOn) return rows.map(one).join('');
  const auto = !!(A.q || A.st || A.only);
  return CATS.concat(['']).map(c => { const g = rows.filter(a => (c ? a.cat === c : !CATS.includes(a.cat))); if (!g.length) return ''; const op = auto || A.open.has(c);
    return `<tr class="asgrp" data-agrp="${esc(c)}" style="cursor:pointer"><th colspan="${cols}">${op ? '▾' : '▸'} ${esc(c || 'No category')} <span class="muted">(${g.length})</span></th></tr>` + (op ? g.map(one).join('') : ''); }).join('');
}
const grpsOpen = () => A.open.size > 0;
const wireRows = root => { $$('[data-asset]', root).forEach(b => b.onclick = () => openAsset(b.dataset.asset));
  $$('[data-agrp]', root).forEach(r => r.onclick = () => { if (A.q || A.st || A.only) return; const c = r.dataset.agrp; A.open.has(c) ? A.open.delete(c) : A.open.add(c); CX.draw(); }); };

// 🏷️ QR labels: the QR opens the crew app on that unit (pre-use, report a problem, km/hours). Ticked rows in the list come pre-ticked.
export function assetLabels(preset = []) {
  const L = A.list.filter(a => a.active !== false && a.unit && a.status !== 'Sold / retired').sort((a, b) => String(a.unit).localeCompare(String(b.unit), undefined, { numeric: true }));
  const ord = c => CATS.indexOf(c) + 1 || 99;
  labelDialog(dlg, { title: '🏷️ QR labels for units', preset, backend: CX.backend, me, foot: 'Each label’s QR code opens that unit in the crew app: pre-use, report a problem, update km/hours. Any phone camera can scan it.',
    items: L.sort((a, b) => ord(a.cat) - ord(b.cat)).map(a => ({ id: a.id, group: a.cat || 'No category', big: a.unit, sub: assetLabel(a), link: unitLink(a.unit), foot: 'Scan for pre-use · report a problem' })) });
}

/* ---------- One asset ---------- */
const FIELDS = [['unit', 'Unit #'], ['cat', 'Category'], ['type', 'Type'], ['desc', 'Description'], ['year', 'Year'], ['make', 'Make'], ['model', 'Model'], ['color', 'Colour'], ['vin', 'Serial / VIN'],
  ['plate', 'Licence plate'], ['gross', 'Gross weight (GVWR, kg)'], ['tare', 'Tare weight (kg)'], ['reg', 'Registration #'], ['regExp', 'Registration expiry'], ['insExp', 'Insurance expiry'], ['wr', 'W&R #'], ['loc', 'Location'], ['sup', 'Supervisor'],
  ['svcDate', 'Last service'], ['svcNext', 'Next service date'], ['svcNextHrs', 'Next service at hours'], ['hours', 'Hours'], ['odo', 'Odometer (km)'], ['nektarNo', 'Nektar asset #']];
export function openAsset(id) {
  const a = A.list.find(x => x.id === id); if (!a) return;
  const ed = canEdit(), pos = (CX.pos ? CX.pos() : []).filter(p => p.assetId === a.id || (p.unit || '').toUpperCase() === a.unit);
  const val = k => (k === 'gross' || k === 'tare') && a[k] != null ? Number(a[k]).toLocaleString() + ' kg' : k === 'regExp' || k === 'insExp' || k === 'svcDate' || k === 'svcNext' ? (a[k] ? day(ymdMs(a[k])) : '') : k === 'odo' && a[k] != null ? Number(a[k]).toLocaleString() : a[k] ?? '';
  const d = dlg(`${a.unit} · ${assetLabel(a)}`, `<div>${a.status ? tag(STATUS[a.status] || 'grey', a.status) : ''}${alertsOf(a).filter(x => !STATUS[x[1]]).map(x => tag(x[0], x[1])).join('')}</div>
    ${ed ? `<div class="card" style="padding:10px;margin-top:8px"><div class="two"><div><label class="f" for="aqS">Status</label><select id="aqS">${['', ...Object.keys(STATUS)].map(s => `<option value="${esc(s)}" ${s === (a.status || '') ? 'selected' : ''}>${esc(s || '–')}</option>`).join('')}</select></div>
      <div><label class="f" for="aqH">${a.cat === 'Trucks' ? 'Odometer (km)' : 'Hours'}</label><input id="aqH" type="number" inputmode="decimal" step="any" value="${esc(a.cat === 'Trucks' ? a.odo ?? '' : a.hours ?? '')}"></div></div>
      <label class="f" for="aqN">Note (what’s wrong, what was done)</label><input id="aqN"><button class="btn sm primary" id="aqGo" type="button" style="margin-top:6px">Save update</button></div>` : ''}
    ${docsCard(a, ed)}
    <table class="t" style="margin-top:8px"><tbody>${FIELDS.filter(([k]) => val(k) !== '').map(([k, l]) => `<tr><td class="muted small">${esc(l)}</td><td>${esc(val(k))}</td></tr>`).join('')}</tbody></table>
    ${a.gross && a.tare ? `<p class="small">Payload capacity (gross − tare): <b>${(a.gross - a.tare).toLocaleString()} kg</b></p>` : ''}${a.notes ? `<p><b>Notes:</b> ${esc(a.notes)}</p>` : ''}
    ${CX.wos ? (() => { const ws = CX.wos(a.id); const sh = CX.shopHrs ? CX.shopHrs(a.id) : 0; return `<h3>Work orders (${ws.length})${sh ? ` <span class="small muted">· shop time ${(Math.round(sh * 100) / 100).toFixed(2)} hrs</span>` : ''}</h3>${ws.length ? `<table class="t">${ws.slice(0, 20).map(w => `<tr><td><button class="link" data-awo="${w.id}" type="button">${esc(w.no)}</button></td><td>${esc(day(w.at))}</td><td>${esc(w.title || '')}</td><td>${esc(w.status)}</td></tr>`).join('')}</table>` : '<p class="small muted">None yet.</p>'}
      <div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0"><button class="btn sm" data-anew="report" type="button">Report a problem</button>${ed ? '<button class="btn sm" data-anew="wo" type="button">+ Work order</button><button class="btn sm" data-anew="sched" type="button">+ Scheduled service</button>' : ''}<button class="btn sm" data-anew="pre" type="button">Pre-use inspection</button><button class="btn sm" data-anew="print" type="button">Print blank checklist</button></div>`; })() : ''}
    ${CX.fuel ? (() => { const fs = CX.fuel(a.id), L = fs.reduce((t, f) => t + (+f.litres || 0), 0); return fs.length ? `<h3>Fuel (${fs.length} fills · ${L.toFixed(0)} L)</h3><table class="t">${fs.slice(0, 8).map(f => `<tr><td>${esc(day(f.at))}</td><td>${(+f.litres || 0).toFixed(1)} L</td><td>${f.odo != null ? Number(f.odo).toLocaleString() + ' km' : f.hours != null ? f.hours + ' h' : ''}</td><td class="small">${esc(f.by || '')}</td></tr>`).join('')}</table>` : ''; })() : ''}
    <h3>Purchase orders (${pos.length})</h3>${pos.length ? `<table class="t">${pos.slice(0, 20).map(p => `<tr><td>${esc(p.no)}</td><td>${esc(day(p.at))}</td><td>${esc(p.vendor)}</td><td style="text-align:right">$${(+(p.recv ? p.recv.amount : p.total) || 0).toFixed(2)}</td></tr>`).join('')}</table>
      <p class="small muted">Spent on approved and received POs: <b>$${pos.filter(p => ['approved', 'received', 'closed'].includes(p.status)).reduce((s, p) => s + (+(p.recv ? p.recv.amount : p.total) || 0), 0).toFixed(2)}</b></p>` : '<p class="small muted">None yet. Pick this unit on a PO and it shows here.</p>'}
    <details><summary class="small">History</summary>${(a.log || []).slice().reverse().map(l => `<div class="small">${esc(day(l.at))} · ${esc(CX.pname(l.by))}: ${esc(l.what)}</div>`).join('') || '<div class="small muted">None.</div>'}</details>`,
    [{ label: '🖨 Print asset card', run: () => printForm([a], true) }, { label: '🏷️ QR label', run: () => assetLabels([a.id]) }, ...(ed ? [{ label: 'Edit details', run: () => editAsset(a) }] : []), { label: 'Close' }]);
  A.view = () => openAsset(id);
  wireDocs(d, a, ed);
  $$('[data-awo]', d).forEach(b => b.onclick = () => CX.openWO(b.dataset.awo));
  $$('[data-anew]', d).forEach(b => b.onclick = () => { const k = b.dataset.anew; d.close();
    if (k === 'report') CX.report(a.unit); else if (k === 'pre') CX.preuse(a.unit); else if (k === 'print') CX.printBlank(a); else CX.newWO({ unit: a.unit, kind: k === 'sched' ? 'scheduled' : 'repair', title: k === 'sched' ? 'Scheduled service' : '' }); });
  const go = $('#aqGo', d); if (go) go.onclick = async () => {
    const st = $('#aqS').value, hv = $('#aqH').value, note = $('#aqN').value.trim(), key = a.cat === 'Trucks' ? 'odo' : 'hours', ch = {}, what = [];
    if (st !== (a.status || '')) { ch.status = st; what.push(`Status: ${st || '–'}`); }
    if (hv !== '' && +hv !== +a[key]) { if (a[key] != null && +hv < +a[key]) return toast(`That’s lower than the last reading (${a[key]}). Check it.`, 'bad'); ch[key] = +hv; what.push(`${key === 'odo' ? 'Odometer' : 'Hours'}: ${hv}`); }
    if (note) what.push(note);
    if (!what.length) return toast('Nothing changed', 'bad');
    try { await CX.backend.update('assets/' + a.id, { ...ch, log: [...(a.log || []), { by: me(), at: Date.now(), what: what.join(' · ') }] }); toast('Saved'); } catch (e) { toast(errText(e), 'bad'); }
  };
}
function editAsset(a) {
  const isNew = !a; a = a || { cat: CATS[0], status: 'Operational', active: true };
  const inp = (k, l, type = 'text') => `<div><label class="f" for="ae_${k}">${esc(l)}</label><input id="ae_${k}" type="${type}" ${type === 'number' ? 'step="any" inputmode="decimal"' : ''} value="${esc(a[k] ?? '')}"></div>`;
  dlg(isNew ? 'Add asset' : `Edit ${a.unit}`, `<div class="two">${inp('unit', 'Unit #')}<div><label class="f" for="ae_cat">Category</label><select id="ae_cat">${CATS.map(c => `<option ${c === a.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
    ${inp('type', 'Type')}${inp('desc', 'Description')}${inp('year', 'Year')}${inp('make', 'Make')}${inp('model', 'Model')}${inp('color', 'Colour')}${inp('vin', 'Serial / VIN')}${inp('plate', 'Licence plate')}${inp('gross', 'Gross weight / GVWR (kg)', 'number')}${inp('tare', 'Tare weight (kg)', 'number')}${inp('reg', 'Registration #')}${inp('regExp', 'Registration expiry', 'date')}${inp('insExp', 'Insurance expiry', 'date')}
    ${inp('wr', 'W&R #')}${inp('loc', 'Location')}${inp('sup', 'Supervisor')}${inp('svcDate', 'Last service', 'date')}${inp('svcNext', 'Next service date', 'date')}${inp('svcNextHrs', 'Next service at hours', 'number')}${inp('hours', 'Hours', 'number')}${inp('odo', 'Odometer (km)', 'number')}</div>
    <label class="f" for="ae_notes">Notes</label><textarea id="ae_notes" rows="2">${esc(a.notes || '')}</textarea>
    ${isNew ? '' : `<label class="chk" style="margin-top:8px"><input type="checkbox" id="ae_off" ${a.active === false ? 'checked' : ''}> Sold or retired (hide from lists)</label>`}`,
    [...(!isNew && isOwner(CX.people().find(x => x.id === me())) ? [{ label: 'Delete for good', cls: 'danger', two: 'Tap again: deletes this unit for good (its work orders and inspections stay)', run: async d => { try { for (const f of ['photoId', 'pinkId', 'regDocId']) if (a[f]) await delFile(CX.backend, a[f], a[f + 'Parts']).catch(() => {}); await CX.backend.del('assets/' + a.id); d.close(); toast(`${a.unit} deleted`); } catch (e) { toast(errText(e), 'bad'); } } }] : []),
     { label: 'Cancel', run: d => isNew ? d.close() : openAsset(a.id) }, { label: 'Save', cls: 'primary', run: async d => {
      const v = k => $('#ae_' + k).value.trim(), data = {};
      for (const k of ['unit', 'cat', 'type', 'desc', 'year', 'make', 'model', 'color', 'vin', 'plate', 'reg', 'regExp', 'insExp', 'wr', 'loc', 'sup', 'svcDate', 'svcNext', 'notes']) data[k] = v(k);
      for (const k of ['svcNextHrs', 'hours', 'odo', 'gross', 'tare']) data[k] = v(k) === '' ? null : +v(k);
      data.unit = data.unit.toUpperCase(); if (!data.unit) return toast('Unit # is needed', 'bad');
      if (A.list.some(x => x.unit === data.unit && x.id !== a.id)) return toast(`${data.unit} is already used`, 'bad');
      if (!isNew) { data.active = !$('#ae_off').checked; if (!data.active) data.status = 'Sold / retired'; }
      const id = isNew ? slug(data.unit) : a.id;
      try { await CX.backend.set('assets/' + id, { ...data, ...(isNew ? { active: true, status: 'Operational', addedAt: Date.now(), addedBy: me() } : {}), log: [...(a.log || []), { by: me(), at: Date.now(), what: isNew ? 'Added' : 'Details edited' }] }, { merge: true }); toast('Saved'); openAsset(id); }
      catch (e) { toast(errText(e), 'bad'); }
    } }]);
}
function exportCsv(rows) {
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`, keys = FIELDS.map(f => f[0]);
  const out = [[...FIELDS.map(f => f[1]), 'Status', 'Alerts'].map(q).join(','), ...rows.map(a => [...keys.map(k => a[k]), a.status, alertsOf(a).map(x => x[1]).join('; ')].map(q).join(','))];
  const el = document.createElement('a'); el.href = URL.createObjectURL(new Blob([out.join('\r\n')], { type: 'text/csv' })); el.download = `assets-${new Date().toISOString().slice(0, 10)}.csv`; el.click();
}

// Add your own categories (e.g. Sanders, Plows, Skid steers). Built-in ones can't be removed; added ones can once no asset uses them.
function manageCats() {
  const paint = d => { const db = $('.db', d), used = c => A.list.filter(a => a.cat === c).length;
    db.innerHTML = `<p class="small muted" style="margin-top:0">Categories keep types of assets separate on the Assets page, in reports and in the import. Add your own; new imports put a unit in it when Nektar’s type names it (e.g. “Sanders” catches type “SANDER”).</p>
      <table class="t"><tbody>${CATS.map(c => `<tr><td>${esc(c)}</td><td class="small muted">${used(c)} asset${used(c) === 1 ? '' : 's'}</td><td>${BASE_CATS.includes(c) ? '<span class="small muted">built in</span>' : used(c) ? '<span class="small muted">in use</span>' : `<button class="link small" type="button" data-cdel="${esc(c)}">Remove</button>`}</td></tr>`).join('')}</tbody></table>
      <div class="row" style="gap:6px;margin-top:8px"><input id="catNew" placeholder="New category, e.g. Sanders"><button class="btn" id="catAdd" type="button">Add</button></div>`;
    const save = async list => { try { await CX.backend.set('meta/assets', { cats: list }, { merge: true }); A.custom = list; setCats(list); paint(d); CX.draw(); } catch (e) { toast(errText(e), 'bad'); } };
    $('#catAdd', db).onclick = () => { const c = $('#catNew', db).value.trim().replace(/\s+/g, ' '); if (!c) return; if (CATS.some(x => x.toLowerCase() === c.toLowerCase())) return toast('Already a category', 'bad'); save([...A.custom, c]); };
    $$('[data-cdel]', db).forEach(b => b.onclick = () => save(A.custom.filter(x => x !== b.dataset.cdel)));
  };
  const d = dlg('Asset categories', '', [{ label: 'Done' }]); paint(d);
}

/* ---------- Photo, insurance pink card, registration ----------
   Kept as private files (see filestore.js); the asset keeps their ids: photoId, pinkId (+ insExp), regDocId. */
const DOCK = { photo: ['photoId', 'Photo'], pink: ['pinkId', 'Insurance pink card'], reg: ['regDocId', 'Registration'] };
const isVehicle = a => ['Trucks', 'Trailers'].includes(a.cat) || !!a.plate;
const blobCache = {};
async function fileData(id) { if (!blobCache[id]) { const b = await getFileBlob(CX.backend, id); blobCache[id] = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); }); } return blobCache[id]; }
function docsCard(a, ed) {
  const row = (k) => { const [f, l] = DOCK[k], has = !!a[f], pdf = /pdf/.test(a[f + 'Type'] || '');
    return `<div class="asdoc"><b>${l}</b>${k === 'pink' ? ` <span class="small ${a.insExp && a.insExp < new Date().toISOString().slice(0, 10) ? 'red' : 'muted'}">${a.insExp ? 'expires ' + esc(day(ymdMs(a.insExp))) : ''}</span>` : k === 'reg' && a.regExp ? ` <span class="small muted">expires ${esc(day(ymdMs(a.regExp)))}</span>` : ''}
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px">${has ? `<button class="btn sm" type="button" data-dview="${k}">${pdf ? '📄' : '🖼'} View</button>` : '<span class="small muted">None on file</span>'}
      ${ed ? `<label class="btn sm primary">📷 ${has ? 'Retake' : 'Take photo'}<input type="file" accept="image/*" capture="environment" hidden data-dup="${k}"></label><label class="btn sm">${has ? 'Replace' : 'Upload'}<input type="file" accept="image/*${k === 'photo' ? '' : ',application/pdf'}" hidden data-dup="${k}"></label>${has ? `<button class="link small" type="button" data-ddel="${k}">Remove</button>` : ''}` : ''}</div>
      ${k === 'pink' && ed ? `<label class="small muted" style="display:flex;gap:6px;align-items:center;margin-top:4px">Insurance expiry <input type="date" data-insexp value="${esc(a.insExp || '')}" style="width:auto"></label>` : ''}</div>`; };
  return `<div class="asdocs"><div class="asphoto" id="asPhoto">${a.photoId ? '<span class="small muted">Loading photo…</span>' : `<span class="small muted">No photo</span>`}</div>
    <div>${row('photo')}${isVehicle(a) ? row('pink') + row('reg') : '<p class="small muted" style="margin:6px 0 0">Insurance and registration uploads are for vehicles and trailers (or any unit with a licence plate).</p>'}</div></div>`;
}
function wireDocs(d, a, ed) {
  if (a.photoId) fileData(a.photoId).then(src => { const el = $('#asPhoto', d); if (el) el.innerHTML = `<img src="${src}" alt="${esc(a.unit)}">`; }).catch(() => { const el = $('#asPhoto', d); if (el) el.innerHTML = '<span class="small muted">Couldn’t load the photo</span>'; });
  $$('[data-dview]', d).forEach(b => b.onclick = async () => { const [f, l] = DOCK[b.dataset.dview];
    try { b.disabled = true; const blob = await getFileBlob(CX.backend, a[f]); const url = URL.createObjectURL(blob); openFile(url, (a[f] && a[f].name) || 'File'); } catch (e) { toast(errText(e), 'bad'); } finally { b.disabled = false; void l; } });
  $$('[data-dup]', d).forEach(inp => inp.onchange = async () => { const k = inp.dataset.dup, [f, l] = DOCK[k], file = inp.files[0]; if (!file) return;
    try { toast('Uploading…'); let up = file;
      if (/^image\//.test(file.type)) up = await shrink(file, k === 'photo' ? 1200 : 1800);
      if (up.size > 8 * 1048576) return toast('That file is too big (over 8 MB)', 'bad');
      const fid = CX.backend.newId('sfiles'); await putFile(CX.backend, fid, up);
      const old = a[f], oldParts = a[f + 'Parts'];
      await CX.backend.update('assets/' + a.id, { [f]: fid, [f + 'Type']: up.type || file.type, [f + 'Parts']: Math.ceil(up.size / (700 * 1024)) || 1, log: [...(a.log || []), { by: me(), at: Date.now(), what: `${l} ${old ? 'replaced' : 'added'}` }] });
      if (old) delFile(CX.backend, old, oldParts).catch(() => {});
      toast(`${l} saved`); } catch (e) { toast(errText(e), 'bad'); } });
  $$('[data-ddel]', d).forEach(b => twoTap(b, 'Tap again to remove', async () => { const k = b.dataset.ddel, [f, l] = DOCK[k], old = a[f];
    try { await CX.backend.update('assets/' + a.id, { [f]: null, [f + 'Type']: null, log: [...(a.log || []), { by: me(), at: Date.now(), what: `${l} removed` }] }); delFile(CX.backend, old, a[f + 'Parts']).catch(() => {}); toast('Removed'); } catch (e) { toast(errText(e), 'bad'); } }));
  const ie = $('[data-insexp]', d); if (ie) ie.onchange = async () => { try { await CX.backend.update('assets/' + a.id, { insExp: ie.value || null, log: [...(a.log || []), { by: me(), at: Date.now(), what: `Insurance expiry: ${ie.value || '–'}` }] }); toast('Saved'); } catch (e) { toast(errText(e), 'bad'); } };
}
function shrink(file, max) {
  return new Promise(res => { const img = new Image(), u = URL.createObjectURL(file); img.onload = () => { const sc = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * sc; c.height = img.height * sc; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(b => res(new File([b], (file.name || 'photo').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' })), 'image/jpeg', 0.72); }; img.onerror = () => res(file); img.src = u; });
}

/* ---------- Reports: list, or asset cards (one page each), optionally with full history ---------- */
// For the Reports Centre.
export const printAssetCards = (list, hist, docs, pkg, pre) => printCards(list, hist, docs, pkg, pre);
export const printAssetNotes = (list, cat) => printNotes(list, cat);
function printForm(list, single) {
  const what = single ? `${list[0].unit}` : `${list.length} asset${list.length === 1 ? '' : 's'}${A.cat ? ' in ' + A.cat : ''}${A.st ? ' · ' + A.st : ''}${A.q ? ' matching “' + A.q + '”' : ''}`;
  const d = dlg(single ? `Print ${list[0].unit}` : 'Print assets', `<p class="small muted" style="margin-top:0">${esc(what)}${single ? '' : ' (what’s showing now: pick a category or search first to narrow it)'}.</p>
    ${single ? '' : `<label class="chk"><input type="radio" name="apk" value="notes" checked> Asset list with notes: unit #, VIN, plate, year, make, model and a space to write by each</label><label class="chk"><input type="radio" name="apk" value="list"> Detailed list (status, hours / km, registration, insurance, next service)</label><label class="chk"><input type="radio" name="apk" value="cards"> Asset cards (one page per asset, with photo)</label>`}
    <div id="apOpts" ${single ? '' : 'hidden'}><label class="chk"><input type="checkbox" id="apHist"> Include full history (work orders, pre-use inspections, fuel, purchase orders, changes). Handy when selling a unit.</label>
    <label class="chk"><input type="checkbox" id="apDocs"> Include the insurance pink card and registration (photos print; PDFs are noted)</label>
    <label class="chk"><input type="checkbox" id="apPkg"> Auditor package: also print every work order in full (repair request, work done, parts) with its maintenance checklist, one after another</label>
    <label class="f" for="apPre">Pre-use inspections in full (one per page)</label><select id="apPre"><option value="0">Don’t print them in full</option><option value="30">Last 30 days</option><option value="90">Last 3 months</option><option value="365">Last 12 months</option><option value="-1">All of them</option></select></div>`,
    [{ label: 'Cancel', run: dd => single ? openAsset(list[0].id) : dd.close() }, { label: 'Print', cls: 'primary', run: async dd => {
      const kind = single ? 'cards' : $$('[name="apk"]', dd).find(x => x.checked).value;
      if (kind === 'list') { printList(list); return dd.close(); }
      if (kind === 'notes') { printNotes(list); return dd.close(); }
      const btn = $$('.df button', dd).pop(); btn.disabled = true; btn.textContent = 'Getting it ready…';
      const pre = +$('#apPre', dd).value; try { await printCards(list, $('#apHist', dd).checked || $('#apPkg', dd).checked || !!pre, $('#apDocs', dd).checked, $('#apPkg', dd).checked, pre); } catch (e) { toast(errText(e), 'bad'); }
      btn.disabled = false; btn.textContent = 'Print'; if (!single) dd.close(); }}]);
  $$('[name="apk"]', d).forEach(r => r.onchange = () => { $('#apOpts', d).hidden = $$('[name="apk"]', d).find(x => x.checked).value !== 'cards'; });
}
const dd2 = k => k ? new Date(ymdMs(k)).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
function printList(list) {
  const cats = A.cat ? [A.cat] : CATS.concat(['']), co = CX.company ? CX.company() : {};
  const body = cats.map(c => { const g = list.filter(a => c ? a.cat === c : !CATS.includes(a.cat)); return g.length ? `<h2>${esc(c || 'No category')} (${g.length})</h2><table><thead><tr><th>Unit</th><th>Year / make / model</th><th>Type</th><th>Serial / VIN</th><th>Plate</th><th>Status</th><th class="n">Hours / km</th><th>Registration</th><th>Insurance</th><th>Next service</th></tr></thead><tbody>
    ${g.map(a => `<tr><td><b>${esc(a.unit)}</b></td><td>${esc(assetLabel(a))}</td><td>${esc(a.type || '')}</td><td>${esc(a.vin || '')}</td><td>${esc(a.plate || '')}</td><td>${esc(a.status || '')}</td><td class="n">${[a.hours != null ? a.hours + ' h' : '', a.odo != null ? Number(a.odo).toLocaleString() + ' km' : ''].filter(Boolean).join('<br>')}</td>
      <td class="${a.regExp && ymdMs(a.regExp) < Date.now() ? 'red' : ''}">${esc(dd2(a.regExp))}</td><td class="${a.insExp && ymdMs(a.insExp) < Date.now() ? 'red' : ''}">${esc(dd2(a.insExp))}</td><td>${esc(dd2(a.svcNext))}${a.svcNextHrs ? ` / ${esc(a.svcNextHrs)} h` : ''}</td></tr>`).join('')}</tbody></table>` : ''; }).join('');
  printDoc('Asset list', `<section class="pg">${header(A.cat ? A.cat.toUpperCase() : 'ASSET LIST', `${list.length} assets${A.st ? ' · ' + esc(A.st) : ''}`, co)}${body}</section>`, { landscape: true });
}
// Asset list with notes: unit, VIN, plate, year, make, model, and a ruled space to write by each asset. Grouped by category.
function printNotes(list, cat = A.cat) {
  const cats = cat ? [cat] : CATS.concat(['']), co = CX.company ? CX.company() : {};
  const css = `<style>
    .an-band{display:flex;border:1px solid #c9d3cb;border-radius:6px;overflow:hidden;margin:8px 0 2px}.an-band div{flex:1;padding:6px 10px;border-left:1px solid #c9d3cb}.an-band div:first-child{border-left:0;background:#20412a;color:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .an-band b{display:block;font-size:17px;line-height:1.1}.an-band span{font-size:9px;text-transform:uppercase;letter-spacing:.06em;opacity:.85}
    .an-cat{margin:14px 0 4px;padding:4px 10px;background:#eef3ef;border-left:4px solid #2f6b3a;color:#20412a;font-weight:700;font-size:12px;break-after:avoid;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    table.an{width:100%;border-collapse:collapse;font-size:10.5px;table-layout:fixed}
    table.an th{background:#eef3ef;border-bottom:2px solid #2f6b3a;text-align:left;padding:4px 6px;font-size:9px;text-transform:uppercase;letter-spacing:.05em;color:#20412a;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    table.an td{border-bottom:1px solid #c9d3cb;padding:5px 6px;vertical-align:top;word-break:break-word}
    table.an tr{break-inside:avoid}
    table.an td.u{font-weight:700;font-size:11.5px}table.an td.v{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:9.5px}
  </style>`;
  const nCat = cats.filter(c => list.some(a => c ? a.cat === c : !CATS.includes(a.cat))).length;
  const body = cats.map(c => { const g = list.filter(a => c ? a.cat === c : !CATS.includes(a.cat)).sort((a, b) => String(a.unit).localeCompare(String(b.unit), undefined, { numeric: true })); if (!g.length) return '';
    return `<div class="an-cat">${esc(c || 'No category')} · ${g.length}</div><table class="an"><colgroup><col style="width:8%"><col style="width:17%"><col style="width:8%"><col style="width:5%"><col style="width:10%"><col style="width:12%"><col></colgroup>
      <thead><tr><th>Unit #</th><th>Serial / VIN</th><th>Plate</th><th>Year</th><th>Make</th><th>Model</th><th>Notes</th></tr></thead><tbody>
      ${g.map(a => `<tr><td class="u">${esc(a.unit)}</td><td class="v">${esc(a.vin || '')}</td><td>${esc(a.plate || '')}</td><td>${esc(a.year || '')}</td><td>${esc(a.make || '')}</td><td>${esc(a.model || '')}</td><td class="nt" style="height:34px"></td></tr>`).join('')}</tbody></table>`; }).join('');
  printDoc('Asset list', css + `<section class="pg">${header(cat ? cat.toUpperCase() : 'ASSET LIST', `Unit, VIN, plate, year, make and model, with room for notes${A.st ? ' · ' + esc(A.st) : ''}`, co)}
    <div class="an-band"><div><b>${list.length}</b><span>Assets</span></div><div><b>${nCat}</b><span>Categories</span></div><div><b>${list.filter(a => a.plate).length}</b><span>Plated</span></div><div><b>${list.filter(a => !a.vin).length}</b><span>Missing VIN</span></div><div><b>${new Date().toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' })}</b><span>Printed</span></div></div>
    ${body}<p style="font-size:9px;color:#6b7a87;margin-top:10px">From the HL app’s asset list. Write changes in the notes column and update the asset in Fleet &amp; Shop.</p></section>`, { landscape: true });
}
async function printCards(list, hist, docs, pkg = false, preFull = 0) {
  const w = docWin(); if (!w) return toast('Allow pop-ups for this page to print', 'bad');
  w.document.write('<p style="font:14px system-ui;padding:20px">Getting the report ready…</p>');
  const co = CX.company ? CX.company() : {}, pages = [];
  for (const a of list) {
    const photo = a.photoId ? await fileData(a.photoId).catch(() => '') : '';
    const kv = FIELDS.map(([k, l]) => { let v = a[k]; if (['regExp', 'insExp', 'svcDate', 'svcNext'].includes(k)) v = dd2(v); else if (k === 'odo' && v != null) v = Number(v).toLocaleString() + ' km'; else if (k === 'hours' && v != null) v = v + ' h'; return v == null || v === '' ? '' : `<div><span>${esc(l)}:</span>${esc(v)}</div>`; }).join('');
    let h = '', woPages = '';
    if (hist) {
      const [wos, pre] = await Promise.all([CX.backend.list('wos', [['assetId', '==', a.id]]).catch(() => CX.wos ? CX.wos(a.id) : []), CX.backend.list('preuse', [['assetId', '==', a.id]]).catch(() => [])]);
      const fuel = CX.fuel ? CX.fuel(a.id) : [], pos = (CX.pos ? CX.pos() : []).filter(p => p.assetId === a.id || (p.unit || '').toUpperCase() === a.unit), cost = p => +(p.recv ? p.recv.amount : p.total) || 0;
      wos.sort((x, y) => y.at - x.at); pre.sort((x, y) => y.at - x.at);
      if (pkg && CX.woSheet) woPages = wos.slice().reverse().filter(x => x.status !== 'cancelled').map(x => `<section class="pg page">${CX.woSheet(x)}</section>`).join('');
      if (preFull && CX.preSheet) { const since = preFull > 0 ? Date.now() - preFull * 864e5 : 0; woPages += pre.filter(r => (r.at || 0) >= since).slice().reverse().map(r => CX.preSheet(r)).join(''); }
      h = `<h2>Work orders (${wos.length})</h2>${wos.length ? (CX.woHTML ? wos.map(CX.woHTML).join('') : wos.map(x => `<div>${esc(x.no)} · ${esc(day(x.at))} · ${esc(x.title || '')}</div>`).join('')) : '<p class="muted">None.</p>'}
        <h2>Pre-use inspections (${pre.length})</h2>${pre.length ? `<table><thead><tr><th>Date</th><th>By</th><th>Result</th></tr></thead><tbody>${pre.slice(0, 200).map(r => `<tr><td>${esc(day(r.at))}</td><td>${esc(CX.pname(r.by) || r.by || '')}</td><td>${(r.fails || []).length ? `<span class="red">${r.fails.length} defect${r.fails.length === 1 ? '' : 's'}:</span> ${esc(r.fails.join(', '))}` : '<span class="ok">OK</span>'}</td></tr>`).join('')}</tbody></table>${pre.length > 200 ? `<p class="muted">…and ${pre.length - 200} older.</p>` : ''}` : '<p class="muted">None.</p>'}
        <h2>Fuel (${fuel.length} fills · ${fuel.reduce((t, f) => t + (+f.litres || 0), 0).toFixed(0)} L)</h2>${fuel.length ? `<table><thead><tr><th>Date</th><th class="n">Litres</th><th class="n">Odometer / hours</th><th>By</th></tr></thead><tbody>${fuel.slice(0, 60).map(f => `<tr><td>${esc(day(f.at))}</td><td class="n">${(+f.litres || 0).toFixed(1)}</td><td class="n">${esc(f.odo ?? f.hours ?? '')}</td><td>${esc(f.by || '')}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">None.</p>'}
        <h2>Purchase orders (${pos.length})</h2>${pos.length ? `<table><thead><tr><th>PO #</th><th>Date</th><th>Vendor</th><th>Items</th><th class="n">Amount</th></tr></thead><tbody>${pos.map(p => `<tr><td>${esc(p.no)}</td><td>${esc(day(p.at))}</td><td>${esc(p.vendor || '')}</td><td>${esc((p.lines || []).map(l => l.qty + ' × ' + l.desc).join('; '))}</td><td class="n">$${cost(p).toFixed(2)}</td></tr>`).join('')}<tr><th colspan="4">Total</th><th class="n">$${pos.reduce((t, p) => t + cost(p), 0).toFixed(2)}</th></tr></tbody></table>` : '<p class="muted">None.</p>'}
        <h2>Changes</h2>${(a.log || []).length ? a.log.slice().reverse().map(l => `<div>${esc(day(l.at))} · ${esc(CX.pname(l.by) || '')}: ${esc(l.what)}</div>`).join('') : '<p class="muted">None.</p>'}`;
    }
    let dc = '';
    if (docs) for (const k of ['pink', 'reg']) { const [f, l] = DOCK[k]; if (!a[f]) continue; const pdf = /pdf/.test(a[f + 'Type'] || '');
      dc += `<h2>${esc(l)}</h2>${pdf ? '<p class="muted">On file as a PDF (open it from the asset in the app to print).</p>' : `<img class="docimg" src="${await fileData(a[f]).catch(() => '')}" alt="">`}`; }
    pages.push(`<section class="pg page">${header(`ASSET: ${a.unit}`, esc([assetLabel(a), a.cat].filter(Boolean).join(' · ')), co)}
      <div style="display:flex;gap:16px;align-items:flex-start">${photo ? `<img class="photo" src="${photo}" alt="">` : ''}<div style="flex:1"><div class="kv">${kv}</div></div></div>
      ${a.gross && a.tare ? `<p>Payload capacity (gross − tare): <b>${(a.gross - a.tare).toLocaleString()} kg</b></p>` : ''}${a.notes ? `<h2>Notes</h2><p class="pre">${esc(a.notes)}</p>` : ''}${dc}${h}<p class="foot">${[pkg ? 'Auditor package: each work order follows on its own page.' : '', preFull ? 'Each pre-use inspection follows on its own page.' : '', !pkg && !preFull && hist ? 'Full history included.' : ''].filter(Boolean).join(' ')}</p></section>` + woPages);
  }
  w.document.open();
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(list.length === 1 ? 'Asset ' + list[0].unit : 'Asset cards')}</title><style>${(await import('./printkit.js')).PCSS}</style></head><body>${pages.join('')}${(await import('./printkit.js')).PG_WRAP}<script>window.onload=()=>setTimeout(()=>print(),600)<\/script></body></html>`);
  w.document.close();
}

// Crew app (shop foreman and anyone who can edit assets): pick a unit, then take its photo, pink card and registration with the phone.
export function assetPapers() {
  const L = A.list.filter(a => a.active !== false), ed = canEdit();
  if (!ed) return toast('Only people who look after equipment can add these', 'bad');
  const d = dlg('Unit photos & papers', `<p class="small muted" style="margin-top:0">Pick a unit, then take its photo, insurance pink card and registration with your phone. Lay papers flat in good light.</p>
    <input id="apU" list="apUL" placeholder="Unit #, e.g. HV-021" autocapitalize="characters" autocomplete="off"><datalist id="apUL">${L.map(a => `<option value="${esc(a.unit)}">${esc(assetLabel(a))}</option>`).join('')}</datalist>
    <div id="apBody" style="margin-top:8px"></div>`, [{ label: 'Close' }]);
  const show = () => { const u = $('#apU', d).value.trim().toUpperCase(), a = A.list.find(x => x.unit === u), b = $('#apBody', d);
    if (!a) { b.innerHTML = u ? '<p class="small muted">No unit with that number.</p>' : ''; return; }
    b.innerHTML = `<b>${esc(a.unit)}</b> · ${esc(assetLabel(a))}${docsCard(a, true)}`; wireDocs(b, a, true); };
  $('#apU', d).oninput = show;
  A.view = () => { const cur = $('#apU', d) && $('#apU', d).value; if (cur) show(); };   // refresh after a save
}
