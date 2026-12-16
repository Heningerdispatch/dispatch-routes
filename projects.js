// Projects: run a landscape construction job the way a project manager does, from the won estimate to holdback release.
//
//   projects/{id}   (office only: money lives here, crews never read it) = { no, name, client, siteId, addr, jobCode, estId, estNo, status,
//                    pm, start, end, subDone, contract, budget: { secs: [{ id, name, price, cost, hrs, lab, eq, mat, sub }], hrs, lab, eq, mat, sub, cost },
//                    cos: [{ id, no, title, desc, price, cost, hrs, days, status, sentAt, decAt, decBy, by, at }], holdPct,
//                    bills: [{ id, no, date, lines: { lineId: pctToDate }, gross, hold, net, gst, status, qb, by, at }], punch: [{ id, t, who, done, by, at }], log, by, at }
//   projboard/{id}  (crews can read; the crew on it can tick tasks / move % complete) = { no, name, client, siteId, addr, status, pm, foreman, crewIds,
//                    phases: [{ id, name, start, end, pct, crew: [], secId, tasks: [{ id, t, done, by, at }] }], updBy, updAt }
//   dailylogs/{id}  = { projId, day, by, at, wx, crew: [{ pid, hrs }], equip: [{ name, hrs, rate }], work, issues, delays, safety, visitors, deliveries, phasePct: { phId: pct }, nPhotos }
//   dlphotos/{logId~n} = { img, by, at }
//
// Budget vs actual: labour = daily-log crew hours × the estimate's labour cost per hour; equipment = log hours × the rate sheet rate;
// materials = purchase orders coded to the project's job code (or its site, inside the project dates). No one's pay is stored or used.
import { $, $$, esc, toast, errText, twoTap, docWin, shrinkPhoto, day, t12, lsGet, lsSet, getWeather, wxText } from './common.js';
import { estTotals } from './estimates.js';

let CX = null;
const P = { list: [], boards: {}, logs: [], ests: [], cfg: null, cur: null, tab: 'over', q: '', st: 'open' };
export const PJ_ST = ['Planning', 'Active', 'On hold', 'Substantially complete', 'Closed'];
const ST_TAG = { Planning: 'blue', Active: 'green', 'On hold': 'amber', 'Substantially complete': '', Closed: 'grey' };
const CO_ST = { Draft: '', Sent: 'amber', Approved: 'green', Rejected: 'red' };
const nid = () => Math.random().toString(36).slice(2, 9);
const money = n => (n < 0 ? '−$' : '$') + Math.abs(Math.round(+n || 0)).toLocaleString('en-CA');
const money2 = n => (n < 0 ? '−$' : '$') + Math.abs(+n || 0).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const r2 = n => Math.round((+n || 0) * 100) / 100;
const pct = n => Math.round((+n || 0) * 100) + '%';
const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ymdMs = k => k ? new Date(k + 'T12:00').getTime() : null;
const dLong = k => k ? new Date(k + 'T12:00').toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' }) : '';
const addD = (k, n) => { const d = new Date(k + 'T12:00'); d.setDate(d.getDate() + n); return ymd(d); };
const daysBetween = (a, b) => Math.round((ymdMs(b) - ymdMs(a)) / 864e5);
const me = () => CX.me();
const pn = id => (CX.pname && CX.pname(id)) || id || '';
const first = id => pn(id).split(' ')[0];
const office = () => CX.app !== 'crew';

export function startProjects(ctx) {
  CX = ctx; const u = [];
  if (office()) {
    u.push(ctx.backend.watchList('projects', [], l => { P.list = l.sort((a, b) => String(b.no || '').localeCompare(String(a.no || ''), undefined, { numeric: true })); if (P.cur) P.cur = P.list.find(x => x.id === P.cur.id) || P.cur; redraw(); }, () => {}));
    u.push(ctx.backend.watchList('estimates', [], l => { P.ests = l.filter(e => e.id !== '_settings'); P.cfg = (l.find(e => e.id === '_settings') || null); }, () => {}));
    u.push(ctx.backend.watchList('dailylogs', [['at', '>=', Date.now() - 400 * 864e5]], l => { P.logs = l.sort((a, b) => (b.day || '').localeCompare(a.day || '') || (b.at || 0) - (a.at || 0)); redraw(); }, () => {}));
    u.push(ctx.backend.watchList('projboard', [], l => { P.boards = Object.fromEntries(l.map(b => [b.id, b])); redraw(); }, () => {}));
  } else {
    u.push(ctx.backend.watchList('projboard', [['crewIds', 'array-contains', me()]], l => { P.boards = Object.fromEntries(l.map(b => [b.id, b])); if (ctx.changed) ctx.changed(); }, () => {}));
  }
  return () => u.forEach(f => { try { f(); } catch (e) {} });
}
const redraw = () => { if (CX.view && CX.view() === 'proj') CX.draw(); };

/* ---------- Shared dialog (works in both apps) ---------- */
function dlg(title, body, buttons, wide) {
  let d = $('#pjDlg');
  if (!d) { d = document.createElement('dialog'); d.id = 'pjDlg'; d.className = 'podlg'; d.innerHTML = '<div class="dh"></div><div class="db"></div><div class="df"></div>'; document.body.appendChild(d); }
  d.classList.toggle('wide', !!wide);
  const dh = $('.dh', d); if (!office()) { dh.innerHTML = `<button type="button" class="dback">‹ Back</button><span>${esc(title)}</span>`; $('.dback', dh).onclick = () => d.close(); } else dh.textContent = title;
  $('.db', d).innerHTML = body; const f = $('.df', d); f.innerHTML = '';
  for (const b of buttons) { const el = document.createElement('button'); el.type = 'button'; el.className = 'btn ' + (b.cls || ''); el.textContent = b.label; if (b.two) twoTap(el, b.two, () => b.run(d)); else el.onclick = () => b.run ? b.run(d) : d.close(); f.appendChild(el); }
  if (!d.open) d.showModal(); $('.db', d).scrollTop = 0; return d;
}

/* ---------- The numbers ---------- */
const boardOf = p => P.boards[p.id] || { phases: [] };
const logsOf = p => P.logs.filter(l => l.projId === p.id);
const approvedCOs = p => (p.cos || []).filter(c => c.status === 'Approved');
const revised = p => r2((+p.contract || 0) + approvedCOs(p).reduce((a, c) => a + (+c.price || 0), 0));
// % complete: phases weighted by their budget (the estimate section they came from), else by length in days.
export function pctDone(phases, p) {
  const ph = phases || []; if (!ph.length) return 0;
  const w = x => { const s = p && x.secId && ((p.budget || {}).secs || []).find(y => y.id === x.secId); return s && s.price ? s.price : Math.max(1, x.start && x.end ? daysBetween(x.start, x.end) + 1 : 1); };
  const tw = ph.reduce((a, x) => a + w(x), 0); return tw ? ph.reduce((a, x) => a + w(x) * (+x.pct || 0) / 100, 0) / tw : 0;
}
const labRate = p => { const b = p.budget || {}; return b.hrs ? (b.lab + (b.crew || 0)) / b.hrs : 45; };   // the estimate's labour cost per hour (default $45)
function posFor(p) {
  const pos = (CX.pos ? CX.pos() : []).filter(po => !['rejected', 'cancelled', 'draft'].includes(po.status));
  const from = p.start ? ymdMs(p.start) - 14 * 864e5 : 0, to = p.closedAt || Date.now() + 864e5;
  const out = [];
  for (const po of pos) {
    const inWin = (po.at || 0) >= from && (po.at || 0) <= to;
    const parts = po.parts && po.parts.length ? po.parts : [{ amt: po.amt, siteId: po.siteId, jobCode: po.jobCode, desc: po.desc }];
    for (const x of parts) {
      const hit = (p.jobCode && (x.jobCode || po.jobCode) === p.jobCode && (!x.siteId || x.siteId === po.siteId || !p.siteId || x.siteId === p.siteId)) || (p.siteId && (x.siteId || (!po.parts && po.siteId)) === p.siteId && inWin);
      if (hit) out.push({ po, amt: +x.amt || 0, desc: x.desc || po.desc || '' });
    }
  }
  return out;
}
export function actuals(p) {
  const L = logsOf(p), hrs = L.reduce((a, l) => a + (l.crew || []).reduce((b, c) => b + (+c.hrs || 0), 0), 0);
  const rateOf = c => +c.rate || +(((P.cfg || {}).equip || []).find(e => e.id === c.id || e.name === c.name) || {}).rate || 0;
  const eqh = L.reduce((a, l) => a + (l.equip || []).reduce((b, c) => b + (+c.hrs || 0), 0), 0), eq = L.reduce((a, l) => a + (l.equip || []).reduce((b, c) => b + (+c.hrs || 0) * rateOf(c), 0), 0);
  const pos = posFor(p), mat = pos.reduce((a, x) => a + x.amt, 0), lab = hrs * labRate(p);
  return { hrs, eqh, lab, eq, mat, sub: 0, cost: lab + eq + mat, pos, days: new Set(L.map(l => l.day)).size };
}
// Health: cost vs what the work done so far should have cost (earned), and schedule vs the plan.
function health(p) {
  const b = boardOf(p), done = pctDone(b.phases, p), a = actuals(p), bud = (p.budget || {}).cost || 0, coCost = approvedCOs(p).reduce((x, c) => x + (+c.cost || 0), 0);
  const budget = bud + coCost, earned = budget * done, cpi = a.cost ? earned / a.cost : 1, forecast = done > 0.05 ? a.cost / done : budget;
  const planned = plannedPct(b.phases), spi = planned ? done / planned : 1;
  const late = p.end && p.status !== 'Closed' && p.status !== 'Substantially complete' && ymd() > p.end;
  const level = p.status === 'Closed' ? 'grey' : (cpi < 0.9 || spi < 0.85 || late) ? 'red' : (cpi < 1 || spi < 0.95) ? 'amber' : 'green';
  return { done, a, budget, earned, cpi, forecast, planned, spi, late, level, margin: revised(p) ? (revised(p) - forecast) / revised(p) : 0 };
}
// Where the plan says we should be today: each phase's share of its own days that have gone by.
function plannedPct(phases) {
  const t = ymd(), ph = (phases || []).filter(x => x.start && x.end); if (!ph.length) return 0;
  const w = x => daysBetween(x.start, x.end) + 1, tw = ph.reduce((a, x) => a + w(x), 0);
  return ph.reduce((a, x) => a + (t < x.start ? 0 : t >= x.end ? w(x) : daysBetween(x.start, t) + 1), 0) / tw;
}

/* ---------- Office: the Projects tab ---------- */
export function projectsTab(el) {
  if (P.cur && P.cur.pending && !P.list.find(x => x.id === P.cur.id)) { el.innerHTML = '<div class="card"><p class="muted">Opening the project…</p></div>'; return; }
  if (P.cur) return projectView(el, P.list.find(x => x.id === P.cur.id) || P.cur);
  const q = P.q.toLowerCase(), shown = P.list.filter(p => (P.st === 'all' || (P.st === 'open' ? p.status !== 'Closed' : p.status === 'Closed')) && (!q || [p.no, p.name, p.client, p.jobCode].join(' ').toLowerCase().includes(q)));
  const act = P.list.filter(p => p.status === 'Active'), hs = act.map(health);
  el.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><h2 style="margin:0">🏗️ Project Management</h2>
      <div class="row" style="gap:6px"><button class="btn primary" type="button" id="pjNew">+ New project</button></div></div>
    <div class="sdtiles" style="margin:10px 0"><div class="sdtile green"><b>${act.length}</b><span>Active</span></div><div class="sdtile"><b>${money(act.reduce((a, p) => a + revised(p), 0))}</b><span>Active contract value</span></div>
      <div class="sdtile ${hs.filter(h => h.level === 'red').length ? 'red' : ''}"><b>${hs.filter(h => h.level === 'red').length}</b><span>Need attention</span></div>
      <div class="sdtile amber"><b>${P.list.filter(p => (p.cos || []).some(c => c.status === 'Sent')).length}</b><span>Change orders waiting on the client</span></div></div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px"><input id="pjQ" type="search" placeholder="🔍 Find a project, client or job code" value="${esc(P.q)}" style="flex:1;min-width:200px">
      ${[['open', 'Open'], ['closed', 'Closed'], ['all', 'All']].map(([k, l]) => `<button class="btn sm ${P.st === k ? 'primary' : ''}" data-pjst="${k}" type="button">${l}</button>`).join('')}</div>
    <div class="pjlist">${shown.map(p => { const h = health(p), b = boardOf(p);
      return `<button type="button" class="pjrow h-${h.level}" data-pj="${esc(p.id)}"><span class="pjdot"></span><span class="pjmain"><b>${esc(p.no)} · ${esc(p.name)}</b> <span class="tag ${ST_TAG[p.status] || ''}" style="margin-left:0">${esc(p.status)}</span>
          <span class="small muted">${esc([p.client, p.jobCode, b.foreman ? '👷 ' + first(b.foreman) : '', p.start ? dLong(p.start) + ' → ' + dLong(p.end) : ''].filter(Boolean).join(' · '))}</span></span>
        <span class="pjnums"><span class="pjbar" title="% complete"><i style="width:${Math.round(h.done * 100)}%"></i></span><span class="small">${pct(h.done)} done · ${money(revised(p))}</span>
          <span class="small ${h.cpi < 0.95 ? 'bad' : 'muted'}">${h.a.cost ? `${money(h.a.cost)} spent · ${h.cpi >= 1 ? 'on budget' : 'over pace ' + pct(1 - h.cpi)}` : 'no cost yet'}</span></span></button>`; }).join('') || '<p class="muted" style="padding:8px">No projects yet. Make one from a won estimate, or start a blank one.</p>'}</div></div>`;
  $('#pjNew').onclick = newProject;
  $('#pjQ').oninput = e => { P.q = e.target.value; const pos = e.target.selectionStart; CX.draw(); setTimeout(() => { const i = $('#pjQ'); if (i) { i.focus(); i.setSelectionRange(pos, pos); } }, 0); };
  $$('[data-pjst]', el).forEach(b => b.onclick = () => { P.st = b.dataset.pjst; CX.draw(); });
  $$('[data-pj]', el).forEach(b => b.onclick = () => { P.cur = P.list.find(x => x.id === b.dataset.pj); P.tab = 'over'; window.scrollTo(0, 0); CX.draw(); });
}

async function nextNo() { const s = await CX.backend.get('meta/projSeq'), n = ((s && s.n) || 1000) + 1; await CX.backend.set('meta/projSeq', { n }); return 'P-' + n; }
// Budget from a won estimate: each section keeps its price and cost split (labour, equipment, materials, subs).
function budgetFrom(est) {
  const T = estTotals(est), secs = T.secs.filter(x => !x.s.opt).map(x => { const k = ['lab', 'eq', 'mat', 'sub', 'crew'].map(f => [f, x.items.reduce((a, y) => a + y.k[f], 0)]);
    const o = Object.fromEntries(k); return { id: x.s.id, name: x.s.name, price: r2(x.price), cost: r2(x.cost), hrs: r2(x.hrs), lab: r2(o.lab + o.crew), eq: r2(o.eq), mat: r2(o.mat), sub: r2(o.sub) }; });
  if (T.cont) secs.push({ id: 'cont', name: 'Contingency', price: 0, cost: T.cont, hrs: 0, lab: 0, eq: 0, mat: 0, sub: 0 });
  const sum = f => r2(secs.reduce((a, x) => a + (+x[f] || 0), 0));
  return { contract: T.price, budget: { secs, hrs: sum('hrs'), lab: sum('lab'), eq: sum('eq'), mat: sum('mat'), sub: sum('sub'), cost: T.cost } };
}
// Make a project (from a won estimate, a job, or blank) and link it to its job so it's billed in one place: progress bills here, not "Ready to invoice" in Jobs.
// opts = { est, name, client, jobCode, siteId, addr, start, end, pm, foreman, contract, holdPct, jobId }
export async function createProject(o) {
  const est = o.est || null, id = CX.backend.newId('projects'), no = await nextNo(), now = Date.now(), s = o.start || ymd(), f = o.end || addD(s, 14);
  const b = est ? budgetFrom(est) : { contract: +o.contract || 0, budget: { secs: [], hrs: 0, lab: 0, eq: 0, mat: 0, sub: 0, cost: 0 } };
  if (est && o.contract != null && o.contract !== '') b.contract = +o.contract || b.contract;
  const siteId = o.siteId || (est && est.siteId) || null, site = siteId ? ((CX.sites ? CX.sites() : {})[siteId] || null) : null, fo = o.foreman || '', pm = o.pm || me();
  // Phases from the estimate sections, spread over the dates by their share of the hours.
  const secs = b.budget.secs.filter(x => x.id !== 'cont'), totH = secs.reduce((a, x) => a + (x.hrs || 1), 0) || 1, span = daysBetween(s, f) + 1;
  let cur = s; const phases = [{ id: nid(), name: 'Mobilize & layout', start: cur, end: cur, pct: 0, crew: [], tasks: [{ id: nid(), t: 'Utility locates confirmed', done: false }, { id: nid(), t: 'Site walk with the client', done: false }, { id: nid(), t: 'Materials ordered', done: false }] }];
  for (const x of secs) { const n = Math.max(1, Math.round(span * (x.hrs || 1) / totH)); const st = cur, en = addD(st, n - 1); phases.push({ id: nid(), name: x.name, start: st, end: en, pct: 0, crew: [], secId: x.id, tasks: [] }); cur = addD(en, 1); }
  phases.push({ id: nid(), name: 'Clean-up & walkthrough', start: f, end: f, pct: 0, crew: [], tasks: [{ id: nid(), t: 'Final clean-up', done: false }, { id: nid(), t: 'Walkthrough with the client', done: false }, { id: nid(), t: 'As-built photos', done: false }] });
  const proj = { no, name: o.name || (est && est.title) || 'Project', client: o.client || (est && est.client) || '', siteId, addr: o.addr || (est && est.addr) || (site && (site.addresses || [])[0]) || '', jobCode: String(o.jobCode || (est && est.jobCode) || '').toUpperCase(),
    estId: est ? est.id : null, estNo: est ? est.no : '', jobId: o.jobId || null, status: 'Planning', pm, start: s, end: f, contract: b.contract, budget: b.budget, cos: [], bills: [], punch: [], holdPct: o.holdPct == null || o.holdPct === '' ? null : +o.holdPct, holdRel: '',
    sov: secs.length ? secs.map(x => ({ id: x.id, name: x.name, value: x.price })) : [{ id: 'all', name: 'Contract work', value: b.contract }], by: me(), at: now, log: [{ by: me(), at: now, note: 'Project created' + (est ? ' from ' + est.no : '') + (o.jobId ? ' and linked to its job' : '') }] };
  const board = { no, name: proj.name, client: proj.client, siteId: proj.siteId, addr: proj.addr, status: 'Planning', pm, foreman: fo || null, crewIds: [...new Set([fo, pm].filter(Boolean))], phases, equip: ((P.cfg || {}).equip || []).map(e => ({ id: e.id, name: e.name })), updAt: now };
  const ops = [{ op: 'set', path: 'projects/' + id, data: proj }, { op: 'set', path: 'projboard/' + id, data: board }];
  if (o.jobId) ops.push({ op: 'update', path: 'oneoffs/' + o.jobId, data: { proj: id, projNo: no } });
  if (est) ops.push({ op: 'update', path: 'estimates/' + est.id, data: { project: id, projNo: no } });
  await CX.backend.batch(ops);
  return { id, no, proj };
}
// From a job in Sales & Invoicing → Jobs ("Make it a project").
export function projectFromJob(job, done) {
  const est = job.est && job.est.id ? P.ests.find(e => e.id === job.est.id) : null, ppl = (CX.people ? CX.people() : []).filter(p => p.active !== false).sort((a, b) => a.name.localeCompare(b.name));
  dlg('Make it a project', `<p style="margin-top:0"><b>${esc(job.name)}</b>${job.jobCode ? ' · ' + esc(job.jobCode) : ''}</p>
    <p class="small muted">${est ? `The budget, schedule and billing lines come from ${esc(est.no)}.` : 'No estimate is linked to this job, so the project starts with the contract price below and no budget lines. You can add phases on its Schedule tab.'} From now on this job is billed by progress bills in Project Management, not “Ready to invoice” in Jobs.</p>
    <div class="two"><div><label class="f">Start</label><input id="pjS" type="date" value="${ymd()}"></div><div><label class="f">Finish (planned)</label><input id="pjF" type="date" value="${addD(ymd(), 14)}"></div></div>
    <div class="two"><div><label class="f">Project manager</label><select id="pjPM">${ppl.map(p => `<option value="${esc(p.id)}" ${p.id === me() ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div><div><label class="f">Foreman / lead hand</label><select id="pjFo"><option value="">–</option>${ppl.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></div></div>
    <div class="two"><div><label class="f">Contract price (before GST)</label><input id="pjV" inputmode="decimal" value="${est ? estTotals(est).price : (job.est && job.est.price) || ''}"></div><div><label class="f">Holdback % <span class="small muted">· 0 if none</span></label><input id="pjH" inputmode="decimal" placeholder="Set from your contract"></div></div>`,
    [{ label: 'Cancel' }, { label: 'Make the project', cls: 'primary', run: async dd => {
      const s = $('#pjS', dd).value, f = $('#pjF', dd).value; if (s && f && f < s) return toast('The finish is before the start', 'bad');
      try { const r = await createProject({ est, name: est ? est.title : job.name, client: job.client, jobCode: job.jobCode, siteId: job.siteId, addr: job.addr, start: s, end: f, pm: $('#pjPM', dd).value, foreman: $('#pjFo', dd).value,
          contract: $('#pjV', dd).value.trim() === '' ? null : +$('#pjV', dd).value.replace(/[$,]/g, ''), holdPct: $('#pjH', dd).value.trim() === '' ? null : +$('#pjH', dd).value, jobId: job.id });
        dd.close(); toast(r.no + ' made and linked to the job'); if (done) done(r); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
}

function newProject() {
  const used = new Set(P.list.map(p => p.estId).filter(Boolean)), won = P.ests.filter(e => e.status === 'Won' && !used.has(e.id) && !e.project).sort((a, b) => String(b.no).localeCompare(String(a.no)));
  const ppl = (CX.people ? CX.people() : []).filter(p => p.active !== false).sort((a, b) => a.name.localeCompare(b.name));
  const d = dlg('New project', `<label class="f">Start from</label><select id="npE"><option value="">A blank project</option>${won.map(e => `<option value="${esc(e.id)}">${esc(e.no)} · ${esc(e.title)}${e.client ? ' · ' + esc(e.client) : ''}</option>`).join('')}</select>
    <p class="small muted" style="margin:2px 0 6px">${won.length ? 'Won estimates bring their sections in as the budget, the schedule phases and the billing lines.' : 'No won estimates waiting. Mark an estimate Won in Sales & Invoicing → Estimates to start from it.'}</p>
    <label class="f">Project name</label><input id="npN" placeholder="e.g. Deerfoot Mall playground turf">
    <div class="two"><div><label class="f">Client</label><input id="npC"></div><div><label class="f">Job code</label><input id="npJ" placeholder="e.g. DER-0004"></div></div>
    <div class="two"><div><label class="f">Start</label><input id="npS" type="date" value="${ymd()}"></div><div><label class="f">Finish (planned)</label><input id="npF" type="date" value="${addD(ymd(), 14)}"></div></div>
    <div class="two"><div><label class="f">Project manager</label><select id="npPM">${ppl.map(p => `<option value="${esc(p.id)}" ${p.id === me() ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
      <div><label class="f">Foreman / lead hand</label><select id="npFo"><option value="">–</option>${ppl.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></div></div>
    <div class="two"><div><label class="f">Contract price (before GST)</label><input id="npV" inputmode="decimal" placeholder="$"></div><div><label class="f">Holdback % <span class="small muted">· 0 if none</span> <span class="small muted">· from the contract; 0 if none</span></label><input id="npH" inputmode="decimal" placeholder="Set from your contract"></div></div>`,
    [{ label: 'Cancel' }, { label: 'Create project', cls: 'primary', run: async dd => {
      const est = won.find(e => e.id === $('#npE', dd).value), name = $('#npN', dd).value.trim() || (est && est.title) || '';
      if (!name) return toast('Give the project a name', 'bad');
      const s = $('#npS', dd).value, f = $('#npF', dd).value; if (s && f && f < s) return toast('The finish is before the start', 'bad');
      const v = $('#npV', dd).value.trim();
      try { const r = await createProject({ est, name, client: $('#npC', dd).value.trim(), jobCode: $('#npJ', dd).value.trim(), start: s, end: f, pm: $('#npPM', dd).value, foreman: $('#npFo', dd).value,
          contract: v ? +v.replace(/[$,]/g, '') || 0 : null, holdPct: $('#npH', dd).value.trim() === '' ? null : +$('#npH', dd).value, jobId: est && est.job ? est.job : null });
        dd.close(); P.cur = { id: r.id, ...r.proj }; P.tab = 'over'; toast(r.no + ' created' + (r.proj.jobId ? ', linked to its job' : '')); CX.draw(); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  $('#npE', d).onchange = e => { const est = won.find(x => x.id === e.target.value); if (!est) return; $('#npN', d).value = est.title || ''; $('#npC', d).value = est.client || ''; $('#npJ', d).value = est.jobCode || ''; $('#npV', d).value = String(estTotals(est).price); };
}

const saveP = async (p, patch, note) => { try { await CX.backend.update('projects/' + p.id, { ...patch, ...(note ? { log: [...(p.log || []), { by: me(), at: Date.now(), note }].slice(-60) } : {}) }); } catch (e) { toast(errText(e), 'bad'); } };
const saveB = async (p, patch) => { try { await CX.backend.set('projboard/' + p.id, { ...patch, updBy: me(), updAt: Date.now() }, { merge: true }); } catch (e) { toast(errText(e), 'bad'); } };

/* ---------- One project ---------- */
const TABS = [['over', 'Overview'], ['sched', 'Schedule'], ['budget', 'Budget'], ['co', 'Change orders'], ['logs', 'Daily logs'], ['bill', 'Billing'], ['punch', 'Punch list & close-out']];
function projectView(el, p) {
  const b = boardOf(p), h = health(p);
  el.innerHTML = `<p class="noprint" style="margin:0 0 6px"><button class="btn" type="button" id="pjBack">‹ All projects</button></p>
    <div class="card pjhead h-${h.level}"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:flex-start">
      <div><h2 style="margin:0">${esc(p.no)} · ${esc(p.name)}</h2><div class="small muted">${esc([p.client, p.addr, p.jobCode, p.estNo ? 'from ' + p.estNo : ''].filter(Boolean).join(' · '))}</div>${p.jobId ? `<div class="small">🔗 Linked job in Sales & Invoicing → Jobs <button class="link small" type="button" id="pjJob">Open the job</button> · <span class="muted">billed by progress bills here</span></div>` : ''}
        <div class="small">PM <b>${esc(pn(p.pm))}</b>${b.foreman ? ` · Foreman <b>${esc(pn(b.foreman))}</b>` : ''}${(b.crewIds || []).length ? ` · 👷 ${esc((b.crewIds || []).map(first).join(', '))}` : ''} <button class="link small" type="button" id="pjTeam">Edit team</button></div></div>
      <div class="row" style="gap:6px;align-items:center"><select id="pjSt" aria-label="Status">${PJ_ST.map(s => `<option ${s === p.status ? 'selected' : ''}>${s}</option>`).join('')}</select><button class="btn sm" type="button" id="pjEdit">Edit details</button></div></div>
    <div class="pjkpi"><div><span>Contract</span><b>${money(revised(p))}</b>${approvedCOs(p).length ? `<em>${money(p.contract)} + ${approvedCOs(p).length} CO</em>` : ''}</div>
      <div><span>Complete</span><b>${pct(h.done)}</b><em>plan says ${pct(h.planned)} by today</em></div>
      <div><span>Cost to date</span><b>${money(h.a.cost)}</b><em>of ${money(h.budget)} budget</em></div>
      <div class="${h.forecast > h.budget * 1.02 ? 'bad' : ''}"><span>Forecast cost</span><b>${money(h.forecast)}</b><em>margin ${pct(h.margin)}</em></div>
      <div><span>Dates</span><b>${p.start ? dLong(p.start) : '–'}</b><em>to ${p.end ? dLong(p.end) : '–'}${h.late ? ' · <b class="bad">past finish</b>' : ''}</em></div></div></div>
    <div class="pjtabs noprint">${TABS.map(([k, l]) => `<button type="button" class="cvt ${P.tab === k ? 'on' : ''}" data-pjt="${k}">${l}${k === 'co' && (p.cos || []).some(c => c.status === 'Sent') ? ' <span class="tag amber">waiting</span>' : ''}${k === 'punch' && (p.punch || []).filter(x => !x.done).length ? ` <i>${(p.punch || []).filter(x => !x.done).length}</i>` : ''}</button>`).join('')}</div>
    <div id="pjBody"></div>`;
  $('#pjBack').onclick = () => { P.cur = null; CX.draw(); };
  $$('[data-pjt]', el).forEach(x => x.onclick = () => { P.tab = x.dataset.pjt; CX.draw(); });
  $('#pjSt').onchange = e => { const v = e.target.value, patch = { status: v };
    if (v === 'Active' && !p.actualStart) patch.actualStart = ymd(); if (v === 'Substantially complete' && !p.subDone) patch.subDone = ymd(); if (v === 'Closed') patch.closedAt = Date.now();
    saveP(p, patch, 'Status: ' + v); saveB(p, { status: v }); };
  $('#pjEdit').onclick = () => editDetails(p); { const jb = $('#pjJob'); if (jb) jb.onclick = () => CX.openJob && CX.openJob(p.jobId); } $('#pjTeam').onclick = () => editTeam(p);
  const body = $('#pjBody');
  ({ over: overTab, sched: schedTab, budget: budgetTab, co: coTab, logs: logsTab, bill: billTab, punch: punchTab }[P.tab] || overTab)(body, p, h);
}
function editDetails(p) {
  dlg('Project details', `<label class="f">Name</label><input id="edN" value="${esc(p.name)}"><div class="two"><div><label class="f">Client</label><input id="edC" value="${esc(p.client || '')}"></div><div><label class="f">Job code</label><input id="edJ" value="${esc(p.jobCode || '')}"></div></div>
    <label class="f">Site address</label><input id="edA" value="${esc(p.addr || '')}">
    <div class="two"><div><label class="f">Start</label><input id="edS" type="date" value="${esc(p.start || '')}"></div><div><label class="f">Finish (planned)</label><input id="edF" type="date" value="${esc(p.end || '')}"></div></div>
    <div class="two"><div><label class="f">Original contract (before GST)</label><input id="edV" inputmode="decimal" value="${esc(String(p.contract || ''))}"></div><div><label class="f">Holdback %</label><input id="edH" inputmode="decimal" value="${esc(p.holdPct == null ? '' : String(p.holdPct))}"></div></div>
    <label class="f">Holdback release date <span class="small muted">· from your contract terms</span></label><input id="edHR" type="date" value="${esc(p.holdRel || '')}">
    <p class="small muted">Holdback is set per project from its contract. The Billing tab keeps that % back on every progress bill.</p>`,
    [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async dd => { const patch = { name: $('#edN', dd).value.trim() || p.name, client: $('#edC', dd).value.trim(), jobCode: $('#edJ', dd).value.trim().toUpperCase(), addr: $('#edA', dd).value.trim(), start: $('#edS', dd).value, end: $('#edF', dd).value, contract: +$('#edV', dd).value.replace(/[$,]/g, '') || 0, holdPct: $('#edH', dd).value.trim() === '' ? null : +$('#edH', dd).value || 0, holdRel: $('#edHR', dd).value };
      await saveP(p, patch, 'Details changed'); await saveB(p, { name: patch.name, client: patch.client, addr: patch.addr }); dd.close(); } }]);
}
function editTeam(p) {
  const b = boardOf(p), ppl = (CX.people ? CX.people() : []).filter(x => x.active !== false).sort((a, c) => a.name.localeCompare(c.name)), on = new Set(b.crewIds || []);
  dlg('Project team', `<div class="two"><div><label class="f">Project manager</label><select id="tmPM">${ppl.map(x => `<option value="${esc(x.id)}" ${x.id === p.pm ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
    <div><label class="f">Foreman / lead hand</label><select id="tmFo"><option value="">–</option>${ppl.map(x => `<option value="${esc(x.id)}" ${x.id === b.foreman ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div></div>
    <label class="f">Crew on this project <span class="small muted">· they see it in the crew app under 🏗️ My projects and can do the daily log</span></label>
    <div class="pripl">${ppl.map(x => `<label class="chk"><input type="checkbox" data-tmc="${esc(x.id)}" ${on.has(x.id) ? 'checked' : ''} style="width:auto"> ${esc(x.name)}</label>`).join('')}</div>`,
    [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async dd => { const fo = $('#tmFo', dd).value, pm = $('#tmPM', dd).value, crew = [...new Set([...$$('[data-tmc]', dd).filter(c => c.checked).map(c => c.dataset.tmc), fo, pm].filter(Boolean))];
      await saveP(p, { pm }, 'Team changed'); await saveB(p, { pm, foreman: fo || null, crewIds: crew }); dd.close(); } }]);
}

/* Overview: what a PM looks at every morning. */
function overTab(el, p, h) {
  const b = boardOf(p), t = ymd(), soon = addD(t, 14), L = logsOf(p);
  const ahead = (b.phases || []).filter(x => x.end >= t && x.start <= soon && (+x.pct || 0) < 100);
  const behind = (b.phases || []).filter(x => x.end < t && (+x.pct || 0) < 100);
  const openTasks = (b.phases || []).flatMap((x, i) => (x.tasks || []).map((k, j) => ({ ...k, ph: x.name, i, j })).filter(k => !k.done)).sort((a, c) => (a.due || '9999').localeCompare(c.due || '9999') || a.i - c.i || a.j - c.j);
  const doneN = (b.phases || []).reduce((a, x) => a + (x.tasks || []).filter(k => k.done).length, 0), team = b.crewIds || [];
  const issues = L.filter(l => (l.issues || l.delays)).slice(0, 5), waiting = (p.cos || []).filter(c => c.status === 'Sent');
  el.innerHTML = `<div class="pjgrid">
    <div class="card"><h3 style="margin-top:0">📅 Next two weeks</h3>${ahead.map(x => `<div class="pjline"><b>${esc(x.name)}</b> <span class="small muted">${dLong(x.start)} → ${dLong(x.end)}${(x.crew || []).length ? ' · 👷 ' + esc(x.crew.map(first).join(', ')) : ''}</span><span class="pjbar sm"><i style="width:${+x.pct || 0}%"></i></span></div>`).join('') || '<p class="small muted">Nothing scheduled in the next two weeks.</p>'}
      ${behind.length ? `<p class="small bad" style="margin:8px 0 2px"><b>⚠ Behind:</b> ${behind.map(x => `${esc(x.name)} (should have finished ${dLong(x.end)}, ${+x.pct || 0}% done)`).join('; ')}</p>` : ''}</div>
    <div class="card"><h3 style="margin-top:0">💰 Money</h3>
      <div class="pjline"><span>Budget (estimate cost${approvedCOs(p).length ? ' + change orders' : ''})</span><b>${money(h.budget)}</b></div>
      <div class="pjline"><span>Earned (budget × ${pct(h.done)} done)</span><b>${money(h.earned)}</b></div>
      <div class="pjline"><span>Spent so far</span><b class="${h.a.cost > h.earned * 1.05 ? 'bad' : ''}">${money(h.a.cost)}</b></div>
      <div class="pjline"><span>Billed to date</span><b>${money((p.bills || []).reduce((a, x) => a + (x.gross || 0), 0))}</b></div>
      <div class="pjline"><span>Holdback kept</span><b>${money((p.bills || []).reduce((a, x) => a + (x.hold || 0), 0))}</b></div>
      <p class="small muted" style="margin:6px 0 0">${h.a.cost ? (h.cpi >= 1 ? `✓ Spending is on pace: every $1 spent has earned ${money2(h.cpi)} of budget.` : `⚠ Spending is ahead of the work: every $1 spent has earned only ${money2(h.cpi)} of budget.`) : 'No cost yet: costs come from daily logs (crew and equipment hours) and purchase orders coded to this job.'}</p></div>
    <div class="card"><div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">✅ Open tasks <span class="small muted">· ${openTasks.length} open${doneN ? `, ${doneN} done` : ''}</span></h3><button class="link small" type="button" data-pjt="sched">All on Schedule ›</button></div>
      <div class="otl">${openTasks.slice(0, 12).map(k => `<div class="otrow"><input type="checkbox" data-otk="${k.i}.${k.j}" id="otk${k.i}_${k.j}" style="width:auto"><span class="ott"><span class="otn">${esc(k.t)}</span><span class="small muted">${esc(k.ph)}${k.who ? ' · 👤 ' + esc(first(k.who)) : ''}${k.due ? ` · <span class="${k.due < t ? 'bad' : ''}">due ${dLong(k.due)}${k.due < t ? ' (late)' : ''}</span>` : ''}</span></span></div>`).join('') || '<p class="small muted">No open tasks.</p>'}${openTasks.length > 12 ? `<p class="small muted">+ ${openTasks.length - 12} more on the Schedule tab</p>` : ''}</div>
      ${(b.phases || []).length ? `<div class="otadd"><input id="otT" placeholder="+ New task, e.g. Order the planters"><select id="otP" aria-label="Phase">${(b.phases || []).map((x, i) => `<option value="${i}" ${x.start <= t && x.end >= t ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
        <input id="otD" type="date" aria-label="Due date"><select id="otW" aria-label="Who"><option value="">Anyone</option>${team.map(id => `<option value="${esc(id)}">${esc(pn(id))}</option>`).join('')}</select><button class="btn sm" type="button" id="otA">Add</button></div>` : '<p class="small muted">Add a phase on the Schedule tab first.</p>'}</div>
    <div class="card"><h3 style="margin-top:0">⚠ Issues & decisions</h3>${waiting.map(c => `<div class="small">🧾 <b>${esc(c.no)}</b> ${esc(c.title)}: ${money(c.price)} waiting on the client since ${dLong(ymd(new Date(c.sentAt || c.at)))}</div>`).join('')}
      ${issues.map(l => `<div class="small">📝 <b>${dLong(l.day)}</b> ${esc([l.issues, l.delays].filter(Boolean).join(' · ').slice(0, 140))} <span class="muted">· ${esc(first(l.by))}</span></div>`).join('') || (waiting.length ? '' : '<p class="small muted">Nothing flagged in the daily logs.</p>')}</div>
  </div>
  <div class="card"><h3 style="margin-top:0">📝 Latest daily logs</h3>${L.slice(0, 3).map(logCard).join('') || '<p class="small muted">No daily logs yet. The foreman does them in the crew app (🏗️ My projects), or add one on the Daily logs tab.</p>'}</div>`;
  wireLogCards(el);
  const ph = () => JSON.parse(JSON.stringify(b.phases || []));
  $$('[data-otk]', el).forEach(c => c.onchange = () => { const [i, j] = c.dataset.otk.split('.').map(Number), cl = ph(); Object.assign(cl[i].tasks[j], { done: c.checked, by: me(), at: Date.now() }); c.closest('.otrow').classList.add('otdone'); saveB(p, { phases: cl }); toast('Task done'); });
  $$('.otrow', el).forEach(r => r.onclick = e => { if (e.target.tagName === 'INPUT') return; const c = $('input', r); c.checked = !c.checked; c.onchange(); });
  $$('[data-pjt]', el).forEach(x => x.onclick = () => { P.tab = x.dataset.pjt; CX.draw(); });
  const add = $('#otA', el); if (add) add.onclick = () => { const v = $('#otT', el).value.trim(); if (!v) return toast('Type the task', 'bad'); const cl = ph(), i = +$('#otP', el).value;
    cl[i].tasks = [...(cl[i].tasks || []), { id: nid(), t: v, done: false, ...($('#otD', el).value ? { due: $('#otD', el).value } : {}), ...($('#otW', el).value ? { who: $('#otW', el).value } : {}), by: me(), at: Date.now() }]; saveB(p, { phases: cl }); toast('Task added'); };
  { const ti = $('#otT', el); if (ti) ti.onkeydown = e => { if (e.key === 'Enter') add.click(); }; }
}

/* Schedule: phases with dates, crew and % done, a bar chart (Gantt) and each phase's checklist. Crews see this in their app. */
function schedTab(el, p) {
  const b = boardOf(p), ph = b.phases || [], t = ymd();
  const lo = [p.start, ...ph.map(x => x.start)].filter(Boolean).sort()[0] || t, hi = [p.end, ...ph.map(x => x.end)].filter(Boolean).sort().slice(-1)[0] || addD(t, 14);
  const span = Math.max(1, daysBetween(lo, hi) + 1), X = k => Math.max(0, Math.min(100, daysBetween(lo, k) / span * 100));
  const weeks = []; for (let k = lo; k <= hi; k = addD(k, 7)) weeks.push(k);
  const ppl = (b.crewIds || []);
  el.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;gap:6px;flex-wrap:wrap"><h3 style="margin:0">Schedule</h3>
      <div class="row" style="gap:6px"><button class="btn sm" type="button" id="phAdd">+ Phase</button><button class="btn sm" type="button" id="phShift">⇢ Shift dates</button></div></div>
    <div class="gantt"><div class="gscale">${weeks.map(k => `<span style="left:${X(k)}%">${dLong(k).replace(/^\w+, /, '')}</span>`).join('')}${t >= lo && t <= hi ? `<i class="gtoday" style="left:${X(t)}%" title="Today"></i>` : ''}</div>
      ${ph.map((x, i) => { const s = x.start || lo, e = x.end || s, late = e < t && (+x.pct || 0) < 100;
        return `<div class="grow"><button type="button" class="gname link" data-phe="${i}">${esc(x.name)}</button><div class="gtrack"><div class="gbar ${late ? 'late' : (+x.pct || 0) >= 100 ? 'done' : ''}" style="left:${X(s)}%;width:${Math.max(1.5, (daysBetween(s, e) + 1) / span * 100)}%"><i style="width:${+x.pct || 0}%"></i></div>${t >= lo && t <= hi ? `<i class="gtoday" style="left:${X(t)}%"></i>` : ''}</div><span class="gpct">${+x.pct || 0}%</span></div>`; }).join('') || '<p class="small muted">No phases yet: add one.</p>'}</div></div>
    ${ph.map((x, i) => `<div class="card phcard"><div class="row" style="justify-content:space-between;gap:6px;flex-wrap:wrap"><div><b>${esc(x.name)}</b> <span class="small muted">${dLong(x.start)} → ${dLong(x.end)} · ${x.start && x.end ? daysBetween(x.start, x.end) + 1 : '?'} day${x.start && x.end && x.start === x.end ? '' : 's'}${(x.crew || []).length ? ' · 👷 ' + esc(x.crew.map(first).join(', ')) : ''}</span></div>
        <div class="row" style="gap:6px;align-items:center"><input type="range" min="0" max="100" step="5" value="${+x.pct || 0}" data-php="${i}" aria-label="% complete" style="width:140px"><b data-phpv="${i}">${+x.pct || 0}%</b><button class="btn sm" type="button" data-phe="${i}">Edit</button></div></div>
      <div class="phtasks">${(x.tasks || []).map((k, j) => `<label class="chk"><input type="checkbox" data-tk="${i}.${j}" ${k.done ? 'checked' : ''} style="width:auto"> <span class="${k.done ? 'muted' : ''}">${esc(k.t)}</span>${!k.done && (k.who || k.due) ? ` <span class="small ${k.due && k.due < t && !k.done ? 'bad' : 'muted'}">·${k.who ? ' 👤 ' + esc(first(k.who)) : ''}${k.due ? ' due ' + dLong(k.due) : ''}</span>` : ''}${k.done && k.by ? ` <span class="small muted">· ✓ ${esc(first(k.by))}</span>` : ''}</label>`).join('')}
        <div class="row" style="gap:6px;margin-top:4px"><input data-tkn="${i}" placeholder="+ Add a task" style="flex:1"><button class="btn sm" type="button" data-tka="${i}">Add</button></div></div></div>`).join('')}`;
  const put = ph2 => saveB(p, { phases: ph2 });
  const clone = () => JSON.parse(JSON.stringify(ph));
  $$('[data-php]', el).forEach(r => { r.oninput = () => { $(`[data-phpv="${r.dataset.php}"]`, el).textContent = r.value + '%'; }; r.onchange = () => { const c = clone(); c[+r.dataset.php].pct = +r.value; put(c); }; });
  $$('[data-tk]', el).forEach(c => c.onchange = () => { const [i, j] = c.dataset.tk.split('.').map(Number), cl = clone(); Object.assign(cl[i].tasks[j], { done: c.checked, by: me(), at: Date.now() }); put(cl); });
  $$('[data-tka]', el).forEach(bt => bt.onclick = () => { const i = +bt.dataset.tka, v = $(`[data-tkn="${i}"]`, el).value.trim(); if (!v) return; const cl = clone(); cl[i].tasks = [...(cl[i].tasks || []), { id: nid(), t: v, done: false }]; put(cl); });
  $$('[data-phe]', el).forEach(bt => bt.onclick = () => phaseForm(p, ph, +bt.dataset.phe, ppl));
  $('#phAdd').onclick = () => phaseForm(p, ph, -1, ppl);
  $('#phShift').onclick = () => dlg('Shift the schedule', `<p class="small muted" style="margin-top:0">Moves every phase that isn’t finished (and the planned finish) by this many days. Use a minus to pull them in.</p><label class="f">Days</label><input id="shN" inputmode="numeric" value="1"><label class="f">Why (goes in the project history)</label><input id="shW" placeholder="e.g. 2 days rain, materials late">`,
    [{ label: 'Cancel' }, { label: 'Shift', cls: 'primary', run: async dd => { const n = parseInt($('#shN', dd).value, 10); if (!n) return toast('Enter the number of days', 'bad');
      const cl = clone().map(x => (+x.pct || 0) >= 100 ? x : { ...x, start: x.start && addD(x.start, n), end: x.end && addD(x.end, n) });
      await put(cl); await saveP(p, { end: p.end ? addD(p.end, n) : p.end }, `Schedule moved ${n > 0 ? '+' : ''}${n} day${Math.abs(n) === 1 ? '' : 's'}${$('#shW', dd).value.trim() ? ': ' + $('#shW', dd).value.trim() : ''}`); dd.close(); } }]);
}
function phaseForm(p, ph, i, ppl) {
  const x = i >= 0 ? ph[i] : { name: '', start: p.start || ymd(), end: p.start || ymd(), pct: 0, crew: [], tasks: [] }, secs = ((p.budget || {}).secs || []);
  dlg(i >= 0 ? 'Phase' : 'New phase', `<label class="f">Name</label><input id="phN" value="${esc(x.name)}" placeholder="e.g. Excavation & base">
    <div class="two"><div><label class="f">Start</label><input id="phS" type="date" value="${esc(x.start || '')}"></div><div><label class="f">Finish</label><input id="phF" type="date" value="${esc(x.end || '')}"></div></div>
    ${secs.length ? `<label class="f">Budget section <span class="small muted">· weights % complete and fills progress billing</span></label><select id="phSec"><option value="">–</option>${secs.map(s => `<option value="${esc(s.id)}" ${s.id === x.secId ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>` : ''}
    <label class="f">Crew</label><div class="pripl">${ppl.map(id => `<label class="chk"><input type="checkbox" data-phc="${esc(id)}" ${(x.crew || []).includes(id) ? 'checked' : ''} style="width:auto"> ${esc(pn(id))}</label>`).join('') || '<span class="small muted">Add people with Edit team first.</span>'}</div>`,
    [...(i >= 0 ? [{ label: 'Delete', cls: 'danger', two: 'Tap again to delete this phase', run: async dd => { const c = ph.filter((_, j) => j !== i); await saveB(p, { phases: c }); dd.close(); } }] : []), { label: 'Cancel' },
     { label: 'Save', cls: 'primary', run: async dd => { const n = $('#phN', dd).value.trim(); if (!n) return toast('Name the phase', 'bad'); const s = $('#phS', dd).value, f = $('#phF', dd).value; if (s && f && f < s) return toast('The finish is before the start', 'bad');
      const nx = { ...x, id: x.id || nid(), name: n, start: s, end: f || s, secId: $('#phSec', dd) ? $('#phSec', dd).value || null : x.secId || null, crew: $$('[data-phc]', dd).filter(c => c.checked).map(c => c.dataset.phc) };
      const c = JSON.parse(JSON.stringify(ph)); if (i >= 0) c[i] = nx; else c.push(nx); c.sort((a, b) => (a.start || '').localeCompare(b.start || '')); await saveB(p, { phases: c }); dd.close(); } }]);
}

/* Budget vs actual by cost type, then by section. */
function budgetTab(el, p, h) {
  const b = p.budget || {}, a = h.a, cos = approvedCOs(p), coCost = cos.reduce((x, c) => x + (+c.cost || 0), 0), coHrs = cos.reduce((x, c) => x + (+c.hrs || 0), 0);
  const row = (l, bud, act, sub) => { const v = bud - act, used = bud ? act / bud : 0; return `<tr><td><b>${l}</b>${sub ? `<div class="small muted">${sub}</div>` : ''}</td><td class="n">${money(bud)}</td><td class="n">${money(act)}</td><td class="n ${v < 0 ? 'bad' : ''}">${money(v)}</td><td style="min-width:120px"><span class="pjbar ${used > h.done + 0.1 ? 'warn' : ''}"><i style="width:${Math.min(100, used * 100)}%"></i></span><span class="small">${pct(used)} used</span></td></tr>`; };
  el.innerHTML = `<div class="card"><h3 style="margin-top:0">Budget vs actual <span class="small muted">· the work is ${pct(h.done)} done, so about ${pct(h.done)} of each line should be used</span></h3>
    <div class="tscroll"><table class="t"><thead><tr><th>Cost</th><th class="n">Budget</th><th class="n">Actual</th><th class="n">Left</th><th></th></tr></thead><tbody>
      ${row('Labour', (b.lab || 0) + (cos.length ? coHrs * labRate(p) : 0), a.lab, `${Math.round(a.hrs * 10) / 10} of ${Math.round(((b.hrs || 0) + coHrs) * 10) / 10} hrs from daily logs · ${money2(labRate(p))}/hr (the estimate’s labour cost)`)}
      ${row('Equipment', b.eq || 0, a.eq, `${Math.round(a.eqh * 10) / 10} hrs from daily logs, at the rate sheet’s rates`)}
      ${row('Materials', b.mat || 0, a.mat, `${a.pos.length} PO line${a.pos.length === 1 ? '' : 's'} coded to ${esc(p.jobCode || 'this site')}`)}
      ${row('Sub-contractors', b.sub || 0, a.sub, '')}
      ${coCost ? row('Approved change orders (cost)', coCost - (cos.length ? coHrs * labRate(p) : 0), 0, cos.map(c => esc(c.no)).join(', ')) : ''}
      <tr class="tot"><td><b>Total</b></td><td class="n"><b>${money(h.budget)}</b></td><td class="n"><b>${money(a.cost)}</b></td><td class="n"><b>${money(h.budget - a.cost)}</b></td><td><span class="small">Forecast at finish: <b>${money(h.forecast)}</b></span></td></tr></tbody></table></div></div>
    ${(b.secs || []).length ? `<div class="card"><h3 style="margin-top:0">By section <span class="small muted">· from ${esc(p.estNo || 'the estimate')}</span></h3><div class="tscroll"><table class="t"><thead><tr><th>Section</th><th class="n">Price</th><th class="n">Budget cost</th><th class="n">Hrs</th><th>Phase % done</th></tr></thead><tbody>
      ${b.secs.map(s => { const ph = (boardOf(p).phases || []).filter(x => x.secId === s.id), d = ph.length ? ph.reduce((x, y) => x + (+y.pct || 0), 0) / ph.length : null;
        return `<tr><td>${esc(s.name)}</td><td class="n">${money(s.price)}</td><td class="n">${money(s.cost)}</td><td class="n">${Math.round(s.hrs * 10) / 10}</td><td>${d == null ? '<span class="small muted">no phase linked</span>' : Math.round(d) + '%'}</td></tr>`; }).join('')}</tbody></table></div></div>` : ''}
    <div class="card"><h3 style="margin-top:0">Materials bought <span class="small muted">· purchase orders</span></h3>${a.pos.map(x => `<div class="pjline"><span>${esc(x.po.no || '')} · ${esc(x.po.vendor || '')} <span class="small muted">${esc(x.desc.slice(0, 60))} · ${esc(day(x.po.at))}</span></span><b>${money2(x.amt)}</b></div>`).join('') || `<p class="small muted">No purchase orders yet. POs with the job code <b>${esc(p.jobCode || '(none set)')}</b>${p.siteId ? ' or this site' : ''} show here.</p>`}</div>`;
}

/* Change orders: priced extra (or less) work the client approves; approved ones go into the contract, the budget and billing. */
function coTab(el, p) {
  const L = p.cos || [];
  el.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Change orders</h3><button class="btn sm primary" type="button" id="coNew">+ Change order</button></div>
    <p class="small muted">Write it up, send it, and get the client’s OK before the work is done. Approved ones add to the contract, the budget and the billing lines.</p>
    ${L.length ? `<div class="tscroll"><table class="t"><thead><tr><th>#</th><th>Change</th><th class="n">Price</th><th class="n">Cost</th><th>Days</th><th>Status</th><th></th></tr></thead><tbody>${L.map((c, i) => `<tr><td><b>${esc(c.no)}</b></td><td>${esc(c.title)}<div class="small muted">${esc((c.desc || '').slice(0, 90))}</div></td><td class="n">${money(c.price)}</td><td class="n">${money(c.cost)}</td><td>${c.days ? (c.days > 0 ? '+' : '') + c.days : ''}</td>
      <td><span class="tag ${CO_ST[c.status]}">${esc(c.status)}</span>${c.decAt ? `<div class="small muted">${esc(day(c.decAt))}${c.decBy ? ' · ' + esc(c.decBy) : ''}</div>` : ''}</td><td><button class="btn sm" type="button" data-coe="${i}">Open</button></td></tr>`).join('')}
      <tr class="tot"><td></td><td><b>Approved total</b></td><td class="n"><b>${money(approvedCOs(p).reduce((a, c) => a + (+c.price || 0), 0))}</b></td><td class="n">${money(approvedCOs(p).reduce((a, c) => a + (+c.cost || 0), 0))}</td><td colspan="3"></td></tr></tbody></table></div>` : '<p class="muted">No change orders.</p>'}</div>`;
  $('#coNew').onclick = () => coForm(p, -1);
  $$('[data-coe]', el).forEach(b => b.onclick = () => coForm(p, +b.dataset.coe));
}
function coForm(p, i) {
  const c = i >= 0 ? p.cos[i] : { no: 'CO-' + ((p.cos || []).length + 1), title: '', desc: '', price: '', cost: '', hrs: '', days: 0, status: 'Draft' }, lock = c.status === 'Approved' || c.status === 'Rejected';
  const d = dlg(`${c.no} ${c.title ? '· ' + c.title : ''}`, `<label class="f">What’s changing</label><input id="coT" value="${esc(c.title)}" placeholder="e.g. Extra 40 m² of pavers at the side entrance" ${lock ? 'disabled' : ''}>
    <label class="f">Details for the client</label><textarea id="coD" rows="4" ${lock ? 'disabled' : ''}>${esc(c.desc || '')}</textarea>
    <div class="two"><div><label class="f">Price to the client (before GST)</label><input id="coP" inputmode="decimal" value="${esc(String(c.price))}" ${lock ? 'disabled' : ''}></div><div><label class="f">Our cost</label><input id="coC" inputmode="decimal" value="${esc(String(c.cost))}" ${lock ? 'disabled' : ''}></div></div>
    <div class="two"><div><label class="f">Labour hours</label><input id="coH" inputmode="decimal" value="${esc(String(c.hrs || ''))}" ${lock ? 'disabled' : ''}></div><div><label class="f">Schedule (days added)</label><input id="coDy" inputmode="numeric" value="${esc(String(c.days || 0))}" ${lock ? 'disabled' : ''}></div></div>
    ${c.status === 'Sent' ? `<label class="f">Approved / rejected by (client name)</label><input id="coBy" placeholder="e.g. Mike Chen, property manager">` : ''}
    <p class="small">Status: <span class="tag ${CO_ST[c.status]}">${esc(c.status)}</span></p>`,
    [{ label: 'Close' }, { label: '🖨 Print for signature', run: () => printCO(p, readCO(c)) },
     ...(!lock ? [{ label: 'Save draft', run: async dd => { await putCO(p, i, readCO(c)); dd.close(); } }] : []),
     ...(c.status === 'Draft' ? [{ label: 'Mark sent', cls: 'primary', run: async dd => { await putCO(p, i, { ...readCO(c), status: 'Sent', sentAt: Date.now() }, 'sent'); dd.close(); } }] : []),
     ...(c.status === 'Sent' ? [{ label: 'Rejected', cls: 'danger', run: async dd => { await putCO(p, i, { ...c, status: 'Rejected', decAt: Date.now(), decBy: $('#coBy', dd).value.trim() }, 'rejected'); dd.close(); } },
       { label: '✓ Approved', cls: 'primary', run: async dd => { const by = $('#coBy', dd).value.trim(); if (!by) return toast('Who approved it?', 'bad'); await putCO(p, i, { ...c, status: 'Approved', decAt: Date.now(), decBy: by }, 'approved'); dd.close(); } }] : [])]);
  return d;
}
const readCO = c => { const v = id => $(id) ? $(id).value : ''; return { ...c, title: v('#coT').trim() || c.title, desc: v('#coD').trim(), price: +String(v('#coP')).replace(/[$,]/g, '') || 0, cost: +String(v('#coC')).replace(/[$,]/g, '') || 0, hrs: +v('#coH') || 0, days: parseInt(v('#coDy'), 10) || 0, by: c.by || me(), at: c.at || Date.now() }; };
async function putCO(p, i, c, what) {
  if (!c.title) return toast('Say what’s changing', 'bad');
  const L = [...(p.cos || [])]; if (i >= 0) L[i] = { id: c.id || nid(), ...c }; else L.push({ id: nid(), ...c });
  const patch = { cos: L };
  if (what === 'approved') { patch.sov = [...(p.sov || []), { id: 'co-' + (c.id || L[L.length - 1].id), name: `${c.no}: ${c.title}`, value: c.price }]; if (c.days) patch.end = p.end ? addD(p.end, c.days) : p.end; }
  await saveP(p, patch, `${c.no} ${what || 'saved'}${what === 'approved' ? ` by ${c.decBy}: ${money(c.price)}` : ''}`);
  if (what === 'approved') toast(`${c.no} approved: contract now ${money(revised({ ...p, cos: L }))}`);
}
function printCO(p, c) {
  const w = docWin(c.no); if (!w) return toast('Allow pop-ups to print', 'bad'); const co = CX.company ? CX.company() : {};
  w.document.open(); w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(c.no)} · ${esc(p.name)}</title><style>${PRINT_CSS}</style></head><body><div class="bar"><button onclick="print()">🖨 Print / Save as PDF</button></div>
    ${printHead(`Change order ${esc(c.no)}`, co)}<div class="grid">${F('Project', `${p.no} · ${p.name}`)}${F('Client', p.client)}${F('Site', p.addr)}${F('Job code', p.jobCode)}${F('Date', dLong(ymd()))}${F('Original contract', money2(p.contract))}</div>
    <h2>${esc(c.title)}</h2><p class="desc">${esc(c.desc || '')}</p>
    <table><tbody><tr><td>Change to the contract price (before GST)</td><td class="n"><b>${money2(c.price)}</b></td></tr><tr><td>GST (5%)</td><td class="n">${money2(c.price * 0.05)}</td></tr><tr><td>Schedule</td><td class="n">${c.days ? (c.days > 0 ? '+' : '') + c.days + ' working days' : 'No change'}</td></tr>
      <tr><td>Contract after this change (before GST)</td><td class="n"><b>${money2(revised(p) + (c.status === 'Approved' ? 0 : c.price))}</b></td></tr></tbody></table>
    <p class="small">The work above is added to (or taken off) the contract at the price shown. All other terms of the contract stay the same. Work starts once this is signed.</p>
    <div class="sig"><div>Client signature</div><div>Name and date</div><div>Heninger Landscaping</div></div></body></html>`); w.document.close();
}

/* Daily logs: the foreman's report for each day: weather, who was there and for how long, equipment, what got done, problems, photos. */
function logCard(l) {
  const hrs = (l.crew || []).reduce((a, c) => a + (+c.hrs || 0), 0);
  return `<div class="dlcard"><div class="row" style="justify-content:space-between;gap:6px;flex-wrap:wrap"><b>${dLong(l.day)}</b><span class="small muted">${esc(first(l.by))}${l.wx ? ' · ' + esc(l.wx) : ''} · 👷 ${(l.crew || []).length} · ${Math.round(hrs * 10) / 10} hrs${(l.equip || []).length ? ' · 🚜 ' + esc(l.equip.map(e => e.name).join(', ')) : ''}</span></div>
    <div>${esc(l.work || '')}</div>${l.issues ? `<div class="small bad">⚠ ${esc(l.issues)}</div>` : ''}${l.delays ? `<div class="small" style="color:#9a5f00">⏸ ${esc(l.delays)}</div>` : ''}
    ${l.nPhotos ? `<button type="button" class="link small" data-dlph="${esc(l.id)}|${l.nPhotos}">📷 ${l.nPhotos} photo${l.nPhotos > 1 ? 's' : ''}</button>` : ''}</div>`;
}
function wireLogCards(el) {
  $$('[data-dlph]', el).forEach(b => b.onclick = async () => { const [id, n] = b.dataset.dlph.split('|'); const imgs = [];
    for (let k = 1; k <= +n; k++) { try { const x = await CX.backend.get(`dlphotos/${id}~${k}`); if (x && x.img) imgs.push(x.img); } catch (e) {} }
    dlg('Photos', imgs.map(s => `<img src="${s}" alt="" style="width:100%;border-radius:8px;margin:4px 0">`).join('') || '<p class="muted">No photos found.</p>', [{ label: 'Close' }]); });
}
function logsTab(el, p) {
  const L = logsOf(p);
  el.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Daily logs <span class="small muted">· ${L.length} day${L.length === 1 ? '' : 's'}</span></h3><button class="btn sm primary" type="button" id="dlNew">+ Daily log</button></div>
    ${L.map(logCard).join('') || '<p class="muted">No daily logs yet. The foreman does them in the crew app (🏗️ My projects).</p>'}</div>`;
  $('#dlNew').onclick = () => logForm(p.id);
  wireLogCards(el);
}
// The daily log form: same one in the office and the crew app.
export function logForm(projId) {
  const b = P.boards[projId] || {}, ph = b.phases || [], equipRates = ((P.cfg || {}).equip || b.equip || []);
  const crew = (b.crewIds || []), prev = (P.logs.find(l => l.projId === projId) || {});
  const d = dlg('📝 Daily log', `<div class="two"><div><label class="f">Day</label><input id="dlD" type="date" value="${ymd()}"></div><div><label class="f">Weather</label><div class="row" style="gap:4px"><input id="dlW" placeholder="e.g. -4°C sunny" style="flex:1"><button class="btn sm" type="button" id="dlWx" title="Fill in from the weather station">🌤</button></div></div></div>
    <label class="f">Who was on site, and hours</label><div class="dlcrew">${crew.map(id => `<label class="chk"><input type="checkbox" data-dlc="${esc(id)}" ${((prev.crew || []).some(c => c.pid === id) || !prev.crew) ? 'checked' : ''} style="width:auto"> ${esc(pn(id))}</label><input data-dlh="${esc(id)}" inputmode="decimal" value="${esc(String(((prev.crew || []).find(c => c.pid === id) || {}).hrs || 8))}" aria-label="Hours for ${esc(pn(id))}">`).join('') || '<span class="small muted">No crew on the project yet.</span>'}</div>
    <label class="f">Equipment used <span class="small muted">· hours</span></label><div class="dleq">${(equipRates.length ? equipRates : [{ id: 'skid', name: 'Skid steer', rate: 0 }, { id: 'exc', name: 'Mini excavator', rate: 0 }, { id: 'truck', name: 'Dump truck', rate: 0 }]).slice(0, 12).map(e => `<label class="small">${esc(e.name)}<input data-dle="${esc(e.id)}" data-dlr="${+e.rate || 0}" data-dln="${esc(e.name)}" inputmode="decimal" placeholder="0"></label>`).join('')}</div>
    <label class="f">Work done today</label><textarea id="dlWk" rows="3" placeholder="e.g. Excavated and compacted base for the patio, 60% of the edging in"></textarea>
    ${ph.length ? `<label class="f">% complete by phase <span class="small muted">· move any that changed</span></label><div class="dlph">${ph.filter(x => (+x.pct || 0) < 100 || x.end >= ymd()).map(x => `<label class="small"><span>${esc(x.name)}</span><input type="range" min="0" max="100" step="5" value="${+x.pct || 0}" data-dlp="${esc(x.id)}"><b data-dlpv="${esc(x.id)}">${+x.pct || 0}%</b></label>`).join('')}</div>` : ''}
    <label class="f">Problems / issues <span class="small muted">· the PM sees these on the overview</span></label><textarea id="dlI" rows="2" placeholder="e.g. Found an unmarked irrigation line"></textarea>
    <div class="two"><div><label class="f">Delays</label><input id="dlDl" placeholder="e.g. 2 hrs waiting on the sod"></div><div><label class="f">Deliveries</label><input id="dlDv" placeholder="e.g. 3 pallets pavers"></div></div>
    <div class="two"><div><label class="f">Visitors / inspections</label><input id="dlV" placeholder="e.g. City inspector, passed"></div><div><label class="f">Safety</label><input id="dlS" placeholder="e.g. Toolbox talk: trenching"></div></div>
    <label class="f">Photos (up to 6)</label><input id="dlP" type="file" accept="image/*" capture="environment" multiple>`,
    [{ label: 'Cancel' }, { label: 'Save daily log', cls: 'primary', run: async dd => {
      const work = $('#dlWk', dd).value.trim(); if (!work) return toast('Say what got done today', 'bad');
      const crewH = $$('[data-dlc]', dd).filter(c => c.checked).map(c => ({ pid: c.dataset.dlc, hrs: +($(`[data-dlh="${c.dataset.dlc}"]`, dd) || {}).value || 0 }));
      const equip = $$('[data-dle]', dd).filter(x => +x.value > 0).map(x => ({ id: x.dataset.dle, name: x.dataset.dln, hrs: +x.value, rate: +x.dataset.dlr || 0 }));
      const phasePct = Object.fromEntries($$('[data-dlp]', dd).filter(r => +r.value !== +((ph.find(x => x.id === r.dataset.dlp) || {}).pct || 0)).map(r => [r.dataset.dlp, +r.value]));
      const id = CX.backend.newId('dailylogs'), now = Date.now(), files = [...($('#dlP', dd).files || [])].slice(0, 6), btn = $$('.df .btn.primary', dd)[0]; if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
      try {
        const imgs = []; for (const f of files) imgs.push(await shrinkPhoto(f, `${b.name || 'Project'} · ${dLong($('#dlD', dd).value)}`));
        for (let k = 0; k < imgs.length; k++) await CX.backend.set(`dlphotos/${id}~${k + 1}`, { img: imgs[k], by: me(), at: now });
        await CX.backend.set('dailylogs/' + id, { projId, day: $('#dlD', dd).value, by: me(), at: now, wx: $('#dlW', dd).value.trim(), crew: crewH, equip, work, issues: $('#dlI', dd).value.trim(), delays: $('#dlDl', dd).value.trim(), deliveries: $('#dlDv', dd).value.trim(), visitors: $('#dlV', dd).value.trim(), safety: $('#dlS', dd).value.trim(), phasePct, nPhotos: imgs.length });
        if (Object.keys(phasePct).length) await CX.backend.set('projboard/' + projId, { phases: ph.map(x => phasePct[x.id] != null ? { ...x, pct: phasePct[x.id] } : x), updBy: me(), updAt: now }, { merge: true });
        dd.close(); toast('Daily log saved'); if (!office() && CX.changed) CX.changed();
      } catch (e) { toast(errText(e), 'bad'); if (btn) { btn.disabled = false; btn.textContent = 'Save daily log'; } }
    } }]);
  $$('[data-dlp]', d).forEach(r => r.oninput = () => { $(`[data-dlpv="${r.dataset.dlp}"]`, d).textContent = r.value + '%'; });
  $('#dlWx', d).onclick = async () => { const s = b.siteId && CX.sites ? CX.sites()[b.siteId] : null; const w = await getWeather(s && s.lat != null ? s.lat : 51.045, s && s.lon != null ? s.lon : -114.06); if (w) $('#dlW', d).value = wxText(w, true); else toast('No weather reading right now', 'bad'); };
}

/* Billing: schedule of values (estimate sections + approved change orders), progress bills with holdback. */
function billTab(el, p) {
  const sov = p.sov || [], bills = p.bills || [], last = bills[bills.length - 1], prevPct = id => last ? +(last.lines || {})[id] || 0 : 0;
  const total = sov.reduce((a, x) => a + (+x.value || 0), 0), billed = bills.reduce((a, x) => a + (x.gross || 0), 0), hold = bills.reduce((a, x) => a + (x.hold || 0), 0);
  el.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><h3 style="margin:0">Progress billing</h3><button class="btn sm primary" type="button" id="pbNew">+ Progress bill</button></div>
    <p class="small muted">Each bill is the % of each line done to date, less what was billed before. ${p.holdPct == null ? '' : `${p.holdPct}% holdback is kept back${p.holdRel ? `, to be released ${dLong(p.holdRel)}` : ''}.`}</p>
    ${p.holdPct == null ? '<div class="banner warn">Set this project’s <b>holdback %</b> in <b>Edit details</b> (top of the page) before the first progress bill. Use 0 if there’s no holdback.</div>' : ''}
    <div class="pjkpi"><div><span>Contract (with COs)</span><b>${money(total)}</b></div><div><span>Billed to date</span><b>${money(billed)}</b><em>${total ? pct(billed / total) : '0%'}</em></div><div><span>Holdback kept</span><b>${money(hold)}</b></div><div><span>Left to bill</span><b>${money(total - billed)}</b></div></div>
    <div class="tscroll"><table class="t"><thead><tr><th>Line</th><th class="n">Value</th><th class="n">Billed to date</th><th class="n">%</th></tr></thead><tbody>${sov.map(x => `<tr><td>${esc(x.name)}</td><td class="n">${money(x.value)}</td><td class="n">${money(x.value * prevPct(x.id) / 100)}</td><td class="n">${prevPct(x.id)}%</td></tr>`).join('')}</tbody></table></div></div>
    <div class="card"><h3 style="margin-top:0">Bills</h3>${bills.map((x, i) => `<div class="pjline"><span><b>${esc(x.no)}</b> · ${dLong(x.date)} <span class="tag ${x.status === 'Invoiced' ? 'green' : 'amber'}">${esc(x.status)}</span>${x.qb ? ` <span class="small muted">QB #${esc(x.qb)}</span>` : ''}</span><span>${money2(x.net)} + GST <button class="btn sm" type="button" data-pbp="${i}">🖨 Billing sheet</button>${x.status !== 'Invoiced' ? ` <button class="btn sm" type="button" data-pbi="${i}">Mark invoiced</button>` : ''}</span></div>`).join('') || '<p class="small muted">No progress bills yet.</p>'}</div>`;
  $('#pbNew').onclick = () => p.holdPct == null ? toast('Set the holdback % in Edit details first (0 if none)', 'bad') : billForm(p);
  $$('[data-pbp]', el).forEach(b => b.onclick = () => printBill(p, bills[+b.dataset.pbp]));
  $$('[data-pbi]', el).forEach(b => b.onclick = () => dlg('Mark invoiced', `<label class="f">QuickBooks invoice #</label><input id="qbN">`, [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async dd => { const L = [...bills]; L[+b.dataset.pbi] = { ...L[+b.dataset.pbi], status: 'Invoiced', qb: $('#qbN', dd).value.trim(), invAt: Date.now() }; await saveP(p, { bills: L }, `${L[+b.dataset.pbi].no} invoiced`); dd.close(); } }]));
}
function billForm(p) {
  const sov = p.sov || [], bills = p.bills || [], last = bills[bills.length - 1], prev = id => last ? +(last.lines || {})[id] || 0 : 0, b = boardOf(p);
  // Suggested % per line: from the phases linked to that section; change orders and lines without a phase start at the last bill.
  const sug = x => { const ph = (b.phases || []).filter(y => y.secId === x.id); return ph.length ? Math.max(prev(x.id), Math.round(ph.reduce((a, y) => a + (+y.pct || 0), 0) / ph.length)) : x.id === 'all' ? Math.round(pctDone(b.phases, p) * 100) : prev(x.id); };
  const d = dlg(`Progress bill ${bills.length + 1}`, `<p class="small muted" style="margin-top:0">Set the % done to date on each line. Suggested from the schedule.</p>
    <div class="tscroll"><table class="t"><thead><tr><th>Line</th><th class="n">Value</th><th class="n">Last bill</th><th class="n">% to date</th><th class="n">This bill</th></tr></thead><tbody>
      ${sov.map(x => `<tr><td>${esc(x.name)}</td><td class="n">${money(x.value)}</td><td class="n">${prev(x.id)}%</td><td class="n"><input data-pbl="${esc(x.id)}" data-v="${+x.value || 0}" data-pr="${prev(x.id)}" inputmode="numeric" value="${sug(x)}" style="width:70px;text-align:right"></td><td class="n" data-pbt="${esc(x.id)}"></td></tr>`).join('')}</tbody></table></div>
    <div id="pbSum" class="pjline" style="margin-top:6px"></div>`,
    [{ label: 'Cancel' }, { label: 'Save bill', cls: 'primary', run: async dd => { const r = calc(); if (r.gross <= 0) return toast('Nothing new to bill', 'bad');
      const bill = { id: nid(), no: `${p.no}-PB${bills.length + 1}`, date: ymd(), lines: r.lines, gross: r2(r.gross), hold: r2(r.hold), net: r2(r.net), gst: r2(r.net * 0.05), status: 'Ready', by: me(), at: Date.now() };
      await saveP(p, { bills: [...bills, bill] }, `${bill.no}: ${money2(bill.net)} + GST ready to invoice`); dd.close(); printBill(p, bill); } }], true);
  const calc = () => { let gross = 0; const lines = {}; $$('[data-pbl]', d).forEach(i => { const v = Math.max(+i.dataset.pr, Math.min(100, +i.value || 0)); lines[i.dataset.pbl] = v; const amt = +i.dataset.v * (v - +i.dataset.pr) / 100; gross += amt; $(`[data-pbt="${i.dataset.pbl}"]`, d).textContent = money2(amt); });
    const hold = gross * (+p.holdPct || 0) / 100, net = gross - hold; $('#pbSum', d).innerHTML = `<span>This bill ${money2(gross)} − holdback ${money2(hold)} = <b>${money2(net)}</b> + GST ${money2(net * 0.05)}</span><b>${money2(net * 1.05)}</b>`; return { gross, hold, net, lines }; };
  $$('[data-pbl]', d).forEach(i => i.oninput = calc); calc();
}
function printBill(p, x) {
  const w = docWin(x.no); if (!w) return toast('Allow pop-ups to print', 'bad'); const co = CX.company ? CX.company() : {}, bills = p.bills || [], i = bills.findIndex(y => y.id === x.id), prev = i > 0 ? bills[i - 1] : null;
  const rows = (p.sov || []).map(s => { const to = +(x.lines || {})[s.id] || 0, was = prev ? +(prev.lines || {})[s.id] || 0 : 0; return { s, to, was, amt: s.value * (to - was) / 100, todate: s.value * to / 100 }; });
  const toDate = bills.slice(0, i + 1).reduce((a, y) => a + (y.gross || 0), 0), holdTo = bills.slice(0, i + 1).reduce((a, y) => a + (y.hold || 0), 0);
  w.document.open(); w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(x.no)}</title><style>${PRINT_CSS}</style></head><body><div class="bar"><button onclick="print()">🖨 Print / Save as PDF</button></div>
    ${printHead(`Progress billing · ${esc(x.no)}`, co)}<div class="grid">${F('Project', `${p.no} · ${p.name}`)}${F('Client', p.client)}${F('Site', p.addr)}${F('Job code', p.jobCode)}${F('Bill date', dLong(x.date))}${F('Status', x.status + (x.qb ? ' · QB #' + x.qb : ''))}</div>
    <table><thead><tr><th>Line</th><th class="n">Value</th><th class="n">Previous %</th><th class="n">To date %</th><th class="n">To date</th><th class="n">This bill</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td>${esc(r.s.name)}</td><td class="n">${money2(r.s.value)}</td><td class="n">${r.was}%</td><td class="n">${r.to}%</td><td class="n">${money2(r.todate)}</td><td class="n"><b>${money2(r.amt)}</b></td></tr>`).join('')}</tbody></table>
    <table class="sum"><tbody><tr><td>This bill (work done)</td><td class="n">${money2(x.gross)}</td></tr><tr><td>Less holdback ${+p.holdPct || 0}%</td><td class="n">−${money2(x.hold)}</td></tr><tr><td><b>Amount to invoice</b></td><td class="n"><b>${money2(x.net)}</b></td></tr><tr><td>GST 5%</td><td class="n">${money2(x.gst)}</td></tr><tr><td><b>Total with GST</b></td><td class="n"><b>${money2(x.net + x.gst)}</b></td></tr></tbody></table>
    <p class="small">Contract with change orders ${money2(revised(p))} · billed to date ${money2(toDate)} · holdback kept to date ${money2(holdTo)} · left to bill ${money2(revised(p) - toDate)}</p></body></html>`); w.document.close();
}

/* Punch list & close-out. */
function punchTab(el, p) {
  const L = p.punch || [], open = L.filter(x => !x.done), sub = p.subDone, rel = p.holdRel || null, hold = (p.bills || []).reduce((a, x) => a + (x.hold || 0), 0);
  const close = [['Punch list done', !open.length && L.length > 0], ['Final walkthrough with the client', (boardOf(p).phases || []).some(x => (x.tasks || []).some(k => /walkthrough/i.test(k.t) && k.done))], ['As-built photos in a daily log', logsOf(p).some(l => l.nPhotos)],
    ['All change orders decided', !(p.cos || []).some(c => ['Draft', 'Sent'].includes(c.status))], ['Last progress bill invoiced', (p.bills || []).length > 0 && (p.bills || []).every(x => x.status === 'Invoiced')], ['Substantial completion date set', !!sub], ['Holdback % and release date set', p.holdPct != null && (!(+p.holdPct) || !!p.holdRel)]];
  el.innerHTML = `<div class="pjgrid"><div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Punch list <span class="small muted">· ${open.length} open</span></h3></div>
      ${L.map((x, i) => `<label class="chk"><input type="checkbox" data-pu="${i}" ${x.done ? 'checked' : ''} style="width:auto"> <span class="${x.done ? 'muted' : ''}">${esc(x.t)}</span>${x.who ? ` <span class="small muted">· ${esc(first(x.who))}</span>` : ''}</label>`).join('') || '<p class="small muted">Nothing on the punch list.</p>'}
      <div class="row" style="gap:6px;margin-top:6px"><input id="puN" placeholder="+ Add an item, e.g. Re-set 3 pavers by the gate" style="flex:1"><button class="btn sm" type="button" id="puA">Add</button></div></div>
    <div class="card"><h3 style="margin-top:0">Close-out</h3>${close.map(([t, ok]) => `<div class="small">${ok ? '✅' : '⬜'} ${esc(t)}</div>`).join('')}
      <p class="small" style="margin-top:8px">${sub ? `Substantially complete <b>${dLong(sub)}</b>. ` : 'When the work is substantially done, set the status to <b>Substantially complete</b>. '}${hold ? `Holdback kept: <b>${money(hold)}</b>. ` : ''}${rel ? `Holdback release date: <b>${dLong(rel)}</b>.` : 'No holdback release date set yet: add it in <b>Edit details</b> from your contract terms.'}</p></div></div>`;
  $$('[data-pu]', el).forEach(c => c.onchange = () => { const L2 = [...L]; L2[+c.dataset.pu] = { ...L2[+c.dataset.pu], done: c.checked, doneBy: me(), doneAt: Date.now() }; saveP(p, { punch: L2 }); });
  $('#puA').onclick = () => { const v = $('#puN').value.trim(); if (!v) return; saveP(p, { punch: [...L, { id: nid(), t: v, done: false, by: me(), at: Date.now() }] }); };
}

/* ---------- Printing ---------- */
const F = (l, v) => v ? `<div class="f"><span>${esc(l)}</span><b>${esc(v)}</b></div>` : '';
const printHead = (t, co) => `<header><img src="${esc(new URL('logo.png', location.href).href)}" alt=""><div class="t"><h1>${t}</h1><div class="s">${esc(co.name || 'Heninger Landscaping')} · ${esc(co.phone || '403-453-1466')} · ${esc(co.email || 'admin@heningerlandscaping.com')}</div></div></header>`;
const PRINT_CSS = `@page{size:letter;margin:.5in}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font:11px/1.4 "Segoe UI",-apple-system,Arial,sans-serif;color:#1a1a1a;margin:0}
  header{display:flex;align-items:center;gap:14px;border-bottom:2.5px solid #1f3b2d;padding-bottom:8px;margin-bottom:12px}header img{height:46px}header .t{flex:1}h1{font-size:18px;margin:0;color:#1f3b2d}h2{font-size:14px;margin:14px 0 4px;color:#1f3b2d}.s{color:#555;font-size:10.5px}
  .grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px 16px;margin-bottom:8px}.f span{display:block;font-size:9px;text-transform:uppercase;letter-spacing:.4px;color:#666;font-weight:700}.f b{font-size:11.5px}
  .desc{font-size:12.5px;white-space:pre-wrap;border-left:3px solid #1f3b2d;padding-left:10px}table{width:100%;border-collapse:collapse;margin:8px 0}th{background:#eef3ef;color:#1f3b2d;font-size:9px;text-transform:uppercase;text-align:left;padding:4px 6px;border-bottom:1.5px solid #1f3b2d}
  td{padding:5px 6px;border-bottom:1px solid #d5dcd6}.n{text-align:right;white-space:nowrap}.sum{width:55%;margin-left:auto}.small{font-size:10px;color:#444}
  .sig{display:grid;grid-template-columns:1fr 1fr 1fr;gap:18px;margin-top:34px}.sig div{border-top:1px solid #444;padding-top:3px;font-size:9.5px;color:#444}
  .bar{margin-bottom:10px}.bar button{font:inherit;font-size:12px;padding:7px 16px;border-radius:8px;border:0;background:#1f5fa8;color:#fff;font-weight:700;cursor:pointer}@media print{.bar{display:none}}`;

/* ---------- Crew app: 🏗️ My projects ---------- */
export const myProjects = () => Object.entries(P.boards).map(([id, b]) => ({ id, ...b })).filter(b => b.status !== 'Closed' && (b.crewIds || []).includes(me()));
export function crewProjects() {
  const L = myProjects();
  const d = dlg('🏗️ My projects', L.map(b => { const done = pctDone(b.phases); const t = ymd(), now = (b.phases || []).filter(x => x.start <= t && x.end >= t);
    return `<button type="button" class="poitem pjcrew" data-cpj="${esc(b.id)}"><b>${esc(b.name)}</b> <span class="small muted">${esc(b.no)}${b.addr ? ' · ' + esc(b.addr) : ''}</span>
      <span class="pjbar"><i style="width:${Math.round(done * 100)}%"></i></span><span class="small">${pct(done)} done${now.length ? ' · today: ' + esc(now.map(x => x.name).join(', ')) : ''}</span></button>`; }).join('') || '<p class="muted">You’re not on any projects right now.</p>', [{ label: 'Close' }]);
  $$('[data-cpj]', d).forEach(x => x.onclick = () => crewProject(x.dataset.cpj));
}
function crewProject(id) {
  const b = P.boards[id]; if (!b) return; const t = ymd(), ph = b.phases || [];
  const d = dlg(b.name, `<p class="small muted" style="margin-top:0">${esc(b.no)}${b.addr ? ' · ' + esc(b.addr) : ''}${b.foreman ? ' · Foreman ' + esc(pn(b.foreman)) : ''}</p>
    <button type="button" class="btn primary full" id="cpLog" style="margin-bottom:10px">📝 Today’s daily log</button>
    ${ph.map((x, i) => { const now = x.start <= t && x.end >= t;
      return `<div class="phcard ${now ? 'now' : ''}"><div class="row" style="justify-content:space-between;gap:6px"><b>${now ? '▶ ' : ''}${esc(x.name)}</b><span class="small muted">${dLong(x.start)} → ${dLong(x.end)} · ${+x.pct || 0}%</span></div>
        ${(x.tasks || []).map((k, j) => `<label class="chk"><input type="checkbox" data-ctk="${i}.${j}" ${k.done ? 'checked' : ''} style="width:auto"> <span class="${k.done ? 'muted' : ''}">${esc(k.t)}</span></label>`).join('')}</div>`; }).join('') || '<p class="muted">No schedule yet.</p>'}`, [{ label: 'Close' }]);
  $('#cpLog', d).onclick = () => logForm(id);
  $$('[data-ctk]', d).forEach(c => c.onchange = async () => { const [i, j] = c.dataset.ctk.split('.').map(Number), cl = JSON.parse(JSON.stringify(ph)); Object.assign(cl[i].tasks[j], { done: c.checked, by: me(), at: Date.now() });
    try { await CX.backend.set('projboard/' + id, { phases: cl, updBy: me(), updAt: Date.now() }, { merge: true }); P.boards[id] = { ...b, phases: cl }; } catch (e) { toast(errText(e), 'bad'); c.checked = !c.checked; } });
}
export const projView = () => P.cur ? 'project' : 'list';
export const openProjectId = id => { P.cur = P.list.find(x => x.id === id) || { id, pending: true }; P.tab = 'over'; };
