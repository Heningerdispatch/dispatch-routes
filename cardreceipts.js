// Card receipts: things bought on a company credit card without a PO (fuel, small parts, meals).
// The cardholder snaps the receipt (scanned to stay readable, long receipts in parts) and says what it was for.
// Accounting matches each one to its line on the card statement and prints the statement with every receipt behind it.
// cardrcpt/{id} = { card, cardName, by, at, date (yyyy-mm-dd), vendor, amount (with GST), gst, what, job, unit, nImg, noRc, noRcWhy, edits }
// cardrcptimg/{id}~{n} = { img, rid }   (one picture or page of the receipt each, top to bottom)
// Who: the person a card is assigned to (⚙️ Settings → Company credit cards → Cardholder), and the Owner, CFO and Office Manager for any card.
import { $, $$, esc, toast, errText, openImg } from './common.js';
import { poCards } from './purchasing.js';
import { scanReceipt } from './rscan.js';

let X = null;
const R = { list: [], f: '', card: '', mon: '', who: '' };
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round((n || 0) * 100) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const r2 = n => Math.round((+n || 0) * 100) / 100;
const ymd = ms => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dS = k => k ? new Date(k + 'T12:00').toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function initCR(ctx) {
  X = ctx;
  const on = ds => { R.list = ds.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.at || 0) - (a.at || 0)); if (X.tab() === 'pocard') X.draw(); };
  ctx.unsubs.push(ctx.backend.watchList('cardrcpt', [], on, () => ctx.unsubs.push(ctx.backend.watchList('cardrcpt', [['by', '==', ctx.me()]], on, () => {}))));
}
export const crAll = () => R.list;
const mgr = () => !!(X && X.cardsOk && X.cardsOk());
// Cards this person can put receipts on: their own card(s); the card managers, any card.
export const myCards = () => { const c = poCards(); return mgr() ? c : c.filter(x => x.holder && x.holder === X.me()); };
export const crCanAdd = () => !!X && myCards().length > 0;
const cardTxt = c => c ? c.name + (c.last4 ? ' ••' + c.last4 : '') : '';
export const crImgs = async r => (await Promise.all(Array.from({ length: r.nImg || 0 }, (_, i) => X.backend.get(`cardrcptimg/${r.id}~${i + 1}`).catch(() => null)))).filter(p => p && p.img).map(p => p.img);
// Where each receipt is on a statement (from accounting): { rcId: { stmt, label } }
const matchOf = r => (X.matched ? X.matched() : {})[r.id];
const gstOf = a => r2((+a || 0) * 5 / 105);

/* ---------- Add / edit ---------- */
export function cardReceiptForm(r0 = null, back = null) {
  const cards = myCards(); if (!cards.length && !r0) return toast('No company card is set up for you. Ask the office to add you as the cardholder.', 'bad');
  const r = r0 || { card: cards.length === 1 ? cards[0].id : '', date: ymd(Date.now()), vendor: '', amount: '', gst: '', what: '', job: '', unit: '', nImg: 0 };
  let imgs = null, gstEd = !!(r0 && r0.gst != null && Math.abs(r0.gst - gstOf(r0.amount)) > 0.005);
  const codes = Object.values(X.sites() || {}).filter(s => s.jobCode && !s.archived).map(s => s.jobCode).sort();
  const pics = () => imgs ? `<div class="banner ok small" style="margin:6px 0">✓ Receipt scanned: ${imgs.length} page${imgs.length > 1 ? 's' : ''}. <button class="link small" type="button" id="crSee">See it</button></div>`
    : r.nImg ? `<div class="small" style="margin:6px 0">🧾 Receipt on file (${r.nImg} page${r.nImg > 1 ? 's' : ''}). Scan again to replace it.</div>` : '';
  X.dialog(r0 ? 'Card receipt' : '🧾 New card receipt', `
    <p class="small muted" style="margin-top:0">For something bought on a company card <b>without a PO</b>. Scan the receipt so the office can match it to the card statement.</p>
    <button class="btn primary full" type="button" id="crScan" style="min-height:54px;font-size:1.05rem">📷 Scan the receipt</button>
    <p class="small muted" style="margin:4px 0 0">Long receipt? You can take it in parts, top to bottom.</p><div id="crPics">${pics()}</div>
    <label class="f" for="crCard">Card</label><select id="crCard"><option value="">Pick the card…</option>${(mgr() ? poCards() : cards).map(c => `<option value="${esc(c.id)}" ${r.card === c.id ? 'selected' : ''}>${esc(cardTxt(c))}${c.holder ? ' · ' + esc(X.pname(c.holder)) : ''}</option>`).join('')}</select>
    <div class="two"><div><label class="f" for="crDate">Date on the receipt</label><input id="crDate" type="date" value="${esc(r.date || '')}"></div>
      <div><label class="f" for="crAmt">Total paid (with GST)</label><input id="crAmt" type="number" inputmode="decimal" step="0.01" value="${r.amount === '' ? '' : esc((+r.amount).toFixed(2))}"></div></div>
    <div class="two"><div><label class="f" for="crVen">Store / vendor</label><input id="crVen" value="${esc(r.vendor || '')}" placeholder="e.g. Princess Auto"></div>
      <div><label class="f" for="crGst">GST</label><input id="crGst" type="number" inputmode="decimal" step="0.01" value="${r.gst == null || r.gst === '' ? '' : esc((+r.gst).toFixed(2))}" placeholder="5/105 of the total"></div></div>
    <label class="f" for="crWhat">What was it for?</label><textarea id="crWhat" rows="2" placeholder="e.g. Hydraulic hose and fittings for T-12">${esc(r.what || '')}</textarea>
    <div class="two"><div><label class="f" for="crJob">Job code (if for a job)</label><input id="crJob" list="crJobs" value="${esc(r.job || '')}"><datalist id="crJobs">${codes.map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>
      <div><label class="f" for="crUnit">Unit (if for a truck or machine)</label><input id="crUnit" value="${esc(r.unit || '')}" placeholder="e.g. T-12"></div></div>
    <label class="chk small" style="margin-top:8px"><input type="checkbox" id="crNo" ${r.noRc ? 'checked' : ''}> I don’t have the receipt (lost or never given one)</label>
    <div id="crNoW" style="${r.noRc ? '' : 'display:none'}"><label class="f" for="crWhy">Why there’s no receipt</label><input id="crWhy" value="${esc(r.noRcWhy || '')}"></div>`,
    [{ label: back ? '‹ Back' : 'Cancel', run: d => back ? back() : d.close() }, { label: 'Save', cls: 'primary', run: async d => {
      const v = { card: $('#crCard').value, date: $('#crDate').value, amount: $('#crAmt').value === '' ? '' : r2($('#crAmt').value), vendor: $('#crVen').value.trim(), what: $('#crWhat').value.trim(),
        job: $('#crJob').value.trim(), unit: $('#crUnit').value.trim(), noRc: $('#crNo').checked, noRcWhy: $('#crWhy').value.trim() };
      v.gst = $('#crGst').value === '' ? gstOf(v.amount) : r2($('#crGst').value);
      if (!v.card) return toast('Pick the card', 'bad'); if (!v.date) return toast('Add the date on the receipt', 'bad');
      if (v.amount === '' || !(v.amount > 0)) return toast('Add the total paid', 'bad'); if (!v.vendor) return toast('Add the store or vendor', 'bad'); if (!v.what) return toast('Say what it was for', 'bad');
      if (!imgs && !r.nImg && !v.noRc) return toast('Scan the receipt, or tick “I don’t have the receipt”', 'bad');
      if (v.noRc && !imgs && !r.nImg && !v.noRcWhy) return toast('Say why there’s no receipt', 'bad');
      const c = poCards().find(x => x.id === v.card); v.cardName = cardTxt(c);
      const btn = $$('#dlgF .btn.primary')[0]; if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
      try {
        const id = r.id || nid();
        if (imgs) { for (let i = 0; i < imgs.length; i++) await X.backend.set(`cardrcptimg/${id}~${i + 1}`, { img: imgs[i], rid: id }); v.nImg = imgs.length; if (v.noRc && imgs.length) v.noRc = false; }
        if (r.id) await X.backend.update('cardrcpt/' + id, { ...v, edits: [...(r.edits || []), { by: X.me(), at: Date.now() }] });
        else await X.backend.set('cardrcpt/' + id, { ...v, nImg: v.nImg || 0, by: X.me(), at: Date.now() });
        toast(r.id ? 'Card receipt saved' : `Card receipt saved: ${money(v.amount)} at ${v.vendor}`); d.close(); if (back) back(); else X.draw();
      } catch (e) { toast(errText(e), 'bad'); if (btn) { btn.disabled = false; btn.textContent = 'Save'; } }
    } }]);
  const wire = () => { const s = $('#crSee'); if (s) s.onclick = () => showPages(imgs, 'Receipt'); };
  $('#crScan').onclick = async () => { const got = await scanReceipt({ title: 'Scan the receipt' }); if (got && got.length) { imgs = got; $('#crPics').innerHTML = pics(); wire(); $('#crNo').checked = false; $('#crNoW').style.display = 'none'; } };
  $('#crAmt').oninput = () => { if (!gstEd) $('#crGst').value = $('#crAmt').value === '' ? '' : gstOf($('#crAmt').value).toFixed(2); };
  $('#crGst').oninput = () => { gstEd = $('#crGst').value !== ''; };
  $('#crNo').onchange = e => { $('#crNoW').style.display = e.target.checked ? '' : 'none'; };
  if (!r0 && $('#crAmt').value === '') $('#crGst').value = '';
}
// All the pages of a receipt, one under the other, full width (so a long receipt reads top to bottom).
export function showPages(list, title = 'Receipt') {
  if (!list || !list.length) return toast('No receipt picture', 'bad');
  if (list.length === 1) return openImg(list[0], title);
  const c = document.createElement('canvas'); Promise.all(list.map(src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }))).then(ims => {
    ims = ims.filter(Boolean); const w = Math.max(...ims.map(i => i.width)); c.width = w; c.height = ims.reduce((a, i) => a + i.height * w / i.width, 0);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); let y = 0; ims.forEach(i => { const h = i.height * w / i.width; x.drawImage(i, 0, y, w, h); y += h; });
    openImg(c.toDataURL('image/jpeg', .8), title); });
}

/* ---------- One receipt ---------- */
export async function openCardReceipt(id, back = null) {
  const r = R.list.find(x => x.id === id); if (!r) return toast('That card receipt is gone', 'bad');
  const m = matchOf(r), mine = r.by === X.me(), canEd = (mine || mgr()) && !m;
  X.dialog(`Card receipt · ${money(r.amount)}`, `<div class="kv small">
      <div><b>${esc(r.vendor)}</b> · ${esc(dS(r.date))}</div><div>${esc(r.cardName || '')} · by ${esc(X.pname(r.by))}</div>
      <div>${esc(r.what || '')}</div><div>Total ${money(r.amount)} · GST ${money(r.gst)}${r.job ? ' · Job ' + esc(r.job) : ''}${r.unit ? ' · Unit ' + esc(r.unit) : ''}</div>
      <div>${m ? `<span class="tag green">✓ On the statement: ${esc(m.label)}</span>` : '<span class="tag amber">Not matched to a statement yet</span>'}</div>
      ${r.noRc ? `<div class="banner warn small">No receipt: ${esc(r.noRcWhy || '')}</div>` : ''}</div>
    <div id="crImgs" class="small muted" style="margin-top:8px">${r.nImg ? 'Loading the receipt…' : ''}</div>`,
    [{ label: back ? '‹ Back' : 'Close', run: d => back ? back() : d.close() }, ...(canEd ? [{ label: 'Edit', run: () => cardReceiptForm(r, () => openCardReceipt(id, back)) }] : []),
     ...(canEd ? [{ label: 'Delete', two: 'Tap again to delete', run: async d => { try { for (let i = 1; i <= (r.nImg || 0); i++) await X.backend.del(`cardrcptimg/${r.id}~${i}`).catch(() => {}); await X.backend.del('cardrcpt/' + r.id); toast('Deleted'); d.close(); X.draw(); } catch (e) { toast(errText(e), 'bad'); } } }] : [])]);
  if (r.nImg) { const ims = await crImgs(r), el = $('#crImgs'); if (el) { el.innerHTML = ims.length ? `<div style="max-height:60vh;overflow:auto;border:1px solid var(--line,#ddd);border-radius:8px;background:#fff">${ims.map(s => `<img src="${s}" alt="Receipt" style="display:block;width:100%">`).join('')}</div><button class="btn sm" type="button" id="crBig" style="margin-top:6px">🔍 Open full size</button>` : 'Couldn’t load the receipt.'; const b = $('#crBig'); if (b) b.onclick = () => showPages(ims, `${r.vendor} ${r.date}`); } }
}

/* ---------- Purchasing → Card receipts ---------- */
export function crTab(p) {
  const all = mgr() ? R.list : R.list.filter(r => r.by === X.me()), mons = [...new Set(all.map(r => (r.date || '').slice(0, 7)))].filter(Boolean).sort().reverse();
  const L = all.filter(r => (!R.card || r.card === R.card) && (!R.mon || (r.date || '').startsWith(R.mon)) && (!R.who || r.by === R.who) && (!R.f || (R.f === 'open' ? !matchOf(r) : R.f === 'done' ? !!matchOf(r) : R.f === 'norc' ? r.noRc : true)));
  const mLab = m => new Date(m + '-15T12:00').toLocaleDateString('en-CA', { month: 'long', year: 'numeric' }), tot = L.reduce((a, r) => a + (+r.amount || 0), 0);
  const people = [...new Set(all.map(r => r.by))];
  p.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><h2 style="margin:0">Card receipts</h2>
      <p class="small muted" style="margin:2px 0 0">Things bought on a company card without a PO. ${mgr() ? 'Each one is matched to its charge when the statement is reviewed (Credit cards), and prints behind the statement.' : 'Scan the receipt the same day; the office matches it to your card statement.'}</p></div>
      ${crCanAdd() ? '<button class="btn primary" type="button" id="crNew">🧾 New card receipt</button>' : ''}</div>
    ${!crCanAdd() ? `<div class="banner info small" style="margin-top:8px">${mgr() ? 'Add the company cards first (Credit cards → ⚙️ Settings), and pick each card’s cardholder there.' : 'No company card is set up for you. Ask the office to add you as the cardholder.'}</div>` : ''}
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">
      <select id="crF" style="width:auto">${[['', 'All'], ['open', 'Not on a statement yet'], ['done', 'Matched to a statement'], ['norc', 'No receipt']].map(([v, l]) => `<option value="${v}" ${R.f === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <select id="crM" style="width:auto"><option value="">Every month</option>${mons.map(m => `<option value="${m}" ${R.mon === m ? 'selected' : ''}>${esc(mLab(m))}</option>`).join('')}</select>
      ${poCards().length > 1 ? `<select id="crC" style="width:auto"><option value="">Every card</option>${poCards().map(c => `<option value="${esc(c.id)}" ${R.card === c.id ? 'selected' : ''}>${esc(cardTxt(c))}</option>`).join('')}</select>` : ''}
      ${mgr() && people.length > 1 ? `<select id="crW" style="width:auto"><option value="">Everyone</option>${people.map(id => `<option value="${esc(id)}" ${R.who === id ? 'selected' : ''}>${esc(X.pname(id))}</option>`).join('')}</select>` : ''}</div></div>
  <div class="card" style="padding:0;overflow:auto">${L.length ? `<table class="t"><thead><tr><th>Date</th><th>Vendor</th><th>What for</th><th>Card</th>${mgr() ? '<th>By</th>' : ''}<th class="n">Total</th><th>Receipt</th><th>Statement</th></tr></thead><tbody>
    ${L.map(r => { const m = matchOf(r); return `<tr data-cr="${r.id}" style="cursor:pointer"><td style="white-space:nowrap">${esc(dS(r.date))}</td><td><b>${esc(r.vendor)}</b></td><td class="small">${esc((r.what || '').slice(0, 80))}${r.job ? ` <span class="muted">· ${esc(r.job)}</span>` : ''}${r.unit ? ` <span class="muted">· ${esc(r.unit)}</span>` : ''}</td><td class="small">${esc(r.cardName || '')}</td>${mgr() ? `<td class="small">${esc(X.pname(r.by))}</td>` : ''}<td class="n">${money(r.amount)}</td>
      <td>${r.nImg ? `🧾 ${r.nImg > 1 ? r.nImg + ' pages' : ''}` : '<span class="tag red">None</span>'}</td><td>${m ? `<span class="tag green">✓ ${esc(m.short || m.label)}</span>` : '<span class="tag amber">Not yet</span>'}</td></tr>`; }).join('')}
    <tr><td colspan="${mgr() ? 5 : 4}"><b>${L.length} receipt${L.length > 1 ? 's' : ''}</b></td><td class="n"><b>${money(tot)}</b></td><td colspan="2"></td></tr></tbody></table>` : '<p class="muted" style="padding:12px">No card receipts here yet.</p>'}</div>`;
  const nb = $('#crNew', p); if (nb) nb.onclick = () => cardReceiptForm();
  $('#crF', p).onchange = e => { R.f = e.target.value; X.draw(); }; $('#crM', p).onchange = e => { R.mon = e.target.value; X.draw(); };
  const cc = $('#crC', p); if (cc) cc.onchange = e => { R.card = e.target.value; X.draw(); }; const cw = $('#crW', p); if (cw) cw.onchange = e => { R.who = e.target.value; X.draw(); };
  $$('[data-cr]', p).forEach(t => t.onclick = () => openCardReceipt(t.dataset.cr));
}
