// Winter contracts and month-end contract billing (office app, Contracts tab).
// A contract: customer, sites, season, monthly rate, type (retainer / all inclusive / on call / misc), and for each service:
// included or extra, snowfall trigger, limit (per month or season) and extra rate. Plus fuel surcharge, holdback and invoice details.
// Month-end billing counts each contract's services from HL field tickets and works out the monthly rate, extras and fuel (holdback is a note only: billed at 100%).
// Imports the "Job Tracker" workbook (Recurring Billing, Service Limits, Client Sites tabs) so nothing is retyped.
import { $, $$, esc, day, toast, errText, twoTap, slug, docWin, openFile, onMs } from './common.js';
import { estView, labourRateAvg } from './estimates.js';
import { custView, startClients } from './clients.js';
import { dupHints } from './dupcheck.js';
import { putFile, fileURL, delFile } from './filestore.js';

export const SERVICES = [
  ['plow', 'Lot plow', 'per visit', 'plow'], ['plowH', 'Lot heavy', 'per visit', null], ['walk', 'Ped. walk', 'per visit', 'sidewalk'], ['walkH', 'Ped. heavy', 'per visit', null],
  ['sand', 'Sand application', 'per visit', 'sanding'], ['melt', 'Ice melt', 'per kg', 'melt'], ['slush', 'Slush run', 'per visit', null], ['safety', 'Site safety check', 'per visit', 'checks'], ['curb', 'Curb protection', 'once', null]];
const SVC_N = Object.fromEntries(SERVICES.map(s => [s[0], s]));
export const TYPES = { retainer: 'Retainer', allin: 'All inclusive', oncall: 'On call (no monthly)', misc: 'Miscellaneous' };
export const SEASONS = { winter: '❄️ Winter', summer: '☀️ Summer', both: '❄️☀️ Winter & summer', year: '📅 Year-round' };
// Summer (landscape) services a contract can include or price. freq = how often, e.g. weekly, 4 per season.
export const SUMMER = [['mow', 'Mowing'], ['trim', 'Trimming & edging'], ['spring', 'Spring cleanup'], ['fall', 'Fall cleanup'], ['aerate', 'Aeration'], ['fert', 'Fertilizing'], ['weed', 'Weed control'], ['beds', 'Shrub & bed maintenance'], ['prune', 'Pruning'], ['irrig', 'Irrigation (start-up / blowout / checks)'], ['flowers', 'Annual flowers & planters'], ['sweep', 'Parking lot sweeping'], ['litter', 'Litter pickup']];
const seasonOf = c => c.season || (c.sStart || c.sEnd ? (c.start || c.end ? 'both' : 'summer') : 'winter');
const hasW = c => ['winter', 'both'].includes(seasonOf(c)), hasS = c => ['summer', 'both'].includes(seasonOf(c));
const DRAW_DOWN = false;   // "Retainer draws down $" was dropped (Jody, Dec 10): retainers count services against their limits.
const BILLED = { start: 'Beginning of month', end: 'End of month', oncall: 'On call', misc: 'Miscellaneous' };
const LB50 = 22.68;   // a 50 lb bag of ice melt, in kg
const money = n => n == null || isNaN(n) ? '' : '$' + (Math.round(n * 100) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const r2 = n => Math.round(n * 100) / 100;
const C = { se: '', list: [], cfg: {}, unsubs: [], view: 'dash', q: '', type: '', month: null, out: null, busy: false, mf: 'look', pick: {}, tick: {} };
// Jobs (the Job Tracker's "One-Off Job Tracker" tab): quotes and extra work outside the monthly contracts.
//   oneoffs/{id} = { name, jobType, desc, terms, status, jobCode, siteId, bill, invDate, notes, created, src, by, at }
const O = { list: [], q: '', st: 'open', jt: '' };
export const OO_STATUS = ['Estimating', 'Quote Sent', 'Approved', 'In Progress', 'Complete - Pending Review', 'Ready to Invoice', 'Closed'];
export const OO_BILL = ['Invoiced - Partial', 'Invoiced - Final'];
const OO_TYPES = ['Landscape Maintenance', 'Snow Removal', 'Construction'];
const OO_TERMS = ['On Completion', 'Per Visit', 'Progress / Milestone', 'Per Quote', 'Hourly', 'Other'];
// Job entry rules: what a job needs before it can be saved or moved along. One place, used by the form and the quick status lists.
const AT_LEAST = { 'Approved': 2, 'In Progress': 3, 'Complete - Pending Review': 4, 'Ready to Invoice': 5, 'Closed': 6 };
export const OO_RULES = [
  'To save: a property / site name, an address or a linked HL site, a job type from the list, and a description of the work.',
  'Approved and later: the job must have a job code (link it to an HL site in the Address Book).',
  'Ready to Invoice: billing terms are set and the description says what to bill (price, hours or quantity).',
  'Invoiced – Partial: the job is at least Approved. Invoiced – Final: the job is Ready to Invoice or Complete; the job closes and the invoice date is filled in.',
  'Every change records who made it and when.'];
function ooCheck(o, to) {   // to = { status?, bill? } → '' when allowed, else the reason
  const st = to.status ?? o.status, bill = to.bill ?? o.bill, rank = AT_LEAST[st] || 0;
  if (!String(o.name || '').trim()) return 'Name the property or site';
  if (ooNoAddr(o)) return 'Add the address or link an HL site';
  if (!OO_TYPES.includes(o.jobType)) return 'Pick a job type from the list';
  if (!String(o.desc || '').trim()) return 'Describe the work';
  if (rank >= 2 && !o.jobCode) return `${st} needs a job code: link the job to an HL site`;
  if (o.proj && (st === 'Ready to Invoice' || String(bill || '').startsWith('Invoiced')) && (st !== o.status || bill !== o.bill)) return `This job is billed by progress bills in Project Management (${o.projNo || 'its project'}), not here`;
  if (rank >= 5 && st !== 'Closed' && !String(o.terms || '').trim()) return 'Set the billing terms before Ready to Invoice';
  if (bill === 'Invoiced - Partial' && rank < 2) return 'Only an approved job can be part-invoiced';
  if (bill === 'Invoiced - Final' && !['Ready to Invoice', 'Complete - Pending Review', 'Closed'].includes(st)) return 'Mark it Ready to Invoice before invoicing it in full';
  return '';
}
async function ooQuick(o, to) {
  const why = ooCheck(o, to); if (why) { toast(why + '. Opening the job so you can fix it.', 'bad'); editOneOff(o, to); return false; }
  const today = new Date().toISOString().slice(0, 10), patch = { ...to, by: CX.me(), at: Date.now(), log: [...(o.log || []), { by: CX.me(), at: Date.now(), ...to }].slice(-30) };
  if (to.bill === 'Invoiced - Final') { patch.status = 'Closed'; if (!o.invDate) patch.invDate = today; }
  if (to.bill === 'Invoiced - Partial' && !o.invDate) patch.invDate = today;
  if (to.bill === '') patch.invDate = '';
  try { await CX.backend.update('oneoffs/' + o.id, patch); toast(to.status ? `${o.name}: ${to.status}` : `${o.name}: ${to.bill || 'Not invoiced'}${patch.status === 'Closed' ? ' · closed' : ''}`); return true; } catch (e) { toast(errText(e), 'bad'); return false; }
}
const ooOpen = o => o.status !== 'Closed' && o.bill !== 'Invoiced - Final';
/* ---------- Approved jobs go to Dispatch to be set up for a crew ---------- */
export const oneOffsToSetUp = () => O.list.filter(o => o.status === 'Approved' && o.bill !== 'Invoiced - Final' && !(o.disp && (o.disp.eid || o.disp.skip)));
export const oneOffSite = o => o && o.siteId && CX ? CX.sites()[o.siteId] : null;
export const openOneOff = id => { const o = O.list.find(x => x.id === id); if (o) editOneOff(o); };
export async function oneOffSent(o, disp) {   // disp = { eid, crew, callMs } or { skip: true }
  const patch = { disp: { ...disp, at: Date.now(), by: CX.me() }, ...(disp.eid && o.status === 'Approved' ? { status: 'In Progress' } : {}),
    log: [...(o.log || []), { by: CX.me(), at: Date.now(), ...(disp.eid ? { status: 'In Progress', note: 'Set up in Dispatch' } : { note: 'Taken off the Dispatch list' }) }].slice(-30) };
  await CX.backend.update('oneoffs/' + o.id, patch); Object.assign(o, patch);
}
const dispTag = o => o.disp && o.disp.eid ? `<div class="small"><span class="tag green" style="margin-left:0">🚚 Sent to crew ${esc(day(o.disp.at))}</span></div>` : '';
const ooReady = o => o.status === 'Ready to Invoice' && o.bill !== 'Invoiced - Final';
const siteAddr = st => st ? ((st.addresses || [])[0] || st.address || '') : '';
const ooAddr = o => o.addr || (o.siteId && CX && siteAddr(CX.sites()[o.siteId])) || '';
// Clients: everyone who owns a site, has a contract or a job. Job codes: first 3 letters of the client + the next 4-digit number.
const lc = x => String(x || '').trim().toLowerCase();
export function clientNames() { const set = new Map();
  [...Object.values(CX.sites()).map(st => st.owner), ...C.list.map(c => c.customer), ...O.list.map(o => o.client)].forEach(n => { n = String(n || '').trim(); if (n && !set.has(lc(n))) set.set(lc(n), n); });
  return [...set.values()].sort((a, b) => a.localeCompare(b)); }
export const clientSites = cl => Object.values(CX.sites()).filter(st => st.archived !== true && lc(st.owner) === lc(cl)).sort((a, b) => a.name.localeCompare(b.name));
const codePrefix = cl => (String(cl || '').toUpperCase().replace(/[^A-Z]/g, '') + 'XXX').slice(0, 3);
// A customer's sites: ones they own (a close name counts: "Avenue" finds "Avenue Living") and ones on their contracts.
const nearName = (a, b) => { a = lc(a).replace(/[^a-z0-9 ]/g, '').trim(); b = lc(b).replace(/[^a-z0-9 ]/g, '').trim(); return !!a && !!b && (a === b || a.startsWith(b + ' ') || b.startsWith(a + ' ')); };
export function clientSitesNear(cl) { if (!cl) return [];
  const cids = new Set(C.list.filter(c => nearName(c.customer, cl)).flatMap(c => c.siteIds || []));
  return Object.values(CX.sites()).filter(st => st.archived !== true && st.active !== false && (nearName(st.owner, cl) || cids.has(st.id))).sort((a, b) => a.name.localeCompare(b.name)); }
// A site's work, for "Which work is it for?" on purchase orders: its contracts, open jobs and projects.
export function workFor(siteId) { if (!siteId) return [];
  const cs = C.list.filter(c => (c.siteIds || []).includes(siteId)).map(c => { const se = seasonOf(c); return { kind: 'c', id: 'c:' + c.id, label: `${se === 'summer' ? '☀️' : se === 'year' ? '📅' : '❄️'} Contract: ${c.name}` }; });
  const js = O.list.filter(o => o.siteId === siteId && o.status !== 'Closed' && !o.parent).map(o => ({ kind: o.proj ? 'p' : 'j', id: 'j:' + o.id, label: o.proj ? `🏗️ Project ${o.projNo || ''}: ${(o.desc || o.name || '').split('\n')[0].slice(0, 60)}` : `🛠 Job: ${(o.desc || o.name || '').split('\n')[0].slice(0, 60)} (${o.status || 'no status'})` }));
  return [...cs, ...js]; }
export function nextJobCode(cl) {
  const p = codePrefix(cl), used = [...Object.values(CX.sites()).map(st => st.jobCode), ...O.list.map(o => o.jobCode)].map(c => String(c || '').toUpperCase()).filter(c => c.startsWith(p + '-')).map(c => +c.slice(4) || 0);
  return p + '-' + String((used.length ? Math.max(...used) : 0) + 1).padStart(4, '0');
}
const codeSite = code => Object.values(CX.sites()).find(st => String(st.jobCode || '').toUpperCase() === String(code || '').toUpperCase());
const ooNoAddr = o => !o.siteId && !String(o.addr || '').trim();
export const oneOffReady = () => O.list.filter(ooReady).length;
const MONTHLY = ['retainer', 'allin'], OTHER = ['oncall', 'misc'];
let CX = null;
const mKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const mName = k => { const [y, m] = k.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }); };
const ymdMs = s => { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
export const contractsFor = siteId => C.list.filter(c => (c.siteIds || []).includes(siteId));

export const contractsView = () => C.view;
// For My Day workflows: open a part of Contracts & billing, and what the app can see about billing.
export const setContractsView = (v, f) => { C.view = v; if (v === 'oneoff' && f) O.st = f; };
export const contractInvState = mk => { const L = C.list.filter(c => ['retainer', 'allin', 'misc'].includes(c.type) && (c.billed || 'start') === 'start' && +c.monthly > 0); return { n: L.length, d: L.filter(c => (c.inv || {})[mk]).length }; };
export const fuelAvgOf = mk => (C.cfg.fuelAvg || {})[mk];
export function startContracts(ctx) {
  CX = ctx; C.unsubs.forEach(u => u()); C.unsubs = [];
  if (!C.month) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); C.month = mKey(d); }
  // Voided contracts (Delete voids: kept with who / when / why, out of every list and billing; Restore brings one back).
  C.unsubs.push(ctx.backend.watchList('contracts', [], cs => { C.voided = cs.filter(c => c.voided).sort((a, b) => (b.voidAt || 0) - (a.voidAt || 0)); cs = cs.filter(c => !c.voided); C.list = cs.sort((a, b) => a.name.localeCompare(b.name));
    // Marking invoiced only changes inv/xinv: keep the worked-out billing and swap in the updated contracts. Any other change means recalculating.
    const same = (a, b) => { const f = o => { const x = { ...o, inv: 0, xinv: 0 }; return JSON.stringify(Object.keys(x).sort().map(k => [k, x[k]])); }; return f(a) === f(b); };
    if (C.out && C.out.every(x => { const n = cs.find(c => c.id === x.c.id); return n && same(n, x.c); })) C.out.forEach(x => { x.c = cs.find(c => c.id === x.c.id); }); else C.out = null; if (ctx.tab() === 'contracts') ctx.draw(); }, e => toast(errText(e), 'bad')));
  C.unsubs.push(ctx.backend.watchList('oneoffs', [], os => { O.list = os.sort((a, b) => (b.created || '').localeCompare(a.created || '') || a.name.localeCompare(b.name)); ctx.draw(); }, () => {}));
  C.unsubs.push(startClients(ctx));
  C.unsubs.push(ctx.backend.watch('meta/billing', d => { C.cfg = d || {}; }, () => {}));
  return () => C.unsubs.forEach(u => u());
}
const bagKg = () => +C.cfg.bagKg || LB50;
export const meltBagKg = () => bagKg();   // kg in one bag of ice melt (50 lb = 22.68 kg unless changed in Contract billing)

/* ---------- Issues: what's missing on a contract ---------- */
export function issuesOf(c) {
  const out = [];
  if (!(c.siteIds || []).length) out.push('No HL site linked');
  if (c.type !== 'oncall' && !(+c.monthly > 0)) out.push('No monthly rate');
  if (seasonOf(c) === 'year' ? !c.start || !c.end : (hasW(c) && (!c.start || !c.end)) || (hasS(c) && (!c.sStart || !c.sEnd))) out.push('Contract dates missing');
  if (['retainer', 'allin'].includes(c.type) && hasW(c) && !c.trigger) out.push('No snowfall trigger');
  if (c.type === 'retainer' && !c.drawDown && c.mode === 'visits' && !SERVICES.some(([k]) => c.svc && c.svc[k] && c.svc[k].inc && c.svc[k].limit)) out.push('Retainer with no limits set');
  if (SERVICES.some(([k]) => c.svc && c.svc[k] && c.svc[k].text && c.svc[k].rate == null)) out.push('A rate needs checking (not a plain $ amount)');
  return out;
}

/* ---------- Contracts tab ---------- */
export function contractsTab(p) {
  const nM = C.list.filter(c => MONTHLY.includes(c.type)).length, nO = C.list.filter(c => OTHER.includes(c.type)).length, nOO = O.list.filter(ooOpen).length, rdy = oneOffReady();
  // One row of tabs like the other modules: Dashboard, Customers, contracts, jobs, estimates | then the billing tabs after a divider.
  const tb = (k, l) => `<button class="cvt ${C.view === k ? 'on' : ''}" data-cv="${k}" type="button" aria-selected="${C.view === k}">${l}</button>`, grp = (l, h) => `<div class="cvg"><span class="cvgl">${l}</span><div class="cvgb">${h}</div></div>`;
  p.innerHTML = `<div class="cvtabs">${grp('Work', tb('dash', 'Dashboard') + tb('cust', 'Customers') + tb('list', `Monthly contracts <i>${nM}</i>`) + tb('other', `On call & misc <i>${nO}</i>`) + tb('oneoff', `Jobs <i>${nOO} open</i>${rdy ? ` <span class="tag amber" title="Ready to invoice">${rdy}</span>` : ''}`) + tb('est', 'Estimates'))}${grp('Billing', tb('bill', 'Contract billing') + tb('mend', 'Month-end') + tb('rep', 'Reports'))}</div><div id="cvBody"></div>`;
  $$('[data-cv]', p).forEach(b => b.onclick = () => { C.view = b.dataset.cv; C.type = ''; CX.draw(); });
  { const on = $('.cvt.on', p); if (on && on.scrollIntoView && innerWidth < 700) on.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  // If the billing tabs wrap onto a second line, drop the divider so the line doesn't start with it.
  { const bar = $('.cvtabs', p), g = bar && bar.children; const chk = () => { if (g && g[1]) bar.classList.toggle('wrapped', g[1].offsetTop > g[0].offsetTop + 4); }; chk(); requestAnimationFrame(chk); }
  if (C.view === 'cust') return custView($('#cvBody', p));
  if (C.view === 'bill') return billingView($('#cvBody', p));
  if (C.view === 'mend') return mendView($('#cvBody', p));
  if (C.view === 'est') return estView($('#cvBody', p));
  if (C.view === 'rep') return repView($('#cvBody', p));
  if (C.view === 'oneoff') return oneOffView($('#cvBody', p));
  if (C.view === 'dash') return dashView($('#cvBody', p), p);
  const kinds = C.view === 'other' ? OTHER : MONTHLY, mine = C.list.filter(c => kinds.includes(c.type));
  const match = (c, q) => (!C.se || seasonOf(c) === C.se) && (!C.type || c.type === C.type || (C.type === 'issues' && issuesOf(c).length)) && (!q || [c.name, c.customer, c.jobCode, c.po, c.notes, c.addr, c.billAddr, ...(c.docs || []).map(x => x.name)].join(' ').toLowerCase().includes(q));
  const rows = mine.filter(c => match(c, C.q.toLowerCase()));
  const iss = mine.filter(c => issuesOf(c).length).length, monthly = mine.reduce((s2, c) => s2 + (+c.monthly || 0), 0);
  const typeOpts = C.view === 'other' ? [['', 'On call & misc'], ['oncall', TYPES.oncall], ['misc', TYPES.misc]] : [['', 'Retainer & all inclusive'], ['retainer', 'Retainer'], ['allin', 'All inclusive']];
  $('#cvBody', p).innerHTML = `<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h2 style="margin:0">${C.view === 'other' ? 'On call & miscellaneous' : 'Monthly contracts'}</h2><div class="row" style="gap:6px">
      <label class="btn">📎 Add contract files<input type="file" id="ctBulk" accept="application/pdf,.pdf,image/*" multiple hidden></label><label class="btn">Import Job Tracker workbook<input type="file" id="ctImp" accept=".xlsx,.xlsm" hidden></label><button class="btn primary" id="ctNew" type="button">+ New contract</button></div></div>
    <p class="small muted">${mine.length} contracts${C.view === 'other' ? '' : ` · ${money(monthly)} a month in monthly rates`} · ${iss} need details filled in</p>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:8px 0;align-items:center"><label class="small" style="display:flex;gap:6px;align-items:center">Type <select id="ctT" style="width:auto">${typeOpts.map(([k, l]) => `<option value="${k}" ${C.type === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}<option value="issues" ${C.type === 'issues' ? 'selected' : ''}>Needs details (${iss})</option></select></label>
      <label class="small" style="display:flex;gap:6px;align-items:center">Season <select id="ctSe" style="width:auto"><option value="">All</option>${Object.entries(SEASONS).map(([k, l]) => `<option value="${k}" ${C.se === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      ${C.view !== 'other' && tidyList().length ? `<button type="button" class="btn sm" id="ctTidy">🧹 Tidy names (${tidyList().length})</button>` : ''}
      <input id="ctQ" placeholder="Search customer, site, job code, PO" value="${esc(C.q)}" style="flex:1 1 200px;width:auto">
      <button type="button" class="btn sm" id="ctClr" ${C.type || C.se || C.q ? '' : 'disabled'}>✕ Clear filters</button><button type="button" class="btn sm" id="ctPrint">🖨 Invoicing sheet</button></div>
    <div class="tscroll"><table class="t ctt"><thead><tr><th>Contract</th><th>Type &amp; billing</th><th>Season &amp; dates</th><th style="text-align:right">Monthly</th><th>Terms</th><th>Sites</th><th>Notes</th><th>Needs</th></tr></thead><tbody id="ctRows">${rowsHTML(rows)}</tbody></table></div>`;
  $('#ctT', p).onchange = e => { C.type = e.target.value; contractsTab(p); };
  $('#ctSe', p).onchange = e => { C.se = e.target.value; contractsTab(p); };
  $('#ctClr', p).onclick = () => { C.type = ''; C.se = ''; C.q = ''; contractsTab(p); };
  $('#ctPrint', p).onclick = () => printInvoicing(mine.filter(c => match(c, C.q.toLowerCase())), C.view === 'other' ? 'On call & miscellaneous' : 'Monthly contracts');
  const td = $('#ctTidy', p); if (td) td.onclick = () => tidyNames(() => contractsTab(p));
  $('#ctQ', p).oninput = () => { C.q = $('#ctQ', p).value; $('#ctClr', p).disabled = !(C.type || C.se || C.q); $('#ctRows', p).innerHTML = rowsHTML(mine.filter(c => match(c, C.q.toLowerCase()))); wireRows(p); };
  $('#ctImp', p).onchange = () => { const f = $('#ctImp', p).files[0]; $('#ctImp', p).value = ''; if (f) importTracker(f).catch(e => toast('Could not read that workbook: ' + errText(e), 'bad')); };
  $('#ctNew', p).onclick = () => editContract(null);
  $('#ctBulk', p).onchange = () => { const fs = [...$('#ctBulk', p).files]; $('#ctBulk', p).value = ''; if (fs.length) bulkDocs(fs); };
  if ((C.voided || []).length) { $('#cvBody', p).insertAdjacentHTML('beforeend', `<details style="margin-top:12px"><summary class="small" style="cursor:pointer">🗑 Voided contracts (${C.voided.length})</summary>
    <div class="tscroll"><table class="t"><tbody>${C.voided.map(c => `<tr><td><b>${esc(c.name)}</b><div class="small muted">${money(+c.monthly || 0)} a month · ${esc(TYPES[c.type] || c.type || '')}</div></td><td class="small">Voided ${esc(day(c.voidAt))} by ${esc(CX.pname ? CX.pname(c.voidBy) : c.voidBy || '')}${c.voidWhy ? `<div>${esc(c.voidWhy)}</div>` : ''}</td>
      <td style="white-space:nowrap"><button type="button" class="btn sm" data-ctrs="${esc(c.id)}">↺ Restore</button>${CX.isJody && CX.isJody() ? ` <button type="button" class="btn sm danger" data-cter="${esc(c.id)}">Erase for good</button>` : ''}</td></tr>`).join('')}</tbody></table></div></details>`);
    $$('[data-ctrs]', p).forEach(b => b.onclick = async () => { const c = C.voided.find(x => x.id === b.dataset.ctrs); if (!c) return;
      try { await CX.backend.update('contracts/' + c.id, { voided: false, log: [...(c.log || []), { at: Date.now(), by: CX.me(), act: 'restored', note: 'Restored from voided' }] }); toast('Restored: ' + c.name); } catch (e) { toast(errText(e), 'bad'); } });
    $$('[data-cter]', p).forEach(b => twoTap(b, 'Tap again: gone for good', async () => { try { await CX.backend.del('contracts/' + b.dataset.cter); toast('Erased for good'); } catch (e) { toast(errText(e), 'bad'); } })); }
  wireRows(p);
}
// Void (instead of delete): asks why, keeps the contract with who and when, takes it out of the lists and billing.
function voidContract(c, dd) {
  CX.dialog('Void ' + c.name + '?', `<p class="small">It comes off the contract lists and billing, but nothing is lost: it stays under <b>🗑 Voided contracts</b> at the bottom of the list, where you can restore it.</p>
    <label class="f" for="cvWhy">Why? <span class="small muted">(kept with the contract)</span></label><input id="cvWhy" placeholder="e.g. duplicate of Advent - Manchester, contract cancelled">`, [{ label: 'Cancel' }, { label: 'Void it', cls: 'danger', run: async d2 => {
      const why = $('#cvWhy').value.trim(); if (!why) return toast('Say why', 'bad');
      try { await CX.backend.update('contracts/' + c.id, { voided: true, voidAt: Date.now(), voidBy: CX.me(), voidWhy: why, log: [...(c.log || []), { at: Date.now(), by: CX.me(), act: 'voided', note: why }] }); d2.close(); if (dd) dd.close(); toast('Voided (kept under Voided contracts)'); } catch (e) { toast(errText(e), 'bad'); } } }]);
}

/* ---------- Dashboard: a high-level look at contracts, jobs and billing ---------- */
const mk = (d = new Date()) => mKey(d), prevMk = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return mKey(d); };
// The contract revenue tile is hidden for now (Jody's call). Set to true to show it again.
const SHOW_VALUE = false;
function dashView(el, p) {
  const mon = C.list.filter(c => MONTHLY.includes(c.type)), oth = C.list.filter(c => OTHER.includes(c.type)), now = Date.now(), today = new Date().toISOString().slice(0, 10);
  const open = O.list.filter(ooOpen), ready = O.list.filter(ooReady), quotes = O.list.filter(o => ['Estimating', 'Quote Sent'].includes(o.status)), working = O.list.filter(o => ['Approved', 'In Progress', 'Complete - Pending Review'].includes(o.status) && o.bill !== 'Invoiced - Final');
  const thisM = mk(), lastM = prevMk(), invThis = O.list.filter(o => o.bill && String(o.invDate || '').startsWith(thisM)), invLast = O.list.filter(o => o.bill && String(o.invDate || '').startsWith(lastM));
  const billed = m => mon.filter(c => (c.inv || {})[m]).length, live = m => mon.filter(c => (!c.start || c.start.slice(0, 7) <= m) && (!c.end || c.end.slice(0, 7) >= m)).length;
  const days = d => d ? Math.floor((now - ymdMs(d)) / 864e5) : 0, old = open.filter(o => o.created && days(o.created) > 30);
  const noCode = O.list.filter(o => ['Approved', 'In Progress', 'Complete - Pending Review', 'Ready to Invoice'].includes(o.status) && !o.jobCode && o.bill !== 'Invoiced - Final');
  const ending = C.list.filter(c => c.end && c.end >= today && ymdMs(c.end) - now < 60 * 864e5);
  const tile = (go, n, l, sub, cls = '') => `<button type="button" class="sdtile ${cls}" data-go="${go}"><b>${n}</b><span>${l}</span>${sub ? `<small>${sub}</small>` : ''}</button>`;
  const todo = [
    [ready.length, `job${ready.length === 1 ? '' : 's'} ready to invoice`, 'oneoff:ready', 'amber'],
    [live(lastM) - billed(lastM), `monthly contract${live(lastM) - billed(lastM) === 1 ? '' : 's'} not marked invoiced for ${mName(lastM)}`, 'bill', 'amber'],
    [noCode.length, `approved job${noCode.length === 1 ? '' : 's'} with no job code (add it in the Address Book)`, 'oneoff:open', 'amber'],
    [old.length, `job${old.length === 1 ? '' : 's'} open for more than 30 days`, 'oneoff:open', ''],
    [quotes.filter(o => o.status === 'Quote Sent').length, 'quotes sent and waiting for an answer: follow up', 'oneoff:Quote Sent', ''],
    [C.list.filter(c => !(c.siteIds || []).length).length, 'contracts not linked to an HL site (their visits won’t count toward billing)', 'list:issues', 'red'],
    [C.list.filter(c => issuesOf(c).length).length, 'contracts with details missing (rates, dates, triggers)', 'list:issues', ''],
    [ending.length, 'contracts ending in the next 60 days: plan renewals', 'list:', ''],
    [O.list.filter(o => ooOpen(o) && ooNoAddr(o)).length, 'open jobs with no address or linked site', 'oneoff:noaddr', '']].filter(x => x[0] > 0);
  const byType = {}; open.forEach(o => { const k = o.jobType || 'Not set'; byType[k] = (byType[k] || 0) + 1; });
  // Money (Owner only for now): what was invoiced (by the day it was marked invoiced), what's done but not invoiced yet, and fiscal year to date (from Aug 1).
  const ym = ms => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  const fyStart = (() => { const n = new Date(), fy = n.getMonth() >= 7 ? n.getFullYear() : n.getFullYear() - 1; return fy + '-08'; })();
  const jobAmt = o => o.est ? +o.est.price || 0 : +o.price || 0;
  const invLines = [...C.list.flatMap(c => [...Object.values(c.inv || {}), ...Object.values(c.xinv || {})].filter(x => x && x.at).map(x => ({ m: ym(x.at), amt: +x.total || 0 }))),
    ...O.list.filter(o => o.bill && o.invDate).map(o => ({ m: String(o.invDate).slice(0, 7), amt: jobAmt(o) }))];
  const invSum = f => invLines.filter(x => f(x.m)).reduce((a, x) => a + x.amt, 0);
  const notInv = live(lastM) - billed(lastM), notInvAmt = mon.filter(c => (!c.start || c.start.slice(0, 7) <= lastM) && (!c.end || c.end.slice(0, 7) >= lastM) && !(c.inv || {})[lastM]).reduce((a, c) => a + (+c.monthly || 0), 0);
  const readyAmt = ready.reduce((a, o) => a + jobAmt(o), 0), noPrice = ready.filter(o => !jobAmt(o)).length;
  const moneyRow = jody() ? `<h3 style="margin:14px 0 6px">💰 Sales</h3><div class="sdgrid">
      ${tile('oneoff:invoiced', money(invSum(m => m === thisM)), `Invoiced in ${mName(thisM).split(' ')[0]}`, `${money(invSum(m => m === lastM))} in ${mName(lastM).split(' ')[0]}`)}
      ${tile('oneoff:ready', money(readyAmt + notInvAmt), 'Work done, not invoiced yet', `${ready.length} job${ready.length === 1 ? '' : 's'} ready${noPrice ? ` (${noPrice} with no price)` : ''}${notInv ? ` · ${notInv} contract${notInv === 1 ? '' : 's'} for ${mName(lastM).split(' ')[0]} (monthly rate)` : ''}`, readyAmt + notInvAmt ? 'amber' : '')}
      ${tile('oneoff:invoiced', money(invSum(m => m >= fyStart && m <= thisM)), 'Fiscal year to date', 'invoiced since Aug 1')}
    </div><p class="small muted" style="margin:4px 0 0">Contracts count when they’re marked invoiced in Contract billing / Misc & extras billing; jobs on their invoice date, at the estimate or job price. Before GST. Project progress bills aren’t in these yet.</p>` : '';
  el.innerHTML = `<h2 style="margin:0 0 4px">Sales & Invoicing at a glance</h2><p class="small muted" style="margin:0 0 12px">Tap any number to open the list behind it.</p>
    <div class="sdgrid">
      ${tile('list:', mon.length, 'Monthly contracts', `${mon.filter(c => c.type === 'retainer').length} retainer · ${mon.filter(c => c.type === 'allin').length} all inclusive`)}
      ${SHOW_VALUE ? tile('list:', money(mon.reduce((a, c) => a + (+c.monthly || 0), 0)), 'Monthly contract value', 'per month, before extras') : ''}
      ${tile('other:', oth.length, 'On call & misc', 'billed as used')}
      ${tile('oneoff:open', open.length, 'Open jobs', `${quotes.length} quoting · ${working.length} approved / in progress`)}
      ${tile('oneoff:ready', ready.length, 'Ready to invoice', 'jobs', ready.length ? 'amber' : '')}
      ${tile('oneoff:invoiced', invThis.length, `Invoiced in ${mName(thisM).split(' ')[0]}`, `${invLast.length} in ${mName(lastM).split(' ')[0]}`)}
      ${tile('bill', `${billed(lastM)}/${live(lastM)}`, `Contracts billed · ${mName(lastM).split(' ')[0]}`, `${billed(thisM)}/${live(thisM)} for ${mName(thisM).split(' ')[0]} so far`, billed(lastM) < live(lastM) ? 'amber' : 'green')}
      ${tile('oneoff:Quote Sent', quotes.filter(o => o.status === 'Quote Sent').length, 'Quotes out', `${quotes.filter(o => o.status === 'Estimating').length} still estimating`)}
    </div>${moneyRow}
    <div class="sdcols"><div class="card" style="margin:0"><h3 style="margin-top:0">Needs attention</h3>
      ${todo.length ? todo.map(([n, t, go, c]) => `<button type="button" class="sdtodo" data-go="${go}"><span class="tag ${c || 'grey'}">${n}</span> ${esc(t)} ›</button>`).join('') : '<p class="muted">Nothing waiting. Nice.</p>'}</div>
      <div class="card" style="margin:0"><h3 style="margin-top:0">Open jobs by type</h3>
        ${Object.keys(byType).length ? `<table class="t"><tbody>${Object.entries(byType).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<tr><td>${esc(k)}</td><td style="text-align:right"><b>${n}</b></td></tr>`).join('')}</tbody></table>` : '<p class="muted">No open jobs.</p>'}
        <h3>Newest jobs</h3>${O.list.slice(0, 5).map(o => `<button type="button" class="sdtodo" data-oo="${esc(o.id)}"><b>${esc(o.name)}</b> <span class="small muted">${esc(o.desc || '').slice(0, 60)}</span> ${o.status ? `<span class="tag ${ooTag(o.status)}" style="white-space:nowrap">${esc(o.status)}</span>` : ''}</button>`).join('') || '<p class="muted">None yet.</p>'}</div></div>`;
  $$('[data-go]', el).forEach(b => b.onclick = () => { const [v, f = ''] = b.dataset.go.split(':'); C.view = v; if (v === 'oneoff') { O.st = f || 'open'; O.jt = ''; O.q = ''; } else C.type = f; contractsTab(p); window.scrollTo(0, 0); });
  $$('[data-oo]', el).forEach(b => b.onclick = () => editOneOff(O.list.find(o => o.id === b.dataset.oo)));
}

/* ---------- One-off jobs ---------- */
const ooBadType = o => !OO_TYPES.includes(o.jobType || '');
// Clean up: everything wrong with a job (imported from the Job Tracker or not), shortest first. Lost/old quotes closed in clean-up skip the job code rule.
const OLD_Q = 120 * 864e5;
function ooIssues(o) {
  if (o.lost) return [];
  const out = [], rank = AT_LEAST[o.status] || 0, done = o.status === 'Closed' || o.bill === 'Invoiced - Final';
  if (!o.status) out.push('No status');
  if (ooBadType(o)) out.push(o.jobType ? 'Old job type' : 'No job type');
  if (!String(o.desc || '').trim()) out.push('No description');
  if (ooNoAddr(o)) out.push('No address or site');
  if (!o.client) out.push('No client');
  if (rank >= 2 && !o.jobCode) out.push('No job code');
  if (o.jobCode && !codeSite(o.jobCode)) out.push('Job code not in Address Book');
  if ((rank >= 5 || o.bill) && !String(o.terms || '').trim()) out.push('No billing terms');
  if (o.bill === 'Invoiced - Final' && o.status !== 'Closed') out.push('Invoiced but not closed');
  if (!done && ['Estimating', 'Quote Sent'].includes(o.status) && o.created && Date.now() - ymdMs(o.created) > OLD_Q) out.push('Old quote: still open?');
  if (!done && o.status === 'Ready to Invoice' && o.created && Date.now() - ymdMs(o.created) > OLD_Q) out.push('Ready to invoice for months');
  return out;
}
const O_SEL = new Set();
function oneOffView(el) {
  const q = O.q.trim().toLowerCase(), cnt = st => O.list.filter(o => o.status === st && !(st !== 'Closed' && o.bill === 'Invoiced - Final')).length;
  const L = O.list.filter(o => (O.st === 'all' || (O.st === 'open' ? ooOpen(o) : O.st === 'ready' ? ooReady(o) : O.st === 'invoiced' ? !!o.bill : O.st === 'noaddr' ? ooNoAddr(o) : O.st === 'badtype' ? ooBadType(o) : O.st === 'clean' ? ooIssues(o).length > 0 : o.status === O.st))
    && (!O.jt || o.jobType === O.jt) && (!q || [o.name, o.desc, o.jobCode, o.notes, o.terms, ooAddr(o)].join(' ').toLowerCase().includes(q)));
  const jts = [...new Set(O.list.map(o => o.jobType).filter(Boolean))].sort();
  const chip = (k, l, n) => `<button class="btn sm ${O.st === k ? 'primary' : ''}" data-oos="${esc(k)}" type="button">${esc(l)}${n != null ? ` (${n})` : ''}</button>`;
  el.innerHTML = `<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h2 style="margin:0">Jobs</h2><div class="row" style="gap:6px">
      <label class="btn">Import Job Tracker workbook<input type="file" id="ooImp" accept=".xlsx,.xlsm" hidden></label><button class="btn primary" id="ooNew" type="button">+ New job</button></div></div>
    <p class="small muted">Quotes and extra work outside the monthly contracts, from quote to invoice. Tap a job name to open it and change anything. Status and billing change right in the list. To fix many jobs at once, use 🧹 Clean up. <button class="link small" id="ooRules" type="button">Job entry rules</button> · ${O.list.length} jobs · ${O.list.filter(ooOpen).length} open · <b>${oneOffReady()} ready to invoice</b></p>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:8px 0">${chip('open', 'Open', O.list.filter(ooOpen).length)}${chip('ready', 'Ready to invoice', oneOffReady())}${OO_STATUS.filter(x => x !== 'Ready to Invoice').map(x => chip(x, x, cnt(x))).join('')}${chip('invoiced', 'Invoiced', O.list.filter(o => o.bill).length)}${chip('all', 'All', O.list.length)}${chip('clean', '🧹 Clean up', O.list.filter(o => ooIssues(o).length).length)}${O.list.some(ooBadType) ? chip('badtype', '⚠ Fix job type', O.list.filter(ooBadType).length) : ''}${O.list.some(ooNoAddr) ? chip('noaddr', '📍 Needs address', O.list.filter(ooNoAddr).length) : ''}</div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:0 0 8px;align-items:center"><label class="small" style="display:flex;gap:6px;align-items:center">Job type <select id="ooJT" style="width:auto"><option value="">All</option>${jts.map(x => `<option ${O.jt === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
      <input id="ooQ" type="search" placeholder="Search site, description, job code, notes" value="${esc(O.q)}" style="flex:1 1 220px;width:auto"></div>
    ${O.st === 'clean' ? (() => { const bad = O.list.filter(o => ooIssues(o).length).length, pct = O.list.length ? Math.round((O.list.length - bad) / O.list.length * 100) : 100, byI = {}; O.list.forEach(o => ooIssues(o).forEach(i => { byI[i] = (byI[i] || 0) + 1; }));
      return `<div class="card ooclean" style="margin:0 0 8px"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><b>${bad} job${bad === 1 ? '' : 's'} to clean up</b> · ${pct}% of ${O.list.length} clean<div class="ccbar"><span style="width:${pct}%"></span></div></div></div>
        <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">${Object.entries(byI).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<button type="button" class="btn sm ${O.iss === k ? 'primary' : ''}" data-ooi="${esc(k)}">${esc(k)} (${n})</button>`).join('')}${O.iss ? '<button type="button" class="link small" data-ooi="">Show all</button>' : ''}</div>
        <div class="row ooBulk" style="gap:6px;flex-wrap:wrap;margin-top:8px;align-items:center"><label class="small" style="display:inline-flex;gap:6px;align-items:center;white-space:nowrap"><input type="checkbox" id="ooSA" style="width:auto;margin:0"> Select all shown</label><span class="small muted" id="ooSN">${O_SEL.size} selected</span>
          <select id="ooBT" style="width:auto"><option value="">Set job type…</option>${OO_TYPES.map(x => `<option>${esc(x)}</option>`).join('')}</select>
          <select id="ooBR" style="width:auto"><option value="">Set billing terms…</option>${OO_TERMS.map(x => `<option>${esc(x)}</option>`).join('')}</select>
          <select id="ooBC" style="width:auto"><option value="">Set client…</option>${clientNames().map(x => `<option>${esc(x)}</option>`).join('')}</select>
          <button class="btn sm" type="button" id="ooBX">Close as lost / old quote</button><button class="btn sm" type="button" id="ooBI">Mark invoiced jobs Closed</button>${jody() ? '<button class="btn sm danger" type="button" id="ooBD">🗑 Delete selected</button>' : ''}</div>
        <p class="small muted" style="margin:6px 0 0">Fix a box right in the list and the job drops off once it’s clean. Tick jobs to change several at once. “Close as lost / old quote” closes quotes that never went ahead (no job code needed); they stay in All.</p></div>`; })() : ''}
    <div class="tscroll"><table class="t ${O.st === 'clean' ? '' : 'ootidy'}"><thead><tr>${O.st === 'clean' ? '<th></th><th>Property / site</th><th>Job type</th><th>Description</th><th>Billing terms</th><th>Status</th><th>Billing</th><th>Created</th>' : '<th>Property / site</th><th>Job</th><th>Status &amp; billing</th><th>Created</th>'}</tr></thead><tbody id="ooRows">${ooRows(O.st === 'clean' ? L.filter(o => !O.iss || ooIssues(o).includes(O.iss)).sort((a, b) => ooIssues(b).length - ooIssues(a).length) : L, O.st === 'clean')}</tbody></table></div>`;
  const redo = () => oneOffView(el);
  $$('[data-oos]', el).forEach(b => b.onclick = () => { O.st = b.dataset.oos; O.iss = ''; O_SEL.clear(); redo(); });
  if (O.st === 'clean') {
    const shown = () => $$('[data-oosel]', el).map(x => x.dataset.oosel), cntSel = () => { const n = $('#ooSN', el); if (n) n.textContent = O_SEL.size + ' selected'; };
    $$('[data-ooi]', el).forEach(b => b.onclick = () => { O.iss = b.dataset.ooi; O_SEL.clear(); redo(); });
    $$('[data-oosel]', el).forEach(x => x.onchange = () => { x.checked ? O_SEL.add(x.dataset.oosel) : O_SEL.delete(x.dataset.oosel); cntSel(); });
    $('#ooSA', el).onchange = e => { shown().forEach(id => e.target.checked ? O_SEL.add(id) : O_SEL.delete(id)); $$('[data-oosel]', el).forEach(x => { x.checked = e.target.checked; }); cntSel(); };
    const bulk = async (label, fn) => { const L2 = O.list.filter(o => O_SEL.has(o.id)); if (!L2.length) return toast('Tick the jobs first', 'bad'); let ok = 0, skip = 0;
      for (const o of L2) { const patch = fn(o); if (!patch) { skip++; continue; } patch.by = CX.me(); patch.at = Date.now(); patch.log = [...(o.log || []), { by: CX.me(), at: Date.now(), note: 'Clean up: ' + label }].slice(-30);
        try { await CX.backend.update('oneoffs/' + o.id, patch); Object.assign(o, patch); ok++; } catch (e) { toast(errText(e), 'bad'); break; } }
      O_SEL.clear(); toast(`${label}: ${ok} job${ok === 1 ? '' : 's'}${skip ? ` · ${skip} skipped` : ''}`); redo(); };
    const pick = (id, k, lab) => { const sel = $(id, el); sel.onchange = () => { const v = sel.value; if (v) bulk(`${lab} ${v}`, () => ({ [k]: v })); }; };
    pick('#ooBT', 'jobType', 'Job type'); pick('#ooBR', 'terms', 'Billing terms'); pick('#ooBC', 'client', 'Client');
    $('#ooBX', el).onclick = () => bulk('Closed as lost / old quote', o => ['Estimating', 'Quote Sent', ''].includes(o.status || '') && !o.bill ? { status: 'Closed', lost: true } : null);
    $('#ooBI', el).onclick = () => bulk('Closed (invoiced)', o => o.bill === 'Invoiced - Final' ? { status: 'Closed' } : null);
    if ($('#ooBD', el)) twoTap($('#ooBD', el), 'Tap again to delete them for good', async () => { const ids = [...O_SEL]; if (!ids.length) return toast('Tick the jobs first', 'bad');
      try { await CX.backend.batch(ids.map(id => ({ op: 'delete', path: 'oneoffs/' + id }))); O.list = O.list.filter(o => !O_SEL.has(o.id)); O_SEL.clear(); toast(`Deleted ${ids.length} job${ids.length === 1 ? '' : 's'}`); redo(); } catch (e) { toast(errText(e), 'bad'); } });
  }
  $('#ooJT', el).onchange = e => { O.jt = e.target.value; redo(); };
  let t; $('#ooQ', el).oninput = e => { clearTimeout(t); t = setTimeout(() => { O.q = e.target.value; redo(); const i = $('#ooQ', el); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); };
  $('#ooImp', el).onchange = () => { const f = $('#ooImp', el).files[0]; $('#ooImp', el).value = ''; if (f) importTracker(f).catch(e => toast('Could not read that workbook: ' + errText(e), 'bad')); };
  $('#ooNew', el).onclick = () => editOneOff(null);
  $$('[data-oo]', el).forEach(b => b.onclick = () => editOneOff(O.list.find(o => o.id === b.dataset.oo)));
  $$('[data-oodel]', el).forEach(b => { const o = O.list.find(x => x.id === b.dataset.oodel); if (o) twoTap(b, ooDelWarn(o), async () => {
    try { await CX.backend.del('oneoffs/' + o.id); O.list = O.list.filter(x => x.id !== o.id); toast(`${o.name}: deleted`); redo(); } catch (e) { toast(errText(e), 'bad'); } }); });
  $$('[data-oosh]', el).forEach(b => b.onclick = () => { const o = O.list.find(x => x.id === b.dataset.oosh); if (o) jobSheet(o); });
  const back = (sel, o, k) => { sel.value = o[k] || ''; };
  $$('[data-ooe]', el).forEach(x => x.onchange = async () => { const o = O.list.find(j => j.id === x.dataset.id); if (!o) return; const k = x.dataset.ooe;
    if (await ooSet(o, k, x.value)) { if (x.tagName === 'SELECT' && (k === 'jobType' || k === 'terms')) x.classList.remove('st-amber'); const old = x.querySelector('option[value=""]'); if (x.tagName === 'SELECT' && old && x.value) old.remove(); if (k === 'jobType') { const bad = [...x.options].find(op => op.textContent.startsWith('⚠')); if (bad && x.value !== bad.value) bad.remove(); } }
    else x.value = o[k] || '';
    if (k === 'jobCode' || k === 'client' || O.st === 'clean') redo(); });
  $$('[data-oost]', el).forEach(x => x.onchange = async () => { const o = O.list.find(j => j.id === x.dataset.oost); if (!(await ooQuick(o, { status: x.value }))) back(x, o, 'status'); else if (O.st === 'clean') redo(); });
  $$('[data-oobi]', el).forEach(x => x.onchange = async () => { const o = O.list.find(j => j.id === x.dataset.oobi); if (!(await ooQuick(o, { bill: x.value }))) back(x, o, 'bill'); else if (O.st === 'clean') redo(); });
  const r = $('#ooRules', el); if (r) r.onclick = () => CX.dialog('Job entry rules', `<ol>${OO_RULES.map(x => `<li style="margin:6px 0">${esc(x)}</li>`).join('')}</ol><p class="small muted">The app checks these when a job is saved and when its status or billing changes. A job that doesn’t pass opens so you can fill in what’s missing.</p>`, [{ label: 'Close', cls: 'primary' }]);
}
// Second-tap wording for a job's Delete button: says so when something else hangs off the job.
const ooDelWarn = o => { const w = o.bill ? 'Already invoiced' : o.proj ? `Has project ${o.projNo || ''}`.trim() : O.list.some(x => x.parent === o.id) ? 'Has corrections' : o.disp && o.disp.eid ? 'Sent to a crew' : '';
  return w ? w + ': tap again to delete anyway' : 'Tap again to delete'; };
const ooTag = st => st === 'Ready to Invoice' ? 'amber' : st === 'Closed' ? 'grey' : st === 'Approved' || st === 'In Progress' ? 'green' : st === 'Complete - Pending Review' ? 'blue' : '';
// In-list editing: job type and terms as dropdowns (an imported value that isn't on the list shows in amber so it can be fixed),
// description, notes, job code and client right in the row. Each change saves on its own and is logged on the job.
const inlSel = (o, k, list, lab) => { const v = o[k] || '', bad = v && !list.includes(v);
  return `<select class="ooq ooin${bad || !v ? ' st-amber' : ''}" data-ooe="${k}" data-id="${esc(o.id)}" aria-label="${esc(lab)}">${!v ? '<option value="" selected>– pick –</option>' : ''}${bad ? `<option value="${esc(v)}" selected>⚠ ${esc(v)} (old: pick one)</option>` : ''}${list.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`; };
async function ooSet(o, k, v) {
  v = String(v || '').trim(); if ((o[k] || '') === v) return true;
  if (k === 'desc' && !v) { toast('A job needs a description', 'bad'); return false; }
  if (k === 'jobCode' && !v && OO_STATUS.indexOf(o.status) >= OO_STATUS.indexOf('Approved')) { toast('Approved and later jobs need a job code', 'bad'); return false; }
  const patch = { [k]: k === 'jobCode' ? v.toUpperCase() : v, by: CX.me(), at: Date.now() };
  if (k === 'jobCode' && v) { const st = codeSite(v); if (st && st.id !== o.siteId) { patch.siteId = st.id; if (!o.addr) patch.addr = siteAddr(st); } }
  const lab = { jobType: 'Job type', terms: 'Billing terms', desc: 'Description', notes: 'Notes', jobCode: 'Job code', client: 'Client' }[k];
  patch.log = [...(o.log || []), { by: CX.me(), at: Date.now(), note: `${lab}: ${patch[k] || '(blank)'}` }].slice(-30);
  try { await CX.backend.update('oneoffs/' + o.id, patch); Object.assign(o, patch); toast(`${o.name}: ${lab.toLowerCase()} saved${patch.siteId ? ' · linked to ' + (CX.sites()[patch.siteId] || {}).name : ''}`); return true; } catch (e) { toast(errText(e), 'bad'); return false; }
}
function ooRows(L, cl) {
  if (!cl) return ooRowsTidy(L);
  const CN = clientNames();
  return L.map(o => `<tr>${cl ? `<td><input type="checkbox" data-oosel="${esc(o.id)}" ${O_SEL.has(o.id) ? 'checked' : ''} aria-label="Select ${esc(o.name)}"></td>` : ''}<td style="text-align:left;min-width:200px">${cl ? `<div class="ooiss">${ooIssues(o).map(i => `<span class="tag red" style="margin-left:0">${esc(i)}</span>`).join(' ')}</div>` : ''}${o.client ? `<div class="small muted">${esc(o.client)}</div>` : ''}<button class="link" data-oo="${esc(o.id)}" type="button" style="text-align:left;padding-left:0"><b>${esc(o.name)}</b></button>
    <div class="small">${ooAddr(o) ? '📍 ' + esc(ooAddr(o)) : '<span class="tag amber" title="Add an address or link an HL site" style="margin-left:0">No address</span>'}</div><div class="small row" style="gap:4px;flex-wrap:nowrap;margin-top:3px">${o.siteId ? '🔗' : ''}<input class="ooin" data-ooe="jobCode" data-id="${esc(o.id)}" value="${esc(o.jobCode || '')}" placeholder="Job code" aria-label="Job code" style="width:110px;text-transform:uppercase"></div>
      <select class="ooin small" data-ooe="client" data-id="${esc(o.id)}" aria-label="Client" style="margin-top:3px;max-width:200px"><option value="">Client…</option>${CN.concat(o.client && !CN.includes(o.client) ? [o.client] : []).map(c => `<option ${c === o.client ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></td>
    <td>${inlSel(o, 'jobType', OO_TYPES, 'Job type')}</td>
    <td style="min-width:240px"><textarea class="ooin" data-ooe="desc" data-id="${esc(o.id)}" rows="2" aria-label="Description" placeholder="Description / scope">${esc(o.desc || '')}</textarea><input class="ooin small" data-ooe="notes" data-id="${esc(o.id)}" value="${esc(o.notes || '')}" placeholder="Notes" aria-label="Notes" style="margin-top:3px"></td>
    <td>${inlSel(o, 'terms', OO_TERMS, 'Billing terms')}</td>
    <td><select class="ooq st-${ooTag(o.status) || 'none'}" data-oost="${esc(o.id)}" aria-label="Job status">${o.status ? '' : '<option value="" selected>– pick –</option>'}${OO_STATUS.map(x => `<option ${x === o.status ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>${dispTag(o)}${o.lost ? '<div class="small"><span class="tag" style="margin-left:0">Lost / old quote</span></div>' : ''}</td>
    <td class="small"><select class="ooq ${o.bill ? 'st-green' : ''}" data-oobi="${esc(o.id)}" aria-label="Billing status"><option value="">Not invoiced</option>${OO_BILL.map(x => `<option ${x === o.bill ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>${o.invDate ? '<div class="muted">' + esc(day(ymdMs(o.invDate))) + '</div>' : ''}</td><td class="small">${o.created ? esc(day(ymdMs(o.created))) : ''}</td></tr>`).join('')
    || `<tr><td colspan="8" class="muted">${cl ? 'Nothing left to clean up here. 👍' : 'No jobs here. Import the Job Tracker workbook, or add one.'}</td></tr>`;
}
// The normal Jobs list: read-only and compact so it fits the screen. Tap a job to open and change it; status and billing still change right in the row.
// (Clean up keeps the box-per-field editing for fixing many jobs fast.)
function ooRowsTidy(L) {
  return L.map(o => { const bt = o.jobType && !OO_TYPES.includes(o.jobType), bterm = !o.terms || !OO_TERMS.includes(o.terms);
    return `<tr class="oorow"><td class="oo-site"><button class="link" data-oo="${esc(o.id)}" type="button"><b>${esc(o.name)}</b></button>
      <div class="small muted">${[o.client && esc(o.client) + (CI.poNeed(o.client) ? ' <span class="tag red" title="Needs a PO # on every invoice" style="margin-left:2px">🧾 PO #</span>' : ''), o.jobCode ? `<span class="oocode">${o.siteId ? '🔗 ' : ''}${esc(o.jobCode)}</span>` : ''].filter(Boolean).join(' · ')}${!ooAddr(o) ? ' <span class="tag amber" style="margin-left:0">No address</span>' : ''}</div></td>
    <td class="oo-desc"><div class="oo-type">${o.jobType ? `<span class="${bt ? 'tag amber' : 'ootype'}">${esc(o.jobType)}</span>` : '<span class="tag amber">No job type</span>'} <span class="${bterm ? 'tag amber' : 'ooterm'}">${esc(o.terms || 'No billing terms')}</span></div>
      ${o.proj ? `<div class="oo-corr">🏗️ Project ${esc(o.projNo || '')}: billed by progress bills in Project Management</div>` : ''}${o.parent ? `<div class="oo-corr">🧾 ${o.corr && o.corr.credit ? 'Credit' : 'Correction'} to an invoiced job</div>` : ''}${O.list.some(x => x.parent === o.id) ? `<div class="oo-corr">🧾 Has ${O.list.filter(x => x.parent === o.id).length} correction${O.list.filter(x => x.parent === o.id).length > 1 ? 's' : ''}</div>` : ''}<div class="oo-dtext">${esc(o.desc || '') || '<span class="muted">No description</span>'}</div>${o.notes ? `<div class="oo-note">📝 ${esc(o.notes)}</div>` : ''}</td>
    <td class="oo-st"><select class="ooq st-${ooTag(o.status) || 'none'}" data-oost="${esc(o.id)}" aria-label="Job status" ${o.bill && !jody() ? 'disabled' : ''}>${o.status ? '' : '<option value="" selected>– pick –</option>'}${OO_STATUS.map(x => `<option ${x === o.status ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>${dispTag(o)}${o.lost ? '<div class="small"><span class="tag" style="margin-left:0">Lost / old quote</span></div>' : ''}
      ${ooReady(o) || o.bill ? `<button class="btn sm oosheet" type="button" data-oosh="${esc(o.id)}">🖨 Job sheet</button>` : ''}<select class="ooq ${o.bill ? 'st-green' : ''}" data-oobi="${esc(o.id)}" aria-label="Billing status" style="margin-top:4px" ${o.bill && !jody() ? 'disabled' : ''}><option value="">Not invoiced</option>${OO_BILL.map(x => `<option ${x === o.bill ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>${o.invDate ? `<div class="small muted">Invoiced ${esc(day(ymdMs(o.invDate)))}</div>` : ''}</td>
    <td class="small muted oo-cr" data-sort="${esc(o.created || '')}"><span class="oo-date">${o.created ? esc(day(ymdMs(o.created))) : ''}</span>${jody() ? `<button class="btn sm danger oodel" type="button" data-oodel="${esc(o.id)}" aria-label="Delete ${esc(o.name)}">🗑 Delete</button>` : ''}</td></tr>`; }).join('')
    || '<tr><td colspan="4" class="muted">No jobs here. Import the Job Tracker workbook, or add one.</td></tr>';
}
const jody = () => !!(CX.isJody && CX.isJody());
// 🖨 Job sheet for invoicing: everything Dianna needs on one printed page: client, site, job code, terms, the work, every crew visit
// (date, times, crew, minutes, ice melt, field ticket #), corrections, and the job's history. It's stapled to our copy of the QuickBooks invoice.
// 📊 Job P&L: estimate vs actual. Labour = crew hours on the job's visits × the rate sheet's average labour rate (or one set on the job);
// materials = purchase orders marked "for this job" (before GST). Price = the estimate's, or one typed in here.
async function jobPL(o) {
  let vs = []; try { if (o.disp && o.disp.eid) { const a = (o.disp.at || Date.now()) - 2 * 864e5, b = Date.now() + 864e5; vs = (await CX.loadVisits(a, b)).filter(v => v.eventId === o.disp.eid && (!o.siteId || v.siteId === o.siteId)); } } catch (e) {}
  const done = vs.filter(v => v.status === 'done' && v.endMs), manHrs = done.reduce((a, v) => a + onMs(v) / 36e5 * Math.max(1, (v.crew || [v.startBy]).length), 0);
  const pos = ((CX.pos && CX.pos()) || []).filter(p => p.work && p.work.id === 'j:' + o.id && !['rejected', 'cancelled'].includes(p.status));
  const loose = ((CX.pos && CX.pos()) || []).filter(p => o.siteId && p.siteId === o.siteId && !p.work && !['rejected', 'cancelled'].includes(p.status)).length;
  const rate = +o.plRate || labourRateAvg(), mat = pos.reduce((a, p) => a + (CX.poCost ? CX.poCost(p) : 0), 0), lab = manHrs * rate, cost = lab + mat;
  const E = o.est || null, price = E ? +E.price || 0 : +o.price || 0, m = v => '$' + (Math.round(v * 100) / 100).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), pc = (p, c) => p ? Math.round((p - c) / p * 1000) / 10 + '%' : '—';
  const row = (l, e, a, bad) => `<tr><td>${l}</td><td class="n">${e}</td><td class="n" ${bad ? 'style="color:var(--bad);font-weight:700"' : ''}>${a}</td></tr>`;
  const d = CX.dialog('📊 P&L · ' + o.name, `<p class="small muted" style="margin-top:0">${esc((o.desc || '').split('\n')[0])}${E ? ' · from estimate ' + esc(E.no || '') : ''}</p>
    <table class="t"><thead><tr><th></th><th class="n">Estimate</th><th class="n">Actual so far</th></tr></thead><tbody>
      ${row('Crew hours', E ? (Math.round((+E.hrs || 0) * 10) / 10) + ' h' : '—', (Math.round(manHrs * 10) / 10) + ' h', E && manHrs > +E.hrs)}
      ${row(`Labour <span class="small muted">at ${m(rate)}/h</span>`, '—', m(lab))}
      ${row(`Materials <span class="small muted">(${pos.length} PO${pos.length === 1 ? '' : 's'})</span>`, '—', m(mat))}
      ${row('<b>Total cost</b>', E ? '<b>' + m(+E.cost || 0) + '</b>' : '—', '<b>' + m(cost) + '</b>', E && cost > +E.cost)}
      ${row('Price (before GST)', price ? m(price) : '—', price ? m(price) : '—')}
      ${row('<b>Profit</b>', E && price ? '<b>' + m(price - (+E.cost || 0)) + '</b> · ' + pc(price, +E.cost || 0) : '—', price ? '<b>' + m(price - cost) + '</b> · ' + pc(price, cost) : '—', price && price - cost < 0)}
    </tbody></table>
    ${E ? '' : `<label class="f" for="plP">Price before GST (no estimate on this job)</label><input id="plP" type="number" step="0.01" inputmode="decimal" value="${esc(o.price || '')}" style="max-width:200px">`}
    <label class="f" for="plR">Labour cost per crew hour</label><input id="plR" type="number" step="0.01" inputmode="decimal" value="${esc(o.plRate || '')}" placeholder="${esc(labourRateAvg())} (rate sheet average)" style="max-width:200px">
    ${pos.length ? `<h4 style="margin:12px 0 4px">Materials</h4><div class="small">${pos.map(p => `${esc(p.no || '')} · ${esc(p.vendor || '')} · ${m(CX.poCost(p))}`).join('<br>')}</div>` : ''}
    ${!o.disp ? '<p class="small muted">No crew visits yet: send the job to a crew and its hours show here.</p>' : ''}
    ${loose ? `<p class="small" style="color:#9a6700">${loose} purchase order${loose === 1 ? '' : 's'} at this site aren’t marked for any work yet. Open them in Purchasing → Allocate → “Which work is it for?”.</p>` : ''}`,
    [{ label: 'Close' }, { label: 'Save', cls: 'primary', run: async dd => { const patch = { plRate: +$('#plR').value || null }; if (!E) patch.price = +$('#plP').value || null;
      try { await CX.backend.update('oneoffs/' + o.id, patch); Object.assign(o, patch); dd.close(); toast('Saved'); jobPL(o); } catch (e) { toast(errText(e), 'bad'); } } }]);
  return d;
}
async function jobSheet(o) {
  const w = docWin('Job sheet'); if (!w) return toast('Allow pop-ups for this page to print', 'bad');
  w.document.open(); w.document.write('<p style="font:14px sans-serif;padding:20px">Loading…</p>'); w.document.close();
  let vs = [];
  try { if (o.disp && o.disp.eid) { const a = (o.disp.at || Date.now()) - 2 * 864e5, b = Date.now() + 864e5; vs = (await CX.loadVisits(a, b)).filter(v => v.eventId === o.disp.eid && (!o.siteId || v.siteId === o.siteId)).sort((x, y) => x.startMs - y.startMs); } } catch (e) {}
  const st = o.siteId && CX.sites()[o.siteId], addr = o.addr || (st ? siteAddr(st) : ''), pn = id => (CX.pname ? CX.pname(id) : id) || '';
  const tm = ms => new Date(ms).toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit' }).replace(/\./g, '').toUpperCase();
  const done = vs.filter(v => v.status === 'done'), mins = done.reduce((a, v) => a + (v.endMs ? Math.round(onMs(v) / 6e4) : 0), 0);
  const manHrs = done.reduce((a, v) => a + (v.endMs ? onMs(v) / 36e5 * Math.max(1, (v.crew || [v.startBy]).length) : 0), 0);
  const ev = o.disp && o.disp.eid && CX.eventById ? CX.eventById(o.disp.eid) : null;
  const kids = O.list.filter(x => x.parent === o.id), par = o.parent && O.list.find(x => x.id === o.parent);
  const logo = new URL('logo.png', location.href).href, F = (l, v) => v ? `<div class="f"><span>${esc(l)}</span><b>${esc(v)}</b></div>` : '';
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Job sheet · ${esc(o.name)}</title><style>
    @page { size: letter; margin: 0.5in } * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact } body { font: 11px/1.4 "Segoe UI", -apple-system, Arial, sans-serif; color: #1a1a1a; margin: 0 }
    header { display: flex; align-items: center; gap: 14px; border-bottom: 2.5px solid #1f3b2d; padding-bottom: 8px; margin-bottom: 12px } header img { height: 46px } header .t { flex: 1 }
    h1 { font-size: 18px; margin: 0; color: #1f3b2d } .s { color: #555; font-size: 10.5px } .st { font-weight: 800; color: #9a5f00; border: 1.5px solid #d08a1a; border-radius: 6px; padding: 3px 8px; font-size: 11px }
    h2 { font-size: 12px; margin: 14px 0 5px; padding: 4px 8px; background: #1f3b2d; color: #fff; border-radius: 4px }
    .grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 6px 16px } .f span { display: block; font-size: 9px; text-transform: uppercase; letter-spacing: .4px; color: #666; font-weight: 700 } .f b { font-size: 11.5px }
    .desc { font-size: 13px; line-height: 1.5; margin: 6px 2px 0; padding-left: 10px; border-left: 3px solid #1f3b2d; white-space: pre-wrap }
    .note { margin: 8px 2px 0; padding-left: 10px; border-left: 3px solid #d0d6d2; color: #444; font-style: italic; white-space: pre-wrap } .note span { display: block; font-style: normal; font-size: 9px; font-weight: 700; letter-spacing: .4px; text-transform: uppercase; color: #777; margin-bottom: 1px } .muted { color: #666 }
    table { width: 100%; border-collapse: collapse } th { background: #eef3ef; color: #1f3b2d; font-size: 9px; text-transform: uppercase; text-align: left; padding: 4px 6px; border-bottom: 1.5px solid #1f3b2d }
    td { padding: 5px 6px; border-bottom: 1px solid #d5dcd6; vertical-align: top } .n { text-align: right; white-space: nowrap } tr { page-break-inside: avoid } .bad td { color: #a3261b }
    .tot { display: flex; gap: 18px; justify-content: flex-end; margin-top: 6px; font-size: 11.5px } .sig { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 18px; margin-top: 22px }
    .sig div { border-top: 1px solid #444; padding-top: 3px; font-size: 9.5px; color: #444 } .corr { color: #8a4b00; font-weight: 700 }
    .bar { margin-bottom: 10px } .bar button { font: inherit; font-size: 12px; padding: 7px 16px; border-radius: 8px; border: 0; background: #1f5fa8; color: #fff; font-weight: 700; cursor: pointer } @media print { .bar { display: none } }
  </style></head><body><div class="bar"><button onclick="print()">🖨 Print / Save as PDF</button></div>
    <header><img src="${esc(logo)}" alt="Heninger Landscaping"><div class="t"><h1>Job sheet · ${esc(o.name)}</h1><div class="s">Heninger Landscaping · for invoicing · printed ${esc(new Date().toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' }))}</div></div><span class="st">${esc(o.status || '')}</span></header>
    ${par ? `<p class="corr">🧾 ${o.corr && o.corr.credit ? 'CREDIT' : 'Correction'} #${esc(String((o.corr || {}).n || ''))} to an invoiced job (${esc(par.desc || par.name)}${par.invDate ? ', invoiced ' + esc(day(ymdMs(par.invDate))) : ''}): this goes out as its own invoice.</p>` : ''}
    <div class="grid">${F('Client', o.client)}${F('Job code', o.jobCode)}${F('Job type', o.jobType)}${F('Billing terms', o.terms)}${F('Site address', addr)}${F('Created', o.created ? day(ymdMs(o.created)) : '')}
      ${F('Billing status', o.bill || 'Not invoiced')}${F('Invoice date', o.invDate ? day(ymdMs(o.invDate)) : '')}${F('Sent to crew', o.disp && o.disp.eid ? (ev ? ev.name : '') + ' · ' + day(o.disp.at) : '')}</div>
    <h2>Work / description</h2><p class="desc">${esc(o.desc || '') || '<span class="muted">No description</span>'}</p>
    ${o.notes ? `<p class="note"><span>Notes</span>${esc(o.notes)}</p>` : ''}
    <h2>Crew visits ${vs.length ? `(${done.length} done)` : ''}</h2>
    ${vs.length ? `<table><thead><tr><th>Date</th><th>Start – end</th><th class="n">Min</th><th>Crew</th><th>Ice melt</th><th>Field ticket</th></tr></thead><tbody>
      ${vs.map(v => `<tr class="${v.status === 'done' ? '' : 'bad'}"><td>${esc(day(v.startMs))}</td><td>${esc(tm(v.startMs))}${v.endMs ? ' – ' + esc(tm(v.endMs)) : ' (not finished)'}</td><td class="n">${v.endMs ? Math.round(onMs(v) / 6e4) : ''}</td>
        <td>${esc((v.crew || [v.startBy]).map(pn).join(', '))}</td><td>${esc(CX.meltText ? CX.meltText(v) || '' : '')}${v.sanded ? ' · sanded' : ''}</td><td>${v.status === 'done' && CX.ticketNo ? esc(CX.ticketNo(v)) : ''}</td></tr>`).join('')}</tbody></table>
      <div class="tot"><span>On site: <b>${(mins / 60).toFixed(2)} hrs</b></span><span>Crew hours (on site × people): <b>${manHrs.toFixed(2)} hrs</b></span></div>`
      : `<p class="muted">No crew visits recorded in HL for this job${o.disp && o.disp.eid ? '' : ' (it wasn’t sent to a crew through Dispatch)'}. Check the description, notes and any paper tickets.</p>`}
    ${kids.length ? `<h2>Corrections</h2><table><tbody>${kids.map(k => `<tr><td class="corr">#${esc(String((k.corr || {}).n || ''))} ${k.corr && k.corr.credit ? 'Credit' : 'Correction'}</td><td>${esc(k.desc || '')}</td><td>${esc(k.status || '')}${k.bill ? ' · ' + esc(k.bill) : ''}</td></tr>`).join('')}</tbody></table>` : ''}
    ${(o.log || []).length ? `<h2>History</h2><table><tbody>${o.log.slice(-12).map(l => `<tr><td style="width:140px">${esc(new Date(l.at).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' }))}</td><td style="width:120px">${esc(pn(l.by))}</td><td>${esc([l.status, l.bill, l.note].filter(Boolean).join(' · '))}</td></tr>`).join('')}</tbody></table>` : ''}
    </body></html>`;
  w.document.open(); w.document.write(html); w.document.close();
}

// A job that's already been invoiced is locked. A fix goes out as its own new invoice: a correction job linked to the first one,
// already marked Ready to Invoice, and a task on Dianna's My day (or whoever is picked) so she sends it.
function correctionForm(o) {
  const ppl = (CX.people ? CX.people() : []).filter(p => p.active !== false && (p.role === 'admin' || p.owner || /owner/.test(p.group || ''))).sort((a, b) => a.name.localeCompare(b.name));
  const def = (ppl.find(p => /^dianna\b/i.test(p.name)) || {}).id || '';
  const d = CX.dialog('🧾 Correction for an invoiced job', `<p class="small muted" style="margin-top:0"><b>${esc(o.name)}</b> was invoiced${o.invDate ? ' ' + esc(day(ymdMs(o.invDate))) : ''}. It stays as it is. The fix goes out on a new invoice.</p>
    <label class="f">What needs fixing?<textarea id="crW" rows="3" placeholder="e.g. Billed 1.5 hrs, should be 2.5 hrs: bill the extra 1 hr at $145"></textarea></label>
    <div class="two"><label class="f">Amount (optional)<input id="crA" inputmode="decimal" placeholder="$"></label>
      <label class="f">Who sends the invoice<select id="crTo">${ppl.map(p => `<option value="${esc(p.id)}" ${p.id === def ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label></div>
    <label class="chk"><input type="checkbox" id="crCr" style="width:auto"> It’s a credit (we over-billed)</label>`,
    [{ label: 'Cancel' }, { label: 'Create correction', cls: 'primary', run: async dd => {
      const w = $('#crW', dd).value.trim(); if (!w) return toast('Say what needs fixing', 'bad');
      const amt = $('#crA', dd).value.trim(), credit = $('#crCr', dd).checked, to = $('#crTo', dd).value, id = CX.backend.newId('oneoffs'), now = Date.now(), n = O.list.filter(x => x.parent === o.id).length + 1;
      const job = { name: o.name, client: o.client || '', siteId: o.siteId || '', addr: o.addr || '', jobCode: o.jobCode || '', jobType: o.jobType || '', terms: o.terms || '',
        desc: `${credit ? 'CREDIT' : 'Correction'} #${n} to invoiced job: ${w}${amt ? ` (${credit ? '-' : ''}$${amt.replace(/^\$/, '')})` : ''}`, status: 'Ready to Invoice', bill: '', notes: `Original: ${o.desc || ''}${o.invDate ? ' · invoiced ' + o.invDate : ''}`,
        parent: o.id, corr: { n, credit, amt, why: w, by: CX.me(), at: now }, created: new Date().toISOString().slice(0, 10), by: CX.me(), at: now, log: [{ by: CX.me(), at: now, note: 'Correction created' }] };
      try {
        await CX.backend.batch([{ op: 'set', path: 'oneoffs/' + id, data: job },
          { op: 'update', path: 'oneoffs/' + o.id, data: { log: [...(o.log || []), { by: CX.me(), at: now, note: `Correction #${n} opened: ${w}` }].slice(-30) } },
          ...(to ? [{ op: 'set', path: 'atasks/' + id, data: { to, by: CX.me(), at: now, grp: id, n: 1, t: `🧾 Send ${credit ? 'credit' : 'correction'} invoice: ${o.name}`, due: '', link: '', note: `${w}${amt ? ` · ${credit ? '-' : ''}$${amt.replace(/^\$/, '')}` : ''} · It’s on Sales & Invoicing → Jobs, marked Ready to Invoice.`, done: false, seenAt: null } }] : [])]);
        dd.close(); toast(`Correction created${to ? ' · task sent to ' + ((ppl.find(p => p.id === to) || {}).name || '').split(' ')[0] : ''}`);
      } catch (e) { toast(errText(e), 'bad'); }
    } }]);
}
function editOneOff(o, want) {
  const isNew = !o; o = o || { name: '', jobType: '', desc: '', terms: '', status: 'Estimating', jobCode: '', bill: '', invDate: '', notes: '', created: new Date().toISOString().slice(0, 10) };
  const sites = Object.values(CX.sites()).filter(s => s.active !== false).sort((a, b) => a.name.localeCompare(b.name));
  const sel = (id, list, v, blank) => `<select id="${id}">${blank != null ? `<option value="">${esc(blank)}</option>` : ''}${[...new Set([...list, ...(v && !list.includes(v) ? [v] : [])])].map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
  const s0 = o.siteId && CX.sites()[o.siteId] || (o.jobCode && codeSite(o.jobCode)) || null;
  const client0 = o.client || (s0 && s0.owner) || (String(o.name || '').split(/\s+[–-]\s+/).length > 1 ? String(o.name).split(/\s+[–-]\s+/)[0].trim() : '');
  const NEW = '__new';
  const po0 = client0 && CI.poNeed(client0);   // the customer wants a PO # on every invoice (set on their Customers page)
  const d = CX.dialog(isNew ? 'New job' : 'Job', `${po0 ? `<div class="banner warn small" style="margin-bottom:8px">🧾 <b>${esc(client0)} needs a PO # on every invoice.</b>${po0.note ? ' ' + esc(po0.note) : ''}</div>` : ''}<label class="f">Client</label><select id="ooCl"><option value="">Pick the client…</option>${clientNames().map(n => `<option ${lc(n) === lc(client0) ? 'selected' : ''}>${esc(n)}</option>`).join('')}${client0 && !clientNames().some(n => lc(n) === lc(client0)) ? `<option selected>${esc(client0)}</option>` : ''}<option value="${NEW}">＋ Add a new client…</option></select>
    <input id="ooClN" placeholder="New client name (e.g. Advent)" style="margin-top:6px" hidden>
    <label class="f">Property / site</label><input id="ooSF" type="search" placeholder="🔍 Find any site in the Address Book (name, address or job code)" autocomplete="off"><div id="ooSFR" style="display:grid;gap:4px;margin:4px 0"></div><select id="ooS"></select>
    <div id="ooNewBox" style="border-left:3px solid var(--accent);padding-left:10px;margin-top:6px" hidden><div class="small muted">A new site goes into the Address Book with its own job code.</div>
      <label class="f">Site name<input id="ooN" value="${esc(o.name)}" placeholder="e.g. 39 Technology Way SE"></label>
      <label class="f">Address<input id="ooA" value="${esc(o.addr || '')}" placeholder="e.g. 27 Durum Dr, Wheatland County"></label></div>
    <div id="ooPicked" class="small" style="margin-top:6px"></div>
    <label class="f">Job code <span class="small muted">(fills in by itself; you can change it if the wrong one was picked)</span><input id="ooJ" value="${esc(o.jobCode || '')}" placeholder="ADV-0012" style="text-transform:uppercase;max-width:180px"></label>
    <div id="ooJMsg" class="small"></div>
    <div class="two"><div><label class="f">Job type</label><select id="ooT"><option value="">Pick…</option>${OO_TYPES.map(x => `<option ${x === o.jobType ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>${o.jobType && !OO_TYPES.includes(o.jobType) ? `<div class="small" style="color:#9a6700">Was “${esc(o.jobType)}” in the spreadsheet: pick the closest type.</div>` : ''}</div>
      <div><label class="f">Billing terms</label><select id="ooB"><option value="">Pick…</option>${[...OO_TERMS, ...(o.terms && !OO_TERMS.includes(o.terms) ? [o.terms] : [])].map(x => `<option ${x === o.terms ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div></div>
    <label class="f">Description / scope<textarea id="ooD" rows="3">${esc(o.desc)}</textarea></label>
    <div class="two"><div><label class="f">Job status</label>${sel('ooSt', OO_STATUS, (want && want.status) || o.status, '–')}</div><div><label class="f">Billing status</label>${sel('ooBi', OO_BILL, want && want.bill != null ? want.bill : o.bill, 'Not invoiced')}</div></div>
    <div id="ooWhy" class="small" style="color:var(--bad,#b42318);font-weight:700;margin-top:6px"></div>
    <div class="two"><div><label class="f">Invoice date</label><input type="date" id="ooI" value="${esc(o.invDate || '')}"></div><div><label class="f">Created</label><input type="date" id="ooC" value="${esc(o.created || '')}"></div></div>
    <label class="f">Notes<textarea id="ooM" rows="2">${esc(o.notes || '')}</textarea></label>
    ${o.src === 'tracker' ? '<p class="small muted">Came from the Job Tracker workbook.</p>' : ''}`,
    [...(!isNew && jody() ? [{ label: 'Delete', cls: 'danger', two: o.bill ? 'Already invoiced: tap again to delete anyway' : 'Tap again to delete this job', run: async dd => { try { await CX.backend.del('oneoffs/' + o.id); dd.close(); toast('Job deleted'); } catch (e) { toast(errText(e), 'bad'); } } }] : []),
     ...(!isNew && o.bill ? [{ label: '🧾 Needs a correction', run: dd => { dd.close(); correctionForm(o); } }] : []),
     ...(!isNew ? [{ label: '📊 P&L', run: () => { jobPL(o); } }, { label: '🖨 Job sheet', run: () => { jobSheet(o); } }] : []),
     { label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async dd => {
      let cl = $('#ooCl').value === NEW ? $('#ooClN').value.trim() : $('#ooCl').value.trim(); if (!cl) return toast('Pick the client, or add a new one', 'bad');
      if ($('#ooCl').value === NEW) { const m = dupChk();   // a "new" client that's really one we have: same name → use it; close → ask once
        if (m && m.exact) { cl = m.name; toast(`Using the existing customer ${m.name}`); }
        else if (m && !dupOk) { dupOk = true; return toast(`Looks a lot like ${m.name}. Tap “Use ${m.name}”, or tap Save again if it really is a new customer.`, 'bad'); } }
      const sv = $('#ooS').value, isNewSite = sv === NEW, code = $('#ooJ').value.trim().toUpperCase(), bill = $('#ooBi').value;
      if (code && !/^[A-Z]{3}-\d{4}$/.test(code)) return toast('Job codes look like ADV-0012: 3 letters, a dash and 4 numbers', 'bad');
      const byCode = code && codeSite(code);
      let site = isNewSite ? null : (sv && CX.sites()[sv]) || null;
      if (byCode && (!site || byCode.id !== site.id)) site = byCode;   // a job code typed in that belongs to another site moves the job there
      if (isNewSite && !byCode) {
        const nm = $('#ooN').value.trim(), ad = $('#ooA').value.trim(); if (!nm || !ad) return toast('Give the new site a name and an address', 'bad'); if (!code) return toast('The new site needs a job code', 'bad');
        let id = slug(nm) || 'site'; while (CX.sites()[id]) id += '-2';
        const ns = { name: nm, owner: cl, billTo: '', addresses: [ad], lat: null, lon: null, q: null, pinExact: false, jobCode: code, notes: 'Added from a job' };
        try { await CX.backend.set('sites/' + id, ns); CX.sites()[id] = { id, ...ns }; site = { id, ...ns }; toast(`New site ${nm} · ${code} added to the Address Book`); } catch (e) { return toast(errText(e), 'bad'); }
      }
      let invDate = $('#ooI').value; if (bill && !invDate) invDate = new Date().toISOString().slice(0, 10);
      const name = site ? site.name : ($('#ooN').value.trim() || o.name), addr = site ? '' : $('#ooA').value.trim();
      const data = { client: cl, name, addr, siteId: site ? site.id : '', jobCode: site ? (site.jobCode || code) : code, jobType: $('#ooT').value.trim(), terms: $('#ooB').value.trim(), desc: $('#ooD').value.trim(),
        status: bill === 'Invoiced - Final' ? 'Closed' : $('#ooSt').value, bill, invDate, created: $('#ooC').value, notes: $('#ooM').value.trim(), by: CX.me(), at: Date.now(), ...(o.src ? { src: o.src } : {}) };
      const why = ooCheck(data, { status: $('#ooSt').value, bill }); if (why) { $('#ooWhy').textContent = '⚠ ' + why; return toast(why, 'bad'); }
      data.log = !isNew && (data.status !== o.status || data.bill !== (o.bill || '')) ? [...(o.log || []), { by: CX.me(), at: Date.now(), status: data.status, bill: data.bill }].slice(-30) : (o.log || []);
      try { await CX.backend.set('oneoffs/' + (o.id || CX.backend.newId('oneoffs')), data); dd.close(); toast(isNew ? 'Job added' : 'Saved'); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  if (want) { const w = $('#ooWhy'); if (w) w.textContent = '⚠ To make this change: ' + ooCheck(o, want); }
  // Client → their sites (+ add new) → job code.
  const clSel = $('#ooCl'), sSel = $('#ooS'), jIn = $('#ooJ'), msg = $('#ooJMsg');
  const curClient = () => clSel.value === NEW ? $('#ooClN').value.trim() : clSel.value;
  // The client's sites: sites they own (also a close name: "Avenue" finds "Avenue Living"), and sites on their contracts.
  // Then every other site on a route, then the rest of the Address Book, so there's always something to pick.
  const near = (a, b) => { a = lc(a).replace(/[^a-z0-9 ]/g, '').trim(); b = lc(b).replace(/[^a-z0-9 ]/g, '').trim(); return !!a && !!b && (a === b || a.startsWith(b + ' ') || b.startsWith(a + ' ')); };
  const sitesFor = cl => { if (!cl) return { mine: [], route: [], rest: [] };
    const cids = new Set(C.list.filter(c => near(c.customer, cl)).flatMap(c => c.siteIds || []));
    const mine = sites.filter(st => near(st.owner, cl) || cids.has(st.id));
    const onR = new Set(((CX.routes && CX.routes()) || []).flatMap(r => (r.stops || []).map(x => x.siteId)));
    const route = sites.filter(st => !mine.includes(st) && onR.has(st.id)), rest = sites.filter(st => !mine.includes(st) && !onR.has(st.id));
    return { mine, route, rest }; };
  const fillSites = keep => { const cl = curClient(), G = sitesFor(cl), L = G.mine;
    const pick = keep != null ? keep : (s0 ? s0.id : (o.name || o.addr) && !s0 && !isNew ? NEW : '');
    const opt = st => `<option value="${esc(st.id)}" ${st.id === pick ? 'selected' : ''}>${esc(st.name)}${siteAddr(st) ? ' · ' + esc(siteAddr(st)) : ''}${st.jobCode ? ' · ' + esc(st.jobCode) : ''}${G.mine.includes(st) || !st.owner ? '' : ' (' + esc(st.owner) + ')'}</option>`;
    sSel.innerHTML = `<option value="">${cl ? (L.length ? 'Pick the site…' : 'Pick the site (none listed under this client yet)…') : 'Pick the client first'}</option>${L.length ? `<optgroup label="${esc(cl)}’s sites">${L.map(opt).join('')}</optgroup>` : ''}${G.route.length ? `<optgroup label="Other sites on routes">${G.route.map(opt).join('')}</optgroup>` : ''}${G.rest.length ? `<optgroup label="Rest of the Address Book">${G.rest.map(opt).join('')}</optgroup>` : ''}${s0 && !sites.some(st => st.id === s0.id) ? `<option value="${esc(s0.id)}" ${pick === s0.id ? 'selected' : ''}>${esc(s0.name)} · ${esc(s0.jobCode || '')}</option>` : ''}<option value="${NEW}" ${pick === NEW ? 'selected' : ''}>＋ Add a new site / address…</option>`;
    sSel.disabled = !cl; onSite(); };
  let moved = false;   // an imported job named with its work ("Wajax power sanding and winter…"): linking a site moves that old name into the Description, once
  const onSite = () => { const v = sSel.value, st = CX.sites()[v];
    $("#ooNewBox").hidden = v !== NEW;
    if (st) { const dd = $('#ooD'), old = String(o.name || '').trim();
      if (!moved && !o.siteId && old && lc(old) !== lc(st.name) && !lc(dd.value).includes(lc(old))) { dd.value = old + (dd.value.trim() ? '\n' + dd.value : ''); moved = true; }
      $('#ooPicked').innerHTML = `📍 ${esc(siteAddr(st) || 'No address on this site yet')}${moved ? `<div class="small" style="color:#1e7b45">The old name “${esc(old)}” is now in the Description below. Change it there if you like.</div>` : ''}`; if (!jIn.dataset.typed) jIn.value = st.jobCode || ''; }
    else { $('#ooPicked').innerHTML = ''; if (v === NEW && !jIn.dataset.typed && curClient() && (!jIn.value || codeSite(jIn.value))) jIn.value = nextJobCode(curClient()); }
    codeMsg(); };
  const codeMsg = () => { const c = jIn.value.trim().toUpperCase(), hit = c && codeSite(c), v = sSel.value;
    msg.innerHTML = !c ? '' : !/^[A-Z]{3}-\d{4}$/.test(c) ? '<span style="color:#b42318">Use 3 letters, a dash and 4 numbers, e.g. ADV-0012</span>'
      : hit && hit.id !== v ? `<span style="color:#9a6700">${esc(c)} belongs to <b>${esc(hit.name)}</b>: saving moves this job to that site.</span>`
      : v === NEW && !hit ? `<span style="color:#1e7b45">New code: next free for ${esc(codePrefix(curClient()))}.</span>` : ''; };
  let dupOk = false;
  const dupChk = dupHints($('#ooClN'), () => clientNames(), n => { let op = [...clSel.options].find(x => lc(x.value) === lc(n)); if (!op) { op = new Option(n, n); clSel.insertBefore(op, clSel.options[1] || null); }
    clSel.value = op.value; $('#ooClN').hidden = true; $('#ooClN').value = ''; jIn.dataset.typed = ''; fillSites(''); toast(`Using ${n}`); });
  $('#ooClN').addEventListener('input', () => { dupOk = false; });
  clSel.onchange = () => { $('#ooClN').hidden = clSel.value !== NEW; if (clSel.value !== NEW) { const h = $('#ooClN').nextElementSibling; if (h && h.classList.contains('duphint')) h.innerHTML = ''; } jIn.dataset.typed = ''; fillSites(''); };
  $('#ooClN').oninput = () => { if (sSel.value === NEW && !jIn.dataset.typed) jIn.value = nextJobCode(curClient()); fillSites(sSel.value || NEW); };
  sSel.onchange = onSite; jIn.oninput = () => { jIn.dataset.typed = '1'; codeMsg(); };
  // 🔍 Find any site: picks the site and its owner as the client (the client list only shows that client's sites).
  const sf = $('#ooSF'), sfr = $('#ooSFR');
  sf.oninput = () => { const w = lc(sf.value).split(/\s+/).filter(Boolean); if (!w.length) { sfr.innerHTML = ''; return; }
    const hits = sites.filter(st => w.every(t => lc([st.name, st.owner, siteAddr(st), st.jobCode].join(' ')).includes(t))).slice(0, 8);
    sfr.innerHTML = hits.map(st => `<button type="button" class="btn sm" data-sfp="${esc(st.id)}" style="text-align:left;justify-content:flex-start"><b>${esc(st.name)}</b>&nbsp;<span class="small muted">${esc([st.owner, siteAddr(st), st.jobCode].filter(Boolean).join(' · '))}</span></button>`).join('') || '<div class="small muted">No site matches. Pick the client below and “+ New site” to add one.</div>';
    $$('[data-sfp]', sfr).forEach(b => b.onclick = () => { const st = CX.sites()[b.dataset.sfp]; if (!st) return; const ow = String(st.owner || '').trim();
      if (ow) { let opt = [...clSel.options].find(x => lc(x.value) === lc(ow)); if (!opt) { opt = new Option(ow, ow); clSel.insertBefore(opt, clSel.options[1] || null); } clSel.value = opt.value; $('#ooClN').hidden = true; }
      jIn.dataset.typed = ''; fillSites(st.id); if (sSel.value !== st.id) { sSel.insertAdjacentHTML('beforeend', `<option value="${esc(st.id)}">${esc(st.name)}</option>`); sSel.value = st.id; sSel.disabled = false; onSite(); }
      sf.value = ''; sfr.innerHTML = ''; }); };
  fillSites(null);
  // Invoiced jobs are locked (Jody can still change them). A fix after invoicing goes through “Needs a correction”.
  if (!isNew && o.bill && !jody()) {
    $$('input, select, textarea', d).forEach(x => { x.disabled = true; });
    const sv = $$('button', d).find(b => b.textContent.trim() === 'Save'); if (sv) sv.hidden = true;
    const f = $$('label.f, label', d)[0]; if (f) f.insertAdjacentHTML('beforebegin', '<div class="banner warn" style="margin:0 0 8px">🔒 <b>Invoiced: locked.</b> To fix something, tap <b>🧾 Needs a correction</b>. It goes out on a new invoice.</div>');
  }
  if (!isNew) { const top = d.querySelector('#dlgB');
    if (top && o.proj) top.insertAdjacentHTML('afterbegin', `<div class="banner" style="margin-bottom:8px">🏗️ This job is managed as project <b>${esc(o.projNo || '')}</b>. It's billed by progress bills in Project Management, so it doesn't go to “Ready to invoice” here. ${CX.openProject ? '<button class="link" type="button" id="ooProj">Open the project</button>' : ''}</div>`);
    else if (top && CX.canProj && CX.canProj() && CX.projectFromJob) top.insertAdjacentHTML('afterbegin', `<div class="row" style="justify-content:flex-end;margin-bottom:6px"><button class="btn sm" type="button" id="ooMkProj">🏗️ Make it a project</button></div>`);
    const op = d.querySelector('#ooProj'); if (op) op.onclick = () => { d.close(); CX.openProject(o.proj); };
    const mk = d.querySelector('#ooMkProj'); if (mk) mk.onclick = () => { d.close(); CX.projectFromJob(o, r => CX.openProject && CX.openProject(r.id)); }; }
  return d;
}
const dt = d => d ? `<span title="${esc(d)}">${esc(day(ymdMs(d)))}</span>` : '<span class="muted">—</span>';
// Compact contract rows: season with its dates in one cell, the terms (trigger, fuel, holdback) together, notes on one line.
const sd = d => d ? esc(new Date(ymdMs(d)).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: '2-digit' })) : '<span class="tag amber" style="margin:0">no date</span>';
// The contract's own address, or else its first linked HL site's.
const cAddr = c => String(c.addr || '').trim() || ((c.siteIds || []).map(id => siteAddr(CX.sites()[id])).find(Boolean)) || '';
/* 📎 Add contract files: pick many PDFs at once; each is matched to a contract by its file name (customer, site, place names),
   checked or fixed in a list, then uploaded onto that contract's 📎 Contract documents (shows on the customer's profile too). */
const BULK_STOP = new Set('the and of a an to for snow ice management contract contracts agreement signed sign scan scanned copy final pdf winter season services service maintenance removal plowing plow sidewalk sidewalks inc ltd ltd. corp co company properties property group'.split(' '));
const bulkToks = x => String(x || '').toLowerCase().replace(/\.[a-z0-9]{2,4}$/, '').replace(/[_\-–.,()&/]+/g, ' ').split(/\s+/).filter(w => w && !BULK_STOP.has(w) && !/^(19|20)\d\d$/.test(w) && !/^\d$/.test(w) && w.length > 1);
function bestContract(fname) {
  const ft = new Set(bulkToks(fname)); if (!ft.size) return null;
  const sc = C.list.map(c => { const nameT = bulkToks(c.name), siteT = (c.siteIds || []).flatMap(id => bulkToks((CX.sites()[id] || {}).name)), custT = bulkToks(c.customer);
    let n = 0; for (const w of new Set([...nameT, ...siteT])) if (ft.has(w)) n += custT.includes(w) ? 0.5 : 2;
    if (c.jobCode && String(fname).toUpperCase().includes(c.jobCode.toUpperCase())) n += 5;
    return { c, n }; }).filter(x => x.n > 0).sort((a, b) => b.n - a.n);
  if (!sc.length) return null; if (sc[1] && sc[1].n === sc[0].n) return null;   // a tie: let them pick
  return sc[0].c;
}
function bulkDocs(files) {
  const rows = files.map(f => ({ f, c: bestContract(f.name), st: '' }));
  const opts = sel => `<option value="">— pick the contract —</option>${C.list.map(c => `<option value="${esc(c.id)}" ${sel === c.id ? 'selected' : ''}>${esc(c.name)}${c.jobCode ? ' · ' + esc(c.jobCode) : ''}</option>`).join('')}`;
  const d = CX.dialog(`📎 Add ${files.length} contract file${files.length === 1 ? '' : 's'}`, `<p class="small muted" style="margin-top:0">Each file is matched to a contract by its name. Check each one, fix any that are wrong, then Upload. Files with no contract picked are skipped.</p>
    <table class="t"><thead><tr><th>File</th><th>Goes on contract</th><th></th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>📄 ${esc(r.f.name)}<div class="small muted">${(r.f.size / 1e6).toFixed(1)} MB</div></td>
      <td><select data-bk="${i}" style="min-width:240px">${opts(r.c && r.c.id)}</select>${r.c ? '' : '<div class="small" style="color:#b45309">No match: pick one</div>'}${(r.c && (r.c.docs || []).some(x => x.name === r.f.name)) ? '<div class="small" style="color:#b45309">Already has a file with this name</div>' : ''}</td><td class="small" data-bks="${i}"></td></tr>`).join('')}</tbody></table>`,
    [{ label: 'Cancel' }, { label: 'Upload', cls: 'primary', run: async dd => {
      const btn = dd.querySelector('#dlgF .primary') || {}; btn.disabled = true; let ok = 0, skip = 0;
      for (const [i, r] of rows.entries()) {
        const id = dd.querySelector(`[data-bk="${i}"]`).value, cell = dd.querySelector(`[data-bks="${i}"]`);
        if (!id) { cell.textContent = 'skipped'; skip++; continue; }
        if (r.f.size > 15e6) { cell.textContent = '✗ over 15 MB'; continue; }
        try { const fid = 'ct-' + id + '-' + Date.now().toString(36) + i;
          const up = await putFile(CX.backend, fid, r.f, pr => { cell.textContent = Math.round(pr * 100) + '%'; });
          const fresh = await CX.backend.get('contracts/' + id); const docs = [...((fresh && fresh.docs) || []), { id: fid, name: r.f.name || 'contract.pdf', type: r.f.type || 'application/pdf', size: up.size, parts: up.parts, by: CX.me(), at: Date.now() }];
          await CX.backend.update('contracts/' + id, { docs }); cell.textContent = '✓ added'; ok++;
        } catch (e) { cell.textContent = '✗ ' + errText(e); }
      }
      toast(`${ok} file${ok === 1 ? '' : 's'} added to contracts${skip ? ` · ${skip} skipped` : ''}`); btn.disabled = false;
      const c = dd.querySelector('#dlgF .btn:not(.primary)'); if (c) c.textContent = 'Close'; btn.hidden = true;
      return false; } }]);
  return d;
}
function rowsHTML(rows) {
  return rows.map(c => { const is = issuesOf(c), ns = (c.siteIds || []).length, se = seasonOf(c);
    const dates = [se === 'year' ? `📅 ${sd(c.start)} – ${sd(c.end)}` : '', hasW(c) ? `❄️ ${sd(c.start)} – ${sd(c.end)}` : '', hasS(c) ? `☀️ ${sd(c.sStart)} – ${sd(c.sEnd)}` : ''].filter(Boolean).join('<br>');
    const terms = [c.trigger ? `Trigger ${esc(c.trigger)}` : '', c.fuel ? `Fuel ${c.fuel.pct}% over $${(+c.fuel.thr).toFixed(2)}` : '', c.holdback ? `Holdback ${c.holdback}%` : ''].filter(Boolean).join('<br>');
    return `<tr><td class="ctname"><button class="link" data-con="${c.id}" type="button"><b>${esc(c.name)}</b></button><div class="small muted">${esc(c.jobCode || 'No job code')}${c.po ? ' · PO ' + esc(c.po) : ''}</div>${cAddr(c) ? `<div class="small">📍 ${esc(cAddr(c))}</div>` : ''}</td>
    <td class="small nw" data-l="Type & billing">${esc(TYPES[c.type] || c.type)}${BILLED[c.billed] && BILLED[c.billed] !== TYPES[c.type] ? `<div class="muted">${esc(BILLED[c.billed])}</div>` : ''}</td>
    <td class="small nw" data-l="Season & dates">${dates || esc(SEASONS[se])}</td>
    <td class="ctmon" data-l="Monthly" style="text-align:right;white-space:nowrap">${+c.monthly ? money(c.monthly) : ""}</td><td class="small" data-l="Terms">${terms}</td>
    <td class="small" data-l="Sites">${ns ? ns + ' site' + (ns > 1 ? 's' : '') : '<span class="muted">no site</span>'}${(c.docs || []).length ? ` · 📎 ${c.docs.length}` : ''}</td>
    <td class="small ctnote" data-l="Notes" title="${esc(c.notes || '')}">${esc(c.notes || '')}</td>
    <td data-l="Needs">${is.length ? `<span class="tag amber" title="${esc(is.join('\n'))}">${is.length}</span>` : '<span class="tag green">OK</span>'}</td></tr>`; }).join('') || '<tr><td colspan="8" class="muted">None. Import the Job Tracker workbook, or add a contract.</td></tr>';
}
const wireRows = p => $$('[data-con]', p).forEach(b => b.onclick = () => editContract(C.list.find(c => c.id === b.dataset.con)));

/* ---------- Edit a contract ---------- */
function editContract(c) {
  const isNew = !c; c = c || { name: '', type: 'retainer', mode: 'visits', billed: 'start', svc: {}, siteIds: [], start: '2026-11-01', end: '2027-04-30', terms: 'Net 30' };
  const sites = Object.values(CX.sites()).sort((a, b) => a.name.localeCompare(b.name)), sel = new Set(c.siteIds || []);
  const sv = k => (c.svc || {})[k] || {}, docs = [...(c.docs || [])];
  const inp = (id, l, v, type = 'text', extra = '') => `<div><label class="f" for="${id}">${esc(l)}</label><input id="${id}" type="${type}" value="${esc(v ?? '')}" ${extra}></div>`;
  const d = CX.dialog(isNew ? 'New contract' : c.name, `${issuesOf(c).length && !isNew ? `<div class="banner warn small">Needs: ${esc(issuesOf(c).join(' · '))}</div>` : ''}
    <div class="two">${inp('ceN', 'Contract (customer – site)', c.name)}${inp('ceCu', 'Customer', c.customer)}</div>
    <div class="two">${inp('ceAd', 'Service address', c.addr, 'text', `placeholder="${esc(((c.siteIds || []).map(id => siteAddr(CX.sites()[id])).find(Boolean)) || 'Street, city')}" autocomplete="off"`)}${inp('ceBa', 'Billing address (if different)', c.billAddr, 'text', 'placeholder="Where invoices go" autocomplete="off"')}</div>
    <div class="cebox" style="border-left:3px solid var(--accent);padding:2px 0 4px 10px;margin:6px 0 10px"><div class="small"><b>🔗 Site in Dispatch &amp; Jobs</b></div><div id="ceLinked" style="margin:4px 0"></div>
      <input id="ceLf" type="search" placeholder="🔍 Link to a site (name, address or job code)" autocomplete="off" style="margin-top:4px"><div id="ceLr" style="display:grid;gap:4px;margin:4px 0"></div>
      <button type="button" class="btn sm" id="ceMkSite">＋ Add the service address as a new site</button> <span class="small muted">so crews can be sent there</span></div>
    <div class="two"><div><label class="f" for="ceT">Type</label><select id="ceT">${Object.entries(TYPES).map(([k, l]) => `<option value="${k}" ${c.type === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      <div><label class="f" for="ceB">Billed</label><select id="ceB">${Object.entries(BILLED).map(([k, l]) => `<option value="${k}" ${c.billed === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div></div>
    <label class="chk" id="ceDDw" style="margin:6px 0;${c.type === 'retainer' ? '' : 'display:none'}"><input type="checkbox" id="ceDD" ${c.drawDown ? 'checked' : ''} style="width:auto"> <b>Draw-down retainer</b> <span class="small muted">· services are credited against the monthly retainer at their rates; only what goes over is billed (ticked = included services; unticked = always extra, e.g. ice melt)</span></label>
    <div class="two">${inp('ceMo', 'Monthly rate ($, before GST)', c.monthly, 'number', 'step="0.01" inputmode="decimal"')}${inp('ceTr', 'Snowfall trigger (e.g. 4 cm)', c.trigger)}</div>
    <h3>Season and contract dates</h3><div class="two"><div><label class="f" for="ceSe">Season</label><select id="ceSe">${Object.entries(SEASONS).map(([k, l]) => `<option value="${k}" ${seasonOf(c) === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div><div></div></div>
    <div class="two" id="ceWd">${inp('ceS', 'Winter start', c.start, 'date')}${inp('ceE', 'Winter end', c.end, 'date')}</div>
    <div class="two" id="ceSd">${inp('ceSs', 'Summer start', c.sStart, 'date')}${inp('ceSE', 'Summer end', c.sEnd, 'date')}</div>
    <div id="ceWsv"><h3>❄️ Winter services</h3><p class="small muted">Included: covered by the monthly rate (up to the limit, if a retainer with limits). Extra: billed every time at the rate. Ice melt counts the crews’ bags at ${bagKg()} kg a bag.</p>
    <div class="tscroll"><table class="t"><thead><tr><th>Service</th><th>Included</th><th>Trigger</th><th>Limit</th><th>Per</th><th>Extra rate $</th><th>Unit</th></tr></thead><tbody>
    ${SERVICES.map(([k, l, unit]) => { const s = sv(k); return `<tr><td><b>${esc(l)}</b>${s.text ? `<div class="small muted">Workbook: ${esc(s.text)}</div>` : ''}</td><td style="text-align:center"><input type="checkbox" data-si="${k}" ${s.inc ? 'checked' : ''} style="width:auto"></td>
      <td><input data-st="${k}" value="${esc(s.trig || '')}" style="width:100px"></td><td><input data-sl="${k}" type="number" min="0" value="${esc(s.limit ?? '')}" style="width:70px"></td>
      <td><select data-sp="${k}" style="width:auto"><option value="month">Month</option><option value="season" ${s.per === 'season' ? 'selected' : ''}>Season</option></select></td>
      <td><input data-sr="${k}" type="number" step="0.01" min="0" value="${esc(s.rate ?? '')}" style="width:90px"></td><td class="small">${esc(unit)}</td></tr>`; }).join('')}</tbody></table></div></div>
    <div id="ceSsv"><h3>☀️ Summer services</h3><p class="small muted">What the contract includes and the prices quoted for anything extra. How often: e.g. weekly, every 2 weeks, 2 per season.</p>
    <div class="tscroll"><table class="t"><thead><tr><th>Service</th><th>Included</th><th>How often</th><th>Extra rate $</th><th>Per</th></tr></thead><tbody>
    ${SUMMER.map(([k, l]) => { const s = (c.sSvc || {})[k] || {}; return `<tr><td><b>${esc(l)}</b></td><td style="text-align:center"><input type="checkbox" data-ssi="${k}" ${s.inc ? 'checked' : ''} aria-label="${esc(l)} included"></td>
      <td><input data-ssf="${k}" value="${esc(s.freq || '')}" style="width:130px" aria-label="${esc(l)} how often"></td><td><input data-ssr="${k}" type="number" step="0.01" min="0" value="${esc(s.rate ?? '')}" style="width:90px" aria-label="${esc(l)} rate"></td>
      <td><input data-ssu="${k}" value="${esc(s.unit || '')}" placeholder="visit, hour, yd…" style="width:100px" aria-label="${esc(l)} per"></td></tr>`; }).join('')}</tbody></table></div>
    <label class="f" for="ceOth">Other prices quoted <span class="small muted">(anything not in the lists, one per line)</span></label><textarea id="ceOth" rows="2" placeholder="e.g. Snow hauling $185/hr; Bed mulch top-up $95/yd">${esc(c.otherPrices || '')}</textarea></div>
    <h3>📎 Contract documents</h3><p class="small muted" style="margin-top:0">The signed contract and any amendments. Anyone with Sales &amp; Invoicing can open them.</p><div id="ceDocs"></div>
    <label class="btn sm" style="cursor:pointer">📎 Add the contract (PDF or photo)<input type="file" id="ceDocF" accept="application/pdf,.pdf,image/*" multiple hidden></label> <span class="small muted" id="ceDocM"></span>
    <h3>Terms and invoicing</h3>
    <div class="two"><div><label class="f" for="ceF">Fuel surcharge</label><select id="ceF"><option value="">None</option>${['1.10', '1.20', '1.30'].map(t => `<option value="${t}" ${c.fuel && (+c.fuel.thr).toFixed(2) === t ? 'selected' : ''}>2.5% when the month’s diesel average is over $${t}/L</option>`).join('')}</select></div>
      ${inp('ceH', 'Holdback %', c.holdback, 'number', 'min="0" max="50" step="0.5"')}</div>
    <div class="two">${inp('cePo', 'Customer PO #', c.po)}${inp('ceTe', 'Payment terms', c.terms)}</div>
    <div class="two"><div><label class="f" for="ceI">Invoice style</label><select id="ceI"><option value="summary">Summary</option><option value="detailed" ${c.invStyle === 'detailed' ? 'selected' : ''}>Detailed (each visit listed)</option></select></div>${inp('ceA', 'Invoice attention / WCB #', c.attn)}</div>
    <div class="two">${inp('ceJ', 'Job code', c.jobCode)}${inp('ceR', 'Response time', c.response)}</div>
    <label class="f" for="ceNo">Notes &amp; comments <span class="small muted">(PO rules, holdback details, who to send invoices to…)</span></label><textarea id="ceNo" rows="3">${esc(c.notes || '')}</textarea>
    <h3>HL sites on this contract</h3><input id="ceSq" placeholder="Search sites" style="margin-bottom:6px"><div id="ceSites" style="max-height:200px;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:6px">${sites.map(s => `<label class="chk" style="display:flex" data-sn="${esc((s.name + ' ' + (s.jobCode || '')).toLowerCase())}"><input type="checkbox" data-site="${esc(s.id)}" ${sel.has(s.id) ? 'checked' : ''} style="width:auto"> ${esc(s.name)} <span class="small muted">${esc(s.jobCode || '')}</span></label>`).join('')}</div>
    ${c.src ? `<p class="small muted">From the Job Tracker workbook${c.srcDoc ? ' · contract: ' + esc(c.srcDoc) : ''}${c.dateStatus ? ' · ' + esc(c.dateStatus) : ''}</p>` : ''}`,
    [...(isNew ? [] : [{ label: 'Void', cls: 'danger', run: dd => voidContract(c, dd) }]), { label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async dd => {
      const name = $('#ceN').value.trim(); if (!name) return toast('Name the contract', 'bad');
      const svc = {}; for (const [k] of SERVICES) { const rate = $(`[data-sr="${k}"]`).value, lim = $(`[data-sl="${k}"]`).value, old = sv(k);
        svc[k] = { inc: $(`[data-si="${k}"]`).checked, trig: $(`[data-st="${k}"]`).value.trim(), limit: lim === '' ? null : +lim, per: $(`[data-sp="${k}"]`).value, rate: rate === '' ? null : +rate, ...(old.text ? { text: old.text } : {}) }; }
      const fv = $('#ceF').value, data = { drawDown: $('#ceT').value === 'retainer' && !!($('#ceDD') && $('#ceDD').checked), name, customer: $('#ceCu').value.trim(), addr: $('#ceAd').value.trim(), billAddr: $('#ceBa').value.trim(), type: $('#ceT').value, billed: $('#ceB').value, season: $('#ceSe').value, sStart: $('#ceSs').value, sEnd: $('#ceSE').value, otherPrices: $('#ceOth').value.trim(), docs: docs,
        sSvc: Object.fromEntries(SUMMER.map(([k]) => [k, { inc: $(`[data-ssi="${k}"]`).checked, freq: $(`[data-ssf="${k}"]`).value.trim(), rate: $(`[data-ssr="${k}"]`).value === '' ? null : +$(`[data-ssr="${k}"]`).value, unit: $(`[data-ssu="${k}"]`).value.trim() }])), monthly: $('#ceMo').value === '' ? null : +$('#ceMo').value, trigger: $('#ceTr').value.trim(),
        start: $('#ceS').value, end: $('#ceE').value, svc, fuel: fv ? { thr: +fv, pct: 2.5 } : null, holdback: +$('#ceH').value || 0, po: $('#cePo').value.trim(), terms: $('#ceTe').value.trim(), invStyle: $('#ceI').value, attn: $('#ceA').value.trim(),
        jobCode: $('#ceJ').value.trim(), response: $('#ceR').value.trim(), notes: $('#ceNo').value.trim(), siteIds: $$('[data-site]').filter(x => x.checked).map(x => x.dataset.site) };
      try { await CX.backend.set('contracts/' + (isNew ? slug(name) + '-' + Date.now().toString(36) : c.id), data, { merge: true }); dd.close(); toast('Saved'); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  d.classList.add('wide');
  const seas = () => { const v = $('#ceSe').value, w = v === 'winter' || v === 'both' || v === 'year', sm = v === 'summer' || v === 'both' || v === 'year';
    $('#ceWd').hidden = !(v === 'winter' || v === 'both' || v === 'year'); $('#ceSd').hidden = !(v === 'summer' || v === 'both'); $('#ceWsv').hidden = !w; $('#ceSsv').hidden = !sm;
    const lab = (id, t) => { const l = $(`label[for="${id}"]`); if (l) l.textContent = t; }; lab('ceS', v === 'year' ? 'Contract start' : 'Winter start'); lab('ceE', v === 'year' ? 'Contract end' : 'Winter end'); };
  $('#ceSe').onchange = seas; seas();
  // Contract documents: kept as private files (like the safety manual), listed on the contract and the customer's profile.
  const paintDocs = () => { $('#ceDocs').innerHTML = docs.length ? `<div class="wofiles">${docs.map((f, i) => `<span class="wofile"><button type="button" class="btn sm" data-cdo="${i}">📄 ${esc(f.name)} <span class="small muted">${esc(day(f.at))}</span></button><button type="button" class="btn sm danger" data-cdx="${i}">🗑 Delete</button></span>`).join('')}</div>` : '<p class="small muted" style="margin:0 0 6px">No documents yet.</p>';
    $$('[data-cdo]', d).forEach(b => b.onclick = () => openDoc(docs[+b.dataset.cdo], b));
    $$('[data-cdx]', d).forEach(b => twoTap(b, 'Tap again to delete', async () => { const f = docs.splice(+b.dataset.cdx, 1)[0]; await delFile(CX.backend, f.id, f.parts).catch(() => {}); if (!isNew) await CX.backend.update('contracts/' + c.id, { docs }).catch(() => {}); paintDocs(); })); };
  $('#ceDocF').onchange = async () => { const fs = [...$('#ceDocF').files]; $('#ceDocF').value = ''; const m = $('#ceDocM');
    for (const f of fs) { if (f.size > 15e6) { toast(f.name + ' is over 15 MB', 'bad'); continue; } const fid = 'ct-' + (c.id || 'new') + '-' + Date.now().toString(36);
      try { const up = await putFile(CX.backend, fid, f, pr => { m.textContent = `Uploading ${f.name}… ${Math.round(pr * 100)}%`; }); docs.push({ id: fid, name: f.name || 'contract.pdf', type: f.type || 'application/pdf', size: up.size, parts: up.parts, by: CX.me(), at: Date.now() }); } catch (e) { toast(errText(e), 'bad'); } }
    m.textContent = ''; if (!isNew) await CX.backend.update('contracts/' + c.id, { docs }).catch(e => toast(errText(e), 'bad')); paintDocs(); };
  paintDocs();
  // 🔗 Link the contract to a site in Dispatch & Jobs (ticks it in “HL sites on this contract”), or add its address as a new site.
  const lcs = x => String(x || '').toLowerCase(), boxOf = id => $(`[data-site="${CSS.escape(id)}"]`, d);
  const showLinked = () => { const ids = $$('[data-site]', d).filter(x => x.checked).map(x => x.dataset.site);
    // Linked: a green box per site (name · address · job code); not linked: an amber warning, since crews' tickets can't count toward it.
    const jc = $('#ceJ', d), cur = (jc && jc.value.trim().toUpperCase()) || '';
    $('#ceLinked', d).innerHTML = ids.length ? ids.map(id => { const st = CX.sites()[id]; if (!st) return `<div class="celnk bad">⚠ Linked site “${esc(id)}” isn’t in the Address Book any more <button type="button" class="link" data-unl="${esc(id)}">Unlink</button></div>`;
        const code = String(st.jobCode || '').toUpperCase(), diff = code && cur && code !== cur;
        return `<div class="celnk ok">✓ <b>Linked to Dispatch:</b> ${esc(st.name)}${siteAddr(st) ? ' · ' + esc(siteAddr(st)) : ''} · job code <b>${esc(code || 'none yet')}</b> · <button type="button" class="link small" data-unl="${esc(id)}" aria-label="Unlink ${esc(st.name)}">Unlink</button>
          ${diff ? `<div class="small" style="margin-top:3px">⚠ This contract says <b>${esc(cur)}</b>. <button type="button" class="link" data-usejc="${esc(code)}">Use ${esc(code)} from Dispatch</button></div>` : ''}
</div>`; }).join('')
      : '<div class="celnk warn">Not linked to Dispatch yet: crews’ field tickets won’t count toward this contract. Search below to link its site.</div>';
    $$('[data-unl]', d).forEach(b => b.onclick = () => { const x = boxOf(b.dataset.unl); if (x) x.checked = false; showLinked(); });
    $$('[data-usejc]', d).forEach(b => b.onclick = () => { if (jc) jc.value = b.dataset.usejc; showLinked(); toast('Job code set from Dispatch: ' + b.dataset.usejc + '. Save to keep it.'); });
    // Job code: filled in from the linked site when the contract has none.
    if (jc && !cur && ids.length) { const st = CX.sites()[ids[0]]; if (st && st.jobCode) { jc.value = String(st.jobCode).toUpperCase(); showLinked(); } } };
  // Linking a site sets the service address (and the job code, in showLinked) from Dispatch, saying what it replaced.
  const linkSite = id => { const x = boxOf(id); if (x) x.checked = true; const st = CX.sites()[id], ad = $('#ceAd', d), was = ad.value.trim(), now = st ? siteAddr(st) : '';
    if (now && was.toLowerCase() !== now.toLowerCase()) { ad.value = now; if (was) setTimeout(() => toast(`Service address set from Dispatch: ${now} (was ${was}). Save to keep it.`), 50); }
    const jc = $('#ceJ', d); if (st && st.jobCode && jc && jc.value.trim().toUpperCase() !== String(st.jobCode).toUpperCase()) { const old = jc.value.trim(); jc.value = String(st.jobCode).toUpperCase(); if (old) setTimeout(() => toast(`Job code set from Dispatch: ${jc.value} (was ${old}).`), 1200); }
    showLinked(); };
  $$('[data-site]', d).forEach(x => x.addEventListener('change', showLinked));
  if ($('#ceJ', d)) $('#ceJ', d).addEventListener('change', showLinked);
  $('#ceT', d).addEventListener('change', () => { $('#ceDDw', d).style.display = $('#ceT', d).value === 'retainer' ? '' : 'none'; });
  $('#ceLf', d).oninput = () => { const w = lcs($('#ceLf', d).value).split(/\s+/).filter(Boolean), r = $('#ceLr', d); if (!w.length) { r.innerHTML = ''; return; }
    const hits = sites.filter(st => w.every(t => lcs([st.name, st.owner, siteAddr(st), st.jobCode].join(' ')).includes(t))).slice(0, 8);
    r.innerHTML = hits.map(st => `<button type="button" class="btn sm" data-lnk="${esc(st.id)}" style="text-align:left;justify-content:flex-start"><b>${esc(st.name)}</b>&nbsp;<span class="small muted">${esc([st.owner, siteAddr(st), st.jobCode].filter(Boolean).join(' · '))}</span></button>`).join('') || '<div class="small muted">No site matches. Use “Add the service address as a new site”.</div>';
    $$('[data-lnk]', r).forEach(b => b.onclick = () => { linkSite(b.dataset.lnk); $('#ceLf', d).value = ''; r.innerHTML = ''; toast('Linked: ' + ((CX.sites()[b.dataset.lnk] || {}).name || '')); }); };
  $('#ceMkSite', d).onclick = async () => { const ad = $('#ceAd', d).value.trim(), nm = $('#ceN', d).value.trim(), cu = $('#ceCu', d).value.trim();
    if (!ad) return toast('Type the service address first', 'bad'); if (!nm) return toast('Name the contract first (it becomes the site name)', 'bad');
    const same = sites.find(st => lcs(siteAddr(st)).replace(/\W/g, '') === lcs(ad).replace(/\W/g, '')); if (same) { linkSite(same.id); return toast(`That address is already ${same.name}: linked it`); }
    let code = $('#ceJ', d).value.trim().toUpperCase(); if (!code || codeSite(code)) code = cu ? nextJobCode(cu) : '';
    let id = slug(nm) || 'site'; while (CX.sites()[id]) id += '-2';
    const ns = { name: nm, owner: cu, billTo: '', addresses: [ad], lat: null, lon: null, q: null, pinExact: false, jobCode: code, notes: 'Added from a contract' };
    try { await CX.backend.set('sites/' + id, ns); } catch (e) { return toast(errText(e), 'bad'); }
    CX.sites()[id] = { id, ...ns }; sites.push({ id, ...ns });
    $('#ceSites', d).insertAdjacentHTML('afterbegin', `<label class="chk" style="display:flex" data-sn="${esc((nm + ' ' + code).toLowerCase())}"><input type="checkbox" data-site="${esc(id)}" style="width:auto"> ${esc(nm)} <span class="small muted">${esc(code)}</span></label>`);
    boxOf(id).addEventListener('change', showLinked); if (code && !$('#ceJ', d).value.trim()) $('#ceJ', d).value = code; linkSite(id);
    toast(`New site ${nm}${code ? ' · ' + code : ''} added to Dispatch & Jobs → Addresses. Save the contract to keep the link.`); };
  showLinked();
  $('#ceSq').oninput = () => { const w = $('#ceSq').value.toLowerCase(); $$('[data-sn]').forEach(l => { l.hidden = w && !l.dataset.sn.includes(w); }); };
}

/* ---------- Month-end billing ---------- */
function meltKg(v) { const m = v.melt; if (!m || m.amt == null) return 0; const a = +m.amt || 0; return m.unit === 'bags' ? a * bagKg() : m.unit === 'bins' ? a * 3 * bagKg() : m.unit === 'bin' ? a / 100 * 3 * bagKg() : a; }
// On-call contracts also count quick jobs the dispatcher marked "on call". Ice melt counts on every visit except no-charge ones.
const jobOf = v => (CX.job && CX.job(v)) || { name: 'Visit', svcs: [], lines: [], bill: 'contract' };
function countsFor(c, vis) {
  const n = Object.fromEntries(SERVICES.map(([k]) => [k, 0])), oc = c.type === 'oncall';
  for (const id of c.siteIds || []) {
    n.plow += CX.count(id, 'plow', vis, oc); n.walk += CX.count(id, 'sidewalk', vis, oc); n.sand += CX.count(id, 'sanding', vis, oc);
    n.safety += vis.filter(v => v.siteId === id && v.status === 'done' && CX.isCheck(v, oc)).length;
    n.melt += vis.filter(v => v.siteId === id && v.status === 'done' && jobOf(v).bill !== 'nocharge').reduce((s, v) => s + meltKg(v), 0);
  }
  n.melt = Math.round(n.melt * 10) / 10;
  return n;
}
const activeIn = (c, mk) => { const [y, m] = mk.split('-').map(Number), a = new Date(y, m - 1, 1).getTime(), b = new Date(y, m, 1).getTime(); return (!c.start || ymdMs(c.start) < b) && (!c.end || ymdMs(c.end) >= a); };
// Quick jobs the dispatcher marked "Extra billing": one per job per site, each service at the contract's rate, on top of the monthly.
const XJ_SVC = { plow: 'plow', sidewalk: 'walk', sanding: 'sand', checks: 'safety' };
export function extraJobs(c, vis) {
  const seen = new Set();
  return vis.filter(v => v.status === 'done' && (c.siteIds || []).includes(v.siteId) && jobOf(v).bill === 'extra').filter(v => { const k = v.eventId + '|' + v.siteId; if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => a.startMs - b.startMs);
}
// part: 'contract' = the set monthly amount only (Contract billing, start or end of month);
//       'extras'   = what goes over, extra-billing and on-call jobs, ice melt (Month-end billing, its own invoice per property).
export function billOf(c, mk, n, seasonUsed, xj = [], part = '') {
  const adj = ((c.adj || {})[mk]) || {}, cnt = k => (adj[k] != null ? +adj[k] : n[k]) || 0, lines = [], flags = [];
  const monthly = part !== 'extras' && ['retainer', 'allin', 'misc'].includes(c.type) && activeIn(c, mk) ? +c.monthly || 0 : 0;
  let extras = 0;
  if (part !== 'contract') {
  if (c.type === 'retainer' && (c.drawDown || (DRAW_DOWN && c.mode === 'dollars'))) {
    let used = 0, plus = 0; const ret = activeIn(c, mk) ? +c.monthly || 0 : 0;   // included services draw down the retainer (even on the extras-only invoice); extras are billed on top
    for (const [k, l] of SERVICES) { const s = (c.svc || {})[k] || {}, q = cnt(k); if (!q) continue; if (s.rate == null) { if (s.text) flags.push(`${l}: ${q} to bill by hand (rate “${s.text}”)`); continue; }
      if (s.inc) used += q * s.rate; else plus += q * s.rate; lines.push(`${l} ${q}${k === 'melt' ? ' kg' : ''} × ${money(s.rate)}${s.inc ? '' : ' (extra)'}`); }
    extras = Math.max(0, used - ret) + plus; if (used) lines.push(`Used ${money(used)} of the ${money(ret)} retainer${used > ret ? ` · ${money(used - ret)} over` : ` · ${money(ret - used)} left (doesn’t carry over)`}`);
  } else {
    for (const [k, l] of SERVICES) {
      const s = (c.svc || {})[k] || {}, q = cnt(k); if (!q) continue;
      let bill = 0;
      if (c.type === 'oncall' || !s.inc) bill = q;
      else if (c.type === 'retainer' && s.limit != null) bill = s.per === 'season' ? Math.max(0, (seasonUsed[k] || 0) + q - s.limit) - Math.max(0, (seasonUsed[k] || 0) - s.limit) : Math.max(0, q - s.limit);
      if (!bill) continue;
      if (s.rate == null) { flags.push(`${l}: ${bill} to bill${s.text ? ` (rate “${s.text}”)` : ' (no rate set)'}`); continue; }
      extras += bill * s.rate; lines.push(`${l} ${bill}${k === 'melt' ? ' kg' : ''}${c.type === 'oncall' ? ' on call' : s.inc && s.limit != null ? ` over ${s.limit}/${s.per === 'season' ? 'season' : 'month'}` : ''} × ${money(s.rate)}`);
    }
  }
  for (const v of xj) { const j = jobOf(v), d = new Date(v.startMs).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' });
    for (const k of j.svcs) { if (k === 'melt') continue; const sk = XJ_SVC[k], sv = sk ? (c.svc || {})[sk] || {} : {};
      if (!sk || sv.rate == null) { flags.push(`Extra billing ${d} (${j.name}): ${k === 'other' ? 'other work' : (SVC_N[sk] || [])[1] || k}, price it by hand`); continue; }
      extras += +sv.rate; lines.push(`Extra billing ${d}: ${SVC_N[sk][1]} × ${money(sv.rate)}`); } }
  }
  const sub = r2(monthly + extras), avg = (C.cfg.fuelAvg || {})[mk], fuel = c.fuel && avg != null && +avg > +c.fuel.thr ? r2(sub * c.fuel.pct / 100) : 0;
  if (c.fuel && avg == null) flags.push('Enter this month’s diesel average for the fuel surcharge');
  // Holdback: billed at 100%, the customer pays less on their side. Shown as a note only, no math.
  const total = r2(sub + fuel), hold = 0;
  return { monthly, extras: r2(extras), lines, flags, fuel, hold, total, due: r2(total - hold), counts: Object.fromEntries(SERVICES.map(([k]) => [k, cnt(k)])) };
}
async function runBilling() {
  C.busy = true; CX.draw();
  try {
    const [y, m] = C.month.split('-').map(Number), a = new Date(y, m - 1, 1).getTime(), b = new Date(y, m, 1).getTime();
    const seasonStart = new Date(m >= 7 ? y : y - 1, 6, 1).getTime();   // season counts from July 1
    const all = (await CX.loadVisits(seasonStart, b)).filter(v => !v.daily && !v.incl), vis = all.filter(v => v.startMs >= a && v.startMs < b), before = all.filter(v => v.startMs < a);
    C.vis = vis; C.outMonth = C.month;
    C.out = C.list.filter(c => c.type === 'oncall' || activeIn(c, C.month)).map(c => { const n = countsFor(c, vis), su = countsFor(c, before), xj = extraJobs(c, vis); return { c, n, xj, b: billOf(c, C.month, n, su, xj, 'contract'), m: billOf(c, C.month, n, su, xj, 'extras') }; });
  } catch (e) { toast(errText(e), 'bad'); C.out = null; }
  C.busy = false; CX.draw();
}
function billingView(el) {
  const months = Array.from({ length: 8 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i + 1); return mKey(d); });
  const avg = (C.cfg.fuelAvg || {})[C.month];
  el.innerHTML = `<div class="row" style="gap:10px;flex-wrap:wrap;align-items:flex-end"><label>Month<select id="cbM" style="width:auto">${months.map(k => `<option value="${k}" ${k === C.month ? 'selected' : ''}>${esc(mName(k))}</option>`).join('')}</select></label>
      <label>Diesel average $/L (from this month’s fuel bills)<input id="cbF" type="number" step="0.001" min="0" value="${avg ?? ''}" style="width:130px"></label>
      <label>Ice melt bag (kg)<input id="cbK" type="number" step="0.01" value="${bagKg()}" style="width:90px"></label>
      <button class="btn go" id="cbGo" type="button">${C.out ? 'Recalculate' : 'Work out billing'}</button>${C.out ? '<button class="btn" id="cbCsv" type="button">Export for QuickBooks (CSV)</button><button class="btn" id="cbPrint" type="button">🖨 Contract billing sheet</button>' : ''}</div>
    <p class="small muted">Counts come from completed HL visits at each contract’s sites (drive lanes then the full plow count as one plow). Heavy plows and walks, slush runs and curb protection aren’t told apart in the field yet: enter them with “Adjust”.</p>
    <div id="cbOut">${C.busy ? '<p class="muted">Counting visits…</p>' : C.out ? outHTML() : '<p class="muted">Pick the month and tap <b>Work out billing</b>.</p>'}</div>`;
  $('#cbM').onchange = () => { C.month = $('#cbM').value; C.out = null; CX.draw(); };
  $('#cbF').onchange = async () => { const v = $('#cbF').value; try { await CX.backend.set('meta/billing', { fuelAvg: { ...(C.cfg.fuelAvg || {}), [C.month]: v === '' ? null : +v } }, { merge: true }); C.cfg.fuelAvg = { ...(C.cfg.fuelAvg || {}), [C.month]: v === '' ? null : +v }; if (C.out) runBilling(); } catch (e) { toast(errText(e), 'bad'); } };
  $('#cbK').onchange = async () => { const v = +$('#cbK').value; if (v > 0) { await CX.backend.set('meta/billing', { bagKg: v }, { merge: true }); C.cfg.bagKg = v; if (C.out) runBilling(); } };
  $('#cbGo').onclick = runBilling;
  if ($('#cbCsv')) $('#cbCsv').onclick = exportCsv;
  if ($('#cbPrint')) $('#cbPrint').onclick = printBillingRun;
  $$('[data-inv]', el).forEach(b => b.onclick = () => markInvoiced(b.dataset.inv));
  $$('[data-adj]', el).forEach(b => b.onclick = () => adjust(b.dataset.adj));
  $$('[data-con]', el).forEach(b => b.onclick = () => editContract(C.list.find(c => c.id === b.dataset.con)));
}
const conRows = () => (C.out || []).filter(x => x.b.monthly > 0);
function outHTML() {
  const groups = Object.keys(BILLED).map(g => [g, conRows().filter(x => x.c.billed === g || (!BILLED[x.c.billed] && g === 'start'))]).filter(([, r]) => r.length);
  const R = conRows(), tot = R.reduce((s, x) => s + x.b.total, 0), done = R.filter(x => (x.c.inv || {})[C.month]).length;
  return `<p><b>${R.length} contracts · ${money(tot)} before GST</b> · ${done} invoiced · ${R.filter(x => x.b.flags.length).length} need a look</p><p class="small muted">The set contract amounts only. Extras, overages, ice melt and on-call work go on their own invoice from <b>Month-end billing</b>.</p>` + groups.map(([g, rows]) => `<h3>${esc(BILLED[g])} (${rows.length})</h3>
    <div class="tscroll"><table class="t"><thead><tr><th>Contract</th><th>Done this month</th><th>Monthly</th><th>Month-end extras</th><th>Fuel</th><th>Total before GST</th><th>Holdback</th><th>Invoiced</th><th></th></tr></thead><tbody>
    ${rows.map(({ c, b, m }) => { const inv = (c.inv || {})[C.month], n = b.counts; return `<tr style="${b.flags.length && !inv ? 'background:var(--warn-bg)' : ''}"><td><button class="link" data-con="${c.id}" type="button"><b>${esc(c.name)}</b></button><div class="small muted">${esc(TYPES[c.type] || '')}${c.po ? ' · PO ' + esc(c.po) : ''}</div></td>
      <td class="small">${SERVICES.filter(([k]) => n[k]).map(([k, l]) => `${esc(l)} ${n[k]}${k === 'melt' ? ' kg' : ''}`).join(' · ') || '<span class="muted">nothing</span>'}</td><td>${money(b.monthly)}</td>
      <td class="small">${m && m.extras ? `<span class="muted">${money(m.extras)} on Month-end billing</span>` : ''}${b.flags.map(f => `<div style="color:#9a4a00">${esc(f)}</div>`).join('')}</td>
      <td>${b.fuel ? money(b.fuel) : ''}</td><td><b>${money(b.total)}</b></td><td class="small muted">${c.holdback ? `${c.holdback}% (bill 100%)` : ''}</td>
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
  const head = ['Contract', 'Customer', 'Job code', 'Customer PO', 'Billed', 'Month', 'Monthly rate', 'Extras', 'Extras detail', 'Fuel surcharge', 'Total before GST', 'Holdback % (note only)', 'Attention / WCB', 'Invoice style', 'Needs a look', 'Invoiced', 'QB #'];
  const rows = conRows().map(({ c, b }) => { const inv = (c.inv || {})[C.month]; return [c.name, c.customer, c.jobCode, c.po, BILLED[c.billed], C.month, b.monthly.toFixed(2), b.extras.toFixed(2), b.lines.join('; '), b.fuel.toFixed(2), b.total.toFixed(2), c.holdback ? c.holdback + '%' : '', c.attn, c.invStyle, b.flags.join('; '), inv ? 'Yes' : '', inv ? inv.qb : ''].map(q).join(','); });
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
function buildOneOffs(wb) {
  const rows = wb['One-Off Job Tracker'] || [], hi = rows.findIndex(r => r && r.some(c => /^\s*property\s*\/\s*site\s*$/i.test(String(c || ''))) && r.some(c => /^\s*job status\s*$/i.test(String(c || '')))); if (hi < 0) return [];
  const H = rows[hi].map(h => String(h || '').trim().toLowerCase()), col = n => H.findIndex(h => h.startsWith(n));
  const ci = { name: col('property'), type: col('job type'), desc: col('description'), terms: col('billing terms'), st: col('job status'), code: col('job code'), bill: col('billing status'), inv: col('invoice date'), notes: col('notes'), cr: col('date created') };
  const g = (r, k) => ci[k] < 0 || r[ci[k]] == null ? '' : r[ci[k]], str = v => String(v ?? '').replace(/\s+/g, ' ').trim();
  const sites = Object.values(CX.sites()), out = [], seen = {};
  for (const r of rows.slice(hi + 1)) {
    if (!r || !str(g(r, 'name'))) continue;
    const name = str(g(r, 'name')), desc = str(g(r, 'desc')), code = /^[A-Z]{2,4}-\d+$/i.test(str(g(r, 'code'))) ? str(g(r, 'code')).toUpperCase() : '';
    const site = code && sites.find(s => String(s.jobCode || '').toUpperCase() === code);
    let id = 'oo-' + slug(name + ' ' + desc).slice(0, 70); seen[id] = (seen[id] || 0) + 1; if (seen[id] > 1) id += '-' + seen[id];
    out.push({ id, name, jobType: str(g(r, 'type')), desc, terms: str(g(r, 'terms')), status: str(g(r, 'st')), jobCode: code, siteId: site ? site.id : '', bill: str(g(r, 'bill')),
      invDate: xDate(g(r, 'inv')), notes: str(g(r, 'notes')), created: xDate(g(r, 'cr')), src: 'tracker', at: Date.now() });
  }
  return out;
}
// Import the Job Tracker again: only NEW contracts and jobs are added. Nothing already in HL is changed (people keep working in HL).
// New items are listed with a tick box; ones that look like they may already be here (same site name) start unticked.
// Jobs that changed in the workbook since they came over are listed so they can be updated by hand if needed.
async function importTracker(file) {
  const wb = await readWorkbook(file), oos = buildOneOffs(wb); let list = [], cErr = null;
  try { list = buildContracts(wb); } catch (e) { cErr = e; }
  if (!oos.length && !list.length) throw cErr || new Error('no One-Off Job Tracker or Recurring Billing tab found');
  const nm = x => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const haveC = new Set(C.list.map(c => c.id)), haveCN = new Set(C.list.map(c => nm(c.name)));
  const haveO = new Map(O.list.map(o => [o.id, o])), haveON = new Set(O.list.map(o => nm(o.name)));
  const cNew = list.filter(c => !haveC.has(c.id) && !haveCN.has(nm(c.name)));
  const oNew = oos.filter(o => !haveO.has(o.id)), maybe = o => haveON.has(nm(o.name));
  const changed = oos.filter(o => haveO.has(o.id)).map(o => { const h = haveO.get(o.id), d = [];
    for (const [k, l] of [['status', 'Status'], ['bill', 'Billing'], ['terms', 'Terms'], ['jobCode', 'Job code'], ['notes', 'Notes']]) if ((o[k] || '') !== (h[k] || '') && o[k]) d.push(`${l}: <s>${esc(h[k] || '–')}</s> → <b>${esc(o[k])}</b>`);
    return d.length ? { o, d } : null; }).filter(Boolean);
  const row = (kind, x, on, note) => `<label class="impr"><input type="checkbox" data-imp="${kind}" value="${esc(x.id)}" ${on ? 'checked' : ''} style="width:auto"><span><b>${esc(x.name)}</b>${x.desc ? ` <span class="muted">· ${esc(x.desc.slice(0, 80))}</span>` : ''}${x.status ? ` <span class="tag" style="margin-left:0">${esc(x.status)}</span>` : ''}${note ? ` <span class="tag amber" style="margin-left:0">${note}</span>` : ''}</span></label>`;
  const d = CX.dialog('Import Job Tracker: new items only', `<p class="small muted" style="margin-top:0">Only items that aren’t in HL yet are added. Nothing already here is changed.</p>
    <h3 style="margin:10px 0 4px">New jobs (${oNew.length})</h3>${oNew.length ? `<div class="implist">${oNew.map(o => row('o', o, !maybe(o), maybe(o) ? 'Same site name already here: check it isn’t a copy' : '')).join('')}</div>` : '<p class="small muted">No new jobs.</p>'}
    <h3 style="margin:10px 0 4px">New contracts (${cNew.length})</h3>${cNew.length ? `<div class="implist">${cNew.map(c => row('c', c, true)).join('')}</div>` : '<p class="small muted">No new contracts.</p>'}
    ${changed.length ? `<details style="margin-top:10px"><summary><b>${changed.length} job${changed.length === 1 ? '' : 's'} changed in the workbook</b> <span class="small muted">· not imported: update them in HL if the workbook is right</span></summary>
      <div class="implist">${changed.map(({ o, d }) => `<div class="impr"><span><button class="link" type="button" data-impo="${esc(o.id)}"><b>${esc(o.name)}</b></button> <span class="muted small">${esc((o.desc || '').slice(0, 60))}</span><div class="small">${d.join(' · ')}</div></span></div>`).join('')}</div></details>` : ''}`,
    [{ label: 'Cancel' }, { label: 'Add the ticked items', cls: 'primary', run: async dd => {
      const ids = k => new Set($$(`[data-imp="${k}"]`, dd).filter(x => x.checked).map(x => x.value));
      const oi = ids('o'), ci = ids('c'), addO = oNew.filter(o => oi.has(o.id)), addC = cNew.filter(c => ci.has(c.id));
      if (!addO.length && !addC.length) return toast('Nothing ticked', 'bad');
      try { await CX.backend.batch([...addC.map(({ id, ...data }) => ({ op: 'set', path: 'contracts/' + id, data })), ...addO.map(({ id, ...data }) => ({ op: 'set', path: 'oneoffs/' + id, data }))]);
        dd.close(); toast(`Added ${addO.length} job${addO.length === 1 ? '' : 's'} and ${addC.length} contract${addC.length === 1 ? '' : 's'}`); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  $$('[data-impo]', d).forEach(b => b.onclick = () => { const o = O.list.find(x => x.id === b.dataset.impo); if (o) editOneOff(o); });
}

// For customer profiles (clients.js)
export const CI = { goEst: () => { C.view = 'est'; CX.draw(); }, poNeed: () => null, contracts: () => C.list, jobs: () => O.list, readWorkbook, xDate, TYPES, SEASONS, seasonOf: c => seasonOf(c), openDoc: (f, b) => openDoc(f, b),
  openContract: id => { const c = C.list.find(x => x.id === id); if (c) editContract(c); }, openJob: id => { const o = O.list.find(x => x.id === id); if (o) editOneOff(o); } };

export async function openDoc(f, btn) { if (!f) return; if (btn) btn.disabled = true; try { const u = await fileURL(CX.backend, f.id); openFile(u, f.name || 'File'); } catch (e) { toast(errText(e), 'bad'); } if (btn) btn.disabled = false; }
/* ---------- Tidy contract names: PO numbers, "new PO each time", holdbacks and other remarks typed into the name go to the PO field / notes ---------- */
function tidyOf(c) {
  let name = String(c.name || ''), po = c.po || '', notes = [], hold = c.holdback || 0;
  const hm = name.match(/(\d+(?:\.\d+)?)\s*%\s*hold\s*-?\s*back/i); if (hm && !hold) hold = +hm[1];
  const PO = /\bP\.?O\.?(?![A-Za-z])\s*(?:#|no\.?|number)?\s*:?\s*([A-Z0-9][\w-]{2,})/i;
  name = name.replace(/\(([^)]*)\)/g, (m, t) => { const pm = t.match(PO); if (pm && !/new\s+PO/i.test(t)) { if (!po) po = pm[1]; t = t.replace(PO, '').trim(); } if (t) notes.push(t.trim()); return ' '; });
  name = name.replace(/\s*[-–,]?\s*\bnew\s+PO\b.*$/i, m => { notes.push(m.replace(/^[\s,–-]+/, '').trim()); return ''; });
  name = name.replace(/\s*[-–,]?\s*\b(\d+(?:\.\d+)?)\s*%\s*hold\s*back\b.*$|\s*[-–,]?\s*\bhold\s*back\b.*$/i, m => { const p = m.match(/(\d+(?:\.\d+)?)\s*%/); if (p && !hold) hold = +p[1]; notes.push(m.replace(/^[\s,–-]+/, '').trim()); return ''; });
  name = name.replace(new RegExp('\\s*[-–,]?\\s*' + PO.source, 'i'), (m, n) => { if (!po) po = n; else if (po !== n) notes.push('PO ' + n); return ''; });
  name = name.replace(/\s{2,}/g, ' ').replace(/[\s,–-]+$/, '').trim();
  const add = notes.filter(Boolean);
  if (name === c.name && po === (c.po || '') && hold === (c.holdback || 0) && !add.length) return null;
  return { name, po, holdback: hold, notes: [c.notes, ...add.map(x => 'From the name: ' + x)].filter(Boolean).join('\n'), add };
}
const tidyList = () => C.list.map(c => ({ c, t: tidyOf(c) })).filter(x => x.t);
function tidyNames(after) {
  const L = tidyList();
  const d = CX.dialog('🧹 Tidy contract names', `<p class="small muted" style="margin-top:0">These names have a PO number, holdback or a note typed into them. Each one is moved to the PO field, the holdback field or the notes, so the name is just the customer and site. Untick any you want to leave.</p>
    <div class="tscroll"><table class="t"><thead><tr><th></th><th>Name now</th><th>New name</th><th>PO</th><th>Holdback</th><th>Added to notes</th></tr></thead><tbody>${L.map(({ c, t }) => `<tr><td><input type="checkbox" data-tdy="${c.id}" checked aria-label="Tidy ${esc(c.name)}"></td><td class="small">${esc(c.name)}</td><td><b>${esc(t.name)}</b></td><td class="small">${esc(t.po || '')}${t.po !== (c.po || '') ? ' <span class="tag green">new</span>' : ''}</td><td class="small">${t.holdback ? t.holdback + '%' : ''}</td><td class="small">${esc(t.add.join(' · '))}</td></tr>`).join('')}</tbody></table></div>`,
    [{ label: 'Cancel' }, { label: 'Tidy ticked', cls: 'primary', run: async dd => { let n = 0;
      try { for (const { c, t } of L) { if (!$(`[data-tdy="${c.id}"]`, dd).checked) continue; await CX.backend.update('contracts/' + c.id, { name: t.name, po: t.po, holdback: t.holdback, notes: t.notes, tidy: { at: Date.now(), by: CX.me(), was: { name: c.name, po: c.po || '', holdback: c.holdback || 0, notes: c.notes || '' } } }); n++; }
        dd.close(); toast(`Tidied ${n} contract${n === 1 ? '' : 's'}`); after(); } catch (e) { toast(errText(e), 'bad'); } } }]);
  d.classList.add('wide');
}

/* ---------- Invoicing checklist (printed on legal, landscape) ----------
   One line per contract, in sections: Beginning of month first, then End of month, On call, Miscellaneous.
   What's included in the monthly rate and the extra rates are each one short line; a box to tick, Invoice # and initials to write in. */
export function printInvoicing(list, what) {
  const order = ['start', 'end', 'oncall', 'misc'];
  const groups = order.map(k => [BILLED[k], list.filter(c => (BILLED[c.billed] ? c.billed : 'start') === k)]).filter(g => g[1].length);
  const mon = new Date().toLocaleDateString('en-CA', { month: 'long', year: 'numeric' });
  const short = { plow: 'Plow', plowH: 'Heavy plow', walk: 'Walks', walkH: 'Heavy walks', sand: 'Sand', melt: 'Ice melt', slush: 'Slush run', safety: 'Site check', curb: 'Curb prot.' };
  const unitS = u => u === 'per kg' ? '/kg' : u === 'once' ? ' once' : '/visit';
  const incl = c => SERVICES.filter(([k]) => ((c.svc || {})[k] || {}).inc).map(([k]) => { const s = c.svc[k]; return short[k] + (s.limit ? ` (${s.limit}/${s.per === 'season' ? 'season' : 'mo'})` : ''); }).join(', ');
  const extra = c => SERVICES.filter(([k]) => ((c.svc || {})[k] || {}).rate != null).map(([k, , u]) => `${short[k]} $${(+c.svc[k].rate).toFixed(2)}${unitS(u)}`).join(' · ');
  const logo = new URL('logo.png', location.href).href;
  const sec = ([l, L]) => { const tot = L.reduce((a, c) => a + (+c.monthly || 0), 0);
    return `<section><h2><span>${esc(l)}</span><span>${L.length} contract${L.length === 1 ? '' : 's'}${tot ? ' · ' + money(tot) + ' monthly' : ''}</span></h2><table><colgroup><col class="c-ck"><col class="c-nm"><col class="c-mo"><col class="c-in"><col class="c-ex"><col class="c-tf"><col class="c-nt"><col class="c-iv"><col class="c-ii"></colgroup>
      <thead><tr><th></th><th>Customer / site</th><th class="n">Monthly</th><th>Included in monthly</th><th>Extra rates</th><th>Trigger · fuel</th><th>Notes</th><th>Invoice #</th><th>Init.</th></tr></thead><tbody>
      ${L.sort((a, b) => a.name.localeCompare(b.name)).map(c => `<tr><td class="ck"><span class="box"></span></td><td><b>${esc(c.name)}</b><div class="m">${esc([c.jobCode, c.po ? 'PO ' + c.po : '', c.holdback ? c.holdback + '% holdback (bill 100%)' : ''].filter(Boolean).join(' · '))}</div></td>
        <td class="n">${+c.monthly ? money(c.monthly) : '—'}</td><td>${esc(incl(c)) || '<span class="m">—</span>'}</td><td>${esc(extra(c)) || '<span class="m">—</span>'}</td>
        <td>${esc([c.trigger, c.fuel ? `fuel ${c.fuel.pct}% > $${(+c.fuel.thr).toFixed(2)}` : ''].filter(Boolean).join(' · '))}</td><td class="nt">${esc(c.notes || '')}</td><td class="wr"></td><td class="wr"></td></tr>`).join('')}</tbody></table></section>`; };
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Invoicing checklist ${esc(mon)}</title><style>
    @page { size: legal landscape; margin: 0.45in 0.5in } * { box-sizing: border-box } body { font: 10px/1.35 "Segoe UI", -apple-system, Arial, sans-serif; color: #1a1a1a; margin: 0 }
    header { display: flex; align-items: center; gap: 14px; border-bottom: 2.5px solid #1f3b2d; padding-bottom: 8px; margin-bottom: 10px } header img { height: 44px }
    header .t { flex: 1 } header h1 { font-size: 17px; margin: 0; color: #1f3b2d; letter-spacing: .2px } header .s { color: #555; font-size: 10px; margin-top: 2px }
    header .sig { font-size: 10px; color: #333; text-align: right; line-height: 2 } header .sig span { display: inline-block; width: 150px; border-bottom: 1px solid #555; margin-left: 4px }
    section { margin-bottom: 12px } h2 { display: flex; justify-content: space-between; font-size: 11.5px; margin: 0; padding: 5px 8px; background: #1f3b2d; color: #fff; border-radius: 4px 4px 0 0 } h2 span:last-child { font-weight: 400 }
    table { width: 100%; border-collapse: collapse; table-layout: fixed } thead { display: table-header-group } tr { page-break-inside: avoid }
    th { background: #eef3ef; color: #1f3b2d; font-size: 9px; text-transform: uppercase; letter-spacing: .3px; text-align: left; padding: 4px 6px; border-bottom: 1.5px solid #1f3b2d }
    td { padding: 5px 6px; border-bottom: 1px solid #d5dcd6; vertical-align: top } tbody tr:nth-child(even) td { background: #fafcfa } .n { text-align: right; white-space: nowrap } .m { color: #666; font-size: 9px }
    .ck { text-align: center } .box { display: inline-block; width: 12px; height: 12px; border: 1.4px solid #333; border-radius: 2px; margin-top: 1px } .wr { border-left: 1px dotted #bbb } .nt { color: #333 }
    col.c-ck { width: 26px } col.c-nm { width: 19% } col.c-mo { width: 7% } col.c-in { width: 17% } col.c-ex { width: 19% } col.c-tf { width: 9% } col.c-nt { width: auto } col.c-iv { width: 8% } col.c-ii { width: 4% }
    .bar { margin-bottom: 10px } .bar button { font: inherit; font-size: 12px; padding: 7px 16px; border-radius: 8px; border: 0; background: #1f5fa8; color: #fff; font-weight: 700; cursor: pointer } @media print { .bar { display: none } }</style></head><body>
    <div class="bar"><button onclick="print()">🖨 Print / Save as PDF (legal, landscape)</button></div>
    <header><img src="${esc(logo)}" alt="Heninger Landscaping"><div class="t"><h1>Invoicing checklist · ${esc(mon)}</h1><div class="s">Heninger Landscaping · ${esc(what)} · ${list.length} contracts · printed ${esc(new Date().toLocaleDateString('en-CA', { dateStyle: 'medium' }))}</div></div>
      <div class="sig">Invoiced by<span></span><br>Checked by<span></span></div></header>
    ${groups.map(sec).join('')}</body></html>`;
  const w = docWin(); if (!w) return toast('Allow pop-ups for this page to print', 'bad');
  w.document.open(); w.document.write(html); w.document.close();
}

/* ---------- Month-end billing: every job by site, what goes over the retainers, ice melt, on-call and extra-billing jobs, and what to clean up ---------- */
const BILL_TAG = { contract: ['Contract', 'green'], oncallc: ['On call contract', 'blue'], extra: ['Extra billing', 'amber'], nocharge: ['No charge', ''], none: ['On call · no contract', 'red'] };
function mendData() {
  const sites = CX.sites(), conOf = id => C.out.filter(x => (x.c.siteIds || []).includes(id)).map(x => x.c), vis = (C.vis || []).filter(v => v.status === 'done');
  const by = {}; vis.forEach(v => (by[v.siteId] = by[v.siteId] || []).push(v));
  const rows = Object.entries(by).map(([id, vs]) => { const cs = conOf(id), c = cs[0];
    const jobs = []; vs.sort((a, b) => a.startMs - b.startMs).forEach(v => { const j = jobOf(v), k = v.eventId + '|' + (v.routeId || ''); let x = jobs.find(y => y.k === k);
      if (!x) jobs.push(x = { k, v, j, kg: 0, bill: j.bill === 'contract' && c && c.type === 'oncall' ? 'oncallc' : j.bill === 'none' && c && c.type === 'oncall' ? 'oncallc' : j.bill }); x.kg += meltKg(v); });
    return { id, s: sites[id] || { name: 'Unknown site' }, c, cs, jobs, kg: Math.round(jobs.filter(x => x.bill !== 'nocharge').reduce((a, x) => a + x.kg, 0) * 10) / 10 }; })
    .sort((a, b) => String(a.s.name).localeCompare(String(b.s.name)));
  return { rows, by, inv: C.out.filter(x => x.m.extras > 0 || x.m.flags.some(f => !/diesel/i.test(f))), noCon: rows.filter(r => !r.c),
    clean: C.out.filter(x => (x.c.siteIds || []).some(id => by[id])).map(x => ({ c: x.c, why: [...issuesOf(x.c), ...x.m.flags.filter(f => !/diesel/i.test(f))] })).filter(x => x.why.length) };
}
function mendView(el) {
  const months = Array.from({ length: 8 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i + 1); return mKey(d); });
  const ready = C.out && C.vis && C.outMonth === C.month;
  el.innerHTML = `<div class="row" style="gap:10px;flex-wrap:wrap;align-items:flex-end"><label>Month<select id="meM" style="width:auto">${months.map(k => `<option value="${k}" ${k === C.month ? 'selected' : ''}>${esc(mName(k))}</option>`).join('')}</select></label>
    <button class="btn go" id="meGo" type="button">${ready ? 'Recalculate' : 'Work it out'}</button>${ready ? '<button class="btn" id="meCsv" type="button">Export every job (CSV)</button>' : ''}</div>
    <p class="small muted" style="margin:6px 0 10px">Everything the crews finished this month, site by site, with how each job is billed. Quick jobs follow the billing the dispatcher picked. Monthly contract totals are on <b>Contract billing</b>.</p>
    <div id="meOut">${C.busy ? '<p class="muted">Counting visits…</p>' : ready ? mendHTML() : '<p class="muted">Pick the month and tap <b>Work it out</b>.</p>'}</div>`;
  $('#meM').onchange = () => { C.month = $('#meM').value; C.out = null; CX.draw(); };
  $('#meGo').onclick = runBilling;
  if ($('#meCsv')) $('#meCsv').onclick = mendCsv;
  $$('[data-con]', el).forEach(b => b.onclick = () => editContract(C.list.find(c => c.id === b.dataset.con)));
  $$('[data-meall]', el).forEach(b => b.onclick = () => { const open = b.dataset.meall === '1'; $$('details.mesite', el).forEach(d => d.open = open); });
  const vAt = ids => (C.vis || []).filter(v => v.status === 'done' && ids.includes(v.siteId)).sort((a, b) => a.startMs - b.startMs);
  $$('[data-metk]', el).forEach(b => b.onclick = () => { const c = C.list.find(x => x.id === b.dataset.metk); if (c && CX.openTickets) CX.openTickets(vAt(c.siteIds || []), `${c.name} · ${mName(C.month)}`); });
  $$('[data-metks]', el).forEach(b => b.onclick = () => { const st = CX.sites()[b.dataset.metks]; if (CX.openTickets) CX.openTickets(vAt([b.dataset.metks]), `${(st || {}).name || 'Site'} · ${mName(C.month)}`); });
  $$('[data-mexi]', el).forEach(b => b.onclick = () => { const x = C.out.find(y => y.c.id === b.dataset.mexi); if (!x) return;
    CX.dialog(`Month-end invoice: ${x.c.name}`, `<p>${esc(mName(C.month))} · ${money(x.m.total)} before GST${x.m.hold ? ` (holdback ${money(x.m.hold)})` : ''}</p><label class="f" for="mxQ">QuickBooks invoice #</label><input id="mxQ">`,
      [{ label: 'Cancel' }, { label: 'Mark invoiced', cls: 'primary', run: async d => { try { await CX.backend.update('contracts/' + x.c.id, { xinv: { ...(x.c.xinv || {}), [C.month]: { qb: $('#mxQ').value.trim(), at: Date.now(), by: CX.me(), total: x.m.total } } }); d.close(); toast('Marked invoiced'); } catch (e) { toast(errText(e), 'bad'); } } }]); });
}
const dd = ms => new Date(ms).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' });
function mendHTML() {
  const D = mendData(), xjobs = D.rows.flatMap(r => r.jobs.filter(j => ['extra', 'none', 'oncallc'].includes(j.bill)).map(j => ({ r, j })));
  const melt = D.rows.filter(r => r.kg), kgT = Math.round(melt.reduce((a, r) => a + r.kg, 0) * 10) / 10, invT = D.inv.reduce((a, x) => a + x.m.total, 0), invDone = D.inv.filter(x => (x.c.xinv || {})[C.month]).length;
  const conLink = c => c ? `<button class="link small" type="button" data-con="${c.id}">${esc(c.name)}</button>` : '<span class="tag red">No contract</span>';
  const tag = b => { const t = BILL_TAG[b] || [b, '']; return `<span class="tag ${t[1]}">${esc(t[0])}</span>`; };
  const meltCell = r => { const m = r.c && (r.c.svc || {}).melt; return !r.c ? 'price by hand' : !m ? '<span style="color:#9a4a00">no ice melt rate on the contract</span>' : m.inc && m.limit == null && r.c.type !== 'oncall' ? 'included' : m.rate != null ? `${money(m.rate)}/kg${m.inc && m.limit != null ? ` <span class="muted">(${m.limit} kg included)</span>` : ''}` : esc(m.text || 'no rate'); };
  const siteNames = c => (c.siteIds || []).map(id => (CX.sites()[id] || {}).name).filter(Boolean).join(', ');
  return `<div class="sdtiles" style="margin-bottom:10px"><div class="sdtile ${D.inv.length > invDone ? 'amber' : 'green'}"><b>${money(invT)}</b><span>${D.inv.length} propert${D.inv.length === 1 ? 'y' : 'ies'} to invoice · ${invDone} done</span></div><div class="sdtile blue"><b>${D.rows.length}</b><span>Sites with work</span></div><div class="sdtile"><b>${kgT} kg</b><span>Ice melt at ${melt.length} sites</span></div><div class="sdtile ${xjobs.length ? 'amber' : ''}"><b>${xjobs.length}</b><span>On-call & extra-billing jobs</span></div><div class="sdtile ${D.noCon.length + D.clean.length ? 'red' : ''}"><b>${D.noCon.length + D.clean.length}</b><span>To clean up</span></div></div>
  <div class="card"><h3 style="margin-top:0">Month-end invoices, by property</h3><p class="small muted" style="margin-top:0">One invoice per property for what goes over the contract, extra-billing and on-call jobs, and ice melt. Open the field tickets to match each line.</p>
    ${D.inv.length ? `<div class="tscroll"><table class="t"><thead><tr><th>Property</th><th>What to bill</th><th class="n">Fuel</th><th class="n">Total before GST</th><th>Invoiced</th><th></th></tr></thead><tbody>${D.inv.sort((a, b) => a.c.name.localeCompare(b.c.name)).map(({ c, m }) => { const iv = (c.xinv || {})[C.month];
      return `<tr style="${m.flags.some(f => !/diesel/i.test(f)) && !iv ? 'background:var(--warn-bg)' : ''}"><td>${conLink(c)}<div class="small muted">${esc(siteNames(c))}${c.jobCode ? ' · ' + esc(c.jobCode) : ''}${c.po ? ' · PO ' + esc(c.po) : ''}${c.holdback ? ` · ${c.holdback}% holdback (bill 100%)` : ''}</div></td>
        <td class="small">${m.lines.map(l => `<div>${esc(l)}</div>`).join('')}${m.flags.map(f => `<div style="color:#9a4a00">⚠ ${esc(f)}</div>`).join('')}</td><td class="n">${m.fuel ? money(m.fuel) : ''}</td>
        <td class="n"><b>${money(m.total)}</b>${m.hold ? `<div class="small muted">holdback ${money(m.hold)} · due ${money(m.due)}</div>` : ''}</td><td class="small">${iv ? `✓ ${esc(iv.qb || '')}<div class="muted">${esc(day(iv.at))}</div>` : ''}</td>
        <td style="white-space:nowrap"><button class="btn sm" type="button" data-metk="${c.id}">🧾 Field tickets</button> ${iv ? '' : `<button class="btn sm primary" type="button" data-mexi="${c.id}">Invoiced</button>`}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="muted" style="margin:0">Nothing to bill on top of the contracts this month.</p>'}
    ${D.noCon.length ? `<p style="margin-bottom:4px"><b>Work at sites with no contract: price by hand</b></p><div class="tscroll"><table class="t"><tbody>${D.noCon.map(r => `<tr><td><b>${esc(r.s.name)}</b>${r.s.jobCode ? ` <span class="small muted">${esc(r.s.jobCode)}</span>` : ''}</td><td class="small">${r.jobs.map(j => `${esc(dd(j.v.startMs))}: ${esc(j.j.lines.join(', '))}`).join('<br>')}${r.kg ? `<br>${r.kg} kg ice melt` : ''}</td><td style="white-space:nowrap"><button class="btn sm" type="button" data-metks="${r.id}">🧾 Field tickets</button></td></tr>`).join('')}</tbody></table></div>` : ''}</div>
  <div class="card"><h3 style="margin-top:0">Ice melt · ${kgT} kg</h3>${melt.length ? `<div class="tscroll"><table class="t"><thead><tr><th>Site</th><th>Contract</th><th class="n">Kg</th><th>Rate</th></tr></thead><tbody>${melt.map(r => `<tr><td><b>${esc(r.s.name)}</b>${r.s.jobCode ? ` <span class="small muted">${esc(r.s.jobCode)}</span>` : ''}</td><td>${conLink(r.c)}</td><td class="n">${r.kg}</td><td class="small">${meltCell(r)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted" style="margin:0">No ice melt logged.</p>'}</div>
  <div class="card"><h3 style="margin-top:0">On-call & extra-billing jobs</h3>${xjobs.length ? `<div class="tscroll"><table class="t"><thead><tr><th>Date</th><th>Site</th><th>Job</th><th>Done</th><th>Billing</th><th>Contract</th></tr></thead><tbody>${xjobs.map(({ r, j }) => `<tr><td style="white-space:nowrap">${esc(dd(j.v.startMs))}</td><td><b>${esc(r.s.name)}</b></td><td class="small">${esc(j.j.name)}</td><td class="small">${esc(j.j.lines.join(', '))}${j.kg ? ` · ${Math.round(j.kg * 10) / 10} kg melt` : ''}</td><td>${tag(j.bill)}</td><td>${conLink(r.c)}</td></tr>`).join('')}</tbody></table></div><p class="small muted" style="margin:6px 0 0">Extra-billing and on-call jobs on a contract are priced at its rates and go on that property’s month-end invoice. On-call jobs with no contract are priced by hand.</p>` : '<p class="muted" style="margin:0">None this month.</p>'}</div>
  ${D.noCon.length || D.clean.length ? `<div class="card"><h3 style="margin-top:0">To clean up</h3><p class="small muted" style="margin-top:0">Fix these and the tallies above fill in on their own.</p>
    ${D.noCon.length ? `<p><b>Work at sites with no contract (${D.noCon.length})</b></p><ul class="tclist">${D.noCon.map(r => `<li>${esc(r.s.name)}${r.s.jobCode ? ` · ${esc(r.s.jobCode)}` : ''} · ${r.jobs.length} job${r.jobs.length > 1 ? 's' : ''}</li>`).join('')}</ul>` : ''}
    ${D.clean.length ? `<p><b>Contracts that need fixing (${D.clean.length})</b></p><ul class="tclist">${D.clean.map(x => `<li>${conLink(x.c)}: ${esc(x.why.join(' · '))}</li>`).join('')}</ul>` : ''}</div>` : ''}
  <div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><h3 style="margin:0">Every job, by site</h3><div class="row" style="gap:6px"><button class="btn sm" type="button" data-meall="1">Open all</button><button class="btn sm" type="button" data-meall="0">Close all</button></div></div>
    ${D.rows.map(r => `<details class="mesite"><summary><b>${esc(r.s.name)}</b>${r.s.jobCode ? ` <span class="small muted">${esc(r.s.jobCode)}</span>` : ''} · ${r.jobs.length} job${r.jobs.length > 1 ? 's' : ''}${r.kg ? ` · ${r.kg} kg melt` : ''} · ${r.c ? esc(r.c.name) : '<span class="tag red">No contract</span>'}${r.jobs.some(j => j.bill !== 'contract') ? ' ' + [...new Set(r.jobs.filter(j => j.bill !== 'contract').map(j => j.bill))].map(tag).join(' ') : ''}</summary>
      <table class="t"><tbody>${r.jobs.map(j => `<tr><td style="white-space:nowrap">${esc(dd(j.v.startMs))}</td><td class="small">${esc(j.j.name)}</td><td class="small">${esc(j.j.lines.join(', '))}${j.kg ? ` · ${Math.round(j.kg * 10) / 10} kg melt` : ''}</td><td>${tag(j.bill)}</td></tr>`).join('')}</tbody></table></details>`).join('') || '<p class="muted">No completed visits this month.</p>'}</div>`;
}
function mendCsv() {
  const D = mendData(), q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Date', 'Site', 'Job code', 'Contract', 'Job', 'Services', 'Ice melt kg', 'Billing']].concat(D.rows.flatMap(r => r.jobs.map(j => [new Date(j.v.startMs).toLocaleDateString('en-CA'), r.s.name, r.s.jobCode || '', r.c ? r.c.name : 'No contract', j.j.name, j.j.lines.join(', '), j.kg ? Math.round(j.kg * 10) / 10 : '', (BILL_TAG[j.bill] || [j.bill])[0]])));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' })); a.download = `Month-end billing ${C.month}.csv`; a.click();
}

/* ---------- Reports for invoicing: the Reports Centre reports Dianna uses at month end, set to the month picked here ---------- */
const BILL_REPS = ['summary', 'billing', 'site', 'tickets', 'photos'];
function repView(el) {
  const months = Array.from({ length: 8 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i + 1); return mKey(d); });
  const R = (CX.reportTypes ? CX.reportTypes() : []).filter(r => BILL_REPS.includes(r[0])).sort((a, b) => BILL_REPS.indexOf(a[0]) - BILL_REPS.indexOf(b[0]));
  el.innerHTML = `<div class="row" style="gap:10px;flex-wrap:wrap;align-items:flex-end;margin-bottom:10px"><label>Month<select id="rpM" style="width:auto">${months.map(k => `<option value="${k}" ${k === C.month ? 'selected' : ''}>${esc(mName(k))}</option>`).join('')}</select></label></div>
    <div class="sdtiles">${R.map(([k, l, d]) => `<button type="button" class="sdtile blue" data-orep="${k}" style="text-align:left"><b style="font-size:16px">${esc(l)}</b><span>${esc(d)}</span></button>`).join('') || '<p class="muted">Reports Centre isn’t turned on for you.</p>'}</div>
    <p class="small muted">Opens the report in Reports Centre, set to the month above. <b>Dispatch summary</b> is the one by property, with every visit to match to the field tickets.</p>`;
  $('#rpM').onchange = () => { C.month = $('#rpM').value; C.out = null; };
  $$('[data-orep]', el).forEach(b => b.onclick = () => CX.openReport(b.dataset.orep, C.month));
}

/* ---------- Billing run sheet (legal, landscape): this month's work per contract and what to invoice ----------
   From Month-end billing: what the crews did, the monthly rate, extras, fuel and the total. A box to tick, Invoice # and initials.
   Contracts already marked Invoiced show their QuickBooks #. */
function printBillingRun() {
  if (!C.out) return;
  const order = ['start', 'end', 'oncall', 'misc'], mon = mName(C.month);
  const short = { plow: 'Plow', plowH: 'Heavy plow', walk: 'Walks', walkH: 'Heavy walks', sand: 'Sand', melt: 'Ice melt', slush: 'Slush run', safety: 'Site check', curb: 'Curb prot.' };
  const groups = order.map(k => [BILLED[k], conRows().filter(x => (BILLED[x.c.billed] ? x.c.billed : 'start') === k)]).filter(g => g[1].length);
  const done = n => SERVICES.filter(([k]) => n[k]).map(([k]) => `${short[k]} ${k === 'melt' ? Math.round(n[k] * 10) / 10 + ' kg' : n[k]}`).join(', ');
  const grand = conRows().reduce((a, x) => a + x.b.total, 0), logo = new URL('logo.png', location.href).href;
  const sec = ([l, L]) => { const t = L.reduce((a, x) => a + x.b.total, 0);
    return `<section><h2><span>${esc(l)}</span><span>${L.length} contract${L.length === 1 ? '' : 's'} · ${money(t)} before GST</span></h2><table><colgroup><col class="c-ck"><col class="c-nm"><col class="c-dn"><col class="c-mo"><col class="c-ex"><col class="c-fu"><col class="c-to"><col class="c-iv"><col class="c-ii"></colgroup>
      <thead><tr><th></th><th>Customer / site</th><th>Done this month</th><th class="n">Monthly</th><th>Notes</th><th class="n">Fuel</th><th class="n">Total before GST</th><th>Invoice #</th><th>Init.</th></tr></thead><tbody>
      ${L.sort((a, b) => a.c.name.localeCompare(b.c.name)).map(({ c, b }) => { const inv = (c.inv || {})[C.month];
        return `<tr><td class="ck">${inv ? '<span class="box on">✓</span>' : '<span class="box"></span>'}</td><td><b>${esc(c.name)}</b><div class="m">${esc([c.jobCode, c.po ? 'PO ' + c.po : '', c.holdback ? c.holdback + '% holdback (bill 100%)' : ''].filter(Boolean).join(' · '))}</div>${c.notes ? `<div class="m nt">${esc(c.notes)}</div>` : ''}</td>
        <td>${esc(done(b.counts || {})) || '<span class="m">nothing logged</span>'}</td><td class="n">${b.monthly ? money(b.monthly) : '—'}</td>
        <td>${b.flags.length ? b.flags.map(f => `<div class="fl">⚠ ${esc(f)}</div>`).join('') : '<span class="m">—</span>'}</td>
        <td class="n">${b.fuel ? money(b.fuel) : '—'}</td><td class="n"><b>${money(b.total)}</b>${b.hold ? `<div class="m">holdback ${money(b.hold)}<br>due ${money(b.due)}</div>` : ''}</td><td class="wr">${inv ? esc(inv.qb || '✓') : ''}</td><td class="wr"></td></tr>`; }).join('')}</tbody></table></section>`; };
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Contract billing ${esc(mon)}</title><style>
    @page { size: legal landscape; margin: 0.45in 0.5in } * { box-sizing: border-box } body { font: 10px/1.35 "Segoe UI", -apple-system, Arial, sans-serif; color: #1a1a1a; margin: 0 }
    header { display: flex; align-items: center; gap: 14px; border-bottom: 2.5px solid #1f3b2d; padding-bottom: 8px; margin-bottom: 10px } header img { height: 44px }
    header .t { flex: 1 } header h1 { font-size: 17px; margin: 0; color: #1f3b2d } header .s { color: #555; font-size: 10px; margin-top: 2px } header .tot { font-size: 13px; font-weight: 700; color: #1f3b2d; text-align: right; margin-right: 14px }
    header .sig { font-size: 10px; color: #333; text-align: right; line-height: 2 } header .sig span { display: inline-block; width: 140px; border-bottom: 1px solid #555; margin-left: 4px }
    section { margin-bottom: 12px } h2 { display: flex; justify-content: space-between; font-size: 11.5px; margin: 0; padding: 5px 8px; background: #1f3b2d; color: #fff; border-radius: 4px 4px 0 0 } h2 span:last-child { font-weight: 400 }
    table { width: 100%; border-collapse: collapse; table-layout: fixed } thead { display: table-header-group } tr { page-break-inside: avoid }
    th { background: #eef3ef; color: #1f3b2d; font-size: 9px; text-transform: uppercase; letter-spacing: .3px; text-align: left; padding: 4px 6px; border-bottom: 1.5px solid #1f3b2d }
    td { padding: 5px 6px; border-bottom: 1px solid #d5dcd6; vertical-align: top } tbody tr:nth-child(even) td { background: #fafcfa } .n { text-align: right; white-space: nowrap } .m { color: #666; font-size: 9px } .fl { color: #9a4a00; font-size: 9px }
    .ck { text-align: center } .box { display: inline-block; width: 12px; height: 12px; border: 1.4px solid #333; border-radius: 2px; font-size: 9px; line-height: 10px } .box.on { background: #1f3b2d; color: #fff } .wr { border-left: 1px dotted #bbb }
    col.c-ck { width: 26px } col.c-nm { width: 21% } col.c-dn { width: 18% } col.c-mo { width: 8% } col.c-ex { width: auto } col.c-fu { width: 6% } col.c-to { width: 10% } col.c-iv { width: 9% } col.c-ii { width: 4% }
    .bar { margin-bottom: 10px } .bar button { font: inherit; font-size: 12px; padding: 7px 16px; border-radius: 8px; border: 0; background: #1f5fa8; color: #fff; font-weight: 700; cursor: pointer } @media print { .bar { display: none } }</style></head><body>
    <div class="bar"><button onclick="print()">🖨 Print / Save as PDF (legal, landscape)</button></div>
    <header><img src="${esc(logo)}" alt="Heninger Landscaping"><div class="t"><h1>Contract billing · ${esc(mon)}</h1><div class="s">Heninger Landscaping · ${conRows().length} contracts · set contract amounts (extras are on month-end billing) · printed ${esc(new Date().toLocaleDateString('en-CA', { dateStyle: 'medium' }))}</div></div>
      <div class="tot">${money(grand)}<div class="s" style="font-weight:400">total before GST</div></div><div class="sig">Invoiced by<span></span><br>Checked by<span></span></div></header>
    ${groups.map(sec).join('')}</body></html>`;
  const w = docWin(); if (!w) return toast('Allow pop-ups for this page to print', 'bad');
  w.document.open(); w.document.write(html); w.document.close();
}
