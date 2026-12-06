// COR audit binder (Safety → COR audit). Follows the ACSA 2023 COR Audit Instrument: 10 elements, 108 questions, 900 points.
// For each question the binder shows where the evidence already is in the app (HSE manual pages, safety forms, training records,
// FLHAs, pre-use inspections, work orders…), lets the office add more (a document, a manual page, a file or photo, a link, a note),
// mark it ready, and keep a practice score. Everything is in one doc: coraudit/main.
//   { type: 'cert'|'maint', auditor, from, to, q: { '1.1': { st, score, na, note, ev: [items], hide: [tokens] } }, custom: [{ id, el, t, st, note, ev }] }
// Evidence items: { id, k: 'doc'|'page'|'file'|'link'|'note'|'form', aud (false = keep from auditor), ... }.
import { $, $$, esc, toast, errText } from './common.js';
import { ELEMENTS, ACSA_Q } from './coraudit-data.js';
import { auditSafety } from './safetyforms.js';
import { auditDocs, manualDoc, openDoc, HSE_TOC } from './safetydocs.js';
import { putFile, delFile } from './filestore.js';
import { header, printDoc } from './printkit.js';

let X = null;
const A = { doc: null, ready: false, open: {}, sel: '', f: 'all', s: '', ext: null, extKey: '', busy: false };
const ST = { '': ['Not started', 'grey'], work: ['Needs work', 'amber'], ready: ['Ready', 'green'], na: ['N/A', 'blue'] };
const METH = { D: 'Documentation', I: 'Interview', O: 'Observation' };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dLong = k => k ? new Date(k + 'T12:00').toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const yearAgo = () => { const d = new Date(); d.setFullYear(d.getFullYear() - 1); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); };
const nid = () => Math.random().toString(36).slice(2, 10);
const range = () => [(A.doc && A.doc.from) || yearAgo(), (A.doc && A.doc.to) || today()];
const qOf = n => { const d = A.doc; d.q = d.q || {}; return (d.q[n] = d.q[n] || {}); };

export function initAudit(ctx) {
  X = ctx;
  ctx.unsubs.push(ctx.backend.watch('coraudit/main', d => { A.doc = d || { q: {}, custom: [] }; A.doc.q = A.doc.q || {}; A.doc.custom = A.doc.custom || []; A.ready = true; if (ctx.tab() === 'saudit' && !A.typing) ctx.draw(); }, e => { A.ready = true; A.err = errText(e); A.doc = { q: {}, custom: [] }; }));
}
let saveT = null;
function save(now) {
  clearTimeout(saveT);
  const go = async () => { try { A.doc.upd = Date.now(); await X.backend.set('coraudit/main', JSON.parse(JSON.stringify(A.doc))); } catch (e) { toast(errText(e), 'bad'); } finally { A.typing = false; } };
  if (now) return go(); saveT = setTimeout(go, 700);
}

/* ---------- Scoring ---------- */
function scoreOf(n) { const q = A.doc.q[n] || {}; return q.na ? null : (q.score === '' || q.score == null ? null : +q.score); }
function elStats(ei) {
  const qs = ACSA_Q.filter(q => +q.n.split('.')[0] === ei + 1), cus = A.doc.custom.filter(c => c.el === ei + 1);
  let avail = 0, got = 0, scored = 0;
  qs.forEach(q => { const x = A.doc.q[q.n] || {}; if (x.na) return; avail += q.pts; const s = scoreOf(q.n); if (s != null) { got += Math.min(s, q.pts); scored++; } });
  const all = qs.length + cus.length, ready = qs.filter(q => ['ready', 'na'].includes((A.doc.q[q.n] || {}).st)).length + cus.filter(c => c.st === 'ready').length;
  return { avail, got, pct: avail ? Math.round(got / avail * 100) : 0, scored, nq: qs.length, all, ready };
}

/* ---------- Where the evidence is (from the app) ---------- */
function extData() {
  const [from, to] = range(), key = from + '|' + to;
  if (A.extKey !== key && !A.busy) {
    A.busy = true; A.ext = null;
    Promise.all([X.corData ? X.corData(from, to).catch(() => null) : null, X.fleetStats ? X.fleetStats(from, to).catch(() => null) : null])
      .then(([c, f]) => { A.ext = { c, f }; A.extKey = key; }).finally(() => { A.busy = false; if (X.tab() === 'saudit') X.draw(); });
  }
  return A.extKey === key ? A.ext : null;
}
const tocTitle = p => { const t = HSE_TOC.filter(x => x[0] <= p).pop(); return t ? t[1] : ''; };
// One auto line: { txt, act } where act opens the place in the app.
function autoLine(tok, S, D, E) {
  const [k, v] = tok.split(':'), act = (a, txt) => ({ txt, a });
  const people = X.people().filter(p => p.active !== false), cur = S.certs.filter(c => people.some(p => p.id === c.pid) && (!c.expires || c.expires >= today()));
  if (k === 'm') return act(`page:${v}`, `📘 HSE manual p. ${v}: ${tocTitle(+v)}`);
  if (k === 'f') { const f = S.forms.find(x => x.id === v), l = (S.byType[v] || []); return act(`forms:${v}`, `${f ? f.icon + ' ' + f.name : v}: ${l.length} in this period${l.length ? ' (latest ' + dLong(l.map(S.date).sort().pop()) + ')' : ''}`); }
  if (k === 'a') switch (v) {
    case 'hsc': { const h = Object.entries(D.hsc); return act('go:sdocs', `👷 Health & safety committee / rep: ${h.length ? h.map(([pid, r]) => `${(people.find(p => p.id === pid) || {}).name || '?'} (${r.role})`).join(', ') : 'nobody named yet'}`); }
    case 'links': return act('go:sdocs', `🔗 Links on the crew app (OHS Act, Regulation & Code…): ${D.links.length}`);
    case 'contacts': return act('go:sdocs', `☎️ Emergency contacts on the crew app: ${D.contacts.length}`);
    case 'docs': return act('go:sdocs', `📄 Safety documents on the crew app: ${D.list.length} (SDS sheets: ${D.list.filter(d => d.cat === 'SDS sheets').length})`);
    case 'docsigs': return act('go:sdocs', `✍️ Documents read & signed by staff: ${D.sigs.length} signatures`);
    case 'certs': return act('go:speople', `🎓 Training & tickets on file: ${cur.length} current for ${new Set(cur.map(c => c.pid)).size} of ${people.length} active staff${S.training.length ? ` · ${S.training.length} expiring or due` : ''}`);
    case 'firstaid': { const fa = new Set(cur.filter(c => /first aid/i.test(c.kind)).map(c => c.pid)).size; return act('go:speople', `⛑️ Current First Aid / CPR: ${fa} of ${people.length} active staff`); }
    case 'quiz': return act('go:speople', `📝 Safety training quiz passed: ${S.quiz} in this period`);
    case 'sched': { const o = S.sched.filter(x => x.st === 'over'); return act('go:sdash', `🗓️ Safety schedule: ${o.length ? o.length + ' overdue' : 'everything up to date'}`); }
    case 'actions': return act('go:sdash', `✅ Corrective / action items: ${S.local.caOpen || 0} raised, ${S.local.caDone || 0} completed in this period`);
    case 'near': return act('go:scor', `⚠️ Near misses reported: ${S.local.near || 0} · incident reports: ${S.local.inc || 0}`);
    case 'cor': return act('go:scor', '📊 COR stats page: monthly safety numbers, print or spreadsheet');
    case 'flha': { const c = E && E.c; if (!c) return act('go:flha', '🦺 FLHAs: loading…'); const vis = c.visits.length, fl = c.visits.filter(x => x.flha).length, nk = c.nlog.filter(x => x.kind === 'flha').length;
      return act('go:flha', `🦺 FLHAs: ${fl} of ${vis} site visits in the HL crew app${vis ? ` (${Math.round(fl / vis * 100)}%)` : ''} · ${nk} in Nektar`); }
    case 'preuse': { const c = E && E.c; if (!c) return act('go:pre', '🚜 Pre-use inspections: loading…'); const d = c.preuse.filter(x => x.def), fx = d.filter(x => x.fixed).length;
      return act('go:pre', `🚜 Pre-use inspections: ${c.preuse.length} · ${d.length} with defects, ${fx} fixed through a work order`); }
    case 'assets': { const f = E && E.f; return act('go:assets', f ? `🚚 Units on the asset list: ${f.assets} · with a service schedule: ${f.withSvc}` : '🚚 Asset list: loading…'); }
    case 'wo': { const f = E && E.f; return act('go:wo', f ? `🔧 Work orders finished in this period: ${f.done} (scheduled maintenance ${f.sched}) · open now: ${f.open}` : '🔧 Work orders: loading…'); }
  }
  return null;
}
const ICON = { doc: '📄', page: '📘', file: '📎', link: '🔗', note: '✏️', form: '📋' };
function itemText(it, D, S) {
  if (it.k === 'doc') { const d = D.list.find(x => x.id === it.docId); return d ? d.title : '(document was removed)'; }
  if (it.k === 'page') return `HSE manual p. ${it.p}: ${tocTitle(+it.p)}`;
  if (it.k === 'file') return it.name || 'File';
  if (it.k === 'link') return it.t || it.url;
  if (it.k === 'note') return it.t;
  if (it.k === 'form') { const r = Object.values(S.byType).flat().find(x => x.id === it.formId) || it.snap; return r ? (r.id ? S.title(r) : r) : '(form)'; }
  return '';
}

/* ---------- Tab ---------- */
export function auditTab(p) {
  if (!A.ready) { p.innerHTML = '<div class="card"><p class="muted">Loading…</p></div>'; return; }
  const [from, to] = range(), S = auditSafety(from, to), D = auditDocs(), E = extData(), d = A.doc;
  const els = ELEMENTS.map((n, i) => ({ n, i, ...elStats(i) }));
  const avail = els.reduce((a, e) => a + e.avail, 0), got = els.reduce((a, e) => a + e.got, 0), pct = avail ? Math.round(got / avail * 100) : 0;
  const need = d.type === 'maint' ? 60 : 80, low = els.filter(e => e.scored && e.pct < 50);
  const totReady = els.reduce((a, e) => a + e.ready, 0), totAll = els.reduce((a, e) => a + e.all, 0);
  const match = q => (A.f === 'all' || (A.f === 'todo' ? !['ready', 'na'].includes((d.q[q.n] || {}).st) : q.m === A.f)) && (!A.s || (q.n + ' ' + q.q).toLowerCase().includes(A.s.toLowerCase()));
  p.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><h2 style="margin:0">COR audit binder</h2>
      <p class="small muted" style="margin:2px 0 0">ACSA 2023 audit instrument: 10 elements, 108 questions. Each question shows where the proof already is in the app. Add your own documents, files and notes, mark it ready, and keep a practice score.</p></div>
      <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn sm" type="button" id="auSet">Audit settings</button><button class="btn sm" type="button" id="auInt">🖨 Interview prep</button><button class="btn sm primary" type="button" id="auPrint">🖨 Print binder</button></div></div>
    <p class="small" style="margin:8px 0 0"><b>${d.type === 'maint' ? 'Maintenance year audit' : 'Certification (external) audit'}</b>${d.auditor ? ' · auditor: ' + esc(d.auditor) : ''} · records from ${esc(dLong(from))} to ${esc(dLong(to))}${A.busy ? ' · <span class="muted">loading crew app and fleet numbers…</span>' : ''}</p>
    <div class="sdtiles" style="margin-top:10px"><div class="sdtile ${totReady === totAll ? 'green' : 'amber'}"><b>${totReady}/${totAll}</b><span>Questions ready</span></div>
      <div class="sdtile ${!els.some(e => e.scored) ? '' : pct >= need && !low.length ? 'green' : 'red'}"><b>${els.some(e => e.scored) ? pct + '%' : '–'}</b><span>Practice score (need ${need}%${d.type === 'maint' ? '' : ', no element under 50%'})</span></div>
      <div class="sdtile"><b>${got}/${avail}</b><span>Points</span></div></div>
    <div class="tscroll" style="margin-top:10px"><table class="t"><thead><tr><th>Element</th><th class="n">Ready</th><th class="n">Points</th><th class="n">Score</th></tr></thead><tbody>
      ${els.map(e => `<tr><td><button class="link" type="button" data-auel="${e.i}">${e.i + 1}. ${esc(e.n)}</button></td><td class="n">${e.ready}/${e.all}</td><td class="n">${e.got}/${e.avail}</td><td class="n">${e.scored ? `<span class="tag ${e.pct < 50 ? 'red' : e.pct < need ? 'amber' : 'green'}">${e.pct}%</span>` : '<span class="muted">–</span>'}</td></tr>`).join('')}</tbody></table></div></div>
  <div class="card"><div class="row" style="gap:6px;flex-wrap:wrap"><input type="search" id="auS" placeholder="Search questions" value="${esc(A.s)}" style="flex:1;min-width:160px">
    <select id="auF" style="width:auto">${[['all', 'All questions'], ['todo', 'Not ready yet'], ['D', 'Documentation'], ['I', 'Interview'], ['O', 'Observation']].map(([v, l]) => `<option value="${v}" ${A.f === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <button class="btn sm" type="button" id="auAll">${Object.values(A.open).some(Boolean) ? 'Close all' : 'Open all'}</button></div></div>
  ${els.map(e => { const qs = ACSA_Q.filter(q => +q.n.split('.')[0] === e.i + 1 && match(q)), cus = A.doc.custom.filter(c => c.el === e.i + 1), op = A.open[e.i] || A.s || A.f !== 'all';
    if (!qs.length && (A.s || A.f !== 'all')) return '';
    return `<div class="card" id="au_el${e.i}"><button type="button" class="auhead" data-autog="${e.i}"><b>${e.i + 1}. ${esc(e.n)}</b><span class="small muted">${e.ready}/${e.all} ready · ${e.avail} points${e.scored ? ' · ' + e.pct + '%' : ''}</span><span>${op ? '▾' : '▸'}</span></button>
      ${op ? `<div class="auqs">${qs.map(q => qRow(q, S, D, E)).join('')}${cus.map(c => cRow(c, S, D)).join('')}
        <p style="margin:8px 0 0"><button class="btn sm" type="button" data-aucus="${e.i + 1}">+ Add your own item to this element</button></p></div>` : ''}</div>`; }).join('')}`;
  wire(p, S, D);
}
function evHTML(n, x, S, D, E, autos) {
  const hide = x.hide || [], au = (autos || []).filter(t => !hide.includes(t)).map(t => [t, autoLine(t, S, D, E)]).filter(([, l]) => l);
  return `<ul class="auev">${au.map(([t, l]) => `<li><button class="link" type="button" data-auact="${esc(l.a)}">${esc(l.txt)}</button> <span class="small muted">(from the app)</span> <button class="link small" type="button" data-auhide="${esc(n)}|${esc(t)}" title="Remove">✕</button></li>`).join('')}
    ${(x.ev || []).map(it => `<li>${ICON[it.k]} ${it.k === 'note' ? `<span class="pre">${esc(it.t)}</span>` : `<button class="link" type="button" data-auopen="${esc(n)}|${it.id}">${esc(itemText(it, D, S))}</button>`}${it.aud === false ? ' <span class="tag amber">office only</span>' : ''}
      <button class="link small" type="button" data-auvis="${esc(n)}|${it.id}" title="Show to the auditor or keep in the office">${it.aud === false ? 'show to auditor' : 'keep office only'}</button> <button class="link small" type="button" data-audel="${esc(n)}|${it.id}" title="Remove">✕</button></li>`).join('')}
    ${!au.length && !(x.ev || []).length ? '<li class="muted">Nothing attached yet.</li>' : ''}</ul>
    <div class="row" style="gap:4px;flex-wrap:wrap"><button class="btn sm" type="button" data-auadd="${esc(n)}|doc">+ Document</button><button class="btn sm" type="button" data-auadd="${esc(n)}|page">+ Manual page</button><button class="btn sm" type="button" data-auadd="${esc(n)}|form">+ Safety form</button>
      <label class="btn sm">+ File or photo<input type="file" hidden data-aufile="${esc(n)}" accept="application/pdf,image/*"></label><button class="btn sm" type="button" data-auadd="${esc(n)}|link">+ Link</button><button class="btn sm" type="button" data-auadd="${esc(n)}|note">+ Note</button>
      ${hide.length ? `<button class="link small" type="button" data-auunhide="${esc(n)}">Bring back ${hide.length} removed app item${hide.length > 1 ? 's' : ''}</button>` : ''}</div>`;
}
function qRow(q, S, D, E) {
  const x = A.doc.q[q.n] || {}, st = x.na ? 'na' : x.st || '', open = A.sel === q.n, sc = scoreOf(q.n);
  return `<div class="auq ${open ? 'on' : ''}"><button type="button" class="auqh" data-ausel="${q.n}"><b>${q.n}</b><span>${esc(q.q)}</span>
      <span class="auqm"><span class="tag grey">${METH[q.m]}</span> <span class="tag ${ST[st][1]}">${ST[st][0]}</span> <span class="small muted">${sc != null ? sc + '/' : ''}${q.pts} pts</span></span></button>
    ${open ? `<div class="auqb">${q.lv ? `<p class="small" style="margin:0 0 6px"><b>Auditor interviews:</b> ${esc(q.lv)}. They ask staff this in person, so make sure people know the answer.</p>` : q.m === 'O' ? '<p class="small" style="margin:0 0 6px"><b>Observation:</b> the auditor checks this on site or in the shop.</p>' : ''}
      <div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><label class="small">Status <select data-aust="${q.n}" style="width:auto">${Object.entries(ST).filter(([k]) => k !== 'na').map(([k, [l]]) => `<option value="${k}" ${x.st === k && !x.na ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="small">Practice score <input type="number" min="0" max="${q.pts}" step="1" data-ausc="${q.n}" value="${x.score ?? ''}" style="width:70px" ${x.na ? 'disabled' : ''}> / ${q.pts}</label>
        <label class="chk small"><input type="checkbox" data-auna="${q.n}" ${x.na ? 'checked' : ''}> Doesn’t apply to us (N/A)</label></div>
      <label class="small" style="display:block;margin-top:6px">Notes (how we meet it, what’s missing)<textarea data-aunote="${q.n}" rows="2">${esc(x.note || '')}</textarea></label>
      <div class="small" style="margin-top:6px"><b>Evidence</b></div>${evHTML(q.n, x, S, D, E, q.ev)}</div>` : ''}</div>`;
}
function cRow(c, S, D) {
  const open = A.sel === c.id;
  return `<div class="auq ${open ? 'on' : ''}"><button type="button" class="auqh" data-ausel="${c.id}"><b>＋</b><span>${esc(c.t)}</span><span class="auqm"><span class="tag grey">Our item</span> <span class="tag ${ST[c.st || ''][1]}">${ST[c.st || ''][0]}</span></span></button>
    ${open ? `<div class="auqb"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><label class="small">Status <select data-aust="${c.id}" style="width:auto">${Object.entries(ST).filter(([k]) => k !== 'na').map(([k, [l]]) => `<option value="${k}" ${(c.st || '') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <button class="link small" type="button" data-aucren="${c.id}">Rename</button><button class="link small" type="button" data-aucdel="${c.id}" style="color:#b8323a">Delete this item</button></div>
      <label class="small" style="display:block;margin-top:6px">Notes<textarea data-aunote="${c.id}" rows="2">${esc(c.note || '')}</textarea></label>
      <div class="small" style="margin-top:6px"><b>Evidence</b></div>${evHTML(c.id, c, S, D, null, [])}</div>` : ''}</div>`;
}
// A question's record, or one of our own items.
const recOf = n => A.doc.custom.find(c => c.id === n) || qOf(n);

function wire(p, S, D) {
  $$('[data-autog]', p).forEach(b => b.onclick = () => { const i = b.dataset.autog; A.open[i] = !A.open[i]; X.draw(); });
  $$('[data-auel]', p).forEach(b => b.onclick = () => { A.open[b.dataset.auel] = true; X.draw(); setTimeout(() => { const el = $('#au_el' + b.dataset.auel); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30); });
  $('#auAll', p).onclick = () => { const any = Object.values(A.open).some(Boolean); ELEMENTS.forEach((_, i) => { A.open[i] = !any; }); X.draw(); };
  $('#auS', p).oninput = e => { A.s = e.target.value; clearTimeout(A.sT); A.sT = setTimeout(() => { X.draw(); const s = $('#auS'); if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); } }, 300); };
  $('#auF', p).onchange = e => { A.f = e.target.value; X.draw(); };
  $$('[data-ausel]', p).forEach(b => b.onclick = () => { A.sel = A.sel === b.dataset.ausel ? '' : b.dataset.ausel; X.draw(); });
  $$('[data-aust]', p).forEach(s => s.onchange = () => { recOf(s.dataset.aust).st = s.value; save(true); X.draw(); });
  $$('[data-ausc]', p).forEach(i => i.onchange = () => { const q = ACSA_Q.find(x => x.n === i.dataset.ausc), v = i.value === '' ? '' : Math.max(0, Math.min(q.pts, Math.round(+i.value))); qOf(q.n).score = v; save(true); X.draw(); });
  $$('[data-auna]', p).forEach(c => c.onchange = () => { const r = qOf(c.dataset.auna); r.na = c.checked; if (c.checked) r.st = 'na'; else if (r.st === 'na') r.st = ''; save(true); X.draw(); });
  $$('[data-aunote]', p).forEach(t => t.oninput = () => { A.typing = true; recOf(t.dataset.aunote).note = t.value; save(); });
  $$('[data-auact]', p).forEach(b => b.onclick = () => runAct(b.dataset.auact, S));
  $$('[data-auhide]', p).forEach(b => b.onclick = () => { const [n, t] = b.dataset.auhide.split('|'), r = recOf(n); r.hide = [...(r.hide || []), t]; save(true); X.draw(); });
  $$('[data-auunhide]', p).forEach(b => b.onclick = () => { recOf(b.dataset.auunhide).hide = []; save(true); X.draw(); });
  $$('[data-auvis]', p).forEach(b => b.onclick = () => { const [n, id] = b.dataset.auvis.split('|'), it = (recOf(n).ev || []).find(x => x.id === id); if (it) { it.aud = it.aud === false; save(true); X.draw(); } });
  $$('[data-audel]', p).forEach(b => { let armed = false; b.onclick = async () => { if (!armed) { armed = true; b.textContent = 'Tap again to remove'; setTimeout(() => { armed = false; b.textContent = '✕'; }, 3000); return; }
    const [n, id] = b.dataset.audel.split('|'), r = recOf(n), it = (r.ev || []).find(x => x.id === id); r.ev = (r.ev || []).filter(x => x.id !== id);
    if (it && it.k === 'file') delFile(X.backend, it.fileId, it.parts).catch(() => {}); save(true); X.draw(); }; });
  $$('[data-auopen]', p).forEach(b => b.onclick = () => { const [n, id] = b.dataset.auopen.split('|'), it = (recOf(n).ev || []).find(x => x.id === id); if (it) openItem(it, S, D); });
  $$('[data-auadd]', p).forEach(b => b.onclick = () => { const [n, k] = b.dataset.auadd.split('|'); addItem(n, k, S, D); });
  $$('[data-aufile]', p).forEach(inp => inp.onchange = async () => { const f = inp.files[0], n = inp.dataset.aufile; if (!f) return;
    if (f.size > 15e6) return toast('That file is over 15 MB. Shrink it or split it first.', 'bad');
    toast('Uploading…'); try { const fid = X.backend.newId('sfiles'), r = await putFile(X.backend, fid, f), rec = recOf(n);
      rec.ev = [...(rec.ev || []), { id: nid(), k: 'file', fileId: fid, parts: r.parts, name: f.name, ftype: f.type, at: Date.now() }]; await save(true); toast('Added'); X.draw(); } catch (e) { toast(errText(e), 'bad'); } });
  $$('[data-aucus]', p).forEach(b => b.onclick = () => X.dialog('Add your own item', `<p class="small muted" style="margin-top:0">Something extra to have ready for element ${b.dataset.aucus}, for example “Previous audit action plan” or “Subcontractor safety records”.</p><input id="auCT" placeholder="What to have ready">`,
    [{ label: 'Cancel' }, { label: 'Add', cls: 'primary', run: dd => { const t = ($('#auCT').value || '').trim(); if (!t) return; const c = { id: 'c' + nid(), el: +b.dataset.aucus, t, st: '', ev: [] }; A.doc.custom.push(c); A.sel = c.id; save(true); dd.close(); X.draw(); } }]));
  $$('[data-aucren]', p).forEach(b => b.onclick = () => { const c = A.doc.custom.find(x => x.id === b.dataset.aucren); X.dialog('Rename item', `<input id="auCT" value="${esc(c.t)}">`, [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: dd => { const t = ($('#auCT').value || '').trim(); if (t) { c.t = t; save(true); } dd.close(); X.draw(); } }]); });
  $$('[data-aucdel]', p).forEach(b => { let armed = false; b.onclick = () => { if (!armed) { armed = true; b.textContent = 'Tap again to delete'; return; } const c = A.doc.custom.find(x => x.id === b.dataset.aucdel);
    (c.ev || []).filter(i => i.k === 'file').forEach(i => delFile(X.backend, i.fileId, i.parts).catch(() => {})); A.doc.custom = A.doc.custom.filter(x => x !== c); save(true); X.draw(); }; });
  $('#auSet', p).onclick = settings;
  $('#auPrint', p).onclick = () => printBinder();
  $('#auInt', p).onclick = printInterviews;
}
function runAct(a, S) {
  const [k, v] = a.split(':');
  if (k === 'go') return X.go(v);
  if (k === 'page') { const m = manualDoc(); if (!m) return toast('Add the HSE manual under Safety → Documents (category “Safety manual”) to open its pages here.', 'bad'); return openDoc(m, +v); }
  if (k === 'forms') { const l = (S.byType[v] || []).slice().sort((a, b) => S.date(b).localeCompare(S.date(a))), f = S.forms.find(x => x.id === v);
    const dd = X.dialog(`${f ? f.name : v}: ${l.length} in this period`, l.length ? `<ul class="tclist">${l.map(r => `<li><button class="link" type="button" data-aufo="${r.id}">${esc(S.title(r))}</button></li>`).join('')}</ul>` : '<p class="muted">None in this period.</p>', [{ label: 'Close' }]);
    $$('[data-aufo]', dd).forEach(b => b.onclick = () => { dd.close(); S.open(l.find(x => x.id === b.dataset.aufo)); }); }
}
function openItem(it, S, D) {
  if (it.k === 'doc') { const d = D.list.find(x => x.id === it.docId); return d ? openDoc(d) : toast('That document was removed', 'bad'); }
  if (it.k === 'page') return runAct('page:' + it.p, S);
  if (it.k === 'file') return openDoc({ title: it.name, fileId: it.fileId, ftype: it.ftype });
  if (it.k === 'link') return window.open(it.url, '_blank', 'noopener');
  if (it.k === 'form') { const r = Object.values(S.byType).flat().find(x => x.id === it.formId); return r ? S.open(r) : toast('That form isn’t in the audit period', 'bad'); }
}
function addItem(n, k, S, D) {
  const rec = recOf(n), push = it => { rec.ev = [...(rec.ev || []), { id: nid(), ...it }]; save(true); X.draw(); };
  if (k === 'doc') return X.dialog('Attach a safety document', D.list.length ? `<select id="auPick" size="10" style="width:100%">${D.list.slice().sort((a, b) => (a.cat + a.title).localeCompare(b.cat + b.title)).map(d => `<option value="${d.id}">${esc(d.cat)}: ${esc(d.title)}</option>`).join('')}</select>` : '<p class="muted">No documents yet. Add them under Safety → Documents, or use “+ File or photo”.</p>',
    [{ label: 'Cancel' }, ...(D.list.length ? [{ label: 'Attach', cls: 'primary', run: dd => { const v = $('#auPick').value; if (!v) return; push({ k: 'doc', docId: v }); dd.close(); } }] : [])]);
  if (k === 'page') return X.dialog('Attach an HSE manual page', `<select id="auPick" size="12" style="width:100%">${HSE_TOC.map(([pg, t]) => `<option value="${pg}">p. ${pg}: ${esc(t)}</option>`).join('')}</select><label class="small">or type a page number <input id="auPg" type="number" min="1" style="width:90px"></label>`,
    [{ label: 'Cancel' }, { label: 'Attach', cls: 'primary', run: dd => { const v = $('#auPg').value || $('#auPick').value; if (!v) return; push({ k: 'page', p: +v }); dd.close(); } }]);
  if (k === 'form') { const all = Object.values(S.byType).flat().sort((a, b) => S.date(b).localeCompare(S.date(a)));
    return X.dialog('Attach a safety form', all.length ? `<select id="auPick" size="12" style="width:100%">${all.map(r => `<option value="${r.id}">${esc(S.title(r))}</option>`).join('')}</select>` : '<p class="muted">No safety forms in the audit period.</p>',
      [{ label: 'Cancel' }, ...(all.length ? [{ label: 'Attach', cls: 'primary', run: dd => { const v = $('#auPick').value; if (!v) return; push({ k: 'form', formId: v, snap: S.title(all.find(r => r.id === v)) }); dd.close(); } }] : [])]); }
  if (k === 'link') return X.dialog('Add a link', '<input id="auT" placeholder="What it is"><input id="auU" type="url" placeholder="https://…" style="margin-top:6px">',
    [{ label: 'Cancel' }, { label: 'Add', cls: 'primary', run: dd => { let u = ($('#auU').value || '').trim(); if (!u) return; if (!/^https?:\/\//i.test(u)) u = 'https://' + u; push({ k: 'link', url: u, t: ($('#auT').value || '').trim() }); dd.close(); } }]);
  if (k === 'note') return X.dialog('Add a note', '<textarea id="auT" rows="4" placeholder="e.g. Binder on the shop shelf has the 2026 subcontractor orientations"></textarea>',
    [{ label: 'Cancel' }, { label: 'Add', cls: 'primary', run: dd => { const t = ($('#auT').value || '').trim(); if (!t) return; push({ k: 'note', t }); dd.close(); } }]);
}
function settings() {
  const d = A.doc, [from, to] = range();
  X.dialog('Audit settings', `<label>Type of audit<select id="auTy"><option value="cert" ${d.type !== 'maint' ? 'selected' : ''}>Certification (external auditor): need 80%, no element under 50%</option><option value="maint" ${d.type === 'maint' ? 'selected' : ''}>Maintenance year (internal): need 60%</option></select></label>
    <label>Auditor (name and company)<input id="auAu" value="${esc(d.auditor || '')}"></label>
    <div class="row" style="gap:8px"><label style="flex:1">Records from<input type="date" id="auFr" value="${esc(from)}"></label><label style="flex:1">to<input type="date" id="auTo" value="${esc(to)}"></label></div>
    <p class="small muted">The counts from the app (forms, FLHAs, inspections, work orders) use these dates. Auditors usually look at the last 12 months.</p>
    <p class="small muted" style="margin-bottom:0">Start over for next year: <button class="link small" type="button" id="auReset" style="color:#b8323a">clear every status, score and note</button> (attached documents stay).</p>`,
    [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: dd => { d.type = $('#auTy').value; d.auditor = $('#auAu').value.trim(); d.from = $('#auFr').value || ''; d.to = $('#auTo').value || ''; save(true); dd.close(); X.draw(); } }]);
  let armed = false; $('#auReset').onclick = e => { if (!armed) { armed = true; e.target.textContent = 'Tap again: clears statuses, scores and notes'; return; }
    Object.values(d.q).forEach(q => { delete q.st; delete q.score; delete q.na; delete q.note; }); d.custom.forEach(c => { c.st = ''; c.note = ''; }); save(true); $('#dlg').close(); X.draw(); toast('Cleared for a new audit'); };
}

/* ---------- Printouts ---------- */
function printBinder() {
  X.dialog('Print the audit binder', `<label class="chk"><input type="checkbox" id="apIn" checked> Office copy: include our notes, statuses and practice scores</label>
    <label class="chk"><input type="checkbox" id="apOff"> Include items marked “office only”</label>
    <label>Elements<select id="apEl"><option value="">All 10 elements</option>${ELEMENTS.map((n, i) => `<option value="${i}">${i + 1}. ${esc(n)}</option>`).join('')}</select></label>
    <p class="small muted" style="margin-bottom:0">For the auditor, untick both boxes: it prints each question with where to find the proof. Documents and files open from the app; print them from there if the auditor wants paper.</p>`,
    [{ label: 'Cancel' }, { label: 'Print', cls: 'primary', run: dd => { const o = { inner: $('#apIn').checked, off: $('#apOff').checked, el: $('#apEl').value }; dd.close(); doPrint(o); } }]);
}
function doPrint({ inner, off, el }) {
  const [from, to] = range(), S = auditSafety(from, to), D = auditDocs(), E = A.ext, d = A.doc, co = X.company() || {};
  const els = ELEMENTS.map((n, i) => ({ n, i, ...elStats(i) })).filter(e => el === '' || e.i === +el);
  const evList = (n, x, autos) => { const hide = x.hide || [], lines = (autos || []).filter(t => !hide.includes(t)).map(t => autoLine(t, S, D, E)).filter(Boolean).map(l => esc(l.txt));
    (x.ev || []).filter(it => off || it.aud !== false).forEach(it => lines.push(`${ICON[it.k]} ${it.k === 'note' ? esc(it.t).replace(/\n/g, '<br>') : esc(itemText(it, D, S))}${it.k === 'link' ? ` <span class="muted">${esc(it.url)}</span>` : ''}`));
    return lines.length ? `<ul style="margin:2px 0 0 18px;padding:0">${lines.map(l => `<li>${l}</li>`).join('')}</ul>` : '<p class="muted" style="margin:2px 0">Nothing attached.</p>'; };
  const cover = `<section class="pg page">${header('COR audit binder', `ACSA 2023 audit instrument · ${d.type === 'maint' ? 'maintenance year' : 'certification audit'} · records ${esc(dLong(from))} to ${esc(dLong(to))}`, co)}
    ${d.auditor ? `<p><b>Auditor:</b> ${esc(d.auditor)}</p>` : ''}
    <table><thead><tr><th>Element</th><th class="n">Questions</th><th class="n">Points</th>${inner ? '<th class="n">Ready</th><th class="n">Practice score</th>' : ''}</tr></thead><tbody>
    ${els.map(e => `<tr><td>${e.i + 1}. ${esc(e.n)}</td><td class="n">${e.nq}</td><td class="n">${e.avail}</td>${inner ? `<td class="n">${e.ready}/${e.all}</td><td class="n">${e.scored ? e.got + ' (' + e.pct + '%)' : ''}</td>` : ''}</tr>`).join('')}</tbody></table>
    <p class="small muted">D = documentation, I = interview, O = observation. Evidence marked “from the app” is kept in the HL Office app and can be shown on screen or printed.</p></section>`;
  const body = els.map(e => `<section class="pg page"><h2 style="font-size:15px">${e.i + 1}. ${esc(e.n)}</h2>
    ${ACSA_Q.filter(q => +q.n.split('.')[0] === e.i + 1).map(q => { const x = d.q[q.n] || {}, st = x.na ? 'na' : x.st || '', sc = scoreOf(q.n);
      return `<div style="break-inside:avoid;border-bottom:1px solid #dde3e8;padding:6px 0"><div><b>${q.n}</b> ${esc(q.q)} <span class="muted">(${q.m}, ${q.pts} pts${q.lv ? ', interview: ' + esc(q.lv) : ''})</span>${inner ? ` · <b>${ST[st][0]}</b>${sc != null ? ' · ' + sc + '/' + q.pts : ''}` : x.na ? ' · <b>N/A</b>' : ''}</div>
        ${inner && x.note ? `<div class="pre" style="margin:2px 0;color:#20412a">${esc(x.note)}</div>` : ''}${evList(q.n, x, q.ev)}</div>`; }).join('')}
    ${d.custom.filter(c => c.el === e.i + 1).map(c => `<div style="break-inside:avoid;border-bottom:1px solid #dde3e8;padding:6px 0"><div><b>＋</b> ${esc(c.t)}${inner ? ' · <b>' + ST[c.st || ''][0] + '</b>' : ''}</div>${inner && c.note ? `<div class="pre" style="margin:2px 0">${esc(c.note)}</div>` : ''}${evList(c.id, c, [])}</div>`).join('')}</section>`).join('');
  printDoc('COR audit binder', cover + body);
}
function printInterviews() {
  const co = X.company() || {}, IQ = ACSA_Q.filter(q => q.m === 'I');
  const LV = [['Workers', /worker|all levels/i], ['Supervisors / foremen', /supervisor|all levels/i], ['Managers', /(^|[^r] )manager|^manager|all levels/i], ['Senior management (owner)', /senior|all levels/i], ['H&S committee / rep', /HSC|all levels/i]];
  const pages = LV.map(([l, re]) => { const qs = IQ.filter(q => re.test(q.lv)); return `<section class="pg page">${header('COR interview prep: ' + l, 'Questions the auditor may ask in person. Go over these at a safety meeting.', co)}
    <table><thead><tr><th style="width:44px">#</th><th>Question</th><th style="width:38%">Our answer / where it is</th></tr></thead><tbody>${qs.map(q => `<tr><td><b>${q.n}</b></td><td>${esc(q.q)}</td><td>${esc(((A.doc.q[q.n] || {}).note || '').slice(0, 300))}</td></tr>`).join('')}</tbody></table></section>`; }).join('');
  printDoc('COR interview prep', pages);
}
