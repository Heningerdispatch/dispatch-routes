// Picking a unit (truck, skid steer…): tap a category to see its units, or search by unit # or name. Remembers the last few units used on this device.
// unitPick(id, value) gives the HTML (a hidden input #id holds the unit #); wirePick(id) makes it work. Used on work orders, inspections, POs and inventory.
import { $, $$, esc, toast } from './common.js';
import { scanCode } from './scan.js';
import { readScan } from './labels.js';
// 📷 Scan for unit QR labels: on in HL Office; hidden in the crew app until the labels are printed and on the units (then set CREW_QR to true).
const CREW_QR = false, QR_SCAN = CREW_QR || /admin\.html/.test(location.pathname);
import { assetList, assetLabel, assetByUnit, CATS } from './assets.js';
export const recentUnits = () => { try { return JSON.parse(localStorage.getItem('hl-recent-units') || '[]'); } catch (e) { return []; } };
export const rememberUnit = u => { try { localStorage.setItem('hl-recent-units', JSON.stringify([u, ...recentUnits().filter(x => x !== u)].slice(0, 6))); } catch (e) {} };
export const unitPick = (id, val) => `<input type="hidden" id="${id}" value="${esc(val || '')}"><div class="upick" data-up="${id}"></div><div class="small muted" id="${id}Lb"></div>`;
export function wirePick(id) {
  const host = $(`[data-up="${id}"]`), inp = $('#' + id); if (!host) return;
  const all = assetList().filter(a => a.active !== false && a.status !== 'Sold / retired').sort((a, b) => String(a.unit).localeCompare(String(b.unit), undefined, { numeric: true }));
  const cats = [...new Set(all.map(a => a.cat || 'Other'))].sort((a, b) => (CATS.indexOf(a) + 1 || 99) - (CATS.indexOf(b) + 1 || 99));
  let cat = '', q = '';
  const lbl = a => [...new Set([assetLabel(a), a.desc].filter(x => x && x !== a.unit))].join(' · ');
  const row = a => `<button type="button" class="uprow" data-upu="${esc(a.unit)}"><b>${esc(a.unit)}</b><span>${esc(lbl(a))}</span>${a.status && a.status !== 'Operational' ? `<small class="tag amber">${esc(a.status)}</small>` : ''}</button>`;
  const paint = () => {
    const a = assetByUnit(inp.value);
    if (a) { host.innerHTML = `<div class="upsel"><div><b>${esc(a.unit)}</b><div class="small">${esc(lbl(a))}</div></div><div class="row" style="gap:6px;flex-wrap:nowrap"><button type="button" class="btn sm" data-upx>Change</button><button type="button" class="btn sm" data-upc aria-label="Clear the unit">✕ Clear</button></div></div>`;
      $('[data-upx]', host).onclick = () => { inp.value = ''; cat = a.cat || ''; inp.dispatchEvent(new Event('input')); paint(); };
      $('[data-upc]', host).onclick = () => { inp.value = ''; cat = ''; q = ''; inp.dispatchEvent(new Event('input')); paint(); }; return; }
    const rec = recentUnits().map(u => all.find(x => x.unit === u)).filter(Boolean), w = q.toLowerCase().split(/\s+/).filter(Boolean);
    const list = w.length ? all.filter(x => w.every(t => [x.unit, assetLabel(x), x.desc, x.cat].join(' ').toLowerCase().includes(t))) : cat ? all.filter(x => (x.cat || 'Other') === cat) : [];
    host.innerHTML = `<div class="row" style="gap:6px;flex-wrap:nowrap">${QR_SCAN ? '<button type="button" class="btn primary" data-upscan style="flex:none;white-space:nowrap">📷 Scan</button>' : ''}<input type="search" class="upq" placeholder="🔍 Unit # or name" value="${esc(q)}" autocomplete="off" style="flex:1;min-width:0"></div>
      ${!w.length && rec.length ? `<div class="small muted" style="margin:8px 0 4px">Used lately on this phone</div><div class="row" style="gap:6px;flex-wrap:wrap">${rec.map(x => `<button type="button" class="btn sm" data-upu="${esc(x.unit)}">${esc(x.unit)}</button>`).join('')}</div>` : ''}
      ${w.length ? '' : `<div class="upcats">${cats.map(c => `<button type="button" class="upcat ${c === cat ? 'on' : ''}" data-uc="${esc(c)}"><b>${esc(c)}</b><small>${all.filter(x => (x.cat || 'Other') === c).length}</small></button>`).join('')}</div>`}
      <div class="uplist">${list.map(row).join('') || (w.length ? '<p class="small muted">No unit matches.</p>' : '')}</div>`;
    const qi = $('.upq', host); qi.oninput = () => { q = qi.value; paint(); const n = $('.upq', host); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
    if (QR_SCAN) $('[data-upscan]', host).onclick = async () => { const c = await scanCode('Scan the unit’s QR label'); if (!c) return; const r = readScan(c), a = assetByUnit(r.u || r.raw);
      if (!a) return toast(r.inv ? 'That’s a bin label, not a unit' : `No unit matches “${r.u || r.raw}”`, 'bad'); if (a.active === false || a.status === 'Sold / retired') return toast(`${a.unit} is retired`, 'bad');
      inp.value = a.unit; q = ''; rememberUnit(a.unit); inp.dispatchEvent(new Event('input')); paint(); };
    $$('[data-uc]', host).forEach(b => b.onclick = () => { cat = cat === b.dataset.uc ? '' : b.dataset.uc; paint(); });
    $$('[data-upu]', host).forEach(b => b.onclick = () => { inp.value = b.dataset.upu; q = ''; rememberUnit(b.dataset.upu); inp.dispatchEvent(new Event('input')); paint(); });
  };
  paint();
}

// A "which kind of equipment" filter for lists (work orders, POs): only categories that have units.
export const assetCats = () => { const cs = [...new Set(assetList().filter(a => a.unit).map(a => a.cat || 'Other'))]; return cs.sort((a, b) => (CATS.indexOf(a) + 1 || 99) - (CATS.indexOf(b) + 1 || 99)); };
export const catOf = unit => { const a = unit && assetByUnit(unit); return a ? a.cat || 'Other' : ''; };
export const catSelect = (id, val) => `<select id="${id}" style="width:auto;max-width:220px" aria-label="Equipment category"><option value="">All equipment</option>${assetCats().map(c => `<option ${c === val ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>`;
