// Winter contracts and month-end contract billing (office app, Contracts tab).
// A contract: customer, sites, season, monthly rate, type (retainer / all inclusive / on call / misc), and for each service:
// included or extra, snowfall trigger, limit (per month or season) and extra rate. Plus fuel surcharge, holdback and invoice details.
// Month-end billing counts each contract's services from HL field tickets and works out the monthly rate, extras, fuel and holdback.
// Imports the "Job Tracker" workbook (Recurring Billing, Service Limits, Client Sites tabs) so nothing is retyped.
import { $, $$, esc, day, toast, errText, twoTap, slug } from './common.js';

export const SERVICES = [
  ['plow', 'Lot plow', 'per plow', 'plow'], ['plowH', 'Lot heavy', 'per plow', null], ['walk', 'Ped. walk', 'per visit', 'sidewalk'], ['walkH', 'Ped. heavy', 'per visit', null],
  ['sand', 'Sand application', 'per application', 'sanding'], ['melt', 'Ice melt', 'per kg', 'melt'], ['slush', 'Slush run', 'per run', null], ['safety', 'Site safety check', 'per check', 'checks'], ['curb', 'Curb protection', 'once', null]];
const SVC_N = Object.fromEntries(SERVICES.map(s => [s[0], s]));
export const TYPES = { retainer: 'Retainer', allin: 'All inclusive', oncall: 'On call (no monthly)', misc: 'Miscellaneous' };
const BILLED = { start: 'Beginning of month', end: 'End of month', oncall: 'On call', misc: 'Miscellaneous' };
const LB50 = 22.68;   // a 50 lb bag of ice melt, in kg
const money = n => n == null || isNaN(n) ? '' : '$' + (Math.round(n * 100) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const r2 = n => Math.round(n * 100) / 100;
const C = { list: [], cfg: {}, unsubs: [], view: 'list', q: '', type: '', month: null, out: null, busy: false };
let CX = null;
const mKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const mName = k => { const [y, m] = k.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }); };
const ymdMs = s => { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
export const contractsFor = siteId => C.list.filter(c => (c.siteIds || []).includes(siteId));

export function startContracts(ctx) {
  CX = ctx; C.unsubs.forEach(u => u()); C.unsubs = [];
  if (!C.month) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); C.month = mKey(d); }
  C.unsubs.push(ctx.backend.watchList('contracts', [], cs => { C.list = cs.sort((a, b) => a.name.localeCompare(b.name)); C.out = null; if (ctx.tab() === 'contracts') ctx.draw(); }, e => toast(errText(e), 'bad')));
  C.unsubs.push(ctx.backend.watch('meta/billing', d => { C.cfg = d || {}; }, () => {}));
  return () => C.unsubs.forEach(u => u());
}
const bagKg = () => +C.cfg.bagKg || LB50;

/* ---------- Issues: what's missing on a contract ---------- */
export function issuesOf(c) {
  const out = [];
  if (!(c.siteIds || []).length) out.push('No HL site linked');
  if (c.type !== 'oncall' && !(+c.monthly > 0)) out.push('No monthly rate');
  if (!c.start || !c.end) out.push('Season dates missing');
  if (['retainer', 'allin'].includes(c.type) && !c.trigger) out.push('No snowfall trigger');
  if (c.type === 'retainer' && c.mode === 'visits' && !SERVICES.some(([k]) => c.svc && c.svc[k] && c.svc[k].inc && c.svc[k].limit)) out.push('Retainer with no limits set');
  if (SERVICES.some(([k]) => c.svc && c.svc[k] && c.svc[k].text && c.svc[k].rate == null)) out.push('A rate needs checking (not a plain $ amount)');
  return out;
}

/* ---------- Contracts tab ---------- */
export function contractsTab(p) {
  const tabs = `<div class="row" style="gap:6px;margin-bottom:10px"><button class="btn ${C.view === 'list' ? 'primary' : ''}" data-cv="list" type="button">Contracts (${C.list.length})</button><button class="btn ${C.view === 'bill' ? 'primary' : ''}" data-cv="bill" type="button">Month-end billing</button></div>`;
  p.innerHTML = tabs + `<div id="cvBody"></div>`;
  $$('[data-cv]', p).forEach(b => b.onclick = () => { C.view = b.dataset.cv; CX.draw(); });
  if (C.view === 'bill') return billingView($('#cvBody', p));
  const q = C.q.toLowerCase(), rows = C.list.filter(c => (!C.type || c.type === C.type || (C.type === 'issues' && issuesOf(c).length)) && (!q || [c.name, c.customer, c.jobCode, c.po, c.notes].join(' ').toLowerCase().includes(q)));
  const iss = C.list.filter(c => issuesOf(c).length).length, monthly = C.list.filter(c => ['retainer', 'allin', 'misc'].includes(c.type)).reduce((s, c) => s + (+c.monthly || 0), 0);
  $('#cvBody', p).innerHTML = `<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h2 style="margin:0">Winter contracts</h2><div class="row" style="gap:6px">
      <label class="btn">Import Job Tracker workbook<input type="file" id="ctImp" accept=".xlsx,.xlsm" hidden></label><button class="btn primary" id="ctNew" type="button">+ New contract</button></div></div>
    <p class="small muted">${C.list.length} contracts · ${money(monthly)} a month in monthly rates · ${iss} need details filled in</p>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:8px 0">${[['', 'All'], ...Object.entries(TYPES), ['issues', `Needs details (${iss})`]].map(([k, l]) => `<button class="btn sm ${C.type === k ? 'primary' : ''}" data-ct="${k}" type="button">${esc(l)}</button>`).join('')}
      <input id="ctQ" placeholder="Search customer, site, job code, PO" value="${esc(C.q)}" style="flex:1 1 200px;width:auto"></div>
    <div class="tscroll"><table class="t"><thead><tr><th>Contract</th><th>Type</th><th>Billed</th><th>Monthly</th><th>Trigger</th><th>Season</th><th>Fuel</th><th>Holdback</th><th>Sites</th><th>Needs</th></tr></thead><tbody id="ctRows">${rowsHTML(rows)}</tbody></table></div>`;
  $$('[data-ct]', p).forEach(b => b.onclick = () => { C.type = b.dataset.ct; CX.draw(); });
  $('#ctQ', p).oninput = () => { C.q = $('#ctQ', p).value; const q2 = C.q.toLowerCase(); $('#ctRows', p).innerHTML = rowsHTML(C.list.filter(c => (!C.type || c.type === C.type || (C.type === 'issues' && issuesOf(c).length)) && (!q2 || [c.name, c.customer, c.jobCode, c.po, c.notes].join(' ').toLowerCase().includes(q2)))); wireRows(p); };
  $('#ctImp', p).onchange = () => { const f = $('#ctImp', p).files[0]; $('#ctImp', p).value = ''; if (f) importTracker(f).catch(e => toast('Could not read that workbook: ' + errText(e), 'bad')); };
  $('#ctNew', p).onclick = () => editContract(null);
  wireRows(p);
}
function rowsHTML(rows) {
  return rows.map(c => { const is = issuesOf(c), ns = (c.siteIds || []).length; return `<tr><td><button class="link" data-con="${c.id}" type="button"><b>${esc(c.name)}</b></button><div class="small muted">${esc(c.jobCode || '')}${c.po ? ' · PO ' + esc(c.po) : ''}</div></td>
    <td>${esc(TYPES[c.type] || c.type)}${c.type === 'retainer' ? `<div class="small muted">${c.mode === 'dollars' ? 'draws down $' : 'visit limits'}</div>` : ''}</td><td class="small">${esc(BILLED[c.billed] || '')}</td><td>${money(c.monthly)}</td><td class="small">${esc(c.trigger || '')}</td>
    <td class="small">${c.start ? esc(day(ymdMs(c.start))) : ''}${c.end ? ' – ' + esc(day(ymdMs(c.end))) : ''}</td><td class="small">${c.fuel ? `${c.fuel.pct}% over $${(+c.fuel.thr).toFixed(2)}` : ''}</td><td class="small">${c.holdback ? c.holdback + '%' : ''}</td>
    <td class="small">${ns ? ns + ' site' + (ns > 1 ? 's' : '') : ''}</td><td>${is.length ? `<span class="tag amber" title="${esc(is.join('\n'))}">${is.length}</span>` : '<span class="tag green">OK</span>'}</td></tr>`; }).join('') || '<tr><td colspan="10" class="muted">None. Import the Job Tracker workbook, or add a contract.</td></tr>';
}
const wireRows = p => $$('[data-con]', p).forEach(b => b.onclick = () => editContract(C.list.find(c => c.id === b.dataset.con)));

/* ---------- Edit a contract ---------- */
function editContract(c) {
  const isNew = !c; c = c || { name: '', type: 'retainer', mode: 'visits', billed: 'start', svc: {}, siteIds: [], start: '2026-11-01', end: '2027-04-30', terms: 'Net 30' };
  const sites = Object.values(CX.sites()).sort((a, b) => a.name.localeCompare(b.name)), sel = new Set(c.siteIds || []);
  const sv = k => (c.svc || {})[k] || {};
  const inp = (id, l, v, type = 'text', extra = '') => `<div><label class="f" for="${id}">${esc(l)}</label><input id="${id}" type="${type}" value="${esc(v ?? '')}" ${extra}></div>`;
  const d = CX.dialog(isNew ? 'New contract' : c.name, `${issuesOf(c).length && !isNew ? `<div class="banner warn small">Needs: ${esc(issuesOf(c).join(' · '))}</div>` : ''}
    <div class="two">${inp('ceN', 'Contract (customer – site)', c.name)}${inp('ceCu', 'Customer', c.customer)}</div>
    <div class="two"><div><label class="f" for="ceT">Type</label><select id="ceT">${Object.entries(TYPES).map(([k, l]) => `<option value="${k}" ${c.type === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      <div><label class="f" for="ceB">Billed</label><select id="ceB">${Object.entries(BILLED).map(([k, l]) => `<option value="${k}" ${c.billed === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div></div>
    <div id="ceModeBox"><label class="f" for="ceM">Retainer covers</label><select id="ceM"><option value="visits" ${c.mode !== 'dollars' ? 'selected' : ''}>A number of services (limits below); over the limit is billed at the extra rate</option><option value="dollars" ${c.mode === 'dollars' ? 'selected' : ''}>A dollar amount: services at the rates below draw down the monthly retainer; anything over it is billed</option></select></div>
    <div class="two">${inp('ceMo', 'Monthly rate ($, before GST)', c.monthly, 'number', 'step="0.01" inputmode="decimal"')}${inp('ceTr', 'Snowfall trigger (e.g. 4 cm)', c.trigger)}</div>
    <div class="two">${inp('ceS', 'Season start', c.start, 'date')}${inp('ceE', 'Season end', c.end, 'date')}</div>
    <h3>Services</h3><p class="small muted">Included: covered by the monthly rate (up to the limit, if a retainer with limits). Extra: billed every time at the rate. Ice melt counts the crews’ bags at ${bagKg()} kg a bag.</p>
    <div class="tscroll"><table class="t"><thead><tr><th>Service</th><th>Included</th><th>Trigger</th><th>Limit</th><th>Per</th><th>Extra rate $</th><th>Unit</th></tr></thead><tbody>
    ${SERVICES.map(([k, l, unit]) => { const s = sv(k); return `<tr><td><b>${esc(l)}</b>${s.text ? `<div class="small muted">Workbook: ${esc(s.text)}</div>` : ''}</td><td style="text-align:center"><input type="checkbox" data-si="${k}" ${s.inc ? 'checked' : ''} style="width:auto"></td>
      <td><input data-st="${k}" value="${esc(s.trig || '')}" style="width:100px"></td><td><input data-sl="${k}" type="number" min="0" value="${esc(s.limit ?? '')}" style="width:70px"></td>
      <td><select data-sp="${k}" style="width:auto"><option value="month">Month</option><option value="season" ${s.per === 'season' ? 'selected' : ''}>Season</option></select></td>
      <td><input data-sr="${k}" type="number" step="0.01" min="0" value="${esc(s.rate ?? '')}" style="width:90px"></td><td class="small">${esc(unit)}</td></tr>`; }).join('')}</tbody></table></div>
    <h3>Terms and invoicing</h3>
    <div class="two"><div><label class="f" for="ceF">Fuel surcharge</label><select id="ceF"><option value="">None</option>${['1.10', '1.20', '1.30'].map(t => `<option value="${t}" ${c.fuel && (+c.fuel.thr).toFixed(2) === t ? 'selected' : ''}>2.5% when the month’s diesel average is over $${t}/L</option>`).join('')}</select></div>
      ${inp('ceH', 'Holdback %', c.holdback, 'number', 'min="0" max="50" step="0.5"')}</div>
    <div class="two">${inp('cePo', 'Customer PO #', c.po)}${inp('ceTe', 'Payment terms', c.terms)}</div>
    <div class="two"><div><label class="f" for="ceI">Invoice style</label><select id="ceI"><option value="summary">Summary</option><option value="detailed" ${c.invStyle === 'detailed' ? 'selected' : ''}>Detailed (each visit listed)</option></select></div>${inp('ceA', 'Invoice attention / WCB #', c.attn)}</div>
    <div class="two">${inp('ceJ', 'Job code', c.jobCode)}${inp('ceR', 'Response time', c.response)}</div>
    <label class="f" for="ceNo">Notes</label><textarea id="ceNo" rows="2">${esc(c.notes || '')}</textarea>
    <h3>HL sites on this contract</h3><input id="ceSq" placeholder="Search sites" style="margin-bottom:6px"><div id="ceSites" style="max-height:200px;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:6px">${sites.map(s => `<label class="chk" style="display:flex" data-sn="${esc((s.name + ' ' + (s.jobCode || '')).toLowerCase())}"><input type="checkbox" data-site="${esc(s.id)}" ${sel.has(s.id) ? 'checked' : ''} style="width:auto"> ${esc(s.name)} <span class="small muted">${esc(s.jobCode || '')}</span></label>`).join('')}</div>
    ${c.src ? `<p class="small muted">From the Job Tracker workbook${c.srcDoc ? ' · contract: ' + esc(c.srcDoc) : ''}${c.dateStatus ? ' · ' + esc(c.dateStatus) : ''}</p>` : ''}`,
    [...(isNew ? [] : [{ label: 'Delete', cls: 'danger', two: 'Tap again to delete', run: async dd => { try { await CX.backend.del('contracts/' + c.id); dd.close(); toast('Deleted'); } catch (e) { toast(errText(e), 'bad'); } } }]), { label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async dd => {
      const name = $('#ceN').value.trim(); if (!name) return toast('Name the contract', 'bad');
      const svc = {}; for (const [k] of SERVICES) { const rate = $(`[data-sr="${k}"]`).value, lim = $(`[data-sl="${k}"]`).value, old = sv(k);
        svc[k] = { inc: $(`[data-si="${k}"]`).checked, trig: $(`[data-st="${k}"]`).value.trim(), limit: lim === '' ? null : +lim, per: $(`[data-sp="${k}"]`).value, rate: rate === '' ? null : +rate, ...(old.text ? { text: old.text } : {}) }; }
      const fv = $('#ceF').value, data = { name, customer: $('#ceCu').value.trim(), type: $('#ceT').value, billed: $('#ceB').value, mode: $('#ceM').value, monthly: $('#ceMo').value === '' ? null : +$('#ceMo').value, trigger: $('#ceTr').value.trim(),
        start: $('#ceS').value, end: $('#ceE').value, svc, fuel: fv ? { thr: +fv, pct: 2.5 } : null, holdback: +$('#ceH').value || 0, po: $('#cePo').value.trim(), terms: $('#ceTe').value.trim(), invStyle: $('#ceI').value, attn: $('#ceA').value.trim(),
        jobCode: $('#ceJ').value.trim(), response: $('#ceR').value.trim(), notes: $('#ceNo').value.trim(), siteIds: $$('[data-site]').filter(x => x.checked).map(x => x.dataset.site) };
      try { await CX.backend.set('contracts/' + (isNew ? slug(name) + '-' + Date.now().toString(36) : c.id), data, { merge: true }); dd.close(); toast('Saved'); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  d.classList.add('wide');
  const mode = () => { $('#ceModeBox').hidden = $('#ceT').value !== 'retainer'; }; $('#ceT').onchange = mode; mode();
  $('#ceSq').oninput = () => { const w = $('#ceSq').value.toLowerCase(); $$('[data-sn]').forEach(l => { l.hidden = w && !l.dataset.sn.includes(w); }); };
}

/* ---------- Month-end billing ---------- */
function meltKg(v) { const m = v.melt; if (!m || m.amt == null) return 0; const a = +m.amt || 0; return m.unit === 'bags' ? a * bagKg() : m.unit === 'bins' ? a * 3 * bagKg() : m.unit === 'bin' ? a / 100 * 3 * bagKg() : a; }
function countsFor(c, vis) {
  const n = Object.fromEntries(SERVICES.map(([k]) => [k, 0]));
  for (const id of c.siteIds || []) {
    n.plow += CX.count(id, 'plow', vis); n.walk += CX.count(id, 'sidewalk', vis); n.sand += CX.count(id, 'sanding', vis);
    n.safety += vis.filter(v => v.siteId === id && v.status === 'done' && CX.isCheck(v)).length;
    n.melt += vis.filter(v => v.siteId === id && v.status === 'done').reduce((s, v) => s + meltKg(v), 0);
  }
  n.melt = Math.round(n.melt * 10) / 10;
  return n;
}
const activeIn = (c, mk) => { const [y, m] = mk.split('-').map(Number), a = new Date(y, m - 1, 1).getTime(), b = new Date(y, m, 1).getTime(); return (!c.start || ymdMs(c.start) < b) && (!c.end || ymdMs(c.end) >= a); };
export function billOf(c, mk, n, seasonUsed) {
  const adj = ((c.adj || {})[mk]) || {}, cnt = k => (adj[k] != null ? +adj[k] : n[k]) || 0, lines = [], flags = [];
  const monthly = ['retainer', 'allin', 'misc'].includes(c.type) && activeIn(c, mk) ? +c.monthly || 0 : 0;
  let extras = 0;
  if (c.type === 'retainer' && c.mode === 'dollars') {
    let used = 0, plus = 0;   // included services draw down the retainer; extras are billed on top
    for (const [k, l] of SERVICES) { const s = (c.svc || {})[k] || {}, q = cnt(k); if (!q) continue; if (s.rate == null) { if (s.text) flags.push(`${l}: ${q} to bill by hand (rate “${s.text}”)`); continue; }
      if (s.inc) used += q * s.rate; else plus += q * s.rate; lines.push(`${l} ${q}${k === 'melt' ? ' kg' : ''} × ${money(s.rate)}${s.inc ? '' : ' (extra)'}`); }
    extras = Math.max(0, used - monthly) + plus; if (used) lines.push(`Used ${money(used)} of the ${money(monthly)} retainer`);
  } else {
    for (const [k, l] of SERVICES) {
      const s = (c.svc || {})[k] || {}, q = cnt(k); if (!q) continue;
      let bill = 0;
      if (c.type === 'oncall' || !s.inc) bill = q;
      else if (c.type === 'retainer' && s.limit != null) bill = s.per === 'season' ? Math.max(0, (seasonUsed[k] || 0) + q - s.limit) - Math.max(0, (seasonUsed[k] || 0) - s.limit) : Math.max(0, q - s.limit);
      if (!bill) continue;
      if (s.rate == null) { flags.push(`${l}: ${bill} to bill${s.text ? ` (rate “${s.text}”)` : ' (no rate set)'}`); continue; }
      extras += bill * s.rate; lines.push(`${l} ${bill}${k === 'melt' ? ' kg' : ''}${s.inc && s.limit != null ? ` over ${s.limit}/${s.per === 'season' ? 'season' : 'month'}` : ''} × ${money(s.rate)}`);
    }
  }
  const sub = r2(monthly + extras), avg = (C.cfg.fuelAvg || {})[mk], fuel = c.fuel && avg != null && +avg > +c.fuel.thr ? r2(sub * c.fuel.pct / 100) : 0;
  if (c.fuel && avg == null) flags.push('Enter this month’s diesel average for the fuel surcharge');
  const total = r2(sub + fuel), hold = c.holdback ? r2(total * c.holdback / 100) : 0;
  return { monthly, extras: r2(extras), lines, flags, fuel, hold, total, due: r2(total - hold), counts: Object.fromEntries(SERVICES.map(([k]) => [k, cnt(k)])) };
}
async function runBilling() {
  C.busy = true; CX.draw();
  try {
    const [y, m] = C.month.split('-').map(Number), a = new Date(y, m - 1, 1).getTime(), b = new Date(y, m, 1).getTime();
    const seasonStart = new Date(m >= 7 ? y : y - 1, 6, 1).getTime();   // season counts from July 1
    const all = await CX.loadVisits(seasonStart, b), vis = all.filter(v => v.startMs >= a && v.startMs < b), before = all.filter(v => v.startMs < a);
    C.out = C.list.filter(c => c.type === 'oncall' || activeIn(c, C.month)).map(c => { const n = countsFor(c, vis), su = countsFor(c, before); return { c, n, b: billOf(c, C.month, n, su) }; });
  } catch (e) { toast(errText(e), 'bad'); C.out = null; }
  C.busy = false; CX.draw();
}
function billingView(el) {
  const months = Array.from({ length: 8 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i + 1); return mKey(d); });
  const avg = (C.cfg.fuelAvg || {})[C.month];
  el.innerHTML = `<div class="row" style="gap:10px;flex-wrap:wrap;align-items:flex-end"><label>Month<select id="cbM" style="width:auto">${months.map(k => `<option value="${k}" ${k === C.month ? 'selected' : ''}>${esc(mName(k))}</option>`).join('')}</select></label>
      <label>Diesel average $/L (from this month’s fuel bills)<input id="cbF" type="number" step="0.001" min="0" value="${avg ?? ''}" style="width:130px"></label>
      <label>Ice melt bag (kg)<input id="cbK" type="number" step="0.01" value="${bagKg()}" style="width:90px"></label>
      <button class="btn go" id="cbGo" type="button">${C.out ? 'Recalculate' : 'Work out billing'}</button>${C.out ? '<button class="btn" id="cbCsv" type="button">Export for QuickBooks (CSV)</button>' : ''}</div>
    <p class="small muted">Counts come from completed HL visits at each contract’s sites (drive lanes then the full plow count as one plow). Heavy plows and walks, slush runs and curb protection aren’t told apart in the field yet: enter them with “Adjust”.</p>
    <div id="cbOut">${C.busy ? '<p class="muted">Counting visits…</p>' : C.out ? outHTML() : '<p class="muted">Pick the month and tap <b>Work out billing</b>.</p>'}</div>`;
  $('#cbM').onchange = () => { C.month = $('#cbM').value; C.out = null; CX.draw(); };
  $('#cbF').onchange = async () => { const v = $('#cbF').value; try { await CX.backend.set('meta/billing', { fuelAvg: { ...(C.cfg.fuelAvg || {}), [C.month]: v === '' ? null : +v } }, { merge: true }); C.cfg.fuelAvg = { ...(C.cfg.fuelAvg || {}), [C.month]: v === '' ? null : +v }; if (C.out) runBilling(); } catch (e) { toast(errText(e), 'bad'); } };
  $('#cbK').onchange = async () => { const v = +$('#cbK').value; if (v > 0) { await CX.backend.set('meta/billing', { bagKg: v }, { merge: true }); C.cfg.bagKg = v; if (C.out) runBilling(); } };
  $('#cbGo').onclick = runBilling;
  if ($('#cbCsv')) $('#cbCsv').onclick = exportCsv;
  $$('[data-inv]', el).forEach(b => b.onclick = () => markInvoiced(b.dataset.inv));
  $$('[data-adj]', el).forEach(b => b.onclick = () => adjust(b.dataset.adj));
  $$('[data-con]', el).forEach(b => b.onclick = () => editContract(C.list.find(c => c.id === b.dataset.con)));
}
function outHTML() {
  const groups = Object.keys(BILLED).map(g => [g, C.out.filter(x => x.c.billed === g || (!BILLED[x.c.billed] && g === 'start'))]).filter(([, r]) => r.length);
  const tot = C.out.reduce((s, x) => s + x.b.total, 0), done = C.out.filter(x => (x.c.inv || {})[C.month]).length;
  return `<p><b>${C.out.length} contracts · ${money(tot)} before GST</b> · ${done} invoiced · ${C.out.filter(x => x.b.flags.length).length} need a look</p>` + groups.map(([g, rows]) => `<h3>${esc(BILLED[g])} (${rows.length})</h3>
    <div class="tscroll"><table class="t"><thead><tr><th>Contract</th><th>Done this month</th><th>Monthly</th><th>Extras</th><th>Fuel</th><th>Total before GST</th><th>Holdback</th><th>Invoiced</th><th></th></tr></thead><tbody>
    ${rows.map(({ c, b }) => { const inv = (c.inv || {})[C.month], n = b.counts; return `<tr style="${b.flags.length && !inv ? 'background:var(--warn-bg)' : ''}"><td><button class="link" data-con="${c.id}" type="button"><b>${esc(c.name)}</b></button><div class="small muted">${esc(TYPES[c.type] || '')}${c.po ? ' · PO ' + esc(c.po) : ''}</div></td>
      <td class="small">${SERVICES.filter(([k]) => n[k]).map(([k, l]) => `${esc(l)} ${n[k]}${k === 'melt' ? ' kg' : ''}`).join(' · ') || '<span class="muted">nothing</span>'}</td><td>${money(b.monthly)}</td>
      <td class="small">${b.extras ? `<b>${money(b.extras)}</b><div>${esc(b.lines.join('; '))}</div>` : b.lines.length ? esc(b.lines.join('; ')) : ''}${b.flags.map(f => `<div style="color:#9a4a00">${esc(f)}</div>`).join('')}</td>
      <td>${b.fuel ? money(b.fuel) : ''}</td><td><b>${money(b.total)}</b></td><td>${b.hold ? money(b.hold) + '<div class="small muted">due now ' + money(b.due) + '</div>' : ''}</td>
      <td class="small">${inv ? `✓ ${esc(inv.qb || '')}<div class="muted">${esc(day(inv.at))}</div>` : ''}</td>
      <td style="white-space:nowrap"><button class="btn sm" data-adj="${c.id}" type="button">Adjust</button> ${inv ? '' : `<button class="btn sm primary" data-inv="${c.id}" type="button">Invoiced</button>`}</td></tr>`; }).join('')}</tbody></table></div>`).join('');
}
function adjust(id) {
  const x = C.out.find(y => y.c.id === id); if (!x) return;
  const adj = ((x.c.adj || {})[C.month]) || {};
  CX.dialog(`Adjust counts: ${x.c.name}`, `<p class="small muted">Counted from HL field tickets for ${esc(mName(C.month))}. Change a number to bill something different (blank = use the count).</p>
    <table class="t">${SERVICES.map(([k, l, unit]) => `<tr><td>${esc(l)}</td><td class="small muted">counted ${x.n[k]}${k === 'melt' ? ' kg' : ''}</td><td><input data-aj="${k}" type="number" step="any" min="0" value="${adj[k] ?? ''}" style="width:90px"></td></tr>`).join('')}</table>`,
    [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async d => {
      const a = {}; $$('[data-aj]').forEach(i => { if (i.value !== '') a[i.dataset.aj] = +i.value; });
      try { await CX.backend.update('contracts/' + id, { adj: { ...(x.c.adj || {}), [C.month]: a } }); d.close(); setTimeout(runBilling, 50); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
}
function markInvoiced(id) {
  const x = C.out.find(y => y.c.id === id); if (!x) return;
  CX.dialog(`Invoiced: ${x.c.name}`, `<p>${esc(mName(C.month))} · ${money(x.b.total)} before GST${x.b.hold ? ` (holdback ${money(x.b.hold)})` : ''}</p><label class="f" for="ivQ">QuickBooks invoice #</label><input id="ivQ">`,
    [{ label: 'Cancel' }, { label: 'Mark invoiced', cls: 'primary', run: async d => {
      try { await CX.backend.update('contracts/' + id, { inv: { ...(x.c.inv || {}), [C.month]: { qb: $('#ivQ').value.trim(), at: Date.now(), by: CX.me(), total: x.b.total } } }); d.close(); toast('Marked invoiced'); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
}
function exportCsv() {
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['Contract', 'Customer', 'Job code', 'Customer PO', 'Billed', 'Month', 'Monthly rate', 'Extras', 'Extras detail', 'Fuel surcharge', 'Total before GST', 'Holdback', 'Due now (before GST)', 'Attention / WCB', 'Invoice style', 'Needs a look', 'Invoiced', 'QB #'];
  const rows = C.out.map(({ c, b }) => { const inv = (c.inv || {})[C.month]; return [c.name, c.customer, c.jobCode, c.po, BILLED[c.billed], C.month, b.monthly.toFixed(2), b.extras.toFixed(2), b.lines.join('; '), b.fuel.toFixed(2), b.total.toFixed(2), b.hold.toFixed(2), b.due.toFixed(2), c.attn, c.invStyle, b.flags.join('; '), inv ? 'Yes' : '', inv ? inv.qb : ''].map(q).join(','); });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + [head.map(q).join(','), ...rows].join('\r\n')], { type: 'text/csv' })); a.download = `contract-billing-${C.month}.csv`; a.click();
}

/* ---------- Import the Job Tracker workbook (.xlsx / .xlsm) ---------- */
// A small reader for Excel files: they are zip files of XML. Uses the browser's own unzip (DecompressionStream).
async function unzip(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf), files = {};
  let eocd = -1; for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('not an Excel workbook');
  let p = dv.getUint32(eocd + 16, true); const n = dv.getUint16(eocd + 10, true), td = new TextDecoder();
  for (let i = 0; i < n; i++) {
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = td.decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + el + cl;
    if (!/\.xml$|\.rels$/.test(name)) continue;
    const ds = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), raw = u8.subarray(ds, ds + csize);
    files[name] = method === 0 ? td.decode(raw) : await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  }
  return files;
}
async function readWorkbook(file) {
  const f = await unzip(await file.arrayBuffer()), P = new DOMParser(), x = s => P.parseFromString(s, 'application/xml');
  const ss = f['xl/sharedStrings.xml'] ? [...x(f['xl/sharedStrings.xml']).getElementsByTagName('si')].map(si => [...si.getElementsByTagName('t')].map(t => t.textContent).join('')) : [];
  const rels = Object.fromEntries([...x(f['xl/_rels/workbook.xml.rels']).getElementsByTagName('Relationship')].map(r => [r.getAttribute('Id'), r.getAttribute('Target')]));
  const out = {};
  for (const s of x(f['xl/workbook.xml']).getElementsByTagName('sheet')) {
    const tgt = rels[s.getAttribute('r:id')] || rels[s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')], path = 'xl/' + String(tgt).replace(/^\/?xl\//, '');
    if (!f[path]) continue;
    const rows = [];
    for (const r of x(f[path]).getElementsByTagName('row')) {
      const row = [];
      for (const c of r.getElementsByTagName('c')) {
        const ref = c.getAttribute('r'), col = ref.replace(/\d+/g, '').split('').reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1, t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0];
        row[col] = t === 's' ? ss[+v.textContent] : t === 'inlineStr' ? [...c.getElementsByTagName('t')].map(z => z.textContent).join('') : v ? (t === 'str' || t === 'b' || t === 'e' ? v.textContent : +v.textContent) : null;
      }
      rows[+r.getAttribute('r') - 1] = row;
    }
    out[s.getAttribute('name')] = rows;
  }
  return out;
}
const xDate = v => { if (v == null || v === '') return ''; if (typeof v === 'number') { const d = new Date(Date.UTC(1899, 11, 30) + v * 864e5); return d.toISOString().slice(0, 10); } const m = String(v).match(/(\d{4})-(\d\d)-(\d\d)/); return m ? m[0] : ''; };
const num = v => typeof v === 'number' ? v : (() => { const m = String(v ?? '').trim().match(/^\$?\s*(\d+(?:\.\d+)?)$/); return m ? +m[1] : null; })();
const norm = s => String(s || '').toLowerCase().replace(/[–—]/g, '-').replace(/[^a-z0-9]+/g, ' ').trim();
const STOP = new Set(['the', 'and', 'of', 'ltd', 'inc', 'properties', 'property', 'restaurants', 'restaurant', 'po', 'new', 'ea', 'time', 'bldg', 'building', 'main', 'common', 'area', 'avenue', 'ave', 'street', 'st']);
const toks = s => norm(s).split(' ').filter(w => w.length > 1 && !STOP.has(w) && !/^\d{5,}$/.test(w));
// Best match of a contract name among candidates: most shared words, and at least one word from the site part.
function bestMatch(name, cands, textOf) {
  const [cu, ...rest] = name.split(/\s+[-–]\s+/), want = toks(name), site = toks(rest.join(' ') || cu); let best = null, bs = 0;
  for (const c of cands) { const t = new Set(toks(textOf(c))), hit = want.filter(w => t.has(w)).length, siteHit = site.some(w => t.has(w)); const sc = siteHit ? hit / want.length : 0; if (sc > bs) { bs = sc; best = c; } }
  return bs >= 0.5 ? best : null;
}
function buildContracts(wb) {
  const rb = wb['Recurring Billing'] || [], lim = wb['Service Limits'] || [], cs = wb['Client Sites'] || [];
  const hi = rb.findIndex(r => r && r[1] === 'Customer / Site'); if (hi < 0) throw new Error('no Recurring Billing tab with a “Customer / Site” column');
  const H = rb[hi].map(h => String(h || '').trim()), col = name => H.findIndex(h => h.toLowerCase().startsWith(name.toLowerCase()));
  const RC = { walk: col('Ped. Walk'), walkH: col('Ped. Heavy'), plow: col('Lot Plow'), plowH: col('Lot Heavy'), melt: col('Ice Melt'), sand: col('Sand Appl'), slush: col('Slush Run'), safety: col('Site Safety'), curb: col('Curb Protection') };
  const cJob = col('Job Code'), cMo = col('Monthly'), cTr = col('Triggers'), cFuel = col('Fuel'), cNotes = col('Notes'), cWrite = col('This Month'), cS = col('Start Date'), cE = col('End Date'), cOct = H.findIndex(h => h === 'Oct');
  const csH = (cs.findIndex(r => r && r.includes('Job Code'))), csCols = csH >= 0 ? cs[csH] : [], csi = n => csCols.indexOf(n);
  const csRows = csH >= 0 ? cs.slice(csH + 1).filter(r => r && r[csi('Customer')]) : [];
  const sites = Object.values(CX.sites());
  const limRows = lim.filter(r => r && r[2] && r[3] != null && r[0] !== 'Customer / Site');
  const LKEY = { 'lot plow': 'plow', 'lot heavy': 'plowH', 'ped. walk': 'walk', 'ped. heavy': 'walkH', 'sand appl.': 'sand', 'ice melt': 'melt', 'slush run': 'slush', 'site safety': 'safety', 'site visits': 'safety' };
  const out = []; let section = 'start';
  for (let i = hi + 1; i < rb.length; i++) {
    const r = rb[i]; if (!r) continue;
    const a = String(r[0] ?? '').trim(), name = String(r[1] ?? '').trim();
    if (!name && /BILLING|ON CALL|MISC/i.test(a)) { section = /END OF MONTH/i.test(a) ? 'end' : /ON CALL/i.test(a) ? 'oncall' : /MISC/i.test(a) ? 'misc' : 'start'; continue; }
    if (!name || /total/i.test(name)) continue;
    const notes = String(r[cNotes] ?? '').trim(), trig = String(r[cTr] ?? '').trim(), fuelS = String(r[cFuel] ?? '');
    const allIn = /all\s*in/i.test(notes), core = ['plow', 'walk', 'sand', 'safety'].some(k => +r[RC[k]] > 0), type = section === 'oncall' ? 'oncall' : section === 'misc' ? 'misc' : allIn ? 'allin' : /retainer/i.test(trig) || /\d+\s*plows|\/\s*mth/i.test(trig) || core ? 'retainer' : 'allin';
    const svc = {};
    for (const [k, ci] of Object.entries(RC)) {
      const v = r[ci]; if (v == null || v === '') continue;
      const n = num(v), text = n == null ? String(v).trim() : '';
      if (n === 0 || /^n\/?a$/i.test(text) || /^no /i.test(text)) { svc[k] = { inc: type !== 'oncall', rate: null, limit: null, per: 'month', trig: '' }; continue; }
      const extraKind = ['melt', 'curb', 'slush', 'plowH', 'walkH'].includes(k);
      svc[k] = { inc: type === 'allin' ? false : type === 'retainer' ? !extraKind : false, rate: n, limit: null, per: 'month', trig: '', ...(text ? { text } : {}) };
    }
    if (type === 'allin') for (const k of ['plow', 'walk', 'sand', 'safety']) if (!svc[k]) svc[k] = { inc: true, rate: null, limit: null, per: 'month', trig: '' };
    const cm = trig.match(/(\d+)\s*cm/i), plows = trig.match(/(\d+)\s*plows/i), perMth = trig.match(/(\d+)\s*\/\s*mth/i);
    if (cm) for (const k of ['plow', 'walk']) if (svc[k]) svc[k].trig = cm[1] + ' cm';
    if (plows) { svc.plow = { ...(svc.plow || { rate: null }), inc: true, limit: +plows[1], per: 'season', trig: cm ? cm[1] + ' cm' : '' }; }
    for (const L of limRows.filter(L => norm(L[0]) === norm(name))) { const k = LKEY[String(L[2]).toLowerCase()]; if (k) svc[k] = { ...(svc[k] || { rate: null, trig: '' }), inc: true, limit: +L[3], per: /season/i.test(L[4]) ? 'season' : 'month' }; }
    if (perMth && !limRows.some(L => norm(L[0]) === norm(name))) svc.safety = { ...(svc.safety || { rate: null, trig: '' }), inc: true, limit: +perMth[1], per: 'month' };
    const fm = fuelS.match(/(\d\.\d+)\)?\s*(\d+(?:\.\d+)?)\s*%/), hb = notes.match(/(\d+)\s*%\s*hold\s*back/i), po = name.match(/\bPO[:#\s-]*(\d{4,})/i);
    // Client Sites row for the dates and job code: "Customer – Project", or customer + project in the name.
    const [cu, ...rest] = name.split(/\s+-\s+|\s+–\s+/), proj = rest.join(' - ');
    const csr = bestMatch(name, csRows, x => [x[csi('Customer')], x[csi('Nektar Project')], x[csi('Customer – Project')]].join(' '));
    const jobCode = String(r[cJob] ?? '').trim() || (csr ? String(csr[csi('Job Code')] || '') : '');
    const st = xDate(r[cS]) || (csr ? xDate(csr[csi('Winter start (2026–27)')]) : ''), en = xDate(r[cE]) || (csr ? xDate(csr[csi('Winter end (2026–27)')]) : '');
    const site = jobCode && sites.find(s => String(s.jobCode || '').toUpperCase() === jobCode.toUpperCase());
    const byName = !site && bestMatch(name, sites, s => [s.name, s.owner, s.billTo].join(' '));
    const inv = {}; if (cOct >= 0) ['10', '11', '12', '01', '02', '03', '04'].forEach((m, j) => { if (r[cOct + j] && String(r[cOct + j]).trim()) inv[(+m >= 10 ? '2026-' : '2027-') + m] = { qb: '', at: Date.now(), by: 'Job Tracker', total: null }; });
    const id0 = slug(name), id = out.some(o => o.id === id0) ? id0 + '-' + section : id0;
    out.push({ id, name: name.replace(/\s+/g, ' '), customer: cu.trim(), type, mode: plows || perMth || limRows.some(L => norm(L[0]) === norm(name)) ? 'visits' : 'dollars', billed: section,
      monthly: num(r[cMo]), trigger: cm ? cm[1] + ' cm' : trig, start: st, end: en, svc, fuel: fm ? { thr: +fm[1], pct: +fm[2] } : null, holdback: hb ? +hb[1] : 0, po: po ? po[1] : '',
      invStyle: /detailed/i.test(notes) ? 'detailed' : 'summary', attn: (notes.match(/Attention:[^–-]*/i) || [''])[0].replace(/Attention:\s*/i, '').trim() + ((notes.match(/WCB\s*\d+/i) || [''])[0] ? ' · ' + notes.match(/WCB\s*\d+/i)[0] : ''),
      notes: [notes, r[cWrite] ? 'This month: ' + r[cWrite] : '', /\(on call\)/i.test(fuelS) ? fuelS : ''].filter(Boolean).join(' · '), jobCode, siteIds: site ? [site.id] : byName ? [byName.id] : [], terms: 'Net 30', response: '',
      src: 'tracker', srcDoc: csr ? String(csr[csi('Source document(s)')] || '') : '', dateStatus: csr ? String(csr[csi('Date status')] || '') : '', inv });
  }
  return out;
}
async function importTracker(file) {
  const wb = await readWorkbook(file), list = buildContracts(wb), byType = t => list.filter(c => c.type === t).length;
  const noSite = list.filter(c => !c.siteIds.length).length, retD = list.filter(c => c.type === 'retainer' && c.mode === 'dollars').length;
  CX.dialog('Import Job Tracker', `<p><b>${list.length} contracts</b> from Recurring Billing: ${byType('retainer')} retainer, ${byType('allin')} all inclusive, ${byType('oncall')} on call, ${byType('misc')} miscellaneous.</p>
    <ul class="small"><li>Limits from Service Limits (e.g. “16 plows per season”, “5 a month”) are set on those contracts.</li>
    <li><b>${retD} retainers have no limits</b> in the workbook, so they’re set to <b>draw down the dollar amount</b>: services at the contract rates use up the monthly retainer, and anything over it is billed. Change any to visit limits on the contract.</li>
    <li>Season dates come from the row or from Client Sites; ${list.filter(c => !c.start || !c.end).length} still have none.</li>
    <li>${noSite} contracts aren’t linked to an HL site yet (no job code match): link them on each contract so visits count.</li>
    <li>Fuel surcharge thresholds, holdbacks, POs and “Detailed invoice / Attention / WCB” notes are carried over.</li></ul>
    ${C.list.length ? '<p class="small muted">Contracts already here with the same name are updated; anything you changed by hand on them is replaced by the workbook.</p>' : ''}`,
    [{ label: 'Cancel' }, { label: `Import ${list.length}`, cls: 'primary', run: async d => {
      try { await CX.backend.batch(list.map(({ id, ...data }) => ({ op: 'set', path: 'contracts/' + id, data }))); d.close(); toast(`Imported ${list.length} contracts`); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
}
