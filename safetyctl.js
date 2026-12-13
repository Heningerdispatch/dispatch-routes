// Safety → Document control and Safety → H&S committee.
//
// Document control (COR element: administration / document control): every policy, SOP, SWP, hazard assessment, ERP and form is its own document
// (split out of the HSE manual once), with a version, an effective date, a review cycle and a full audit trail. "Reviewed, no changes" records the
// administrative review the COR audit asks for; "Revise" records what changed and why, takes the new PDF, and can notify everyone, the crew,
// the office or picked people and ask them to read and sign the new version.
//   Fields on sdocs/{id}: code, ctl: { freq (months), owner (pid), status: 'current'|'retired', lastRev, eff },
//     hist: [{ id, at, by, act: 'split'|'add'|'review'|'revise'|'retire'|'restore', date, ver, note, why, who: [pids], notify, sign }]
//
// H&S committee / representative (Alberta OHS Act, Part 2): meetings with minutes, the standing agenda, actions and recommendations with the
// employer's written response, and posting the minutes to everyone.
//   coraudit/{id} with kind: 'jhsc' — { type: 'meet', date, who: [pids], guests, items: { key: notes }, notes, posted, by, at }
//                                    { type: 'act', t, src, rec (a recommendation to the employer), owner, due, st, resp: { text, date, by }, meet, by, at, done }
import { $, $$, esc, toast, errText } from './common.js';
import { putFile, getFileBlob } from './filestore.js';
import { docsAll, sigsAll, openViewer, DOC_CATS, unpublished, readingOf } from './safetydocs.js';
import { sendTo } from './messages.js';
import { header, printDoc } from './printkit.js';

let X = null;
const K = { cat: '', f: 'all', q: '', sel: new Set(), meets: [], acts: [], jf: 'open' };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dLong = k => k ? new Date(k + 'T12:00').toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const addMon = (k, n) => { const d = new Date(k + 'T12:00'); d.setMonth(d.getMonth() + n); return d.toISOString().slice(0, 10); };
const pname = id => (X.people().find(p => p.id === id) || {}).name || '';
const nid = () => Math.random().toString(36).slice(2, 10);
const active = () => X.people().filter(p => p.active !== false).sort((a, b) => a.name.localeCompare(b.name));
// Until Safety is launched (Admin → Groups & access) nothing here reaches anyone: no notices, no read & sign, no posted minutes,
// split documents stay off the crew app, and documents crews can already see can't get a new PDF.
const held = () => !(X.safetyLive && X.safetyLive());
const isCrew = p => !!p && (['crew', 'shop', 'mech'].includes(p.group) || (!p.group && p.role !== 'admin'));

export function initCtl(ctx) {
  X = ctx;
  ctx.unsubs.push(ctx.backend.watchList('coraudit', [['kind', '==', 'jhsc']], l => { K.meets = l.filter(x => x.type === 'meet').sort((a, b) => b.date.localeCompare(a.date)); K.acts = l.filter(x => x.type === 'act'); if (['sctl', 'jhsc', 'sdash'].includes(ctx.tab())) ctx.draw(); }, () => {}));
}

/* ================= Document control ================= */
// Everything except company certificates is controlled. SDS sheets: 3-year review (manufacturers revise them); the rest yearly.
const CONTROLLED = d => d.cat !== 'Company certificates';
const freqOf = d => (d.ctl && +d.ctl.freq) || (d.cat === 'SDS sheets' ? 36 : 12);
const statusOf = d => (d.ctl && d.ctl.status) || 'current';
const baseOf = d => (d.ctl && (d.ctl.lastRev || d.ctl.eff)) || d.date || (d.at ? new Date(d.at).toISOString().slice(0, 10) : today());
export const nextRev = d => addMon(baseOf(d), freqOf(d));
const dueState = d => statusOf(d) === 'retired' ? 'retired' : nextRev(d) < today() ? 'over' : nextRev(d) <= addMon(today(), 2) ? 'soon' : 'ok';
const codeOf = d => d.code || ((String(d.title).match(/^(SOP|SWP|SDS|FHA)\s*[-.:]?\s*(\d+)/i) || []).slice(1, 3).join(' ').toUpperCase()) || '';
const ctlList = () => docsAll().filter(CONTROLLED);
export const ctlAlerts = () => ({ over: ctlList().filter(d => dueState(d) === 'over').length, soon: ctlList().filter(d => dueState(d) === 'soon').length });
const lastHist = d => (d.hist || [])[(d.hist || []).length - 1];
async function addHist(d, entry, patch = {}) {
  const h = { id: nid(), at: Date.now(), by: X.me(), ver: d.ver || 1, ...entry };
  const data = { ...patch, hist: [...(d.hist || []), h], upd: Date.now(), updBy: X.me() };
  await X.backend.set('sdocs/' + d.id, data, { merge: true }); Object.assign(d, data); return h;
}

const ACT = { publish: 'Put on the crew app', split: 'Split out of the manual', add: 'Added', review: 'Reviewed: no changes', revise: 'Revised', retire: 'Retired', restore: 'Back in use' };
const WHY = ['Annual review', 'Incident or investigation finding', 'Inspection or audit finding', 'Legislation or code change', 'New equipment, task or process', 'Worker or H&S committee feedback', 'Manufacturer update (SDS)', 'Other'];

export function ctlTab(p) {
  const L0 = ctlList(), cats = DOC_CATS.filter(c => L0.some(d => d.cat === c)), manual = docsAll().find(d => (d.toc || []).length && d.fileId);
  const split = manual ? splitPlan(manual) : [], todo = split.filter(x => !x.have);
  const w = K.q.toLowerCase().split(/\s+/).filter(Boolean);
  const L = L0.filter(d => (!K.cat || d.cat === K.cat) && (K.f === 'all' ? statusOf(d) !== 'retired' : K.f === 'retired' ? statusOf(d) === 'retired' : K.f === 'changed' ? (d.hist || []).some(h => h.act === 'revise' && h.at > Date.now() - 365 * 864e5) : dueState(d) === K.f)
    && (!w.length || w.every(x => (codeOf(d) + ' ' + d.title + ' ' + d.cat).toLowerCase().includes(x))))
    .sort((a, b) => (dueState(a) === 'over' ? 0 : 1) - (dueState(b) === 'over' ? 0 : 1) || (a.cat || '').localeCompare(b.cat || '') || String(codeOf(a) || a.title).localeCompare(String(codeOf(b) || b.title), undefined, { numeric: true }));
  const n = s => L0.filter(d => dueState(d) === s).length, changed = L0.filter(d => (d.hist || []).some(h => h.act === 'revise' && h.at > Date.now() - 365 * 864e5)).length;
  const sigOut = L0.reduce((a, d) => a + signNeed(d).filter(x => !signed(d, x.id)).length, 0);
  const tag = d => { const s = dueState(d); return s === 'over' ? '<span class="tag red">Review overdue</span>' : s === 'soon' ? '<span class="tag amber">Review due soon</span>' : s === 'retired' ? '<span class="tag">Retired</span>' : ''; };
  p.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><h2 style="margin:0">Document control</h2>
      <p class="small muted" style="margin:2px 0 0">Every policy, SOP, SWP, hazard assessment and form as its own document: version, effective date, yearly review and a full record of every review and change, for the COR audit.</p></div>
      <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn sm" type="button" id="dcReg">🖨 Document register</button><button class="btn sm" type="button" id="dcLog">🖨 Review & change log</button></div></div>
    <div class="sdtiles" style="margin-top:10px"><button type="button" class="sdtile blue" data-dcf="all"><b>${L0.filter(d => statusOf(d) !== 'retired').length}</b><span>Controlled documents</span></button><button type="button" class="sdtile ${n('over') ? 'red' : 'green'}" data-dcf="over"><b>${n('over')}</b><span>Review overdue</span></button><button type="button" class="sdtile ${n('soon') ? 'amber' : ''}" data-dcf="soon"><b>${n('soon')}</b><span>Review due in 60 days</span></button><button type="button" class="sdtile" data-dcf="changed"><b>${changed}</b><span>Changed in the last 12 months</span></button><div class="sdtile ${sigOut ? 'amber' : ''}"><b>${sigOut}</b><span>Read & sign still to do</span></div></div>
    ${(() => { const up = L0.filter(unpublished); return held() || up.length ? `<div class="banner ${held() ? 'warn' : 'info'}" style="margin-top:10px">${held() ? '<b>🔒 On hold for your review.</b> Nothing here is sent to anyone until you launch Safety: no notices, no read and sign, no posted minutes. ' : ''}${up.length ? `${up.length} document${up.length > 1 ? 's' : ''} split from the manual ${up.length > 1 ? 'are' : 'is'} not on the crew app yet. <button class="btn sm" type="button" id="dcPub" style="margin-left:6px">Publish ${up.length} to the crew app</button>` : ''}</div>` : ''; })()}
    ${manual && todo.length ? `<div class="banner info" style="margin-top:10px"><b>📑 Split “${esc(manual.title)}” into ${todo.length} separate documents</b><div class="small">Each policy, SOP, SWP, hazard assessment, emergency procedure and form becomes its own PDF: crews and office open just that one, and each gets its own version, review date and history. The full manual stays as it is. The new documents stay off the crew app until you publish them.</div><button class="btn primary" type="button" id="dcSplit" style="margin-top:6px">Split the manual</button></div>` : ''}
  </div>
  ${readCard()}
  <div class="card"><div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">
      <select id="dcCat" style="width:auto"><option value="">All kinds</option>${cats.map(c => `<option ${K.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
      <select id="dcF" style="width:auto">${[['all', 'In use'], ['over', 'Review overdue'], ['soon', 'Review due soon'], ['changed', 'Changed in 12 months'], ['retired', 'Retired']].map(([v, l]) => `<option value="${v}" ${K.f === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <input id="dcQ" type="search" placeholder="🔍 Find (e.g. SOP 0014, skid steer, harassment)" value="${esc(K.q)}" style="flex:1 1 220px;width:auto"></div>
    <div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px"><label class="small" style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" id="dcSA" style="width:auto;margin:0"> Select all shown</label><span class="small muted" id="dcSN">${K.sel.size} selected</span><button class="btn sm primary" type="button" id="dcBR">✓ Reviewed, no changes</button></div>
    <div class="tscroll" style="margin-top:6px"><table class="t"><thead><tr><th></th><th>Document</th><th>Version</th><th>Last reviewed</th><th>Next review</th><th>Read & sign</th><th></th></tr></thead><tbody>
    ${L.map(d => { const lh = (d.hist || []).filter(h => ['review', 'revise', 'split', 'add'].includes(h.act)).pop(), need = signNeed(d), done = need.filter(x => signed(d, x.id)).length;
      return `<tr><td><input type="checkbox" data-dcs="${d.id}" ${K.sel.has(d.id) ? 'checked' : ''} aria-label="Select ${esc(d.title)}"></td>
        <td><button class="link" type="button" data-dco="${d.id}" style="text-align:left;padding-left:0"><b>${esc(d.title)}</b></button><div class="small muted">${esc(d.cat || '')}${d.ctl && d.ctl.owner ? ' · owner ' + esc(pname(d.ctl.owner)) : ''}</div>${tag(d)}</td>
        <td class="small">v${d.ver || 1}<div class="muted">${esc(dLong((d.ctl && d.ctl.eff) || d.date))}</div></td>
        <td class="small">${esc(dLong(baseOf(d)))}${lh && lh.act === 'review' ? `<div class="muted">${esc((lh.who || [lh.by]).map(pname).join(', '))}</div>` : ''}</td>
        <td class="small">${statusOf(d) === 'retired' ? '—' : esc(dLong(nextRev(d)))}<div class="muted">every ${freqOf(d)} months</div></td>
        <td class="small">${need.length ? `<span class="tag ${done === need.length ? 'green' : 'amber'}">${done} of ${need.length}</span>` : '<span class="muted">—</span>'}</td>
        <td style="white-space:nowrap"><button class="btn sm" type="button" data-dcrv="${d.id}">✓ Reviewed</button> <button class="btn sm" type="button" data-dcch="${d.id}">✏️ Revise</button> <button class="btn sm" type="button" data-dch="${d.id}">History</button></td></tr>`; }).join('') || `<tr><td colspan="7" class="muted">${L0.length ? 'Nothing matches.' : 'No documents yet. Add the HSE manual in Documents, then split it here.'}</td></tr>`}</tbody></table></div>
    <p class="small muted" style="margin:6px 0 0">The COR audit asks for proof each document was reviewed, even when nothing changed: tick the ones you went through and tap <b>Reviewed, no changes</b>. A change? Tap <b>Revise</b>, say what changed and why, and upload the new PDF: crews then see the new version and can be asked to read and sign it.</p></div>`;
  const redo = () => ctlTab(p);
  $$('[data-dcf]', p).forEach(b => b.onclick = () => { K.f = b.dataset.dcf; redo(); });
  $('#dcCat', p).onchange = e => { K.cat = e.target.value; redo(); };
  $('#dcF', p).onchange = e => { K.f = e.target.value; redo(); };
  let t; $('#dcQ', p).oninput = e => { clearTimeout(t); t = setTimeout(() => { K.q = e.target.value; redo(); const i = $('#dcQ', p); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); };
  const cnt = () => { $('#dcSN', p).textContent = K.sel.size + ' selected'; };
  $$('[data-dcs]', p).forEach(x => x.onchange = () => { x.checked ? K.sel.add(x.dataset.dcs) : K.sel.delete(x.dataset.dcs); cnt(); });
  $('#dcSA', p).onchange = e => { $$('[data-dcs]', p).forEach(x => { x.checked = e.target.checked; e.target.checked ? K.sel.add(x.dataset.dcs) : K.sel.delete(x.dataset.dcs); }); cnt(); };
  $('#dcBR', p).onclick = () => { const ds = L0.filter(d => K.sel.has(d.id)); if (!ds.length) return toast('Tick the documents you reviewed', 'bad'); reviewForm(ds, redo); };
  const byId = id => L0.find(d => d.id === id);
  $$('[data-dco]', p).forEach(b => b.onclick = () => openViewer(X.backend, byId(b.dataset.dco)));
  $$('[data-dcrv]', p).forEach(b => b.onclick = () => reviewForm([byId(b.dataset.dcrv)], redo));
  $$('[data-dcch]', p).forEach(b => b.onclick = () => reviseForm(byId(b.dataset.dcch), redo));
  $$('[data-dch]', p).forEach(b => b.onclick = () => histView(byId(b.dataset.dch)));
  $('#dcReg', p).onclick = () => printRegister(L0);
  $('#dcLog', p).onclick = () => printLog(L0);
  const sp = $('#dcSplit', p); if (sp) sp.onclick = () => splitManual(manual, todo, redo);
  wireRead(p, redo);
  const pb = $('#dcPub', p); if (pb) { let arm = false; pb.onclick = async () => { if (!arm) { arm = true; pb.textContent = 'Tap again: crews will see them'; return; }
    pb.disabled = true; let ok = 0; for (const d of L0.filter(unpublished)) { try { await addHist(d, { act: 'publish', date: today(), note: 'Put on the crew app' }, { pub: true }); ok++; } catch (e) { toast(errText(e), 'bad'); break; } } toast(`${ok} published to the crew app`); redo(); }; }
}

/* ---------- Safety manual reading (onboarding): which documents, who has it, and how far they are ---------- */
const READ_CATS = ['Policies', 'Safe operating procedures (SOPs)', 'Safe work practices (SWPs)', 'Hazard assessments', 'Emergency response'];
const rdCfg = () => ((X.safetyMeta && X.safetyMeta()) || {}).reading || {};
const rdDefault = () => { const L = ctlList().filter(d => statusOf(d) !== 'retired' && READ_CATS.includes(d.cat)); return L.length ? L : ctlList().filter(d => d.cat === 'Safety manual'); };
const rdBase = () => { const b = rdCfg().base; return b ? b.map(id => docsAll().find(d => d.id === id)).filter(Boolean) : rdDefault(); };
const posOf = p => String((p && p.position) || '').trim();
const rdFor = p => { const extra = ((rdCfg().pos || {})[posOf(p)] || []).map(id => docsAll().find(d => d.id === id)).filter(Boolean); return [...new Set([...rdBase(), ...extra])]; };
function readCard() {
  const asked = Object.keys(((X.safetyMeta && X.safetyMeta()) || {}).readAsk || {}).map(pid => ({ p: X.people().find(x => x.id === pid), R: readingOf(pid) })).filter(x => x.p && x.R);
  const pos = Object.keys(rdCfg().pos || {});
  return `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><h3 style="margin:0">📖 Safety manual reading (onboarding)</h3><p class="small muted" style="margin:2px 0 0">Each person opens every document on the list and taps “I’ve read and understand this” at the bottom of it, then signs once. It shows on their HL app, phone or computer. A document revised later comes back to them by itself.</p></div>
      <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn sm" type="button" id="rdPick">Documents on the list (${rdBase().length})</button><button class="btn sm" type="button" id="rdPos">Extra for a position${pos.length ? ` (${pos.length})` : ''}</button><button class="btn sm primary" type="button" id="rdAsk" ${held() ? 'disabled title="On hold until you launch Safety"' : ''}>📖 Give it to people</button></div></div>
    ${held() ? '<p class="small" style="color:#9a4a00;margin:6px 0 0">🔒 On hold: you can set up the list now; giving it to people opens when you launch Safety.</p>' : ''}
    ${asked.length ? `<div class="tscroll" style="margin-top:8px"><table class="t"><thead><tr><th>Person</th><th>Read</th><th>Signed</th><th>Given</th></tr></thead><tbody>${asked.sort((a, b) => a.p.name.localeCompare(b.p.name)).map(({ p, R }) => `<tr><td><b>${esc(p.name)}</b>${posOf(p) ? `<div class="small muted">${esc(posOf(p))}</div>` : ''}</td><td><span class="tag ${R.done === R.docs.length ? 'green' : 'amber'}">${R.done} of ${R.docs.length}</span></td><td class="small">${R.signed ? esc(dLong(new Date(R.signed.at).toISOString().slice(0, 10))) : '—'}</td><td class="small">${esc(dLong(new Date(R.ask.at).toISOString().slice(0, 10)))}</td></tr>`).join('')}</tbody></table></div>` : ''}</div>`;
}
function docPick(title, sel, save) {
  const L = ctlList().filter(d => statusOf(d) !== 'retired' && !['Company certificates', 'Forms'].includes(d.cat)).sort((a, b) => (a.cat || '').localeCompare(b.cat || '') || String(a.title).localeCompare(String(b.title), undefined, { numeric: true }));
  const cats = [...new Set(L.map(d => d.cat))];
  X.dialog(title, `<div style="max-height:55vh;overflow:auto">${cats.map(c => `<h4 style="margin:10px 0 4px">${esc(c)} <button class="link small" type="button" data-rpc="${esc(c)}">all</button></h4>${L.filter(d => d.cat === c).map(d => `<label class="chk"><input type="checkbox" data-rpd="${d.id}" data-cat="${esc(c)}" ${sel.includes(d.id) ? 'checked' : ''}> ${esc(d.title)}</label>`).join('')}`).join('')}</div>`,
    [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async d => { try { await save($$('[data-rpd]:checked').map(x => x.dataset.rpd)); d.close(); toast('Saved'); X.draw(); } catch (e) { toast(errText(e), 'bad'); } } }]);
  $$('[data-rpc]').forEach(b => b.onclick = () => { const bx = $$(`[data-rpd][data-cat="${b.dataset.rpc}"]`), on = !bx.every(x => x.checked); bx.forEach(x => { x.checked = on; }); });
}
function wireRead(p, redo) {
  const sm = patch => X.backend.set('meta/safety', patch, { merge: true });
  $('#rdPick', p).onclick = () => docPick('Documents everyone reads', rdBase().map(d => d.id), ids => sm({ reading: { ...rdCfg(), base: ids } }));
  $('#rdPos', p).onclick = () => { const ps = [...new Set(active().map(posOf).filter(Boolean))].sort();
    X.dialog('Extra reading for a position', `<p class="small muted" style="margin-top:0">On top of the main list, e.g. a plow operator also reads the loader, sand truck and plow truck SOPs. Positions come from each person in People.</p><select id="rdP">${ps.map(x => `<option>${esc(x)}</option>`).join('') || '<option value="">No positions set in People yet</option>'}</select>`,
      [{ label: 'Cancel' }, { label: 'Pick documents', cls: 'primary', run: () => { const po = $('#rdP').value; if (!po) return toast('Set positions in People first', 'bad'); docPick(`Extra for: ${po}`, (rdCfg().pos || {})[po] || [], ids => sm({ reading: { ...rdCfg(), pos: { ...(rdCfg().pos || {}), [po]: ids } } })); } }]); };
  const a = $('#rdAsk', p); if (a) a.onclick = () => { if (held()) return toast('On hold until you launch Safety', 'bad');
    const cur = ((X.safetyMeta && X.safetyMeta()) || {}).readAsk || {};
    X.dialog('Give the safety manual reading to…', `<p class="small muted" style="margin-top:0">It shows as “📖 Safety manual reading” at the top of their HL app.</p>${active().map(x => `<label class="chk" style="display:flex;justify-content:space-between"><span><input type="checkbox" data-rda="${x.id}"> ${esc(x.name)}</span><span class="small muted">${rdFor(x).length} documents${cur[x.id] ? ' · already has it' : ''}</span></label>`).join('')}`,
      [{ label: 'Cancel' }, { label: 'Give it to them', cls: 'primary', run: async d => { const ids = $$('[data-rda]:checked').map(x => x.dataset.rda); if (!ids.length) return toast('Pick people', 'bad');
        const add = Object.fromEntries(ids.map(id => [id, { at: Date.now(), by: X.me(), list: rdFor(X.people().find(x => x.id === id)).map(d => d.id) }]));
        try { await sm({ readAsk: { ...cur, ...add } }); d.close(); toast(`Given to ${ids.length}`); redo(); } catch (e) { toast(errText(e), 'bad'); } } }]); };
}

/* Read & sign: who has to sign which version (the same rules as Documents, plus 'pick' = chosen people). */
const signNeed = d => !d.sign || d.sign === 'none' ? [] : active().filter(x => d.sign === 'all' || (d.sign === 'crew' && isCrew(x)) || (d.sign === 'pick' && (d.pids || []).includes(x.id)) || (d.sign === 'pos' && d.pos && String(x.position || '').toLowerCase().replace(/s$/, '') === String(d.pos).toLowerCase().replace(/s$/, '')));
const signed = (d, pid) => sigsAll().some(s => s.docId === d.id && s.ver === (d.ver || 1) && s.pid === pid);

function peoplePick(id, sel) {
  return `<div id="${id}" class="tecrew" style="max-height:180px;overflow:auto">${active().map(x => `<label class="chk"><input type="checkbox" value="${esc(x.id)}" ${sel.includes(x.id) ? 'checked' : ''}> ${esc(x.name)}</label>`).join('')}</div>`;
}
const picked = id => $$(`#${id} input:checked`).map(x => x.value);

function reviewForm(ds, done) {
  const one = ds.length === 1 ? ds[0] : null;
  X.dialog(one ? `Reviewed: ${one.title}` : `Reviewed: ${ds.length} documents`, `<p class="small muted" style="margin-top:0">Records the administrative review: the date, who reviewed ${one ? 'it' : 'them'}, and that nothing needed to change. The next review date moves forward.</p>
    ${one ? '' : `<ul class="tclist" style="max-height:120px;overflow:auto">${ds.map(d => `<li>${esc(d.title)}</li>`).join('')}</ul>`}
    <label class="f" for="rvD">Date reviewed</label><input id="rvD" type="date" value="${today()}" max="${today()}">
    <label class="f">Reviewed by</label>${peoplePick('rvW', [X.me()])}
    <label class="f" for="rvN">Notes</label><input id="rvN" value="No changes needed." placeholder="e.g. Reviewed with the H&S committee, no changes">
    ${one ? `<label class="f" for="rvF">Review every</label><select id="rvF" style="width:auto">${[6, 12, 24, 36].map(m => `<option value="${m}" ${freqOf(one) === m ? 'selected' : ''}>${m} months</option>`).join('')}</select>` : ''}`,
    [{ label: 'Cancel' }, { label: 'Save review', cls: 'primary', run: async dd => {
      const date = $('#rvD').value || today(), who = picked('rvW'), note = $('#rvN').value.trim(); if (!who.length) return toast('Who reviewed it?', 'bad');
      try { for (const d of ds) await addHist(d, { act: 'review', date, who, note }, { ctl: { ...(d.ctl || {}), lastRev: date, ...(one ? { freq: +$('#rvF').value } : {}) } });
        K.sel.clear(); dd.close(); toast(`Review saved${ds.length > 1 ? ' for ' + ds.length + ' documents' : ''}`); done(); } catch (e) { toast(errText(e), 'bad'); } } }]);
}

function reviseForm(d, done) {
  let file = null; const hold = held(), live = !unpublished(d);
  const dd = X.dialog(`Revise: ${d.title}`, `<p class="small muted" style="margin-top:0">Now v${d.ver || 1}. Saving makes it <b>v${(d.ver || 1) + 1}</b> and keeps a record of what changed, why and who changed it.</p>
    <label class="f" for="cvW">What changed</label><textarea id="cvW" rows="3" placeholder="e.g. Added the 3-point contact rule for getting on and off the loader; new PPE list"></textarea>
    <div class="two"><div><label class="f" for="cvY">Why</label><select id="cvY">${WHY.map(x => `<option>${esc(x)}</option>`).join('')}</select></div><div><label class="f" for="cvE">Effective date</label><input id="cvE" type="date" value="${today()}"></div></div>
    ${hold && live ? '<p class="small" style="color:#9a4a00;margin:8px 0">🔒 Crews can already see this document, so a new PDF can’t go in until Safety is launched. You can still record the change.</p>' : `<label class="f" for="cvF">The updated PDF</label><input id="cvF" type="file" accept="application/pdf,.pdf">
    <p class="small muted" style="margin:2px 0 6px">Upload it so ${hold ? 'office opens' : 'crews and office open'} the new version. Without it, only the change is recorded.</p>`}
    <label class="f" for="cvO">Document owner</label><select id="cvO"><option value="">–</option>${active().filter(x => x.role === 'admin' || !isCrew(x)).map(x => `<option value="${x.id}" ${(d.ctl || {}).owner === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
    <div ${hold ? 'hidden' : ''}><h3 style="margin:12px 0 4px">Tell people</h3>
    <select id="cvN"><option value="">Don’t send a notice</option><option value="all">Everyone (crew and office)</option><option value="crew">All crew</option><option value="office">Office staff</option><option value="pick">Pick people…</option></select>
    <div id="cvPW" hidden>${peoplePick('cvP', [])}</div>
    <label class="chk" style="margin-top:6px"><input type="checkbox" id="cvS"> They must read and sign the new version (it shows as “📘 Read and sign” on their HL app until they do)</label>
    <label class="f" for="cvM">Message</label><textarea id="cvM" rows="3"></textarea></div>
    ${hold ? '<p class="small muted">🔒 Notices and read and sign are held until Safety is launched.</p>' : ''}
    <div id="cvProg" class="small muted"></div>`,
    [...(hold && live ? [] : [{ label: statusOf(d) === 'retired' ? 'Put back in use' : 'Retire it', two: 'Tap again', run: async x => { const ret = statusOf(d) !== 'retired'; try { await addHist(d, { act: ret ? 'retire' : 'restore', date: today(), note: $('#cvW').value.trim() }, { ctl: { ...(d.ctl || {}), status: ret ? 'retired' : 'current' }, ...(ret ? { sign: 'none' } : {}) }); x.close(); toast(ret ? 'Retired: it stays in the history' : 'Back in use'); done(); } catch (e) { toast(errText(e), 'bad'); } } }]),
     { label: 'Cancel' }, { label: 'Save revision', cls: 'primary', run: async x => {
      const what = $('#cvW').value.trim(); if (!what) return toast('Say what changed', 'bad');
      const mode = hold ? '' : $('#cvN').value, pids = mode === 'pick' ? picked('cvP') : [], sign = !hold && $('#cvS').checked;
      if (mode === 'pick' && !pids.length) return toast('Pick who to tell', 'bad');
      if (sign && !mode) return toast('Pick who must read and sign it', 'bad');
      const btns = $$('#dlgF button'); btns.forEach(b => b.disabled = true);
      try {
        const ver = (d.ver || 1) + 1, eff = $('#cvE').value || today(), patch = { ver, date: eff, signAt: Date.now(), ctl: { ...(d.ctl || {}), eff, lastRev: eff, owner: $('#cvO').value || (d.ctl || {}).owner || '', status: 'current' } };
        if (file) { const pr = $('#cvProg'), fid = X.backend.newId('sfiles'); const r = await putFile(X.backend, fid, file, f => { pr.textContent = `Uploading… ${Math.round(f * 100)}%`; });
          Object.assign(patch, { fileId: fid, parts: r.parts, size: r.size, ftype: 'application/pdf', toc: [] }); }   // the old file stays, so the old version can still be shown to an auditor
        const to = mode === 'all' ? active() : mode === 'crew' ? active().filter(isCrew) : mode === 'office' ? active().filter(p => !isCrew(p)) : active().filter(p => pids.includes(p.id));
        if (sign) Object.assign(patch, mode === 'all' ? { sign: 'all' } : mode === 'crew' ? { sign: 'crew' } : { sign: 'pick', pids: to.map(p => p.id) });
        if (d.fileId && file) patch.old = [...(d.old || []), { ver: d.ver || 1, fileId: d.fileId, parts: d.parts, date: d.date }];
        await addHist(d, { act: 'revise', date: eff, ver, note: what, why: $('#cvY').value, notify: mode ? { mode, n: to.length } : null, sign, file: !!file }, patch);
        if (mode && to.length) { const msg = $('#cvM').value.trim(); await sendTo(to.map(p => p.id).filter(id => id !== X.me()), `Updated: ${d.title} (v${ver})`, msg, { kind: 'sdoc', id: d.id }); }
        x.close(); toast(`Saved as v${ver}${mode ? ` · ${to.length} told` : ''}`); done();
      } catch (e) { toast(errText(e), 'bad'); btns.forEach(b => b.disabled = false); }
    } }]);
  const msg = () => { $('#cvM').value = `${d.title} has been updated (effective ${dLong($('#cvE').value || today())}).\nWhat changed: ${$('#cvW').value.trim() || '…'}${$('#cvS').checked ? '\nPlease open 📘 Safety in the HL app to read and sign it.' : '\nYou can read it under 📘 Safety in the HL app.'}`; };
  $('#cvN').onchange = () => { $('#cvPW').hidden = $('#cvN').value !== 'pick'; msg(); };
  ['#cvW', '#cvE', '#cvS'].forEach(s => $(s).addEventListener('input', msg)); $('#cvS').onchange = msg; msg();
  if ($('#cvF')) $('#cvF').onchange = e => { file = e.target.files[0] || null; };
  return dd;
}

function histView(d) {
  const H = [...(d.hist || [])].reverse();
  X.dialog(`History: ${d.title}`, `<p class="small muted" style="margin-top:0">${esc(d.cat || '')} · now v${d.ver || 1}, effective ${esc(dLong((d.ctl && d.ctl.eff) || d.date))} · next review ${esc(dLong(nextRev(d)))}</p>
    ${H.length ? `<table class="t"><thead><tr><th>Date</th><th>What</th><th>By</th></tr></thead><tbody>${H.map(h => `<tr><td class="small" style="white-space:nowrap">${esc(dLong(h.date || new Date(h.at).toISOString().slice(0, 10)))}<div class="muted">v${h.ver || 1}</div></td>
      <td class="small"><b>${esc(ACT[h.act] || h.act)}</b>${h.why ? ` · ${esc(h.why)}` : ''}${h.note ? `<div>${esc(h.note)}</div>` : ''}${h.notify ? `<div class="muted">Told ${h.notify.n} ${h.notify.mode === 'all' ? '(everyone)' : h.notify.mode === 'crew' ? '(crew)' : h.notify.mode === 'office' ? '(office)' : 'people'}${h.sign ? ', read and sign asked' : ''}</div>` : ''}${(d.old || []).some(o => o.ver === (h.ver || 1) - 1) && h.act === 'revise' ? ` <button class="link small" type="button" data-oldv="${(h.ver || 1) - 1}">open v${(h.ver || 1) - 1}</button>` : ''}</td>
      <td class="small">${esc((h.who || [h.by]).map(pname).filter(Boolean).join(', '))}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">No history yet. Reviews and changes from now on are recorded here.</p>'}`,
    [{ label: 'Print', run: () => printLog([d], true) }, { label: 'Close', cls: 'primary' }]);
  $$('[data-oldv]').forEach(b => b.onclick = () => { const o = (d.old || []).find(x => x.ver === +b.dataset.oldv); if (o) openViewer(X.backend, { ...d, title: `${d.title} (v${o.ver}, old)`, fileId: o.fileId, parts: o.parts, toc: [] }); });
}

/* Split the manual: one PDF per table-of-contents entry, from its page to the page before the next entry. Lists, the quiz and the
   manual's own title pages are left out. Uses pdf-lib in the browser; nothing leaves the company's database. */
const CAT_OF = { '1': 'Policies', '2': 'Policies', '3': 'Hazard assessments', '4': 'Safe operating procedures (SOPs)', '5': 'Safe work practices (SWPs)', '6': 'Emergency response', '7': 'Policies', '8': 'Policies', '10': 'Forms' };
function splitPlan(m) {
  const toc = (m.toc || []).slice().sort((a, b) => a[0] - b[0]), have = new Set(docsAll().map(d => String(d.title).toLowerCase()));
  return toc.map(([pg, t, sec], i) => { const to = (toc[i + 1] ? toc[i + 1][0] - 1 : m.pages || pg), num = String(sec || '').match(/^(\d+)\./);
    const cat = num ? CAT_OF[num[1]] : (/^SOP/i.test(t) ? 'Safe operating procedures (SOPs)' : /^SWP/i.test(t) ? 'Safe work practices (SWPs)' : 'Policies');
    return { pg, to: Math.max(pg, to), t, sec, cat, have: have.has(String(t).toLowerCase()) }; })
    .filter(x => x.cat && !/\blist$/i.test(x.t) && !/^9\./.test(x.sec || '') && !/^message from/i.test(x.t));
}
let pdfLibP = null;
const loadPdfLib = () => pdfLibP || (pdfLibP = new Promise((res, rej) => { if (window.PDFLib) return res(window.PDFLib); const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js'; s.onload = () => res(window.PDFLib); s.onerror = () => { pdfLibP = null; rej(new Error('Couldn’t load the PDF tool. Check the internet connection and try again.')); }; document.head.appendChild(s); }));
async function splitManual(m, parts, done) {
  const dd = X.dialog(`Split: ${m.title}`, `<p>Making ${parts.length} separate documents from pages of the manual. Keep this open until it finishes.</p><div class="ccbar" style="width:100%"><span id="spBar" style="width:0%"></span></div><p class="small muted" id="spMsg">Getting the manual…</p>`, [{ label: 'Close' }]);
  try {
    const [lib, blob] = await Promise.all([loadPdfLib(), getFileBlob(X.backend, m.fileId, f => { $('#spMsg').textContent = `Downloading the manual… ${Math.round(f * 100)}%`; })]);
    const src = await lib.PDFDocument.load(await blob.arrayBuffer(), { ignoreEncryption: true }), total = src.getPageCount(); let ok = 0;
    for (const [i, x] of parts.entries()) {
      $('#spMsg').textContent = `${i + 1} of ${parts.length}: ${x.t}`; $('#spBar').style.width = Math.round(i / parts.length * 100) + '%';
      const out = await lib.PDFDocument.create(), idx = []; for (let p = x.pg; p <= Math.min(x.to, total); p++) idx.push(p - 1);
      if (!idx.length) continue;
      (await out.copyPages(src, idx)).forEach(pg => out.addPage(pg));
      const bytes = await out.save(), file = new File([bytes], x.t + '.pdf', { type: 'application/pdf' }), fid = X.backend.newId('sfiles');
      const r = await putFile(X.backend, fid, file), id = X.backend.newId('sdocs'), eff = m.date || today();
      const h = { id: nid(), at: Date.now(), by: X.me(), ver: 1, act: 'split', date: eff, note: `From ${m.title}, pages ${x.pg}${x.to > x.pg ? '–' + x.to : ''}` };
      await X.backend.set('sdocs/' + id, { title: x.t, cat: x.cat, code: codeOf({ title: x.t }), fileId: fid, parts: r.parts, size: r.size, pages: idx.length, ftype: 'application/pdf', ver: 1, date: eff, sign: 'none', toc: [],
        from: { docId: m.id, pg: x.pg, to: x.to }, ctl: { eff, freq: x.cat === 'Forms' ? 24 : 12, status: 'current' }, hist: [h], by: X.me(), at: Date.now(), upd: Date.now(), updBy: X.me() });
      ok++;
    }
    $('#spBar').style.width = '100%'; $('#spMsg').textContent = `Done: ${ok} documents made. Each is in Documents and here, with version 1 and its review date.`; done();
  } catch (e) { $('#spMsg').textContent = errText(e); }
  return dd;
}

/* Prints for the auditor: the register (every controlled document) and the log of reviews and changes for a year. */
function printRegister(L) {
  const rows = L.slice().sort((a, b) => (a.cat || '').localeCompare(b.cat || '') || String(a.title).localeCompare(String(b.title), undefined, { numeric: true }));
  printDoc('Document control register', `<section class="pg">${header('Document control register', 'Printed ' + esc(dLong(today())), X.company())}
    <table class="t"><thead><tr><th>Document</th><th>Kind</th><th>Version</th><th>Effective</th><th>Last reviewed</th><th>Next review</th><th>Status</th></tr></thead><tbody>
    ${rows.map(d => `<tr><td><b>${esc(d.title)}</b></td><td>${esc(d.cat || '')}</td><td>v${d.ver || 1}</td><td>${esc(dLong((d.ctl && d.ctl.eff) || d.date))}</td><td>${esc(dLong(baseOf(d)))}</td><td>${statusOf(d) === 'retired' ? '—' : esc(dLong(nextRev(d)))}${dueState(d) === 'over' ? ' (overdue)' : ''}</td><td>${statusOf(d) === 'retired' ? 'Retired' : 'Current'}</td></tr>`).join('')}</tbody></table></section>`, { landscape: true });
}
function printLog(L, one) {
  const y = new Date().getFullYear(), from = one ? 0 : new Date(y - 1, new Date().getMonth(), new Date().getDate()).getTime();
  const H = L.flatMap(d => (d.hist || []).filter(h => h.at >= from).map(h => ({ d, h }))).sort((a, b) => (b.h.date || '').localeCompare(a.h.date || '') || b.h.at - a.h.at);
  printDoc(one ? `History: ${L[0].title}` : 'Document review and change log', `<section class="pg">${header(one ? `Document history: ${esc(L[0].title)}` : 'Document review and change log', (one ? '' : 'Last 12 months · ') + 'Printed ' + esc(dLong(today())), X.company())}
    <table class="t"><thead><tr><th>Date</th>${one ? '' : '<th>Document</th>'}<th>Version</th><th>What</th><th>Details</th><th>By</th></tr></thead><tbody>
    ${H.map(({ d, h }) => `<tr><td>${esc(dLong(h.date || new Date(h.at).toISOString().slice(0, 10)))}</td>${one ? '' : `<td>${esc(d.title)}</td>`}<td>v${h.ver || 1}</td><td><b>${esc(ACT[h.act] || h.act)}</b>${h.why ? '<br>' + esc(h.why) : ''}</td><td>${esc(h.note || '')}${h.notify ? `<br><i>Told ${h.notify.n} people${h.sign ? ', read and sign asked' : ''}</i>` : ''}</td><td>${esc((h.who || [h.by]).map(pname).filter(Boolean).join(', '))}</td></tr>`).join('') || `<tr><td colspan="6">No reviews or changes recorded${one ? '' : ' in the last 12 months'}.</td></tr>`}</tbody></table></section>`, { landscape: !one });
}

/* ================= H&S committee / representative ================= */
const AGENDA = [['prev', 'Last meeting’s minutes and open actions'], ['inc', 'Incidents, near misses and first aid since the last meeting'], ['haz', 'Hazard reports and worker concerns'], ['insp', 'Workplace inspections'],
  ['docs', 'Policy and procedure changes'], ['train', 'Training and orientation'], ['ohs', 'OHS officer visits, orders or legislation changes'], ['other', 'Other business']];
const freqM = () => +((X.safetyMeta && X.safetyMeta().hscFreq) || 3);
const members = () => { const h = (X.safetyMeta && X.safetyMeta().hsc) || {}; return Object.entries(h).map(([pid, v]) => ({ pid, role: v.role, p: X.people().find(x => x.id === pid) })).filter(x => x.p); };
const nextMeet = () => K.meets[0] ? addMon(K.meets[0].date, freqM()) : today();
const actOpen = a => !['done', 'declined'].includes(a.st);
export const jhscAlerts = () => ({ meetDue: nextMeet() <= today() && (members().length > 0 || K.meets.length > 0), over: K.acts.filter(a => actOpen(a) && a.due && a.due < today()).length, resp: K.acts.filter(a => a.rec && !a.resp && actOpen(a)).length });
const ST = { open: ['Open', 'amber'], prog: ['In progress', 'blue'], done: ['Done', 'green'], declined: ['Not going ahead', ''] };

export function jhscTab(p) {
  const M = members(), committee = M.some(x => /Committee/.test(x.role)), A = K.acts.filter(a => K.jf === 'all' || (K.jf === 'open' ? actOpen(a) : K.jf === 'rec' ? a.rec : !actOpen(a))).sort((a, b) => (actOpen(b) ? 1 : 0) - (actOpen(a) ? 1 : 0) || (a.due || '9').localeCompare(b.due || '9'));
  const al = jhscAlerts();
  p.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><h2 style="margin:0">Health & Safety ${committee ? 'Committee' : M.length ? 'Representative' : 'Committee / Representative'}</h2>
      <p class="small muted" style="margin:2px 0 0">Meetings and minutes, the things the committee is working on, and recommendations to the company with the written response.</p></div>
      <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn primary" type="button" id="jmNew">+ Meeting</button><button class="btn" type="button" id="jaNew">+ Action or recommendation</button></div></div>
    <div class="sdtiles" style="margin-top:10px"><div class="sdtile ${al.meetDue ? 'red' : 'green'}"><b>${esc(dLong(nextMeet()))}</b><span>Next meeting due (every ${freqM()} months)</span></div><div class="sdtile ${al.over ? 'red' : ''}"><b>${K.acts.filter(actOpen).length}</b><span>Open actions${al.over ? ` · ${al.over} overdue` : ''}</span></div><div class="sdtile ${al.resp ? 'amber' : ''}"><b>${al.resp}</b><span>Recommendations waiting on the company’s answer</span></div><div class="sdtile blue"><b>${K.meets.filter(m => m.date >= `${new Date().getFullYear()}-01-01`).length}</b><span>Meetings this year</span></div></div>
    <p class="small" style="margin:10px 0 0"><b>Members:</b> ${M.length ? M.map(x => `${esc(x.p.name)} <span class="muted">(${esc(x.role)})</span>`).join(' · ') : '<span class="muted">none yet</span>'} · <button class="link small" type="button" id="jmMem">Change in Documents</button> · Meet every <select id="jmF" style="width:auto;display:inline-block">${[1, 2, 3, 6].map(n => `<option value="${n}" ${freqM() === n ? 'selected' : ''}>${n} month${n > 1 ? 's' : ''}</option>`).join('')}</select></p>
    ${held() ? '<div class="banner warn" style="margin-top:8px"><b>🔒 On hold for your review.</b> Minutes can’t be posted to anyone until you launch Safety.</div>' : ''}
    <p class="small muted" style="margin:4px 0 0">Alberta OHS: a joint committee where there are 20 or more workers, a representative for 5 to 19. Keep minutes, post them where workers can see them, and answer committee recommendations in writing.</p></div>
  <div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><h3 style="margin:0">Actions & recommendations</h3><div class="row" style="gap:6px">${[['open', 'Open'], ['rec', 'Recommendations'], ['done', 'Done'], ['all', 'All']].map(([k, l]) => `<button class="btn sm ${K.jf === k ? 'primary' : ''}" type="button" data-jaf="${k}">${l}</button>`).join('')}</div></div>
    <div class="tscroll"><table class="t"><thead><tr><th>What</th><th>Who</th><th>Due</th><th>Status</th><th>Company response</th><th></th></tr></thead><tbody>
    ${A.map(a => `<tr style="${actOpen(a) && a.due && a.due < today() ? 'background:var(--warn-bg)' : ''}"><td><b>${esc(a.t)}</b>${a.rec ? ' <span class="tag blue">Recommendation</span>' : ''}<div class="small muted">${esc(a.src || '')}${a.meet ? ' · from the ' + esc(dLong((K.meets.find(m => m.id === a.meet) || {}).date)) + ' meeting' : ''}</div></td>
      <td class="small">${esc(pname(a.owner))}</td><td class="small">${esc(dLong(a.due))}</td><td><span class="tag ${(ST[a.st] || ST.open)[1]}">${esc((ST[a.st] || ST.open)[0])}</span></td>
      <td class="small">${a.rec ? (a.resp ? `${esc(a.resp.text)}<div class="muted">${esc(dLong(a.resp.date))} · ${esc(pname(a.resp.by))}</div>` : '<span style="color:#9a4a00">Waiting</span>') : '<span class="muted">—</span>'}</td>
      <td><button class="btn sm" type="button" data-jae="${a.id}">Update</button></td></tr>`).join('') || '<tr><td colspan="6" class="muted">Nothing here.</td></tr>'}</tbody></table></div></div>
  <div class="card"><h3 style="margin-top:0">Meetings</h3>${K.meets.length ? `<div class="tscroll"><table class="t"><thead><tr><th>Date</th><th>Attended</th><th>Actions</th><th>Minutes</th><th></th></tr></thead><tbody>${K.meets.map(m => `<tr><td><b>${esc(dLong(m.date))}</b></td><td class="small">${esc((m.who || []).map(pname).join(', '))}${m.guests ? ` · ${esc(m.guests)}` : ''}</td><td class="small">${K.acts.filter(a => a.meet === m.id).length}</td><td class="small">${m.posted ? `<span class="tag green">Posted ${esc(dLong(m.posted.date))}</span>` : '<span class="tag amber">Not posted</span>'}</td>
      <td style="white-space:nowrap"><button class="btn sm" type="button" data-jme="${m.id}">Open</button> <button class="btn sm" type="button" data-jmp="${m.id}">🖨</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted" style="margin:0">No meetings recorded yet.</p>'}</div>`;
  const redo = () => jhscTab(p);
  $('#jmNew', p).onclick = () => meetForm(null, redo);
  $('#jaNew', p).onclick = () => actForm(null, null, redo);
  $('#jmMem', p).onclick = () => X.go('sdocs');
  $('#jmF', p).onchange = async e => { try { await X.backend.set('meta/safety', { hscFreq: +e.target.value }, { merge: true }); toast('Saved'); } catch (er) { toast(errText(er), 'bad'); } };
  $$('[data-jaf]', p).forEach(b => b.onclick = () => { K.jf = b.dataset.jaf; redo(); });
  $$('[data-jae]', p).forEach(b => b.onclick = () => actForm(K.acts.find(a => a.id === b.dataset.jae), null, redo));
  $$('[data-jme]', p).forEach(b => b.onclick = () => meetForm(K.meets.find(m => m.id === b.dataset.jme), redo));
  $$('[data-jmp]', p).forEach(b => b.onclick = () => printMinutes(K.meets.find(m => m.id === b.dataset.jmp)));
}

// What the meeting should look at, filled in from the app: document changes since the last meeting and the open actions.
function sinceLast(m) {
  const prev = K.meets.find(x => x.id !== (m && m.id) && x.date < ((m && m.date) || today())), from = prev ? new Date(prev.date + 'T00:00').getTime() : Date.now() - 92 * 864e5;
  const docs = docsAll().flatMap(d => (d.hist || []).filter(h => h.act === 'revise' && h.at >= from).map(h => `${d.title} → v${h.ver}: ${h.note}`));
  const acts = K.acts.filter(a => actOpen(a) && a.meet !== (m && m.id)).map(a => `${a.t} (${pname(a.owner) || 'no one'}${a.due ? ', due ' + dLong(a.due) : ''})`);
  return { prev, docs, acts };
}
function meetForm(m, done) {
  const isNew = !m; m = m || { date: today(), who: members().map(x => x.pid), guests: '', items: {}, notes: '' };
  const s = sinceLast(m), mine = K.acts.filter(a => a.meet && a.meet === m.id);
  const auto = { prev: s.acts.length ? 'Open actions:\n• ' + s.acts.join('\n• ') : '', docs: s.docs.length ? '• ' + s.docs.join('\n• ') : '' };
  const dd = X.dialog(isNew ? 'H&S meeting' : `H&S meeting · ${dLong(m.date)}`, `<div class="two"><div><label class="f" for="jmD">Date</label><input id="jmD" type="date" value="${esc(m.date)}"></div><div><label class="f" for="jmG">Guests</label><input id="jmG" value="${esc(m.guests || '')}" placeholder="e.g. OHS officer, supplier"></div></div>
    <label class="f">Who attended</label>${peoplePick('jmW', m.who || [])}
    <h3 style="margin:12px 0 4px">Agenda and minutes</h3><p class="small muted" style="margin:0 0 6px">${s.prev ? `Since the last meeting on ${esc(dLong(s.prev.date))}: ` : ''}open actions and document changes are filled in from the app.</p>
    ${AGENDA.map(([k, l]) => `<label class="f" for="jmI_${k}">${esc(l)}</label><textarea id="jmI_${k}" rows="${['prev', 'docs'].includes(k) ? 3 : 2}" placeholder="Notes, or “None”">${esc((m.items || {})[k] ?? (isNew ? auto[k] || '' : ''))}</textarea>`).join('')}
    <label class="f" for="jmN">Other notes</label><textarea id="jmN" rows="2">${esc(m.notes || '')}</textarea>
    ${mine.length ? `<p class="small"><b>Actions from this meeting:</b> ${mine.map(a => esc(a.t)).join(' · ')}</p>` : ''}`,
    [...(!isNew && !held() ? [{ label: m.posted ? 'Post again' : '📢 Post the minutes', run: async x => { await saveM(x, true); } }] : []), ...(!isNew ? [{ label: '+ Action', run: async x => { const id = await saveM(x, false, true); if (id) actForm(null, id, done); } }] : []),
     { label: 'Cancel' }, { label: isNew ? 'Save meeting' : 'Save', cls: 'primary', run: x => saveM(x) }]);
  async function saveM(x, post, keep) {
    const date = $('#jmD').value; if (!date) { toast('Pick the date', 'bad'); return null; }
    const who = picked('jmW'); if (!who.length) { toast('Who attended?', 'bad'); return null; }
    const id = m.id || X.backend.newId('coraudit'), data = { kind: 'jhsc', type: 'meet', date, who, guests: $('#jmG').value.trim(), items: Object.fromEntries(AGENDA.map(([k]) => [k, $('#jmI_' + k).value.trim()])), notes: $('#jmN').value.trim(), by: m.by || X.me(), at: m.at || Date.now(), upd: Date.now() };
    try {
      if (post) { const to = active().map(p => p.id).filter(i => i !== X.me()), body = minutesText({ ...m, ...data, id });
        await sendTo(to, `H&S meeting minutes · ${dLong(date)}`, body, { kind: 'jhsc', id }); data.posted = { date: today(), by: X.me(), n: to.length }; }
      await X.backend.set('coraudit/' + id, data, { merge: true }); m = { ...m, ...data, id };
      if (!keep) { x.close(); toast(post ? `Minutes posted to ${data.posted.n} people` : 'Meeting saved'); done(); }
      return id;
    } catch (e) { toast(errText(e), 'bad'); return null; }
  }
  return dd;
}
const minutesText = m => [`Health & Safety meeting, ${dLong(m.date)}`, `Attended: ${(m.who || []).map(pname).join(', ')}${m.guests ? '; guests: ' + m.guests : ''}`, '',
  ...AGENDA.filter(([k]) => (m.items || {})[k]).map(([k, l]) => `${l}:\n${m.items[k]}`), m.notes ? `Other notes:\n${m.notes}` : '',
  ...(K.acts.filter(a => a.meet === m.id).length ? ['Actions:', ...K.acts.filter(a => a.meet === m.id).map(a => `• ${a.t}${a.owner ? ' – ' + pname(a.owner) : ''}${a.due ? ', by ' + dLong(a.due) : ''}`)] : [])].filter(x => x !== '').join('\n\n');
function printMinutes(m) {
  const acts = K.acts.filter(a => a.meet === m.id);
  printDoc(`H&S meeting minutes ${m.date}`, `<section class="pg">${header('Health & Safety meeting minutes', esc(dLong(m.date)), X.company())}
    <p><b>Attended:</b> ${esc((m.who || []).map(pname).join(', '))}${m.guests ? `<br><b>Guests:</b> ${esc(m.guests)}` : ''}</p>
    ${AGENDA.map(([k, l]) => `<h3 style="margin:12px 0 2px">${esc(l)}</h3><p style="white-space:pre-wrap;margin:0">${esc((m.items || {})[k] || 'None')}</p>`).join('')}
    ${m.notes ? `<h3 style="margin:12px 0 2px">Other notes</h3><p style="white-space:pre-wrap;margin:0">${esc(m.notes)}</p>` : ''}
    <h3 style="margin:14px 0 4px">Actions and recommendations</h3>${acts.length ? `<table class="t"><thead><tr><th>What</th><th>Who</th><th>Due</th><th>Status</th></tr></thead><tbody>${acts.map(a => `<tr><td>${esc(a.t)}${a.rec ? ' (recommendation)' : ''}</td><td>${esc(pname(a.owner))}</td><td>${esc(dLong(a.due))}</td><td>${esc((ST[a.st] || ST.open)[0])}</td></tr>`).join('')}</tbody></table>` : '<p>None.</p>'}
    <p style="margin-top:28px">Co-chair (workers): ____________________ &nbsp;&nbsp; Co-chair (employer): ____________________</p>${m.posted ? `<p class="small">Posted to ${m.posted.n} people in the HL app on ${esc(dLong(m.posted.date))}.</p>` : ''}</section>`);
}
function actForm(a, meetId, done) {
  const isNew = !a; a = a || { t: '', src: meetId ? 'H&S meeting' : '', rec: false, owner: '', due: addMon(today(), 1), st: 'open', meet: meetId || '' };
  const SRC = ['H&S meeting', 'Workplace inspection', 'Incident or near miss', 'Hazard report / worker concern', 'Audit finding', 'OHS officer', 'Other'];
  X.dialog(isNew ? 'Action or recommendation' : 'Update', `<label class="f" for="jaT">What needs to happen</label><textarea id="jaT" rows="2">${esc(a.t)}</textarea>
    <div class="two"><div><label class="f" for="jaS">Where it came from</label><select id="jaS">${SRC.map(x => `<option ${a.src === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div><div><label class="f" for="jaO">Who’s doing it</label><select id="jaO"><option value="">–</option>${active().map(x => `<option value="${x.id}" ${a.owner === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div></div>
    <div class="two"><div><label class="f" for="jaD">Due</label><input id="jaD" type="date" value="${esc(a.due || '')}"></div><div><label class="f" for="jaST">Status</label><select id="jaST">${Object.entries(ST).map(([k, [l]]) => `<option value="${k}" ${a.st === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
    <label class="chk"><input type="checkbox" id="jaR" ${a.rec ? 'checked' : ''}> A recommendation from the committee to the company (needs a written answer)</label>
    <div id="jaRW" ${a.rec ? '' : 'hidden'}><label class="f" for="jaRT">Company’s answer</label><textarea id="jaRT" rows="2" placeholder="What the company will do, and by when, or why not">${esc((a.resp || {}).text || '')}</textarea></div>`,
    [...(!isNew ? [{ label: 'Delete', cls: 'danger', two: 'Tap again to delete', run: async x => { try { await X.backend.del('coraudit/' + a.id); x.close(); done(); } catch (e) { toast(errText(e), 'bad'); } } }] : []),
     { label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async x => {
      const t = $('#jaT').value.trim(); if (!t) return toast('Say what needs to happen', 'bad');
      const rec = $('#jaR').checked, rt = rec ? $('#jaRT').value.trim() : '', st = $('#jaST').value;
      const data = { kind: 'jhsc', type: 'act', t, src: $('#jaS').value, owner: $('#jaO').value, due: $('#jaD').value, st, rec, meet: a.meet || '', by: a.by || X.me(), at: a.at || Date.now(), upd: Date.now(),
        resp: rt ? ((a.resp && a.resp.text === rt) ? a.resp : { text: rt, date: today(), by: X.me() }) : null, ...(st === 'done' && a.st !== 'done' ? { doneAt: today() } : {}) };
      try { await X.backend.set('coraudit/' + (a.id || X.backend.newId('coraudit')), data, { merge: true }); x.close(); toast('Saved'); done(); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  $('#jaR').onchange = () => { $('#jaRW').hidden = !$('#jaR').checked; };
}
