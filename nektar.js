// Bring history over from Nektar: its "TasksList" CSV exports (one per form) plus the AssetsList exports.
// Records of Work + Request for Repairs → closed work orders on each unit; Pre-Trip → pre-use history; Fuel Log → fuel history;
// Daily Log, FLHA and Toolbox Meeting → a searchable Nektar history. Photos and signatures stay in Nektar (the export only has their IDs).
import { $, $$, esc, day, t12, toast, errText, twoTap, retainNote } from './common.js';
import { assetList, importFiles as importAssets } from './assets.js';
import { PREUSE, preuseFor } from './checklists.js';
import { header, printDoc } from './printkit.js';

const DAY = 864e5;
const N = { fuel: [], unsubs: [] };
let CX = null;
export const fuelFor = assetId => N.fuel.filter(f => f.assetId === assetId).sort((a, b) => b.at - a.at);
export function startNektar(ctx) {
  CX = ctx; N.unsubs.forEach(u => u()); N.unsubs = [];
  N.unsubs.push(ctx.backend.watchList('fuel', [], fs => { N.fuel = fs; }, () => {}));
  return () => N.unsubs.forEach(u => u());
}

/* ---------- CSV ---------- */
function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; } else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const good = rows.filter(r => r.some(x => x.trim())); if (!good.length) return [];
  const head = good[0].map(h => h.trim());
  return good.slice(1).map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
}
const KIND = { row: 'Records of work', rfr: 'Requests for repairs', preuse: 'Pre-trip inspections', fuel: 'Fuel logs', daily: 'Daily logs', flha: 'FLHAs', toolbox: 'Toolbox meetings', assets: 'Asset lists' };
function kindOf(h) {
  if (h.includes('Work Order #') && h.includes('Tech Hours')) return 'row';
  if (h.includes('Trip Timing')) return 'preuse';
  if (h.includes('QTY (litres)')) return 'fuel';
  if (h.includes('Hazard 1')) return 'flha';
  if (h.includes('Task Code 1')) return 'daily';
  if (h.includes('Topics 1') || h.includes('Meeting Date')) return 'toolbox';
  if (h.includes('Image of Defect 1') && h.includes('Operational Status')) return 'rfr';
  if (h.includes('Unit #') && !h.includes('Task Summary')) return 'assets';
  return null;
}
// Nektar dates: 11/3/2025 (month first) or 2025-11-03, with or without a time after.
const mdy = s => { const t = String(s || '').trim(), m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/), i = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`; } return i ? `${i[1]}-${i[2].padStart(2, '0')}-${i[3].padStart(2, '0')}` : ''; };
// The database refuses empty (undefined) fields; a column missing from an export would otherwise stop the whole import.
const clean = o => JSON.parse(JSON.stringify(o, (k, v) => v === undefined || (typeof v === 'number' && !isFinite(v)) ? null : v));
const noonOf = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12).getTime(); };
const num = s => { const n = parseFloat(String(s || '').replace(/,/g, '')); return isFinite(n) ? n : null; };
const yes = s => /^(true|yes)$/i.test(String(s || '').trim());
const nIds = (r, cols) => cols.filter(c => r[c]).length;
function assetOf(r) {
  const L = assetList(), no = r['Asset Number'];
  let a = no && L.find(x => String(x.nektarNo) === no);
  if (!a) { const u = String(r['Unit #'] || r['Asset Identifier'] || '').split(/[\s•]+/)[0].toUpperCase(); a = u && L.find(x => (x.unit || '').toUpperCase() === u); }
  return a || null;
}

/* ---------- Pre-trip columns → our pre-use checklists ---------- */
const PRE_COLS = {
  truck: ['Fuel / Oil / Antifreeze / Brake Fluid', 'Exhaust', 'Mirrors & Horn', 'Wipers / Washers / Windshield', 'Lights', 'Tires & Wheel Nuts', 'Brakes / Steering', '5th Wheel Ball Lock'],
  trailer: ['Receiver Hitch Secured (Pin)', 'Receiver Ball', 'Hitch Secure Locked', 'Hitch Safety Chains Criss-Crossed', 'T - Lights', 'T - Tires & Wheel Nuts', 'Electrical Plug Connectors', 'Deck Condition', 'Load Secured', 'Loading Ramp Secured'],
  heavy: ['Belts / Hoses / Air Filter / Wires / Cables / Terminals', 'Fuel / Oil / Coolant / Hydraulic Oil / Transmission Oil', 'Mirrors / Horn / Lights / Strobes', 'Hydraulic Cylinders / Rods / Pin Locks', 'Hydraulic Hoses / Lines / Fittings', 'Tires / Wheels / Tracks / Axles / Sprockets / Rollers', 'Drive / Steering / Braking / Turret Rotate', 'Unit Starts / Instrument or System Warnings', 'Lift Arms / Boom / Dipper / Attachment', 'Accessories / Auxiliary Controls'],
  mower: ['MG - Body', 'MG - Engine Oil', 'MG - Hydraulic Oil', 'MG - Belts', 'MG - Tires', 'MG - Switches/Handles', 'MG - Deck', 'MG - Starter/Pull Cord', 'MG - Leaks'],
  push: ['PM - Body', 'PM - Oil', 'PM - Pull Cord', 'PM - Tires', 'PM - Switches/Handles', 'PM - Collection Bag', 'PM - Blade', 'PM - Primer Bulb', 'PM - Leaks'],
  trimmer: ['TB - Body', 'TB - Switches/Handles', 'TB - Primer Bulb', 'TB - Head Trimmer', 'TB - Nilon Line', 'TB - Pull Cord', 'TB - Leaks'],
  washer: ['P - Body', 'P - Oil', 'P - Hoses', 'P - Tires', 'P - Nozzle', 'P - Heater', 'P - Starter', 'P - Pull Cord', 'P - Leaks'],
  saw: ['TC - Body', 'Switches/Handles', 'Oil', 'Pull Cord', 'Chain', 'Leaks'],
  attach: ['Body', 'Pins/Couplers', 'Bolts/Fasteners', 'Springs', 'Weld Points', 'Brush/Cutting Edges', 'Corrosion', 'Hoses', 'Hydraulic Cylinders'],
  sander: ['S - Body', 'S - Chain', 'S - Grease Points', 'S - Spiner', 'S - Bearings', 'S - Tarp', 'S - Lights']
};

/* ---------- Turn rows into documents ---------- */
function build(byKind) {
  const docs = [], miss = {}, note = [];
  const missing = (k, r) => { const u = String(r['Unit #'] || r['Asset Identifier'] || r['Asset Number']).split(' • ')[0]; (miss[k] = miss[k] || new Set()).add(u); };
  const imp = { by: 'Nektar import', at: Date.now(), what: 'Imported from Nektar' };
  // Records of work, each with the crew's repair request when one matches (same unit, request up to 45 days before).
  const rows = (byKind.row || []).map(r => ({ r, a: assetOf(r), k: mdy(r['Task Date']) })).filter(x => x.k);
  const rfrs = (byKind.rfr || []).map(r => ({ r, a: assetOf(r), k: mdy(r['Task Date']), used: false })).filter(x => x.k);
  const newest = Math.max(0, ...[...rows, ...rfrs].map(x => noonOf(x.k)));
  rows.sort((x, y) => x.k.localeCompare(y.k));
  for (const x of rows) {
    if (!x.a) { missing('row', x.r); continue; }
    const at = noonOf(x.k), rep = rfrs.filter(f => !f.used && f.a && f.a.id === x.a.id && noonOf(f.k) <= at && at - noonOf(f.k) <= 45 * DAY).sort((p, q) => q.k.localeCompare(p.k))[0];
    if (rep) rep.used = true;
    const astat = x.r['Operational Status'] || 'Operational', notes = x.r['Comments'] || '';
    const photos = nIds(x.r, ['Repair 1', 'Repair 2', 'Repair 3', 'Repair 4', 'Repair 5']), inv = nIds(x.r, ['Invoice 1', 'Invoice 2', 'Invoice 3', 'Invoice 4', 'Invoice 5']);
    const meter = num(x.a.cat === 'Trucks' ? x.r['Kilometers'] : x.r['Hours']) ?? num(x.r['Kilometers']) ?? num(x.r['Hours']);
    const open = astat !== 'Operational' && !rows.some(y => y.a && y.a.id === x.a.id && y.k > x.k);
    docs.push(['wos/n-' + x.r['Task Summary'], { no: x.r['Work Order #'] || 'Nektar', assetId: x.a.id, unit: x.a.unit, kind: 'repair', src: rep ? 'report' : 'shop', pri: 'normal',
      status: open ? (/part/i.test(notes) ? 'parts' : 'progress') : 'closed', title: (rep ? rep.r['Comments'] : notes).split('\n')[0].slice(0, 90) || 'Repair', desc: rep ? rep.r['Comments'] : '',
      by: rep ? rep.r['Recorded By'] : x.r['Recorded By'], at: rep ? noonOf(rep.k) : at, astat: rep ? rep.r['Operational Status'] : '', tech: null, due: '', repairs: [], nPhotos: 0,
      work: { by: x.r['Recorded By'], at, tech: num(x.r['Tech Hours']), meter, notes, astat },
      checked: yes(x.r['Service Mgr Check']) ? { by: 'Nektar', at } : null, imported: true,
      nektar: { repairPhotos: photos, invoicePhotos: inv, reportPhotos: rep ? nIds(rep.r, ['Image of Defect 1', 'Image of Defect 2', 'Image of Defect 3']) : 0 }, log: [imp] }]);
  }
  // Requests with no record of work: recent ones stay open for the shop; older ones are filed as closed.
  for (const f of rfrs.filter(f => !f.used)) {
    if (!f.a) { missing('rfr', f.r); continue; }
    const at = noonOf(f.k), recent = newest - at <= 45 * DAY && f.r['Operational Status'] !== 'Operational' || newest - at <= 21 * DAY;
    docs.push(['wos/n-' + f.r['Task Summary'], { no: 'RFR ' + f.k.slice(5), assetId: f.a.id, unit: f.a.unit, kind: 'repair', src: 'report', pri: f.r['Operational Status'] === 'Non Operational' ? 'high' : 'normal',
      status: recent ? 'new' : 'closed', title: (f.r['Comments'] || 'Repair request').split('\n')[0].slice(0, 90), desc: f.r['Comments'] || '', by: f.r['Recorded By'], at, astat: f.r['Operational Status'] || '',
      tech: null, due: '', repairs: [], nPhotos: 0, imported: true, nektar: { reportPhotos: nIds(f.r, ['Image of Defect 1', 'Image of Defect 2', 'Image of Defect 3']) },
      log: [imp, ...(recent ? [] : [{ by: 'Nektar import', at: Date.now(), what: 'No record of work found in Nektar: filed as closed' }])] }]);
    if (recent) note.push(`${f.a.unit} ${f.k}: ${(f.r['Comments'] || '').slice(0, 60)}`);
  }
  for (const r of byKind.preuse || []) {
    const a = assetOf(r), k = mdy(r['Task Date']); if (!k) continue; if (!a) { missing('preuse', r); continue; }
    const counts = Object.entries(PRE_COLS).map(([kk, cols]) => [kk, cols.filter(c => yes(r[c])).length]).sort((p, q) => q[1] - p[1]);
    const own = preuseFor(a), ownN = (counts.find(c => c[0] === own) || [own, -1])[1], kind = PRE_COLS[own] && !(counts[0][1] > ownN) ? own : counts[0][1] ? counts[0][0] : (PRE_COLS[own] ? own : 'push');
    const labels = PREUSE[kind][1], cols = PRE_COLS[kind], st = (r['Operational Status'] || 'Operational').trim(), meter = num(a.cat === 'Trucks' ? r['DVI Odometer'] : r['DEI Hours']);
    docs.push(['preuse/n-' + r['Task Summary'], { assetId: a.id, unit: a.unit, kind, day: k, at: noonOf(k) + (/post/i.test(r['Trip Timing']) ? 5 * 3600e3 : -4 * 3600e3), by: r['Recorded By'], geo: null,
      job: [r['Job Name'], r['Trip Timing'].replace(/^\d+\s*/, '')].filter(Boolean).join(' · '), meter, meterKind: a.cat === 'Trucks' ? 'km' : 'hrs',
      items: cols.map((c, i) => ({ t: labels[i] || c, ok: yes(r[c]) ? true : null })), fails: [], defects: r['Defects'] || '', status: st, woId: null, woNo: null, imported: true,
      nPhotos: nIds(r, ['Image of Defect 1', 'Image of Defect 2']) }]);
  }
  for (const r of byKind.fuel || []) {
    const a = assetOf(r), k = mdy(r['Task Date']); if (!k) continue; if (!a) { missing('fuel', r); continue; }
    docs.push(['fuel/n-' + r['Task Summary'], { assetId: a.id, unit: a.unit, day: k, at: noonOf(k), by: r['Recorded By'], litres: num(r['QTY (litres)']), odo: num(r['ODO']), hours: num(r['Hour Meter']), note: r['Comments'] || '', receipts: nIds(r, ['Receipt Image 1', 'Receipt Image 2']), imported: true }]);
  }
  const sites = Object.values(CX.sites() || {}), siteOf = no => { const n = String(no || '').toUpperCase(); return n && sites.find(s => String(s.jobCode || '').toUpperCase() === n) || null; };
  const emps = (r, n) => Array.from({ length: n }, (_, i) => r['Employee ' + (i + 1)]).filter(Boolean);
  for (const r of byKind.daily || []) {
    const k = mdy(r['Task Date']); if (!k) continue; const s = siteOf(r['Job Number']);
    docs.push(['nlog/n-' + r['Task Summary'], { kind: 'daily', day: k, at: r['Start Time'] ? Date.parse(r['Start Time']) || noonOf(k) : noonOf(k), by: r['Recorded By'], job: r['Job Name'], jobNo: r['Job Number'], siteId: s ? s.id : null,
      d: { task: [r['Task Code 1'], r['Task Code 1 Name']].filter(Boolean).join(': '), people: num(r['Number of Personnel on Site']), weather: r['Weather & Tempature'], material: [r['Material QTY 1'], r['Material U of M 1'], r['Material Used 1']].filter(Boolean).join(' '),
        crew: emps(r, 5), signed: nIds(r, ['Employee Signature 1', 'Employee Signature 2', 'Employee Signature 3', 'Employee Signature 4', 'Employee Signature 5']), comments: r['Additional Comments'], supervisor: r['Supervisor'] } }]);
  }
  for (const r of byKind.flha || []) {
    const k = mdy(r['Task Date']); if (!k) continue; const s = siteOf(r['Job Number']);
    docs.push(['nlog/n-' + r['Task Summary'], { kind: 'flha', day: k, at: noonOf(k), by: r['Recorded By'], job: r['Job Name'], jobNo: r['Job Number'], siteId: s ? s.id : null,
      d: { task: r['Task 1'], alone: r['Working Alone'], ppe: r['PPE'], muster: r['Muster Point'], erp: r['Emergency Response Plan'],
        hazards: [['Hazard 1', 'Priority 1'], ['Hazard 1B', 'Priority 1B'], ['Hazard 1C', 'Priority 1C']].filter(([h]) => r[h]).map(([h, p]) => r[h] + (r[p] ? ' (' + r[p] + ')' : '')),
        crew: emps(r, 8), signed: nIds(r, Array.from({ length: 8 }, (_, i) => 'Employee Signature ' + (i + 1))), supervisor: r['Supervisor'], reviewed: yes(r['Reviewed by Supervisor']) } }]);
  }
  for (const r of byKind.toolbox || []) {
    const k = mdy(r['Meeting Date']) || mdy(r['Task Date']); if (!k) continue;
    docs.push(['nlog/n-' + r['Task Summary'], { kind: 'toolbox', day: k, at: noonOf(k), by: r['Recorded By'], job: r['Job Name'], jobNo: r['Job Number'], siteId: null,
      d: { topics: [1, 2, 3, 4, 5, 6].map(i => r['Topics ' + i]).filter(Boolean), notes: r['Meeting Notes'], action: r['Further Action'], supervisor: r['Supervisor Name'], reviewed: yes(r['Supervisor Review Completed']) } }]);
  }
  return { docs, miss, note };
}

export async function importNektar(files) {
  const byKind = {}, assetFiles = [], skipped = [];
  for (const f of files) {
    const text = await f.text(), rows = parseCSV(text.replace(/^﻿/, '')); if (!rows.length) { skipped.push(f.name); continue; }
    const k = kindOf(Object.keys(rows[0]));
    if (k === 'assets') assetFiles.push(f); else if (k) (byKind[k] = byKind[k] || []).push(...rows); else skipped.push(f.name);
  }
  if (assetFiles.length && !Object.keys(byKind).length) return importAssets(assetFiles);
  const unitKinds = ['row', 'rfr', 'preuse', 'fuel'].filter(k => byKind[k]);
  if (unitKinds.length && !assetList().length) toast('Unit history (work orders, pre-trips, fuel) needs the asset lists imported first (Assets tab); daily logs, FLHAs and toolbox meetings come in now', 'bad');
  const { docs, miss, note } = build(byKind), cnt = p => docs.filter(([path]) => path.startsWith(p)).length;
  const wos = docs.filter(([p]) => p.startsWith('wos/')), openW = wos.filter(([, d]) => d.status !== 'closed');
  CX.dialog('Import Nektar history', `<table class="t">${Object.entries(byKind).map(([k, r]) => `<tr><td>${esc(KIND[k])}</td><td style="text-align:right">${r.length}</td></tr>`).join('')}</table>
    ${(n => n ? `<div class="banner warn small">${n} daily log / FLHA / toolbox row${n > 1 ? 's' : ''} had no date HL could read and will be skipped.</div>` : '')(['daily', 'flha', 'toolbox'].reduce((a, k) => a + (byKind[k] || []).filter(r => !mdy(r['Task Date'])).length, 0))}
    <p>This adds: <b>${wos.length} work orders</b> (${openW.length} still open), <b>${cnt('preuse/')} pre-use inspections</b>, <b>${cnt('fuel/')} fuel fills</b>, <b>${cnt('nlog/')}</b> daily logs, FLHAs and toolbox meetings.</p>
    ${note.length ? `<p class="small"><b>Repair requests with no record of work yet</b> (added as open work orders):<br>${note.map(esc).join('<br>')}</p>` : ''}
    ${Object.keys(miss).length ? `<div class="banner warn small">Units not in the asset list (skipped): ${Object.entries(miss).map(([k, s]) => `${esc(KIND[k])}: ${esc([...s].join(', '))}`).join('; ')}</div>` : ''}
    ${assetFiles.length ? '<p class="small muted">Asset list files: import those in the Assets tab.</p>' : ''}${skipped.length ? `<p class="small muted">Not recognised: ${esc(skipped.join(', '))}</p>` : ''}
    <p class="small muted">Photos, receipts and signatures stay in Nektar; the export only lists them. Importing the same files again updates these records rather than doubling them.</p>`,
    [{ label: 'Cancel' }, { label: 'Import', cls: 'primary', run: async d => {
      try {
        for (let i = 0; i < docs.length; i += 400) await CX.backend.batch(docs.slice(i, i + 400).map(([path, data]) => ({ op: 'set', path, data: clean(data) })));
        H.list = null; const nl = docs.filter(([p]) => p.startsWith('nlog/')).map(([, x]) => x.kind);
        d.close(); toast(`Imported ${docs.length} records from Nektar${nl.length ? ` (${nl.filter(k => k === 'daily').length} daily logs, ${nl.filter(k => k === 'flha').length} FLHAs, ${nl.filter(k => k === 'toolbox').length} toolbox meetings)` : ''}. See them under Browse.`);
      } catch (e) { toast(/quota/i.test(String(e && (e.name || e.message))) ? 'The test app’s browser storage is full: this import is too big for the test copy (the live app has no such limit)' : errText(e), 'bad'); }
    } }]);
}

/* ---------- Office: Nektar history (daily logs, FLHAs, toolbox meetings) ---------- */
const H = { kind: 'daily', q: '', from: '', to: '', list: null, sort: 'new', job: '', client: '', pack: false, lay: (() => { try { return localStorage.getItem('hl-nk-lay') || 'three'; } catch (e) { return 'three'; } })() };
const SORTS = [['new', 'Newest first'], ['old', 'Oldest first'], ['job', 'By job code'], ['site', 'By site'], ['client', 'By client'], ['by', 'By person']];
const siteOfLog = x => (x.siteId && CX.sites && (CX.sites() || {})[x.siteId]) || null;
const clientOf = x => { const s = siteOfLog(x); return (s && (s.billTo || s.owner)) || ''; };
// The heading a record falls under when grouped (job code, site, client or person).
const groupOf = x => H.sort === 'job' ? (x.jobNo ? `${x.jobNo} · ${x.job || ''}` : `No job code · ${x.job || ''}`) : H.sort === 'site' ? (x.job || 'No site') : H.sort === 'client' ? (clientOf(x) || 'Client not matched') : H.sort === 'by' ? (x.by || 'Unknown') : '';
function sortLogs(L) {
  const by = H.sort, key = x => by === 'job' ? (x.jobNo || '~') + ' ' + (x.job || '') : by === 'site' ? (x.job || '~') : by === 'client' ? (clientOf(x) || '~') + ' ' + (x.job || '') : by === 'by' ? (x.by || '~') : '';
  return L.slice().sort((a, b) => by === 'new' ? b.at - a.at : by === 'old' ? a.at - b.at : key(a).localeCompare(key(b), undefined, { numeric: true }) || a.at - b.at);
}
export function historyCard() {
  return `<div class="card"><h2>Nektar history</h2><p>Brings Nektar’s exports into HL: <b>Records of work, Request for repairs, Pre-trip inspections, Fuel logs, Daily logs, FLHAs, Toolbox meetings</b> (and asset lists). Pick them all at once; HL works out which is which.</p>
    <input type="file" id="nkImp" accept=".csv,text/csv" multiple> <button class="btn" id="nkView" type="button">Browse daily logs, FLHAs & toolbox meetings</button></div>`;
}
export function wireHistory(p) {
  const i = $('#nkImp', p); if (i) i.onchange = () => { const fs = [...i.files]; i.value = ''; if (fs.length) importNektar(fs).catch(e => toast(errText(e), 'bad')); };
  const v = $('#nkView', p); if (v) v.onclick = () => { H.list = null; browse(); };
}
export async function browse(kind) {
  if (kind) { H.kind = kind; H.list = null; }   // opened from Safety: always fresh
  if (!H.list) { H.list = await CX.backend.list('nlog'); H.list.sort((a, b) => b.at - a.at); }
  const q = H.q.toLowerCase(), rows = H.list.filter(x => x.kind === H.kind).filter(x => (!H.from || x.day >= H.from) && (!H.to || x.day <= H.to))
    .filter(x => !q || [x.job, x.jobNo, x.by, JSON.stringify(x.d)].join(' ').toLowerCase().includes(q))
    .filter(x => !H.job || (x.jobNo || '') === H.job).filter(x => !H.client || clientOf(x) === H.client);
  const ofKind = H.list.filter(x => x.kind === H.kind), jobs = [...new Map(ofKind.filter(x => x.jobNo).map(x => [x.jobNo, x.job])).entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));
  const clients = [...new Set(ofKind.map(clientOf).filter(Boolean))].sort();
  rows.splice(0, rows.length, ...sortLogs(rows));
  const sum = x => x.kind === 'daily' ? `${x.d.task || ''}${x.d.material ? ' · ' + x.d.material : ''}${x.d.weather ? ' · ' + x.d.weather + '°' : ''}` : x.kind === 'flha' ? `${x.d.task || ''} · ${x.d.hazards.join('; ')}` : x.d.topics.slice(0, 3).join('; ');
  const d = CX.dialog('Nektar history', `<div class="row" style="gap:6px;flex-wrap:wrap">${[['daily', 'Daily logs'], ['flha', 'FLHAs'], ['toolbox', 'Toolbox meetings']].map(([k, l]) => `<button class="btn sm ${H.kind === k ? 'primary' : ''}" data-hk="${k}" type="button">${l} (${H.list.filter(x => x.kind === k).length})</button>`).join('')}</div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:8px 0"><input type="date" id="hkF" value="${H.from}" style="width:auto"><input type="date" id="hkT" value="${H.to}" style="width:auto"><input id="hkQ" placeholder="Search site, job #, person, task" value="${esc(H.q)}" style="flex:1 1 160px;width:auto"></div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:0 0 8px"><select id="hkJ" style="width:auto;max-width:260px"><option value="">All job codes</option>${jobs.map(([j, n]) => `<option value="${esc(j)}" ${j === H.job ? 'selected' : ''}>${esc(j)} · ${esc(n || '')}</option>`).join('')}</select>
      ${clients.length ? `<select id="hkC" style="width:auto;max-width:220px"><option value="">All clients</option>${clients.map(c => `<option ${c === H.client ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>` : ''}
      ${H.kind === 'daily' ? `<label class="small">Field ticket layout <select id="hkLy" style="width:auto">${[['one', 'One per page'], ['two', '2 per page'], ['three', '3 per page'], ['list', 'Packed list']].map(([k, l]) => `<option value="${k}" ${H.lay === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
      <label class="small">Order <select id="hkS" style="width:auto">${SORTS.map(([k, l]) => `<option value="${k}" ${k === H.sort ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:0 0 8px">${H.kind === 'daily' ? '<button class="btn sm primary" id="hkTk" type="button">🧾 Print as field tickets</button>' : ''}<button class="btn sm" id="hkPr1" type="button">🖨 Print these (one page each)</button><button class="btn sm" id="hkPrL" type="button">🖨 Print list</button><button class="btn sm" id="hkCsv" type="button">CSV</button></div>
    <p class="small muted">${rows.length} shown${rows.length > 300 ? ' (first 300)' : ''}</p>
    <div class="tscroll"><table class="t"><thead><tr><th>Date</th><th>Site / job</th><th>By</th><th>Details</th></tr></thead><tbody>${rows.slice(0, 300).map((x, i, a) => `${groupOf(x) && (i === 0 || groupOf(a[i - 1]) !== groupOf(x)) ? `<tr class="asgrp"><th colspan="4">${esc(groupOf(x))} <span class="muted">(${rows.filter(y => groupOf(y) === groupOf(x)).length})</span></th></tr>` : ''}<tr><td style="white-space:nowrap"><button class="link small" type="button" data-hkp="${esc(x.id)}" title="Print">🖨</button>${x.kind === 'daily' ? ` <button class="link small" type="button" data-hkt="${esc(x.id)}" title="Print as a field ticket">🧾</button>` : ''}${CX.owner && CX.owner() ? ` <button class="link small" type="button" data-hkd="${esc(x.id)}" title="Delete">🗑</button>` : ''} ${esc(day(x.at))}${x.kind === 'daily' ? '<div class="small muted">' + esc(t12(x.at)) + '</div>' : ''}</td><td>${esc(x.job || '')}<div class="small muted">${esc(x.jobNo || '')}</div></td><td>${esc(x.by)}</td>
      <td class="small">${esc(sum(x))}${x.d.crew && x.d.crew.length ? `<div class="muted">Crew: ${esc(x.d.crew.join(', '))}</div>` : ''}${x.d.comments || x.d.notes ? `<div>${esc(x.d.comments || x.d.notes)}</div>` : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">None. Import the Nektar exports first.</td></tr>'}</tbody></table></div>`, [{ label: 'Close' }]);
  $$('[data-hk]', d).forEach(b => b.onclick = () => { H.kind = b.dataset.hk; H.job = ''; H.client = ''; browse(); });
  if ($('#hkLy', d)) $('#hkLy', d).onchange = e => { H.lay = e.target.value; try { localStorage.setItem('hl-nk-lay', H.lay); } catch (x) { } };
  $('#hkJ', d).onchange = e => { H.job = e.target.value; browse(); }; $('#hkS', d).onchange = e => { H.sort = e.target.value; browse(); }; if ($('#hkC', d)) $('#hkC', d).onchange = e => { H.client = e.target.value; browse(); };
  $('#hkF', d).onchange = () => { H.from = $('#hkF', d).value; browse(); }; $('#hkT', d).onchange = () => { H.to = $('#hkT', d).value; browse(); };
  $('#hkQ', d).onchange = () => { H.q = $('#hkQ', d).value; browse(); };
  $('#hkPr1', d).onclick = () => { if (!rows.length) return toast('Nothing to print', 'bad'); if (rows.length > 300) return toast(`${rows.length} is too many at once. Narrow the dates or search.`, 'bad'); printLogs(rows); };
  $('#hkPrL', d).onclick = () => printLogList(rows);
  if ($('#hkTk', d)) $('#hkTk', d).onclick = () => { if (!rows.length) return toast('Nothing to print', 'bad'); if (rows.length > 300) return toast(`${rows.length} is too many at once. Narrow the dates or search.`, 'bad'); printLogTickets(rows); };
  $$('[data-hkt]', d).forEach(b => b.onclick = () => { const x = H.list.find(y => y.id === b.dataset.hkt); if (x) printLogTickets([x]); });
  $$('[data-hkp]', d).forEach(b => b.onclick = () => { const x = H.list.find(y => y.id === b.dataset.hkp); if (x) printLogs([x]); });
  $$('[data-hkd]', d).forEach(b => twoTap(b, (r => { const n = r && retainNote(r.kind === 'flha' ? 'flha' : r.kind === 'toolbox' ? 'toolbox' : r.kind === 'pretrip' ? 'preuse' : '', r.day); return n ? 'Tap again to delete. ' + n : 'Tap again to delete'; })(H.list.find(y => y.id === b.dataset.hkd)), async () => { try { await CX.backend.del('nlog/' + b.dataset.hkd); H.list = H.list.filter(y => y.id !== b.dataset.hkd); toast('Deleted'); browse(); } catch (e) { toast(errText(e), 'bad'); } }));
  $('#hkCsv', d).onclick = () => {
    const qq = v => `"${String(v ?? '').replace(/"/g, '""')}"`, out = [['Date', 'Site', 'Job #', 'By', 'Details', 'Crew', 'Comments'].map(qq).join(','), ...rows.map(x => [x.day, x.job, x.jobNo, x.by, sum(x), (x.d.crew || []).join('; '), x.d.comments || x.d.notes || ''].map(qq).join(','))];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([out.join('\r\n')], { type: 'text/csv' })); a.download = `nektar-${H.kind}.csv`; a.click();
  };
}

/* ---------- Printing Nektar records (FLHA, toolbox meeting, daily log) with the company look ---------- */
const KT = { flha: 'Field Level Hazard Assessment (FLHA)', toolbox: 'Toolbox meeting', daily: 'Daily log' };
const dl = k => new Date(k + 'T12:00').toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
const kvh = pairs => `<div class="kv">${pairs.filter(([, v]) => v != null && v !== '').map(([l, v]) => `<div><span>${esc(l)}:</span>${esc(v)}</div>`).join('')}</div>`;
function logPage(x) {
  const d = x.d || {}, site = [x.job, x.jobNo ? '#' + x.jobNo : ''].filter(Boolean).join(' ');
  let body = kvh([['Date', dl(x.day)], ['Site / job', site], ['Recorded by', x.by], ['Supervisor', d.supervisor], ...(x.kind === 'daily' ? [['Time', t12(x.at)]] : [])]);
  if (x.kind === 'flha') body += `<h2>Task</h2><p class="pre">${esc(d.task || '')}</p>
    <h2>Hazards (priority)</h2>${(d.hazards || []).length ? `<table><tbody>${d.hazards.map((h, i) => `<tr><td style="width:24px">${i + 1}</td><td>${esc(h)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">None listed.</p>'}
    <h2>Controls & emergency</h2>${kvh([['PPE', d.ppe], ['Working alone', d.alone], ['Muster point', d.muster], ['Emergency response plan', d.erp]])}`;
  if (x.kind === 'toolbox') body += `<h2>Topics</h2>${(d.topics || []).length ? `<ul>${d.topics.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="muted">None listed.</p>'}${d.notes ? `<h2>Meeting notes</h2><p class="pre">${esc(d.notes)}</p>` : ''}${d.action ? `<h2>Further action</h2><p class="pre">${esc(d.action)}</p>` : ''}`;
  if (x.kind === 'daily') body += `<h2>Work</h2>${kvh([['Task', d.task], ['People on site', d.people], ['Weather / temperature', d.weather], ['Material', d.material]])}${d.comments ? `<h2>Comments</h2><p class="pre">${esc(d.comments)}</p>` : ''}`;
  if ((d.crew || []).length) body += `<h2>Crew</h2><table><thead><tr><th>Name</th></tr></thead><tbody>${d.crew.map(n => `<tr><td>${esc(n)}</td></tr>`).join('')}</tbody></table>${d.signed != null ? `<p class="muted">${d.signed} of ${d.crew.length} signed in Nektar (signatures are kept in Nektar).</p>` : ''}`;
  if (x.kind !== 'daily') body += `<p><b>Reviewed by supervisor:</b> ${d.reviewed ? '✓ Yes' : 'No'}</p>`;
  return `<section class="pg page">${header(KT[x.kind].toUpperCase(), `${esc(site)} · ${esc(dl(x.day))}`, CX.company ? CX.company() : {})}${body}<p class="foot">From Nektar.</p></section>`;
}
// A Nektar daily log printed as an HL field ticket (same number format: FT-yymmdd-JOB#), with the site's client, address and bill-to when the job # matches a site.
function logTicket(x) { return `<section class="pg page">${ticketInner(x)}</section>`; }
function ticketInner(x, short) {
  const d = x.d || {}, s = (x.siteId && CX.sites && (CX.sites() || {})[x.siteId]) || null, no = `FT-${x.day.replace(/-/g, '').slice(2)}-${x.jobNo || (s && s.jobCode) || 'NK'}`;
  const addr = s ? (Array.isArray(s.addresses) ? s.addresses : String(s.addresses || '').split(/\n|;/)).map(a => String(a).trim()).filter(Boolean) : [];
  return `${header('Field ticket', `<b>${esc(no)}</b>* <span style="display:inline-block;padding:0 6px;border:1px solid #b5651d;border-radius:8px;color:#8a4a10;font-size:10px;font-weight:700;vertical-align:1px">FROM NEKTAR</span> · ${esc(new Date(x.day + 'T12:00').toLocaleDateString('en-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }))}`, CX.company ? CX.company() : {})}
    <table><tbody><tr><th style="width:16%">Site</th><td><b>${esc(s ? s.name : x.job || '')}</b></td><th style="width:14%">Client</th><td>${esc(s ? s.owner || '' : '')}</td></tr>
      <tr><th>Address</th><td>${addr.map(esc).join('<br>')}</td><th>Bill to</th><td>${esc(s ? s.billTo || s.owner || '' : '')}</td></tr>
      <tr><th>Job code</th><td><b>${esc(x.jobNo || (s && s.jobCode) || '')}</b></td><th></th><td></td></tr></tbody></table>
    <h2>Services</h2><table><thead><tr><th style="width:34%">Service</th><th style="width:14%">Start</th><th>Crew</th><th style="width:20%">Weather</th></tr></thead><tbody>
      <tr><td><b>${esc(d.task || 'Snow & ice service')}</b>${d.material ? `<div class="muted">Material: ${esc(d.material)}</div>` : ''}</td><td>${esc(t12(x.at))}</td><td>${(d.crew || []).map(esc).join('<br>') || esc(x.by || '')}</td><td>${esc(d.weather ? (/°|c$/i.test(d.weather) ? d.weather : d.weather + '°C') : '')}</td></tr></tbody></table>
    ${d.comments ? `<h2>Notes</h2><p class="pre nkcm">${esc(d.comments)}</p>` : ''}
    <p class="foot">* From Nektar: recorded in Nektar (before the HL app) by ${esc(x.by || '')}${d.supervisor ? ' · supervisor ' + esc(d.supervisor) : ''}.${short ? '' : ' Photos and signatures are kept in Nektar.'}</p>`;
}
// Compact: many tickets per page (the logo header once per printout), each ticket kept whole on its page.
function logTicketMini(x) {
  const d = x.d || {}, s = (x.siteId && CX.sites && (CX.sites() || {})[x.siteId]) || null, no = `FT-${x.day.replace(/-/g, '').slice(2)}-${x.jobNo || (s && s.jobCode) || 'NK'}`;
  const addr = s ? (Array.isArray(s.addresses) ? s.addresses : String(s.addresses || '').split(/\n|;/)).map(a => String(a).trim()).filter(Boolean).join(' / ') : '';
  return `<div class="nkc"><div class="nkh"><b>${esc(no)}*</b> <span class="nktag">FROM NEKTAR</span> · ${esc(new Date(x.day + 'T12:00').toLocaleDateString('en-CA', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }))} · ${esc(t12(x.at))}</div>
    <div><b>${esc(s ? s.name : x.job || '')}</b>${s && (s.billTo || s.owner) ? ' · ' + esc(s.billTo || s.owner) : ''}${addr ? ' · ' + esc(addr) : ''}${x.jobNo ? ' · Job <b>' + esc(x.jobNo) + '</b>' : ''}</div>
    <div><b>${esc(d.task || 'Snow & ice service')}</b>${d.material ? ' · ' + esc(d.material) : ''}${d.weather ? ' · ' + esc(/°|c$/i.test(d.weather) ? d.weather : d.weather + '°C') : ''} · Crew: ${esc((d.crew || []).join(', ') || x.by || '')}</div>
    ${d.comments ? `<div class="nkn">${esc(d.comments)}</div>` : ''}</div>`;
}
const MINI_CSS = '<style>.nkc{border:1px solid #c9d3cb;border-radius:4px;padding:5px 8px;margin:0 0 5px;font-size:10.5px;line-height:1.35;break-inside:avoid;page-break-inside:avoid}.nkh{font-size:11px;margin-bottom:1px}.nktag{display:inline-block;padding:0 5px;border:1px solid #b5651d;border-radius:8px;color:#8a4a10;font-size:8.5px;font-weight:700}.nkn{color:#333;font-style:italic}</style>';
// Same look as the app's own field tickets (same window and style), with the FROM NEKTAR tag and footnote.
function tkSection(x) {
  const d = x.d || {}, s = (x.siteId && CX.sites && (CX.sites() || {})[x.siteId]) || null, no = `FT-${x.day.replace(/-/g, '').slice(2)}-${x.jobNo || (s && s.jobCode) || 'NK'}`;
  const addr = s ? (Array.isArray(s.addresses) ? s.addresses : String(s.addresses || '').split(/\n|;/)).map(a => String(a).trim()).filter(Boolean) : [], jc = x.jobNo || (s && s.jobCode) || '';
  return `<section class="tk">${CX.tkHead()}
    <div class="ttl"><h1>Field ticket</h1><div><b>${esc(no)}*</b> <span class="nkt">FROM NEKTAR</span><br>${esc(new Date(x.day + 'T12:00').toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }))}</div></div>
    <table class="site"><tr><th>Site</th><td><b>${esc(s ? s.name : x.job || '')}</b></td><th>Client</th><td>${esc(s ? s.owner || '' : '')}</td></tr>
      <tr><th>Address</th><td>${addr.map(esc).join('<br>')}</td><th>Bill to</th><td>${esc(s ? s.billTo || s.owner || '' : '')}</td></tr>
      ${jc ? `<tr><th>Job code</th><td><b>${esc(jc)}</b></td><th></th><td></td></tr>` : ''}</table>
    <h2>Services</h2>
    <table class="svc"><thead><tr><th style="width:30%">Service</th><th style="width:12%">Start</th><th style="width:28%">Crew</th><th>Weather</th></tr></thead><tbody>
      <tr><td><b>${esc(d.task || 'Snow & ice service')}</b>${d.material ? `<div class="m">Material: ${esc(d.material)}</div>` : ''}${d.comments ? `<div class="m clamp">Note: ${esc(d.comments)}</div>` : ''}</td>
        <td>${esc(t12(x.at))}</td><td>${(d.crew || []).map(esc).join('<br>') || esc(x.by || '')}</td><td>${esc(d.weather ? (/°|c$/i.test(d.weather) ? d.weather : d.weather + '°C') : '')}</td></tr></tbody></table>
    <p class="m">* From Nektar: recorded in Nektar (before the HL app) by ${esc(x.by || '')}${d.supervisor ? ' · supervisor ' + esc(d.supervisor) : ''}. Photos and signatures are kept in Nektar.</p></section>`;
}
// The full field ticket, three to a letter page (each in its own third, with a cut line between).
const T3_CSS = '<style>.t3{height:3.18in;overflow:hidden;box-sizing:border-box;padding:2px 0 6px;border-bottom:1px dashed #9aa5ae;margin-bottom:6px;font-size:9.5px;line-height:1.3}.t3:last-child{border-bottom:0;margin-bottom:0}'
  + '.t3 header{gap:10px;padding-bottom:4px;margin-bottom:4px;border-bottom-width:2px}.t3 header img{height:30px}.t3 h1{font-size:13px}.t3 .sub{font-size:9.5px}.t3 .co{font-size:8.5px}.t3 .co b{font-size:10px}'
  + '.t3 h2{font-size:10px;margin:5px 0 2px;padding:1px 5px}.t3 table{margin:2px 0}.t3 th,.t3 td{padding:2px 5px}.t3 .foot{margin-top:4px;font-size:8px}.t3 .nkcm{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;margin:2px 0}</style>';
function printLogTickets(list, title = 'Field tickets') {
  if (!list.length) return;
  H.pack = H.lay === 'list';
  if (!H.pack && CX.tkPrint && CX.tkHead) return CX.tkPrint(list.length === 1 ? `Field ticket ${list[0].day} ${list[0].job || ''}` : `${title} (Nektar) ${list[0].day} to ${list[list.length - 1].day}`, list.map(tkSection).join(''), list.length, list.length === 1 ? 'one' : H.lay);
  if (H.lay === 'three' && list.length > 1) { const pages = []; for (let i = 0; i < list.length; i += 3) pages.push(`<section class="pg page">${list.slice(i, i + 3).map(x => `<div class="t3">${ticketInner(x, true)}</div>`).join('')}</section>`);
    return printDoc(`${title} (Nektar) ${list[0].day} to ${list[list.length - 1].day}`, T3_CSS + pages.join('')); }
  if (H.pack && list.length > 1) return printDoc(`${title} (Nektar) ${list[0].day} to ${list[list.length - 1].day}`, `${MINI_CSS}<section class="pg">${header(title, `${list.length} from Nektar${H.job ? ' · job ' + esc(H.job) : ''}${H.client ? ' · ' + esc(H.client) : ''}`, CX.company ? CX.company() : {})}
    ${list.map((x, i) => `${groupOf(x) && (i === 0 || groupOf(list[i - 1]) !== groupOf(x)) ? `<h2 style="margin:8px 0 4px">${esc(groupOf(x))}</h2>` : ''}${logTicketMini(x)}`).join('')}
    <p class="foot">* From Nektar: recorded in Nektar before the HL app. Photos and signatures are kept in Nektar.</p></section>`);
  printDoc(list.length === 1 ? `Field ticket ${list[0].day} ${list[0].job || ''}` : `Field tickets (Nektar) ${list[0].day} to ${list[list.length - 1].day}`, list.map(logTicket).join('')); }
export function printLogs(list) { if (!list.length) return; H.pack = H.lay === 'list'; if (H.lay !== 'one' && list[0].kind === 'daily' && list.length > 1) return printLogTickets(list, 'Daily logs'); printDoc(list.length === 1 ? `${KT[list[0].kind]} ${list[0].day}` : KT[list[0].kind] + 's', list.map(logPage).join('')); }
// kind and subtitle can be passed in (COR stats prints its own list, not grouped by whatever Nektar records is sorted by).
export function printLogList(list, kind, subT) {
  const k = kind || H.kind, grp = kind ? () => '' : groupOf, sub = subT || `${list.length} records${H.from ? ' from ' + dl(H.from) : ''}${H.to ? ' to ' + dl(H.to) : ''}${H.job ? ' · job ' + H.job : ''}${H.client ? ' · ' + H.client : ''}${H.q ? ' · “' + H.q + '”' : ''}${H.sort !== 'new' && H.sort !== 'old' ? ' · ' + SORTS.find(x => x[0] === H.sort)[1].toLowerCase() : ''}`;
  const cols = k === 'flha' ? ['Date', 'Site / job', 'By', 'Task', 'Hazards', 'Crew', 'Reviewed'] : k === 'toolbox' ? ['Date', 'Site / job', 'By', 'Topics', 'Reviewed'] : ['Date', 'Site / job', 'By', 'Task', 'Crew'];
  const row = x => { const d = x.d || {}, site = esc([x.job, x.jobNo ? '#' + x.jobNo : ''].filter(Boolean).join(' '));
    return k === 'flha' ? [esc(dl(x.day)), site, esc(x.by), esc(d.task || ''), esc((d.hazards || []).join('; ')), esc((d.crew || []).join(', ')), d.reviewed ? '✓' : '']
      : k === 'toolbox' ? [esc(dl(x.day)), site, esc(x.by), esc((d.topics || []).join('; ')), d.reviewed ? '✓' : ''] : [esc(dl(x.day)), site, esc(x.by), esc(d.task || ''), esc((d.crew || []).join(', '))]; };
  printDoc(KT[k] + ' list', `<section class="pg">${header({ flha: 'FLHA records', toolbox: 'Toolbox meetings', daily: 'Daily logs' }[k].toUpperCase(), esc(sub), CX.company ? CX.company() : {})}<table><thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${list.map((x, i) => `${grp(x) && (i === 0 || grp(list[i - 1]) !== grp(x)) ? `<tr><th colspan="${cols.length}" style="background:#eef3ef;text-align:left;font-size:12px">${esc(grp(x))} (${list.filter(y => grp(y) === grp(x)).length})</th></tr>` : ''}<tr>${row(x).map((c, j) => `<td${j ? '' : ' style="white-space:nowrap"'}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="foot">From Nektar.</p></section>`);
}
