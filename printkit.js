// Shared look for printed reports (logo header, company block, green section bars) — same style as the safety printouts.
import { esc, toast, docWin } from './common.js';

export const PCSS = `body{font:11.5px/1.4 system-ui,Segoe UI,Arial;margin:0;color:#14202b}.pg{padding:24px 30px}
  header{display:flex;gap:16px;align-items:center;border-bottom:3px solid #2f6b3a;padding-bottom:10px;margin-bottom:10px}header img{height:56px}h1{margin:0;font-size:20px}.sub{color:#4a5a68}
  .co{margin-left:auto;text-align:right;font-size:11px;color:#4a5a68}.co b{display:block;font-size:14px;color:#14202b}
  h2{font-size:13px;margin:14px 0 4px;padding:3px 6px;background:#eef3ef;color:#20412a;border-left:4px solid #2f6b3a;break-after:avoid}h3{font-size:12px;margin:10px 0 3px}
  table{width:100%;border-collapse:collapse;margin:4px 0}th{background:#eef3ef;text-align:left;font-weight:700;border-bottom:2px solid #2f6b3a}th,td{padding:4px 6px;border-bottom:1px solid #dde3e8;vertical-align:top}tr{break-inside:avoid}
  td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}.kv{display:grid;grid-template-columns:repeat(2,1fr);gap:2px 18px}.kv div{border-bottom:1px solid #dde3e8;padding:3px 0}.kv span{color:#4a5a68;margin-right:6px}
  .muted{color:#6b7a87}.red{color:#a2410f;font-weight:700}.ok{color:#1d6b2f}.pre{white-space:pre-wrap}.page{break-after:page}.page:last-child{break-after:auto}
  .r{width:24px;text-align:center}.r.on{background:#20412a;color:#fff;font-weight:700}.meta{display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px 16px;margin:4px 0}.line{border-bottom:1px solid #999;height:22px}
  .sig{display:grid;grid-template-columns:1fr 1fr 1fr;gap:20px;margin-top:24px}.cols{columns:2;column-gap:18px}.cols table{break-inside:avoid;margin-bottom:8px}
  .photo{max-width:260px;max-height:200px;border:1px solid #dde3e8;border-radius:6px;object-fit:cover}.docimg{max-width:100%;max-height:420px;border:1px solid #dde3e8;margin:4px 0}
  .bx{display:inline-block;width:15px;height:15px;border:1.5px solid #333;border-radius:2px;text-align:center;line-height:14px;font-size:10px;font-weight:700;vertical-align:middle}.bx.on{background:#20412a;border-color:#20412a;color:#fff}
  .bxh{display:inline-block;width:15px;text-align:center;font-weight:700;font-size:10px}.ckb{display:inline-flex;gap:7px;flex:none}
  .cklegend{display:flex;flex-wrap:wrap;gap:4px 16px;margin:2px 0 8px;font-size:11px}.cklegend .bx{width:13px;height:13px;line-height:12px}
  .ckgrid{display:grid;grid-template-columns:1fr 1fr;gap:10px 22px;align-items:start}.cksec{break-inside:avoid}.ckhead{display:flex;justify-content:space-between;align-items:center;background:#eef3ef;padding:3px 6px;border-bottom:2px solid #2f6b3a}
  .ckrow{display:flex;justify-content:space-between;align-items:center;gap:8px;border-bottom:1px solid #dde3e8;padding:4px 6px;min-height:20px}.wline{display:inline-block;width:150px;border-bottom:1px solid #999;height:12px}
  .ftab{table-layout:auto;width:100%;margin:6px 0 4px}.ftab td{border:0;padding:12px 4px 2px;vertical-align:bottom}.ftab td.fl{font-weight:700;white-space:nowrap;width:1%;padding-right:6px}.ftab td.fv{border-bottom:1px solid #777;width:49%}.ftab td.gap{width:18px;padding:0}
  .pgw{width:100%;border-collapse:collapse;margin:0}.pgw>thead>tr>td,.pgw>tfoot>tr>td,.pgw>tbody>tr>td{padding:0;border:0}.pgw>tbody>tr{break-inside:auto}.pgw .sp{height:0}
  .sumbar{display:grid;grid-template-columns:1.3fr 1fr 1fr 1fr;border:1px solid #c9d3cb;border-radius:4px;margin:8px 0 4px}.sumbar>div{padding:6px 10px;border-left:1px solid #c9d3cb}.sumbar>div:first-child{border-left:0}.sumbar span{display:block;font-size:9.5px;text-transform:uppercase;letter-spacing:.05em;color:#5b6a77}.sumbar b{font-size:14px}
  .pill{display:inline-block;padding:1px 8px;border-radius:9px;font-size:11px;font-weight:700;background:#eef3ef;color:#20412a}.pill.red{background:#fbe3e1;color:#a61b1b}.pill.amber{background:#fdf0d8;color:#8a5300}.pill.blue{background:#e1ecf9;color:#1d4f91}.pill.grey{background:#eceff2;color:#4a5a68}
  .info{display:grid;grid-template-columns:repeat(3,1fr);gap:0 18px;margin:4px 0}.info div{border-bottom:1px solid #dde3e8;padding:3px 0;display:flex;gap:6px}.info span{color:#5b6a77;white-space:nowrap}
  .ckcols{display:grid;gap:0 12px;align-items:start}.ckcols .cksec{margin-bottom:5px}.sumbar span.pill{display:inline-block;margin-top:2px}.ckc .ckrow{padding:0 3px;min-height:0;font-size:9px;line-height:1.2;gap:4px}.ckc .ckhead{padding:2px 4px;font-size:10px}.ckc .bx{width:10px;height:10px;line-height:9px;font-size:7.5px;border-width:1px}.ckc .bxh{width:10px;font-size:8px}.ckc .ckb{gap:3px}.ckc .cklegend{font-size:9.5px;margin:0 0 4px}.ckc .wline{width:90px}.ckc h2{margin-top:8px}
  .pre2{display:grid;grid-template-columns:1fr 1fr;gap:0 18px}.pmk{display:inline-block;width:16px;height:16px;line-height:16px;text-align:center;border-radius:3px;font-weight:700;font-size:10px;border:1px solid #c9d3cb;color:#5b6a77}.pmk.ok{background:#e2f4e8;border-color:#9fd5b2;color:#1f7a43}.pmk.no{background:#a61b1b;border-color:#a61b1b;color:#fff}
  .defbox{border:1px solid #e8b4b0;border-left:5px solid #a61b1b;background:#fdf1f0;border-radius:4px;padding:6px 10px;margin:8px 0}.defbox b{color:#a61b1b}.defbox ul{margin:3px 0 0 18px;padding:0}.defbox p{margin:3px 0 0}
  .kpis{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin:8px 0}.kpi{border:1px solid #c9d3cb;border-radius:4px;padding:6px 8px}.kpi b{display:block;font-size:17px}.kpi span{font-size:10px;color:#5b6a77}.kpi.green{background:#e2f4e8;border-color:#9fd5b2}.kpi.green b{color:#1f7a43}.kpi.amber{background:#fdf0d8;border-color:#f0cf8f}.kpi.amber b{color:#8a5300}.kpi.red{background:#fde4e3;border-color:#e8b4b0}.kpi.red b{color:#a61b1b}.kpi.blue{background:#e1ecf9;border-color:#b5cdec}.kpi.blue b{color:#1d4f91}
  .sigline{display:flex;justify-content:space-between;align-items:flex-end;gap:20px;margin-top:10px}.sigline img{height:46px;display:block;border-bottom:1px solid #777;min-width:220px}.sigline .sigblank{display:block;width:260px;height:40px;border-bottom:1px solid #777}.sigline span{font-size:10px;color:#5b6a77}
  .tight th,.tight td,table.tight th,table.tight td{font-size:9.5px;padding:3px 4px}.foot{margin-top:14px;font-size:10px;color:#6b7a87}@page{size:letter;margin:0}@media print{.pg{padding:0 0.6in}.pgw .sp{height:0.6in}}`;
// A form block at the top of a printout: label + a long line to write on (or the value), two per row, full page width.
export const formTable = (pairs, perRow = 2) => {
  const rows = []; for (let i = 0; i < pairs.length; i += perRow) rows.push(pairs.slice(i, i + perRow));
  return `<table class="ftab"><tbody>${rows.map(r => `<tr>${r.map(([l, v], j) => `${j ? '<td class="gap"></td>' : ''}<td class="fl">${esc(l)}</td><td class="fv">${v == null || v === '' ? '&nbsp;' : v}</td>`).join('')}${r.length < perRow ? '<td class="gap"></td><td class="fl"></td><td></td>' : ''}</tr>`).join('')}</tbody></table>`;
};
// Pages print with no browser margin (that hides the browser's date and web address), so every page needs its own top and bottom
// margin: each section.pg is wrapped in a table whose empty header and footer rows repeat on every printed page. Safe to run twice.
export const PG_WRAP = `<script>document.querySelectorAll('section.pg').forEach(p=>{if(p.firstElementChild&&p.firstElementChild.classList.contains('pgw'))return;p.innerHTML='<table class="pgw"><thead><tr><td><div class="sp"></div></td></tr></thead><tfoot><tr><td><div class="sp"></div></td></tr></tfoot><tbody><tr><td>'+p.innerHTML+'</td></tr></tbody></table>'})<\/script>`;
export const logoURL = () => new URL('logo.png', location.href).href;
export const header = (title, sub, co = {}) => `<header><img src="${logoURL()}" alt=""><div><h1>${esc(title)}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>
  <div class="co"><b>${esc(co.name || 'Heninger Landscaping')}</b>${esc(co.address || '4605 1st Street SE, Calgary, AB')}<br>${esc(co.phone || '403-453-1466')}</div></header>`;
// Opens the report in a new tab and prints it. landscape for wide lists. Pages: wrap each in <section class="pg page">.
// A tab opened straight away from the click (so pop-up blockers allow it) while photos load; pass it to printDoc as win.
export function printWin(msg = 'Getting the report ready…') { const w = docWin(); if (!w) { toast('Allow pop-ups for this page to print', 'bad'); return null; } w.document.write(`<p style="font:16px system-ui;padding:30px">${esc(msg)}</p>`); return w; }
export function printDoc(title, pagesHTML, { landscape = false, win = null } = {}) {
  const w = win || docWin(); if (!w) { toast('Allow pop-ups for this page to print', 'bad'); return null; } if (win) w.document.open();
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${PCSS}@page{size:letter ${landscape ? 'landscape' : 'portrait'};margin:0}</style></head><body>${pagesHTML}
    ${PG_WRAP}<script>window.onload=()=>setTimeout(()=>print(),500)<\/script></body></html>`);
  w.document.close(); return w;
}
