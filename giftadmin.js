// HL Office → Dispatch & Jobs → 🎁 Gift run: see, edit and turn on/off the Christmas gift routes.
// Stored in meta/giftrun only. It never touches dispatch, routes, visits, field tickets or billing.
import { $, $$, esc, toast, errText, twoTap, docWin } from './common.js';
import { GIFT_END, GIFT_DEFAULT, GIFT_SHOP, giftBestOrder, giftInsert, giftEst, giftBoxes } from './giftdata.js';

let CX = null, DOC = null, OPEN = null, DONE = {};
const clone = x => JSON.parse(JSON.stringify(x));
const nid = () => Math.random().toString(36).slice(2, 9);
const enc = encodeURIComponent;
const cur = () => clone(DOC || GIFT_DEFAULT);
const isJody = () => CX && CX.me() === 'jody';
const doneMap = rid => Object.fromEntries(Object.entries(DONE).filter(([k, v]) => v && k.split('~')[0] === rid).map(([k, v]) => [k.split('~')[1], v]));
const tm = t => new Date(t).toLocaleString('en-CA', { timeZone: 'America/Regina', weekday: 'short', hour: 'numeric', minute: '2-digit' });
const hm = m => `${Math.floor(m / 60)} hr${m % 60 ? ' ' + (m % 60) + ' min' : ''}`;

// Archived (after Christmas): crews and the dashboard don't see it; it moves to Reports Centre with a printable delivery report.
export const giftArchived = () => !!(DOC && DOC.archived);
export const giftYear = () => new Date((DOC && DOC.archivedAt) || Date.now()).getFullYear();
function giftReport() {
  const doc = cur(), ppl = (CX.people() || []), pn = id => (ppl.find(p => p.id === id) || {}).name || id || '';
  const w = docWin('Gift run report'); if (!w) return toast('Allow pop-ups for this page to print', 'bad');
  const logo = new URL('logo.png', location.href).href, when = t => new Date(t).toLocaleString('en-CA', { timeZone: 'America/Regina', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const all = (doc.routes || []).flatMap(r => (r.stops || []).map(s => ({ r, s, d: doneMap(r.id)[s.id] })));
  const nD = all.filter(x => x.d).length, boxes = all.reduce((a, x) => a + (+x.s.b || 1), 0);
  w.document.open(); w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Christmas gift run ${giftYear()}</title><style>
    @page { size: letter portrait; margin: 0.5in } body { font: 11px/1.4 "Segoe UI", Arial, sans-serif; color: #1a1a1a; margin: 0 } * { -webkit-print-color-adjust: exact; print-color-adjust: exact }
    header { display: flex; align-items: center; gap: 14px; border-bottom: 2.5px solid #1f3b2d; padding-bottom: 8px; margin-bottom: 10px } header img { height: 46px } h1 { font-size: 18px; margin: 0 } h2 { font-size: 13px; margin: 14px 0 4px; color: #1f3b2d }
    table { width: 100%; border-collapse: collapse } th, td { text-align: left; padding: 4px 6px; border-bottom: 1px solid #ddd; vertical-align: top } th { font-size: 10px; text-transform: uppercase; color: #555 } .no { color: #b42318; font-weight: 700 } .ok { color: #1e7b45; font-weight: 700 }
  </style></head><body><header><img src="${logo}" alt=""><div><h1>Christmas gift run ${giftYear()}</h1><div>Heninger Landscaping · ${all.length} stops · ${boxes} boxes · ${nD} delivered${all.length - nD ? ` · <span class="no">${all.length - nD} not ticked</span>` : ''}</div></div></header>
  ${(doc.routes || []).map(r => `<h2>${esc(r.name)}${(r.crew || []).length ? ' · driven by ' + esc(r.crew.map(pn).join(', ')) : ''}</h2><table><thead><tr><th>#</th><th>Customer</th><th>Address</th><th>For</th><th>Boxes</th><th>Delivered</th></tr></thead><tbody>
    ${(r.stops || []).map((s, i) => { const d = doneMap(r.id)[s.id]; return `<tr><td>${i + 1}</td><td><b>${esc(s.n)}</b>${s.note ? `<div>${esc(s.note)}</div>` : ''}</td><td>${esc(s.a)}</td><td>${esc((s.r || []).join(', '))}</td><td>${+s.b || 1}</td><td>${d ? `<span class="ok">✓</span> ${esc(when(d.at))}${d.by ? ' · ' + esc(pn(d.by)) : ''}` : '<span class="no">Not ticked</span>'}</td></tr>`; }).join('')}</tbody></table>`).join('')}
  <script>window.onload=()=>setTimeout(()=>print(),300)<\/script></body></html>`); w.document.close();
}
export function startGift(ctx) {
  CX = ctx;
  const u1 = ctx.backend.watch('meta/giftrun', d => { DOC = d || null; if (['gift', 'dash'].includes(CX.view())) CX.draw(); }, () => {});
  const u2 = ctx.backend.watch('meta/giftdone', d => { DONE = d || {}; if (['gift', 'dash'].includes(CX.view())) CX.draw(); }, () => {});
  return () => { try { u1(); u2(); } catch (e) {} };
}
async function save(doc, msg) {
  if (!isJody()) { toast('Only Jody can change the gift run', 'bad'); return; }
  try { const rec = { routes: doc.routes, updBy: CX.me(), updAt: Date.now() }; await CX.backend.set('meta/giftrun', rec); DOC = rec; if (msg) toast(msg); CX.draw(); }
  catch (e) { toast(errText(e), 'bad'); }
}
function legs(stops) {
  const out = [], n = 9;   // Google Maps takes up to 9 stops between the start and the end
  for (let i = 0; i < stops.length; i += n) {
    const g = stops.slice(i, i + n), o = i ? stops[i - 1].a : GIFT_SHOP.a, last = i + n >= stops.length, pts = last ? [...g.map(s => s.a), GIFT_SHOP.a] : g.map(s => s.a), dest = pts.pop();
    out.push(`<a class="btn sm" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=${enc(o)}&destination=${enc(dest)}${pts.length ? '&waypoints=' + enc(pts.join('|')) : ''}">🧭 ${Math.min(i + n, stops.length) > i + 1 ? `Stops ${i + 1}–${Math.min(i + n, stops.length)}` : `Stop ${i + 1}`}${last ? ' + back to shop' : ''}</a>`);
  }
  return out.join(' ');
}

export function giftTab(el) {
  const doc = cur(), R = doc.routes || [], ppl = (CX.people() || []).filter(p => p.active !== false);
  const pn = id => (ppl.find(p => p.id === id) || {}).name || id;
  el.innerHTML = `${giftArchived() ? `<div class="banner" style="margin-bottom:10px">📦 <b>Archived</b> on ${esc(new Date(DOC.archivedAt).toLocaleDateString('en-CA', { month: 'long', day: 'numeric', year: 'numeric' }))}. Crews and the dashboard don’t see it. It’s kept here in Reports Centre for next year.
      <div class="row" style="gap:6px;margin-top:6px"><button class="btn sm primary" type="button" id="grRep">🖨 Delivery report</button>${isJody() ? '<button class="btn sm" type="button" id="grUn">↩ Bring it back (unarchive)</button>' : ''}</div></div>` : `<div class="row" style="justify-content:flex-end;gap:6px;margin-bottom:6px"><button class="btn sm" type="button" id="grRep">🖨 Delivery report</button>${isJody() ? '<button class="btn sm" type="button" id="grArc">📦 Archive (after Christmas)</button>' : ''}</div>`}<div class="card"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap">
      <div><h2 style="margin:0">🎁 Christmas gift run</h2><div class="small muted">Starts and ends at the shop. Crews only see routes that are <b>on</b>, and only the ones they’re assigned to (no one assigned = everyone). Nothing here touches dispatch, routes, field tickets or billing.</div></div>
      <div class="row" style="gap:6px"><a class="btn" href="./giftrun.html" target="_blank" rel="noopener">👀 Crew view</a><button class="btn" type="button" id="grAdd">+ Route</button></div></div></div>
    ${R.map((r, ri) => { const e = giftEst(r.stops || []), open = OPEN === r.id || R.length <= 2, dm = doneMap(r.id), dn = (r.stops || []).filter(s => dm[s.id]).length, last = Math.max(0, ...(r.stops || []).map(s => (dm[s.id] || {}).at || 0));
      return `<div class="card grcard ${r.on ? '' : 'off'}"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center">
        <div class="row" style="gap:8px;align-items:center;flex:1;min-width:260px"><label class="grsw"><input type="checkbox" data-gon="${ri}" ${r.on ? 'checked' : ''}><span>${r.on ? 'On' : 'Off'}</span></label>
          <input data-gname="${ri}" value="${esc(r.name)}" style="flex:1;font-weight:700"></div>
        <div class="small">${(r.stops || []).length} stops · <b>${giftBoxes(r.stops || [])} boxes</b> · about ${hm(e.min)} · ~${e.km} km</div></div>
      <div class="grprog"><span class="grbar"><i style="width:${(r.stops || []).length ? dn / r.stops.length * 100 : 0}%"></i></span><span class="small"><b>${dn} of ${(r.stops || []).length} delivered</b>${last ? ` · last one ${tm(last)}` : ''}${dn ? ` <button class="link small" type="button" data-gclr="${esc(r.id)}">Clear ticks</button>` : ''}</span></div>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin:8px 0;align-items:center"><span class="small"><b>Driver:</b> ${(r.crew || []).length ? esc(r.crew.map(pn).join(', ')) : '<span class="muted">anyone</span>'}</span>
        <button class="btn sm" type="button" data-gcrew="${ri}">Assign</button><button class="btn sm" type="button" data-gbest="${ri}">⚡ Best order</button><button class="btn sm" type="button" data-gnew="${ri}">+ Add stop</button>
        ${R.length > 1 ? `<button class="btn sm danger" type="button" data-gdel="${ri}">Delete route</button>` : ''}</div>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:6px">${legs(r.stops || [])}</div>
      ${open ? `<div class="tscroll"><table class="t grt"><thead><tr><th>#</th><th>Stop</th><th class="n">Boxes</th><th></th></tr></thead><tbody>
        <tr class="grshop"><td>🏁</td><td><b>Shop</b> <span class="small muted">${esc(GIFT_SHOP.a)}</span></td><td></td><td></td></tr>
        ${(r.stops || []).map((s, i) => `<tr class="${dm[s.id] ? 'grdone' : ''}"><td><b>${dm[s.id] ? '✅' : i + 1}</b></td><td><b>${esc(s.n)}</b>${s.lat == null ? ' <span class="tag amber">no map point</span>' : ''}<div class="small muted">${esc(s.a)}</div>${(s.r || []).length ? `<div class="small">Attn: ${esc(s.r.join(', '))}</div>` : ''}${s.note ? `<div class="small">📝 ${esc(s.note)}</div>` : ''}${dm[s.id] ? `<div class="small grok">✓ Delivered ${tm(dm[s.id].at)}${dm[s.id].by && dm[s.id].by !== 'office' ? ' · ' + esc(pn(dm[s.id].by)) : ''}</div>` : ''}</td>
          <td class="n"><b class="${(+s.b || 1) > 1 ? 'grmany' : ''}">${+s.b || 1}</b></td>
          <td class="grbtns"><a class="btn sm" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${enc(s.a)}" title="Directions">🧭</a>
            <button class="btn sm" type="button" data-gup="${ri}.${i}" ${i ? '' : 'disabled'} title="Move up">↑</button><button class="btn sm" type="button" data-gdn="${ri}.${i}" ${i < r.stops.length - 1 ? '' : 'disabled'} title="Move down">↓</button>
            <button class="btn sm" type="button" data-ged="${ri}.${i}">Edit</button>
            ${R.length > 1 ? `<select data-gmv="${ri}.${i}" title="Move to another route"><option value="">Move to…</option>${R.map((x, k) => k === ri ? '' : `<option value="${k}">${esc(x.name.split(' · ')[0])}</option>`).join('')}</select>` : ''}
            <button class="btn sm danger" type="button" data-grm="${ri}.${i}" title="Remove">✕</button></td></tr>`).join('')}
        <tr class="grshop"><td>🏁</td><td><b>Back to the shop</b></td><td></td><td></td></tr></tbody></table></div>`
        : `<button class="link" type="button" data-gopen="${esc(r.id)}">Show the ${(r.stops || []).length} stops</button>`}</div>`; }).join('')}
    ${DOC ? `<p class="small muted">Last change ${esc(new Date(DOC.updAt || 0).toLocaleString('en-CA', { timeZone: 'America/Regina' }))}. <button class="link small" type="button" id="grReset">Reset to the original list</button></p>` : ''}`;

  if (!isJody()) {
    $$('[data-gon],[data-gname]', el).forEach(x => { x.disabled = true; });
    $$('#grAdd,#grReset,[data-gup],[data-gdn],[data-ged],[data-gmv],[data-grm],[data-gbest],[data-gnew],[data-gcrew],[data-gdel],[data-gclr]', el).forEach(x => x.remove());
    const h = $('.card .small.muted', el); if (h) h.insertAdjacentHTML('beforeend', ' <b>View only: only Jody can change or turn off the gift run.</b>');
    return;
  }
  const ix = v => v.split('.').map(Number);
  const edit = (fn, msg) => { const d = cur(); fn(d); save(d, msg); };
  { const b = $('#grRep', el); if (b) b.onclick = giftReport; }
  { const b = $('#grUn', el); if (b) b.onclick = async () => { try { await CX.backend.set('meta/giftrun', { archived: false, updBy: CX.me(), updAt: Date.now() }); toast('Back in Dispatch & Jobs. Switch the routes on when you’re ready.'); } catch (e) { toast(errText(e), 'bad'); } }; }
  { const b = $('#grArc', el); if (b) twoTap(b, 'Tap again: routes off, moves to Reports', async () => { try { await CX.backend.set('meta/giftrun', { routes: cur().routes.map(r => ({ ...r, on: false })), archived: true, archivedAt: Date.now(), archivedBy: CX.me(), updBy: CX.me(), updAt: Date.now() }); toast('Archived: it’s in Reports Centre now'); } catch (e) { toast(errText(e), 'bad'); } }); }
  $$('[data-gon]', el).forEach(c => c.onchange = () => edit(d => { d.routes[+c.dataset.gon].on = c.checked; }, `${R[+c.dataset.gon].name.split(' · ')[0]} turned ${c.checked ? 'on' : 'off'}`));
  $$('[data-gname]', el).forEach(i => i.onchange = () => { const v = i.value.trim(); if (v) edit(d => { d.routes[+i.dataset.gname].name = v; }); });
  $$('[data-gup],[data-gdn]', el).forEach(b => b.onclick = () => { const up = !!b.dataset.gup, [ri, i] = ix(b.dataset.gup || b.dataset.gdn), j = up ? i - 1 : i + 1;
    edit(d => { const s = d.routes[ri].stops; [s[i], s[j]] = [s[j], s[i]]; }); });
  $$('[data-gmv]', el).forEach(sel => sel.onchange = () => { if (sel.value === '') return; const [ri, i] = ix(sel.dataset.gmv), to = +sel.value;
    edit(d => { const [s] = d.routes[ri].stops.splice(i, 1); d.routes[to].stops = giftInsert(d.routes[to].stops, s); }, `Moved to ${R[to].name.split(' · ')[0]} and put in the best spot`); });
  $$('[data-grm]', el).forEach(b => twoTap(b, 'Tap again', () => { const [ri, i] = ix(b.dataset.grm); edit(d => { d.routes[ri].stops.splice(i, 1); }, 'Stop removed'); }));
  $$('[data-gbest]', el).forEach(b => b.onclick = () => edit(d => { const r = d.routes[+b.dataset.gbest]; r.stops = giftBestOrder(r.stops || []); }, 'Put in the best driving order from the shop'));
  $$('[data-ged]', el).forEach(b => b.onclick = () => { const [ri, i] = ix(b.dataset.ged); stopForm(ri, i); });
  $$('[data-gnew]', el).forEach(b => b.onclick = () => stopForm(+b.dataset.gnew, -1));
  $$('[data-gcrew]', el).forEach(b => b.onclick = () => crewForm(+b.dataset.gcrew));
  $$('[data-gclr]', el).forEach(b => twoTap(b, 'Tap again to clear', async () => { try { await CX.backend.set('meta/giftdone', Object.fromEntries(Object.entries(DONE).filter(([k]) => k.split('~')[0] !== b.dataset.gclr))); toast('Ticks cleared'); } catch (e) { toast(errText(e), 'bad'); } }));
  $$('[data-gopen]', el).forEach(b => b.onclick = () => { OPEN = b.dataset.gopen; CX.draw(); });
  $$('[data-gdel]', el).forEach(b => twoTap(b, 'Tap again to delete this route', () => edit(d => { d.routes.splice(+b.dataset.gdel, 1); }, 'Route deleted')));
  $('#grAdd').onclick = () => edit(d => { d.routes.push({ id: 'r' + nid(), name: `Route ${d.routes.length + 1}`, on: false, crew: [], stops: [] }); }, 'Route added (off until you turn it on)');
  if ($('#grReset')) twoTap($('#grReset'), 'Tap again: put back the original 2 routes', () => save(clone(GIFT_DEFAULT), 'Back to the original list'));
}

function stopForm(ri, i) {
  const d = cur(), r = d.routes[ri], s = i >= 0 ? r.stops[i] : { n: '', a: '', r: [], b: 1, note: '' };
  const sites = Object.values(CX.sites() || {}).filter(x => x.lat != null && x.lon != null).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  CX.dialog(i >= 0 ? 'Edit stop' : `Add a stop to ${r.name.split(' · ')[0]}`, `
    ${sites.length ? `<label class="f">Fill in from the Address Book <span class="small muted">· gives it a map point for Best order</span></label><select id="gsSite"><option value="">–</option>${sites.map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select>` : ''}
    <label class="f">Name</label><input id="gsN" value="${esc(s.n)}" placeholder="e.g. Earls Barlow">
    <label class="f">Address</label><input id="gsA" value="${esc(s.a)}" placeholder="Street, Calgary, AB">
    <label class="f">Attention <span class="small muted">· names, separated by commas</span></label><input id="gsR" value="${esc((s.r || []).join(', '))}">
    <div class="two"><div><label class="f">Boxes</label><input id="gsB" inputmode="numeric" value="${+s.b || 1}"></div><div><label class="f">Note for the driver</label><input id="gsNo" value="${esc(s.note || '')}" placeholder="e.g. Back door, ask for Mike"></div></div>
    <p class="small muted">${s.lat != null ? 'This stop has a map point.' : 'No map point yet: pick it from the Address Book, or it stays where you put it when you use Best order. Directions still work from the address.'}</p>`,
    [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: dlg => {
      const n = $('#gsN').value.trim(), a = $('#gsA').value.trim(); if (!n || !a) { toast('Add a name and an address', 'bad'); return; }
      const site = $('#gsSite') && $('#gsSite').value ? CX.sites()[$('#gsSite').value] : null;
      const ns = { ...s, id: s.id || 's' + nid(), n, a, r: $('#gsR').value.split(',').map(x => x.trim()).filter(Boolean), b: Math.max(1, parseInt($('#gsB').value, 10) || 1), note: $('#gsNo').value.trim() };
      if (site) { ns.lat = site.lat; ns.lon = site.lon; } else if (a !== s.a) { delete ns.lat; delete ns.lon; }
      const d2 = cur(); if (i >= 0) d2.routes[ri].stops[i] = ns; else d2.routes[ri].stops = giftInsert(d2.routes[ri].stops, ns);
      dlg.close(); save(d2, i >= 0 ? 'Stop saved' : 'Stop added');
    } }]);
  if ($('#gsSite')) $('#gsSite').onchange = e => { const x = CX.sites()[e.target.value]; if (!x) return; $('#gsN').value = x.name || ''; const ad = (Array.isArray(x.addresses) ? x.addresses[0] : String(x.addresses || '').split('\n')[0]) || ''; if (ad) $('#gsA').value = /calgary|ab\b/i.test(ad) ? ad : ad + ', Calgary, AB'; };
}
function crewForm(ri) {
  const d = cur(), r = d.routes[ri], ppl = (CX.people() || []).filter(p => p.active !== false).sort((a, b) => a.name.localeCompare(b.name)), on = new Set(r.crew || []);
  CX.dialog(`Who drives ${r.name.split(' · ')[0]}?`, `<p class="small muted" style="margin-top:0">Only these people see this route in the crew app. Leave everyone unticked and anyone can see it.</p>
    <div class="pripl">${ppl.map(p => `<label class="chk"><input type="checkbox" data-gc="${esc(p.id)}" ${on.has(p.id) ? 'checked' : ''} style="width:auto"> ${esc(p.name)}</label>`).join('')}</div>`,
    [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: dlg => { dlg.close(); const d2 = cur(); d2.routes[ri].crew = $$('[data-gc]').filter(c => c.checked).map(c => c.dataset.gc); save(d2, 'Driver saved'); } }]);
}

// Live dashboard card: each gift route that's on, who's driving and how far along. Everyone sees it; only Jody changes it (Gift run tab).
export function giftDashHTML() {
  if (!CX || Date.now() >= GIFT_END) return '';
  const R = (cur().routes || []).filter(r => r.on && (r.stops || []).length); if (!R.length) return '';
  const ppl = CX.people() || [], pn = id => ((ppl.find(p => p.id === id) || {}).name || id).split(' ')[0];
  return `<div class="card gdash"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0">🎁 Christmas gift run</h3><button class="btn sm" type="button" id="gdGo">Open gift run</button></div>
    ${R.map(r => { const dm = doneMap(r.id), n = r.stops.length, dn = r.stops.filter(s => dm[s.id]).length, next = r.stops.find(s => !dm[s.id]), last = Math.max(0, ...r.stops.map(s => (dm[s.id] || {}).at || 0));
      return `<div class="gdrow"><div class="gdname"><b>${esc(r.name.split(' · ')[0])}</b> <span class="small muted">${esc(r.name.split(' · ')[1] || '')}${(r.crew || []).length ? ' · 👤 ' + esc(r.crew.map(pn).join(', ')) : ''}</span></div>
        <span class="grbar"><i style="width:${dn / n * 100}%"></i></span><span class="small"><b>${dn === n ? '✅ All delivered' : `${dn} of ${n} delivered`}</b>${last ? ` · last ${tm(last)}` : ''}${next && dn ? ` · next: ${esc(next.n)}` : ''}</span></div>`; }).join('')}</div>`;
}
