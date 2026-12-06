// Purchasing → Accounting (office, people who can mark POs entered in QuickBooks).
// 1. Credit card statements: upload the bank's CSV (or try the PDF), review each charge's GL account, GST, job code and memo,
//    match it to a PO paid by card, then download a QuickBooks Desktop import file (.iif) of credit card charges.
// 2. Bills to enter: received POs on account, with a GL account each; mark entered, or download them as QuickBooks bills (.iif).
// 3. Settings: the GL account list (from QuickBooks), default GL per PO category, company cards, GST account.
// acct/settings = { gl: [{ num, name, type }], glCat: { cat: acct }, vendGl: { payee: acct }, gstAcct, gstAuto, classJob, cardAcct: { cardId: qbAcct }, csvMap: { cardId: {...} } }
// acct/stmt-{id} = { card, cardName, from, to, file, lines: [{ id, date, desc, payee, amt, gl, gst, job, memo, poId, ok }], status, exportedAt, at, by }
import { $, $$, esc, toast, errText } from './common.js';
import { PO_CATS, allPOs, poTotals, payTxt, poCards, poCanBooks, setPOStatus, books, openPO } from './purchasing.js';
import { loadPdfjs } from './safetydocs.js';

let X = null;
const A = { set: {}, stmts: [], sub: 'cc', sel: null, f: 'all' };
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round((n || 0) * 100) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const r2 = n => Math.round((+n || 0) * 100) / 100;
const nid = () => Math.random().toString(36).slice(2, 9);
const DAY = 864e5;
const dS = k => k ? new Date(k + 'T12:00').toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const finalAmt = po => po.recv && po.recv.amount != null ? +po.recv.amount : poTotals(po).total;
const ymd = ms => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function initAcct(ctx) {
  X = ctx;
  ctx.unsubs.push(ctx.backend.watchList('acct', [], ds => { A.set = ds.find(d => d.id === 'settings') || {}; A.stmts = ds.filter(d => /^stmt-/.test(d.id)).sort((a, b) => (b.to || '').localeCompare(a.to || '')); if (ctx.tab() === 'poacct' && !A.typing) ctx.draw(); }, () => {}));
}
const glList = () => A.set.gl || [];
const glOpts = (sel, blank = 'Pick a GL account…') => { const l = glList(), exp = l.filter(a => /expense|cost of goods|cogs/i.test(a.type || '')), rest = l.filter(a => !exp.includes(a));
  const o = a => `<option value="${esc(a.name)}" ${a.name === sel ? 'selected' : ''}>${esc((a.num ? a.num + ' · ' : '') + a.name)}</option>`;
  return `<option value="">${blank}</option>${exp.length ? `<optgroup label="Expenses">${exp.map(o).join('')}</optgroup><optgroup label="Other accounts">${rest.map(o).join('')}</optgroup>` : l.map(o).join('')}${sel && !l.some(a => a.name === sel) ? `<option selected>${esc(sel)}</option>` : ''}`; };
async function saveSet(patch) { A.set = { ...A.set, ...patch }; try { const { id, ...rest } = A.set; await X.backend.set('acct/settings', { ...rest, upd: Date.now() }); } catch (e) { toast(errText(e), 'bad'); } }
const jobCodes = () => Object.values(X.sites() || {}).filter(s => s.jobCode && !s.archived).sort((a, b) => a.jobCode.localeCompare(b.jobCode));

export function acctTab(p) {
  if (!poCanBooks()) { p.innerHTML = '<div class="card"><h2 style="margin-top:0">Accounting</h2><p>Only people whose group can mark POs entered in QuickBooks see this (Owner, CFO, Office Manager by default).</p></div>'; return; }
  if (A.sel && A.stmts.find(s => s.id === A.sel)) return review(p, A.stmts.find(s => s.id === A.sel));
  const tabs = [['cc', 'Credit card statements'], ['bills', `Bills to enter (${billsList().length})`], ['set', 'Settings']];
  p.innerHTML = `<div class="card"><h2 style="margin:0">Accounting</h2><p class="small muted" style="margin:2px 0 8px">Code credit card statements and bills, match them to POs, and make QuickBooks Desktop import files.</p>
    <div class="row" style="gap:4px;flex-wrap:wrap">${tabs.map(([k, l]) => `<button class="btn sm ${A.sub === k ? 'primary' : ''}" type="button" data-acs="${k}">${esc(l)}</button>`).join('')}</div>
    ${!glList().length ? '<div class="banner warn" style="margin:10px 0 0">Add your GL account list first (Settings), so each line can be coded.</div>' : ''}</div><div id="acB"></div>`;
  $$('[data-acs]', p).forEach(b => b.onclick = () => { A.sub = b.dataset.acs; X.draw(); });
  const B = $('#acB', p);
  if (A.sub === 'bills') return billsView(B);
  if (A.sub === 'set') return settings(B);
  stmtList(B);
}

/* ---------- Statements list + upload ---------- */
function stmtList(B) {
  B.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h3 style="margin:0">Credit card statements</h3><button class="btn sm primary" type="button" id="ccUp">⬆️ Upload a statement</button></div>
    <p class="small muted">Best: the CSV (spreadsheet) download from your bank’s website for the statement period. A PDF statement also works for most banks: check the lines it finds against the statement.</p>
    <div class="tscroll"><table class="t"><thead><tr><th>Card</th><th>Period</th><th class="n">Lines</th><th class="n">Charges</th><th>Coded</th><th>PO matched</th><th>Status</th></tr></thead><tbody>
    ${A.stmts.map(s => { const L = s.lines || [], ch = L.reduce((a, l) => a + (+l.amt || 0), 0), ok = L.filter(l => l.ok).length, po = L.filter(l => l.poId).length;
      return `<tr><td><button class="link" type="button" data-st="${s.id}"><b>${esc(s.cardName || 'Card')}</b></button></td><td>${esc(dS(s.from))} – ${esc(dS(s.to))}</td><td class="n">${L.length}</td><td class="n">${money(ch)}</td><td><span class="tag ${ok === L.length ? 'green' : 'amber'}">${ok}/${L.length}</span></td><td>${po}</td><td><span class="tag ${s.status === 'exported' ? 'green' : 'amber'}">${s.status === 'exported' ? 'Sent to QuickBooks ' + esc(dS(ymd(s.exportedAt))) : 'Reviewing'}</span></td></tr>`; }).join('') || '<tr><td colspan="7" class="muted">None yet.</td></tr>'}</tbody></table></div></div>`;
  $$('[data-st]', B).forEach(b => b.onclick = () => { A.sel = b.dataset.st; X.draw(); });
  $('#ccUp', B).onclick = upload;
}
function upload() {
  const cards = poCards();
  X.dialog('Upload a credit card statement', `<label>Card<select id="upC">${cards.map(c => `<option value="${esc(c.id)}">${esc(c.name)}${c.last4 ? ' ••' + esc(c.last4) : ''}</option>`).join('')}<option value="">Another card…</option></select></label>
    ${cards.length ? '' : '<p class="small muted">Add your company cards in Settings so they show here and on POs.</p>'}
    <div class="two"><label>Statement from<input type="date" id="upF"></label><label>to<input type="date" id="upT"></label></div>
    <label>File (CSV from the bank, or the PDF statement)<input type="file" id="upFile" accept=".csv,text/csv,application/pdf,.pdf"></label><div class="small muted" id="upMsg"></div>`,
    [{ label: 'Cancel' }, { label: 'Read it', cls: 'primary', run: async dd => {
      const f = $('#upFile').files[0], msg = $('#upMsg'); if (!f) return toast('Pick the file', 'bad');
      const cid = $('#upC').value, c = cards.find(x => x.id === cid), from = $('#upF').value, to = $('#upT').value;
      msg.textContent = 'Reading…';
      try {
        if (/pdf/i.test(f.type) || /\.pdf$/i.test(f.name)) { const lines = await readPdf(f, from, to); if (!lines.length) return msg.textContent = 'Couldn’t find transaction lines in that PDF. Try the CSV download from the bank instead.'; dd.close(); await create(cid, c, from, to, f.name, lines); }
        else { const rows = parseCsv(await f.text()); if (rows.length < 2) return msg.textContent = 'That file looks empty.'; dd.close(); mapCsv(cid, c, from, to, f.name, rows); }
      } catch (e) { msg.textContent = 'Couldn’t read it: ' + errText(e); }
    } }]);
}
async function create(cid, c, from, to, file, lines) {
  const ds = lines.map(l => l.date).filter(Boolean).sort();
  const s = { card: cid, cardName: c ? c.name + (c.last4 ? ' ••' + c.last4 : '') : 'Credit card', from: from || ds[0] || '', to: to || ds[ds.length - 1] || '', file, status: 'review', at: Date.now(), by: X.me(),
    lines: lines.map(l => ({ id: nid(), date: l.date, desc: l.desc, payee: payeeOf(l.desc), amt: r2(l.amt), gl: '', gst: '', job: '', memo: '', poId: '', ok: false })) };
  autoFill(s, false);
  const id = 'stmt-' + nid(); await X.backend.set('acct/' + id, s); A.sel = id; A.stmts = [{ id, ...s }, ...A.stmts]; X.draw(); toast(`${s.lines.length} lines read`);
}
const payeeOf = d => String(d || '').replace(/\s+#?\d{3,}.*$/, '').replace(/\s{2,}.*/, '').replace(/\b(CALGARY|AB|ALBERTA|CANADA|CA)\b.*$/i, '').trim().slice(0, 40);

/* CSV: show the first rows and let them say which column is which (remembered per card). */
function parseCsv(t) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) { const ch = t[i];
    if (q) { if (ch === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(cell); cell = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; row.push(cell); if (row.some(c => c.trim())) rows.push(row); row = []; cell = ''; } else cell += ch; }
  row.push(cell); if (row.some(c => c.trim())) rows.push(row); return rows;
}
function toDate(v) {
  v = String(v || '').trim(); let m;
  if ((m = v.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/))) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  if ((m = v.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/))) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`; }
  const d = new Date(v); return isNaN(d) ? '' : ymd(d.getTime());
}
const num = v => { const s = String(v || '').replace(/[$,\s]/g, ''); if (!s) return null; const neg = /^\(.*\)$/.test(s) || /CR$/i.test(s); const n = parseFloat(s.replace(/[()CRcr]/g, '')); return isNaN(n) ? null : neg ? -Math.abs(n) : n; };
function mapCsv(cid, c, from, to, file, rows) {
  const hdr = rows[0].some(v => /date|description|amount|debit|credit|merchant|payee/i.test(v)), head = hdr ? rows[0] : rows[0].map((_, i) => 'Column ' + (i + 1)), data = hdr ? rows.slice(1) : rows;
  const guess = re => head.findIndex(h => re.test(h)), mp = (A.set.csvMap || {})[cid] || {};
  const g = { d: mp.d ?? Math.max(0, guess(/date/i)), t: mp.t ?? Math.max(0, guess(/desc|merchant|payee|detail/i)), a: mp.a ?? guess(/^amount|amount$/i), dr: mp.dr ?? guess(/debit|charge|withdraw/i), cr: mp.cr ?? guess(/credit|payment|deposit/i), sign: mp.sign || 'pos' };
  const sel = (id, v, none) => `<select id="${id}">${none ? `<option value="-1">${none}</option>` : ''}${head.map((h, i) => `<option value="${i}" ${+v === i ? 'selected' : ''}>${esc(h || 'Column ' + (i + 1))}</option>`).join('')}</select>`;
  const d = X.dialog('Which column is which?', `<div class="tscroll" style="max-height:180px"><table class="t small"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${data.slice(0, 5).map(r => `<tr>${head.map((_, i) => `<td>${esc(r[i] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="two"><label>Date${sel('mpD', g.d)}</label><label>Description${sel('mpT', g.t)}</label></div>
    <div class="two"><label>Amount (one column)${sel('mpA', g.a, 'Not used: debit and credit columns')}</label><label>In that column, charges are<select id="mpS"><option value="pos" ${g.sign === 'pos' ? 'selected' : ''}>Positive (payments negative)</option><option value="neg" ${g.sign === 'neg' ? 'selected' : ''}>Negative (payments positive)</option></select></label></div>
    <div class="two"><label>Or: charges / debit column${sel('mpDr', g.dr, 'None')}</label><label>payments / credit column${sel('mpCr', g.cr, 'None')}</label></div>
    <label class="chk"><input type="checkbox" id="mpPay" checked> Leave out payments to the card (they’re not expenses)</label>`,
    [{ label: 'Cancel' }, { label: 'Read lines', cls: 'primary', run: async dd => {
      const m = { d: +$('#mpD').value, t: +$('#mpT').value, a: +$('#mpA').value, dr: +$('#mpDr').value, cr: +$('#mpCr').value, sign: $('#mpS').value };
      const lines = data.map(r => { let amt = null;
        if (m.a >= 0) { const v = num(r[m.a]); if (v != null) amt = m.sign === 'neg' ? -v : v; } else { const dv = m.dr >= 0 ? num(r[m.dr]) : null, cv = m.cr >= 0 ? num(r[m.cr]) : null; if (dv) amt = Math.abs(dv); else if (cv) amt = -Math.abs(cv); }
        return { date: toDate(r[m.d]), desc: (r[m.t] || '').trim(), amt }; }).filter(l => l.date && l.amt != null && l.amt !== 0)
        .filter(l => !$('#mpPay').checked || !(l.amt < 0 && /payment|thank you|paiement/i.test(l.desc)));
      if (!lines.length) return toast('No lines found with those columns', 'bad');
      saveSet({ csvMap: { ...(A.set.csvMap || {}), [cid]: m } }); dd.close(); await create(cid, c, from, to, file, lines); } }]);
  void d;
}
/* PDF: lines that start with a date and end with an amount. */
async function readPdf(f, from, to) {
  const lib = await loadPdfjs(), pdf = await lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise, out = [];
  const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const yEnd = to ? +to.slice(0, 4) : new Date().getFullYear(), mEnd = to ? +to.slice(5, 7) : 12;
  const mkDate = (mo, d) => { const y = mo > mEnd ? yEnd - 1 : yEnd; return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`; };
  for (let n = 1; n <= pdf.numPages; n++) {
    const tc = await (await pdf.getPage(n)).getTextContent(), rows = {};
    tc.items.forEach(it => { const y = Math.round(it.transform[5] / 3) * 3; (rows[y] = rows[y] || []).push([it.transform[4], it.str]); });
    Object.keys(rows).sort((a, b) => b - a).forEach(y => { const t = rows[y].sort((a, b) => a[0] - b[0]).map(x => x[1]).join(' ').replace(/\s+/g, ' ').trim(); let m, date = '', rest = '';
      if ((m = t.match(/^([A-Za-z]{3})\.?\s+(\d{1,2})\s+(?:[A-Za-z]{3}\.?\s+\d{1,2}\s+)?(.*)$/)) && MON[m[1].toLowerCase()]) { date = mkDate(MON[m[1].toLowerCase()], +m[2]); rest = m[3]; }
      else if ((m = t.match(/^(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\s+(?:\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\s+)?(.*)$/))) { date = mkDate(+m[1], +m[2]); rest = m[3]; }
      if (!date) return; const am = rest.match(/(-?\$?\(?[\d,]+\.\d{2}\)?)\s*(CR|-)?$/i); if (!am) return;
      let amt = num(am[1]); if (amt == null) return; if (am[2]) amt = -Math.abs(amt);
      const desc = rest.slice(0, am.index).replace(/\s+\d{6,}\s*/g, ' ').trim(); if (!desc || /payment.*thank|previous balance|new balance/i.test(desc)) return;
      if (from && date < from || to && date > to) { /* keep: statements can include posting-date edges */ }
      out.push({ date, desc, amt }); });
  }
  return out;
}

/* ---------- Review one statement ---------- */
function cardPOs(s) { return allPOs().filter(p => p.pay === 'card' && !['cancelled', 'rejected'].includes(p.status) && (!s.card || !p.card || p.card === s.card)); }
function suggest(s, l) {
  const used = new Set((s.lines || []).filter(x => x.id !== l.id && x.poId).map(x => x.poId));
  return cardPOs(s).filter(p => !used.has(p.id) && !(p.cc && p.cc.stmt && p.cc.stmt !== s.id)).map(p => { const a = finalAmt(p), dd = (new Date(l.date + 'T12:00') - new Date(ymd(p.at) + 'T12:00')) / DAY;
    const amtOk = Math.abs(a - l.amt) <= Math.max(1, l.amt * 0.03), dateOk = dd >= -3 && dd <= 25; return { p, score: (amtOk ? 2 : 0) + (dateOk ? 1 : 0) + (p.vendor && l.desc.toLowerCase().includes(p.vendor.toLowerCase().split(' ')[0]) ? 1 : 0) }; })
    .filter(x => x.score >= 2).sort((a, b) => b.score - a.score);
}
const glFor = (l, po) => (po && (A.set.glCat || {})[po.cat]) || (A.set.vendGl || {})[(l.payee || '').toLowerCase()] || '';
const gstOf = (l) => A.set.gstAuto !== false && l.amt > 0 && l.gl ? r2(l.amt * 5 / 105) : 0;
function autoFill(s, overwrite) {
  (s.lines || []).forEach(l => { if (!l.poId) { const sg = suggest(s, l); if (sg.length && (sg.length === 1 || sg[0].score > sg[1].score) && sg[0].score >= 3) l.poId = sg[0].p.id; }
    const po = l.poId && allPOs().find(p => p.id === l.poId);
    if (overwrite || !l.gl) l.gl = glFor(l, po) || l.gl; if (po && (overwrite || !l.job)) l.job = po.jobCode || l.job;
    if (po && (overwrite || !l.memo)) l.memo = [po.no, (po.lines || []).map(x => x.desc).join(', '), po.unit].filter(Boolean).join(' · ').slice(0, 120);
    if (l.gst === '' || l.gst == null || overwrite) l.gst = gstOf(l) || ''; });
}
let saveT = null;
function saveStmt(s, now) { clearTimeout(saveT); const go = async () => { try { const { id, ...rest } = s; await X.backend.set('acct/' + s.id, rest); } catch (e) { toast(errText(e), 'bad'); } finally { A.typing = false; } }; if (now) go(); else saveT = setTimeout(go, 600); }
function review(p, s) {
  const L = s.lines || [], codes = jobCodes(), ok = L.filter(l => l.ok).length, ex = s.status === 'exported';
  const show = L.filter(l => A.f === 'all' || (A.f === 'todo' ? !l.ok : A.f === 'nogl' ? !l.gl : A.f === 'nopo' ? !l.poId : true));
  const tot = L.reduce((a, l) => a + l.amt, 0);
  p.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><button class="btn sm" type="button" id="rvBack">‹ Statements</button>
      <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn sm" type="button" id="rvAuto">✨ Fill in GL and match POs</button><button class="btn sm" type="button" id="rvAdd">+ Line</button><button class="btn sm" type="button" id="rvDel" style="color:#b8323a">Delete statement</button><button class="btn sm primary" type="button" id="rvIif">⬇️ QuickBooks file (.iif)</button></div></div>
    <h2 style="margin:8px 0 2px">${esc(s.cardName)} · ${esc(dS(s.from))} – ${esc(dS(s.to))}</h2>
    <p class="small muted" style="margin:0">${L.length} lines · ${money(tot)} · <b>${ok}</b> reviewed · ${L.filter(l => l.poId).length} matched to a PO${ex ? ` · <span class="tag green">Sent to QuickBooks ${esc(dS(ymd(s.exportedAt)))}</span>` : ''}${s.file ? ' · from ' + esc(s.file) : ''}</p>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px"><select id="rvF" style="width:auto">${[['all', 'All lines'], ['todo', 'Not reviewed'], ['nogl', 'No GL account'], ['nopo', 'No PO']].map(([v, l]) => `<option value="${v}" ${A.f === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <label class="small">Set GL for the lines shown <select id="rvBulk" style="width:auto">${glOpts('', '…')}</select></label><button class="btn sm" type="button" id="rvAll">✓ Mark shown lines reviewed</button></div></div>
  <div class="card" style="padding:6px"><div class="tscroll"><table class="t cc"><thead><tr><th>✓</th><th>Date</th><th>Description / payee</th><th class="n">Amount</th><th>GL account</th><th class="n">GST</th><th>Job code</th><th>PO</th><th>Memo</th><th></th></tr></thead><tbody>
  ${show.map(l => { const sg = suggest(s, l), po = l.poId && allPOs().find(x => x.id === l.poId);
    return `<tr class="${l.ok ? 'ccok' : ''}"><td><input type="checkbox" data-ok="${l.id}" ${l.ok ? 'checked' : ''} aria-label="Reviewed"></td><td style="white-space:nowrap"><input type="date" data-lf="${l.id}|date" value="${esc(l.date)}" style="width:132px"></td>
      <td><div class="small muted">${esc(l.desc)}</div><input data-lf="${l.id}|payee" value="${esc(l.payee || '')}" placeholder="Payee" style="min-width:140px"></td><td class="n"><input type="number" step="0.01" data-lf="${l.id}|amt" value="${esc(l.amt)}" style="width:96px;text-align:right"></td>
      <td><select data-lf="${l.id}|gl" style="min-width:170px">${glOpts(l.gl)}</select></td><td class="n"><input type="number" step="0.01" data-lf="${l.id}|gst" value="${esc(l.gst ?? '')}" style="width:76px;text-align:right"></td>
      <td><select data-lf="${l.id}|job" style="width:auto"><option value="">–</option>${codes.map(c => `<option value="${esc(c.jobCode)}" ${l.job === c.jobCode ? 'selected' : ''}>${esc(c.jobCode)}</option>`).join('')}${l.job && !codes.some(c => c.jobCode === l.job) ? `<option selected>${esc(l.job)}</option>` : ''}</select></td>
      <td><select data-lf="${l.id}|poId" style="min-width:120px"><option value="">${sg.length ? `${sg.length} possible…` : 'None'}</option>${(po && !sg.some(x => x.p.id === po.id) ? [{ p: po, score: 0 }] : []).concat(sg).map(({ p: x, score }) => `<option value="${x.id}" ${l.poId === x.id ? 'selected' : ''}>${score >= 3 ? '★ ' : ''}${esc(x.no)} · ${esc(x.vendor)} · ${money(finalAmt(x))}</option>`).join('')}</select>${po ? ` <button class="link small" type="button" data-opo="${po.id}">open</button>` : ''}</td>
      <td><input data-lf="${l.id}|memo" value="${esc(l.memo || '')}" style="min-width:150px"></td><td><button class="link small" type="button" data-lx="${l.id}" aria-label="Remove line">✕</button></td></tr>`; }).join('') || '<tr><td colspan="10" class="muted">No lines.</td></tr>'}</tbody></table></div>
    <p class="small muted" style="margin:6px">★ = same amount and date as a PO paid by card. Matching fills in the GL from the PO’s category, the job code and a memo. GST is worked out as 5/105 of the charge when “GST included” is on in Settings; change it on any line (0 for no GST). Payments and credits show as negative amounts.</p></div>`;
  const upd = (id, k, v, now) => { const l = L.find(x => x.id === id); if (!l) return; l[k] = v;
    if (k === 'poId') { const po = allPOs().find(x => x.id === v); if (po) { l.gl = glFor(l, po) || l.gl; l.job = po.jobCode || l.job; if (!l.memo) l.memo = [po.no, (po.lines || []).map(x => x.desc).join(', ')].join(' · ').slice(0, 120); } }
    if (k === 'gl' && v && l.payee) saveSet({ vendGl: { ...(A.set.vendGl || {}), [l.payee.toLowerCase()]: v } });
    if ((k === 'gl' || k === 'amt') && A.set.gstAuto !== false) l.gst = gstOf(l) || '';
    saveStmt(s, now); if (now) X.draw(); };
  $('#rvBack', p).onclick = () => { A.sel = null; X.draw(); };
  $('#rvF', p).onchange = e => { A.f = e.target.value; X.draw(); };
  $$('[data-lf]', p).forEach(i => { const [id, k] = i.dataset.lf.split('|'), sel = i.tagName === 'SELECT';
    i.addEventListener(sel ? 'change' : 'input', () => { A.typing = !sel; upd(id, k, k === 'amt' || k === 'gst' ? (i.value === '' ? '' : r2(i.value)) : i.value, sel); }); });
  $$('[data-ok]', p).forEach(c => c.onchange = () => { const l = L.find(x => x.id === c.dataset.ok); if (c.checked && !l.gl) { c.checked = false; return toast('Pick a GL account first', 'bad'); } l.ok = c.checked; saveStmt(s, true); X.draw(); });
  $$('[data-lx]', p).forEach(b => b.onclick = () => { s.lines = L.filter(x => x.id !== b.dataset.lx); saveStmt(s, true); X.draw(); });
  $$('[data-opo]', p).forEach(b => b.onclick = () => openPO(b.dataset.opo));
  $('#rvAuto', p).onclick = () => { autoFill(s, false); saveStmt(s, true); X.draw(); toast('Filled in where it could'); };
  $('#rvAdd', p).onclick = () => { s.lines = [...L, { id: nid(), date: s.to || ymd(Date.now()), desc: 'Added by hand', payee: '', amt: 0, gl: '', gst: '', job: '', memo: '', poId: '', ok: false }]; saveStmt(s, true); X.draw(); };
  $('#rvBulk', p).onchange = e => { const v = e.target.value; if (!v) return; show.forEach(l => { l.gl = v; if (A.set.gstAuto !== false) l.gst = gstOf(l) || ''; }); saveStmt(s, true); X.draw(); };
  $('#rvAll', p).onclick = () => { const no = show.filter(l => !l.gl).length; show.forEach(l => { if (l.gl) l.ok = true; }); saveStmt(s, true); X.draw(); if (no) toast(`${no} line${no > 1 ? 's' : ''} without a GL account left unticked`, 'bad'); };
  let arm = false; $('#rvDel', p).onclick = async e => { if (!arm) { arm = true; e.target.textContent = 'Tap again to delete'; return; } try { await X.backend.del('acct/' + s.id); A.sel = null; X.draw(); } catch (er) { toast(errText(er), 'bad'); } };
  $('#rvIif', p).onclick = () => exportStmt(s);
}

/* ---------- QuickBooks Desktop .iif ---------- */
const qd = k => { const [y, m, d] = k.split('-'); return `${m}/${d}/${y}`; };
const tsv = v => String(v ?? '').replace(/[\t\r\n"]/g, ' ').trim();
const HEAD = '!TRNS\tTRNSID\tTRNSTYPE\tDATE\tACCNT\tNAME\tCLASS\tAMOUNT\tDOCNUM\tMEMO\n!SPL\tSPLID\tTRNSTYPE\tDATE\tACCNT\tNAME\tCLASS\tAMOUNT\tDOCNUM\tMEMO\n!ENDTRNS\n';
function download(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = name; a.click(); }
function exportStmt(s) {
  const L = s.lines || [], ready = L.filter(l => l.ok && l.gl && l.amt), notOk = L.length - ready.length;
  const cardAcct = (A.set.cardAcct || {})[s.card] || '', gstA = A.set.gstAcct || '';
  if (!cardAcct) return toast('Set the QuickBooks account for this card in Settings first', 'bad');
  if (ready.some(l => +l.gst) && !gstA) return toast('Set the GST account in Settings first', 'bad');
  X.dialog('QuickBooks import file', `<p>${ready.length} reviewed line${ready.length === 1 ? '' : 's'} will go in the file as credit card charges${notOk ? `; <b>${notOk}</b> not reviewed or without a GL are left out` : ''}.</p>
    <p class="small muted">In QuickBooks Desktop: <b>File → Utilities → Import → IIF Files</b>, pick the file. Back up the company file first. Card account: <b>${esc(cardAcct)}</b>${gstA ? `, GST to <b>${esc(gstA)}</b>` : ''}.</p>
    <label class="chk"><input type="checkbox" id="exMark" checked> Mark the matched POs as entered in QuickBooks</label>`,
    [{ label: 'Cancel' }, { label: '⬇️ Download', cls: 'primary', run: async dd => {
      let t = HEAD;
      ready.forEach(l => { const ref = l.amt < 0, typ = ref ? 'CCARD REFUND' : 'CREDIT CARD', gst = r2(+l.gst || 0), net = r2(Math.abs(l.amt) - Math.abs(gst)), sg = ref ? -1 : 1, cls = A.set.classJob && l.job ? l.job : '', memo = [l.job && !A.set.classJob ? l.job : '', l.memo].filter(Boolean).join(' · ');
        t += `TRNS\t\t${typ}\t${qd(l.date)}\t${tsv(cardAcct)}\t${tsv(l.payee)}\t\t${(-sg * Math.abs(l.amt)).toFixed(2)}\t\t${tsv(memo)}\n`;
        t += `SPL\t\t${typ}\t${qd(l.date)}\t${tsv(l.gl)}\t${tsv(l.payee)}\t${tsv(cls)}\t${(sg * net).toFixed(2)}\t\t${tsv(memo)}\n`;
        if (gst) t += `SPL\t\t${typ}\t${qd(l.date)}\t${tsv(gstA)}\t\t\t${(sg * Math.abs(gst)).toFixed(2)}\t\tGST\n`;
        t += 'ENDTRNS\n'; });
      download(`HL ${s.cardName.replace(/[^\w ]/g, '')} ${s.from} to ${s.to}.iif`, t);
      try {
        s.status = 'exported'; s.exportedAt = Date.now(); saveStmt(s, true);
        if ($('#exMark').checked) for (const l of ready.filter(x => x.poId)) { const po = allPOs().find(x => x.id === l.poId); if (po && po.status !== 'closed') await setPOStatus(po, 'closed', `Entered in QuickBooks (card statement ${s.cardName}, ${dS(s.to)})`, { books: { by: X.me(), at: Date.now(), ref: 'Card ' + s.to }, cc: { stmt: s.id, line: l.id } }); }
      } catch (e) { toast(errText(e), 'bad'); }
      dd.close(); X.draw(); } }]);
}

/* ---------- Bills to enter (POs on account) ---------- */
const billsList = () => allPOs().filter(p => p.status === 'received' && p.pay !== 'card');
function billsView(B) {
  const L = billsList().sort((a, b) => (a.recv?.at || 0) - (b.recv?.at || 0)), gls = A.billGl || (A.billGl = {});
  B.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><h3 style="margin:0">Bills to enter</h3><p class="small muted" style="margin:2px 0 0">Received POs paid on account. Enter each bill in QuickBooks and mark it, or tick some and download them as QuickBooks bills.</p></div>
    <button class="btn sm primary" type="button" id="blIif">⬇️ QuickBooks bills (.iif) for ticked</button></div>
    <div class="tscroll" style="margin-top:8px"><table class="t"><thead><tr><th><input type="checkbox" id="blAll" aria-label="All"></th><th>PO</th><th>Received</th><th>Vendor</th><th>Invoice #</th><th>Job</th><th class="n">Amount</th><th>GL account</th><th></th></tr></thead><tbody>
    ${L.map(p => { const g = gls[p.id] ?? (A.set.glCat || {})[p.cat] ?? ''; return `<tr><td><input type="checkbox" data-bl="${p.id}"></td><td><button class="link" type="button" data-opo="${p.id}"><b>${esc(p.no)}</b></button><div class="small muted">${esc(p.cat || '')}</div></td><td>${esc(p.recv ? dS(ymd(p.recv.at)) : '')}</td><td>${esc(p.vendor)}</td><td>${esc((p.recv && p.recv.inv) || '')}</td><td>${esc(p.jobCode || p.job || '')}${p.unit ? ' · ' + esc(p.unit) : ''}</td>
      <td class="n">${money(finalAmt(p))}</td><td><select data-blg="${p.id}" style="min-width:160px">${glOpts(g)}</select></td><td><button class="btn sm" type="button" data-blk="${p.id}">Entered ✓</button></td></tr>`; }).join('') || '<tr><td colspan="9" class="muted">Nothing waiting. 👍</td></tr>'}</tbody></table></div>
    <p class="small muted">Bills go to Accounts Payable with the PO’s GST split to the GST account. A/P account: <b>${esc(A.set.apAcct || 'Accounts Payable')}</b> (Settings).</p></div>`;
  $$('[data-opo]', B).forEach(b => b.onclick = () => openPO(b.dataset.opo));
  $$('[data-blk]', B).forEach(b => b.onclick = () => books(allPOs().find(p => p.id === b.dataset.blk)));
  $$('[data-blg]', B).forEach(s => s.onchange = () => { gls[s.dataset.blg] = s.value; });
  $('#blAll', B).onchange = e => $$('[data-bl]', B).forEach(c => { c.checked = e.target.checked; });
  $('#blIif', B).onclick = async () => {
    const sel = $$('[data-bl]', B).filter(c => c.checked).map(c => allPOs().find(p => p.id === c.dataset.bl)), gstA = A.set.gstAcct || '';
    if (!sel.length) return toast('Tick the bills to include', 'bad');
    const miss = sel.filter(p => !(gls[p.id] ?? (A.set.glCat || {})[p.cat])); if (miss.length) return toast(`Pick a GL account for ${miss.map(p => p.no).join(', ')}`, 'bad');
    let t = HEAD;
    sel.forEach(p => { const amt = finalAmt(p), t0 = poTotals(p), gst = p.gst === false ? 0 : r2(t0.total ? amt * t0.tax / t0.total : 0), net = r2(amt - gst), dt = qd(ymd(p.recv ? p.recv.at : p.at)), memo = [p.no, p.jobCode, p.unit, (p.lines || []).map(l => l.desc).join(', ')].filter(Boolean).join(' · ').slice(0, 200);
      t += `TRNS\t\tBILL\t${dt}\t${tsv(A.set.apAcct || 'Accounts Payable')}\t${tsv(p.vendor)}\t\t${(-amt).toFixed(2)}\t${tsv((p.recv && p.recv.inv) || p.no)}\t${tsv(memo)}\n`;
      t += `SPL\t\tBILL\t${dt}\t${tsv(gls[p.id] ?? A.set.glCat[p.cat])}\t\t${tsv(A.set.classJob && p.jobCode ? p.jobCode : '')}\t${net.toFixed(2)}\t\t${tsv(memo)}\n`;
      if (gst && gstA) t += `SPL\t\tBILL\t${dt}\t${tsv(gstA)}\t\t\t${gst.toFixed(2)}\t\tGST\n`;
      t += 'ENDTRNS\n'; });
    download(`HL bills ${ymd(Date.now())}.iif`, t);
    if (confirm(`Mark these ${sel.length} POs as entered in QuickBooks?`)) for (const p of sel) await setPOStatus(p, 'closed', 'Entered in QuickBooks (bill import file)', { books: { by: X.me(), at: Date.now(), ref: (p.recv && p.recv.inv) || '' } });
    X.draw(); };
}

/* ---------- Settings ---------- */
function settings(B) {
  const gl = glList(), cards = poCards(), S = A.set;
  B.innerHTML = `<div class="card"><h3 style="margin-top:0">GL accounts (${gl.length})</h3>
    <p class="small muted" style="margin-top:0">From QuickBooks Desktop: <b>Lists → Chart of Accounts → Account → Print List</b> or <b>Reports → List → Account Listing → Excel → CSV</b>, or <b>File → Utilities → Export → Lists to IIF</b> (tick Chart of Accounts). Upload that file, or paste one account per line (“5100 Repairs & Maintenance”).</p>
    <div class="row" style="gap:6px;flex-wrap:wrap"><label class="btn sm">⬆️ Upload account list<input type="file" id="glUp" accept=".csv,.iif,.txt,text/csv,text/plain" hidden></label><button class="btn sm" type="button" id="glPaste">Paste a list</button>${gl.length ? '<button class="link small" type="button" id="glClr" style="color:#b8323a">Clear list</button>' : ''}</div>
    ${gl.length ? `<details style="margin-top:6px"><summary class="small">Show the list</summary><div class="tscroll" style="max-height:260px"><table class="t small"><tbody>${gl.map(a => `<tr><td>${esc(a.num || '')}</td><td>${esc(a.name)}</td><td class="muted">${esc(a.type || '')}</td></tr>`).join('')}</tbody></table></div></details>` : ''}</div>
  <div class="card"><h3 style="margin-top:0">Default GL account for each PO category</h3><p class="small muted" style="margin-top:0">Used when a card line is matched to a PO, and for bills.</p>
    ${PO_CATS.map(c => `<div class="row" style="justify-content:space-between;gap:8px;margin:4px 0"><span>${esc(c)}</span><select data-gc="${esc(c)}" style="max-width:280px">${glOpts((S.glCat || {})[c], '–')}</select></div>`).join('')}</div>
  <div class="card"><h3 style="margin-top:0">Company credit cards</h3><p class="small muted" style="margin-top:0">These show on POs (“Payment”) and when uploading a statement. Name and last 4 digits only; the QuickBooks account is the card’s account in your chart of accounts.</p>
    <table class="t"><thead><tr><th>Name</th><th>Last 4</th><th>QuickBooks account</th><th></th></tr></thead><tbody>${cards.map(c => `<tr><td><input data-cd="${esc(c.id)}|name" value="${esc(c.name)}"></td><td><input data-cd="${esc(c.id)}|last4" value="${esc(c.last4 || '')}" maxlength="4" inputmode="numeric" style="width:70px"></td><td><select data-ca="${esc(c.id)}">${glOpts((S.cardAcct || {})[c.id], '–')}</select></td><td><button class="link small" type="button" data-cx="${esc(c.id)}">✕</button></td></tr>`).join('')}</tbody></table>
    <div class="row" style="gap:6px;margin-top:6px"><button class="btn sm" type="button" id="cdAdd">+ Card</button><button class="btn sm primary" type="button" id="cdSave">Save cards</button></div></div>
  <div class="card"><h3 style="margin-top:0">QuickBooks</h3>
    <div class="row" style="justify-content:space-between;gap:8px;margin:4px 0"><span>GST paid (input tax credits) account</span><select id="stGst" style="max-width:280px">${glOpts(S.gstAcct, '–')}</select></div>
    <div class="row" style="justify-content:space-between;gap:8px;margin:4px 0"><span>Accounts payable account (bills)</span><select id="stAp" style="max-width:280px">${glOpts(S.apAcct || 'Accounts Payable', '–')}</select></div>
    <label class="chk"><input type="checkbox" id="stAuto" ${S.gstAuto !== false ? 'checked' : ''}> Card charges include GST: work it out as 5/105 of each charge (change it on any line)</label>
    <label class="chk"><input type="checkbox" id="stCls" ${S.classJob ? 'checked' : ''}> Put the job code in QuickBooks’ Class (only if you use classes; otherwise it goes in the memo)</label></div>`;
  const parseList = txt => { const out = [];
    if (/^!ACCNT/m.test(txt)) { const ls = txt.split(/\r?\n/), h = ls.find(l => l.startsWith('!ACCNT')).split('\t'), iN = h.indexOf('NAME'), iT = h.indexOf('ACCNTTYPE'), iU = h.indexOf('ACCNUM');
      ls.filter(l => l.startsWith('ACCNT\t')).forEach(l => { const c = l.split('\t'); if (c[iN]) out.push({ name: c[iN], type: c[iT] || '', num: iU >= 0 ? c[iU] || '' : '' }); }); return out; }
    const rows = parseCsv(txt); if (rows.length > 1 && rows[0].length > 1) { const h = rows[0].map(x => x.toLowerCase()), iN = h.findIndex(x => /account|name/.test(x)), iT = h.findIndex(x => /type/.test(x)), iU = h.findIndex(x => /num|number|#/.test(x));
      if (iN >= 0) { rows.slice(1).forEach(r => { if ((r[iN] || '').trim()) out.push({ name: r[iN].trim(), type: iT >= 0 ? (r[iT] || '').trim() : '', num: iU >= 0 ? (r[iU] || '').trim() : '' }); }); return out; } }
    txt.split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach(l => { const m = l.match(/^(\d{3,6})\s*[-·:]?\s*(.+)$/); out.push(m ? { num: m[1], name: m[2].trim(), type: '' } : { name: l, type: '', num: '' }); }); return out; };
  const setGl = l => { if (!l.length) return toast('No accounts found in that', 'bad'); saveSet({ gl: l }).then(() => { toast(`${l.length} accounts saved`); X.draw(); }); };
  $('#glUp', B).onchange = async e => { const f = e.target.files[0]; if (f) setGl(parseList(await f.text())); };
  $('#glPaste', B).onclick = () => X.dialog('Paste GL accounts', '<textarea id="glT" rows="12" placeholder="5100 Repairs & Maintenance&#10;5200 Fuel&#10;…"></textarea>', [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: dd => { setGl(parseList($('#glT').value)); dd.close(); } }]);
  const clr = $('#glClr', B); if (clr) { let arm = false; clr.onclick = () => { if (!arm) { arm = true; clr.textContent = 'Tap again to clear'; return; } saveSet({ gl: [] }).then(() => X.draw()); }; }
  $$('[data-gc]', B).forEach(s => s.onchange = () => saveSet({ glCat: { ...(A.set.glCat || {}), [s.dataset.gc]: s.value } }));
  $$('[data-ca]', B).forEach(s => s.onchange = () => saveSet({ cardAcct: { ...(A.set.cardAcct || {}), [s.dataset.ca]: s.value } }));
  $('#stGst', B).onchange = e => saveSet({ gstAcct: e.target.value }); $('#stAp', B).onchange = e => saveSet({ apAcct: e.target.value });
  $('#stAuto', B).onchange = e => saveSet({ gstAuto: e.target.checked }); $('#stCls', B).onchange = e => saveSet({ classJob: e.target.checked });
  const cardsNow = () => poCards().map(c => ({ ...c })), saveCards = async list => { try { await X.backend.set('meta/purchasing', { cards: list }, { merge: true }); toast('Cards saved'); } catch (e) { toast(errText(e), 'bad'); } };
  $('#cdAdd', B).onclick = () => saveCards([...cardsNow(), { id: nid(), name: 'New card', last4: '' }]).then(() => setTimeout(() => X.draw(), 300));
  $$('[data-cx]', B).forEach(b => b.onclick = () => saveCards(cardsNow().filter(c => c.id !== b.dataset.cx)).then(() => setTimeout(() => X.draw(), 300)));
  $('#cdSave', B).onclick = () => { const l = cardsNow(); $$('[data-cd]', B).forEach(i => { const [id, k] = i.dataset.cd.split('|'), c = l.find(x => x.id === id); if (c) c[k] = i.value.trim(); }); saveCards(l); };
}
