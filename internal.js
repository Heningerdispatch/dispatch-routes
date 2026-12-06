// Internal COR audits (Safety → COR audit → Internal audits): the company's own yearly audit, done by its certified internal auditors
// with the ACSA 2023 instrument. Scored the ACSA way (range, all-or-nothing, interviews by % positive, N/A off the total), with validation
// notes, an interview tool for phone or tablet, an executive summary and a printable report. Last year's audit and the evidence binder's
// practice notes show beside each question. The real submission is made in ACSA's own system from the report.
// One doc per audit: coraudit/ia-YYYY = { year, type, lead, auditors: [pid], certNo, start, end, from, to, scope, q: { '1.1': { pos, tot, pts, na, naWhy, note, obs } },
//   iv: [{ id, name, pid, level, date, by, a: { '1.3': 'y'|'n' }, n: { '1.3': text } }], sum: { company, scope, method, strengths, improve, other }, status, finalAt, finalBy }
import { $, $$, esc, toast, errText } from './common.js';
import { ELEMENTS, ACSA_Q } from './coraudit-data.js';
import { binderNote } from './coraudit.js';
import { addPlanAction } from './improve.js';
import { header, printDoc } from './printkit.js';

let X = null;
const I = { list: {}, sel: null, sub: 'q', open: {}, qsel: '', iv: null, f: 'all' };
const LEVELS = [['worker', 'Worker'], ['supervisor', 'Supervisor / foreman'], ['manager', 'Manager'], ['senior', 'Senior management'], ['hsc', 'H&S committee / rep']];
const METH = { D: 'Documentation', I: 'Interview', O: 'Observation' };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dLong = k => k ? new Date(k + 'T12:00').toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const pname = id => (X.people().find(p => p.id === id) || {}).name || '';
const nid = () => Math.random().toString(36).slice(2, 9);
const round = x => Math.floor(x + 0.5);   // ACSA: .1–.4 down, .5–.9 up
// Which interview questions a level is asked (from the instrument's "Employee levels to interview").
const asks = (q, lvl) => { const l = (q.lv || '').toLowerCase(); if (!l) return false; if (l.includes('all levels')) return true;
  return lvl === 'worker' ? /worker/.test(l) : lvl === 'supervisor' ? /supervisor/.test(l) : lvl === 'manager' ? /(^|[^r] )manager|^manager/.test(l) : lvl === 'senior' ? /senior/.test(l) : lvl === 'hsc' ? /hsc|representative/.test(l) : false; };

export function initIA(ctx) {
  X = ctx;
  ctx.unsubs.push(ctx.backend.watchList('coraudit', [], ds => { I.list = Object.fromEntries(ds.filter(d => /^ia-/.test(d.id)).map(d => [d.id, d])); if (ctx.tab() === 'saudit' && !I.typing) ctx.draw(); }, () => {}));
}
const cur = () => I.list[I.sel];
let saveT = null;
function save(patch, now) {
  const d = { ...cur(), ...patch, upd: Date.now(), updBy: X.me() }; I.list[I.sel] = d; clearTimeout(saveT);
  const go = async () => { try { await X.backend.set('coraudit/' + I.sel, JSON.parse(JSON.stringify(I.list[I.sel]))); } catch (e) { toast(errText(e), 'bad'); } finally { I.typing = false; } };
  if (now) { go(); X.draw(); } else saveT = setTimeout(go, 700);
}
const qr = (d, n) => (d.q || {})[n] || {};

/* ---------- Scoring ---------- */
function ivPct(d, n) { let y = 0, t = 0; (d.iv || []).forEach(v => { const a = (v.a || {})[n]; if (a === 'y') { y++; t++; } else if (a === 'n') t++; }); return t ? { y, t, pct: y / t } : null; }
export function scoreQ(d, q) {
  const r = qr(d, q.n);
  if (r.na) return { na: true };
  if (r.pts !== undefined && r.pts !== '' && r.pts !== null) return { pts: Math.max(0, Math.min(q.pts, +r.pts)), manual: true };
  let pct = null, info = '';
  if (q.m === 'I') { const v = ivPct(d, q.n); if (v) { pct = v.pct; info = `${v.y} of ${v.t} positive`; } }
  else if (+r.tot > 0 && r.pos !== '' && r.pos != null) { pct = Math.min(1, +r.pos / +r.tot); info = `${r.pos} of ${r.tot}`; }
  if (pct == null) return { pts: null };
  const pts = q.an ? (pct * 100 >= q.an ? q.pts : 0) : round(pct * q.pts);
  return { pts, pct, info };
}
export function results(d) {
  const els = ELEMENTS.map((name, i) => { let avail = 0, got = 0, done = 0, n = 0, sav = 0;
    ACSA_Q.filter(q => +q.n.split('.')[0] === i + 1).forEach(q => { n++; const s = scoreQ(d, q); if (s.na) { done++; return; } avail += q.pts; if (s.pts != null) { got += s.pts; done++; sav += q.pts; } });
    return { i, name, avail, got, sav, pct: avail ? got / avail * 100 : 0, done, n }; });
  const sav = els.reduce((a, e) => a + e.sav, 0);
  const avail = els.reduce((a, e) => a + e.avail, 0), got = els.reduce((a, e) => a + e.got, 0), pct = avail ? got / avail * 100 : 0, need = d.type === 'cert' ? 80 : 60;
  const low = els.filter(e => e.pct < 50), done = els.reduce((a, e) => a + e.done, 0);
  return { els, avail, got, pct, sav, soFar: sav ? got / sav * 100 : 0, need, low, done, pass: pct >= need && (d.type !== 'cert' || !low.length) };
}
const prevOf = d => Object.values(I.list).filter(x => x.year < d.year).sort((a, b) => b.year - a.year)[0] || null;

/* ---------- List ---------- */
export function iaTab(p, back) {
  if (I.sel && cur()) return iaView(p);
  const list = Object.values(I.list).sort((a, b) => b.year - a.year), y = new Date().getFullYear();
  p.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><h2 style="margin:0">Internal COR audits</h2>
      <p class="small muted" style="margin:2px 0 0">Your yearly internal audit with the ACSA 2023 instrument, done by your certified internal auditors. Scored the ACSA way, with interviews, validation notes, an executive summary and a report. Submit it in ACSA’s system from the report.</p></div>
      <div class="row" style="gap:6px">${back}${I.list['ia-' + y] ? '' : `<button class="btn sm primary" type="button" id="iaNew">+ Start the ${y} internal audit</button>`}</div></div>
    <div class="tscroll" style="margin-top:10px"><table class="t"><thead><tr><th>Year</th><th>Auditors</th><th>Dates</th><th class="n">Score</th><th>Status</th></tr></thead><tbody>
    ${list.map(d => { const r = results(d); return `<tr><td><button class="link" type="button" data-ia="${d.id}"><b>${d.year}</b></button></td><td>${esc((d.auditors || []).map(pname).join(', '))}</td><td>${esc(dLong(d.start))}${d.end && d.end !== d.start ? ' – ' + esc(dLong(d.end)) : ''}</td>
      <td class="n">${r.done ? `<b>${r.pct.toFixed(1)}%</b> <span class="small muted">${r.got}/${r.avail}</span>` : '–'}</td><td><span class="tag ${d.status === 'final' ? 'green' : 'amber'}">${d.status === 'final' ? 'Final' : 'In progress'}</span></td></tr>`; }).join('') || '<tr><td colspan="5" class="muted">No internal audits yet.</td></tr>'}</tbody></table></div></div>`;
  $$('[data-ia]', p).forEach(b => b.onclick = () => { I.sel = b.dataset.ia; I.sub = 'q'; X.draw(); });
  const nb = $('#iaNew', p); if (nb) nb.onclick = () => setup(null);
}
function setup(d) {
  const y = d ? d.year : new Date().getFullYear(), ppl = X.people().filter(x => x.active !== false).sort((a, b) => a.name.localeCompare(b.name));
  const defAud = ppl.filter(x => /jody|danny/i.test(x.name)).map(x => x.id);
  const yearAgo = `${y - 1}${today().slice(4)}`;
  X.dialog(d ? 'Audit details' : `Start the ${y} internal audit`, `<div class="two"><label>Type<select id="iaT"><option value="maint" ${(d ? d.type : 'maint') !== 'cert' ? 'selected' : ''}>Maintenance year (need 60%)</option><option value="cert" ${d && d.type === 'cert' ? 'selected' : ''}>Certification standard (80%, no element under 50%)</option></select></label>
      <label>Certificate # of the lead auditor<input id="iaC" value="${esc((d && d.certNo) || '')}"></label></div>
    <label>Internal auditors</label><div class="sfopts">${ppl.map(x => `<label class="chk"><input type="checkbox" data-iaa="${x.id}" ${((d ? d.auditors : defAud) || []).includes(x.id) ? 'checked' : ''}> ${esc(x.name)}</label>`).join('')}</div>
    <label>Lead auditor<select id="iaL">${ppl.map(x => `<option value="${x.id}" ${((d && d.lead) || defAud[0] || X.me()) === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
    <div class="two"><label>Audit starts<input type="date" id="iaS" value="${esc((d && d.start) || today())}"></label><label>Audit ends<input type="date" id="iaE" value="${esc((d && d.end) || '')}"></label></div>
    <div class="two"><label>Records reviewed from<input type="date" id="iaF" value="${esc((d && d.from) || yearAgo)}"></label><label>to<input type="date" id="iaTo" value="${esc((d && d.to) || today())}"></label></div>
    <label>Scope (business units, sites, operations)<textarea id="iaSc" rows="2">${esc((d && d.scope) || 'Heninger Landscaping (2022) Inc.: commercial landscape maintenance, landscape construction, and snow and ice management in Calgary and area, including the shop and yard at 4605 1st Street SE.')}</textarea></label>`,
    [{ label: 'Cancel' }, { label: d ? 'Save' : 'Start', cls: 'primary', run: async dd => {
      const v = { year: y, type: $('#iaT').value, certNo: $('#iaC').value.trim(), auditors: $$('[data-iaa]').filter(c => c.checked).map(c => c.dataset.iaa), lead: $('#iaL').value, start: $('#iaS').value, end: $('#iaE').value, from: $('#iaF').value, to: $('#iaTo').value, scope: $('#iaSc').value.trim() };
      if (!v.auditors.length) return toast('Pick the internal auditors', 'bad');
      try { if (d) { I.sel = d.id; save(v, true); } else { const id = 'ia-' + y; const doc = { ...v, q: {}, iv: [], sum: {}, status: 'draft', at: Date.now(), by: X.me() }; await X.backend.set('coraudit/' + id, doc); I.list[id] = { id, ...doc }; I.sel = id; I.sub = 'q'; X.draw(); } dd.close(); } catch (e) { toast(errText(e), 'bad'); } } }]);
}

/* ---------- One audit ---------- */
function iaView(p) {
  const d = cur(), r = results(d), prev = prevOf(d), fin = d.status === 'final';
  const tabs = [['q', 'Questions'], ['int', `Interviews (${(d.iv || []).length})`], ['sum', 'Executive summary'], ['res', 'Results']];
  p.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><button class="btn sm" type="button" id="iaBack">‹ All internal audits</button>
      <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn sm" type="button" id="iaSet">Audit details</button><button class="btn sm" type="button" id="iaRep">🖨 Audit report</button>
      ${fin ? `<button class="btn sm" type="button" id="iaOpen">Reopen</button>` : `<button class="btn sm primary" type="button" id="iaFin">Mark final</button>`}</div></div>
    <h2 style="margin:8px 0 2px">${d.year} internal COR audit ${fin ? '<span class="tag green">Final</span>' : '<span class="tag amber">In progress</span>'}</h2>
    <p class="small muted" style="margin:0">${d.type === 'cert' ? 'Certification standard' : 'Maintenance year'} · auditors: ${esc((d.auditors || []).map(pname).join(', '))}${d.lead ? ` (lead: ${esc(pname(d.lead))}${d.certNo ? ', cert ' + esc(d.certNo) : ''})` : ''} · ${esc(dLong(d.start))}${d.end ? ' – ' + esc(dLong(d.end)) : ''} · records ${esc(dLong(d.from))} to ${esc(dLong(d.to))}</p>
    <div class="sdtiles" style="margin-top:10px"><div class="sdtile ${r.done < ACSA_Q.length ? 'amber' : 'green'}"><b>${r.done}/${ACSA_Q.length}</b><span>Questions scored</span></div>
      <div class="sdtile ${!r.done ? '' : r.soFar >= r.need ? 'green' : 'red'}"><b>${r.done ? r.soFar.toFixed(1) + '%' : '–'}</b><span>On the questions scored so far (need ${r.need}%${d.type === 'cert' ? ', no element under 50%' : ''})</span></div>
      <div class="sdtile"><b>${r.got}/${r.avail}</b><span>Points</span></div>${prev ? `<div class="sdtile"><b>${results(prev).pct.toFixed(1)}%</b><span>${prev.year} audit</span></div>` : ''}</div>
    <div class="row" style="gap:4px;margin-top:10px;flex-wrap:wrap">${tabs.map(([k, l]) => `<button class="btn sm ${I.sub === k ? 'primary' : ''}" type="button" data-iasub="${k}">${l}</button>`).join('')}</div></div>
  <div id="iaBody"></div>`;
  $('#iaBack', p).onclick = () => { I.sel = null; X.draw(); };
  $('#iaSet', p).onclick = () => setup(d);
  $$('[data-iasub]', p).forEach(b => b.onclick = () => { I.sub = b.dataset.iasub; I.iv = null; X.draw(); });
  $('#iaRep', p).onclick = () => printReport(d);
  const fb = $('#iaFin', p); if (fb) fb.onclick = () => { if (r.done < ACSA_Q.length && !confirm(`${ACSA_Q.length - r.done} questions aren’t scored yet. Mark final anyway?`)) return; save({ status: 'final', finalAt: Date.now(), finalBy: X.me() }, true); };
  const ob = $('#iaOpen', p); if (ob) ob.onclick = () => save({ status: 'draft' }, true);
  const body = $('#iaBody', p);
  if (I.sub === 'int') return interviews(body, d);
  if (I.sub === 'sum') return summary(body, d, r, prev);
  if (I.sub === 'res') return resultsView(body, d, r, prev);
  questions(body, d, prev);
}
const VN = 'Validation note: answer the question, say why points were given or held back, name how you checked (documents, interview, observation) and give at least one Heninger-specific example. Don’t name an employee, give an opinion, or just repeat the question.';
function questions(body, d, prev) {
  const match = q => I.f === 'all' || (I.f === 'todo' ? scoreQ(d, q).pts == null && !scoreQ(d, q).na : q.m === I.f);
  body.innerHTML = `<div class="card"><div class="row" style="gap:6px;flex-wrap:wrap"><select id="iaF" style="width:auto">${[['all', 'All questions'], ['todo', 'Not scored yet'], ['D', 'Documentation'], ['I', 'Interview'], ['O', 'Observation']].map(([v, l]) => `<option value="${v}" ${I.f === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <span class="small muted">Interview questions score themselves from the Interviews tab.</span></div></div>
  ${ELEMENTS.map((name, ei) => { const qs = ACSA_Q.filter(q => +q.n.split('.')[0] === ei + 1 && match(q)), e = results(d).els[ei], op = I.open[ei] || I.f !== 'all'; if (!qs.length) return '';
    return `<div class="card"><button type="button" class="auhead" data-iael="${ei}"><b>${ei + 1}. ${esc(name)}</b><span class="small muted">${e.done}/${e.n} scored · ${e.got}/${e.avail} pts${e.done ? ' · ' + e.pct.toFixed(0) + '%' : ''}</span><span>${op ? '▾' : '▸'}</span></button>
      ${op ? `<div class="auqs">${qs.map(q => qRow(d, q, prev)).join('')}</div>` : ''}</div>`; }).join('')}`;
  $('#iaF', body).onchange = e => { I.f = e.target.value; X.draw(); };
  $$('[data-iael]', body).forEach(b => b.onclick = () => { I.open[b.dataset.iael] = !I.open[b.dataset.iael]; X.draw(); });
  $$('[data-iaq]', body).forEach(b => b.onclick = () => { I.qsel = I.qsel === b.dataset.iaq ? '' : b.dataset.iaq; X.draw(); });
  const setQ = (n, patch, now) => { const q = { ...(d.q || {}) }; q[n] = { ...(q[n] || {}), ...patch }; save({ q }, now); };
  $$('[data-iapos]', body).forEach(i => i.onchange = () => setQ(i.dataset.iapos, { pos: i.value }, true));
  $$('[data-iatot]', body).forEach(i => i.onchange = () => setQ(i.dataset.iatot, { tot: i.value }, true));
  $$('[data-iapts]', body).forEach(i => i.onchange = () => setQ(i.dataset.iapts, { pts: i.value }, true));
  $$('[data-iana]', body).forEach(c => c.onchange = () => setQ(c.dataset.iana, { na: c.checked }, true));
  $$('[data-ianaw]', body).forEach(t => t.oninput = () => { I.typing = true; setQ(t.dataset.ianaw, { naWhy: t.value }); });
  $$('[data-ianote]', body).forEach(t => t.oninput = () => { I.typing = true; setQ(t.dataset.ianote, { note: t.value }); });
  $$('[data-iaobs]', body).forEach(t => t.oninput = () => { I.typing = true; setQ(t.dataset.iaobs, { obs: t.value }); });
  $$('[data-iacopy]', body).forEach(b => b.onclick = () => { const n = b.dataset.iacopy, pv = qr(prev, n); setQ(n, { note: pv.note || '' }, true); });
  $$('[data-iasub2]', body).forEach(b => b.onclick = () => { I.sub = 'int'; X.draw(); });
  $$('[data-iabind]', body).forEach(b => b.onclick = () => X.openBinder && X.openBinder(b.dataset.iabind));
  $$('[data-iaact]', body).forEach(b => b.onclick = async () => { const q = ACSA_Q.find(x => x.n === b.dataset.iaact), s = scoreQ(d, q);
    try { await addPlanAction(d.year, { t: `${q.n}: ${q.q}`, why: 'Audit finding', notes: `${d.year} internal audit: ${s.pts ?? '–'} of ${q.pts} points. ${(qr(d, q.n).note || '').slice(0, 200)}` }); toast('Added to the action plan'); } catch (e) { toast(errText(e), 'bad'); } });
}
function qRow(d, q, prev) {
  const r = qr(d, q.n), s = scoreQ(d, q), open = I.qsel === q.n, pv = prev && scoreQ(prev, q), pr = prev && qr(prev, q.n), bn = binderNote(q.n), iv = q.m === 'I' ? ivPct(d, q.n) : null;
  return `<div class="auq ${open ? 'on' : ''}"><button type="button" class="auqh" data-iaq="${q.n}"><b>${q.n}</b><span>${esc(q.q)}</span>
      <span class="auqm"><span class="tag grey">${METH[q.m]}${q.an ? ' · A/N' : ''}</span> ${s.na ? '<span class="tag blue">N/A</span>' : s.pts != null ? `<b>${s.pts}</b>/${q.pts}` : `<span class="small muted">–/${q.pts}</span>`}${r.note ? ' ✏️' : ''}</span></button>
    ${open ? `<div class="auqb">
      <p class="small" style="margin:0 0 6px"><b>Scoring:</b> ${q.an ? `all-or-nothing: full ${q.pts} points only if ${q.an}% or more of the indicators are positive, otherwise 0.` : `range: positive ÷ total × ${q.pts}, rounded (.5 up).`}${q.lv ? ` <b>Interview:</b> ${esc(q.lv)}.` : ''}</p>
      ${q.m === 'I' ? `<p class="small" style="margin:0 0 6px">${iv ? `<b>${iv.y} of ${iv.t}</b> interview answers positive (${round(iv.pct * 100)}%).` : 'No interview answers yet.'} <button class="link small" type="button" data-iasub2="int">Record interviews in the Interviews tab</button></p>`
        : `<div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><label class="small">Positive indicators <input type="number" min="0" data-iapos="${q.n}" value="${esc(r.pos ?? '')}" style="width:70px" ${r.na ? 'disabled' : ''}></label><label class="small">out of (total) <input type="number" min="0" data-iatot="${q.n}" value="${esc(r.tot ?? '')}" style="width:70px" ${r.na ? 'disabled' : ''}></label>${s.info ? `<span class="small">= ${round((s.pct || 0) * 100)}% → <b>${s.pts}</b> pts</span>` : ''}</div>`}
      <div class="row" style="gap:8px;flex-wrap:wrap;align-items:center;margin-top:6px"><label class="small">Points (only to override) <input type="number" min="0" max="${q.pts}" data-iapts="${q.n}" value="${esc(r.pts ?? '')}" style="width:70px" ${r.na ? 'disabled' : ''}></label>
        <label class="chk small"><input type="checkbox" data-iana="${q.n}" ${r.na ? 'checked' : ''}> N/A</label>${r.na ? `<input data-ianaw="${q.n}" value="${esc(r.naWhy || '')}" placeholder="Why it doesn’t apply (required in the note)" style="flex:1;min-width:200px">` : ''}</div>
      <label class="small" style="display:block;margin-top:6px">Validation note<textarea data-ianote="${q.n}" rows="3">${esc(r.note || '')}</textarea></label><p class="small muted" style="margin:2px 0 0">${VN}</p>
      ${q.m === 'O' ? `<label class="small" style="display:block;margin-top:6px">What was observed (where, when)<textarea data-iaobs="${q.n}" rows="2">${esc(r.obs || '')}</textarea></label>` : ''}
      <div class="iaprev">${prev ? `<div><b>${prev.year} audit:</b> ${pv.na ? 'N/A' : pv.pts != null ? `${pv.pts}/${q.pts}` : 'not scored'}${pr.note ? `<div class="pre small">${esc(pr.note)}</div><button class="link small" type="button" data-iacopy="${q.n}">Copy last year’s note to start from</button>` : ''}</div>` : ''}
        ${bn ? `<div><b>Evidence binder:</b> ${bn.st ? esc(bn.st) : ''}${bn.score != null && bn.score !== '' ? ` · practice ${bn.score}/${q.pts}` : ''}${bn.note ? `<div class="pre small">${esc(bn.note)}</div>` : ''} <button class="link small" type="button" data-iabind="${q.n}">Open its evidence</button></div>` : `<div><button class="link small" type="button" data-iabind="${q.n}">Open its evidence in the binder</button></div>`}</div>
      <p style="margin:6px 0 0"><button class="btn sm" type="button" data-iaact="${q.n}">+ Add to the ${d.year} action plan</button></p></div>` : ''}</div>`;
}

/* ---------- Interviews ---------- */
function interviews(body, d) {
  const v = I.iv && (d.iv || []).find(x => x.id === I.iv);
  if (v) return interview(body, d, v);
  const byL = Object.fromEntries(LEVELS.map(([k]) => [k, (d.iv || []).filter(x => x.level === k).length]));
  body.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h3 style="margin:0">Interviews</h3><button class="btn sm primary" type="button" id="ivNew">+ New interview</button></div>
    <p class="small muted">One interview per person. Pick their level and only that level’s questions show. Tap Yes (positive) or No (negative) and jot the detail for the validation note. Use a representative sample: years with the company, departments, levels, shifts and sites.</p>
    <p class="small">${LEVELS.map(([k, l]) => `${esc(l)}: <b>${byL[k]}</b>`).join(' · ')}</p>
    <div class="tscroll"><table class="t"><thead><tr><th>Who</th><th>Level</th><th>Date</th><th>By</th><th>Answered</th></tr></thead><tbody>
    ${(d.iv || []).map(x => { const qs = ACSA_Q.filter(q => q.m === 'I' && asks(q, x.level)), a = qs.filter(q => (x.a || {})[q.n]).length; return `<tr><td><button class="link" type="button" data-iv="${x.id}"><b>${esc(x.name)}</b></button></td><td>${esc((LEVELS.find(l => l[0] === x.level) || [])[1] || '')}</td><td>${esc(dLong(x.date))}</td><td>${esc(pname(x.by))}</td><td><span class="tag ${a === qs.length ? 'green' : 'amber'}">${a}/${qs.length}</span></td></tr>`; }).join('') || '<tr><td colspan="5" class="muted">No interviews yet.</td></tr>'}</tbody></table></div></div>`;
  $$('[data-iv]', body).forEach(b => b.onclick = () => { I.iv = b.dataset.iv; X.draw(); });
  $('#ivNew', body).onclick = () => { const ppl = X.people().filter(x => x.active !== false).sort((a, b) => a.name.localeCompare(b.name));
    X.dialog('New interview', `<label>Employee<select id="ivP"><option value="">Pick…</option>${ppl.map(x => `<option value="${x.id}">${esc(x.name)}${x.position ? ' · ' + esc(x.position) : ''}</option>`).join('')}<option value="__o">Someone else…</option></select></label><input id="ivO" placeholder="Name" hidden>
      <label>Level<select id="ivL">${LEVELS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label><label>Date<input type="date" id="ivD" value="${today()}"></label>`,
      [{ label: 'Cancel' }, { label: 'Start', cls: 'primary', run: dd => { const pid = $('#ivP').value, name = pid === '__o' ? $('#ivO').value.trim() : pname(pid); if (!name) return toast('Pick who', 'bad');
        const x = { id: nid(), pid: pid === '__o' ? '' : pid, name, level: $('#ivL').value, date: $('#ivD').value, by: X.me(), a: {}, n: {} }; I.iv = x.id; save({ iv: [...(d.iv || []), x] }, true); dd.close(); } }]);
    $('#ivP').onchange = e => { $('#ivO').hidden = e.target.value !== '__o'; const x = ppl.find(y => y.id === e.target.value); if (x) $('#ivL').value = /senior|owner|president/i.test(x.position || '') ? 'senior' : /manager/i.test(x.position || '') ? 'manager' : /foreman|supervisor|lead/i.test(x.position || '') ? 'supervisor' : 'worker'; }; };
}
function interview(body, d, v) {
  const qs = ACSA_Q.filter(q => q.m === 'I' && asks(q, v.level));
  body.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><button class="btn sm" type="button" id="ivBack">‹ All interviews</button><button class="link small" type="button" id="ivDel" style="color:#b8323a">Delete this interview</button></div>
    <h3 style="margin:8px 0 2px">${esc(v.name)} · ${esc((LEVELS.find(l => l[0] === v.level) || [])[1] || '')}</h3><p class="small muted" style="margin:0">${esc(dLong(v.date))} · interviewed by ${esc(pname(v.by))} · ${qs.length} questions for this level</p></div>
    ${qs.map(q => { const a = (v.a || {})[q.n]; return `<div class="card ivq"><p style="margin:0 0 6px"><b>${q.n}</b> ${esc(q.q)}</p>
      <div class="row" style="gap:6px"><button type="button" class="btn ${a === 'y' ? 'primary' : ''}" data-iva="${q.n}|y">✓ Yes, positive</button><button type="button" class="btn ${a === 'n' ? 'danger' : ''}" data-iva="${q.n}|n">✗ No, negative</button></div>
      <textarea data-ivn="${q.n}" rows="2" placeholder="What they said (no names in the validation note)" style="margin-top:6px">${esc((v.n || {})[q.n] || '')}</textarea></div>`; }).join('')}`;
  const upd = (patch, now) => { const iv = (d.iv || []).map(x => x.id === v.id ? { ...x, ...patch(x) } : x); save({ iv }, now); };
  $('#ivBack', body).onclick = () => { I.iv = null; X.draw(); };
  let armed = false; $('#ivDel', body).onclick = e => { if (!armed) { armed = true; e.target.textContent = 'Tap again to delete'; return; } I.iv = null; save({ iv: (d.iv || []).filter(x => x.id !== v.id) }, true); };
  $$('[data-iva]', body).forEach(b => b.onclick = () => { const [n, a] = b.dataset.iva.split('|'); upd(x => ({ a: { ...(x.a || {}), [n]: (x.a || {})[n] === a ? '' : a } }), true); });
  $$('[data-ivn]', body).forEach(t => t.oninput = () => { I.typing = true; upd(x => ({ n: { ...(x.n || {}), [t.dataset.ivn]: t.value } })); });
}

/* ---------- Executive summary ---------- */
const SUMF = [['company', 'Company overview', 'Who Heninger is: business, services, number of employees and sites, seasons.'], ['scope', 'Audit scope and method', 'Business units and sites covered, audit dates, auditors, how many documents, interviews (by level) and observations.'],
  ['results', 'Results', 'Overall score, element scores, comparison with last year.'], ['strengths', 'Strengths', 'What the safety program does well, with examples.'], ['improve', 'Areas for improvement', 'Gaps found and why they matter.'],
  ['recs', 'Recommendations and next steps', 'What will be done, by whom and when (these go into the action plan).']];
function draftSummary(d, r, prev) {
  const act = X.people().filter(x => x.active !== false).length, byL = LEVELS.map(([k, l]) => [l, (d.iv || []).filter(x => x.level === k).length]).filter(([, n]) => n);
  const best = [...r.els].filter(e => e.avail).sort((a, b) => b.pct - a.pct), docs = ACSA_Q.filter(q => q.m === 'D').length, obs = ACSA_Q.filter(q => q.m === 'O').length;
  return {
    company: `Heninger Landscaping (2022) Inc. is a Calgary-based commercial landscaping company providing landscape maintenance, landscape construction and snow and ice management for sites in Calgary and surrounding areas (including Bearspaw, Cochrane and Strathmore). Operations run from the shop and yard at 4605 1st Street SE. The company currently has ${act} active employees, with seasonal crews for summer and winter work.`,
    scope: `This internal audit covered ${d.scope || 'all company operations'} It was conducted from ${dLong(d.start)}${d.end ? ' to ' + dLong(d.end) : ''} by ${(d.auditors || []).map(pname).join(', ')}${d.certNo ? ` (lead auditor certificate ${d.certNo})` : ''}, using the ACSA 2023 Audit Instrument. Records from ${dLong(d.from)} to ${dLong(d.to)} were reviewed for ${docs} documentation questions, ${obs} questions were validated by observation, and ${(d.iv || []).length} employees were interviewed${byL.length ? ` (${byL.map(([l, n]) => `${n} ${l.toLowerCase()}`).join(', ')})` : ''}.`,
    results: `The audit scored ${r.got} of ${r.avail} available points (${r.pct.toFixed(1)}%), ${r.pass ? 'meeting' : 'below'} the ${r.need}% standard${d.type === 'cert' ? ' with no element under 50%' : ''}.${best.length ? ` The strongest elements were ${best.slice(0, 2).map(e => `${e.name} (${e.pct.toFixed(0)}%)`).join(' and ')}; the lowest were ${best.slice(-2).reverse().map(e => `${e.name} (${e.pct.toFixed(0)}%)`).join(' and ')}.` : ''}${prev ? ` Last year’s internal audit scored ${results(prev).pct.toFixed(1)}%.` : ''}`,
    strengths: '', improve: '', recs: '' };
}
function summary(body, d, r, prev) {
  const s = d.sum || {};
  body.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><h3 style="margin:0">Executive summary</h3><p class="small muted" style="margin:2px 0 0">Goes at the front of the audit report and is what you submit with the audit. Edit freely; it saves as you type.</p></div>
    <div class="row" style="gap:6px"><button class="btn sm" type="button" id="smDraft">✨ Fill in from the audit</button><button class="btn sm" type="button" id="smPrint">🖨 Print summary</button></div></div>
    ${SUMF.map(([k, l, h]) => `<label style="display:block;margin-top:10px"><b>${esc(l)}</b><span class="small muted" style="display:block">${esc(h)}</span><textarea data-sm="${k}" rows="${['strengths', 'improve', 'recs'].includes(k) ? 5 : 4}">${esc(s[k] || '')}</textarea></label>`).join('')}
    <p class="small muted">“Fill in from the audit” writes the overview, scope and results from the numbers so far, and leaves strengths, improvements and recommendations for you. It only fills empty boxes unless you say so.</p></div>`;
  $$('[data-sm]', body).forEach(t => t.oninput = () => { I.typing = true; save({ sum: { ...(cur().sum || {}), [t.dataset.sm]: t.value } }); });
  $('#smDraft', body).onclick = () => { const dr = draftSummary(d, r, prev), filled = SUMF.some(([k]) => (s[k] || '').trim() && dr[k]);
    const over = filled && confirm('Replace the overview, scope and results text you already have? (Cancel keeps yours and only fills empty boxes.)');
    const n = { ...s }; Object.entries(dr).forEach(([k, v]) => { if (v && (over || !(n[k] || '').trim())) n[k] = v; }); save({ sum: n }, true); };
  $('#smPrint', body).onclick = () => printDoc(`${d.year} internal audit: executive summary`, `<section class="pg">${sumHTML(d)}</section>`);
}
function sumHTML(d) {
  const s = d.sum || {}, r = results(d);
  return `${header(`${d.year} Internal COR Audit: Executive Summary`, `ACSA 2023 Audit Instrument · ${d.type === 'cert' ? 'certification standard' : 'maintenance year'} · ${esc(dLong(d.start))}${d.end ? ' – ' + esc(dLong(d.end)) : ''}`, X.company())}
    ${SUMF.map(([k, l]) => `<h2>${esc(l)}</h2>${k === 'results' ? scoreTable(d, r) : ''}${s[k] ? `<p class="pre">${esc(s[k])}</p>` : '<p class="muted">–</p>'}`).join('')}
    <p style="margin-top:18px">Lead auditor: <b>${esc(pname(d.lead))}</b>${d.certNo ? ' · certificate ' + esc(d.certNo) : ''} &nbsp; Signature: ____________________ &nbsp; Date: __________</p>`;
}
function scoreTable(d, r) {
  const prev = prevOf(d), pr = prev && results(prev);
  return `<table><thead><tr><th>Element</th><th class="n">Points</th><th class="n">Available</th><th class="n">Score</th>${pr ? `<th class="n">${prev.year}</th>` : ''}</tr></thead><tbody>
    ${r.els.map((e, i) => `<tr><td>${e.i + 1}. ${esc(e.name)}</td><td class="n">${e.got}</td><td class="n">${e.avail}</td><td class="n"><b style="${e.pct < 50 ? 'color:#a2410f' : ''}">${e.pct.toFixed(1)}%</b></td>${pr ? `<td class="n">${pr.els[i].pct.toFixed(1)}%</td>` : ''}</tr>`).join('')}
    <tr><td><b>Total</b></td><td class="n"><b>${r.got}</b></td><td class="n"><b>${r.avail}</b></td><td class="n"><b>${r.pct.toFixed(1)}%</b></td>${pr ? `<td class="n">${pr.pct.toFixed(1)}%</td>` : ''}</tr></tbody></table>`;
}
function resultsView(body, d, r, prev) {
  const pr = prev && results(prev);
  body.innerHTML = `<div class="card"><h3 style="margin-top:0">Results by element</h3><div class="tscroll"><table class="t"><thead><tr><th>Element</th><th class="n">Scored</th><th class="n">Points</th><th class="n">Score</th>${pr ? `<th class="n">${prev.year}</th><th class="n">Change</th>` : ''}</tr></thead><tbody>
    ${r.els.map((e, i) => `<tr><td>${e.i + 1}. ${esc(e.name)}</td><td class="n">${e.done}/${e.n}</td><td class="n">${e.got}/${e.avail}</td><td class="n"><span class="tag ${e.pct < 50 ? 'red' : e.pct < r.need ? 'amber' : 'green'}">${e.pct.toFixed(1)}%</span></td>${pr ? `<td class="n">${pr.els[i].pct.toFixed(1)}%</td><td class="n">${(e.pct - pr.els[i].pct >= 0 ? '+' : '') + (e.pct - pr.els[i].pct).toFixed(1)}</td>` : ''}</tr>`).join('')}
    <tr><td><b>Total</b></td><td class="n">${r.done}/${ACSA_Q.length}</td><td class="n"><b>${r.got}/${r.avail}</b></td><td class="n"><b>${r.pct.toFixed(1)}%</b></td>${pr ? `<td class="n">${pr.pct.toFixed(1)}%</td><td class="n">${(r.pct - pr.pct >= 0 ? '+' : '') + (r.pct - pr.pct).toFixed(1)}</td>` : ''}</tr></tbody></table></div>
    <p class="small" style="margin:8px 0 0">${r.pass ? `<span class="tag green">Meets the ${r.need}% standard</span>` : `<span class="tag red">Below the ${r.need}% standard</span>`}${d.type === 'cert' && r.low.length ? ` · elements under 50%: ${r.low.map(e => esc(e.name)).join(', ')}` : ''} · N/A questions are taken off the points available.</p></div>
    <div class="card"><h3 style="margin-top:0">Lowest-scoring questions</h3><ul class="tclist">${ACSA_Q.map(q => ({ q, s: scoreQ(d, q) })).filter(x => x.s.pts != null && x.s.pts < x.q.pts).sort((a, b) => (a.s.pts / a.q.pts) - (b.s.pts / b.q.pts)).slice(0, 15).map(({ q, s }) => `<li><b>${q.n}</b> ${esc(q.q)} <span class="tag ${s.pts === 0 ? 'red' : 'amber'}">${s.pts}/${q.pts}</span></li>`).join('') || '<li class="muted">None yet.</li>'}</ul></div>`;
}
function printReport(d) {
  const r = results(d);
  const pages = `<section class="pg page">${sumHTML(d)}</section>` + ELEMENTS.map((name, ei) => `<section class="pg page"><h2 style="font-size:15px">${ei + 1}. ${esc(name)} <span style="float:right">${r.els[ei].got}/${r.els[ei].avail}</span></h2>
    ${ACSA_Q.filter(q => +q.n.split('.')[0] === ei + 1).map(q => { const x = qr(d, q.n), s = scoreQ(d, q); return `<div style="break-inside:avoid;border-bottom:1px solid #dde3e8;padding:6px 0"><div><b>${q.n}</b> ${esc(q.q)} <span class="muted">(${q.m}${q.an ? ', A/N ' + q.an + '%' : ''})</span> <b style="float:right">${s.na ? 'N/A' : s.pts != null ? s.pts + ' / ' + q.pts : '– / ' + q.pts}</b></div>
      ${s.info ? `<div class="muted">${esc(s.info)}</div>` : ''}${x.na && x.naWhy ? `<div><i>N/A: ${esc(x.naWhy)}</i></div>` : ''}${x.note ? `<div class="pre">${esc(x.note)}</div>` : '<div class="muted">No validation note.</div>'}${x.obs ? `<div class="pre muted">Observed: ${esc(x.obs)}</div>` : ''}</div>`; }).join('')}</section>`).join('')
    + `<section class="pg page"><h2>Interview record</h2><table><thead><tr><th>#</th><th>Level</th><th>Date</th><th>Interviewer</th><th class="n">Positive</th></tr></thead><tbody>${(d.iv || []).map((v, i) => { const a = Object.values(v.a || {}).filter(Boolean); return `<tr><td>${i + 1}</td><td>${esc((LEVELS.find(l => l[0] === v.level) || [])[1] || '')}</td><td>${esc(dLong(v.date))}</td><td>${esc(pname(v.by))}</td><td class="n">${a.filter(x => x === 'y').length}/${a.length}</td></tr>`; }).join('') || '<tr><td colspan="5" class="muted">None.</td></tr>'}</tbody></table>
      <p class="muted">Interviewees are numbered, not named, as ACSA requires for validation notes.</p></section>`;
  printDoc(`${d.year} internal COR audit report`, pages);
}
