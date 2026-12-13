// New-hire onboarding (Safety → Employee profiles → a person → Onboarding), built from the office's Onboarding Package.
// One doc per new hire: onboard/{personId} =
//   { started, startedBy, start (first day), items: { key: { st: 'done'|'na', at, by } }, open: [{ t, who, due, done }],
//     first: { position, sup, start, time, where, office, phone, email, other, sentAt },
//     keyT: 'done'|'na'|'pending', keyBy,                       // keyholder & alarm training
//     prop: [{ item, qty, issued, returned }], propVer,         // company property record
//     ppe: [{ item, qty, note, cost }], ppePay, ppeVer,          // payroll deduction authorization
//     emp: { addr, city, phone, alt, email, emerg: [{ name, phone, email, rel }], at },   // from the employee's phone
//     ack: { sig, at, keyT }, propAck: { sig, at, ver }, ppeAck: { sig, at, ver },       // signed on the employee's phone
//     done: { by, at } }
// Payroll forms (SIN, banking, TD1s) and driver abstract consents stay on paper with payroll: the checklist only ticks that they're in.
import { $, $$, esc, toast, errText } from './common.js';
import { openViewer, auditDocs } from './safetydocs.js';
import { header, printDoc } from './printkit.js';

let X = null;
const O = { list: {}, view: null, onbDoc: '' };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dLong = k => k ? new Date(k + 'T12:00').toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : '';
const dS = ms => ms ? new Date(ms).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const pname = id => (X.people().find(p => p.id === id) || {}).name || '';

// The New Hire Checklist. auto(o, f) says whether it's done on its own; emp = done by the employee on their phone.
const SECS = [
  ['Hiring documents', [['interview', 'Interview form'], ['resume', 'Résumé or employment application received'], ['agree', 'Signed employment agreement filed']]],
  ['Payroll setup (kept with payroll, not in the app)', [['payform', 'Employee Information and Payroll Setup form received'], ['td1', 'Federal and Alberta TD1 forms received'], ['deposit', 'Direct deposit document received and payroll set up'], ['paymail', 'Personal email confirmed and pay statement instructions reviewed']]],
  ['On the employee’s phone', [['emp', 'Contact details and emergency contacts', (o) => !!(o.emp && (o.emp.emerg || []).some(e => e.name))],
    ['ack', 'Employee acknowledgements signed', (o) => !!(o.ack && o.ack.sig)],
    ['propSig', 'Company property record signed', (o) => !(o.prop || []).some(r => r.item && (r.qty || r.issued)) ? 'na' : !!(o.propAck && o.propAck.sig && o.propAck.ver === (o.propVer || 1))],
    ['ppeSig', 'Deduction authorization signed', (o) => !(o.ppe || []).some(r => r.item && +r.cost) ? 'na' : !!(o.ppeAck && o.ppeAck.sig && o.ppeAck.ver === (o.ppeVer || 1))]]],
  ['Driving (where it applies)', [['lic', 'Driver’s licence checked: class, validity, restrictions (add it with a photo under Training & tickets)', (o, f) => f.lic || undefined], ['abs', 'Driver abstract received and reviewed (add it under Training & tickets)', (o, f) => f.abs || undefined],
    ['absCon', 'Driver abstract consent for Heninger signed (registry request)'], ['insCon', 'Insurance abstract consent signed and sent to the insurance contact']]],
  ['Company property and PPE', [['uniform', 'Uniform and other company equipment issued and recorded', (o) => (o.prop || []).some(r => /uniform|shirt|sweater|hood/i.test(r.item || '')) || undefined], ['ppeIss', 'Required PPE issued and use reviewed'],
    ['fuel', 'Fuel card issued and recorded (where authorized)', (o) => (o.prop || []).some(r => /fuel/i.test(r.item || '') && r.qty) || undefined], ['key', 'Building key issued and recorded (where authorized)', (o) => (o.prop || []).some(r => /key/i.test(r.item || '') && r.qty) || undefined]]],
  ['Systems and access', [['pin', 'HL app PIN set up and clock-in shown', (o, f) => f.pin || undefined], ['appfn', 'HL crew app functions shown (routes, FLHA, reports)'], ['bldg', 'Building access and alarm PIN assigned (where needed)']]],
  ['Orientation and training', [['first', 'First day information sheet given', (o) => !!(o.first && o.first.sentAt) || undefined], ['pack', 'Take-home package given and first-shift details confirmed'], ['tour', 'Shop and yard tour, including parking and facilities'],
    ['orient', 'Worker safety orientation checklist done', (o, f) => f.orient || undefined], ['quiz', 'Safety quiz passed', (o, f) => f.quiz || undefined], ['docs', 'Safety documents read and signed', (o, f) => f.docs || undefined], ['reading', 'Safety manual reading: every part acknowledged and signed', (o, f) => f.reading || undefined], ['keyT', 'Keyholder and alarm training', (o) => o.keyT === 'done' ? true : o.keyT === 'na' ? 'na' : undefined], ['site', 'Site and equipment training for the first assignment']]]];
const ITEMS = SECS.flatMap(([, l]) => l);
function stateOf(o, f, [k, , auto]) {
  const m = (o.items || {})[k];
  if (m && m.st) return { st: m.st, by: m.by, at: m.at, man: true };
  const a = auto ? auto(o, f) : undefined;
  if (a === true) return { st: 'done', auto: true }; if (a === 'na') return { st: 'na', auto: true };
  return { st: '' };
}
export function onbCount(pid) { const o = O.list[pid]; if (!o) return null; const f = X.facts(pid), s = ITEMS.map(i => stateOf(o, f, i).st); return { left: s.filter(x => !x).length, total: s.length, done: !!o.done }; }

export function initOnboard(ctx) {
  X = ctx;
  ctx.unsubs.push(ctx.backend.watchList('onboard', [], os => { O.list = Object.fromEntries(os.map(o => [o.id, o])); if (['speople', 'sdash'].includes(ctx.tab())) ctx.draw(); }, () => {}));
  ctx.unsubs.push(ctx.backend.watch('meta/safety', m => { O.onbDoc = (m && m.onbDoc) || ''; }, () => {}));
}
// For the safety dashboard: new hires still onboarding.
export function onbDash() { const act = X.people().filter(p => p.active !== false); const l = Object.values(O.list).filter(o => !o.done && act.some(p => p.id === o.id)); return l.map(o => ({ pid: o.id, ...onbCount(o.id) })); }
export const onbViewing = () => !!O.view;
export function onbOpen(pid) { O.view = pid; X.draw(); }

async function save(pid, patch) { try { await X.backend.set('onboard/' + pid, { ...patch, upd: Date.now() }, { merge: true }); } catch (e) { toast(errText(e), 'bad'); throw e; } }
export async function startOnboard(x) {
  if (O.list[x.id]) return onbOpen(x.id);
  const t = x.time || {};
  await save(x.id, { started: Date.now(), startedBy: X.me(), start: t.hired || '', items: {}, open: [], prop: [{ item: 'Building key', qty: '', issued: '', returned: '' }, { item: 'Fuel card (last 4 digits)', qty: '', issued: '', returned: '' }, { item: 'Uniform T-shirts', qty: '', issued: '', returned: '' }, { item: 'Hooded sweater', qty: '', issued: '', returned: '' }],
    ppe: [{ item: 'Safety glasses', qty: '', note: '', cost: '' }, { item: 'Hearing protection', qty: '', note: '', cost: '' }, { item: 'High visibility vest', qty: '', note: '', cost: '' }, { item: 'Driver’s abstract', qty: '', note: '', cost: '' }], ppePay: 'first pay cheque', propVer: 1, ppeVer: 1,
    first: { position: x.position || '', sup: '', start: t.hired || '', time: '', where: '4605 1st Street SE, Calgary (shop)', office: 'Dianna Clarke, Office & HR Manager', phone: '403-453-1466', email: 'admin@heningerlandscaping.com', other: '' } });
  O.view = x.id; X.draw(); toast('Onboarding started');
}

/* ---------- Office view ---------- */
export function onbRender(p) {
  const x = X.people().find(y => y.id === O.view), o = O.list[O.view];
  if (!x || !o) { O.view = null; return X.draw(); }
  const f = X.facts(x.id), c = onbCount(x.id), docs = auditDocs().list;
  const chip = (it) => { const s = stateOf(o, f, it), [k, l] = it, emp = SECS[2][1].includes(it);
    return `<li class="onbi ${s.st}"><button type="button" class="onbck" data-onbk="${k}" ${s.auto ? 'title="Done automatically from the app"' : ''}>${s.st === 'done' ? '✓' : s.st === 'na' ? 'N/A' : ''}</button>
      <span>${esc(l)}${emp ? ' <span class="tag blue">on their phone</span>' : ''}${s.auto ? ' <span class="small muted">(automatic)</span>' : s.by ? ` <span class="small muted">${esc(pname(s.by))} ${esc(dS(s.at))}</span>` : ''}</span></li>`; };
  const em = o.emp || {};
  p.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><button class="btn sm" type="button" id="obBack">‹ ${esc(x.name)}’s profile</button>
      <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn sm" type="button" id="obFirst">📄 First day sheet</button><button class="btn sm" type="button" id="obPrint">🖨 Print onboarding file</button></div></div>
    <h2 style="margin:8px 0 2px">Onboarding: ${esc(x.name)}</h2>
    <p class="small muted" style="margin:0">${x.position ? esc(x.position) + ' · ' : ''}started ${esc(dS(o.started))}${o.done ? ` · <span class="tag green">Completed ${esc(dS(o.done.at))} by ${esc(pname(o.done.by))}</span>` : ` · <b>${c.total - c.left} of ${c.total}</b> done`}</p>
    <p class="small" style="margin:8px 0 0">Tap a box to tick it, tap again for N/A, again to clear. Items marked <span class="tag blue">on their phone</span> tick themselves when ${esc(x.name.split(' ')[0])} finishes them in the HL crew app (they see a 👋 banner).</p></div>
  ${SECS.map(([h, list]) => `<div class="card"><h3 style="margin-top:0">${esc(h)}</h3><ul class="onbl">${list.map(chip).join('')}</ul>
    ${h.startsWith('On the employee') ? `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><label class="small">Handbook they read before signing: <select id="obDoc" style="width:auto"><option value="">Pick from Safety documents…</option>${docs.map(d => `<option value="${d.id}" ${O.onbDoc === d.id ? 'selected' : ''}>${esc(d.title)}</option>`).join('')}</select></label></div>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><label class="small">Keyholder & alarm training: <select id="obKey" style="width:auto">${[['pending', 'Pending'], ['done', 'Completed'], ['na', 'Not applicable']].map(([v, l]) => `<option value="${v}" ${(o.keyT || 'pending') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="small">Trainer <select id="obKeyBy" style="width:auto"><option value="">–</option>${X.people().filter(p => p.active !== false).map(p => `<option value="${p.id}" ${o.keyBy === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label></div>
      ${o.emp ? `<div class="sff" style="margin-top:8px"><b>From their phone</b> <span class="small muted">${esc(dS(o.emp.at))}</span><div class="small">${esc([em.addr, em.city].filter(Boolean).join(', '))}<br>📱 ${esc(em.phone || '')}${em.alt ? ' · ' + esc(em.alt) : ''} · ✉️ ${esc(em.email || '')}</div>
        <div class="small" style="margin-top:4px"><b>Emergency contacts:</b> ${(em.emerg || []).filter(e => e.name).map(e => `${esc(e.name)} (${esc(e.rel || '')}) <a href="tel:${esc((e.phone || '').replace(/[^0-9+]/g, ''))}">${esc(e.phone || '')}</a>`).join(' · ') || '–'}</div></div>` : ''}` : ''}
    ${h.startsWith('Company property') ? propHTML(o) : ''}</div>`).join('')}
  <div class="card"><h3 style="margin-top:0">Open items</h3><table class="t"><thead><tr><th>Item</th><th>Owner</th><th>Due</th><th>Completed</th><th></th></tr></thead><tbody>
    ${(o.open || []).map((r, i) => `<tr><td>${esc(r.t)}</td><td>${esc(pname(r.who))}</td><td>${esc(r.due ? dLong(r.due) : '')}</td><td>${r.done ? esc(dLong(r.done)) : `<button class="btn sm" type="button" data-obod="${i}">✓ Done</button>`}</td><td><button class="link small" type="button" data-obox="${i}">✕</button></td></tr>`).join('') || '<tr><td colspan="5" class="muted">None.</td></tr>'}</tbody></table>
    <button class="btn sm" type="button" id="obOpenAdd">+ Add an open item</button></div>
  <div class="card"><h3 style="margin-top:0">Onboarding completion sign-off</h3><p class="small muted" style="margin-top:0">All checklist items done or N/A, open items resolved, documents and training records filed.</p>
    ${o.done ? `<p><span class="tag green">Signed off</span> by ${esc(pname(o.done.by))}, ${esc(dS(o.done.at))} <button class="link small" type="button" id="obUndone">Undo</button></p>` : `<button class="btn primary" type="button" id="obDone" ${c.left || (o.open || []).some(r => !r.done) ? 'disabled' : ''}>Sign off onboarding complete</button>${c.left ? ` <span class="small muted">${c.left} item${c.left > 1 ? 's' : ''} still open</span>` : ''}`}</div>`;
  $('#obBack', p).onclick = () => { O.view = null; X.draw(); };
  $$('[data-onbk]', p).forEach(b => b.onclick = async () => { const k = b.dataset.onbk, it = ITEMS.find(i => i[0] === k), s = stateOf(o, f, it), items = { ...(o.items || {}) };
    if (s.auto && s.st === 'done') return toast('This one ticks itself from the app');
    const nx = s.st === '' ? 'done' : s.st === 'done' ? 'na' : ''; if (nx) items[k] = { st: nx, at: Date.now(), by: X.me() }; else delete items[k];
    await save(x.id, { items }).catch(() => {}); });
  const dsel = $('#obDoc', p); if (dsel) dsel.onchange = async () => { try { await X.backend.set('meta/safety', { onbDoc: dsel.value }, { merge: true }); O.onbDoc = dsel.value; toast('Saved'); } catch (e) { toast(errText(e), 'bad'); } };
  const ks = $('#obKey', p); if (ks) ks.onchange = () => save(x.id, { keyT: ks.value }); const kb = $('#obKeyBy', p); if (kb) kb.onchange = () => save(x.id, { keyBy: kb.value });
  wireProp(p, x, o);
  $$('[data-obod]', p).forEach(b => b.onclick = () => { const open = [...(o.open || [])]; open[+b.dataset.obod] = { ...open[+b.dataset.obod], done: today() }; save(x.id, { open }); });
  $$('[data-obox]', p).forEach(b => b.onclick = () => { const open = [...(o.open || [])]; open.splice(+b.dataset.obox, 1); save(x.id, { open }); });
  $('#obOpenAdd', p).onclick = () => X.dialog('Add an open item', `<label>Item<input id="ooT"></label><label>Owner<select id="ooW"><option value="">–</option>${X.people().filter(q => q.active !== false).map(q => `<option value="${q.id}">${esc(q.name)}</option>`).join('')}</select></label><label>Due<input type="date" id="ooD"></label>`,
    [{ label: 'Cancel' }, { label: 'Add', cls: 'primary', run: dd => { const t = $('#ooT').value.trim(); if (!t) return; save(x.id, { open: [...(o.open || []), { t, who: $('#ooW').value, due: $('#ooD').value }] }); dd.close(); } }]);
  const dn = $('#obDone', p); if (dn) dn.onclick = () => save(x.id, { done: { by: X.me(), at: Date.now() } });
  const ud = $('#obUndone', p); if (ud) ud.onclick = () => save(x.id, { done: null });
  $('#obFirst', p).onclick = () => firstDay(x, o);
  $('#obPrint', p).onclick = () => printFile(x, o);
}
function propHTML(o) {
  const pa = o.propAck, ppa = o.ppeAck, pv = o.propVer || 1, ppv = o.ppeVer || 1;
  return `<h4 style="margin:12px 0 4px">Company property record</h4><div class="tscroll"><table class="t"><thead><tr><th>Item</th><th>Qty / ID</th><th>Issued</th><th>Returned</th><th></th></tr></thead><tbody>
    ${(o.prop || []).map((r, i) => `<tr><td><input data-pr="${i}|item" value="${esc(r.item || '')}"></td><td><input data-pr="${i}|qty" value="${esc(r.qty || '')}" style="width:90px"></td><td><input type="date" data-pr="${i}|issued" value="${esc(r.issued || '')}"></td><td><input type="date" data-pr="${i}|returned" value="${esc(r.returned || '')}"></td><td><button class="link small" type="button" data-prx="${i}">✕</button></td></tr>`).join('')}</tbody></table></div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px"><button class="btn sm" type="button" id="prAdd">+ Item</button><button class="btn sm primary" type="button" id="prSave">Save property record</button>
      <span class="small ${pa && pa.ver === pv ? '' : 'muted'}">${pa && pa.ver === pv ? `✓ Signed by the employee ${esc(dS(pa.at))}` : pa ? 'Changed since they signed: they’ll be asked to sign again' : 'They sign for it on their phone after you save'}</span></div>
    <h4 style="margin:14px 0 4px">Payroll deduction authorization (PPE, driver’s abstract, other permitted costs)</h4><div class="tscroll"><table class="t"><thead><tr><th>Item</th><th>Qty</th><th>Date / comment</th><th>Employee cost $</th><th></th></tr></thead><tbody>
    ${(o.ppe || []).map((r, i) => `<tr><td><input data-pp="${i}|item" value="${esc(r.item || '')}"></td><td><input data-pp="${i}|qty" value="${esc(r.qty || '')}" style="width:60px"></td><td><input data-pp="${i}|note" value="${esc(r.note || '')}"></td><td><input type="number" step="0.01" min="0" data-pp="${i}|cost" value="${esc(r.cost || '')}" style="width:100px"></td><td><button class="link small" type="button" data-ppx="${i}">✕</button></td></tr>`).join('')}</tbody></table></div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px;align-items:center"><button class="btn sm" type="button" id="ppAdd">+ Item</button><label class="small">Deduct from <input id="ppPay" value="${esc(o.ppePay || 'first pay cheque')}" style="width:160px"></label><b>Total $${ppeTotal(o).toFixed(2)}</b><button class="btn sm primary" type="button" id="ppSave">Save deductions</button>
      <span class="small ${ppa && ppa.ver === ppv ? '' : 'muted'}">${ppa && ppa.ver === ppv ? `✓ Signed by the employee ${esc(dS(ppa.at))}` : ppa ? 'Changed since they signed: they’ll be asked to sign again' : 'They sign on their phone after you save'}</span></div>
    <p class="small muted" style="margin:4px 0 0">Uniforms and faulty work can’t be deducted. Office confirms each deduction is permitted before payroll processes it.</p>`;
}
const ppeTotal = o => (o.ppe || []).reduce((a, r) => a + (+r.cost || 0), 0);
function wireProp(p, x, o) {
  const prop = JSON.parse(JSON.stringify(o.prop || [])), ppe = JSON.parse(JSON.stringify(o.ppe || []));
  $$('[data-pr]', p).forEach(i => i.oninput = () => { const [n, k] = i.dataset.pr.split('|'); prop[+n][k] = i.value; });
  $$('[data-pp]', p).forEach(i => i.oninput = () => { const [n, k] = i.dataset.pp.split('|'); ppe[+n][k] = i.value; });
  const pa = $('#prAdd', p); if (!pa) return;
  pa.onclick = () => save(x.id, { prop: [...prop, { item: '', qty: '', issued: today(), returned: '' }] });
  $$('[data-prx]', p).forEach(b => b.onclick = () => { prop.splice(+b.dataset.prx, 1); save(x.id, { prop, propVer: (o.propVer || 1) + 1 }); });
  $('#prSave', p).onclick = async () => { const same = JSON.stringify(prop.map(r => [r.item, r.qty, r.issued])) === JSON.stringify((o.prop || []).map(r => [r.item, r.qty, r.issued]));
    await save(x.id, { prop, ...(same ? {} : { propVer: (o.propVer || 1) + 1 }) }).catch(() => {}); toast('Saved'); };
  $('#ppAdd', p).onclick = () => save(x.id, { ppe: [...ppe, { item: '', qty: '', note: '', cost: '' }] });
  $$('[data-ppx]', p).forEach(b => b.onclick = () => { ppe.splice(+b.dataset.ppx, 1); save(x.id, { ppe, ppeVer: (o.ppeVer || 1) + 1 }); });
  $('#ppSave', p).onclick = async () => { await save(x.id, { ppe, ppePay: $('#ppPay', p).value.trim() || 'first pay cheque', ppeVer: (o.ppeVer || 1) + 1 }).catch(() => {}); toast('Saved'); };
}
function firstDay(x, o) {
  const fd = o.first || {}, ppl = X.people().filter(q => q.active !== false).sort((a, b) => a.name.localeCompare(b.name));
  X.dialog('First day information sheet', `<div class="two"><label>Position<input id="fdP" value="${esc(fd.position || x.position || '')}"></label><label>Supervisor<select id="fdS"><option value="">–</option>${ppl.map(q => `<option value="${q.id}" ${fd.sup === q.id ? 'selected' : ''}>${esc(q.name)}</option>`).join('')}</select></label></div>
    <div class="two"><label>First day<input type="date" id="fdD" value="${esc(fd.start || '')}"></label><label>Start time<input type="time" id="fdT" value="${esc(fd.time || '')}"></label></div>
    <label>Reporting address and meeting point<input id="fdW" value="${esc(fd.where || '')}"></label>
    <div class="two"><label>Office contact<input id="fdO" value="${esc(fd.office || '')}"></label><label>Office phone<input id="fdPh" value="${esc(fd.phone || '')}"></label></div>
    <label>Office email<input id="fdE" value="${esc(fd.email || '')}"></label><label>Other documents or instructions<textarea id="fdX" rows="2">${esc(fd.other || '')}</textarea></label>`,
    [{ label: 'Cancel' }, { label: 'Save', run: dd => go(dd, 'save') }, { label: '🖨 Print', run: dd => go(dd, 'print') }, { label: '💬 Text it', cls: 'primary', run: dd => go(dd, 'text') }]);
  async function go(dd, what) {
    const first = { position: $('#fdP').value.trim(), sup: $('#fdS').value, start: $('#fdD').value, time: $('#fdT').value, where: $('#fdW').value.trim(), office: $('#fdO').value.trim(), phone: $('#fdPh').value.trim(), email: $('#fdE').value.trim(), other: $('#fdX').value.trim(), sentAt: what === 'save' ? (fd.sentAt || 0) : Date.now() };
    await save(x.id, { first }).catch(() => {}); dd.close();
    if (what === 'print') printDoc('First day information', `<section class="pg">${firstHTML(x, first)}</section>`);
    if (what === 'text') { const sup = X.people().find(q => q.id === first.sup), ph = (x.phone || (o.emp || {}).phone || '').replace(/[^0-9+]/g, '');
      const t12 = v => { if (!v) return ''; const [h, m] = v.split(':'); return `${(+h % 12) || 12}:${m} ${+h < 12 ? 'a.m.' : 'p.m.'}`; };
      const msg = `Welcome to Heninger Landscaping, ${x.name.split(' ')[0]}! Your first day: ${dLong(first.start)}${first.time ? ' at ' + t12(first.time) : ''}. Meet at: ${first.where}.${sup ? ` Your supervisor is ${sup.name}${sup.phone ? ' (' + sup.phone + ')' : ''}.` : ''} Bring CSA steel-toe boots, weather layers, lunch and a water bottle. Questions: ${first.office} ${first.phone}.${first.other ? ' ' + first.other : ''}`;
      if (!ph) { navigator.clipboard && navigator.clipboard.writeText(msg).catch(() => {}); return toast('No phone number on file. The message is copied: paste it in a text.', 'bad'); }
      location.href = `sms:${ph}?&body=${encodeURIComponent(msg)}`; }
  }
}
function firstHTML(x, f) {
  const sup = X.people().find(q => q.id === f.sup) || {};
  const row = (l, v) => `<tr><td style="width:34%"><b>${esc(l)}</b></td><td>${esc(v || '')}</td></tr>`;
  return `${header('First day information sheet', esc(x.name), X.company())}<table><tbody>${row('Employee', x.name)}${row('Position', f.position)}${row('Supervisor', sup.name)}${row('Supervisor phone', sup.phone)}${row('First day and start time', dLong(f.start) + (f.time ? ' · ' + f.time : ''))}${row('Reporting address and meeting point', f.where)}${row('Office contact', f.office)}${row('Phone', f.phone)}${row('Email', f.email)}</tbody></table>
    <h2>Before you arrive</h2><ul><li>Confirm your reporting details and arrive ready for the scheduled start. Record all work and preparation time with the company time clock.</li><li>Bring CSA-approved steel-toe footwear, suitable weather layers, lunch and a refillable water bottle. A padlock is optional for your locker.</li><li>At the shop, use street parking unless directed to an authorized space.</li><li>Have the HL crew app ready on your phone. We’ll help test it during orientation.</li></ul>
    <h2>Documents still required</h2><ul><li>Payroll tax forms (TD1s) and SIN through the approved private process.</li><li>Void cheque or direct deposit form.</li><li>Required licence, driver’s abstract or driving consent, where applicable.</li><li>Certificates relevant to the assignment.</li></ul>
    ${f.other ? `<h2>Other instructions</h2><p class="pre">${esc(f.other)}</p>` : ''}<p class="foot">Office will explain timekeeping, pay statements and employee policies. Your supervisor will arrange the shop tour, safety orientation and task training.</p>`;
}
function printFile(x, o) {
  const f = X.facts(x.id), co = X.company(), em = o.emp || {}, sig = s => s && s.sig ? `<img src="${s.sig}" alt="" style="height:44px"> <span class="muted">${esc(dS(s.at))}</span>` : '<span class="muted">Not signed yet</span>';
  const pages = [
    `<section class="pg page">${header('New hire checklist', esc(x.name) + (x.position ? ' · ' + esc(x.position) : ''), co)}${SECS.map(([h, l]) => `<h2>${esc(h)}</h2><table><tbody>${l.map(it => { const s = stateOf(o, f, it); return `<tr><td style="width:40px">${s.st === 'done' ? '☑' : s.st === 'na' ? 'N/A' : '☐'}</td><td>${esc(it[1])}</td><td style="width:26%">${s.auto ? 'from the app' : s.by ? esc(pname(s.by) + ', ' + dS(s.at)) : ''}</td></tr>`; }).join('')}</tbody></table>`).join('')}
      ${(o.open || []).length ? `<h2>Open items</h2><table><thead><tr><th>Item</th><th>Owner</th><th>Due</th><th>Completed</th></tr></thead><tbody>${o.open.map(r => `<tr><td>${esc(r.t)}</td><td>${esc(pname(r.who))}</td><td>${esc(r.due || '')}</td><td>${esc(r.done || '')}</td></tr>`).join('')}</tbody></table>` : ''}
      <h2>Onboarding completion sign-off</h2><p>${o.done ? `Completed by <b>${esc(pname(o.done.by))}</b> on ${esc(dS(o.done.at))}.` : 'Not signed off yet.'}</p></section>`,
    `<section class="pg page">${header('Employee emergency contact form', esc(x.name), co)}<table><tbody><tr><td><b>Address</b></td><td>${esc([em.addr, em.city].filter(Boolean).join(', '))}</td></tr><tr><td><b>Phone</b></td><td>${esc(em.phone || '')}${em.alt ? ' · ' + esc(em.alt) : ''}</td></tr><tr><td><b>Email</b></td><td>${esc(em.email || '')}</td></tr></tbody></table>
      <h2>Emergency contacts</h2><table><thead><tr><th>Name</th><th>Relationship</th><th>Phone</th><th>Email</th></tr></thead><tbody>${(em.emerg || []).filter(e => e.name).map(e => `<tr><td>${esc(e.name)}</td><td>${esc(e.rel || '')}</td><td>${esc(e.phone || '')}</td><td>${esc(e.email || '')}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Not filled in yet.</td></tr>'}</tbody></table>
      <p>I confirm these details are current and that I have informed the contacts that Heninger may contact them in an emergency.</p><p>Confirmed on the employee’s phone: ${em.at ? esc(dS(em.at)) : '<span class="muted">not yet</span>'}</p></section>`,
    `<section class="pg page">${header('Employee acknowledgements', esc(x.name), co)}${ACK_TXT.map(t => `<p>${esc(t)}</p>`).join('')}
      <h2>Keyholder and security system training</h2><p>${o.keyT === 'done' ? '☑ Training completed' : o.keyT === 'na' ? '☑ Not applicable' : '☑ Training pending'}${o.keyBy ? ' · trainer: ' + esc(pname(o.keyBy)) : ''}</p>${o.keyT === 'done' ? `<p>${esc(KEY_TXT)}</p>` : ''}
      <p><b>Employee signature:</b> ${sig(o.ack)}</p></section>`,
    `<section class="pg page">${header('Company property record', esc(x.name), co)}<p>The following items remain the property of Heninger Landscaping (2022) Inc. and must be returned when requested or on the employee’s final day of employment.</p>
      <table><thead><tr><th>Item</th><th>Qty / ID</th><th>Issued</th><th>Returned</th></tr></thead><tbody>${(o.prop || []).filter(r => r.item && (r.qty || r.issued)).map(r => `<tr><td>${esc(r.item)}</td><td>${esc(r.qty || '')}</td><td>${esc(r.issued || '')}</td><td>${esc(r.returned || '')}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Nothing issued.</td></tr>'}</tbody></table>
      <p>${esc(PROP_TXT)}</p><p><b>Employee signature:</b> ${o.propAck && o.propAck.ver === (o.propVer || 1) ? sig(o.propAck) : '<span class="muted">Not signed for this version</span>'}</p></section>`,
    `<section class="pg page">${header('Payroll deduction authorization', esc(x.name), co)}<table><thead><tr><th>Item</th><th>Qty</th><th>Date / comment</th><th class="n">Employee cost</th></tr></thead><tbody>${(o.ppe || []).filter(r => r.item && +r.cost).map(r => `<tr><td>${esc(r.item)}</td><td>${esc(r.qty || '')}</td><td>${esc(r.note || '')}</td><td class="n">$${(+r.cost).toFixed(2)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">No deductions.</td></tr>'}
      <tr><td colspan="3"><b>Total authorized deduction</b></td><td class="n"><b>$${ppeTotal(o).toFixed(2)}</b></td></tr></tbody></table><p>I authorize Heninger Landscaping to deduct $${ppeTotal(o).toFixed(2)} from my ${esc(o.ppePay || 'first pay cheque')}.</p><p>${esc(PPE_TXT)}</p>
      <p><b>Employee signature:</b> ${o.ppeAck && o.ppeAck.ver === (o.ppeVer || 1) ? sig(o.ppeAck) : '<span class="muted">Not signed for this version</span>'}</p></section>`,
    `<section class="pg page">${firstHTML(x, o.first || {})}</section>`];
  printDoc('Onboarding: ' + x.name, pages.join(''));
}
const ACK_TXT = ['I received the Employee Onboarding Package and know whom to contact about company expectations, scheduling and payroll. I understand that I must review and follow the policies that apply to my role and ask for clarification when needed.',
  'I understand that HSE policies and procedures are reviewed during safety orientation and applicable training. Safety training completion is recorded separately on the Worker Safety Orientation Checklist and other applicable training records.',
  'I understand that my QuickBooks pay statements will be emailed to my personal email address and how to open the password-protected attachment.'];
const KEY_TXT = 'I received keyholder training, demonstrated the door and gate checks and alarm arming, reviewed fault escalation, had the opportunity to ask questions and understand my responsibility to complete the closing checks personally.';
const PROP_TXT = 'I acknowledge receipt of the items recorded above. I agree to care for and return company property as required. Fuel cards are for authorized company purchases only, and PINs are kept confidential.';
const PPE_TXT = 'PPE purchased through these deductions belongs to me once paid for and does not need to be returned. A driver’s abstract fee deduction authorizes recovery of the stated cost. Consent to obtain the abstract is recorded separately.';

/* ---------- Crew app: the new hire's steps on their own phone ---------- */
export function startCrewOnboard(ctx) {
  const host = document.getElementById('onbbar'); if (!host) return () => {};
  let o = null;
  const steps = () => !o || o.done ? [] : [
    !(o.emp && (o.emp.emerg || []).some(e => e.name)) && ['emp', 'Your contact details and emergency contacts'],
    !(o.ack && o.ack.sig) && ['ack', 'Read the employee handbook and sign'],
    (o.prop || []).some(r => r.item && (r.qty || r.issued)) && !(o.propAck && o.propAck.ver === (o.propVer || 1)) && ['prop', 'Sign for company property you were given'],
    (o.ppe || []).some(r => r.item && +r.cost) && !(o.ppeAck && o.ppeAck.ver === (o.ppeVer || 1)) && ['ppe', 'Sign the payroll deduction authorization']].filter(Boolean);
  const paint = () => { const s = steps();
    host.innerHTML = s.length ? `<div class="wrap"><button type="button" class="banner info signask" id="obGo">👋 <b>Welcome to Heninger!</b> <span class="small">${s.length} new-hire step${s.length > 1 ? 's' : ''} to finish on your phone</span></button></div>` : '';
    const b = $('#obGo', host); if (b) b.onclick = () => crewSteps(ctx, () => o, steps); };
  const u = ctx.backend.watch('onboard/' + ctx.me(), d => { o = d; paint(); }, () => {});
  return () => { u(); host.innerHTML = ''; };
}
function sigPad(canvas, onChange) {
  const g = canvas.getContext('2d'); g.lineWidth = 2.4; g.lineCap = 'round'; g.strokeStyle = '#14202b'; let on = false, any = false;
  const pt = e => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) * canvas.width / b.width, (e.clientY - b.top) * canvas.height / b.height]; };
  canvas.onpointerdown = e => { on = true; canvas.setPointerCapture(e.pointerId); const [x, y] = pt(e); g.beginPath(); g.moveTo(x, y); };
  canvas.onpointermove = e => { if (!on) return; const [x, y] = pt(e); g.lineTo(x, y); g.stroke(); any = true; };
  canvas.onpointerup = canvas.onpointercancel = () => { on = false; onChange && onChange(); };
  return { png: () => any ? canvas.toDataURL('image/png') : '', clear: () => { g.clearRect(0, 0, canvas.width, canvas.height); any = false; } };
}
function crewSteps(ctx, getO, steps) {
  const pid = ctx.me(), me = ctx.people().find(p => p.id === pid) || {};
  const ov = document.createElement('div'); ov.className = 'pdfv'; document.body.appendChild(ov); document.body.style.overflow = 'hidden';
  const close = () => { ov.remove(); document.body.style.overflow = ''; };
  const put = async patch => { await ctx.backend.update('onboard/' + pid, { ...patch, upd: Date.now() }); };
  const sigBlock = id => `<canvas id="${id}" width="520" height="150" style="width:100%;aspect-ratio:520/150;border:1px solid var(--line);border-radius:8px;background:#fff;touch-action:none"></canvas><button class="link small" type="button" data-clr="${id}">Clear</button>`;
  function paint() {
    const o = getO() || {}, s = steps(), cur = s[0];
    if (!cur) { ov.innerHTML = `<div class="pdfvh"><button class="btn sm" type="button" data-x>‹ Done</button><b class="pdfvt">👋 New-hire steps</b></div><div class="wrap" style="padding-top:30px"><div class="card" style="text-align:center"><div style="font-size:2.6rem">✅</div><h2>All done</h2><p>Thanks${me.name ? ', ' + esc(me.name.split(' ')[0]) : ''}. The office has everything it needs from you.</p></div></div>`; $('[data-x]', ov).onclick = close; return; }
    const [k, l] = cur, em = o.emp || {}, eg = [...(em.emerg || []), {}, {}].slice(0, 2);
    let body = '';
    if (k === 'emp') body = `<p class="small muted">Only the office and your supervisors can see this. Payroll details (SIN, banking, TD1s) go to payroll separately, not in the app.</p>
      <label class="f">Mailing address<input data-e="addr" value="${esc(em.addr || '')}"></label><label class="f">City, province, postal code<input data-e="city" value="${esc(em.city || '')}"></label>
      <div class="two"><div><label class="f">Mobile phone<input data-e="phone" type="tel" value="${esc(em.phone || me.phone || '')}"></label></div><div><label class="f">Other phone<input data-e="alt" type="tel" value="${esc(em.alt || '')}"></label></div></div>
      <label class="f">Personal email (your pay statements go here)<input data-e="email" type="email" value="${esc(em.email || '')}"></label>
      ${eg.map((e, i) => `<h3>Emergency contact ${i + 1}${i ? ' (optional)' : ''}</h3><div class="two"><div><label class="f">Name<input data-g="${i}|name" value="${esc(e.name || '')}"></label></div><div><label class="f">Relationship<input data-g="${i}|rel" value="${esc(e.rel || '')}"></label></div></div>
        <div class="two"><div><label class="f">Phone<input data-g="${i}|phone" type="tel" value="${esc(e.phone || '')}"></label></div><div><label class="f">Email<input data-g="${i}|email" type="email" value="${esc(e.email || '')}"></label></div></div>`).join('')}
      <label class="chk" style="margin-top:10px"><input type="checkbox" id="obC"> These details are current and I have told my contacts Heninger may call them in an emergency.</label>`;
    if (k === 'ack') body = `<p><button class="btn" type="button" id="obHb">📘 Open the employee handbook</button></p>
      ${ACK_TXT.map(t => `<p>${esc(t)}</p>`).join('')}${o.keyT === 'done' ? `<h3>Keyholder training</h3><p>${esc(KEY_TXT)}</p>` : ''}
      <h3>Your signature</h3>${sigBlock('obS')}`;
    if (k === 'prop') body = `<p>These items stay the property of Heninger Landscaping (2022) Inc. Return them when asked or on your last day.</p><table class="t"><thead><tr><th>Item</th><th>Qty / ID</th><th>Issued</th></tr></thead><tbody>${(o.prop || []).filter(r => r.item && (r.qty || r.issued)).map(r => `<tr><td>${esc(r.item)}</td><td>${esc(r.qty || '')}</td><td>${esc(r.issued || '')}</td></tr>`).join('')}</tbody></table>
      <p>${esc(PROP_TXT)}</p><h3>Your signature</h3>${sigBlock('obS')}`;
    if (k === 'ppe') body = `<table class="t"><thead><tr><th>Item</th><th>Qty</th><th class="n">Cost</th></tr></thead><tbody>${(o.ppe || []).filter(r => r.item && +r.cost).map(r => `<tr><td>${esc(r.item)}${r.note ? `<div class="small muted">${esc(r.note)}</div>` : ''}</td><td>${esc(r.qty || '')}</td><td class="n">$${(+r.cost).toFixed(2)}</td></tr>`).join('')}<tr><td colspan="2"><b>Total</b></td><td class="n"><b>$${ppeTotal(o).toFixed(2)}</b></td></tr></tbody></table>
      <p>I authorize Heninger Landscaping to deduct <b>$${ppeTotal(o).toFixed(2)}</b> from my ${esc(o.ppePay || 'first pay cheque')}.</p><p>${esc(PPE_TXT)}</p><h3>Your signature</h3>${sigBlock('obS')}`;
    ov.innerHTML = `<div class="pdfvh"><button class="btn sm" type="button" data-x>‹ Later</button><b class="pdfvt">👋 ${esc(l)}</b><span class="small pdfvn">${s.length} left</span></div>
      <div class="wrap" style="overflow:auto;flex:1;padding-bottom:110px">${body}</div><div class="pdfvf"><span></span><button class="btn primary" type="button" data-ok>${k === 'emp' ? 'Save' : 'Sign'}</button></div>`;
    $('[data-x]', ov).onclick = close;
    const pad = $('#obS', ov) ? sigPad($('#obS', ov)) : null; $$('[data-clr]', ov).forEach(b => b.onclick = () => pad && pad.clear());
    const hb = $('#obHb', ov); if (hb) hb.onclick = async () => { try { const m = await ctx.backend.get('meta/safety'), id = m && m.onbDoc, d = id && await ctx.backend.get('sdocs/' + id); if (!d) return toast('The office hasn’t picked the handbook yet. Ask them for the package.', 'bad'); openViewer(ctx.backend, { id, ...d }); } catch (e) { toast(errText(e), 'bad'); } };
    $('[data-ok]', ov).onclick = async e => { const b = e.currentTarget;
      try {
        if (k === 'emp') { const emp = { at: Date.now() }; $$('[data-e]', ov).forEach(i => { emp[i.dataset.e] = i.value.trim(); }); emp.emerg = [{}, {}]; $$('[data-g]', ov).forEach(i => { const [n, f] = i.dataset.g.split('|'); emp.emerg[+n][f] = i.value.trim(); });
          emp.emerg = emp.emerg.filter(x => x.name); if (!emp.phone || !emp.emerg.length || !emp.emerg[0].phone) return toast('Add your phone and at least one emergency contact with a phone number', 'bad'); if (!$('#obC', ov).checked) return toast('Tick the box to confirm', 'bad');
          b.disabled = true; await put({ emp }); }
        else { const sig = pad && pad.png(); if (!sig) return toast('Sign in the box first', 'bad'); b.disabled = true;
          if (k === 'ack') await put({ ack: { sig, at: Date.now(), keyT: o.keyT || 'pending' } });
          if (k === 'prop') await put({ propAck: { sig, at: Date.now(), ver: o.propVer || 1 } });
          if (k === 'ppe') await put({ ppeAck: { sig, at: Date.now(), ver: o.ppeVer || 1 } }); }
        toast('Saved'); setTimeout(paint, 400);
      } catch (err) { b.disabled = false; toast(errText(err), 'bad'); } };
  }
  paint();
}
export const onbOf = pid => O.list[pid] || null;
export const onbFirstDays = () => Object.values(O.list).filter(o => o.first && o.first.start).map(o => ({ pid: o.id, date: o.first.start }));
