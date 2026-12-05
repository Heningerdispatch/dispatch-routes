// Fixed assets: trucks, trailers, heavy equipment, mowers, sweepers, attachments and small equipment.
// Office: the Assets tab (register, status, hours/km, service and registration dates, linked POs). Imports Nektar's AssetsList CSV exports.
// Crew app: the asset list feeds the unit picker on purchase orders (and work orders, next).
import { $, $$, esc, day, toast, errText, slug, twoTap } from './common.js';
import { groupsCfg, groupOf } from './groups.js';

export const CATS = ['Trucks', 'Trailers', 'Heavy equipment', 'Tractors', 'Sweepers', 'Mowers', 'Attachments', 'Small equipment'];
export const STATUS = { 'Operational': 'green', 'Operating with Defects': 'amber', 'Non Operational': 'red', 'On Hold': 'grey', 'Sold / retired': 'grey' };
const DAY = 864e5;
const A = { list: [], gcfg: groupsCfg(null), unsubs: [], cat: '', st: '', q: '', only: '' };
let CX = null;
export const assetList = () => A.list;
export const assetLabel = a => [a.year, a.make, a.model].filter(Boolean).join(' ') || a.desc || a.type || '';
export const assetByUnit = u => A.list.find(a => (a.unit || '').toLowerCase() === String(u || '').trim().toLowerCase()) || null;

export function startAssets(ctx) {
  stopAssets(); CX = ctx;
  A.unsubs.push(ctx.backend.watchList('assets', [], as => { A.list = as.sort((a, b) => (a.unit || '').localeCompare(b.unit || '', undefined, { numeric: true })); ctx.changed && ctx.changed(); if (A.view && $('#asDlg') && $('#asDlg').open && !typing()) A.view(); }, () => {}));
  A.unsubs.push(ctx.backend.watch('meta/groups', d => { A.gcfg = groupsCfg(d); }, () => {}));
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
  if (svc && svc < now) out.push(['red', 'Service overdue since ' + day(svc)]); else if (svc && svc - now < 14 * DAY) out.push(['amber', 'Service due ' + day(svc)]);
  if (a.svcNextHrs && a.hours && +a.hours >= +a.svcNextHrs) out.push(['red', `Service due at ${a.svcNextHrs} hrs (now ${a.hours})`]);
  return out;
}

const dueAlerts = a => alertsOf(a).filter(x => /^(Registration|Service)/.test(x[1]));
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
export function catOf(a) {
  const u = (a.unit || '').toUpperCase(), t = (a.type || '').toUpperCase();
  if (/^HAE/.test(u)) return 'Attachments';
  if (/TRAILER|FLAT DECK/.test(t)) return 'Trailers';
  if (/PICK-?UP|TRUCK/.test(t)) return 'Trucks';
  if (/TRACTOR/.test(t)) return 'Tractors';
  if (/SWEEPER/.test(t)) return 'Sweepers';
  if (/MOWER/.test(t)) return 'Mowers';
  if (SMALL.test(t)) return 'Small equipment';
  if (/LOADER|SKID|DOZER|EXCAVATOR|ROLLER|FORK LIFT/.test(t)) return 'Heavy equipment';
  return 'Small equipment';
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
    a.cat = catOf(a); a.active = true;
    return a;
  }).filter(Boolean);
}
export async function importFiles(files) {
  let all = [], skipped = [];
  for (const f of files) { const rows = rowsFromNektar(await f.text()); if (rows === null) skipped.push(f.name); else all = all.concat(rows); }
  const byUnit = new Map(); all.forEach(a => byUnit.set(a.unit, a)); all = [...byUnit.values()];
  if (!all.length) return toast(skipped.length ? 'Those files are site lists, not equipment' : 'No assets found in those files', 'bad');
  const isNew = a => !A.list.some(x => x.unit === a.unit), cats = CATS.map(c => [c, all.filter(a => a.cat === c).length]).filter(x => x[1]);
  const vins = {}; all.forEach(a => { if (a.vin) (vins[a.vin] = vins[a.vin] || []).push(a.unit); });
  const dup = Object.entries(vins).filter(([, u]) => u.length > 1);
  dlg('Import assets from Nektar', `<p><b>${all.length} assets</b> found: ${all.filter(isNew).length} new, ${all.filter(a => !isNew(a)).length} already here (their Nektar details are updated; your notes and history stay).</p>
    <table class="t">${cats.map(([c, n]) => `<tr><td>${esc(c)}</td><td style="text-align:right">${n}</td></tr>`).join('')}</table>
    ${skipped.length ? `<p class="small muted">Skipped (site lists, not equipment): ${esc(skipped.join(', '))}</p>` : ''}
    ${dup.length ? `<div class="banner warn small">Same serial/VIN on more than one unit: ${dup.map(([v, u]) => esc(`${u.join(' & ')} (${v})`)).join('; ')}. Worth checking in Nektar.</div>` : ''}`,
    [{ label: 'Cancel' }, { label: 'Import', cls: 'primary', run: async d => {
      try {
        const ops = all.map(a => { const cur = A.list.find(x => x.unit === a.unit); return { op: 'set', path: 'assets/' + (cur ? cur.id : slug(a.unit)), data: { ...a, ...(cur ? {} : { log: [{ by: me(), at: Date.now(), what: 'Imported from Nektar' }] }) }, merge: true }; });
        for (let i = 0; i < ops.length; i += 400) await CX.backend.batch(ops.slice(i, i + 400));
        d.close(); toast(`Imported ${all.length} assets`);
      } catch (e) { toast(errText(e), 'bad'); }
    } }]);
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
  return A.list.filter(a => a.active !== false || A.st === 'Sold / retired').filter(a => !A.cat || a.cat === A.cat).filter(a => !A.st || (a.status || '') === A.st)
    .filter(a => !A.only || dueAlerts(a).length)
    .filter(a => !q || [a.unit, a.type, a.desc, a.make, a.model, a.year, a.vin, a.plate, a.loc, a.sup].join(' ').toLowerCase().includes(q));
}
export function assetsTab(p) {
  const L = A.list.filter(a => a.active !== false), rows = filtered(), ed = canEdit();
  const cnt = s => L.filter(a => (a.status || '') === s).length, alerts = L.filter(a => dueAlerts(a).length).length;
  p.innerHTML = `<div class="row" style="justify-content:space-between"><h2 style="margin:0">Assets</h2><div class="row" style="gap:6px">
      ${ed ? `<label class="btn">Import Nektar CSV<input type="file" id="asImp" accept=".csv,text/csv" multiple hidden></label><button class="btn primary" id="asNew" type="button">+ Add asset</button>` : ''}<button class="btn" id="asCsv" type="button">Export CSV</button></div></div>
    <div class="astiles">${[['', `${L.length}`, 'Assets'], ['Operational', cnt('Operational'), 'Operational'], ['Operating with Defects', cnt('Operating with Defects'), 'With defects'], ['Non Operational', cnt('Non Operational'), 'Down'], ['On Hold', cnt('On Hold'), 'On hold'], ['alerts', alerts, 'Service / registration due']]
      .map(([k, n, l]) => `<button type="button" class="astile ${(k === 'alerts' ? A.only === 'alerts' : !A.only && A.st === k) ? 'on' : ''}" data-ast="${esc(k)}"><b>${n}</b><span>${esc(l)}</span></button>`).join('')}</div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:8px 0"><button class="btn sm ${!A.cat ? 'primary' : ''}" data-acat="" type="button">All</button>${CATS.map(c => `<button class="btn sm ${A.cat === c ? 'primary' : ''}" data-acat="${esc(c)}" type="button">${esc(c)} (${L.filter(a => a.cat === c).length})</button>`).join('')}
      <input id="asQ" placeholder="Search unit, make, model, VIN, plate, location" value="${esc(A.q)}" style="flex:1 1 220px;width:auto"></div>
    <div class="tscroll"><table class="t"><thead><tr><th>Unit</th><th>Asset</th><th>Type</th><th>Status</th><th>Hours / km</th><th>Location</th><th>Next service</th><th>Registration</th><th></th></tr></thead><tbody id="asRows">${rowsHTML(rows)}</tbody></table></div>
    ${!A.list.length ? `<p class="muted">No assets yet. ${ed ? 'Tap <b>Import Nektar CSV</b> and pick the AssetsList files exported from Nektar (you can pick them all at once).' : ''}</p>` : ''}`;
  $$('[data-acat]', p).forEach(b => b.onclick = () => { A.cat = b.dataset.acat; CX.draw(); });
  $$('[data-ast]', p).forEach(b => b.onclick = () => { const k = b.dataset.ast; if (k === 'alerts') { A.only = A.only === 'alerts' ? '' : 'alerts'; A.st = ''; } else { A.only = ''; A.st = A.st === k ? '' : k; } CX.draw(); });
  $('#asQ').oninput = () => { A.q = $('#asQ').value; $('#asRows').innerHTML = rowsHTML(filtered()); wireRows(p); };
  if ($('#asImp')) $('#asImp').onchange = () => { const fs = [...$('#asImp').files]; $('#asImp').value = ''; if (fs.length) importFiles(fs).catch(e => toast(errText(e), 'bad')); };
  if ($('#asNew')) $('#asNew').onclick = () => editAsset(null);
  $('#asCsv').onclick = () => exportCsv(rows);
  wireRows(p);
}
function rowsHTML(rows) {
  return rows.map(a => { const al = alertsOf(a).filter(x => !STATUS[x[1]]); return `<tr><td style="white-space:nowrap"><b>${esc(a.unit)}</b></td><td>${esc(assetLabel(a))}${a.desc && a.desc !== a.type ? `<div class="small muted">${esc(a.desc)}</div>` : ''}</td><td class="small">${esc(a.type || '')}<div class="muted">${esc(a.cat || '')}</div></td>
    <td>${a.status ? tag(STATUS[a.status] || 'grey', a.status) : '<span class="muted small">–</span>'}</td><td>${[a.hours != null ? a.hours + ' h' : '', a.odo != null ? Number(a.odo).toLocaleString() + ' km' : ''].filter(Boolean).join('<br>')}</td>
    <td class="small">${esc(a.loc || '')}</td><td class="small">${a.svcNext ? esc(day(ymdMs(a.svcNext))) : ''}${a.svcNextHrs ? `<div>at ${esc(a.svcNextHrs)} h</div>` : ''}</td><td class="small">${a.regExp ? esc(day(ymdMs(a.regExp))) : ''}</td>
    <td>${al.length ? al.map(x => tag(x[0], x[1].split(' ')[0] === 'Registration' ? 'Reg.' : 'Service')).join('') : ''} <button class="btn sm" data-asset="${a.id}" type="button">Open</button></td></tr>`; }).join('') || '<tr><td colspan="9" class="muted">None match.</td></tr>';
}
const wireRows = root => $$('[data-asset]', root).forEach(b => b.onclick = () => openAsset(b.dataset.asset));

/* ---------- One asset ---------- */
const FIELDS = [['unit', 'Unit #'], ['cat', 'Category'], ['type', 'Type'], ['desc', 'Description'], ['year', 'Year'], ['make', 'Make'], ['model', 'Model'], ['color', 'Colour'], ['vin', 'Serial / VIN'],
  ['plate', 'Licence plate'], ['reg', 'Registration #'], ['regExp', 'Registration expiry'], ['wr', 'W&R #'], ['loc', 'Location'], ['sup', 'Supervisor'],
  ['svcDate', 'Last service'], ['svcNext', 'Next service date'], ['svcNextHrs', 'Next service at hours'], ['hours', 'Hours'], ['odo', 'Odometer (km)'], ['nektarNo', 'Nektar asset #']];
export function openAsset(id) {
  const a = A.list.find(x => x.id === id); if (!a) return;
  const ed = canEdit(), pos = (CX.pos ? CX.pos() : []).filter(p => p.assetId === a.id || (p.unit || '').toUpperCase() === a.unit);
  const val = k => k === 'regExp' || k === 'svcDate' || k === 'svcNext' ? (a[k] ? day(ymdMs(a[k])) : '') : k === 'odo' && a[k] != null ? Number(a[k]).toLocaleString() : a[k] ?? '';
  const d = dlg(`${a.unit} · ${assetLabel(a)}`, `<div>${a.status ? tag(STATUS[a.status] || 'grey', a.status) : ''}${alertsOf(a).filter(x => !STATUS[x[1]]).map(x => tag(x[0], x[1])).join('')}</div>
    ${ed ? `<div class="card" style="padding:10px;margin-top:8px"><div class="two"><div><label class="f" for="aqS">Status</label><select id="aqS">${['', ...Object.keys(STATUS)].map(s => `<option value="${esc(s)}" ${s === (a.status || '') ? 'selected' : ''}>${esc(s || '–')}</option>`).join('')}</select></div>
      <div><label class="f" for="aqH">${a.cat === 'Trucks' ? 'Odometer (km)' : 'Hours'}</label><input id="aqH" type="number" inputmode="decimal" step="any" value="${esc(a.cat === 'Trucks' ? a.odo ?? '' : a.hours ?? '')}"></div></div>
      <label class="f" for="aqN">Note (what’s wrong, what was done)</label><input id="aqN"><button class="btn sm primary" id="aqGo" type="button" style="margin-top:6px">Save update</button></div>` : ''}
    <table class="t" style="margin-top:8px"><tbody>${FIELDS.filter(([k]) => val(k) !== '').map(([k, l]) => `<tr><td class="muted small">${esc(l)}</td><td>${esc(val(k))}</td></tr>`).join('')}</tbody></table>
    ${a.notes ? `<p><b>Notes:</b> ${esc(a.notes)}</p>` : ''}
    ${CX.wos ? (() => { const ws = CX.wos(a.id); return `<h3>Work orders (${ws.length})</h3>${ws.length ? `<table class="t">${ws.slice(0, 20).map(w => `<tr><td><button class="link" data-awo="${w.id}" type="button">${esc(w.no)}</button></td><td>${esc(day(w.at))}</td><td>${esc(w.title || '')}</td><td>${esc(w.status)}</td></tr>`).join('')}</table>` : '<p class="small muted">None yet.</p>'}
      <div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0"><button class="btn sm" data-anew="report" type="button">Report a problem</button>${ed ? '<button class="btn sm" data-anew="wo" type="button">+ Work order</button><button class="btn sm" data-anew="sched" type="button">+ Scheduled service</button>' : ''}<button class="btn sm" data-anew="pre" type="button">Pre-use inspection</button><button class="btn sm" data-anew="print" type="button">Print blank checklist</button></div>`; })() : ''}
    ${CX.fuel ? (() => { const fs = CX.fuel(a.id), L = fs.reduce((t, f) => t + (+f.litres || 0), 0); return fs.length ? `<h3>Fuel (${fs.length} fills · ${L.toFixed(0)} L)</h3><table class="t">${fs.slice(0, 8).map(f => `<tr><td>${esc(day(f.at))}</td><td>${(+f.litres || 0).toFixed(1)} L</td><td>${f.odo != null ? Number(f.odo).toLocaleString() + ' km' : f.hours != null ? f.hours + ' h' : ''}</td><td class="small">${esc(f.by || '')}</td></tr>`).join('')}</table>` : ''; })() : ''}
    <h3>Purchase orders (${pos.length})</h3>${pos.length ? `<table class="t">${pos.slice(0, 20).map(p => `<tr><td>${esc(p.no)}</td><td>${esc(day(p.at))}</td><td>${esc(p.vendor)}</td><td style="text-align:right">$${(+(p.recv ? p.recv.amount : p.total) || 0).toFixed(2)}</td></tr>`).join('')}</table>
      <p class="small muted">Spent on approved and received POs: <b>$${pos.filter(p => ['approved', 'received', 'closed'].includes(p.status)).reduce((s, p) => s + (+(p.recv ? p.recv.amount : p.total) || 0), 0).toFixed(2)}</b></p>` : '<p class="small muted">None yet. Pick this unit on a PO and it shows here.</p>'}
    <details><summary class="small">History</summary>${(a.log || []).slice().reverse().map(l => `<div class="small">${esc(day(l.at))} · ${esc(CX.pname(l.by))}: ${esc(l.what)}</div>`).join('') || '<div class="small muted">None.</div>'}</details>`,
    [...(ed ? [{ label: 'Edit details', run: () => editAsset(a) }] : []), { label: 'Close' }]);
  A.view = () => openAsset(id);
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
    ${inp('type', 'Type')}${inp('desc', 'Description')}${inp('year', 'Year')}${inp('make', 'Make')}${inp('model', 'Model')}${inp('color', 'Colour')}${inp('vin', 'Serial / VIN')}${inp('plate', 'Licence plate')}${inp('reg', 'Registration #')}${inp('regExp', 'Registration expiry', 'date')}
    ${inp('wr', 'W&R #')}${inp('loc', 'Location')}${inp('sup', 'Supervisor')}${inp('svcDate', 'Last service', 'date')}${inp('svcNext', 'Next service date', 'date')}${inp('svcNextHrs', 'Next service at hours', 'number')}${inp('hours', 'Hours', 'number')}${inp('odo', 'Odometer (km)', 'number')}</div>
    <label class="f" for="ae_notes">Notes</label><textarea id="ae_notes" rows="2">${esc(a.notes || '')}</textarea>
    ${isNew ? '' : `<label class="chk" style="margin-top:8px"><input type="checkbox" id="ae_off" ${a.active === false ? 'checked' : ''}> Sold or retired (hide from lists)</label>`}`,
    [{ label: 'Cancel', run: d => isNew ? d.close() : openAsset(a.id) }, { label: 'Save', cls: 'primary', run: async d => {
      const v = k => $('#ae_' + k).value.trim(), data = {};
      for (const k of ['unit', 'cat', 'type', 'desc', 'year', 'make', 'model', 'color', 'vin', 'plate', 'reg', 'regExp', 'wr', 'loc', 'sup', 'svcDate', 'svcNext', 'notes']) data[k] = v(k);
      for (const k of ['svcNextHrs', 'hours', 'odo']) data[k] = v(k) === '' ? null : +v(k);
      data.unit = data.unit.toUpperCase(); if (!data.unit) return toast('Unit # is needed', 'bad');
      if (A.list.some(x => x.unit === data.unit && x.id !== a.id)) return toast(`${data.unit} is already used`, 'bad');
      if (!isNew) { data.active = !$('#ae_off').checked; if (!data.active) data.status = 'Sold / retired'; }
      const id = isNew ? slug(data.unit) : a.id;
      try { await CX.backend.set('assets/' + id, { ...data, ...(isNew ? { active: true, status: 'Operational' } : {}), log: [...(a.log || []), { by: me(), at: Date.now(), what: isNew ? 'Added' : 'Details edited' }] }, { merge: true }); toast('Saved'); openAsset(id); }
      catch (e) { toast(errText(e), 'bad'); }
    } }]);
}
function exportCsv(rows) {
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`, keys = FIELDS.map(f => f[0]);
  const out = [[...FIELDS.map(f => f[1]), 'Status', 'Alerts'].map(q).join(','), ...rows.map(a => [...keys.map(k => a[k]), a.status, alertsOf(a).map(x => x[1]).join('; ')].map(q).join(','))];
  const el = document.createElement('a'); el.href = URL.createObjectURL(new Blob([out.join('\r\n')], { type: 'text/csv' })); el.download = `assets-${new Date().toISOString().slice(0, 10)}.csv`; el.click();
}
