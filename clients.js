// Customer profiles (Sales & Invoicing → Customers): one page per customer with their contacts, sites and job codes,
// contracts and jobs (quotes, work in progress, invoiced). Contacts are kept in clients/{id}:
//   { name, contacts: [{ id, name, role, phone, email, siteIds: [], props: [], src }], props: [{ name, addr, siteId, summer, summerEnd, winter, winterEnd }], notes, at, by }
// A customer is matched by name to the sites' owner, the contracts' customer and the jobs' client.
import { $, $$, esc, day, toast, errText, twoTap, slug } from './common.js';
import { CI, clientNames, clientSites } from './contracts.js';
import { estimatesFor, openEstimate, estFlags } from './estimates.js';
import { nameScore } from './dupcheck.js';

const K = { list: [], q: '', open: null, filt: '' };
let CX = null;
const lc = x => String(x || '').trim().toLowerCase();
const siteAddr = st => st ? ((st.addresses || [])[0] || st.address || '') : '';
export function startClients(ctx) { CX = ctx;
  CI.poNeed = name => { const r = recOf(name); return r && r.poReq ? { note: r.poNote || '' } : null; };   // the job page and Jobs list ask this for the "needs a PO #" reminder
  return ctx.backend.watchList('clients', [], l => { K.list = l; if (ctx.tab() === 'contracts') ctx.draw(); }, () => {}); }
// Routes (read only): a site's routes by their label, with the route colour.
// The "All sites" checking route covers every site, so it isn't shown. "Route 2" gets its plan in front: Plow Route 2, Drive lanes Route 2.
const PLAN_N = { plow: 'Plow', drivelanes: 'Drive lanes', sidewalk: 'Sidewalk', sanding: 'Sanding', day: 'Day crew', heavy: 'Heavy snow check' }, PLAN_O = ['plow', 'drivelanes', 'sidewalk', 'heavy', 'sanding', 'day'];
const liveRoutes = () => ((CX.routes && CX.routes()) || []).filter(r => !r.temp && !r.archived && r.plan !== 'checks').sort((a, b) => (PLAN_O.indexOf(a.plan) + 1 || 99) - (PLAN_O.indexOf(b.plan) + 1 || 99) || String(a.label || '').localeCompare(String(b.label || ''), undefined, { numeric: true }));
const rLab = r => { const l = r.label || r.name || r.id; return /^route\b/i.test(l) && PLAN_N[r.plan] ? `${PLAN_N[r.plan]} ${l}` : l; };
const routesOf = ids => { ids = [].concat(ids); return liveRoutes().filter(r => (r.stops || []).some(x => ids.includes(x.siteId))); };
const rTags = rs => rs.length ? rs.map(r => `<span class="rtag" style="--rc:${esc(r.color || '#6b7280')}">${esc(rLab(r))}</span>`).join(' ') : '<span class="muted">—</span>';
const recOf = name => K.list.find(c => lc(c.name) === lc(name)) || null;
const allNames = () => { const m = new Map(); [...clientNames(), ...K.list.map(c => c.name)].forEach(n => { if (n && !m.has(lc(n))) m.set(lc(n), n); }); return [...m.values()].sort((a, b) => a.localeCompare(b)); };
// Everything we know about one customer.
function gather(name) {
  const sites = clientSites(name), ids = new Set(sites.map(s => s.id)), rec = recOf(name) || { name, contacts: [], props: [] };
  const contracts = CI.contracts().filter(c => lc(c.customer) === lc(name) || (c.siteIds || []).some(id => ids.has(id)));
  const jobs = CI.jobs().filter(o => lc(o.client) === lc(name) || (o.siteId && ids.has(o.siteId)));
  return { name, rec, sites, contracts, jobs };
}
const tel = p => String(p || '').replace(/ext.*$/i, '').replace(/[^\d+]/g, '');
const save = async (name, patch) => { const r = recOf(name), id = r ? r.id : 'cl-' + slug(name); const d = { name, ...(r || {}), ...patch, at: Date.now(), by: CX.me() }; delete d.id; await CX.backend.set('clients/' + id, d); };

/* ---------- The list ---------- */
export function custView(el) {
  if (K.rec) return recView(el, () => { K.rec = false; custView(el); });
  if (K.tidy) return tidyView(el);
  if (K.open) return profile(el, K.open);
  const q = lc(K.q), rows = allNames().map(gather).filter(g => !q || [g.name, ...g.sites.map(s => s.name + ' ' + (s.jobCode || '') + ' ' + siteAddr(s)), ...(g.rec.contacts || []).map(c => c.name + ' ' + c.email), ...routesOf(g.sites.map(x => x.id)).map(rLab)].join(' ').toLowerCase().includes(q))
    .filter(g => !K.filt || (K.filt === 'nocon' ? !(g.rec.contacts || []).length : K.filt === 'active' ? g.contracts.length || g.jobs.some(o => o.status !== 'Closed') : true));
  const nNo = allNames().filter(n => !((recOf(n) || {}).contacts || []).length).length;
  const chip = (k, l) => `<button type="button" class="btn sm ${K.filt === k ? 'primary' : ''}" data-cf="${k}">${l}</button>`;
  el.innerHTML = `<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h2 style="margin:0">Customers</h2><div class="row" style="gap:6px">
      <button class="btn primary" type="button" id="cuTidy">🧹 Tidy customer names${(() => { const n = tidyGroups().length; return n ? ` (${n})` : ''; })()}</button><button class="btn" type="button" id="cuRec">🔗 Reconcile names &amp; codes</button><label class="btn">Import client list (.xlsx)<input type="file" id="cuImp" accept=".xlsx,.xlsm" hidden></label><button class="btn primary" type="button" id="cuNew">+ New customer</button></div></div>
    <p class="small muted">Each customer’s contacts, sites and job codes, contracts and jobs in one place. Tap a customer to open their profile.</p>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:8px 0">${chip('', `All (${allNames().length})`)}${chip('active', 'With work this season')}${chip('nocon', `No contacts yet (${nNo})`)}
      <input id="cuQ" type="search" placeholder="Search customer, site, job code, contact" value="${esc(K.q)}" style="flex:1 1 220px;width:auto"></div>
    <div class="tscroll"><table class="t"><thead><tr><th>Customer</th><th>Main contact</th><th style="text-align:right">Sites</th><th style="text-align:right">Contracts</th><th style="text-align:right">Open jobs</th></tr></thead><tbody>
    ${rows.map(g => { const c0 = (g.rec.contacts || [])[0], oj = g.jobs.filter(o => o.status !== 'Closed' && o.bill !== 'Invoiced - Final').length;
      return `<tr><td><button type="button" class="link" data-cu="${esc(g.name)}" style="padding-left:0;text-align:left"><b>${esc(g.name)}</b></button>${g.sites.length ? `<div class="small muted">${esc(g.sites.slice(0, 3).map(s => s.jobCode || s.name).join(' · '))}${g.sites.length > 3 ? ' …' : ''}</div>` : ''}</td>
        <td class="small">${c0 ? `${esc(c0.name)}${c0.phone ? `<div>${esc(c0.phone)}</div>` : ''}${(g.rec.contacts || []).length > 1 ? `<div class="muted">+${g.rec.contacts.length - 1} more</div>` : ''}` : '<span class="tag amber" style="margin-left:0">No contact</span>'}</td>
        <td style="text-align:right">${g.sites.length}</td><td style="text-align:right">${g.contracts.length}</td><td style="text-align:right">${oj || ''}</td></tr>`; }).join('') || '<tr><td colspan="5" class="muted">No customers match.</td></tr>'}</tbody></table></div>`;
  const redo = () => custView(el);
  $('#cuRec', el).onclick = () => { K.rec = true; redo(); window.scrollTo(0, 0); };
  $('#cuTidy', el).onclick = () => { K.tidy = true; redo(); window.scrollTo(0, 0); };
  $$('[data-cf]', el).forEach(b => b.onclick = () => { K.filt = b.dataset.cf; redo(); });
  let t; $('#cuQ', el).oninput = e => { clearTimeout(t); t = setTimeout(() => { K.q = e.target.value; redo(); const i = $('#cuQ', el); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); };
  $$('[data-cu]', el).forEach(b => b.onclick = () => { K.open = b.dataset.cu; redo(); window.scrollTo(0, 0); });
  $('#cuNew', el).onclick = () => CX.dialog('New customer', `<label class="f" for="cuN">Customer name</label><input id="cuN" placeholder="e.g. Kennington Properties">`, [{ label: 'Cancel' }, { label: 'Add', cls: 'primary', run: async d => {
    const n = $('#cuN').value.trim(); if (!n) return toast('Type the name', 'bad'); if (allNames().some(x => lc(x) === lc(n))) { d.close(); K.open = allNames().find(x => lc(x) === lc(n)); return redo(); }
    try { await save(n, { contacts: [], props: [] }); d.close(); K.open = n; redo(); } catch (e) { toast(errText(e), 'bad'); } } }]);
  $('#cuImp', el).onchange = () => { const f = $('#cuImp', el).files[0]; $('#cuImp', el).value = ''; if (f) importList(f, redo).catch(e => toast('Could not read that file: ' + errText(e), 'bad')); };
}

/* ---------- One customer ---------- */
const ST_TAG = st => st === 'Ready to Invoice' ? 'amber' : st === 'Closed' ? 'grey' : ['Approved', 'In Progress'].includes(st) ? 'green' : st === 'Complete - Pending Review' ? 'blue' : '';
function profile(el, name) {
  const g = gather(name), cons = g.rec.contacts || [], props = g.rec.props || [], back = () => { K.open = null; custView(el); };
  const end = e => !e || /^n\/a$/i.test(e) ? '' : /^\d{4}-\d\d-\d\d$/.test(e) ? ', ends ' + esc(e) : ` <span class="tag ${/cancel|expir/i.test(e) ? 'red' : 'grey'}">${esc(e)}</span>`;
  const one = (ic, lab, v, e) => v && !/^no$|^n\/a$/i.test(v) ? `${ic} ${esc(lab)}${/^yes$/i.test(v) ? '' : ': ' + esc(v)}${end(e)}` : '';
  const svc = p => [one('☀️', 'Summer', p.summer, p.summerEnd), one('❄️', 'Winter', p.winter, p.winterEnd)].filter(Boolean).join('<br>');
  const propOf = st => props.find(p => p.siteId === st.id), loose = props.filter(p => !p.siteId || !g.sites.some(s => s.id === p.siteId));
  const conFor = id => cons.filter(c => (c.siteIds || []).includes(id));
  const quotes = g.jobs.filter(o => ['Estimating', 'Quote Sent'].includes(o.status)), work = g.jobs.filter(o => !quotes.includes(o));
  const emails = [...new Set(cons.map(c => c.email).filter(Boolean))];
  const jobRow = o => `<tr><td><button type="button" class="link" data-cj="${esc(o.id)}" style="padding-left:0;text-align:left">${esc(o.name)}</button><div class="small muted">${esc(o.desc || '')}</div></td><td class="small">${esc(o.jobType || '')}</td><td class="small">${esc(o.jobCode || '')}</td>
    <td><span class="tag ${ST_TAG(o.status)}" style="margin-left:0">${esc(o.status || '')}</span>${o.bill ? `<div class="small">${esc(o.bill)}${o.invDate ? ' ' + esc(o.invDate) : ''}</div>` : ''}</td><td class="small">${esc(o.created || '')}</td></tr>`;
  el.innerHTML = `<button type="button" class="btn sm" id="cuBack">‹ All customers</button>
    <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:8px"><h2 style="margin:0">${esc(name)} <button type="button" class="link small" id="cuRen">✎ Change name</button></h2>
      <div class="row" style="gap:6px">${emails.length ? `<a class="btn" href="mailto:${esc(emails.join(','))}">✉️ Email ${emails.length > 1 ? 'all contacts' : 'contact'}</a>` : ''}<button type="button" class="btn primary" id="cuAddC">+ Contact</button></div></div>
    <p class="small muted">${g.sites.length} site${g.sites.length === 1 ? '' : 's'} · ${g.contracts.length} contract${g.contracts.length === 1 ? '' : 's'} · ${g.jobs.length} job${g.jobs.length === 1 ? '' : 's'}${quotes.length ? ` · ${quotes.length} quote${quotes.length === 1 ? '' : 's'} open` : ''}</p>
    <div class="card" style="${g.rec.poReq ? 'border-left:5px solid var(--bad)' : ''}"><label style="display:flex;gap:8px;align-items:center;margin:0;font-weight:700"><input type="checkbox" id="cuPo" style="width:auto;margin:0" ${g.rec.poReq ? 'checked' : ''}> 🧾 Needs a PO # on every invoice</label>
      <input id="cuPoN" placeholder="PO note, e.g. Email Lisa for the PO before invoicing" value="${esc(g.rec.poNote || '')}" style="margin-top:6px" ${g.rec.poReq ? '' : 'hidden'}><div class="small muted">When ticked, a red reminder shows on this customer’s jobs.</div></div>
    <div class="card"><h3 style="margin-top:0">👤 Contacts</h3>${cons.length ? `<div class="cucons">${cons.map(c => `<div class="cucon"><div class="row" style="justify-content:space-between;gap:6px"><b>${esc(c.name || '(no name)')}</b><button type="button" class="link small" data-ce="${esc(c.id)}">✎ Edit</button></div>
        ${c.role ? `<div class="small muted">${esc(c.role)}</div>` : ''}${c.phone ? `<div><a href="tel:${esc(tel(c.phone))}">📞 ${esc(c.phone)}</a></div>` : ''}${c.email ? `<div><a href="mailto:${esc(c.email)}">✉️ ${esc(c.email)}</a></div>` : ''}
        ${g.sites.length > 2 && g.sites.every(st => (c.siteIds || []).includes(st.id)) ? `<div class="small muted">All ${g.sites.length} sites</div>` : (c.siteIds || []).length || (c.props || []).length ? `<div class="small muted">For: ${esc([...(c.siteIds || []).map(id => (CX.sites()[id] || {}).name).filter(Boolean), ...(c.props || [])].join(', '))}</div>` : '<div class="small muted">All sites</div>'}</div>`).join('')}</div>` : '<p class="muted">No contacts yet. Tap <b>+ Contact</b>, or import the client list.</p>'}</div>
    <div class="card"><h3 style="margin-top:0">📍 Sites & job codes</h3>${g.sites.length ? `<div class="tscroll"><table class="t"><thead><tr><th>Site</th><th>Address</th><th>Job code</th><th>Routes</th><th>Service (client list)</th><th>Contact</th></tr></thead><tbody>${g.sites.map(st => `<tr><td><b>${esc(st.name)}</b></td><td class="small">${esc(siteAddr(st))}</td><td>${esc(st.jobCode || '—')}</td><td class="small">${rTags(routesOf(st.id))}</td><td class="small">${propOf(st) ? svc(propOf(st)) || '—' : '<span class="muted">—</span>'}</td><td class="small">${esc(conFor(st.id).map(c => c.name).join(', '))}</td></tr>`).join('')}</tbody></table></div>`
      : `<p class="muted">No sites in the Address Book have <b>${esc(name)}</b> as their owner.</p>`}
      ${loose.length ? `<h4 style="margin:12px 0 4px">On the client list but not matched to a site</h4><p class="small muted" style="margin-top:0">Add these in the Address Book with ${esc(name)} as the owner, or check the address, then import the list again.</p><ul class="small">${loose.map(p => `<li><b>${esc(p.name)}</b> ${esc(p.addr || '')}${svc(p) ? ' · ' + svc(p) : ''}</li>`).join('')}</ul>` : ''}</div>
    <div class="card"><h3 style="margin-top:0">📄 Contracts</h3>${g.contracts.length ? `<div class="tscroll"><table class="t"><thead><tr><th>Contract</th><th>Type</th><th>Job code</th><th>Season &amp; dates</th><th>Documents</th></tr></thead><tbody>${g.contracts.map(c => { const se = CI.seasonOf(c), w = ['winter', 'both', 'year'].includes(se), sm = ['summer', 'both'].includes(se);
      return `<tr><td><button type="button" class="link" data-cc="${esc(c.id)}" style="padding-left:0;text-align:left">${esc(c.name)}</button>${c.po ? `<div class="small muted">PO ${esc(c.po)}</div>` : ''}</td><td class="small">${esc(CI.TYPES[c.type] || c.type || '')}</td><td>${esc(c.jobCode || '—')}</td>
      <td class="small">${esc(CI.SEASONS[se])}${w ? `<div>${se === 'year' ? '' : '❄️ '}${esc(c.start || '?')} to ${esc(c.end || '?')}</div>` : ''}${sm ? `<div>☀️ ${esc(c.sStart || '?')} to ${esc(c.sEnd || '?')}</div>` : ''}</td>
      <td>${(c.docs || []).map((f, i) => `<button type="button" class="btn sm" data-cdoc="${esc(c.id)}|${i}">📄 ${esc(f.name)}</button>`).join(' ') || '<span class="small muted">None yet</span>'}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="muted">No contracts.</p>'}</div>
    ${(() => { const es = estimatesFor(name); if (!es.length) return ''; const m = v => '$' + Math.round(+v || 0).toLocaleString();
      return `<div class="card"><h3 style="margin-top:0">📐 Estimates</h3><div class="tscroll"><table class="t"><tbody>${es.map(e => { const f = estFlags(e);
        return `<tr><td><button type="button" class="link" data-cest="${esc(e.id)}" style="padding-left:0;text-align:left"><b>${esc(e.no)}</b></button> ${esc(e.title || '')}<div class="small muted">${esc(e.addr || '')}</div></td><td class="n">${m(e.price)}</td>
          <td><span class="tag ${{ Draft: '', Sent: 'amber', Won: 'green', Lost: 'red' }[e.status] || ''}" style="margin-left:0">${esc(e.status)}</span>${f.exp ? ' <span class="tag red">Expired</span>' : f.fu ? ' <span class="tag amber">📞 Follow up</span>' : ''}${e.status === 'Lost' && e.lost ? `<div class="small muted">${esc(e.lost.why || '')}${e.lost.note ? ': ' + esc(e.lost.note) : ''}</div>` : ''}</td></tr>`; }).join('')}</tbody></table></div></div>`; })()}
    <div class="card"><h3 style="margin-top:0">🧾 Quotes</h3>${quotes.length ? `<table class="t"><tbody>${quotes.map(jobRow).join('')}</tbody></table>` : '<p class="muted">No open quotes.</p>'}</div>
    <div class="card"><h3 style="margin-top:0">🛠 Jobs</h3>${work.length ? `<div class="tscroll"><table class="t"><thead><tr><th>Job</th><th>Type</th><th>Job code</th><th>Status</th><th>Created</th></tr></thead><tbody>${work.map(jobRow).join('')}</tbody></table></div>` : '<p class="muted">No jobs.</p>'}</div>
    <div class="card"><h3 style="margin-top:0">📝 Notes</h3><textarea id="cuNotes" rows="3" placeholder="Billing preferences, gate codes, how they like to be contacted…">${esc(g.rec.notes || '')}</textarea><div class="small muted" id="cuNs"></div></div>`;
  const redo = () => profile(el, name);
  $('#cuBack', el).onclick = back;
  $('#cuAddC', el).onclick = () => editCon(name, null, redo);
  $$('[data-ce]', el).forEach(b => b.onclick = () => editCon(name, cons.find(c => c.id === b.dataset.ce), redo));
  $$('[data-cj]', el).forEach(b => b.onclick = () => CI.openJob(b.dataset.cj));
  $$('[data-cest]', el).forEach(b => b.onclick = () => { openEstimate(b.dataset.cest); CI.goEst(); });
  $$('[data-cc]', el).forEach(b => b.onclick = () => CI.openContract(b.dataset.cc));
  $$('[data-cdoc]', el).forEach(b => b.onclick = () => { const [id, i] = b.dataset.cdoc.split('|'), c = g.contracts.find(x => x.id === id); CI.openDoc(c && (c.docs || [])[+i], b); });
  $('#cuPo', el).onchange = async e => { const on = e.target.checked; $('#cuPoN', el).hidden = !on; try { await save(name, { poReq: on }); toast(on ? `${name}: PO # needed on every invoice` : 'PO reminder off'); redo(); } catch (er) { toast(errText(er), 'bad'); } };
  $('#cuPoN', el).onchange = async e => { try { await save(name, { poNote: e.target.value.trim() }); toast('PO note saved'); } catch (er) { toast(errText(er), 'bad'); } };
  $('#cuRen', el).onclick = () => renameForm(name, nw => { K.open = nw; profile(el, nw); });
  $('#cuNotes', el).onchange = async e => { try { await save(name, { notes: e.target.value.trim() }); $('#cuNs', el).textContent = 'Saved'; } catch (er) { toast(errText(er), 'bad'); } };
}
// ✎ Change name: the customer's name is matched by text, so it's changed everywhere it's used: the Address Book sites' owner,
// contracts, jobs (with a line in each job's history) and the customer page. If the new name is another customer already, the two are joined.
// Everything that changes when customer `name` becomes `nw` (sites' owner, contracts, jobs, estimates, the customer page).
// If `nw` is a customer page already, the two pages are joined. po: true also ticks "Needs a PO #".
function renameOps(name, nw, po) {
  const now = Date.now(), by = CX.me(), ops = [], same = x => lc(x) === lc(name);
  Object.values(CX.sites()).filter(st => same(st.owner)).forEach(st => ops.push({ op: 'update', path: 'sites/' + st.id, data: { owner: nw } }));
  CI.contracts().filter(c => same(c.customer)).forEach(c => ops.push({ op: 'update', path: 'contracts/' + c.id, data: { customer: nw } }));
  CI.jobs().filter(o => same(o.client)).forEach(o => ops.push({ op: 'update', path: 'oneoffs/' + o.id, data: { client: nw, log: [...(o.log || []), { by, at: now, note: `Client renamed: ${name} → ${nw}` }].slice(-30) } }));
  estimatesFor(name).forEach(e => ops.push({ op: 'update', path: 'estimates/' + e.id, data: { client: nw } }));
  const a = recOf(name), b = lc(name) !== lc(nw) ? recOf(nw) : null;
  if (a && b && a.id !== b.id) {
    ops.push({ op: 'set', path: 'clients/' + b.id, data: { name: nw, contacts: [...(b.contacts || []), ...(a.contacts || [])], props: [...(b.props || []), ...(a.props || [])], notes: [b.notes, a.notes].filter(Boolean).join('\n'), poReq: !!(a.poReq || b.poReq || po), poNote: b.poNote || a.poNote || '', at: now, by } });
    ops.push({ op: 'delete', path: 'clients/' + a.id });
  } else if (a) ops.push({ op: 'update', path: 'clients/' + a.id, data: { name: nw, ...(po ? { poReq: true } : {}), at: now, by } });
  else if (po && !b) ops.push({ op: 'set', path: 'clients/cl-' + (slug(nw) || 'x'), data: { name: nw, contacts: [], props: [], notes: '', poReq: true, poNote: '', at: now, by } });
  else if (po && b) ops.push({ op: 'update', path: 'clients/' + b.id, data: { poReq: true, at: now, by } });
  return ops;
}
const runOps = async ops => { for (let i = 0; i < ops.length; i += 400) await CX.backend.batch(ops.slice(i, i + 400)); };
// Names that carry billing notes ("Wajax Power Systems new PO ea. Time"): the clean name, and whether it said PO.
const PO_TAIL = /\s*[-–(,:]*\s*(?:\(?\s*)?(?:new\s+|needs?\s+(?:a\s+)?)?p\.?\s?o\.?\b.*$/i;
const cleanName = n => { const m = String(n || '').match(PO_TAIL); return { name: (m ? n.slice(0, m.index) : n).trim().replace(/\s+/g, ' ') || n, po: !!m }; };
// Groups of names that look like the same customer (close names, or one name with a PO note on it).
function tidyGroups() {
  const names = allNames(), cl = names.map(n => cleanName(n).name), par = names.map((_, i) => i), f = i => par[i] === i ? i : (par[i] = f(par[i]));
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) if (nameScore(cl[i], cl[j]) >= 0.75) par[f(i)] = f(j);
  const g = {}; names.forEach((n, i) => { (g[f(i)] = g[f(i)] || []).push(n); });
  return [...Object.values(g).filter(x => x.length > 1), ...names.filter(n => cleanName(n).po && !Object.values(g).some(x => x.length > 1 && x.includes(n))).map(n => [n])]
    .filter(x => !K.skip || !x.every(n => K.skip.has(n)));
}
// 🧹 Tidy customer names: each group of look-alike names. Pick the one to keep (you can fix its spelling), tick the ones to merge into it.
// Merging changes them everywhere (Address Book, contracts, jobs, estimates, customer pages). Names left unticked aren't touched.
function tidyView(el) {
  const G = tidyGroups(), use = n => ({ sites: Object.values(CX.sites()).filter(s => lc(s.owner) === lc(n)).length, cons: CI.contracts().filter(c => lc(c.customer) === lc(n)).length, jobs: CI.jobs().filter(o => lc(o.client) === lc(n)).length });
  const useTxt = n => { const u = use(n); return [u.sites && `${u.sites} site${u.sites > 1 ? 's' : ''}`, u.cons && `${u.cons} contract${u.cons > 1 ? 's' : ''}`, u.jobs && `${u.jobs} job${u.jobs > 1 ? 's' : ''}`].filter(Boolean).join(' · ') || 'not used'; };
  const best = g => g.slice().sort((a, b) => { const ua = use(a), ub = use(b); return (ub.sites * 3 + ub.cons * 2 + ub.jobs) - (ua.sites * 3 + ua.cons * 2 + ua.jobs) || cleanName(b).name.length - cleanName(a).name.length; })[0];   // most used, then the fullest name
  el.innerHTML = `<button type="button" class="btn sm" id="tdBack">‹ All customers</button><h2 style="margin:8px 0 2px">🧹 Tidy customer names</h2>
    <p class="small muted">Each box is names that look like the same customer. Pick the one to <b>keep</b> (fix its spelling in the box if you like), tick the ones to <b>merge</b> into it, then tap Merge. They change everywhere: Address Book, contracts, jobs, estimates and customer pages. Names with “PO” notes in them get the note taken off and <b>🧾 Needs a PO #</b> ticked instead. Different companies with similar names (e.g. two Wajax branches): just leave them unticked.</p>
    ${G.length ? G.map((g, gi) => { const k = best(g), cn = cleanName(k), anyPo = g.some(n => cleanName(n).po);
      return `<div class="card tdg" data-g="${gi}"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end"><div style="flex:1 1 260px"><label class="f">Keep this name</label><input class="tdN" value="${esc(cn.name)}"></div>
        <label style="display:flex;gap:6px;align-items:center;margin:0 0 8px"><input type="checkbox" class="tdPo" ${anyPo ? 'checked' : ''} style="width:auto;margin:0"> 🧾 Needs a PO # on every invoice</label></div>
        <table class="t" style="margin-top:6px"><tbody>${g.map(n => `<tr><td style="width:70px"><label class="small" style="display:flex;gap:4px;align-items:center;margin:0"><input type="radio" name="tdK${gi}" value="${esc(n)}" ${n === k ? 'checked' : ''} style="width:auto;margin:0"> keep</label></td>
          <td style="width:80px"><label class="small" style="display:flex;gap:4px;align-items:center;margin:0"><input type="checkbox" class="tdM" value="${esc(n)}" checked style="width:auto;margin:0"> merge</label></td><td><b>${esc(n)}</b><div class="small muted">${esc(useTxt(n))}</div></td></tr>`).join('')}</tbody></table>
        <div class="row" style="gap:6px;margin-top:8px"><button type="button" class="btn primary" data-tdgo="${gi}">Merge</button><button type="button" class="btn" data-tdskip="${gi}">Not the same: skip</button></div></div>`; }).join('')
    : '<div class="card"><p>Nothing to tidy: no look-alike customer names. 👍</p></div>'}`;
  $('#tdBack', el).onclick = () => { K.tidy = false; custView(el); };
  $$('.tdg', el).forEach(box => { const gi = +box.dataset.g, g = G[gi];
    $$(`input[name="tdK${gi}"]`, box).forEach(r => r.onchange = () => { $('.tdN', box).value = cleanName(r.value).name; });
    box.querySelector('[data-tdskip]').onclick = () => { K.skip = K.skip || new Set(); g.forEach(n => K.skip.add(n)); tidyView(el); };
    box.querySelector('[data-tdgo]').onclick = async () => {
      const keep = (box.querySelector(`input[name="tdK${gi}"]:checked`) || {}).value, nw = $('.tdN', box).value.trim().replace(/\s+/g, ' '), po = $('.tdPo', box).checked;
      if (!keep || !nw) return toast('Pick the name to keep', 'bad');
      const merge = $$('.tdM', box).filter(c => c.checked).map(c => c.value).filter(n => n !== keep);
      // The kept name first (renamed to the fixed spelling), then each merged name into it.
      let ops = []; if (keep !== nw || po) ops = ops.concat(renameOps(keep, nw, po));
      try { if (ops.length) await runOps(ops);
        for (const n of merge) { const o2 = renameOps(n, nw, false); if (o2.length) await runOps(o2); }
        toast(`${merge.length ? `Merged ${merge.length + 1} names into` : 'Renamed to'} ${nw}`);
        setTimeout(() => tidyView(el), 900); } catch (e) { toast('Couldn’t save: ' + errText(e), 'bad'); } };
  });
}
function renameForm(name, after) {
  const g = gather(name), sites = Object.values(CX.sites()).filter(st => lc(st.owner) === lc(name)), cons = CI.contracts().filter(c => lc(c.customer) === lc(name)), jobs = CI.jobs().filter(o => lc(o.client) === lc(name));
  const d = CX.dialog('✎ Change customer name', `<label class="f" for="cuRN">New name</label><input id="cuRN" value="${esc(name)}">
    <p class="small muted">This changes it on ${sites.length} site${sites.length === 1 ? '' : 's'} in the Address Book, ${cons.length} contract${cons.length === 1 ? '' : 's'} and ${jobs.length} job${jobs.length === 1 ? '' : 's'}. Field tickets already printed keep the old name.</p>
    <p class="small" id="cuRW"></p><div class="small" id="cuRE" style="color:var(--bad)"></div>`,
    [{ label: 'Cancel' }, { label: 'Change name', cls: 'primary', run: async dd => {
      const nw = $('#cuRN').value.trim().replace(/\s+/g, ' ');
      if (!nw) return ($('#cuRE').textContent = 'Type the new name');
      if (nw === name) return dd.close();
      const other = lc(nw) !== lc(name) ? allNames().find(n => lc(n) === lc(nw)) : null, now = Date.now(), by = CX.me(), ops = [];
      sites.forEach(st => ops.push({ op: 'update', path: 'sites/' + st.id, data: { owner: nw } }));
      cons.forEach(c => ops.push({ op: 'update', path: 'contracts/' + c.id, data: { customer: nw } }));
      jobs.forEach(o => ops.push({ op: 'update', path: 'oneoffs/' + o.id, data: { client: nw, log: [...(o.log || []), { by, at: now, note: `Client renamed: ${name} → ${nw}` }].slice(-30) } }));
      const a = recOf(name), b = other ? recOf(other) : null;
      if (a && b && a.id !== b.id) {   // joining two customers: keep everything from both on one page
        const notes = [b.notes, a.notes].filter(Boolean).join('\n');
        ops.push({ op: 'set', path: 'clients/' + b.id, data: { name: nw, contacts: [...(b.contacts || []), ...(a.contacts || [])], props: [...(b.props || []), ...(a.props || [])], notes, poReq: !!(a.poReq || b.poReq), poNote: b.poNote || a.poNote || '', at: now, by } });
        ops.push({ op: 'delete', path: 'clients/' + a.id });
      } else if (a) ops.push({ op: 'update', path: 'clients/' + a.id, data: { name: nw, at: now, by } });
      else if (b) ops.push({ op: 'update', path: 'clients/' + b.id, data: { name: nw, at: now, by } });
      try { for (let i = 0; i < ops.length; i += 400) await CX.backend.batch(ops.slice(i, i + 400));
        jobs.forEach(o => { o.client = nw; }); cons.forEach(c => { c.customer = nw; });
        dd.close(); toast(other ? `Joined with ${nw}` : `Renamed to ${nw}`); after(nw); }
      catch (e) { $('#cuRE').textContent = 'Couldn’t save: ' + errText(e) + '. Nothing was changed if this was the first try; tap Change name again.'; }
    } }]);
  const i = $('#cuRN'); i.oninput = () => { const v = i.value.trim(), o = lc(v) !== lc(name) && allNames().find(n => lc(n) === lc(v)); $('#cuRW').innerHTML = o ? `⚠️ <b>${esc(o)}</b> is already a customer. Saving joins the two into one.` : ''; };
  setTimeout(() => { i.focus(); i.select(); }, 50);
}
function editCon(name, c, after) {
  const isNew = !c; c = c || { id: CX.backend.newId(), name: '', role: '', phone: '', email: '', siteIds: [] };
  const sites = clientSites(name);
  const d = CX.dialog(isNew ? `New contact · ${name}` : `Contact · ${name}`, `<label class="f" for="ccN">Name</label><input id="ccN" value="${esc(c.name)}">
    <label class="f" for="ccR">Role <span class="small muted">(e.g. Property manager, Accounts payable)</span></label><input id="ccR" value="${esc(c.role || '')}">
    <div class="two"><div><label class="f" for="ccP">Phone</label><input id="ccP" type="tel" value="${esc(c.phone || '')}"></div><div><label class="f" for="ccE">Email</label><input id="ccE" type="email" value="${esc(c.email || '')}"></div></div>
    ${sites.length ? `<label class="f">For which sites <span class="small muted">(none ticked = all sites)</span></label><div class="checks" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:4px 8px">${sites.map(s => `<label style="margin:0"><input type="checkbox" data-ccs="${s.id}" ${(c.siteIds || []).includes(s.id) ? 'checked' : ''}> ${esc(s.name)}</label>`).join('')}</div>` : ''}`,
    [{ label: 'Cancel' }, ...(isNew ? [] : [{ label: 'Delete', cls: 'danger', two: 'Tap again to delete', run: async d => { const r = recOf(name); try { await save(name, { contacts: (r.contacts || []).filter(x => x.id !== c.id) }); d.close(); after(); } catch (e) { toast(errText(e), 'bad'); } } }]),
      { label: 'Save', cls: 'primary', run: async d => {
        const n = { ...c, name: $('#ccN').value.trim(), role: $('#ccR').value.trim(), phone: $('#ccP').value.trim(), email: $('#ccE').value.trim(), siteIds: $$('[data-ccs]:checked', d).map(x => x.dataset.ccs) };
        if (!n.name && !n.email && !n.phone) return toast('Add a name, phone or email', 'bad');
        const r = recOf(name), list = [...((r && r.contacts) || [])], i = list.findIndex(x => x.id === c.id); if (i >= 0) list[i] = n; else list.push(n);
        try { await save(name, { contacts: list }); d.close(); after(); } catch (e) { toast(errText(e), 'bad'); } } }]);
  return d;
}

/* ---------- Import the client list (Client_List .xlsx) ---------- */
// Columns: Clients (property) | owner / company | property address | contact | phone | email | Summer | end | Winter | end.
// Each row is matched to an Address Book site by address (street number + street), then by name; the site's owner is the customer.
const norm = s => String(s || '').toLowerCase().replace(/[–—]/g, '-').replace(/(\d+)(st|nd|rd|th)\b/g, '$1').replace(/\b(street|st)\b/g, 'st').replace(/\b(avenue|ave)\b/g, 'ave').replace(/\b(northeast)\b/g, 'ne').replace(/\b(northwest)\b/g, 'nw').replace(/\b(southeast)\b/g, 'se').replace(/\b(southwest)\b/g, 'sw').replace(/[^a-z0-9]+/g, ' ').trim();
const STOPW = new Set(['the', 'and', 'of', 'ltd', 'inc', 'corp', 'properties', 'property', 'st', 'ave', 'se', 'sw', 'ne', 'nw', 'calgary', 'ab', 'alberta', 'centre', 'center', 'building', 'plaza']);
const words = s => norm(s).split(' ').filter(w => w.length > 1 && !STOPW.has(w));
function matchSite(sites, prop, addr) {
  const a = norm(addr), nums = (a.match(/\b\d{1,6}\b/g) || []), aw = words(addr).filter(w => !/^\d+$/.test(w)), first = nums[0];
  let best = null, bs = 0;
  for (const st of sites) {
    const sa = norm([siteAddr(st), ...(st.addresses || [])].join(' ')), sn = norm(st.name), sNums = sa.match(/\b\d{1,6}\b/g) || [];
    let sc = 0;
    // The building number has to match (the first number on either side, e.g. 4950 in "4950 - 110th Ave SE"), then the street.
    if (first && sNums[0] === first) sc += 2 + nums.slice(1).filter(n => sNums.includes(n)).length * 0.5 + aw.filter(w => sa.includes(w)).length * 0.25;
    const pw = words(prop), hit = pw.filter(w => sn.split(' ').includes(w)).length; if (pw.length && hit) sc += hit / pw.length * 2;
    if (sc > bs || (sc === bs && best && st.name.length < best.name.length)) { bs = sc; best = st; }
  }
  return bs >= 2 ? best : null;
}
const cell = v => v == null ? '' : typeof v === 'number' && v > 30000 && v < 80000 ? CI.xDate(v) : String(v).trim();
async function importList(file, after) {
  const wb = await CI.readWorkbook(file), sheet = Object.values(wb).find(rows => (rows || []).some(r => r && /^clients?$/i.test(String(r[0] || '').trim())));
  if (!sheet) throw new Error('no sheet with a “Clients” header in column A');
  const sites = Object.values(CX.sites()).filter(s => s.archived !== true), names = clientNames();
  const known = n => names.find(x => lc(x) === lc(n)) || names.find(x => n && words(x)[0] && words(n)[0] === words(x)[0]);
  const start = sheet.findIndex(r => r && /^clients?$/i.test(String(r[0] || '').trim()));
  const out = new Map(), linked = [], loose = [];
  for (let i = start + 1; i < sheet.length; i++) {
    const r = (sheet[i] || []).map(cell); if (/^company$/i.test(r[0])) break;   // the vendors / subcontractors list below isn't customers
    if (!r.some(Boolean) || (/^residential$/i.test(r[0]) && !r[1])) continue;
    const [A, B, addr, who, phone, email, summer, sEnd, winter, wEnd] = r;
    const prop = /^(earls|avenue)\b/i.test(A) && B ? B : A;   // "Earls - North | Earls 16th Ave": the property is column B
    const st = addr && !/^both$/i.test(addr) ? matchSite(sites, prop, addr) : null;
    const cust = st && st.owner ? st.owner : known(B) || known(A) || known(A.split(/\s+-\s+|\s+/)[0]) || B || A;
    const k = lc(cust); if (!out.has(k)) out.set(k, { name: cust, contacts: [], props: [] }); const c = out.get(k);
    const isProp = addr && !/^both$/i.test(addr);
    if (isProp) { const p = { name: prop, addr, siteId: st ? st.id : null, summer, summerEnd: sEnd, winter, winterEnd: wEnd }; if (!c.props.some(x => lc(x.name) === lc(p.name) && lc(x.addr) === lc(p.addr))) c.props.push(p); (st ? linked : loose).push({ cust, prop, addr }); }
    if (who || email || phone) {
      const key = lc(email) || lc(who); let con = c.contacts.find(x => (lc(x.email) || lc(x.name)) === key);
      if (!con) { con = { id: 'imp-' + slug(cust + '-' + (who || email)), name: who, role: isProp ? '' : B, phone, email, siteIds: [], props: [], src: 'import' }; c.contacts.push(con); }
      if (st && !con.siteIds.includes(st.id)) con.siteIds.push(st.id); else if (!st && isProp && !con.props.includes(prop)) con.props.push(prop);
    }
  }
  const L = [...out.values()], nCon = L.reduce((a, c) => a + c.contacts.length, 0);
  CX.dialog('Import client list', `<p><b>${nCon} contacts</b> for <b>${L.length} customers</b>, and ${linked.length + loose.length} properties: <b>${linked.length} matched to an Address Book site</b>${loose.length ? `, ${loose.length} not matched` : ''}.</p>
    <ul class="small"><li>Each contact is put on the customer that owns the matched site (so “Kennington Properties” goes on your Kennington sites).</li><li>Summer and winter service and contract end dates from the list show on each site in the profile.</li>
    <li>The vendors and subcontractors at the bottom of the list are skipped (they aren’t customers).</li><li>Contacts you added by hand stay; contacts from an earlier import are replaced.</li></ul>
    ${loose.length ? `<details><summary class="small">${loose.length} properties not matched to a site</summary><ul class="small">${loose.map(x => `<li>${esc(x.cust)}: ${esc(x.prop)} · ${esc(x.addr)}</li>`).join('')}</ul></details>` : ''}
    <details><summary class="small">Customers in the file</summary><ul class="small">${L.map(c => `<li><b>${esc(c.name)}</b>: ${c.contacts.length} contact${c.contacts.length === 1 ? '' : 's'}, ${c.props.length} propert${c.props.length === 1 ? 'y' : 'ies'}</li>`).join('')}</ul></details>`,
    [{ label: 'Cancel' }, { label: `Import ${nCon} contacts`, cls: 'primary', run: async d => {
      try { for (const c of L) { const r = recOf(c.name), keep = ((r && r.contacts) || []).filter(x => x.src !== 'import'); await save(c.name, { contacts: [...keep, ...c.contacts], props: c.props, imported: Date.now() }); }
        toast(`Imported ${nCon} contacts for ${L.length} customers`); d.close(); after(); } catch (e) { toast(errText(e), 'bad'); } } }]);
}

/* ---------- Reconcile: customers ↔ Address Book sites ↔ routes ↔ contracts ↔ client list ----------
   Read-only on routes. Lets you tidy each site's owner (customer) name and job code right here; those edits only touch the Address Book. */
const codeP = s => (String(s || '').toUpperCase().match(/^([A-Z]{3})-\d{4}/) || [])[1] || '';
const GEN = new Set(['condo', 'corp', 'corporation', 'plan', 'holdings', 'group', 'co', 'no', 'investments', 'investment', 'management', 'mgmt', 'c', 'o', 'ltd', 'inc']);
const first = n => words(n).filter(w => !/^\d+$/.test(w) && !GEN.has(w))[0] || lc(n);
export function recView(el, back) {
  const sites = Object.values(CX.sites()).filter(s => s.archived !== true).sort((a, b) => (a.owner || '').localeCompare(b.owner || '') || a.name.localeCompare(b.name));
  const onR = id => routesOf(id);
  const cons = CI.contracts(), conOf = id => cons.filter(c => (c.siteIds || []).includes(id));
  const owners = [...new Set(sites.map(s => (s.owner || '').trim()).filter(Boolean))];
  const groups = Object.values(owners.reduce((o, n) => { const k = first(n); (o[k] = o[k] || []).push(n); return o; }, {})).filter(g => g.length > 1);
  const codes = sites.reduce((o, s) => { const k = String(s.jobCode || '').toUpperCase(); if (k) (o[k] = o[k] || []).push(s); return o; }, {});
  const flags = s => { const f = [], k = String(s.jobCode || '').toUpperCase(), on = onR(s.id).length;
    if (!(s.owner || '').trim()) f.push(['red', 'No customer']);
    if (!k) f.push(['red', 'No job code']); else if ((codes[k] || []).length > 1) f.push(['red', 'Code used twice']);
    else if (s.owner && codeP(k) && !first(s.owner).toUpperCase().startsWith(codeP(k)) && !s.owner.toUpperCase().replace(/[^A-Z]/g, '').startsWith(codeP(k))) f.push(['grey', `Code ${codeP(k)} isn’t from “${s.owner}”`]);
    if (on && !conOf(s.id).length) f.push(['amber', 'On a route, no contract']);
    if (!on && !conOf(s.id).length) f.push(['grey', 'Not on a route']);
    return f; };
  const bad = sites.filter(s => flags(s).some(f => f[0] !== 'grey')), L = K.recAll ? sites : bad;
  const loose = K.list.flatMap(c => (c.props || []).filter(p => !p.siteId).map(p => ({ ...p, cust: c.name })));
  const noSite = cons.filter(c => !(c.siteIds || []).length);
  const ownOpts = `<datalist id="rcOwn">${allNames().map(n => `<option value="${esc(n)}">`).join('')}</datalist>`;
  el.innerHTML = `<button type="button" class="btn sm" id="rcBack">‹ Customers</button>
    <h2 style="margin:8px 0 4px">🔗 Reconcile customers, sites, routes and contracts</h2>
    <p class="small muted" style="margin:0 0 8px">Every Address Book site with its customer, job code, the routes it’s on (read only: routes aren’t changed here) and its contract. The routes are the source of truth: site names, addresses and job codes are shown as they are and aren’t changed here. Fix the customer name in a row (it groups sites into one profile), and fix contracts to match the sites: tap a contract to open it.</p>
    ${groups.length ? `<div class="card"><h3 style="margin-top:0">Customer names that look like the same customer (${groups.length})</h3><p class="small muted" style="margin-top:0">Pick one name and make every site use it, so the customer gets one profile.</p>
      ${groups.map(g => `<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin:6px 0">${g.map(n => `<button type="button" class="btn sm" data-rcg="${esc(n)}" data-rcall="${esc(g.join('|'))}" title="Make all of these “${esc(n)}”">${esc(n)} <span class="muted">(${sites.filter(s => s.owner === n).length})</span></button>`).join('')}<span class="small muted">tap the name to keep</span></div>`).join('')}</div>` : ''}
    <div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><h3 style="margin:0">Sites ${K.recAll ? `(all ${sites.length})` : `that need a look (${bad.length} of ${sites.length})`}</h3><button type="button" class="btn sm" id="rcAll">${K.recAll ? 'Only the ones that need a look' : 'Show all sites'}</button></div>
      ${ownOpts}<div class="tscroll"><table class="t"><thead><tr><th>Site</th><th>Customer (owner)</th><th>Job code</th><th>Routes</th><th>Contract</th><th>Check</th></tr></thead><tbody>
      ${L.map(s => { const r = onR(s.id), c = conOf(s.id); return `<tr><td><b>${esc(s.name)}</b><div class="small muted">${esc(siteAddr(s))}</div></td>
        <td><input class="ooin" list="rcOwn" data-rco="${s.id}" value="${esc(s.owner || '')}" placeholder="Customer" style="min-width:170px" aria-label="Customer for ${esc(s.name)}"></td>
        <td><b>${esc(s.jobCode || '—')}</b></td>
        <td class="small">${rTags(r)}</td>
        <td class="small">${c.length ? c.map(x => `<button type="button" class="link" data-rcct="${esc(x.id)}" style="padding-left:0;text-align:left">${esc(x.name)}</button>${x.jobCode && String(x.jobCode).toUpperCase() !== String(s.jobCode || '').toUpperCase() ? ` <span class="tag amber" title="The contract says ${esc(x.jobCode)}">${esc(x.jobCode)}</span>` : ''}`).join('<br>') : '<span class="muted">—</span>'}</td>
        <td>${flags(s).map(([k, t]) => `<span class="tag ${k}" style="margin:0 2px 2px 0">${esc(t)}</span>`).join('') || '<span class="tag green">OK</span>'}</td></tr>`; }).join('') || '<tr><td colspan="6" class="muted">Everything lines up. 👍</td></tr>'}</tbody></table></div></div>
    <div class="sdcols"><div class="card" style="margin:0"><h3 style="margin-top:0">Contracts not linked to a site (${noSite.length})</h3>${noSite.length ? `<ul class="small">${noSite.map(c => `<li><button type="button" class="link" data-rcct="${esc(c.id)}">${esc(c.name)}</button>${c.jobCode ? ' · ' + esc(c.jobCode) : ''}</li>`).join('')}</ul><p class="small muted">Open each one and tick its site, or use <b>Match to sites</b> in Contracts &amp; billing.</p>` : '<p class="muted">None.</p>'}</div>
      <div class="card" style="margin:0"><h3 style="margin-top:0">On the client list, no site (${loose.length})</h3>${loose.length ? `<ul class="small">${loose.map(p => `<li><b>${esc(p.cust)}</b>: ${esc(p.name)} · ${esc(p.addr || '')}</li>`).join('')}</ul><p class="small muted">Add these in the Address Book (or ignore ones you no longer service), then import the client list again.</p>` : '<p class="muted">None.</p>'}</div></div>`;
  const redo = () => recView(el, back);
  $('#rcBack', el).onclick = back; $('#rcAll', el).onclick = () => { K.recAll = !K.recAll; redo(); };
  const put = async (s, patch, what) => { try { await CX.backend.update('sites/' + s.id, patch); Object.assign(s, patch); toast(`${s.name}: ${what}`); redo(); } catch (e) { toast(errText(e), 'bad'); } };
  $$('[data-rco]', el).forEach(i => i.onchange = () => { const s = sites.find(x => x.id === i.dataset.rco), v = i.value.trim(); if (v !== (s.owner || '')) put(s, { owner: v }, 'customer ' + (v || 'cleared')); });
  $$('[data-rcc]', el).forEach(i => i.onchange = () => { const s = sites.find(x => x.id === i.dataset.rcc), v = i.value.trim().toUpperCase();
    if (v && sites.some(x => x.id !== s.id && String(x.jobCode || '').toUpperCase() === v)) { toast(`${v} is already on ${sites.find(x => x.id !== s.id && String(x.jobCode || '').toUpperCase() === v).name}`, 'bad'); i.value = s.jobCode || ''; return; }
    if (v !== String(s.jobCode || '').toUpperCase()) put(s, { jobCode: v }, 'job code ' + (v || 'cleared')); });
  $$('[data-rcct]', el).forEach(b => b.onclick = () => CI.openContract(b.dataset.rcct));
  $$('[data-rcg]', el).forEach(b => twoTap(b, `Tap again: all → “${b.dataset.rcg}”`, async () => { const keep = b.dataset.rcg, from = b.dataset.rcall.split('|').filter(n => n !== keep); let n = 0;
    try { for (const s of sites.filter(x => from.includes(x.owner))) { await CX.backend.update('sites/' + s.id, { owner: keep }); s.owner = keep; n++; } toast(`${n} site${n === 1 ? '' : 's'} now under “${keep}”`); redo(); } catch (e) { toast(errText(e), 'bad'); } }));
}
