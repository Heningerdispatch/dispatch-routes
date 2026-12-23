// Purchasing → Accounting (office, people who can mark POs entered in QuickBooks).
// 1. Credit card statements: upload the bank's CSV (or try the PDF), review each charge's GL account, GST, job code and memo,
//    match it to a PO paid by card, then download a QuickBooks Desktop import file (.iif) of credit card charges.
// 2. Bills to enter: received POs on account, with a GL account each; mark entered, or download them as QuickBooks bills (.iif).
// 3. Settings: the GL account list (from QuickBooks), default GL per PO category, company cards, GST account.
// acct/settings = { gl: [{ num, name, type }], glCat: { cat: acct }, vendGl: { payee: acct }, gstAcct, gstAuto, classJob, cardAcct: { cardId: qbAcct }, csvMap: { cardId: {...} } }
// acct/stmt-{id} = { card, cardName, from, to, file, lines: [{ id, date, desc, payee, amt, gl, gst, job, memo, poId, ok, inQB: {by, at}, exp }], status, exportedAt, at, by }
import { $, $$, esc, toast, errText } from './common.js';
import { PO_CATS, JOB_CATS, catOpts, allPOs, poTotals, payTxt, poCards, poCanBooks, setPOStatus, books, openPO, poDesc, poPhotos } from './purchasing.js';
import { loadPdfjs } from './safetydocs.js';
import { crAll, crImgs, openCardReceipt, showPages } from './cardreceipts.js';
import { printDoc, printWin, header } from './printkit.js';

let X = null;
const A = { set: {}, stmts: [], sub: 'cc', sel: null, f: 'all', yr: '', card: '' };
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round((n || 0) * 100) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const r2 = n => Math.round((+n || 0) * 100) / 100;
const nid = () => Math.random().toString(36).slice(2, 9);
const DAY = 864e5;
const dS = k => k ? new Date(k + 'T12:00').toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const finalAmt = po => po.recv && po.recv.amount != null ? +po.recv.amount : poTotals(po).total;
const ymd = ms => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function initAcct(ctx) {
  X = ctx;
  ctx.unsubs.push(ctx.backend.watchList('acct', [], ds => { A.set = ds.find(d => d.id === 'settings') || {}; A.stmts = ds.filter(d => /^stmt-/.test(d.id)).sort((a, b) => (b.to || '').localeCompare(a.to || '')); if ((ctx.tab() === 'poacct' && !A.typing) || ctx.tab() === 'my') ctx.draw(); }, () => {}));
}
const glList = () => A.set.gl || [];
// Who codes lines can only pick 5000s (cost of goods sold) and 6000s (expenses): no assets, liabilities or revenue.
const kindOk = a => /^[56]/.test(String(a.num || a.name || '')) && !/asset|liabilit|equity|income|bank|receivable|payable|credit card/i.test(a.type || '');
// Owner/accounting can switch off any 5000s/6000s account in ⚙️ Settings (acct/settings.glOff = names); others can never be picked.
const codable = a => kindOk(a) && !(A.set.glOff || []).includes(a.name);
const glOpts = (sel, blank = 'Pick a GL account…', all = false) => { const l = glList().filter(a => all || codable(a)), cogs = l.filter(a => /^5/.test(a.num || '')), exp = l.filter(a => /^6/.test(a.num || '')), rest = l.filter(a => !cogs.includes(a) && !exp.includes(a));
  const o = a => `<option value="${esc(a.name)}" ${a.name === sel ? 'selected' : ''}>${esc((a.num ? a.num + ' · ' : '') + a.name)}</option>`;
  return `<option value="">${blank}</option>${cogs.length ? `<optgroup label="5000s · Cost of goods sold">${cogs.map(o).join('')}</optgroup>` : ''}${exp.length ? `<optgroup label="6000s · Expenses">${exp.map(o).join('')}</optgroup>` : ''}${rest.length ? `<optgroup label="${all ? 'Other accounts' : 'Other'}">${rest.map(o).join('')}</optgroup>` : ''}${sel && !l.some(a => a.name === sel) ? `<option selected>${esc(sel)}</option>` : ''}`; };
async function saveSet(patch) { A.set = { ...A.set, ...patch }; try { const { id, ...rest } = A.set; await X.backend.set('acct/settings', { ...rest, upd: Date.now() }); } catch (e) { toast(errText(e), 'bad'); } }
const jobCodes = () => Object.values(X.sites() || {}).filter(s => s.jobCode && !s.archived).sort((a, b) => a.jobCode.localeCompare(b.jobCode));

// Purchasing → Coding review, Credit cards and Bills all share the settings (⚙️ on each).
const noBooks = p => { if (poCanBooks()) return false; p.innerHTML = '<div class="card"><h2 style="margin-top:0">Accounting</h2><p>Only people whose group can enter POs in QuickBooks see this (Owner, CFO, Office Manager by default).</p></div>'; return true; };
const head = (title, sub, right = '') => `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><h2 style="margin:0">${title}</h2><p class="small muted" style="margin:2px 0 0">${sub}</p></div>
  <div class="row" style="gap:6px;flex-wrap:wrap">${right}<button class="btn sm" type="button" data-acset>⚙️ Settings</button></div></div>${!glList().length ? '<div class="banner warn" style="margin:10px 0 0">Add your chart of accounts first (⚙️ Settings), so each line can be coded.</div>' : ''}</div>`;
const wireHead = p => { const b = $('[data-acset]', p); if (b) b.onclick = () => { A.setOpen = true; X.draw(); }; };
const setPage = p => { p.innerHTML = `<div class="card"><button class="btn sm" type="button" id="acSetBack">‹ Back</button><h2 style="margin:8px 0 0">Accounting settings</h2><p class="small muted" style="margin:2px 0 0">Used by Coding review, Credit cards and Bills.</p></div><div id="acB"></div>`;
  $('#acSetBack', p).onclick = () => { A.setOpen = false; X.draw(); }; settings($('#acB', p)); };
export const lastStmtAt = () => Math.max(0, ...A.stmts.map(s => s.at || 0));
export const acctCounts = () => ({ code: codeList().filter(p => !p.back).length, bills: billsList().length });
export function acctTab(p) {
  if (X.cardsOk && !X.cardsOk()) { p.innerHTML = '<div class="card"><h2 style="margin-top:0">Credit cards</h2><p>Only the Owner, CFO and Office Manager can see credit card statements.</p></div>'; return; }
  if (noBooks(p)) return; if (A.setOpen) return setPage(p);
  if (A.sel && A.stmts.find(s => s.id === A.sel)) return review(p, A.stmts.find(s => s.id === A.sel));
  p.innerHTML = head('Credit cards', 'Upload card statements, check the coding and make the QuickBooks import file. Lines matched to a coded PO take its GL account, GST and job code.') + '<div id="acB"></div>';
  wireHead(p); stmtList($('#acB', p));
}
export function billsTab(p) {
  if (noBooks(p)) return; if (A.setOpen) return setPage(p);
  p.innerHTML = '<div id="acB"></div>'; billsView($('#acB', p)); wireHead(p);
}

/* ---------- Statements list + upload ---------- */
// Statement history: one row per card per month, newest first, with year and card filters. New = not opened (or Got it) by you yet, the uploader included, as their own reminder.
const isNew = st => st.status !== 'exported' && !(st.seenBy || []).includes(X.me()) && (st.at || 0) > Date.now() - 60 * DAY;
const monOf = st => (st.to || st.from || ymd(st.at || Date.now())).slice(0, 7);
function stmtList(B) {
  const yrs = [...new Set(A.stmts.map(st => monOf(st).slice(0, 4)))].sort().reverse(), cards = [...new Set(A.stmts.map(st => st.cardName || 'Card'))].sort();
  const L = A.stmts.filter(st => (!A.yr || monOf(st).startsWith(A.yr)) && (!A.card || (st.cardName || 'Card') === A.card));
  const groups = []; L.forEach(st => { const m = monOf(st); let g = groups.find(x => x.m === m); if (!g) groups.push(g = { m, l: [] }); g.l.push(st); });
  const mLab = m => new Date(m + '-15T12:00').toLocaleDateString('en-CA', { month: 'long', year: 'numeric' });
  const row = st => { const L = st.lines || [], ch = L.reduce((a, l) => a + (+l.amt || 0), 0), ok = L.filter(l => l.ok).length, po = L.filter(l => l.poId).length;
    return `<tr><td><button class="link" type="button" data-st="${st.id}"><b>${esc(st.cardName || 'Card')}</b></button>${isNew(st) ? ' <span class="tag red">New</span>' : ''}</td><td>${esc(dS(st.from))} – ${esc(dS(st.to))}</td><td class="n">${L.length}</td><td class="n">${money(ch)}</td><td><span class="tag ${ok === L.length ? 'green' : 'amber'}">${ok}/${L.length}</span></td><td>${po}</td><td>${stTag(st)}</td><td class="small muted">${st.by ? esc(X.pname(st.by).split(' ')[0]) + ' · ' : ''}${st.at ? esc(dS(ymd(st.at))) : ''}</td></tr>`; };
  B.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h3 style="margin:0">Statements</h3><button class="btn sm primary" type="button" id="ccUp">⬆️ Upload statements</button></div>
    <p class="small muted">Upload each card’s statement every month: the PDF from RBC, or the CSV from your bank’s website. Every statement is kept here by month, so you can go back to any one.</p>
    ${A.stmts.length ? `<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:6px"><select id="ccYr" style="width:auto"><option value="">All years</option>${yrs.map(y => `<option ${A.yr === y ? 'selected' : ''}>${y}</option>`).join('')}</select><select id="ccCard" style="width:auto"><option value="">All cards</option>${cards.map(c => `<option ${A.card === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>` : ''}
    <div class="tscroll"><table class="t"><thead><tr><th>Card</th><th>Period</th><th class="n">Lines</th><th class="n">Charges</th><th>Coded</th><th>PO matched</th><th>Status</th><th>Uploaded</th></tr></thead><tbody>
    ${groups.map(g => { const tot = g.l.reduce((a, st) => a + (st.lines || []).reduce((x, l) => x + (+l.amt || 0), 0), 0);
      return `<tr class="cchist"><td colspan="3"><b>${esc(mLab(g.m))}</b> <span class="small muted">· ${g.l.length} statement${g.l.length > 1 ? 's' : ''}</span></td><td class="n"><b>${money(tot)}</b></td><td colspan="4"></td></tr>${g.l.map(row).join('')}`; }).join('') || `<tr><td colspan="8" class="muted">${A.stmts.length ? 'No statements for that year or card.' : 'None yet.'}</td></tr>`}</tbody></table></div></div>`;
  $$('[data-st]', B).forEach(b => b.onclick = () => { A.sel = b.dataset.st; X.draw(); });
  $('#ccUp', B).onclick = upload;
  if ($('#ccYr', B)) $('#ccYr', B).onchange = e => { A.yr = e.target.value; X.draw(); };
  if ($('#ccCard', B)) $('#ccCard', B).onchange = e => { A.card = e.target.value; X.draw(); };
}
// My Day (Owner, CFO, Office Manager): a new statement, also for whoever uploaded it. Opening it or tapping Got it clears it for you.
const seen = st => X.backend.set('acct/' + st.id, { seenBy: [...new Set([...(st.seenBy || []), X.me()])] }, { merge: true }).catch(() => {});
export function acctNewHTML() {
  const L = A.stmts.filter(isNew); if (!L.length) return '';
  const cards = [...new Set(L.map(st => st.cardName || 'Card'))];
  return `<div class="banner info ccnew1"><span>💳 <b>${L.length} new credit card statement${L.length > 1 ? 's' : ''}</b> <span class="small">${esc(cards.slice(0, 3).join(', '))}${cards.length > 3 ? ` +${cards.length - 3}` : ''}</span></span><span class="row" style="gap:6px;flex-wrap:nowrap"><button class="btn sm" type="button" id="ccSeenAll">Got it</button><button class="btn sm primary" type="button" id="ccOpenAll">Open</button></span></div>`;
}
export function wireAcctNew(r) {
  const o = $('#ccOpenAll', r); if (o) o.onclick = () => { const L = A.stmts.filter(isNew); A.sel = L.length === 1 ? L[0].id : null; X.go('poacct'); };
  const all = $('#ccSeenAll', r); if (all) all.onclick = () => { A.stmts.filter(isNew).forEach(st => { seen(st); st.seenBy = [...(st.seenBy || []), X.me()]; }); X.draw(); };
}

function upload() {
  const cards = poCards();
  X.dialog('Upload credit card statements', `<label>Files: the PDF statements (pick all the cards at once), or a CSV from the bank<input type="file" id="upFile" accept=".csv,text/csv,application/pdf,.pdf" multiple></label>
    <p class="small muted">For RBC PDF statements the card, the cardholder and the statement dates are read from the statement. For a CSV, say which card and the dates:</p>
    <label>Card (CSV only)<select id="upC">${cards.map(c => `<option value="${esc(c.id)}">${esc(c.name)}${c.last4 ? ' ••' + esc(c.last4) : ''}</option>`).join('')}<option value="">Another card…</option></select></label>
    <div class="two"><label>From<input type="date" id="upF"></label><label>to<input type="date" id="upT"></label></div><div class="small" id="upMsg"></div>`,
    [{ label: 'Cancel' }, { label: 'Read them', cls: 'primary', run: async dd => {
      const files = [...$('#upFile').files], msg = $('#upMsg'); if (!files.length) return toast('Pick the files', 'bad');
      const pdfs = files.filter(f => /pdf/i.test(f.type) || /\.pdf$/i.test(f.name)), csvs = files.filter(f => !pdfs.includes(f)), done = [], bad = [];
      for (const f of pdfs) { msg.textContent = 'Reading ' + f.name + '…';
        try { const r = await readPdf(f, $('#upF').value, $('#upT').value); if (!r.lines.length) { bad.push(f.name + ' (no transactions found)'); continue; }
          const c = await cardFor(r.last4, r.holder); await create(c ? c.id : '', c, r.from, r.to, f.name, r.lines, true); done.push(`${c ? c.name : 'Card'}: ${r.lines.length}`); }
        catch (e) { bad.push(f.name + ': ' + errText(e)); } }
      if (csvs.length) { const f = csvs[0], cid = $('#upC').value, c = cards.find(x => x.id === cid); try { const rows = parseCsv(await f.text()); if (rows.length < 2) bad.push(f.name + ' looks empty'); else { dd.close(); return mapCsv(cid, c, $('#upF').value, $('#upT').value, f.name, rows); } } catch (e) { bad.push(f.name + ': ' + errText(e)); } }
      dd.close(); A.sel = null; X.draw();
      X.dialog('Statements read', `${done.length ? `<p>${done.length} statement${done.length > 1 ? 's' : ''} ready to review:</p><ul class="tclist">${done.map(t => `<li>${esc(t)} lines</li>`).join('')}</ul>` : ''}${bad.length ? `<p><b>Couldn’t read:</b></p><ul class="tclist">${bad.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}<p class="small muted">Payments to the card are left out. Check each statement’s total against the PDF.</p>`, [{ label: 'OK', cls: 'primary' }]);
    } }]);
}
// The company card for a statement: matched by its last 4 digits, or added (named after the cardholder) with its QuickBooks account guessed.
async function cardFor(last4, holder) {
  if (!last4) return null;
  const list = poCards().map(c => ({ ...c })); let c = list.find(x => x.last4 === last4);
  const nice = (holder || '').toLowerCase().replace(/\b\w/g, x => x.toUpperCase());
  if (!c) { c = { id: nid(), name: nice || 'Card ' + last4, last4 }; list.push(c); await X.backend.set('meta/purchasing', { cards: list }, { merge: true }); }
  if (!(A.set.cardAcct || {})[c.id]) { const cc = glList().filter(a => /credit card/i.test(a.type || '') && /:/.test(a.name)), last = (holder || c.name || '').trim().split(/\s+/).pop() || '';
    const first = ((holder || c.name || '').trim()[0] || '').toLowerCase(), byLast = last ? cc.filter(a => a.name.toLowerCase().includes(last.toLowerCase())) : [];
    const g = cc.find(a => a.name.includes(last4)) || byLast.find(a => a.name.split(':').pop().trim().toLowerCase().startsWith(first)) || (byLast.length === 1 ? byLast[0] : null);
    if (g) await saveSet({ cardAcct: { ...(A.set.cardAcct || {}), [c.id]: g.name } }); }
  return c;
}
async function create(cid, c, from, to, file, lines, quiet) {
  const ds = lines.map(l => l.date).filter(Boolean).sort();
  const s = { card: cid, cardName: c ? c.name + (c.last4 ? ' ••' + c.last4 : '') : 'Credit card', from: from || ds[0] || '', to: to || ds[ds.length - 1] || '', file, status: 'review', at: Date.now(), by: X.me(), seenBy: [],
    lines: lines.map(l => ({ id: nid(), date: l.date, desc: l.desc, payee: payeeOf(l.desc), amt: r2(l.amt), gl: '', gst: '', job: '', memo: '', poId: '', ok: false })) };
  autoFill(s, false);
  const id = 'stmt-' + nid(); await X.backend.set('acct/' + id, s); A.stmts = [{ id, ...s }, ...A.stmts]; if (!quiet) { A.sel = id; X.draw(); toast(`${s.lines.length} lines read`); }
}
const payeeOf = d => { let t = String(d || '').replace(/^(SQ|SP|TST|PAYPAL)\s*\*\s*/i, '').replace(/^TST-/i, '').replace(/^\d+[-\s]+/, '').replace(/\s+#?\d[\d-]*\b.*$/, '').replace(/\s+[A-Z]{2}$/, '')
  .replace(/\s+(CALGARY|EDMONTON|MISSISSAUGA|TORONTO|VAUGHAN|MARKHAM|LONDON|NORTH YORK|BURNABY|VERDUN|ACHESON|DEVON)\b.*$/i, '').replace(/[\s-]+$/, '').trim();
  return (t || String(d || '')).slice(0, 40).toLowerCase().replace(/\b\w/g, c => c.toUpperCase()); };
// Starting guesses for common merchants (only used when nobody has coded that payee yet). Names must match the GL list.
const RULES = [[/tim hortons|mcdonald|subway|a&w|boston pizza|cactus club|keg|joey|original joe|firehouse|fergus|establishment brew|restaurant|cafe|pizza/i, /meals/i],
  [/esso|shell|petro|husky|co-?op gas|fas gas|chevron|centex|bvd/i, /fuel expense - cogs|fuel/i], [/napa|truckpro|rockauto|partify|euro & diesel|auto body|autoglass|shah tires|tire|arn.s equipment/i, /repair/i],
  [/princess auto|kms tools|home depot|canadian tire|vevor|white cap|b & e electronics/i, /small tools|shop supplies/i], [/bell|shaw|telus|rogers|gps police/i, /telephone/i],
  [/enmax|atco|epcor|direct energy/i, /utilities/i], [/wcb/i, /wcb/i], [/intuit|adobe|dropbox|godaddy|microsoft|google/i, /website|subscriptions/i], [/law office|lawyer|accounting|cpa/i, /professional/i],
  [/pest|gfl|waste|janitor/i, /facility maint|janitorial/i], [/overlimit fee|annual fee/i, /bank charges/i], [/interest/i, /interest expense - other/i], [/fine payment|eservices/i, /licensing|fines/i],
  [/superstore|safeway|walmart|costco|amzn|amazon|staples/i, /office|shop supplies/i], [/immigra/i, /immigration/i], [/landscape management|professional garde|nursery|sod/i, /direct material - landscape/i]];
const ruleGl = payee => { const r = RULES.find(([re]) => re.test(payee || '')); if (!r) return ''; const a = glList().filter(codable).find(x => r[1].test(x.name)); return a ? a.name : ''; };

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
  const lib = await loadPdfjs(), pdf = await lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise, rowsAll = [];
  const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  for (let n = 1; n <= pdf.numPages; n++) {
    const tc = await (await pdf.getPage(n)).getTextContent(), rows = {};
    tc.items.forEach(it => { if (!it.str.trim()) return; const y = Math.round(it.transform[5] / 3) * 3; (rows[y] = rows[y] || []).push([it.transform[4], it.str]); });
    Object.keys(rows).sort((a, b) => b - a).forEach(y => rowsAll.push(rows[y].sort((a, b) => a[0] - b[0])));
  }
  const texts = rowsAll.map(r => r.map(x => x[1]).join(' ').replace(/\s+/g, ' ').trim()), whole = texts.join('\n');
  const toK = s2 => { const m = s2.match(/([A-Za-z]{3})\w*\.?\s+(\d{1,2}),?\s+(\d{4})/); return m && MON[m[1].toLowerCase()] ? `${m[3]}-${String(MON[m[1].toLowerCase()]).padStart(2, '0')}-${m[2].padStart(2, '0')}` : ''; };
  const per = whole.match(/Statement from\s+([A-Za-z]{3}\s+\d{1,2},?\s+\d{4})\s+to\s+([A-Za-z]{3}\s+\d{1,2},?\s+\d{4})/i);
  from = (per && toK(per[1])) || from; to = (per && toK(per[2])) || to;
  const an = whole.match(/Account Number:?\s*([\dX*\s-]{8,})/i), last4 = an ? (an[1].replace(/\D/g, '').slice(-4)) : '';
  // Cardholder: the name in the mailing address block (above the company name and street, left column).
  let holder = ''; const pi = rowsAll.findIndex(r => /\b[A-Z]\d[A-Z]\s?\d[A-Z]\d\b/.test(r.map(x => x[1]).join(' ')));
  if (pi > 0) { const px = rowsAll[pi].find(x => /[A-Z]\d[A-Z]/.test(x[1]) || /\b(AB|BC|SK|ON)\b/.test(x[1]))?.[0] ?? rowsAll[pi][0][0];
    for (let k = pi - 1; k >= Math.max(0, pi - 6); k--) { const t2 = rowsAll[k].filter(x => Math.abs(x[0] - px) < 60).map(x => x[1]).join(' ').trim();
      if (!t2 || /^\d/.test(t2) || /heninger|landscap|\binc\b|\bltd\b|canada/i.test(t2)) continue; if (/^[A-Za-z .'-]{3,40}$/.test(t2) && !/www|contact|website/i.test(t2)) { holder = t2; break; } } }
  const yEnd = to ? +to.slice(0, 4) : new Date().getFullYear(), mEnd = to ? +to.slice(5, 7) : 12;
  const mkDate = (mo, d) => { const y = mo > mEnd ? yEnd - 1 : yEnd; return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`; };
  const lines = [];
  texts.forEach(t => { let m, date = '', rest = '';
    if ((m = t.match(/^([A-Za-z]{3})\.?\s+(\d{1,2})\s+(?:[A-Za-z]{3}\.?\s+\d{1,2}\s+)?(.*)$/)) && MON[m[1].toLowerCase()]) { date = mkDate(MON[m[1].toLowerCase()], +m[2]); rest = m[3]; }
    else if ((m = t.match(/^(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\s+(?:\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\s+)?(.*)$/))) { date = mkDate(+m[1], +m[2]); rest = m[3]; }
    if (!date) return; const am = rest.match(/(-?\$?\(?[\d,]+\.\d{2}\)?)\s*(CR|-)?$/i); if (!am) return;
    let amt = num(am[1]); if (amt == null) return; if (am[2]) amt = -Math.abs(amt);
    const desc = rest.slice(0, am.index).replace(/^\d{10,}\s+/, '').replace(/\s+\d{12,}\s*/g, ' ').trim();
    if (!desc || /payment.*thank|previous (statement )?balance|new balance/i.test(desc)) return;
    lines.push({ date, desc, amt }); });
  return { lines, from, to, last4, holder };
}

/* ---------- Review one statement ---------- */
function cardPOs(s) { return allPOs().filter(p => p.pay === 'card' && !['cancelled', 'rejected'].includes(p.status) && (!s.card || !p.card || p.card === s.card)); }
function suggest(s, l) {
  const used = new Set((s.lines || []).filter(x => x.id !== l.id && x.poId).map(x => x.poId));
  return cardPOs(s).filter(p => !used.has(p.id) && !(p.cc && p.cc.stmt && p.cc.stmt !== s.id)).map(p => { const a = finalAmt(p), dd = (new Date(l.date + 'T12:00') - new Date(ymd(p.at) + 'T12:00')) / DAY;
    const amtOk = Math.abs(a - l.amt) <= Math.max(1, l.amt * 0.03), dateOk = dd >= -3 && dd <= 25; return { p, score: (amtOk ? 2 : 0) + (dateOk ? 1 : 0) + (p.vendor && l.desc.toLowerCase().includes(p.vendor.toLowerCase().split(' ')[0]) ? 1 : 0) }; })
    .filter(x => x.score >= 2).sort((a, b) => b.score - a.score);
}
// Card receipts (no PO) for a line: same card, same amount (to the cent, or within $1 for fuel holds), dated up to 1 day after to 5 before the charge.
const cardIdOf = s => s.card || '';
function rcUsed(s, l) { return new Set(A.stmts.flatMap(x => (x.lines || []).filter(y => !(x.id === s.id && y.id === l.id) && y.rcId).map(y => y.rcId))); }
function rcSuggest(s, l) {
  const used = rcUsed(s, l);
  return crAll().filter(r => !used.has(r.id) && (!cardIdOf(s) || !r.card || r.card === cardIdOf(s))).map(r => { const dd = (new Date(l.date + 'T12:00') - new Date(r.date + 'T12:00')) / DAY, diff = Math.abs((+r.amount || 0) - Math.abs(+l.amt || 0));
    return { r, score: (diff < 0.01 ? 3 : diff <= 1 ? 1 : 0) + (dd >= -1 && dd <= 5 ? 1 : 0) + (r.vendor && (l.desc + ' ' + (l.payee || '')).toLowerCase().includes(r.vendor.toLowerCase().split(' ')[0]) ? 1 : 0) }; })
    .filter(x => x.score >= 3).sort((a, b) => b.score - a.score);
}
// Where each card receipt landed: { rcId: { stmt, label, short } } (shown on Purchasing → Card receipts)
export function rcMatched() { const o = {}; A.stmts.forEach(s => (s.lines || []).forEach(l => { if (l.rcId) o[l.rcId] = { stmt: s.id, label: `${s.cardName || 'Card'} · ${dS(s.from)} – ${dS(s.to)}`, short: monLab(s) }; })); return o; }
const monLab = s => new Date((s.to || s.from || ymd(Date.now())).slice(0, 7) + '-15T12:00').toLocaleDateString('en-CA', { month: 'short', year: 'numeric' });
const poOf = l => l.poId && allPOs().find(p => p.id === l.poId);
const hasRc = l => !!(l.rcId || (poOf(l) && (poOf(l).photo || (poOf(l).nPh || 0) > 0)));
const noRcNeeded = l => (+l.amt || 0) <= 0 || NOGST.test((l.desc || '') + ' ' + (l.payee || ''));   // payments, credits, interest and card fees have no receipt
// Card receipts from this period on this card that no line is matched to.
function missingRcs(s) { if (!s.from || !s.to) return []; const used = new Set(A.stmts.flatMap(x => (x.lines || []).map(l => l.rcId).filter(Boolean))), lo = addDays(s.from, -3), hi = addDays(s.to, 3);
  return crAll().filter(r => !used.has(r.id) && (!s.card || !r.card || r.card === s.card) && r.date >= lo && r.date <= hi).sort((a, b) => a.date.localeCompare(b.date)); }
const glFor = (l, po) => (po && po.acct && po.acct.gl) || (po && (A.set.glCat || {})[po.cat]) || (A.set.vendGl || {})[(l.payee || '').toLowerCase()] || ruleGl(l.payee + ' ' + l.desc) || '';
// Charges that never carry GST: interest, card fees, insurance, payments to the card, wages, licences and fines.
const NOGST = /interest|annual fee|overlimit|over limit|late fee|nsf|cash advance|payment.*thank|payment received|insurance|wcb|fine payment|immigra/i, NOGST_GL = /interest|bank charge|insurance|wcb|wage|payroll|licen|fine|immigration|donation/i;
const gstOf = (l) => A.set.gstAuto === false || !l.amt || NOGST.test((l.desc || '') + ' ' + (l.payee || '')) || NOGST_GL.test(l.gl || '') ? 0 : r2(l.amt * 5 / 105);
const autoGst = l => { if (!l.gstEd) l.gst = gstOf(l) || 0; };
function autoFill(s, overwrite) {
  (s.lines || []).forEach(l => { if (l.exp) return; if (!l.poId) { const sg = suggest(s, l); if (sg.length && (sg.length === 1 || sg[0].score > sg[1].score) && sg[0].score >= 3) l.poId = sg[0].p.id; }
    if (!l.poId && !l.rcId) { const rs = rcSuggest(s, l); if (rs.length && (rs.length === 1 || rs[0].score > rs[1].score) && rs[0].score >= 4) { l.rcId = rs[0].r.id; fromRc(l, rs[0].r, overwrite); } }
    const po = l.poId && allPOs().find(p => p.id === l.poId);
    if (overwrite ? l.glBy !== 'you' && !l.ok : !l.gl) { const g = glFor(l, po); if (g) { l.gl = g; l.glBy = po && po.acct && po.acct.gl === g ? 'po' : 'auto'; } }
    if (po) fromPO(l, po); if (po && (overwrite || !l.job)) l.job = po.jobCode || l.job;
    if (po && (overwrite || !l.memo)) l.memo = [po.no, (po.lines || []).map(x => x.desc).join(', '), po.unit].filter(Boolean).join(' · ').slice(0, 120);
    autoGst(l); });
}
// Re-run the guesses on every statement not yet sent to QuickBooks (after the account list changes).
function recodeAll() { A.stmts.filter(s => s.status !== 'exported').forEach(s => { autoFill(s, true); saveStmt(s, true); }); }
// A card receipt: its job code, GST (when the amount is the same) and a memo of what it was for.
function fromRc(l, r, overwrite) { if (!r) return; if (overwrite || !l.job) l.job = r.job || l.job; if (overwrite || !l.memo) l.memo = [r.vendor, r.what, r.unit].filter(Boolean).join(' · ').slice(0, 120);
  if (!l.gstEd && r.gst != null && Math.abs((+r.amount || 0) - Math.abs(+l.amt || 0)) < 0.01) { l.gst = (l.amt < 0 ? -1 : 1) * (+r.gst || 0); l.gstEd = Math.abs(l.gst - gstOf(l)) > 0.005; } }
// A PO accounting already coded: same amount → take its GST as checked.
function fromPO(l, po) { const a = po.acct; if (!a || l.gstEd) return; if (Math.abs((+a.amt || 0) - Math.abs(+l.amt || 0)) < 0.01) { l.gst = (l.amt < 0 ? -1 : 1) * (+a.gst || 0); l.gstEd = true; } }
// A coded split PO: its GL lines scaled to an amount (card line or bill), net of GST, last line takes the rounding.
const splitSpl = (po, total, gst) => { const L = po.acct.lines, base = L.reduce((a, x) => a + (+x.amt || 0), 0) || 1, net = r2(Math.abs(total) - Math.abs(gst)); let run = 0;
  return L.map((x, i) => { const a = i === L.length - 1 ? r2(net - run) : r2(net * (+x.amt || 0) / base); run = r2(run + a); return { gl: x.gl, amt: a, memo: x.desc, job: x.jobCode }; }); };
const splitPO = l => { const po = l.poId && allPOs().find(x => x.id === l.poId); return po && po.acct && po.acct.lines && po.acct.lines.length > 1 ? po : null; };
let saveT = null;
function saveStmt(s, now) { clearTimeout(saveT); const go = async () => { try { const { id, ...rest } = s; await X.backend.set('acct/' + s.id, rest); } catch (e) { toast(errText(e), 'bad'); } finally { A.typing = false; } }; if (now) go(); else saveT = setTimeout(go, 600); }
let pend = {};
const learn = (l, batch) => { const k = (l.payee || '').toLowerCase(); if (!k || !l.gl || (A.set.vendGl || {})[k] === l.gl) return; if (batch) pend[k] = l.gl; else saveSet({ vendGl: { ...(A.set.vendGl || {}), [k]: l.gl } }); };
// Card POs dated in this statement's period (a few days either side) that no line on any statement is matched to.
function missingPOs(s) {
  if (!s.from || !s.to) return [];
  const used = new Set(A.stmts.flatMap(x => (x.lines || []).map(l => l.poId).filter(Boolean))), lo = addDays(s.from, -3), hi = addDays(s.to, 3);
  return cardPOs(s).filter(p => !used.has(p.id) && ymd(p.at) >= lo && ymd(p.at) <= hi).sort((a, b) => a.at - b.at);
}
// Already in QuickBooks: a line entered by hand (e.g. it paid a bill already in A/P), left out of the import file.
// exp: when the line went out in an import file, so it never goes out twice. Statements sent before per-line stamps count their reviewed, coded lines as sent then.
const expAt = (s, l) => l.exp || (!l.inQB && s.status === 'exported' && s.exportedAt && !(s.lines || []).some(x => x.exp) && l.ok && l.gl ? s.exportedAt : 0);
const leftOf = s => (s.lines || []).filter(l => +l.amt && !l.inQB && !expAt(s, l));
const stTag = st => { const L = st.lines || [], left = leftOf(st).length, sent = L.some(l => expAt(st, l)), last = Math.max(st.exportedAt || 0, ...L.map(l => l.exp || 0));
  return st.status === 'exported' && !left ? `<span class="tag green">Sent to QuickBooks ${esc(dS(ymd(last)))}</span>` : sent ? `<span class="tag amber">Part sent ${esc(dS(ymd(last)))} · ${left} left</span>` : '<span class="tag amber">Reviewing</span>'; };
const addDays = (k, n) => { const d = new Date(k + 'T12:00'); d.setDate(d.getDate() + n); return ymd(d.getTime()); };
function review(p, s) {
  // Opening it clears the alert for others; the uploader keeps theirs until Got it or it's sent to QuickBooks.
  if (s.by !== X.me() && !(s.seenBy || []).includes(X.me())) { s.seenBy = [...(s.seenBy || []), X.me()]; seen(s); }
  const L = s.lines || [], codes = jobCodes(), ok = L.filter(l => l.ok).length, nQB = L.filter(l => l.inQB).length, nEx = L.filter(l => expAt(s, l)).length;
  const show = L.filter(l => A.f === 'all' || (A.f === 'todo' ? !l.ok && !l.inQB : A.f === 'nogl' ? !l.gl && !l.inQB : A.f === 'nopo' ? !l.poId : A.f === 'inqb' ? l.inQB : A.f === 'sent' ? expAt(s, l) : A.f === 'left' ? +l.amt && !l.inQB && !expAt(s, l) : A.f === 'norc' ? !hasRc(l) && !noRcNeeded(l) : true));
  const noRc = L.filter(l => !hasRc(l) && !noRcNeeded(l)).length;
  const tot = L.reduce((a, l) => a + l.amt, 0), gstT = r2(L.reduce((a, l) => a + (+l.gst || 0), 0));
  p.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><button class="btn sm" type="button" id="rvBack">‹ Statements</button>
      <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn sm" type="button" id="rvAuto">✨ Fill in GL and match POs</button><button class="btn sm" type="button" id="rvAdd">+ Line</button><button class="btn sm" type="button" id="rvDel" style="color:#b8323a">Delete statement</button><button class="btn sm" type="button" id="rvPrint">🖨 Print with receipts</button><button class="btn sm primary" type="button" id="rvIif">⬇️ QuickBooks file (.iif)</button></div></div>
    <h2 style="margin:8px 0 2px">${esc(s.cardName)} · ${esc(dS(s.from))} – ${esc(dS(s.to))}</h2>
    <p class="small muted" style="margin:0">${L.length} lines · ${money(tot)} · <b>${ok}</b> reviewed · ${L.filter(l => l.poId).length} matched to a PO · ${L.filter(l => l.rcId).length} to a card receipt · ${noRc ? `<b style="color:#b8323a">${noRc} with no receipt</b>` : '<span style="color:#1e7b45">✓ every charge has a receipt</span>'}${nQB ? ` · <b>${nQB}</b> already in QuickBooks` : ''}${nEx ? ` · <b>${nEx}</b> sent in a file` : ''} · ${stTag(s)}${s.file ? ' · from ' + esc(s.file) : ''}</p>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px"><select id="rvF" style="width:auto">${[['all', 'All lines'], ['todo', 'Not reviewed'], ['nogl', 'No GL account'], ['nopo', 'No PO'], ['norc', `No receipt (${noRc})`], ['left', 'Still to go to QuickBooks'], ['inqb', 'Already in QuickBooks'], ['sent', 'Sent in a file']].map(([v, l]) => `<option value="${v}" ${A.f === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <label class="small">Set GL for the lines shown <select id="rvBulk" style="width:auto">${glOpts('', '…')}</select></label><button class="btn sm" type="button" id="rvAll">✓ Mark shown lines reviewed</button></div></div>
  <div class="card" style="padding:0;overflow:hidden">
  ${show.map(l => { const sg = suggest(s, l), po = l.poId && allPOs().find(x => x.id === l.poId);
    const ea = expAt(s, l);
    return `<div class="ccl ${l.ok ? 'ok' : ''} ${l.inQB || ea ? 'qb' : ''}">
      <div class="ccl1"><label class="cchk" title="Tick once the GL account and GST are right: that saves the line"><input type="checkbox" data-ok="${l.id}" ${l.ok ? 'checked' : ''}> Reviewed</label>
        ${ea ? `<span class="tag green" title="Went out in the QuickBooks import file, so it won’t go in another one">Sent to QuickBooks ${esc(dS(ymd(ea)))}</span>` : `<label class="cchk qbchk" title="Tick if this charge is already entered in QuickBooks by hand (e.g. it paid a bill already in A/P). It’s left out of the import file."><input type="checkbox" data-qb="${l.id}" ${l.inQB ? 'checked' : ''}> Already in QuickBooks</label>${l.inQB && l.inQB.by ? `<span class="small muted">${esc(X.pname(l.inQB.by).split(' ')[0])} · ${esc(dS(ymd(l.inQB.at)))}</span>` : ''}`}
        <input type="date" data-lf="${l.id}|date" value="${esc(l.date)}" class="ccd">
        <div class="ccp"><input data-lf="${l.id}|payee" value="${esc(l.payee || '')}" placeholder="Payee"><div class="small muted">${esc(l.desc)}</div></div>
        <input type="number" step="0.01" data-lf="${l.id}|amt" value="${esc(l.amt === '' ? '' : (+l.amt).toFixed(2))}" class="cca" aria-label="Amount">
        <button class="link small" type="button" data-lx="${l.id}" aria-label="Remove line" title="Remove line">✕</button></div>
      <div class="ccl2">
        <label class="ccg">GL account<select data-lf="${l.id}|gl">${glOpts(l.gl)}</select>${l.gl && l.glBy === 'auto' && !l.ok ? '<span style="color:#9a6700">✨ Suggested: check it</span>' : l.gl && l.glBy === 'po' ? `<span style="color:#1e7b45">✓ From the coded PO${splitPO(l) ? `: split across ${splitPO(l).acct.lines.length} accounts (${esc(splitPO(l).acct.lines.map(x => x.gl).join(', '))})` : ''}</span>` : ''}</label>
        <label class="ccs">GST<input type="number" step="0.01" data-lf="${l.id}|gst" value="${esc(l.gst === '' || l.gst == null ? '' : (+l.gst).toFixed(2))}">${l.gstEd ? `<span style="color:#9a6700">changed · <button class="link small" type="button" data-gr="${l.id}" title="Back to 5/105 of the amount">reset</button></span>` : ''}</label>
        <label class="ccj">Job code<select data-lf="${l.id}|job"><option value="">–</option>${codes.map(c => `<option value="${esc(c.jobCode)}" ${l.job === c.jobCode ? 'selected' : ''}>${esc(c.jobCode)}</option>`).join('')}${l.job && !codes.some(c => c.jobCode === l.job) ? `<option selected>${esc(l.job)}</option>` : ''}</select></label>
        <label class="cco"><span>PO${po ? ` · <button class="link small" type="button" data-opo="${po.id}" style="display:inline;min-height:0;padding:0">open</button>` : ''}</span><select data-lf="${l.id}|poId"><option value="">${sg.length ? `${sg.length} possible…` : 'None'}</option>${(po && !sg.some(x => x.p.id === po.id) ? [{ p: po, score: 0 }] : []).concat(sg).map(({ p: x, score }) => `<option value="${x.id}" ${l.poId === x.id ? 'selected' : ''}>${score >= 3 ? '★ ' : ''}${esc(x.no)} · ${esc(x.vendor)} · ${money(finalAmt(x))}</option>`).join('')}</select></label>
        <label class="ccm">Memo<input data-lf="${l.id}|memo" value="${esc(l.memo || '')}"></label>
        ${(() => { if (l.poId) { const po2 = poOf(l); return `<div class="ccr small">${po2 && (po2.photo || po2.nPh) ? `🧾 Receipt on <button class="link small" type="button" data-opo="${po2.id}" style="display:inline;min-height:0;padding:0">${esc(po2.no)}</button>` : '<span style="color:#b8323a">No receipt on the PO</span>'}</div>`; }
          const rs = rcSuggest(s, l), cur = l.rcId && crAll().find(r => r.id === l.rcId), opts = (cur && !rs.some(x => x.r.id === cur.id) ? [{ r: cur, score: 0 }] : []).concat(rs);
          return `<label class="ccr">Card receipt${cur ? ` · <button class="link small" type="button" data-orc="${cur.id}" style="display:inline;min-height:0;padding:0">see it</button>` : ''}<select data-rc="${l.id}"><option value="">${noRcNeeded(l) ? 'None needed' : opts.length ? `${opts.length} possible…` : '⚠️ No receipt'}</option>${opts.map(({ r, score }) => `<option value="${r.id}" ${l.rcId === r.id ? 'selected' : ''}>${score >= 4 ? '★ ' : ''}${esc(dS(r.date))} · ${esc(r.vendor)} · ${money(r.amount)} · ${esc(X.pname ? X.pname(r.by) : '')}</option>`).join('')}</select></label>`; })()}</div></div>`; }).join('') || '<p class="muted" style="padding:12px">No lines.</p>'}
    ${(() => { const mp = missingPOs(s); return mp.length ? `<div class="banner warn" style="margin:8px 12px"><b>${mp.length} card PO${mp.length > 1 ? 's' : ''} from this period ${mp.length > 1 ? 'aren’t' : 'isn’t'} matched to a charge.</b> Pick ${mp.length > 1 ? 'them' : 'it'} in a line’s PO box, or check if the charge is on another card or next month’s statement.<ul class="tclist" style="margin:4px 0 0">${mp.map(po => `<li><button class="link small" type="button" data-opo="${po.id}" style="display:inline;min-height:0;padding:0">${esc(po.no)}</button> · ${esc(dS(ymd(po.at)))} · ${esc(po.vendor || '')} · ${money(finalAmt(po))}</li>`).join('')}</ul></div>` : ''; })()}
    ${(() => { const mr = missingRcs(s); return mr.length ? `<div class="banner warn" style="margin:8px 12px"><b>${mr.length} card receipt${mr.length > 1 ? 's' : ''} from this period ${mr.length > 1 ? 'aren’t' : 'isn’t'} matched to a charge.</b> Pick ${mr.length > 1 ? 'them' : 'it'} in a line’s Card receipt box.<ul class="tclist" style="margin:4px 0 0">${mr.map(r => `<li><button class="link small" type="button" data-orc="${r.id}" style="display:inline;min-height:0;padding:0">${esc(r.vendor)}</button> · ${esc(dS(r.date))} · ${money(r.amount)} · ${esc(X.pname ? X.pname(r.by) : '')}</li>`).join('')}</ul></div>` : ''; })()}
    <div class="cctot"><b>Totals (all lines)</b><span>Amount <b>${money(tot)}</b></span><span>GST <b>${money(gstT)}</b></span><span class="muted">Before GST ${money(tot - gstT)}</span></div>
    <p class="small muted" style="margin:0;padding:8px 12px">★ = same amount and date as a PO paid by card. Matching fills in the GL from the PO’s category, the job code and a memo. GL accounts marked ✨ are the app’s guess (from what you coded for that payee before, the PO, or the merchant type): change it if it’s wrong, then tick Reviewed and it’s saved and remembered for that payee next time. GST is worked out as 5/105 of each charge (none on interest, card fees and insurance); type over it to adjust (0 for no GST) and it stays as you set it. Payments and credits show as negative amounts.</p></div>`;
  const upd = (id, k, v, now) => { const l = L.find(x => x.id === id); if (!l) return; l[k] = v;
    if (k === 'gl') l.glBy = v ? 'you' : '';
    if (k === 'gst') l.gstEd = v !== '' && v !== gstOf(l);
    if (k === 'poId') { const po = allPOs().find(x => x.id === v); if (po) { fromPO(l, po); const g = glFor(l, po); if (g) { l.gl = g; l.glBy = po.acct && po.acct.gl === g ? 'po' : 'auto'; } l.job = po.jobCode || l.job; if (!l.memo) l.memo = [po.no, (po.lines || []).map(x => x.desc).join(', ')].join(' · ').slice(0, 120); } }
    if (k === 'gl' && v && l.payee) saveSet({ vendGl: { ...(A.set.vendGl || {}), [l.payee.toLowerCase()]: v } });
    if (k !== 'gst') autoGst(l);
    saveStmt(s, now); if (now) X.draw(); };
  $('#rvBack', p).onclick = () => { A.sel = null; X.draw(); };
  $('#rvF', p).onchange = e => { A.f = e.target.value; X.draw(); };
  $$('[data-lf]', p).forEach(i => { const [id, k] = i.dataset.lf.split('|'), sel = i.tagName === 'SELECT';
    i.addEventListener(sel ? 'change' : 'input', () => { A.typing = !sel; upd(id, k, k === 'amt' || k === 'gst' ? (i.value === '' ? '' : r2(i.value)) : i.value, sel); }); });
  $$('[data-ok]', p).forEach(c => c.onchange = () => { const l = L.find(x => x.id === c.dataset.ok); if (c.checked && !l.gl) { c.checked = false; return toast('Pick a GL account first', 'bad'); } l.ok = c.checked; if (l.ok) learn(l); saveStmt(s, true); X.draw(); });
  $$('[data-qb]', p).forEach(c => c.onchange = () => { const l = L.find(x => x.id === c.dataset.qb); if (c.checked) l.inQB = { by: X.me(), at: Date.now() }; else delete l.inQB; saveStmt(s, true); X.draw(); });
  $$('[data-lx]', p).forEach(b => b.onclick = () => { s.lines = L.filter(x => x.id !== b.dataset.lx); saveStmt(s, true); X.draw(); });
  $$('[data-gr]', p).forEach(b => b.onclick = () => { const l = L.find(x => x.id === b.dataset.gr); l.gstEd = false; autoGst(l); saveStmt(s, true); X.draw(); });
  $$('[data-opo]', p).forEach(b => b.onclick = () => openPO(b.dataset.opo));
  $$('[data-orc]', p).forEach(b => b.onclick = () => openCardReceipt(b.dataset.orc));
  $$('[data-rc]', p).forEach(sel => sel.onchange = () => { const l = L.find(x => x.id === sel.dataset.rc); if (!l) return; l.rcId = sel.value; if (sel.value) fromRc(l, crAll().find(r => r.id === sel.value), false); saveStmt(s, true); X.draw(); });
  $('#rvPrint', p).onclick = () => printStmt(s);
  $('#rvAuto', p).onclick = () => { autoFill(s, true); saveStmt(s, true); X.draw(); toast('Filled in where it could'); };
  $('#rvAdd', p).onclick = () => { s.lines = [...L, { id: nid(), date: s.to || ymd(Date.now()), desc: 'Added by hand', payee: '', amt: 0, gl: '', gst: '', job: '', memo: '', poId: '', ok: false }]; saveStmt(s, true); X.draw(); };
  $('#rvBulk', p).onchange = e => { const v = e.target.value; if (!v) return; show.forEach(l => { l.gl = v; l.glBy = 'you'; autoGst(l); }); saveStmt(s, true); X.draw(); };
  $('#rvAll', p).onclick = () => { const no = show.filter(l => !l.gl).length; show.forEach(l => { if (l.gl && !l.ok) { l.ok = true; learn(l, true); } }); saveSet({ vendGl: { ...(A.set.vendGl || {}), ...pend } }); pend = {}; saveStmt(s, true); X.draw(); if (no) toast(`${no} line${no > 1 ? 's' : ''} without a GL account left unticked`, 'bad'); };
  let arm = false; $('#rvDel', p).onclick = async e => { if (!arm) { arm = true; e.target.textContent = 'Tap again to delete'; return; } try { await X.backend.del('acct/' + s.id); A.sel = null; X.draw(); } catch (er) { toast(errText(er), 'bad'); } };
  $('#rvIif', p).onclick = () => exportStmt(s);
}

/* ---------- QuickBooks Desktop .iif ---------- */
const qd = k => { const [y, m, d] = k.split('-'); return `${m}/${d}/${y}`; };
const tsv = v => String(v ?? '').replace(/[\t\r\n"]/g, ' ').trim();
const HEAD = '!TRNS\tTRNSID\tTRNSTYPE\tDATE\tACCNT\tNAME\tCLASS\tAMOUNT\tDOCNUM\tMEMO\n!SPL\tSPLID\tTRNSTYPE\tDATE\tACCNT\tNAME\tCLASS\tAMOUNT\tDOCNUM\tMEMO\n!ENDTRNS\n';
function download(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = name; a.click(); }
function exportStmt(s) {
  const L = s.lines || [], qb = L.filter(l => l.inQB), sent = L.filter(l => !l.inQB && expAt(s, l)), rest = L.filter(l => !l.inQB && !expAt(s, l));
  const ready = rest.filter(l => l.ok && l.gl && l.amt), notOk = rest.filter(l => +l.amt && !(l.ok && l.gl)).length;
  if (!ready.length) return toast(rest.some(l => +l.amt) ? 'No reviewed lines left to send: tick Reviewed (with a GL account) first' : 'Nothing left to send: every line is already in QuickBooks or sent in a file', 'bad');
  const cardAcct = (A.set.cardAcct || {})[s.card] || '', gstA = A.set.gstAcct || '';
  if (!cardAcct) return toast('Set the QuickBooks account for this card in Settings first', 'bad');
  if (ready.some(l => +l.gst) && !gstA) return toast('Set the GST account in Settings first', 'bad');
  X.dialog('QuickBooks import file', `<p>${ready.length} reviewed line${ready.length === 1 ? '' : 's'} will go in the file as credit card charges.</p>
    <ul class="tclist small" style="margin:0 0 8px">${qb.length ? `<li><b>${qb.length}</b> ticked Already in QuickBooks: left out</li>` : ''}${sent.length ? `<li><b>${sent.length}</b> already sent in an earlier file: left out</li>` : ''}${notOk ? `<li><b>${notOk}</b> not reviewed or without a GL: left out for now, they can go in a later file</li>` : ''}</ul>
    <p class="small muted">In QuickBooks Desktop: <b>File → Utilities → Import → IIF Files</b>, pick the file. Back up the company file first. Card account: <b>${esc(cardAcct)}</b>${gstA ? `, GST to <b>${esc(gstA)}</b>` : ''}.</p>
    <label class="chk"><input type="checkbox" id="exMark" checked> Mark the matched POs as entered in QuickBooks</label>`,
    [{ label: 'Cancel' }, { label: '⬇️ Download', cls: 'primary', run: async dd => {
      let t = HEAD;
      ready.forEach(l => { const ref = l.amt < 0, typ = ref ? 'CCARD REFUND' : 'CREDIT CARD', gst = r2(+l.gst || 0), net = r2(Math.abs(l.amt) - Math.abs(gst)), sg = ref ? -1 : 1, cls = A.set.classJob && l.job ? l.job : '', memo = [l.job && !A.set.classJob ? l.job : '', l.memo].filter(Boolean).join(' · ');
        t += `TRNS\t\t${typ}\t${qd(l.date)}\t${tsv(cardAcct)}\t${tsv(l.payee)}\t\t${(-sg * Math.abs(l.amt)).toFixed(2)}\t\t${tsv(memo)}\n`;
        const sp = splitPO(l); if (sp) splitSpl(sp, l.amt, gst).forEach(x => { t += `SPL\t\t${typ}\t${qd(l.date)}\t${tsv(x.gl)}\t${tsv(l.payee)}\t${tsv(cls)}\t${(sg * x.amt).toFixed(2)}\t\t${tsv([memo, x.memo].filter(Boolean).join(' · '))}\n`; });
        else t += `SPL\t\t${typ}\t${qd(l.date)}\t${tsv(l.gl)}\t${tsv(l.payee)}\t${tsv(cls)}\t${(sg * net).toFixed(2)}\t\t${tsv(memo)}\n`;
        if (gst) t += `SPL\t\t${typ}\t${qd(l.date)}\t${tsv(gstA)}\t\t\t${(sg * Math.abs(gst)).toFixed(2)}\t\tGST\n`;
        t += 'ENDTRNS\n'; });
      download(`HL ${s.cardName.replace(/[^\w ]/g, '')} ${s.from} to ${s.to}.iif`, t);
      try {
        const now = Date.now(); if (s.status === 'exported' && s.exportedAt) L.forEach(l => { const e = expAt(s, l); if (e && !l.exp) l.exp = e; });
        ready.forEach(l => { l.exp = now; }); s.exportedAt = now; s.status = leftOf(s).length ? 'part' : 'exported'; saveStmt(s, true);
        if ($('#exMark').checked) for (const l of [...ready, ...qb].filter(x => x.poId)) { const po = allPOs().find(x => x.id === l.poId); if (po && po.status !== 'closed') await setPOStatus(po, 'closed', `Entered in QuickBooks (card statement ${s.cardName}, ${dS(s.to)})`, { books: { by: X.me(), at: Date.now(), ref: 'Card ' + s.to }, cc: { stmt: s.id, line: l.id } }); }
      } catch (e) { toast(errText(e), 'bad'); }
      dd.close(); X.draw(); } }]);
}

/* ---------- Bills to enter (POs on account) ---------- */
const billsList = () => allPOs().filter(p => p.status === 'coded' && p.pay !== 'card');
const codeList = () => allPOs().filter(p => p.status === 'received');
const autoGstPO = (p, amt) => { const t0 = poTotals(p); return p.gst === false ? 0 : r2(t0.total ? amt * t0.tax / t0.total : 0); };
const billAmt = p => p.acct && p.acct.amt != null ? +p.acct.amt : finalAmt(p);
const billGst = p => p.acct && p.acct.gst != null ? +p.acct.gst : autoGstPO(p, billAmt(p));
function billsView(B) {
  const L = billsList().sort((a, b) => (a.recv?.at || 0) - (b.recv?.at || 0)), gls = A.billGl || (A.billGl = {});
  B.innerHTML = `${head('Bills', 'POs paid on account that accounting has coded. Enter each bill in QuickBooks and mark it, or tick some and download them as QuickBooks bills.', '<button class="btn sm primary" type="button" id="blIif">⬇️ QuickBooks bills (.iif) for ticked</button>')}<div class="card">
    <div class="tscroll"><table class="t"><thead><tr><th><input type="checkbox" id="blAll" aria-label="All"></th><th>PO</th><th>Received</th><th>Vendor</th><th>Invoice #</th><th>Job</th><th class="n">Amount</th><th>GL account</th><th></th></tr></thead><tbody>
    ${L.map(p => { const g = gls[p.id] ?? (p.acct && p.acct.gl) ?? (A.set.glCat || {})[p.cat] ?? ''; return `<tr><td><input type="checkbox" data-bl="${p.id}"></td><td><button class="link" type="button" data-opo="${p.id}"><b>${esc(p.no)}</b></button><div class="small muted">${esc(p.cat || '')}</div></td><td>${esc(p.recv ? dS(ymd(p.recv.at)) : '')}</td><td>${esc(p.vendor)}</td><td>${esc((p.recv && p.recv.inv) || '')}</td><td>${esc(p.jobCode || p.job || '')}${p.unit ? ' · ' + esc(p.unit) : ''}</td>
      <td class="n">${money(billAmt(p))}<div class="small muted">GST ${money(billGst(p))}</div></td><td>${p.acct && p.acct.lines && p.acct.lines.length > 1 ? `<span class="small">Split: ${p.acct.lines.map(x => esc(x.gl) + ' ' + money(x.amt)).join('<br>')}</span>` : `<select data-blg="${p.id}" style="min-width:160px">${glOpts(g)}</select>`}</td><td><button class="btn sm" type="button" data-blk="${p.id}">Entered ✓</button></td></tr>`; }).join('') || '<tr><td colspan="9" class="muted">Nothing waiting. Received POs show here once they’re coded in Coding review.</td></tr>'}</tbody></table></div>
    <p class="small muted">Bills go to Accounts Payable with the PO’s GST split to the GST account. A/P account: <b>${esc(A.set.apAcct || 'Accounts Payable')}</b> (Settings).</p></div>`;
  $$('[data-opo]', B).forEach(b => b.onclick = () => openPO(b.dataset.opo));
  $$('[data-blk]', B).forEach(b => b.onclick = () => books(allPOs().find(p => p.id === b.dataset.blk)));
  $$('[data-blg]', B).forEach(s => s.onchange = () => { gls[s.dataset.blg] = s.value; });
  $('#blAll', B).onchange = e => $$('[data-bl]', B).forEach(c => { c.checked = e.target.checked; });
  $('#blIif', B).onclick = async () => {
    const sel = $$('[data-bl]', B).filter(c => c.checked).map(c => allPOs().find(p => p.id === c.dataset.bl)), gstA = A.set.gstAcct || '';
    if (!sel.length) return toast('Tick the bills to include', 'bad');
    const glOf = p => gls[p.id] ?? (p.acct && p.acct.gl) ?? (A.set.glCat || {})[p.cat], miss = sel.filter(p => !glOf(p)); if (miss.length) return toast(`Pick a GL account for ${miss.map(p => p.no).join(', ')}`, 'bad');
    let t = HEAD;
    sel.forEach(p => { const amt = billAmt(p), gst = billGst(p), net = r2(amt - gst), dt = qd(ymd(p.recv ? p.recv.at : p.at)), memo = [p.no, p.jobCode, poDesc(p)].filter(Boolean).join(' · ').slice(0, 200);
      t += `TRNS\t\tBILL\t${dt}\t${tsv(A.set.apAcct || 'Accounts Payable')}\t${tsv(p.vendor)}\t\t${(-amt).toFixed(2)}\t${tsv((p.recv && p.recv.inv) || p.no)}\t${tsv(memo)}\n`;
      if (p.acct && p.acct.lines && p.acct.lines.length > 1) splitSpl(p, amt, gst).forEach(x => { t += `SPL\t\tBILL\t${dt}\t${tsv(x.gl)}\t\t${tsv(A.set.classJob && (x.job || p.jobCode) ? (x.job || p.jobCode) : '')}\t${x.amt.toFixed(2)}\t\t${tsv([p.no, x.memo].join(' · '))}\n`; });
      else t += `SPL\t\tBILL\t${dt}\t${tsv(glOf(p))}\t\t${tsv(A.set.classJob && p.jobCode ? p.jobCode : '')}\t${net.toFixed(2)}\t\t${tsv(memo)}\n`;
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
    ${gl.length ? `<h3 style="margin:14px 0 2px">Accounts people can code to (${gl.filter(codable).length} of ${gl.filter(kindOk).length})</h3>
      <p class="small muted" style="margin:0 0 6px">Untick an account to stop it showing in any GL dropdown (coding review, credit cards, bills, category defaults). Only 5000s and 6000s can be used; assets, liabilities and revenue never show.</p>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:6px"><input id="glQ" placeholder="Find an account" style="flex:1 1 180px;width:auto" value="${esc(A.glQ || '')}"><label class="chk small"><input type="checkbox" id="glAllK" ${A.glAll ? 'checked' : ''}> Show accounts that can’t be used</label></div>
      <div class="tscroll" style="max-height:340px"><table class="t small"><thead><tr><th>Use</th><th>#</th><th>Account</th><th>Type</th></tr></thead><tbody>${gl.filter(a => A.glAll || kindOk(a)).map(a => `<tr data-glr="${esc((a.num + ' ' + a.name).toLowerCase())}" style="${kindOk(a) ? '' : 'opacity:.5'}${A.glQ && !(a.num + ' ' + a.name).toLowerCase().includes(A.glQ.toLowerCase()) ? ';display:none' : ''}"><td>${kindOk(a) ? `<input type="checkbox" data-glu="${esc(a.name)}" ${codable(a) ? 'checked' : ''} aria-label="Can be used">` : '<span class="small muted">No</span>'}</td><td>${esc(a.num || '')}</td><td>${esc(a.name)}</td><td class="muted">${esc(a.type || '')}</td></tr>`).join('')}</tbody></table></div>
      <div class="row" style="gap:6px;margin-top:6px"><button class="btn sm" type="button" id="glOnAll">Allow all 5000s & 6000s</button></div>` : ''}</div>
  <div class="card"><h3 style="margin-top:0">Default GL account for each PO category</h3><p class="small muted" style="margin-top:0">Used when a card line is matched to a PO, and for bills.</p>
    ${PO_CATS.map(c => `<div class="row" style="justify-content:space-between;gap:8px;margin:4px 0"><span>${esc(c)}</span><select data-gc="${esc(c)}" style="max-width:280px">${glOpts((S.glCat || {})[c], '–')}</select></div>`).join('')}</div>
  <div class="card"><h3 style="margin-top:0">Company credit cards</h3><p class="small muted" style="margin-top:0">These show on POs (“Payment”) and when uploading a statement. Name and last 4 digits only; the QuickBooks account is the card’s account in your chart of accounts.</p>
    <table class="t"><thead><tr><th>Name</th><th>Last 4</th><th>Cardholder</th><th>QuickBooks account</th><th></th></tr></thead><tbody>${cards.map(c => `<tr><td><input data-cd="${esc(c.id)}|name" value="${esc(c.name)}"></td><td><input data-cd="${esc(c.id)}|last4" value="${esc(c.last4 || '')}" maxlength="4" inputmode="numeric" style="width:70px"></td><td><select data-cd="${esc(c.id)}|holder" title="Who carries this card: they can add card receipts for it"><option value="">–</option>${(X.people ? X.people() : []).filter(x => x.active !== false).sort((a, b) => (a.name || '').localeCompare(b.name || '')).map(x => `<option value="${esc(x.id)}" ${c.holder === x.id ? 'selected' : ''}>${esc(x.name || x.id)}</option>`).join('')}</select></td><td><select data-ca="${esc(c.id)}">${glOpts((S.cardAcct || {})[c.id], '–', true)}</select></td><td><button class="link small" type="button" data-cx="${esc(c.id)}">✕</button></td></tr>`).join('')}</tbody></table>
    <div class="row" style="gap:6px;margin-top:6px"><button class="btn sm" type="button" id="cdAdd">+ Card</button><button class="btn sm primary" type="button" id="cdSave">Save cards</button></div></div>
  <div class="card"><h3 style="margin-top:0">QuickBooks</h3>
    <div class="row" style="justify-content:space-between;gap:8px;margin:4px 0"><span>GST paid (input tax credits) account</span><select id="stGst" style="max-width:280px">${glOpts(S.gstAcct, '–', true)}</select></div>
    <div class="row" style="justify-content:space-between;gap:8px;margin:4px 0"><span>Accounts payable account (bills)</span><select id="stAp" style="max-width:280px">${glOpts(S.apAcct || 'Accounts Payable', '–', true)}</select></div>
    <label class="chk"><input type="checkbox" id="stAuto" ${S.gstAuto !== false ? 'checked' : ''}> Card charges include GST: work it out as 5/105 of each charge (change it on any line)</label>
    <label class="chk"><input type="checkbox" id="stCls" ${S.classJob ? 'checked' : ''}> Put the job code in QuickBooks’ Class (only if you use classes; otherwise it goes in the memo)</label></div>`;
  const parseList = txt => { const out = [];
    if (/^!ACCNT/m.test(txt)) { const ls = txt.split(/\r?\n/), h = ls.find(l => l.startsWith('!ACCNT')).split('\t'), iN = h.indexOf('NAME'), iT = h.indexOf('ACCNTTYPE'), iU = h.indexOf('ACCNUM');
      ls.filter(l => l.startsWith('ACCNT\t')).forEach(l => { const c = l.split('\t'); if (c[iN]) out.push({ name: c[iN], type: c[iT] || '', num: iU >= 0 ? c[iU] || '' : '' }); }); return out; }
    const rows = parseCsv(txt); if (rows.length > 1 && rows[0].length > 1) { const h = rows[0].map(x => x.toLowerCase()), iN = h.findIndex(x => /account|name/.test(x)), iT = h.findIndex(x => /type/.test(x)), iU = h.findIndex(x => /num|number|#/.test(x));
      if (iN >= 0) { rows.slice(1).forEach(r => { if ((r[iN] || '').trim()) out.push({ name: r[iN].trim(), type: iT >= 0 ? (r[iT] || '').trim() : '', num: iU >= 0 ? (r[iU] || '').trim() : '' }); }); return out; } }
    txt.split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach(l => { const m = l.match(/^(\d{3,6})\s*[-·:]?\s*(.+)$/); out.push(m ? { num: m[1], name: m[2].trim(), type: '' } : { name: l, type: '', num: '' }); }); return out; };
  const setGl = raw => { if (!raw.length) return toast('No accounts found in that', 'bad');
    // QuickBooks listing names look like "6000 · Repair & Maintenance"; the number is dropped. Sub-account names are kept exactly as QuickBooks has them ("Credit Card Payable:...A. Koch 6563").
    const l = raw.map(a => { const m = String(a.name).match(/^([\d.]+)\s*·\s*(.*)$/); return { num: a.num || (m ? m[1] : ''), name: (m ? m[2] : a.name).trim(), type: a.type || '' }; }).filter(a => a.name);
    const find = re => (l.find(a => re.test(a.name)) || {}).name || '', gc = { ...(A.set.glCat || {}) };
    const pre = { 'Materials - Summer': /direct material - landscape/i, 'Materials - Winter': /direct material - snow/i, 'Sub-Contractor - Summer': /^subcontractor expense.*(landscape|summer)|^subcontractor expense$/i, 'Sub-Contractor - Winter': /^subcontractor expense.*(snow|winter)|^subcontractor expense$/i, 'Parts & repairs': /^repair/i, 'Fuel': /fuel expense - cogs/i, 'Shop supplies': /^shop supplies/i, 'Small tools': /small tools/i, 'Safety & PPE': /health & safety/i, 'Office': /^office expense/i };
    Object.entries(pre).forEach(([c, re]) => { if (!gc[c]) { const a = l.filter(codable).find(x => re.test(x.name)); if (a) gc[c] = a.name; } });
    saveSet({ gl: l, glCat: gc, gstAcct: A.set.gstAcct || find(/gst/i), apAcct: A.set.apAcct || find(/^accounts payable$/i) }).then(() => { toast(`${l.length} accounts saved (${l.filter(codable).length} can be used for coding)`); recodeAll(); X.draw(); }); };
  $$('[data-glu]', B).forEach(c => c.onchange = () => { c.blur(); const off = new Set(A.set.glOff || []); if (c.checked) off.delete(c.dataset.glu); else off.add(c.dataset.glu); saveSet({ glOff: [...off] }).then(() => X.draw()); });
  const gq = $('#glQ', B); if (gq) gq.oninput = () => { A.glQ = gq.value; const q = gq.value.toLowerCase(); $$('[data-glr]', B).forEach(r => { r.style.display = !q || r.dataset.glr.includes(q) ? '' : 'none'; }); };
  const ga = $('#glAllK', B); if (ga) ga.onchange = () => { ga.blur(); A.glAll = ga.checked; X.draw(); };
  const gon = $('#glOnAll', B); if (gon) gon.onclick = () => saveSet({ glOff: [] }).then(() => X.draw());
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

/* ---------- Coding review: every received PO is checked once before it goes to QuickBooks ---------- */
// Coding OK → status "coded" with acct { gl, gst, amt, by, at }; then on-account POs go to Bills and card POs wait for their statement.
// Send back → back { note, by, at }: the requester sees it on the PO and taps "Fixed" to send it back here.
export function codeTab(p) {
  if (noBooks(p)) return; if (A.setOpen) return setPage(p);
  const all = codeList().sort((a, b) => ((a.recv && a.recv.at) || a.at) - ((b.recv && b.recv.at) || b.at)), L = all.filter(x => !x.back), back = all.filter(x => x.back), codes = jobCodes(), sites = Object.values(X.sites() || {});
  const C = A.code || (A.code = {}), v = (po, k, d) => (C[po.id] && C[po.id][k] !== undefined ? C[po.id][k] : d), put = (po, k, val) => { (C[po.id] = C[po.id] || {})[k] = val; };
  const isSplit = po => po.parts && po.parts.length > 1;
  // Split POs: each line's share of the final amount (scaled if the receipt differs from the PO), its category's default GL.
  const partsOf = po => v(po, 'parts', null) || (C[po.id] = C[po.id] || {}, C[po.id].parts = (() => { const tot = po.parts.reduce((a, x) => a + (+x.amt || 0), 0) || 1, fa = r2(finalAmt(po)); let run = 0;
    return po.parts.map((x, i, arr) => { const a = i === arr.length - 1 ? r2(fa - run) : r2(fa * (+x.amt || 0) / tot); run = r2(run + a); return { desc: x.desc, cat: x.cat, amt: a, gl: (A.set.glCat || {})[x.cat] || '' }; }); })());
  const amtOf = po => v(po, 'amt', r2(finalAmt(po))), gstOf2 = po => v(po, 'gst', autoGstPO(po, amtOf(po))), glOf = po => v(po, 'gl', (A.set.glCat || {})[po.cat] || ''), catOf = po => v(po, 'cat', po.cat || ''), jobOf = po => v(po, 'job', po.jobCode || '');
  const card = po => { const ph = !!(po.photo || po.nPh), jc = JOB_CATS.includes(catOf(po)) && !jobOf(po);
    return `<div class="ccl" data-cpo="${po.id}">
      <div class="ccl1"><div class="ccp"><b>${esc(po.no)}</b> · ${esc(po.vendor)} <span class="small muted">· ${esc(po.pay === 'card' ? '💳 ' + payTxt(po) : 'On account')}${po.recv && po.recv.inv ? ' · invoice ' + esc(po.recv.inv) : ''}</span>
        <div class="small">${esc(poDesc(po))}</div><div class="small muted">Received ${esc(po.recv ? dS(ymd(po.recv.at)) : '')} · ${esc(X.pname ? X.pname(po.by) : '')}${po.notes ? ' · ' + esc(po.notes) : ''}</div></div>
        <div class="row" style="gap:6px">${ph ? `<button class="btn sm" type="button" data-crc="${po.id}">🧾 Receipt</button>` : '<span class="tag red">No receipt</span>'}<button class="btn sm" type="button" data-opo="${po.id}">Open PO</button></div></div>
      <div class="ccrc" id="crc-${po.id}" hidden></div>
      <div class="ccl2">
        <label class="ccs" style="flex:0 1 120px">Final amount<input type="number" step="0.01" data-cf="${po.id}|amt" value="${amtOf(po).toFixed(2)}"></label>
        <label class="ccs">GST<input type="number" step="0.01" data-cf="${po.id}|gst" value="${(+gstOf2(po)).toFixed(2)}"></label>
        ${isSplit(po) ? '' : `<label class="ccg">GL account<select data-cf="${po.id}|gl">${glOpts(glOf(po))}</select></label>
        <label class="cco">Category<select data-cf="${po.id}|cat">${catOpts(catOf(po))}</select></label>`}
        <label class="ccj">Job code<select data-cf="${po.id}|job"><option value="">–</option>${codes.map(c => `<option value="${esc(c.jobCode)}" ${jobOf(po) === c.jobCode ? 'selected' : ''}>${esc(c.jobCode)} · ${esc(c.name)}</option>`).join('')}${jobOf(po) && !codes.some(c => c.jobCode === jobOf(po)) ? `<option selected>${esc(jobOf(po))}</option>` : ''}</select>${jc ? '<span style="color:#9a6700">Job category: pick the job</span>' : ''}</label></div>
      ${isSplit(po) ? `<div class="small" style="margin:8px 0 2px"><b>Split</b>: each line gets its own GL account. Amounts include GST like the final amount; they must add up to it.</div>${partsOf(po).map((x, i) => `<div class="ccl2" style="margin-top:4px;padding-left:10px;border-left:3px solid var(--line)">
        <label class="ccg" style="flex:2 1 160px">What<input value="${esc(x.desc)}" disabled></label><label class="cco">Category<select data-cp="${po.id}|${i}|cat">${catOpts(x.cat)}</select></label>
        <label class="ccs" style="flex:0 1 110px">Amount<input type="number" step="0.01" data-cp="${po.id}|${i}|amt" value="${(+x.amt).toFixed(2)}"></label><label class="ccg">GL account<select data-cp="${po.id}|${i}|gl">${glOpts(x.gl)}</select></label></div>`).join('')}
        ${(d => Math.abs(d) > 0.004 ? `<div class="small" style="color:#b8323a;margin-top:4px">Lines add up to ${money(partsOf(po).reduce((a, x) => a + (+x.amt || 0), 0))}, ${money(Math.abs(d))} ${d > 0 ? 'more' : 'less'} than the final amount.</div>` : '')(partsOf(po).reduce((a, x) => a + (+x.amt || 0), 0) - amtOf(po))}` : ''}
      <div class="row" style="gap:6px;margin-top:8px;justify-content:flex-end"><button class="btn sm" type="button" data-cbk="${po.id}">↩ Send back</button><button class="btn sm primary" type="button" data-cok="${po.id}">✓ Coding OK</button></div></div>`; };
  p.innerHTML = head(`Coding review${L.length ? ` (${L.length})` : ''}`, 'Every received PO is checked here once: final amount, GST, GL account, category and job. Then on-account POs go to Bills and card POs wait for their statement.', L.length ? '<button class="btn sm" type="button" id="cdAll">✓ Coding OK for all with a GL account</button>' : '') +
    `<div class="card" style="padding:0;overflow:hidden">${L.map(card).join('') || '<p class="muted" style="padding:12px">Nothing waiting. 👍 Received POs show up here.</p>'}</div>
    ${back.length ? `<div class="card"><h3 style="margin-top:0">Sent back, waiting on the requester (${back.length})</h3>${back.map(po => `<div class="row" style="justify-content:space-between;gap:8px;border-top:1px solid var(--line);padding:6px 0"><div><button class="link" type="button" data-opo="${po.id}"><b>${esc(po.no)}</b></button> · ${esc(po.vendor)} · ${money(finalAmt(po))}<div class="small muted">${esc(po.back.note)} · ${esc(dS(ymd(po.back.at)))}</div></div><button class="btn sm" type="button" data-cun="${po.id}">Review it now</button></div>`).join('')}</div>` : ''}`;
  wireHead(p);
  const find = id => allPOs().find(x => x.id === id);
  $$('[data-opo]', p).forEach(b => b.onclick = () => openPO(b.dataset.opo));
  $$('[data-cf]', p).forEach(i => { const [id, k] = i.dataset.cf.split('|'); i.addEventListener(i.tagName === 'SELECT' ? 'change' : 'input', () => { const po = find(id); if (!po) return;
    put(po, k, k === 'amt' || k === 'gst' ? r2(i.value) : i.value);
    if (k === 'amt' && !(C[id] && C[id].gstSet)) { put(po, 'gst', autoGstPO(po, r2(i.value))); const g = $(`[data-cf="${id}|gst"]`, p); if (g) g.value = (+C[id].gst).toFixed(2); }
    if (k === 'gst') put(po, 'gstSet', true);
    if (k === 'cat' && !(C[id] && C[id].glSet)) { const g = (A.set.glCat || {})[i.value]; if (g) { put(po, 'gl', g); const sl = $(`[data-cf="${id}|gl"]`, p); if (sl) sl.value = g; } }
    if (k === 'gl') put(po, 'glSet', true); }); });
  $$('[data-cp]', p).forEach(i => { const [id, n, k] = i.dataset.cp.split('|'); i.addEventListener(i.tagName === 'SELECT' ? 'change' : 'input', () => { const po = find(id); if (!po) return; const L = partsOf(po), x = L[+n];
    x[k] = k === 'amt' ? r2(i.value) : i.value; if (k === 'cat' && !x.glSet) { const g = (A.set.glCat || {})[i.value]; if (g) { x.gl = g; const sl = $(`[data-cp="${id}|${n}|gl"]`, p); if (sl) sl.value = g; } } if (k === 'gl') x.glSet = true;
    if (i.tagName === 'SELECT') X.draw(); }); i.addEventListener('change', () => { if (i.tagName !== 'SELECT') X.draw(); }); });
  $$('[data-crc]', p).forEach(b => b.onclick = async () => { const box = $('#crc-' + b.dataset.crc, p); if (!box.hidden) { box.hidden = true; return; } box.hidden = false; box.innerHTML = '<span class="small muted">Loading…</span>';
    try { const ims = await poPhotos(find(b.dataset.crc)); box.innerHTML = ims.map(src => `<a href="${src}" data-img="Receipt" target="_blank" rel="noopener"><img src="${src}" alt="Receipt"></a>`).join('') || '<span class="small muted">No pictures</span>'; } catch (e) { box.textContent = errText(e); } });
  const ok = async po => { const split = isSplit(po), L = split ? partsOf(po) : null, gl = split ? (L[0] || {}).gl : glOf(po), cat = split ? po.cat : catOf(po), job = jobOf(po), site = job ? sites.find(x => x.jobCode === job) : null;
    if (split) { if (L.some(x => !x.gl)) { toast(`${po.no}: pick a GL account for every line`, 'bad'); return false; } const d = r2(L.reduce((a, x) => a + (+x.amt || 0), 0) - amtOf(po)); if (Math.abs(d) > 0.004) { toast(`${po.no}: the lines must add up to the final amount`, 'bad'); return false; } }
    else if (!gl) { toast(`${po.no}: pick a GL account`, 'bad'); return false; }
    const upd = { acct: { gl, gst: r2(gstOf2(po)), amt: r2(amtOf(po)), by: X.me(), at: Date.now(), ...(split ? { lines: L.map((x, i) => ({ desc: x.desc, cat: x.cat, gl: x.gl, amt: r2(x.amt), jobCode: (po.parts[i] || {}).jobCode || '' })) } : {}) }, back: null };
    if (split) upd.parts = po.parts.map((x, i) => ({ ...x, cat: L[i].cat }));
    if (cat !== po.cat) upd.cat = cat;
    if (job !== (po.jobCode || '')) Object.assign(upd, { jobCode: job, job: site ? site.name : (job ? job : po.job || ''), siteId: site ? site.id : po.siteId || null });
    if (gl && po.cat && !(A.set.glCat || {})[cat]) saveSet({ glCat: { ...(A.set.glCat || {}), [cat]: gl } });
    await setPOStatus(po, 'coded', `Coded by accounting: ${gl}${upd.cat ? ', category ' + cat : ''}${upd.jobCode !== undefined ? ', job ' + (job || 'none') : ''}`, upd); delete C[po.id]; return true; };
  $$('[data-cok]', p).forEach(b => b.onclick = async () => { b.disabled = true; if (!(await ok(find(b.dataset.cok)))) b.disabled = false; X.draw(); });
  const all2 = $('#cdAll', p); if (all2) all2.onclick = async () => { const go = L.filter(po => isSplit(po) ? partsOf(po).every(x => x.gl) : glOf(po)); for (const po of go) await ok(po); const left = L.length - go.length; toast(`${go.length} coded${left ? `; ${left} still need a GL account` : ''}`, left ? 'bad' : ''); X.draw(); };
  $$('[data-cbk]', p).forEach(b => b.onclick = () => { const po = find(b.dataset.cbk);
    X.dialog(`Send ${po.no} back`, `<p class="small muted">${esc(X.pname ? X.pname(po.by) : 'The requester')} sees this on the PO and in My day, fixes it, then taps “Fixed”.</p><label class="f" for="cbN">What needs fixing?</label><input id="cbN" placeholder="e.g. Add the receipt; which job was this for?">`,
      [{ label: 'Cancel' }, { label: '↩ Send back', cls: 'primary', run: async d => { const n = $('#cbN').value.trim(); if (!n) return toast('Say what needs fixing', 'bad');
        await setPOStatus(po, 'received', 'Sent back by accounting: ' + n, { back: { note: n, by: X.me(), at: Date.now() } }); d.close(); X.draw(); } }]); });
  $$('[data-cun]', p).forEach(b => b.onclick = async () => { const po = find(b.dataset.cun); await setPOStatus(po, 'received', 'Taken back into coding review', { back: null }); X.draw(); });
}

/* ---------- Print a statement with its receipts ----------
   Page 1: every charge with its GL, GST, job and whether the receipt is attached. Then each receipt (from the PO, or the card receipt)
   behind its charge, big enough to read: a long receipt prints as its pages, top to bottom, at full width. File it with the statement. */
async function printStmt(s) {
  const w = printWin('Getting the statement and receipts ready…'); if (!w) return;
  const L = (s.lines || []).slice().sort((a, b) => (a.date || '').localeCompare(b.date || '')), co = X.company ? X.company() : {};
  const imgs = {}; let n = 0; const need = L.filter(l => hasRc(l));
  for (const l of need) {
    try { if (l.rcId) { const r = crAll().find(x => x.id === l.rcId); imgs[l.id] = r ? await crImgs(r) : []; } else { imgs[l.id] = await poPhotos(poOf(l)); } } catch (e) { imgs[l.id] = []; }
    n++; try { w.document.body.innerHTML = `<p style="font:16px system-ui;padding:30px">Loading receipts… ${n} of ${need.length}</p>`; } catch (e) {}
  }
  const tot = L.reduce((a, l) => a + (+l.amt || 0), 0), gst = L.reduce((a, l) => a + (+l.gst || 0), 0), miss = L.filter(l => !hasRc(l) && !noRcNeeded(l));
  const src = l => { if (l.rcId) { const r = crAll().find(x => x.id === l.rcId); return r ? `Card receipt · ${esc(X.pname ? X.pname(r.by) : '')}` : 'Card receipt'; } const po = poOf(l); return po ? `${esc(po.no)}` : ''; };
  const rc = l => hasRc(l) ? `<span class="ok">✓</span> ${src(l)}` : noRcNeeded(l) ? '<span class="muted">not needed</span>' : '<span class="red">✗ Missing</span>';
  let page = `<section class="pg page">${header('Credit card statement with receipts', `${esc(s.cardName || 'Card')} · ${esc(dS(s.from))} – ${esc(dS(s.to))}`, co)}
    <div class="sumbar"><div><span>Charges</span><b>${money(tot)}</b></div><div><span>GST</span><b>${money(gst)}</b></div><div><span>Lines</span><b>${L.length}</b></div><div><span>Receipts</span><b>${miss.length ? `<span class="pill red">${miss.length} missing</span>` : '<span class="pill">All attached</span>'}</b></div></div>
    <table><thead><tr><th>Date</th><th>Payee</th><th class="n">Amount</th><th class="n">GST</th><th>GL account</th><th>Job</th><th>Receipt</th></tr></thead><tbody>
    ${L.map((l, i) => `<tr><td style="white-space:nowrap">${esc(dS(l.date))}</td><td><b>${esc(l.payee || l.desc)}</b>${l.memo ? `<div class="muted">${esc(l.memo)}</div>` : ''}</td><td class="n">${money(l.amt)}</td><td class="n">${money(l.gst)}</td><td>${esc(l.gl || '')}</td><td>${esc(l.job || '')}</td><td>${rc(l)}${hasRc(l) ? ` <span class="muted">(#${i + 1})</span>` : ''}</td></tr>`).join('')}
    <tr><td colspan="2"><b>Total</b></td><td class="n"><b>${money(tot)}</b></td><td class="n"><b>${money(gst)}</b></td><td colspan="3"></td></tr></tbody></table>
    ${miss.length ? `<div class="defbox"><b>No receipt for ${miss.length} charge${miss.length > 1 ? 's' : ''}</b><ul>${miss.map(l => `<li>${esc(dS(l.date))} · ${esc(l.payee || l.desc)} · ${money(l.amt)}</li>`).join('')}</ul></div>` : ''}
    <div class="foot">Printed ${esc(new Date().toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' }))} by ${esc(X.pname ? X.pname(X.me()) : '')}</div></section>`;
  L.forEach((l, i) => { const ims = imgs[l.id]; if (!ims || !ims.length) return; const r = l.rcId && crAll().find(x => x.id === l.rcId);
    page += `<section class="pg page"><h2>#${i + 1} · ${esc(dS(l.date))} · ${esc(l.payee || l.desc)} · ${money(l.amt)}</h2>
      <div class="info"><div><span>Source</span>${src(l)}</div><div><span>GL</span>${esc(l.gl || '–')}</div><div><span>Job</span>${esc(l.job || '–')}</div>${r ? `<div style="grid-column:1/-1"><span>For</span>${esc(r.what || '')}${r.unit ? ' · Unit ' + esc(r.unit) : ''}</div>` : ''}</div>
      ${ims.map(src2 => `<img src="${src2}" alt="" style="display:block;max-width:5.6in;max-height:8.7in;width:auto;margin:8px auto 0;border:1px solid #dde3e8;break-inside:avoid">`).join('')}</section>`; });
  printDoc(`${s.cardName || 'Card'} ${s.from || ''} statement with receipts`, page, { win: w });
}
