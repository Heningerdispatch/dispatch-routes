// Sales & Invoicing → Estimates: landscape construction estimating, from takeoff to quote to job.
//
// How a price is built (the way an estimator does it): each line is a quantity × an assembly. An assembly says, per unit, the labour hours by
// trade, the equipment hours, the materials (with waste) and any sub-contract cost. Labour and equipment hours are priced from the rate sheet
// (equipment from the Alberta guide rates), materials at cost, then each section's work type adds its markup. The quote can show line items
// with prices, sections with subtotals, or one price with the scope written out: picked for each quote.
//
//   estimates/_settings (office only, so crews never see rates or markups) = { labour: [{ id, name, rate }], crews: [{ id, name, labour: [{ r, n }], equip: [ids] }], equip: [{ id, name, rate, src }],
//                       mats: [{ id, name, unit, cost, waste }], mk: { workType: % }, asm: [assembly], seq, saved, terms, incl, excl }
//   assembly = { id, name, unit, wt, lab: [{ r, h }], eq: [{ r, h }], mat: [{ r, q }], sub, note }
//   estimates/{id} = { no, title, client, siteId, addr, jobCode, status, date, valid, layout, cont, sections: [{ id, name, wt, opt, items: [item] }],
//                       takeoffs: [{ id, name, kind, val, unit, src, geo, pdf }], plans: [{ fileId, parts, name }], incl, excl, terms, notes,
//                       rates (snapshot when sent), job, by, at, log }
//   item = { id, desc, qty, unit, take, asm, lab, eq, mat, sub, wt, note }   (lab/eq/mat/sub are per unit, copied from the assembly so later
//          changes to the library don't change an old estimate; the rates are live until the quote is sent, then frozen)
import { $, $$, esc, toast, errText, twoTap, slug, docWin } from './common.js';
import { dupHints } from './dupcheck.js';
import { clientNames, clientSitesNear, nextJobCode } from './contracts.js';
import { putFile, fileURL } from './filestore.js';
import { header, printDoc } from './printkit.js';

let X = null;
const E = { list: [], cfg: null, sel: null, f: 'open', q: '' };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dLong = k => k ? new Date(k + 'T12:00').toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round((n || 0) * 100) / 100).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (n, d = 2) => (Math.round((+n || 0) * 10 ** d) / 10 ** d).toLocaleString('en-CA', { maximumFractionDigits: d });
const nid = () => Math.random().toString(36).slice(2, 9);
const r2 = n => Math.round(n * 100) / 100;

export const WORK = ['Site prep & demolition', 'Grading, topsoil & sod', 'Hardscape', 'Softscape & planting', 'Irrigation', 'Fencing', 'Concrete repairs', 'Brush & junk clean-up', 'Sub-contracted', 'General'];
export const EST_ST = ['Draft', 'Sent', 'Won', 'Lost'];
const UNITS = ['m²', 'm', 'm³', 'tonne', 'each', 'hr', 'load', 'lump sum', 'bag', 'kg', 'zone'];
const LAYOUT = { lines: 'Line items with prices', sections: 'Sections with subtotals', lump: 'One price with the scope written out' };

/* ---------- Starting rate sheet and assemblies: sample numbers to replace with yours ---------- */
const L_ = (id, name, rate) => ({ id, name, rate }), Q = (id, name, rate, src = '') => ({ id, name, rate, src }), M_ = (id, name, unit, cost, waste = 0) => ({ id, name, unit, cost, waste });
const DEF = {
  labour: [L_('lab', 'Labourer', 45), L_('land', 'Landscaper (skilled)', 55), L_('op', 'Equipment operator', 65), L_('fore', 'Foreman', 75), L_('irr', 'Irrigation technician', 70), L_('conc', 'Concrete finisher', 70)],
  equip: [Q('skid', 'Skid steer', 85), Q('ctl', 'Compact track loader', 95), Q('mex', 'Mini excavator (3–5 t)', 90), Q('ex20', 'Excavator (20 t)', 160), Q('whl', 'Wheel loader', 140), Q('tan', 'Tandem dump truck', 120), Q('ton', '1-ton dump truck', 65),
    Q('plate', 'Plate compactor', 25), Q('jack', 'Jumping jack', 30), Q('sodc', 'Sod cutter', 35), Q('trench', 'Trencher', 45), Q('rake', 'Tractor with landscape rake', 75), Q('chip', 'Brush chipper', 60), Q('saw', 'Concrete / block saw', 30), Q('mix', 'Concrete mixer', 20), Q('auger', 'Post auger', 35)],
  mats: [M_('sod', 'Sod', 'm²', 5.5, 5), M_('top', 'Topsoil (screened)', 'm³', 45, 10), M_('gmix', 'Garden mix', 'm³', 55, 10), M_('seed', 'Grass seed', 'kg', 6, 5), M_('crush', '20 mm road crush', 'tonne', 32, 10), M_('sand', 'Bedding sand', 'tonne', 40, 10),
    M_('pav', 'Pavers', 'm²', 55, 5), M_('poly', 'Polymeric sand', 'bag', 45), M_('block', 'Retaining wall block', 'm²', 120, 3), M_('drain', 'Drain rock', 'tonne', 45, 10), M_('geo', 'Geotextile', 'm²', 2.5, 10), M_('fab', 'Landscape fabric', 'm²', 1.2, 10),
    M_('mulch', 'Bark mulch', 'm³', 60, 5), M_('rock', 'Decorative rock', 'tonne', 90, 5), M_('conc', 'Ready-mix concrete', 'm³', 260, 8), M_('form', 'Forms & rebar', 'm', 3), M_('tree', 'Deciduous tree, 50 mm cal.', 'each', 350), M_('spruce', 'Spruce, 2 m', 'each', 300),
    M_('shrub', 'Shrub, #5 pot', 'each', 45), M_('peren', 'Perennial, #1 pot', 'each', 15), M_('stake', 'Tree stake kit', 'each', 25), M_('edge', 'Landscape edging', 'm', 8, 5), M_('irrp', 'Irrigation parts (per zone)', 'zone', 450), M_('fence', 'Fence materials', 'm', 70, 3),
    M_('dump', 'Dump fee, mixed waste', 'tonne', 120), M_('dumpc', 'Dump fee, clean fill / sod', 'tonne', 35)],
  mk: { 'Site prep & demolition': 25, 'Grading, topsoil & sod': 25, 'Hardscape': 30, 'Softscape & planting': 30, 'Irrigation': 30, 'Fencing': 25, 'Concrete repairs': 30, 'Brush & junk clean-up': 25, 'Sub-contracted': 10, 'General': 25 },
  crews: [{ id: 'c3', name: '3-person crew with truck', labour: [{ r: 'fore', n: 1 }, { r: 'land', n: 1 }, { r: 'lab', n: 1 }], equip: ['ton'] }],
  terms: '50% deposit to book the work, balance on completion. Prices are before GST.',
  incl: 'Locates (Utility Safety Partners) before any digging\nSite clean-up at the end of each day\nRemoval of our waste',
  excl: 'Permits and engineering unless listed\nUnknown buried objects, rock or poor soil\nRepairs to private underground lines not located\nWatering after the first week',
};
export const EST_DEF = DEF;   // the starting rate sheet (test samples use it)
// Per unit. Hours are what an average crew takes; tune them to yours once a few jobs are done.
const A = (id, name, unit, wt, lab, eq, mat, sub = 0, note = '') => ({ id, name, unit, wt, lab: lab.map(([r, h]) => ({ r, h })), eq: eq.map(([r, h]) => ({ r, h })), mat: mat.map(([r, q]) => ({ r, q })), sub, note });
DEF.asm = [
  A('mob', 'Mobilization (equipment in and out)', 'each', 'General', [['op', 2]], [['tan', 2]], []),
  A('strip', 'Strip existing sod / topsoil, 100 mm, haul away', 'm²', 'Site prep & demolition', [['op', .006], ['lab', .006]], [['skid', .006], ['tan', .004]], [['dumpc', .16]]),
  A('exc', 'Excavate and haul away', 'm³', 'Site prep & demolition', [['op', .08], ['lab', .04]], [['mex', .08], ['tan', .06]], [['dumpc', 1.6]]),
  A('demo', 'Remove concrete / pavers, haul away', 'm²', 'Site prep & demolition', [['op', .05], ['lab', .15]], [['skid', .05], ['saw', .02], ['tan', .03]], [['dump', .25]]),
  A('grade', 'Rough grade', 'm²', 'Grading, topsoil & sod', [['op', .004], ['lab', .002]], [['skid', .004]], []),
  A('top100', 'Topsoil, supply and spread 100 mm', 'm²', 'Grading, topsoil & sod', [['op', .005], ['lab', .01]], [['skid', .005]], [['top', .1]]),
  A('fgrade', 'Fine grade and rake', 'm²', 'Grading, topsoil & sod', [['lab', .012]], [['rake', .002]], []),
  A('sod', 'Sod, supply and lay, roll', 'm²', 'Grading, topsoil & sod', [['land', .012], ['lab', .012]], [], [['sod', 1]]),
  A('seed', 'Seed, supply and rake in', 'm²', 'Grading, topsoil & sod', [['lab', .006]], [], [['seed', .04]]),
  A('pav', 'Paver patio / walk: excavate 250 mm, geotextile, 200 mm base, sand, pavers, polymeric sand', 'm²', 'Hardscape', [['land', .45], ['lab', .45], ['op', .06]], [['skid', .06], ['plate', .08], ['saw', .03], ['tan', .03]], [['geo', 1], ['crush', .44], ['sand', .06], ['pav', 1], ['poly', .1], ['dumpc', .4]]),
  A('wall', 'Block retaining wall (up to 1 m): base, drain rock, fabric, block', 'm²', 'Hardscape', [['land', .9], ['lab', .9], ['op', .15]], [['mex', .15], ['plate', .1], ['saw', .05]], [['block', 1], ['crush', .3], ['drain', .5], ['geo', 1.5]], 0, 'Walls over 1 m need an engineer'),
  A('edge', 'Edging, supply and install', 'm', 'Hardscape', [['land', .08]], [], [['edge', 1]]),
  A('bed', 'Planting bed: fabric and 75 mm bark mulch', 'm²', 'Softscape & planting', [['lab', .08]], [], [['fab', 1], ['mulch', .075]]),
  A('rock', 'Decorative rock bed: fabric and 75 mm rock', 'm²', 'Softscape & planting', [['lab', .08], ['op', .01]], [['skid', .01]], [['fab', 1], ['rock', .12]]),
  A('tree', 'Deciduous tree 50 mm cal., plant, stake, mulch ring', 'each', 'Softscape & planting', [['land', 1], ['lab', 1]], [['skid', .25]], [['tree', 1], ['stake', 1], ['gmix', .2], ['mulch', .05]]),
  A('spruce', 'Spruce 2 m, plant, stake, mulch ring', 'each', 'Softscape & planting', [['land', 1], ['lab', 1]], [['skid', .25]], [['spruce', 1], ['stake', 1], ['gmix', .2], ['mulch', .05]]),
  A('shrub', 'Shrub #5, plant', 'each', 'Softscape & planting', [['land', .3]], [], [['shrub', 1], ['gmix', .02]]),
  A('peren', 'Perennial #1, plant', 'each', 'Softscape & planting', [['land', .12]], [], [['peren', 1]]),
  A('irr', 'Irrigation zone: trench, pipe, heads, connect', 'zone', 'Irrigation', [['irr', 6], ['lab', 4]], [['trench', 2]], [['irrp', 1]]),
  A('fence', 'Wood fence 1.8 m: posts in concrete, rails, boards', 'm', 'Fencing', [['land', .7], ['lab', .7]], [['auger', .1]], [['fence', 1], ['conc', .03]]),
  A('curb', 'Concrete curb repair: saw, remove, form, pour, finish', 'm', 'Concrete repairs', [['conc', .8], ['lab', .8]], [['saw', .1], ['mix', .2], ['ton', .1]], [['conc', .06], ['form', 1], ['dump', .1]]),
  A('pad', 'Concrete pad / sidewalk patch, 100 mm, with base', 'm²', 'Concrete repairs', [['conc', .6], ['lab', .6]], [['plate', .05], ['mix', .1]], [['conc', .11], ['crush', .2], ['form', 1]]),
  A('brush', 'Brush clearing and chipping', 'm²', 'Brush & junk clean-up', [['lab', .03], ['op', .005]], [['chip', .01], ['skid', .005]], []),
  A('junk', 'Junk clean-up: load, haul and dump (per load)', 'load', 'Brush & junk clean-up', [['lab', 2], ['op', 1]], [['tan', 1.5]], [['dump', 3]]),
];

// The customer page lists their estimates (open, won and lost) and opens one here.
// Job P&L: labour is costed at the rate sheet's average labour rate (no one's pay is used).
export const labourRateAvg = () => { const L = cfg().labour || []; return L.length ? Math.round(L.reduce((a, x) => a + (+x.rate || 0), 0) / L.length * 100) / 100 : 55; };
export const estimatesFor = name => { const n = String(name || '').trim().toLowerCase(); return E.list.filter(e => String(e.client || '').trim().toLowerCase() === n); };
export const openEstimate = id => { E.sel = id; };
export const estFlags = e => ({ fu: needFU(e), exp: expired(e) });
export function initEstimates(ctx) {
  X = ctx;
  ctx.unsubs.push(ctx.backend.watch('estimates/_settings', d => { E.cfg = d; if (ctx.view() === 'est') ctx.draw(); }, () => {}));
  ctx.unsubs.push(ctx.backend.watchList('estimates', [], l => { E.list = l.filter(e => e.id !== '_settings').sort((a, b) => String(b.no || '').localeCompare(String(a.no || ''))).map(e => E.cur && E.cur.id === e.id && E.dirty ? E.cur : e); if (ctx.view() === 'est' && !E.dirty) ctx.draw(); }, () => {}));
}
const cfg = () => ({ ...DEF, ...(E.cfg || {}), mk: { ...DEF.mk, ...((E.cfg || {}).mk || {}) } });
const R = (c, kind, id) => (c[kind] || []).find(x => x.id === id);
async function saveCfg(patch) { E.cfg = { ...cfg(), ...patch, saved: true }; try { await X.backend.set('estimates/_settings', E.cfg); } catch (e) { toast(errText(e), 'bad'); } }

/* ---------- The maths ---------- */
// Rates: an estimate that has been sent uses the rates frozen at that moment.
// A draft can change a rate just for itself (est.ovr: labour/equip rate, material cost/waste, markup by work type) without touching the rate sheet.
const ratesOf = est => { const b = est.rates || cfg(), o = est.ovr; if (!o || est.rates) return b;
  const m = (L, k, f) => (L || []).map(x => o[k] && o[k][x.id] != null ? f(x, o[k][x.id]) : x);
  return { ...b, labour: m(b.labour, 'labour', (x, v) => ({ ...x, rate: v })), equip: m(b.equip, 'equip', (x, v) => ({ ...x, rate: v })), mats: m(b.mats, 'mats', (x, v) => ({ ...x, ...v })), mk: { ...b.mk, ...(o.mk || {}) } }; };
const ovrOf = (est, kind, id) => est.ovr && est.ovr[kind] && est.ovr[kind][id] != null;
const crewRate = (c, cr) => (cr.labour || []).reduce((a, x) => a + ((R(c, 'labour', x.r) || {}).rate || 0) * (+x.n || 0), 0) + (cr.equip || []).reduce((a, id) => a + ((R(c, 'equip', id) || {}).rate || 0), 0);
export function itemCost(it, c) {
  if (it.quick) { const q = +it.qty || 0; return { lab: 0, eq: 0, mat: 0, sub: q * (+it.cost || 0), crew: 0, hrs: q * (+it.hrs || 0), eqh: 0, total: q * (+it.cost || 0) }; }   // ⚡ quick line: typed price
  const q = +it.qty || 0, lab = (it.lab || []).reduce((a, x) => a + (+x.h || 0) * (((R(c, 'labour', x.r) || {}).rate) || 0), 0), hrs = (it.lab || []).reduce((a, x) => a + (+x.h || 0), 0);
  const eq = (it.eq || []).reduce((a, x) => a + (+x.h || 0) * (((R(c, 'equip', x.r) || {}).rate) || 0), 0), eqh = (it.eq || []).reduce((a, x) => a + (+x.h || 0), 0);
  const mat = (it.mat || []).reduce((a, x) => { const m = R(c, 'mats', x.r) || {}; return a + (+x.q || 0) * (m.cost || 0) * (1 + (m.waste || 0) / 100); }, 0);
  const crew = it.crew ? crewRate(c, R(c, 'crews', it.crew) || {}) * (+it.crewH || 0) : 0, crewHrs = it.crew ? ((R(c, 'crews', it.crew) || {}).labour || []).reduce((a, x) => a + (+x.n || 0), 0) * (+it.crewH || 0) : 0;
  return { lab: q * lab, eq: q * eq, mat: q * mat, sub: q * (+it.sub || 0), crew: q * crew, hrs: q * (hrs + crewHrs), eqh: q * eqh, total: q * (lab + eq + mat + (+it.sub || 0) + crew) };
}
export function estTotals(est) {
  const c = ratesOf(est), secs = (est.sections || []).map(s => { const items = (s.items || []).map(it => { const k = itemCost(it, c), q = it.quick, mk = q ? (k.total ? (+it.qty * +it.price) / k.total - 1 : 0) : (c.mk[it.wt || s.wt] ?? 25) / 100, price = q ? (+it.qty || 0) * (+it.price || 0) : k.total * (1 + mk); return { it, k, mk, price, unit: (+it.qty ? price / +it.qty : 0) }; });
    const cost = items.reduce((a, x) => a + x.k.total, 0), price = items.reduce((a, x) => a + x.price, 0); return { s, items, cost, price, hrs: items.reduce((a, x) => a + x.k.hrs, 0), eqh: items.reduce((a, x) => a + x.k.eqh, 0) }; });
  const inc = secs.filter(x => !x.s.opt), cost = inc.reduce((a, x) => a + x.cost, 0), cont = cost * (+est.cont || 0) / 100;
  const price = r2(inc.reduce((a, x) => a + x.price, 0) + cont * (1 + (c.mk.General ?? 25) / 100)), gst = r2(price * 0.05), hrs = inc.reduce((a, x) => a + x.hrs, 0);
  const parts = ['lab', 'eq', 'mat', 'sub', 'crew'].map(k => [k, inc.reduce((a, x) => a + x.items.reduce((b, y) => b + y.k[k], 0), 0)]);
  return { secs, cost: r2(cost + cont), cont: r2(cont), price, gst, total: r2(price + gst), margin: price ? (price - cost - cont) / price : 0, hrs, eqh: inc.reduce((a, x) => a + x.eqh, 0), parts: Object.fromEntries(parts) };
}

/* ---------- List ---------- */
export function estView(el) {
  if (E.sel) { const est = E.cur && E.cur.id === E.sel && E.dirty ? E.cur : E.list.find(e => e.id === E.sel); if (est) { E.cur = est; return estEditor(el, est); } E.sel = null; }
  const c = cfg(), w = E.q.toLowerCase().split(/\s+/).filter(Boolean);
  const L = E.list.filter(e => (E.f === 'all' || (E.f === 'open' ? ['Draft', 'Sent'].includes(e.status) : E.f === 'fu' ? needFU(e) : e.status === E.f)) && (!w.length || w.every(x => [e.no, e.title, e.client, e.addr, e.jobCode].join(' ').toLowerCase().includes(x))));
  const won = E.list.filter(e => e.status === 'Won'), lost = E.list.filter(e => e.status === 'Lost'), sent = E.list.filter(e => e.status === 'Sent');
  const sum = l => l.reduce((a, e) => a + (e.price || 0), 0);
  el.innerHTML = `<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h2 style="margin:0">Estimates</h2><div class="row" style="gap:6px"><button class="btn" type="button" id="esRates">⚙️ Rates & assemblies</button><button class="btn primary" type="button" id="esNew">+ New estimate</button></div></div>
    <p class="small muted">Landscape construction estimates: measure it (type it, trace it on the satellite map, or measure the PDF plans), build the price from labour, equipment, materials and markup, print the quote, and turn it into a job when it’s won.</p>
    ${!(E.cfg && E.cfg.saved) ? '<div class="banner warn"><b>The rates are samples.</b> Open ⚙️ Rates & assemblies and put in your labour rates, your Alberta guide equipment rates, your material costs and your markups before sending a real quote.</div>' : ''}
    <div class="sdtiles" style="margin:8px 0"><div class="sdtile amber"><b>${sent.length}</b><span>Out with customers · ${money(sum(sent))}</span></div><div class="sdtile green"><b>${won.length}</b><span>Won · ${money(sum(won))}</span></div><div class="sdtile"><b>${won.length + lost.length ? Math.round(won.length / (won.length + lost.length) * 100) + '%' : '–'}</b><span>Win rate (won ÷ won + lost)</span></div><div class="sdtile blue"><b>${E.list.filter(e => e.status === 'Draft').length}</b><span>Drafts</span></div></div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px">${[['open', 'Open'], ...(E.list.some(needFU) ? [['fu', `📞 Follow up (${E.list.filter(needFU).length})`]] : []), ...EST_ST.map(s => [s, s]), ['all', 'All']].map(([k, l]) => `<button class="btn sm ${E.f === k ? 'primary' : ''}" type="button" data-esf="${k}">${l}</button>`).join('')}<input id="esQ" type="search" placeholder="Search number, customer, site" value="${esc(E.q)}" style="flex:1 1 200px;width:auto"></div>
    <div class="tscroll"><table class="t"><thead><tr><th>Estimate</th><th>Customer / site</th><th>Date</th><th class="n">Price before GST</th><th>Status</th></tr></thead><tbody>
    ${L.map(e => `<tr><td><button class="link" type="button" data-eso="${e.id}"><b>${esc(e.no)}</b></button><div class="small">${esc(e.title || '')}</div></td><td>${esc(e.client || '')}<div class="small muted">${esc(e.addr || '')}${e.jobCode ? ' · ' + esc(e.jobCode) : ''}</div></td>
      <td class="small">${esc(dLong(e.date))}${expired(e) ? '<div><span class="tag red" style="margin-left:0">Expired</span></div>' : needFU(e) ? '<div><span class="tag amber" style="margin-left:0">📞 Follow up</span></div>' : ''}</td><td class="n"><b>${money(e.price || 0)}</b></td><td><span class="tag ${{ Draft: '', Sent: 'amber', Won: 'green', Lost: 'red' }[e.status] || ''}">${esc(e.status)}</span>${e.status === 'Lost' && e.lost && e.lost.why ? `<div class="small muted">${esc(e.lost.why)}</div>` : ''}${!e.siteId && e.status !== 'Lost' ? '<div class="small muted">New address</div>' : ''}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">No estimates here yet.</td></tr>'}</tbody></table></div>`;
  $('#esNew', el).onclick = () => newEst();
  $('#esRates', el).onclick = () => ratesView(el);
  $$('[data-esf]', el).forEach(b => b.onclick = () => { E.f = b.dataset.esf; X.draw(); });
  $$('[data-eso]', el).forEach(b => b.onclick = () => { E.sel = b.dataset.eso; X.draw(); });
  let t; $('#esQ', el).oninput = e => { clearTimeout(t); t = setTimeout(() => { E.q = e.target.value; X.draw(); const i = $('#esQ'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 300); };
}
// 📞 Follow up: a quote sent 7+ days ago (or 7+ days since the last follow-up) with no answer. Expired: past its valid date.
const needFU = e => e.status === 'Sent' && Date.now() - (e.fuAt || e.sentAt || new Date((e.date || today()) + 'T12:00').getTime()) >= 7 * 864e5;
const expired = e => e.status === 'Sent' && e.valid && addD(e.date, e.valid) < today();
const addD = (k, n) => { const d = new Date(k + 'T12:00'); d.setDate(d.getDate() + +n); return d.toISOString().slice(0, 10); };

function newEst() {
  const sites = Object.values(X.sites() || {}).filter(s => !s.archived).sort((a, b) => a.name.localeCompare(b.name));
  X.dialog('New estimate', `<label class="f" for="enT">What’s the job</label><input id="enT" placeholder="e.g. Backyard patio, sod and planting">
    <label class="f" for="enC">Customer <span class="small muted">· start typing; pick an existing one when it shows</span></label><input id="enC" list="enCL" autocomplete="off"><datalist id="enCL">${[...new Set([...clientNames(), ...E.list.map(e => e.client)].filter(Boolean))].sort().map(c => `<option>${esc(c)}</option>`).join('')}</datalist>
    <label class="f" for="enS">Address</label><select id="enS"></select><div class="small muted" id="enSH"></div>
    <div id="enNewA"><label class="f" for="enA">New site address</label><input id="enA" placeholder="e.g. 123 Main St SW, Calgary"><div class="small muted">It goes into the Address Book, with its own job code, when the quote is won.</div></div>`,
    [{ label: 'Cancel' }, { label: 'Create', cls: 'primary', run: async d => {
      const title = $('#enT').value.trim(); if (!title) return toast('Say what the job is', 'bad');
      const m = dupChk(); if (m && m.exact) $('#enC').value = m.name;   // same customer, typed a little differently: use the one we have
      else if (m && !dupOk) { dupOk = true; return toast(`The customer looks a lot like ${m.name}. Tap “Use ${m.name}”, or Create again if it really is new.`, 'bad'); }
      const st = (X.sites() || {})[$('#enS').value], c = cfg();
      if (!st && !$('#enA').value.trim()) return toast('Pick the address, or type the new site address', 'bad'); const seq = (+c.seq || 0) + 1, yy = String(new Date().getFullYear()).slice(2);
      const est = { no: `EST-${yy}${String(seq).padStart(4, '0')}`, title, client: $('#enC').value.trim() || (st && st.owner) || '', siteId: st ? st.id : '', addr: $('#enA').value.trim() || (st && ((st.addresses || [])[0] || st.address)) || '', jobCode: st ? st.jobCode || '' : '',
        status: 'Draft', date: today(), valid: 30, layout: 'lines', cont: 0, sections: [{ id: nid(), name: 'Site prep', wt: 'Site prep & demolition', items: [] }], takeoffs: [], plans: [], incl: c.incl, excl: c.excl, terms: c.terms, notes: '', price: 0, by: X.me(), at: Date.now(), log: [{ at: Date.now(), by: X.me(), t: 'Created' }] };
      try { const id = X.backend.newId('estimates'); await X.backend.set('estimates/' + id, est); await saveCfg({ seq }); E.list = [{ id, ...est }, ...E.list]; E.sel = id; d.close(); X.draw(); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  let dupOk = false; const names = () => [...clientNames(), ...E.list.map(e => e.client)];
  const dupChk = dupHints($('#enC'), names, n => { $('#enC').value = n; dupOk = false; fillA(); }, { quietExact: true });
  $('#enC').addEventListener('input', () => { dupOk = false; });
  // Customer → their Address Book sites (close names and contract sites count) → or a new address.
  const addrOf = st => (st.addresses || [])[0] || st.address || '';
  const fillA = () => { const cl = $('#enC').value.trim(), L = clientSitesNear(cl), keep = $('#enS').value;
    $('#enS').innerHTML = `${L.length ? `<optgroup label="${esc(cl)}’s sites">${L.map(st => `<option value="${esc(st.id)}">${esc(st.name)}${addrOf(st) && addrOf(st) !== st.name ? ' · ' + esc(addrOf(st)) : ''}${st.jobCode ? ' · ' + esc(st.jobCode) : ''}</option>`).join('')}</optgroup>` : ''}<option value="">＋ New address (not in the Address Book yet)</option>`;
    if (keep && [...$('#enS').options].some(o => o.value === keep)) $('#enS').value = keep; else $('#enS').value = L.length ? L[0].id : '';
    $('#enSH').textContent = !cl ? 'Type the customer first to see their addresses.' : L.length ? '' : 'No addresses for this customer in the Address Book yet.'; onA(); };
  const onA = () => { const st = (X.sites() || {})[$('#enS').value]; $('#enNewA').hidden = !!st; if (st) $('#enA').value = ''; };
  $('#enS').onchange = onA; let ft; $('#enC').addEventListener('input', () => { clearTimeout(ft); ft = setTimeout(fillA, 250); }); $('#enC').addEventListener('change', fillA); fillA();
}

/* ---------- One estimate ---------- */
let saveT = null;
function saveEst(est, patch, now) {
  Object.assign(est, patch); const T = estTotals(est); est.price = T.price;
  E.cur = est; E.dirty = true; E.list = E.list.map(x => x.id === est.id ? est : x);
  clearTimeout(saveT); const go = async () => { try { const { id, ...rest } = est; await X.backend.set('estimates/' + est.id, { ...rest, upd: Date.now() }); } catch (e) { toast(errText(e), 'bad'); } finally { E.dirty = false; } };
  if (now) return go(); saveT = setTimeout(go, 700);
}
const locked = est => est.status !== 'Draft';
function estEditor(el, est) {
  const c = ratesOf(est), T = estTotals(est), lk = locked(est);
  const tkOpts = sel => `<option value="">–</option>${(est.takeoffs || []).map(t => `<option value="${t.id}" ${sel === t.id ? 'selected' : ''}>${esc(t.name)} · ${num(t.val)} ${esc(t.unit)}</option>`).join('')}`;
  el.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><button class="btn sm" type="button" id="eeBack">‹ Estimates</button>
      <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn sm" type="button" id="eeMap">🛰 Trace on map</button><button class="btn sm" type="button" id="eePdf">📐 Measure plans</button><button class="btn sm" type="button" id="eePrint">🖨 Quote</button><button class="btn sm" type="button" id="eeInt">🖨 Estimate sheet (internal)</button>
        ${est.status === 'Draft' ? '<button class="btn sm primary" type="button" id="eeSent">Mark sent</button>' : ''}${est.status === 'Sent' ? '<button class="btn sm primary" type="button" id="eeWon">✓ Won: make it a job</button><button class="btn sm" type="button" id="eeLost">Lost</button><button class="btn sm" type="button" id="eeFU">📞 Followed up</button><button class="btn sm" type="button" id="eeRev">Back to draft</button>' : ''}${est.status === 'Lost' ? '<button class="btn sm" type="button" id="eeRev">Back to draft</button>' : ''}<button class="btn sm" type="button" id="eeCopy">Copy</button></div></div>
    <h2 style="margin:8px 0 2px">${esc(est.no)} · ${esc(est.title)} <span class="tag ${{ Draft: '', Sent: 'amber', Won: 'green', Lost: 'red' }[est.status]}">${esc(est.status)}</span></h2>
    ${lk ? `<p class="small muted">${est.status === 'Won' && est.job ? 'Won and made into a job. ' : ''}Sent estimates are locked so the quote stays as the customer saw it. ${est.status !== 'Won' ? 'Tap “Back to draft” to change it (the rates then come from today’s rate sheet).' : ''}</p>` : ''}
    <div class="ee-grid"><label>Customer<input data-ef="client" value="${esc(est.client || '')}" ${lk ? 'disabled' : ''}></label><label>Site address<input data-ef="addr" value="${esc(est.addr || '')}" ${lk ? 'disabled' : ''}></label><label>Job code<input data-ef="jobCode" value="${esc(est.jobCode || '')}" ${lk ? 'disabled' : ''}></label>
      <label>Address Book site<select data-esite ${lk ? 'disabled' : ''}>${(() => { const L = clientSitesNear(est.client), cur = est.siteId && (X.sites() || {})[est.siteId];
        return `${cur && !L.some(x => x.id === cur.id) ? `<option value="${esc(cur.id)}" selected>${esc(cur.name)}${cur.jobCode ? ' · ' + esc(cur.jobCode) : ''}</option>` : ''}${L.map(st => `<option value="${esc(st.id)}" ${st.id === est.siteId ? 'selected' : ''}>${esc(st.name)}${st.jobCode ? ' · ' + esc(st.jobCode) : ''}</option>`).join('')}<option value="" ${est.siteId ? '' : 'selected'}>＋ New address: added when won</option>`; })()}</select></label>
      <label>Quote date<input type="date" data-ef="date" value="${esc(est.date)}" ${lk ? 'disabled' : ''}></label><label>Valid for (days)<input type="number" data-ef="valid" value="${esc(est.valid || 30)}" ${lk ? 'disabled' : ''}></label>
      <label>Quote shows<select data-ef="layout" ${lk ? 'disabled' : ''}>${Object.entries(LAYOUT).map(([k, l]) => `<option value="${k}" ${est.layout === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label>Contingency %<input type="number" step="0.5" data-ef="cont" value="${esc(est.cont || 0)}" ${lk ? 'disabled' : ''}></label></div></div>
  <div class="sdtiles" style="margin-bottom:10px"><div class="sdtile green"><b>${money(T.price)}</b><span>Price before GST · ${money(T.total)} with GST</span></div><div class="sdtile"><b>${money(T.cost)}</b><span>Our cost${T.cont ? ` (incl. ${money(T.cont)} contingency)` : ''}</span></div><div class="sdtile ${T.margin < .18 ? 'red' : T.margin < .25 ? 'amber' : 'blue'}"><b>${Math.round(T.margin * 100)}%</b><span>Gross margin</span></div><div class="sdtile"><b>${num(T.hrs, 1)} h</b><span>Labour · about ${num(T.hrs / 24, 1)} days for a 3-person crew · ${num(T.eqh, 1)} equipment h</span></div></div>
  <div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><h3 style="margin:0">Takeoff (quantities)</h3>${lk ? '' : '<button class="btn sm" type="button" id="eeTk">+ Type a quantity</button>'}</div>
    ${(est.takeoffs || []).length ? `<div class="tscroll"><table class="t"><tbody>${est.takeoffs.map(t => `<tr><td><b>${esc(t.name)}</b> <span class="small muted">${{ map: '🛰 map', pdf: '📐 plans', typed: '⌨️ typed' }[t.src] || ''}</span></td><td class="n"><b>${num(t.val)}</b> ${esc(t.unit)}</td><td class="small muted">used by ${(est.sections || []).reduce((a, s) => a + (s.items || []).filter(i => i.take === t.id).length, 0)} line(s)</td><td>${lk ? '' : `<button class="link small" type="button" data-tkx="${t.id}">remove</button>`}</td></tr>`).join('')}</tbody></table></div>` : '<p class="small muted" style="margin:4px 0 0">Measure areas, lengths and counts here; each line below can take its quantity from one.</p>'}</div>
  ${T.secs.map(({ s, items, cost, price, hrs }) => `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px;align-items:center">
      <div class="row" style="gap:6px;flex-wrap:wrap;align-items:center"><input data-sn="${s.id}" value="${esc(s.name)}" style="font-weight:700;width:auto;min-width:200px" ${lk ? 'disabled' : ''} aria-label="Section name"><select data-sw="${s.id}" style="width:auto" ${lk ? 'disabled' : ''} aria-label="Work type">${WORK.map(w => `<option ${s.wt === w ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select><span class="small muted">markup ${c.mk[s.wt] ?? 25}%</span>
        <label class="small" style="display:inline-flex;gap:4px;align-items:center"><input type="checkbox" data-so="${s.id}" ${s.opt ? 'checked' : ''} ${lk ? 'disabled' : ''} style="width:auto;margin:0"> Optional (priced, not in the total)</label></div>
      <div class="small"><b>${money(price)}</b> <span class="muted">· cost ${money(cost)} · ${num(hrs, 1)} h</span></div></div>
    <div class="tscroll"><table class="t eet"><thead><tr><th>Item</th><th>Qty</th><th>Unit</th><th>From takeoff</th><th class="n">Cost</th><th class="n">Unit price</th><th class="n">Price</th><th></th></tr></thead><tbody>
    ${items.map(({ it, k, price: p, unit }) => `<tr><td><input data-if="${s.id}|${it.id}|desc" value="${esc(it.desc)}" ${lk ? 'disabled' : ''} aria-label="Description"><div class="small muted">${esc(compTxt(it, c))}</div></td>
      <td><input type="number" step="any" data-if="${s.id}|${it.id}|qty" value="${esc(it.qty)}" style="width:80px" ${lk || it.take ? 'disabled' : ''} aria-label="Quantity"></td><td class="small">${esc(it.unit)}</td>
      <td><select data-if="${s.id}|${it.id}|take" style="width:auto;max-width:160px" ${lk ? 'disabled' : ''} aria-label="Takeoff">${tkOpts(it.take)}</select></td>
      <td class="n small">${money(k.total)}</td><td class="n small">${money(unit)}</td><td class="n"><b>${money(p)}</b></td>
      <td style="white-space:nowrap"><button class="btn sm" type="button" data-im="${s.id}|${it.id}" title="Show the math: how we got this price">🧮</button> ${lk ? '' : `<button class="btn sm" type="button" data-ie="${s.id}|${it.id}" title="Change what’s in it">⚙️</button> <button class="link small" type="button" data-ix="${s.id}|${it.id}" aria-label="Remove">✕</button>`}</td></tr>`).join('') || '<tr><td colspan="8" class="muted small">No items yet.</td></tr>'}</tbody></table></div>
    ${lk ? '' : `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><select data-ia="${s.id}" style="width:auto;max-width:360px"><option value="">+ Add from the assembly library…</option>${WORK.map(w => { const l = c.asm.filter(a => a.wt === w); return l.length ? `<optgroup label="${esc(w)}">${l.map(a => `<option value="${a.id}">${esc(a.name)} (${esc(a.unit)})</option>`).join('')}</optgroup>` : ''; }).join('')}</select>
      <button class="btn sm" type="button" data-iq="${s.id}">⚡ Quick line</button><button class="btn sm" type="button" data-ic="${s.id}">+ Custom line</button>${(est.sections || []).length > 1 ? `<button class="link small" type="button" data-sx="${s.id}">remove section</button>` : ''}</div>`}</div>`).join('')}
  ${lk ? '' : '<p><button class="btn" type="button" id="eeSec">+ Section</button></p>'}
  <div class="card"><h3 style="margin-top:0">On the quote</h3><div class="two"><label>Included<textarea rows="4" data-ef="incl" ${lk ? 'disabled' : ''}>${esc(est.incl || '')}</textarea></label><label>Not included<textarea rows="4" data-ef="excl" ${lk ? 'disabled' : ''}>${esc(est.excl || '')}</textarea></label></div>
    <label>Payment terms<textarea rows="2" data-ef="terms" ${lk ? 'disabled' : ''}>${esc(est.terms || '')}</textarea></label><label>Scope notes (shown on the quote)<textarea rows="3" data-ef="notes" ${lk ? 'disabled' : ''}>${esc(est.notes || '')}</textarea></label></div>
  <div class="card"><h3 style="margin-top:0">Cost breakdown</h3><p class="small" style="margin:0">Labour ${money(T.parts.lab + T.parts.crew)} · Equipment ${money(T.parts.eq)} · Materials ${money(T.parts.mat)} · Sub-contract ${money(T.parts.sub)}${T.cont ? ` · Contingency ${money(T.cont)}` : ''} · <b>Markup ${money(T.price - T.cost)}</b></p>
    <p class="small muted" style="margin:6px 0 0">${(est.log || []).slice(-4).reverse().map(l => `${esc(new Date(l.at).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' }))}: ${esc(l.t)} (${esc(X.pname(l.by).split(' ')[0])})`).join(' · ')}</p></div>`;
  wireEditor(el, est);
}
const compTxt = (it, c) => it.quick ? `⚡ Quick line: ${money(+it.price || 0)} per ${it.unit || 'unit'}${+it.cost ? ` · our cost ${money(+it.cost)}` : ''}` : [...(it.lab || []).map(x => `${num(x.h, 3)} h ${((R(c, 'labour', x.r) || {}).name || x.r).toLowerCase()}`), ...(it.eq || []).map(x => `${num(x.h, 3)} h ${((R(c, 'equip', x.r) || {}).name || x.r).toLowerCase()}`), ...(it.mat || []).map(x => { const m = R(c, 'mats', x.r) || {}; return `${num(x.q, 3)} ${m.unit || ''} ${(m.name || x.r).toLowerCase()}`; }),
  ...(it.crew ? [`${num(it.crewH, 3)} h ${((R(c, 'crews', it.crew) || {}).name || 'crew').toLowerCase()}`] : []), ...(+it.sub ? [`sub ${money(it.sub)}`] : [])].join(' · ') + (it.unit ? ` per ${it.unit}` : '');

function wireEditor(el, est) {
  // Redraw here, not through the app (which waits while a box has focus, and Tab moves focus to the next box).
  const redo = () => { const y = window.scrollY; estView(el); window.scrollTo(0, y); }, lk = locked(est), sec = id => est.sections.find(s => s.id === id), log = t => [...(est.log || []), { at: Date.now(), by: X.me(), t }].slice(-40);
  $('#eeBack', el).onclick = () => { E.sel = null; redo(); };
  { const ss = $('[data-esite]', el); if (ss) ss.onchange = () => { const st = (X.sites() || {})[ss.value];
    saveEst(est, st ? { siteId: st.id, jobCode: st.jobCode || '', addr: (st.addresses || [])[0] || st.address || est.addr || '', client: est.client || st.owner || '' } : { siteId: '', jobCode: '' }); redo(); }; }
  $$('[data-ef]', el).forEach(i => i.onchange = () => { const k = i.dataset.ef, v = ['valid', 'cont'].includes(k) ? +i.value || 0 : i.value; saveEst(est, { [k]: v }); if (['cont', 'layout', 'client'].includes(k)) redo(); });
  $$('[data-sn]', el).forEach(i => i.onchange = () => { sec(i.dataset.sn).name = i.value.trim() || 'Section'; saveEst(est, {}); });
  $$('[data-sw]', el).forEach(i => i.onchange = () => { sec(i.dataset.sw).wt = i.value; saveEst(est, {}, true); redo(); });
  $$('[data-so]', el).forEach(i => i.onchange = () => { sec(i.dataset.so).opt = i.checked; saveEst(est, {}, true); redo(); });
  $$('[data-if]', el).forEach(i => i.onchange = () => { const [sid, iid, k] = i.dataset.if.split('|'), it = sec(sid).items.find(x => x.id === iid);
    if (k === 'take') { it.take = i.value; const t = (est.takeoffs || []).find(x => x.id === i.value); if (t) it.qty = t.val; } else it[k] = k === 'qty' ? +i.value || 0 : i.value;
    saveEst(est, {}, true); if (k !== 'desc') redo(); });
  $$('[data-ia]', el).forEach(s => s.onchange = () => { const a = cfg().asm.find(x => x.id === s.value); if (!a) return; const S = sec(s.dataset.ia);
    S.items.push({ id: nid(), asm: a.id, desc: a.name, unit: a.unit, qty: 0, take: '', lab: a.lab.map(x => ({ ...x })), eq: a.eq.map(x => ({ ...x })), mat: a.mat.map(x => ({ ...x })), sub: a.sub || 0, wt: a.wt !== S.wt ? a.wt : '' });
    saveEst(est, {}, true); redo(); });
  $$('[data-ic]', el).forEach(b => b.onclick = () => itemForm(est, sec(b.dataset.ic), null));
  $$('[data-ie]', el).forEach(b => b.onclick = () => { const [sid, iid] = b.dataset.ie.split('|'), it = sec(sid).items.find(x => x.id === iid); (it.quick ? quickForm : itemForm)(est, sec(sid), it); });
  $$('[data-iq]', el).forEach(b => b.onclick = () => quickForm(est, sec(b.dataset.iq), null));
  $$('[data-im]', el).forEach(b => b.onclick = () => { const [sid, iid] = b.dataset.im.split('|'); mathView(est, sid, iid); });
  $$('[data-ix]', el).forEach(b => twoTap(b, 'Tap again', () => { const [sid, iid] = b.dataset.ix.split('|'); const S = sec(sid); S.items = S.items.filter(x => x.id !== iid); saveEst(est, {}, true); redo(); }));
  $$('[data-sx]', el).forEach(b => twoTap(b, 'Tap again to remove', () => { est.sections = est.sections.filter(s => s.id !== b.dataset.sx); saveEst(est, {}, true); redo(); }));
  const sb = $('#eeSec', el); if (sb) sb.onclick = () => { est.sections.push({ id: nid(), name: 'New section', wt: 'General', items: [] }); saveEst(est, {}, true); redo(); };
  const tk = $('#eeTk', el); if (tk) tk.onclick = () => X.dialog('Type a quantity', `<label class="f" for="tkN">What is it</label><input id="tkN" placeholder="e.g. Back lawn"><div class="two"><div><label class="f" for="tkV">Quantity</label><input id="tkV" type="number" step="any"></div><div><label class="f" for="tkU">Unit</label><select id="tkU">${UNITS.map(u => `<option>${u}</option>`).join('')}</select></div></div>`,
    [{ label: 'Cancel' }, { label: 'Add', cls: 'primary', run: d => { const name = $('#tkN').value.trim(), val = +$('#tkV').value; if (!name || !val) return toast('Name and quantity', 'bad'); addTake(est, { name, val, unit: $('#tkU').value, src: 'typed' }); d.close(); redo(); } }]);
  $$('[data-tkx]', el).forEach(b => twoTap(b, 'Tap again', () => { est.takeoffs = est.takeoffs.filter(t => t.id !== b.dataset.tkx); est.sections.forEach(s => s.items.forEach(i => { if (i.take === b.dataset.tkx) i.take = ''; })); saveEst(est, {}, true); redo(); }));
  $('#eeMap', el).onclick = () => mapTakeoff(est, lk);
  $('#eePdf', el).onclick = () => pdfTakeoff(est, lk);
  $('#eePrint', el).onclick = () => printQuote(est);
  $('#eeInt', el).onclick = () => printInternal(est);
  const st = (status, extra = {}) => { saveEst(est, { status, ...extra, log: log(status === 'Draft' ? 'Back to draft' : 'Marked ' + status.toLowerCase()) }, true); redo(); };
  const b1 = $('#eeSent', el); if (b1) b1.onclick = () => { if (!estTotals(est).price) return toast('Add some items first', 'bad'); const c = ratesOf(est); st('Sent', { sentAt: Date.now(), rates: { labour: c.labour, equip: c.equip, mats: c.mats, crews: c.crews, mk: c.mk } }); };
  const b2 = $('#eeLost', el); if (b2) b2.onclick = () => X.dialog('Lost', '<label class="f" for="elW">Why (helps price the next one)</label><select id="elW"><option>Price too high</option><option>Went with another company</option><option>Customer postponed</option><option>No reply</option><option>Other</option></select><input id="elN" placeholder="Notes (e.g. their price was $X)" style="margin-top:6px">',
    [{ label: 'Cancel' }, { label: 'Mark lost', cls: 'primary', run: d => { d.close(); st('Lost', { lost: { why: $('#elW').value, note: $('#elN').value.trim(), at: Date.now() } }); } }]);
  const b3 = $('#eeRev', el); if (b3) b3.onclick = () => st('Draft', { rates: null });
  const b4 = $('#eeWon', el); if (b4) b4.onclick = () => wonToJob(est);
  const b5 = $('#eeFU', el); if (b5) b5.onclick = () => X.dialog('📞 Followed up', '<label class="f" for="efN">What did they say?</label><input id="efN" placeholder="e.g. Deciding after Christmas; call back Jan 5">',
    [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: d => { const n = $('#efN').value.trim(); d.close(); saveEst(est, { fuAt: Date.now(), log: [...(est.log || []), { at: Date.now(), by: X.me(), t: 'Followed up' + (n ? ': ' + n : '') }] }, true); toast('Next reminder in 7 days'); redo(); } }]);
  $('#eeCopy', el).onclick = async () => { const c = cfg(), seq = (+c.seq || 0) + 1, yy = String(new Date().getFullYear()).slice(2), { id, ...rest } = est;
    const copy = { ...rest, no: `EST-${yy}${String(seq).padStart(4, '0')}`, title: est.title + ' (copy)', status: 'Draft', date: today(), rates: null, job: null, lost: null, sentAt: null, by: X.me(), at: Date.now(), log: [{ at: Date.now(), by: X.me(), t: 'Copied from ' + est.no }] };
    try { const nid2 = X.backend.newId('estimates'); await X.backend.set('estimates/' + nid2, copy); await saveCfg({ seq }); E.list = [{ id: nid2, ...copy }, ...E.list]; E.sel = nid2; redo(); toast('Copied'); } catch (e) { toast(errText(e), 'bad'); } };
}
function addTake(est, t) { const tk = { id: nid(), ...t, val: Math.round(t.val * 100) / 100 }; est.takeoffs = [...(est.takeoffs || []), tk]; saveEst(est, {}, true); return tk; }

// A custom line, or change what's in a line: labour by trade, equipment, materials, a crew, sub-contract cost, all per unit.
function itemForm(est, S, it) {
  const c = ratesOf(est), isNew = !it; it = it ? JSON.parse(JSON.stringify(it)) : { id: nid(), desc: '', unit: 'each', qty: 1, lab: [], eq: [], mat: [], sub: 0, crew: '', crewH: 0, wt: '' };
  const row = (kind, x, i) => { const list = kind === 'lab' ? c.labour : kind === 'eq' ? c.equip : c.mats, key = kind === 'mat' ? 'q' : 'h';
    return `<div class="row" style="gap:6px;margin:3px 0"><select data-cr="${kind}|${i}" style="flex:1">${list.map(o => `<option value="${o.id}" ${o.id === x.r ? 'selected' : ''}>${esc(o.name)}${kind === 'mat' ? ` (${esc(o.unit)})` : ''}</option>`).join('')}</select><input type="number" step="any" data-cq="${kind}|${i}" value="${esc(x[key])}" style="width:90px" aria-label="${kind === 'mat' ? 'Quantity' : 'Hours'} per unit"><span class="small muted">${kind === 'mat' ? 'per unit' : 'h per unit'}</span>${kind === 'mat' ? '' : `<span class="small muted">or</span><input type="number" step="any" data-cph="${kind}|${i}" value="${+x.h > 0 ? Math.round(1 / x.h * 10) / 10 : ''}" style="width:80px" aria-label="Units an hour"><span class="small muted">per hour</span>`}<button class="link small" type="button" data-cx="${kind}|${i}">✕</button></div>`; };
  const body = () => `<label class="f" for="ifD">Description (shows on the quote)</label><input id="ifD" value="${esc(it.desc)}">
    <div class="two"><div><label class="f" for="ifU">Unit</label><select id="ifU">${UNITS.map(u => `<option ${it.unit === u ? 'selected' : ''}>${u}</option>`).join('')}</select></div><div><label class="f" for="ifW">Work type (markup)</label><select id="ifW"><option value="">Same as the section (${esc(S.wt)})</option>${WORK.map(w => `<option ${it.wt === w ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select></div></div>
    <h4 style="margin:10px 0 2px">Labour</h4>${it.lab.map((x, i) => row('lab', x, i)).join('')}<button class="link small" type="button" data-ca="lab">+ labour</button>
    <h4 style="margin:10px 0 2px">Equipment</h4>${it.eq.map((x, i) => row('eq', x, i)).join('')}<button class="link small" type="button" data-ca="eq">+ equipment</button>
    <h4 style="margin:10px 0 2px">Materials</h4>${it.mat.map((x, i) => row('mat', x, i)).join('')}<button class="link small" type="button" data-ca="mat">+ material</button>
    <div class="two" style="margin-top:8px"><div><label class="f" for="ifCr">Or a crew</label><select id="ifCr"><option value="">–</option>${(c.crews || []).map(cr => `<option value="${cr.id}" ${it.crew === cr.id ? 'selected' : ''}>${esc(cr.name)} (${money(crewRate(c, cr))}/h)</option>`).join('')}</select></div><div><label class="f" for="ifCh">Crew hours per unit</label><input id="ifCh" type="number" step="any" value="${esc(it.crewH || 0)}"></div></div>
    <label class="f" for="ifS">Sub-contract or other cost per unit ($)</label><input id="ifS" type="number" step="any" value="${esc(it.sub || 0)}">
    <label class="chk" style="margin-top:8px"><input type="checkbox" id="ifL"> Also save this to the assembly library</label>`;
  const read = () => { it.desc = $('#ifD').value.trim(); it.unit = $('#ifU').value; it.wt = $('#ifW').value; it.crew = $('#ifCr').value; it.crewH = +$('#ifCh').value || 0; it.sub = +$('#ifS').value || 0;
    $$('[data-cr]').forEach(s => { const [k, i] = s.dataset.cr.split('|'); it[k][+i].r = s.value; }); $$('[data-cq]').forEach(s => { const [k, i] = s.dataset.cq.split('|'); it[k][+i][k === 'mat' ? 'q' : 'h'] = +s.value || 0; }); };
  const wire = d => {
    // "120 per hour" ⇄ 0.0083 h per unit: type whichever is easier, the other follows
    $$('[data-cph]').forEach(i => i.oninput = () => { const v = +i.value, h = $(`[data-cq="${i.dataset.cph}"]`); if (h && v > 0) h.value = Math.round(1 / v * 10000) / 10000; });
    $$('[data-cq]').forEach(i => { if (i.dataset.cq.startsWith('mat')) return; i.addEventListener('input', () => { const p = $(`[data-cph="${i.dataset.cq}"]`), v = +i.value; if (p) p.value = v > 0 ? Math.round(1 / v * 10) / 10 : ''; }); });
    $$('[data-ca]').forEach(b => b.onclick = () => { read(); const k = b.dataset.ca, list = k === 'lab' ? c.labour : k === 'eq' ? c.equip : c.mats; it[k].push({ r: list[0].id, [k === 'mat' ? 'q' : 'h']: 0 }); $('#dlgB').innerHTML = body(); wire(d); });
    $$('[data-cx]').forEach(b => b.onclick = () => { read(); const [k, i] = b.dataset.cx.split('|'); it[k].splice(+i, 1); $('#dlgB').innerHTML = body(); wire(d); });
  };
  const d = X.dialog(isNew ? 'Custom line' : 'What’s in this line', body(), [{ label: 'Cancel' }, { label: isNew ? 'Add' : 'Save', cls: 'primary', run: async dd => {
    read(); if (!it.desc) return toast('Describe it', 'bad');
    if (isNew) S.items.push(it); else S.items = S.items.map(x => x.id === it.id ? it : x);
    if ($('#ifL').checked) { const a = { id: 'u' + nid(), name: it.desc, unit: it.unit, wt: it.wt || S.wt, lab: it.lab, eq: it.eq, mat: it.mat, sub: it.sub }; await saveCfg({ asm: [...cfg().asm, a] }); }
    saveEst(est, {}, true); dd.close(); X.draw(); } }]);
  wire(d);
}

// ⚡ Quick line: for something simple and fast. Description, quantity, unit, price per unit; our cost per unit is optional (it gives the margin).
function quickForm(est, S, it) {
  const isNew = !it; it = it ? { ...it } : { id: nid(), quick: true, desc: '', unit: 'each', qty: 1, price: 0, cost: 0, hrs: 0 };
  X.dialog(isNew ? '⚡ Quick line' : '⚡ Change quick line', `<label class="f" for="qkD">Description (shows on the quote)</label><input id="qkD" value="${esc(it.desc)}" placeholder="e.g. Aerate and fertilize front lawn">
    <div class="two"><div><label class="f" for="qkQ">Quantity</label><input id="qkQ" type="number" step="any" value="${esc(it.qty)}"></div><div><label class="f" for="qkU">Unit</label><select id="qkU">${UNITS.map(u => `<option ${it.unit === u ? 'selected' : ''}>${u}</option>`).join('')}</select></div></div>
    <div class="two"><div><label class="f" for="qkP">Price per unit ($, before GST)</label><input id="qkP" type="number" step="any" value="${esc(it.price || '')}"></div><div><label class="f" for="qkC">Our cost per unit ($) <span class="small muted">optional</span></label><input id="qkC" type="number" step="any" value="${esc(it.cost || '')}"></div></div>
    <label class="f" for="qkH">Crew hours per unit <span class="small muted">optional: goes into the job's hours budget</span></label><input id="qkH" type="number" step="any" value="${esc(it.hrs || '')}" style="max-width:160px">
    <p class="small muted" id="qkT"></p>`,
    [{ label: 'Cancel' }, { label: isNew ? 'Add' : 'Save', cls: 'primary', run: d => {
      it.desc = $('#qkD').value.trim(); it.qty = +$('#qkQ').value || 0; it.unit = $('#qkU').value; it.price = +$('#qkP').value || 0; it.cost = +$('#qkC').value || 0; it.hrs = +$('#qkH').value || 0;
      if (!it.desc) return toast('Describe it', 'bad'); if (!it.price) return toast('Type the price per unit', 'bad');
      if (isNew) S.items.push(it); else S.items = S.items.map(x => x.id === it.id ? it : x); saveEst(est, {}, true); d.close(); X.draw(); } }]);
  const tot = () => { const q = +$('#qkQ').value || 0, p = +$('#qkP').value || 0, c = +$('#qkC').value || 0; $('#qkT').textContent = `${num(q)} × ${money(p)} = ${money(q * p)}` + (c ? ` · cost ${money(q * c)} · margin ${p ? Math.round((p - c) / p * 100) : 0}%` : ''); };
  ['#qkQ', '#qkP', '#qkC'].forEach(k => $(k).oninput = tot); tot();
}

// 🧮 Show the math: every step from the measured area to the price, with this estimate's real numbers. A teaching tool as much as a check.
// Each rate is tappable: change it for this estimate only, or in the rate sheet for every new estimate.
function mathView(est, sid, iid) {
  const S = est.sections.find(x => x.id === sid), it = S && S.items.find(x => x.id === iid); if (!it) return;
  const c = ratesOf(est), lk = locked(est), q = +it.qty || 0, tk = it.take && (est.takeoffs || []).find(t => t.id === it.take), k = itemCost(it, c);
  const wt = it.wt || S.wt, T = estTotals(est), row = T.secs.find(x => x.s.id === sid).items.find(x => x.it.id === iid);
  // Where an hours number comes from: the assembly it was added from (a starting sample until someone changes it), or changed on this line.
  const asm = it.asm && cfg().asm.find(a => a.id === it.asm), samp = it.asm && (DEF.asm || []).find(a => a.id === it.asm);
  const srcOf = (kind, x) => { if (!asm) return ''; const ah = ((asm[kind] || []).find(y => y.r === x.r) || {}).h, sh = samp && ((samp[kind] || []).find(y => y.r === x.r) || {}).h;
    if (ah == null) return `<br><span class="small muted">added on this line</span>`;
    if (Math.abs(+ah - +x.h) > 1e-9) return `<br><span class="small muted">changed on this line (the assembly <i>${esc(asm.name)}</i> says ${num(ah, 4)})</span>`;
    return `<br><span class="small muted">from the assembly <i>${esc(asm.name)}</i>${sh != null && Math.abs(+sh - +ah) < 1e-9 ? ' · <b style="color:#9a6700">sample number, not yet checked</b>' : ''}</span>`; };
  const spd = (kind, idx, h) => lk ? `${num(h, +h < 0.01 ? 4 : 3)} h` : `<button type="button" class="link" data-ms="${kind}|${idx}" style="padding:0;font-weight:700">${num(h, +h < 0.01 ? 4 : 3)} h</button>`;
  const pace = h => (+h > 0 && 1 / +h >= 1) ? ` <span class="small muted">(1 ÷ ${num(h, +h < 0.01 ? 4 : 3)} = about ${num(1 / +h, 1 / +h >= 10 ? 0 : 1)} ${esc(it.unit)} an hour)</span>` : '';
  const n = (v, d = 2) => num(v, d), m = money, step = (txt, res, cls = '') => `<tr class="${cls}"><td>${txt}</td><td class="n">${res}</td></tr>`;
  const rl = (kind, id, txt, own) => lk ? `<b>${txt}</b>` : `<button type="button" class="link" data-mr="${kind}|${esc(id)}" style="padding:0;font-weight:700">${txt}</button>${own ? ' <span class="tag amber" style="font-size:10px">this estimate</span>' : ''}`;
  const src = tk ? `${{ map: '🛰 traced on the map', pdf: '📐 measured on the plans', typed: '⌨️ typed in' }[tk.src] || 'takeoff'}: <b>${esc(tk.name)}</b>` : 'typed on the line';
  let html = `<p class="small muted" style="margin-top:0">${esc(S.name)} · work type <b>${esc(wt)}</b>${lk ? ' · rates frozen when the quote was sent' : ' · tap any <u>blue number</u> to change it'}</p>
    <h4 style="margin:6px 0 2px">1. How much</h4><table class="t mathT" data-nosort><tbody>${step(`Quantity, ${src}`, `<b>${n(q)} ${esc(it.unit)}</b>`)}${tk && Math.abs(tk.val - q) > 0.001 ? step(`(the takeoff now says ${n(tk.val)} ${esc(tk.unit)}: pick it again on the line to update)`, '', 'small') : ''}</tbody></table>`;
  if (it.quick) {
    html += `<h4 style="margin:10px 0 2px">2. Price</h4><table class="t mathT" data-nosort><tbody>${step(`${n(q)} ${esc(it.unit)} × ${m(+it.price)} per ${esc(it.unit)} (quick line, typed price)`, `<b>${m(row.price)}</b>`)}
      ${+it.cost ? step(`Our cost: ${n(q)} × ${m(+it.cost)}`, m(k.total)) + step(`Margin: (${m(row.price)} − ${m(k.total)}) ÷ ${m(row.price)}`, `${row.price ? Math.round((row.price - k.total) / row.price * 1000) / 10 : 0}%`) : step('No cost typed, so no margin is worked out', '')}</tbody></table>`;
  } else {
    const lines = [];
    (it.lab || []).forEach((x, xi) => { const r = R(c, 'labour', x.r) || {}; lines.push({ grp: 'Labour', txt: `${esc(r.name || x.r)}: ${spd('lab', xi, x.h)} per ${esc(it.unit)}${pace(x.h)} × ${rl('labour', x.r, m(r.rate || 0) + '/h', ovrOf(est, 'labour', x.r))}${srcOf('lab', x)}`, why: `${n(x.h, +x.h < 0.01 ? 4 : 3)} × ${m(r.rate || 0)}`, per: (+x.h || 0) * (r.rate || 0), hrs: `${n(x.h, +x.h < 0.01 ? 4 : 3)} × ${n(q)} = ${n(q * (+x.h || 0), 1)} h` }); });
    if (it.crew) { const cr = R(c, 'crews', it.crew) || {}; lines.push({ grp: 'Labour', txt: `${esc(cr.name || 'Crew')}: ${n(it.crewH, 3)} h per ${esc(it.unit)} × ${m(crewRate(c, cr))}/h (crew rate = ${(cr.labour || []).map(x => `${x.n} × ${esc((R(c, 'labour', x.r) || {}).name || x.r)}`).concat((cr.equip || []).map(id => esc((R(c, 'equip', id) || {}).name || id))).join(' + ')})`, per: crewRate(c, cr) * (+it.crewH || 0), hrs: '' }); }
    (it.eq || []).forEach((x, xi) => { const r = R(c, 'equip', x.r) || {}; lines.push({ grp: 'Equipment', txt: `${esc(r.name || x.r)}: ${spd('eq', xi, x.h)} per ${esc(it.unit)}${pace(x.h)} × ${rl('equip', x.r, m(r.rate || 0) + '/h', ovrOf(est, 'equip', x.r))}${srcOf('eq', x)}`, why: `${n(x.h, +x.h < 0.01 ? 4 : 3)} × ${m(r.rate || 0)}`, per: (+x.h || 0) * (r.rate || 0), hrs: `${n(x.h, +x.h < 0.01 ? 4 : 3)} × ${n(q)} = ${n(q * (+x.h || 0), 1)} h` }); });
    (it.mat || []).forEach(x => { const r = R(c, 'mats', x.r) || {}, w = +r.waste || 0; lines.push({ grp: 'Materials', txt: `${esc(r.name || x.r)}: ${n(x.q, 3)} ${esc(r.unit || '')} per ${esc(it.unit)}${w ? ` + ${rl('mats', x.r, w + '% waste', ovrOf(est, 'mats', x.r))}` : ''} × ${rl('mats', x.r, m(r.cost || 0) + '/' + esc(r.unit || ''), ovrOf(est, 'mats', x.r))}`, why: `${n(x.q, 3)}${w ? ` × ${n(1 + w / 100, 2)}` : ''} × ${m(r.cost || 0)}`, per: (+x.q || 0) * (r.cost || 0) * (1 + w / 100), hrs: `${n(x.q, 3)}${w ? ` × ${n(1 + w / 100, 2)}` : ''} × ${n(q)} = ${n(q * (+x.q || 0) * (1 + w / 100), 2)} ${esc(r.unit || '')} to order` }); });
    if (+it.sub) lines.push({ grp: 'Sub-contract', txt: `Sub-contract / other: ${m(+it.sub)} per ${esc(it.unit)}`, per: +it.sub, hrs: '' });
    const perU = lines.reduce((a, x) => a + x.per, 0), mk = (c.mk[wt] ?? 25);
    html += `<h4 style="margin:10px 0 2px">2. Cost of one ${esc(it.unit)} <span class="small muted" style="font-weight:400">· hours per ${esc(it.unit)} × the hourly rate</span></h4><table class="t mathT" data-nosort><tbody>${lines.map(x => step(`<span class="small muted">${x.grp}</span><br>${x.txt}`, `${x.why ? `<span class="small muted">${x.why} =</span><br>` : ''}${m(x.per)}`)).join('') || step('Nothing in this line yet: tap ⚙️ to add labour, equipment or materials', '')}
      ${step(`<b>Cost per ${esc(it.unit)}</b>: ${lines.map(x => m(x.per)).join(' + ')}`, `<b>${m(perU)}</b>`, 'tot')}</tbody></table>
      <h4 style="margin:10px 0 2px">3. Times the quantity</h4><table class="t mathT" data-nosort><tbody>${lines.map(x => step(`${x.grp}: ${m(x.per)} × ${n(q)}${x.hrs ? ` <span class="small muted">(${x.hrs})</span>` : ''}`, m(x.per * q))).join('')}
      ${step(`<b>Line cost</b>: ${m(perU)} × ${n(q)} ${esc(it.unit)}`, `<b>${m(k.total)}</b>`, 'tot')}${k.hrs ? step(`Crew hours for this line`, `${n(k.hrs, 1)} h`) : ''}</tbody></table>
      <h4 style="margin:10px 0 2px">4. Markup and price</h4><table class="t mathT" data-nosort><tbody>${step(`Markup for ${esc(wt)}: ${rl('mk', wt, mk + '%', est.ovr && est.ovr.mk && est.ovr.mk[wt] != null)}`, '')}
      ${step(`<b>Price</b>: ${m(k.total)} × (1 + ${mk}%)`, `<b>${m(row.price)}</b>`, 'tot')}${step(`Unit price on the quote: ${m(row.price)} ÷ ${n(q)}`, `${m(row.unit)} / ${esc(it.unit)}`)}
      ${step(`Profit on this line: ${m(row.price)} − ${m(k.total)}`, m(row.price - k.total))}${step(`Margin: profit ÷ price <span class="small muted">(a ${mk}% markup is a ${row.price ? Math.round((row.price - k.total) / row.price * 1000) / 10 : 0}% margin)</span>`, `${row.price ? Math.round((row.price - k.total) / row.price * 1000) / 10 : 0}%`)}</tbody></table>`;
  }
  html += `<p class="small muted" style="margin:10px 0 0">Then every line is added up${+est.cont ? `, plus ${est.cont}% contingency` : ''}, for the estimate’s price before GST (${money(T.price)}), and 5% GST goes on top.${lk ? '' : ' Hours per unit are changed with ⚙️ on the line; rates and markups live in Estimates → ⚙️ Rates.'}</p>`;
  const d = X.dialog(`🧮 ${it.desc || 'Line'}`, html, [{ label: '🖨 Print', run: () => { const w = docWin('Math'); if (w) { w.document.write(`<!doctype html><title>${esc(it.desc)}</title><style>body{font:12px Arial;margin:24px}table{width:100%;border-collapse:collapse;margin-bottom:6px}td{border-bottom:1px solid #ddd;padding:4px}td.n{text-align:right;white-space:nowrap}tr.tot td{border-top:1.5px solid #333;font-weight:700}button{all:unset;font-weight:700}.tag{display:none}</style><h2>${esc(est.no)} · ${esc(it.desc)}</h2>${html}`); w.document.close(); setTimeout(() => w.print(), 300); } } }, { label: 'Close' }]);
  $$('[data-mr]', d.el || document).forEach(b => b.onclick = () => { const [kind, id] = b.dataset.mr.split('|'); rateEdit(est, kind, id, () => mathView(est, sid, iid)); });
  $$('[data-ms]', d.el || document).forEach(b => b.onclick = () => { const [kind, xi] = b.dataset.ms.split('|'); speedEdit(est, S, it, kind, +xi, asm, () => mathView(est, sid, iid)); });
}
// How fast: "how many m² an hour" (the app works out hours per unit = 1 ÷ that). For this line, or this line and the assembly (every new estimate).
function speedEdit(est, S, it, kind, xi, asm, back) {
  const c = ratesOf(est), x = it[kind][xi], who = (R(c, kind === 'lab' ? 'labour' : 'equip', x.r) || {}).name || x.r, cur = +x.h > 0 ? Math.round(1 / x.h * 10) / 10 : '';
  X.dialog(`How fast: ${who}`, `<p class="small muted" style="margin-top:0">${esc(it.desc)}</p><label class="f" for="spV">How many ${esc(it.unit)} an hour?</label><input id="spV" type="number" step="any" value="${esc(cur)}">
    <p class="small" id="spT"></p><p class="small muted">Tip: from a real job, area ÷ hours it took. 300 m² in 2.5 hours = 120 m² an hour.</p>
    <label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="radio" name="spS" value="line" checked style="width:auto;margin:0"> Just this line</label>
    ${asm ? `<label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="radio" name="spS" value="asm" style="width:auto;margin:0"> This line and the assembly <i>${esc(asm.name)}</i> (every new estimate)</label>` : ''}`,
    [{ label: 'Cancel', run: dd => { dd.close(); back(); } }, { label: 'Save', cls: 'primary', run: async dd => { const v = +$('#spV').value; if (!(v > 0)) return toast('Type how many an hour', 'bad');
      const h = Math.round(1 / v * 100000) / 100000; it[kind][xi] = { ...x, h }; saveEst(est, { log: [...(est.log || []), { at: Date.now(), by: X.me(), t: `${who} on “${it.desc}”: ${v} ${it.unit} an hour` }] }, true);
      if (asm && (document.querySelector('input[name="spS"]:checked') || {}).value === 'asm') { await saveCfg({ asm: cfg().asm.map(a => a.id === asm.id ? { ...a, [kind]: (a[kind] || []).map(y => y.r === x.r ? { ...y, h } : y) } : a) }); toast('Saved on this line and in the assembly'); } else toast('Saved on this line');
      dd.close(); X.draw(); back(); } }]);
  const t = () => { const v = +$('#spV').value; $('#spT').textContent = v > 0 ? `= 1 ÷ ${v} = ${num(1 / v, 4)} h per ${it.unit}` : ''; }; $('#spV').oninput = t; t();
}
// Change one rate from the math view: just this estimate, or the rate sheet (every new estimate).
function rateEdit(est, kind, id, back) {
  const c = ratesOf(est), base = cfg(), it = kind === 'mk' ? null : R(c, kind, id), name = kind === 'mk' ? `Markup for ${id}` : it ? it.name : id;
  const cur = kind === 'mk' ? (c.mk[id] ?? 25) : kind === 'mats' ? it.cost : it.rate, sheet = kind === 'mk' ? (base.mk[id] ?? 25) : kind === 'mats' ? (R(base, 'mats', id) || {}).cost : (R(base, kind, id) || {}).rate;
  X.dialog(`Change: ${name}`, `<label class="f" for="reV">${kind === 'mk' ? 'Markup %' : kind === 'mats' ? `Cost per ${esc(it.unit)} ($)` : 'Rate per hour ($)'}</label><input id="reV" type="number" step="any" value="${esc(cur)}">
    ${kind === 'mats' ? `<label class="f" for="reW">Waste %</label><input id="reW" type="number" step="any" value="${esc(it.waste || 0)}">` : ''}
    <p class="small muted">Rate sheet: ${kind === 'mk' ? sheet + '%' : money(sheet || 0)}${cur != sheet ? ' · this estimate uses its own number' : ''}</p>
    <label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="radio" name="reS" value="est" checked style="width:auto;margin:0"> Just this estimate</label>
    <label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="radio" name="reS" value="all" style="width:auto;margin:0"> The rate sheet: every new estimate (and drafts that don’t have their own number)</label>`,
    [{ label: 'Cancel', run: dd => { dd.close(); back(); } }, ...(est.ovr && est.ovr[kind] && est.ovr[kind][id] != null ? [{ label: 'Back to the rate sheet', run: dd => { delete est.ovr[kind][id]; saveEst(est, { ovr: est.ovr }, true); dd.close(); X.draw(); back(); } }] : []),
     { label: 'Save', cls: 'primary', run: async dd => { const v = +$('#reV').value; if (!(v >= 0) || $('#reV').value === '') return toast('Type a number', 'bad');
      const val = kind === 'mats' ? { cost: v, waste: +$('#reW').value || 0 } : v, where = (document.querySelector('input[name="reS"]:checked') || {}).value;
      if (where === 'all') { const patch = kind === 'mk' ? { mk: { ...base.mk, [id]: v } } : { [kind]: base[kind].map(x => x.id === id ? { ...x, ...(kind === 'mats' ? val : { rate: v }) } : x) };
        await saveCfg(patch); if (est.ovr && est.ovr[kind]) { delete est.ovr[kind][id]; saveEst(est, { ovr: est.ovr }, true); } toast(`${name}: changed in the rate sheet`); }
      else { const o = { ...(est.ovr || {}) }; o[kind] = { ...(o[kind] || {}), [id]: val }; saveEst(est, { ovr: o, log: [...(est.log || []), { at: Date.now(), by: X.me(), t: `${name} set to ${kind === 'mk' ? v + '%' : money(v)} for this estimate` }] }, true); toast(`${name}: changed for this estimate only`); }
      dd.close(); X.draw(); back(); } }]);
}

/* ---------- Won: make it a job in Jobs (quote → job). The estimate's hours and cost become the job's budget. ---------- */
async function wonToJob(est) {
  const T = estTotals(est), scope = T.secs.filter(x => !x.s.opt).map(x => `${x.s.name}: ${x.items.map(y => `${y.it.desc} (${num(y.it.qty)} ${y.it.unit})`).join('; ')}`).join('\n');
  X.dialog(`Won: ${est.no}`, `<p>Makes a job in <b>Jobs</b> for ${esc(est.client || 'the customer')} at ${money(T.price)} before GST, with the scope and the estimate’s hours as its budget.</p>
    <label class="f" for="wjT">Job type</label><select id="wjT"><option>Construction</option><option>Landscape Maintenance</option><option>Snow Removal</option></select>
    <label class="f" for="wjR">Billing terms</label><select id="wjR">${['Progress / Milestone', 'On Completion', 'Per Quote', 'Hourly', 'Per Visit', 'Other'].map(x => `<option>${x}</option>`).join('')}</select>
    ${(() => { const site = est.siteId && (X.sites() || {})[est.siteId]; if (site) return `<p class="small">📍 Linked to <b>${esc(site.name)}</b>${site.jobCode ? ' · ' + esc(site.jobCode) : ''} in the Address Book.</p>`;
      const isNewCl = est.client && !clientNames().some(n => n.toLowerCase() === est.client.trim().toLowerCase());
      return `<div class="qjsec" style="margin-top:6px;border-left:4px solid var(--accent);padding-left:10px"><b>📍 New site for the Address Book</b>${isNewCl ? ` · <span class="tag amber">new customer: ${esc(est.client)} is added to Customers</span>` : ''}
        <div class="two"><div><label class="f" for="wjSN">Site name</label><input id="wjSN" value="${esc(est.addr || est.title)}"></div><div><label class="f" for="wjSC">Job code <span class="small muted">· next free one</span></label><input id="wjSC" value="${esc(est.client ? nextJobCode(est.client) : '')}" style="text-transform:uppercase;max-width:160px"></div></div>
        <label class="f" for="wjSA">Address</label><input id="wjSA" value="${esc(est.addr || '')}"><p class="small muted" style="margin:4px 0 0">The job, crew visits and field tickets all link to this site.</p></div>`; })()}
    ${X.canProj && X.canProj() && X.makeProject ? `<div class="qjsec" style="margin-top:10px"><label class="chk" style="font-weight:700"><input type="checkbox" id="wjP" style="width:auto"> 🏗️ Manage as a project</label>
      <p class="small muted" style="margin:2px 0 6px">For bigger jobs: also makes a project in Project Management with a schedule, budget and progress billing, linked to this job. The job is then billed by progress bills in Project Management, not “Ready to invoice” in Jobs. Leave it off for small jobs.</p>
      <div id="wjPBox" hidden><div class="two"><div><label class="f" for="wjS">Start</label><input id="wjS" type="date" value="${today()}"></div><div><label class="f" for="wjF">Finish (planned)</label><input id="wjF" type="date"></div></div>
      <label class="f" for="wjH">Holdback % <span class="small muted">· 0 if none; you can set it later</span></label><input id="wjH" inputmode="decimal" placeholder="Set from your contract" style="max-width:200px"></div></div>` : ''}`,
    [{ label: 'Cancel' }, { label: 'Make the job', cls: 'primary', run: async d => {
      // New address: add the site (and the customer, if new) first, so the job is linked from the start.
      if (!(est.siteId && (X.sites() || {})[est.siteId])) {
        if (!est.client) return toast('Put the customer on the estimate first', 'bad');
        const nm = $('#wjSN').value.trim(), ad = $('#wjSA').value.trim(), code = $('#wjSC').value.trim().toUpperCase();
        if (!nm || !ad) return toast('Give the new site a name and an address', 'bad');
        if (!/^[A-Z]{3}-\d{4}$/.test(code)) return toast('Job codes look like ADV-0012: 3 letters, a dash and 4 numbers', 'bad');
        const taken = Object.values(X.sites() || {}).find(x => String(x.jobCode || '').toUpperCase() === code); if (taken) return toast(`${code} is already ${taken.name}. Use the next number.`, 'bad');
        let id = slug(nm) || 'site'; while ((X.sites() || {})[id]) id += '-2';
        const ns = { name: nm, owner: est.client, billTo: '', addresses: [ad], lat: null, lon: null, q: null, pinExact: false, jobCode: code, notes: 'Added from estimate ' + est.no };
        const ops = [{ op: 'set', path: 'sites/' + id, data: ns }];
        if (!clientNames().some(n => n.toLowerCase() === est.client.trim().toLowerCase())) ops.push({ op: 'set', path: 'clients/cl-' + (slug(est.client) || id), data: { name: est.client.trim(), contacts: [], props: [], notes: '', at: Date.now(), by: X.me() } });
        try { await X.backend.batch(ops); (X.sites() || {})[id] = { id, ...ns }; await saveEst(est, { siteId: id, jobCode: code, addr: ad }, true); } catch (e) { return toast(errText(e), 'bad'); }
      }
      const site = (X.sites() || {})[est.siteId];
      const job = { name: site ? site.name : est.addr ? `${est.client ? est.client + ' – ' : ''}${est.addr}` : est.title, client: est.client || '', jobType: $('#wjT').value, terms: $('#wjR').value, desc: `${est.title} – ${est.no}, ${money(T.price)} before GST\n${scope}`, status: est.jobCode ? 'Approved' : 'Quote Sent',
        jobCode: est.jobCode || '', siteId: est.siteId || '', addr: est.addr || '', bill: '', invDate: '', notes: est.notes || '', created: today(), src: 'estimate', est: { id: est.id, no: est.no, price: T.price, cost: T.cost, hrs: Math.round(T.hrs * 10) / 10 },
        by: X.me(), at: Date.now(), log: [{ by: X.me(), at: Date.now(), note: 'From estimate ' + est.no }] };
      const asProj = !!($('#wjP') && $('#wjP').checked), ps = asProj ? $('#wjS').value : '', pf = asProj ? $('#wjF').value : '';
      if (asProj && ps && pf && pf < ps) return toast('The finish is before the start', 'bad');
      try { const jid = X.backend.newId('oneoffs'); await X.backend.set('oneoffs/' + jid, job); await saveEst(est, { status: 'Won', wonAt: Date.now(), job: jid, log: [...(est.log || []), { at: Date.now(), by: X.me(), t: 'Won: job made' + (asProj ? ' and managed as a project' : '') }] }, true);
        let r = null; if (asProj) { r = await X.makeProject({ est: { ...est, job: jid }, jobId: jid, start: ps, end: pf || '', holdPct: $('#wjH').value.trim() === '' ? null : +$('#wjH').value }); est.project = r.id; est.projNo = r.no; }
        d.close(); toast(r ? `Job made, and project ${r.no} set up in Project Management` : 'Job made in Jobs'); X.draw(); if (r && X.openProject) X.openProject(r.id); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  { const pb = $('#wjP'); if (pb) pb.onchange = () => { $('#wjPBox').hidden = !pb.checked; }; }
}

/* ---------- Prints ---------- */
function printQuote(est) {
  const T = estTotals(est), co = X.company() || {}, lay = est.layout || 'lines', sec = T.secs.filter(x => x.items.length);
  const linesT = x => `<table class="t" style="table-layout:fixed"><colgroup><col><col style="width:70px"><col style="width:70px"><col style="width:110px"><col style="width:110px"></colgroup><thead><tr><th>Item</th><th class="n">Qty</th><th>Unit</th><th class="n">Unit price</th><th class="n">Amount</th></tr></thead><tbody>${x.items.map(y => `<tr><td>${esc(y.it.desc)}</td><td class="n">${num(y.it.qty)}</td><td>${esc(y.it.unit)}</td><td class="n">${money(y.unit)}</td><td class="n">${money(y.price)}</td></tr>`).join('')}<tr><td colspan="4" style="text-align:right"><b>${esc(x.s.name)}${x.s.opt ? ' (optional)' : ''}</b></td><td class="n"><b>${money(x.price)}</b></td></tr></tbody></table>`;
  const secT = x => `<tr><td><b>${esc(x.s.name)}</b>${x.s.opt ? ' <i>(optional, not in the total)</i>' : ''}<div style="font-size:10.5px;color:#444">${x.items.map(y => `${esc(y.it.desc)} – ${num(y.it.qty)} ${esc(y.it.unit)}`).join('<br>')}</div></td><td class="n"><b>${money(x.price)}</b></td></tr>`;
  const body = lay === 'lines' ? sec.map(x => `<h3 style="margin:12px 0 4px">${esc(x.s.name)}${x.s.opt ? ' <span style="font-weight:400">(optional)</span>' : ''}</h3>${linesT(x)}`).join('')
    : lay === 'sections' ? `<table class="t"><thead><tr><th>Scope</th><th class="n">Amount</th></tr></thead><tbody>${sec.map(secT).join('')}</tbody></table>`
    : `<h3 style="margin:12px 0 4px">Scope of work</h3><ul>${sec.filter(x => !x.s.opt).map(x => `<li><b>${esc(x.s.name)}:</b> ${x.items.map(y => `${esc(y.it.desc)} (${num(y.it.qty)} ${esc(y.it.unit)})`).join('; ')}</li>`).join('')}</ul>${sec.some(x => x.s.opt) ? `<h3 style="margin:12px 0 4px">Optional extras</h3><ul>${sec.filter(x => x.s.opt).map(x => `<li>${esc(x.s.name)}: ${money(x.price)}</li>`).join('')}</ul>` : ''}`;
  const list = t => String(t || '').split('\n').map(s => s.trim()).filter(Boolean);
  printDoc(`Quote ${est.no}`, `<section class="pg">${header('Quote ' + esc(est.no), esc(dLong(est.date)) + (est.valid ? ` · valid ${est.valid} days, until ${esc(dLong(addD(est.date, est.valid)))}` : ''), co)}
    <table style="width:100%;margin:6px 0 10px"><tr><td style="vertical-align:top;width:50%"><b>For</b><br>${esc(est.client || '')}<br>${esc(est.addr || '')}</td><td style="vertical-align:top"><b>Job</b><br>${esc(est.title)}${est.jobCode ? '<br>Job ' + esc(est.jobCode) : ''}</td></tr></table>
    ${est.notes ? `<p style="white-space:pre-wrap">${esc(est.notes)}</p>` : ''}${body}
    <table style="width:100%;margin-top:12px"><tr><td></td><td style="width:260px"><table class="t"><tbody>${T.cont ? '' : ''}<tr><td>Total before GST</td><td class="n"><b>${money(T.price)}</b></td></tr><tr><td>GST (5%)</td><td class="n">${money(T.gst)}</td></tr><tr><td><b>Total</b></td><td class="n"><b>${money(T.total)}</b></td></tr></tbody></table></td></tr></table>
    ${list(est.incl).length ? `<h3 style="margin:12px 0 2px">Included</h3><ul>${list(est.incl).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${list(est.excl).length ? `<h3 style="margin:10px 0 2px">Not included</h3><ul>${list(est.excl).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${est.terms ? `<h3 style="margin:10px 0 2px">Payment terms</h3><p style="white-space:pre-wrap;margin:0">${esc(est.terms)}</p>` : ''}
    <div style="margin-top:28px;display:flex;gap:30px"><div style="flex:1">Accepted by (name): ______________________________</div><div style="flex:1">Signature: ______________________ Date: __________</div></div></section>`);
}
function printInternal(est) {
  const T = estTotals(est), c = ratesOf(est);
  // Portrait: a narrow Item column so long descriptions wrap, small money columns, and a bold band for each section.
  const css = `<style>.eis{width:100%;border-collapse:collapse;table-layout:fixed;font-size:9.5px;margin:0 0 4px}.eis th{font-size:8.5px;text-transform:uppercase;letter-spacing:.3px;color:#1f3b2d;text-align:left;padding:3px 4px;border-bottom:1.5px solid #1f3b2d}
    .eis td{padding:4px;border-bottom:1px solid #dfe5e0;vertical-align:top;overflow-wrap:anywhere}.eis .n{text-align:right;white-space:nowrap}.eis .ci{font-size:8px;color:#666;margin-top:2px;line-height:1.3}
    .eis col.c1{width:34%}.eis tr.st td{-webkit-print-color-adjust:exact;print-color-adjust:exact;border-top:1.5px solid #1f3b2d;border-bottom:0;font-weight:700;background:#f2f6f3}
    .eiband{-webkit-print-color-adjust:exact;print-color-adjust:exact;display:flex;justify-content:space-between;align-items:baseline;gap:10px;background:#1f3b2d;color:#fff;padding:5px 8px;margin:16px 0 0;border-radius:3px;break-after:avoid;page-break-after:avoid}
    .eiband b{font-size:12px}.eiband span{font-size:9.5px;opacity:.9}.eiband.opt{background:#8a6d1f}.eisec{break-inside:auto}.eisec thead{display:table-header-group}
    .eisum{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:14px 0 6px}.eisum div{border:1px solid #cfd8d1;border-radius:4px;padding:5px 7px}.eisum span{display:block;font-size:8px;text-transform:uppercase;color:#666}.eisum b{font-size:12px}</style>`;
  printDoc(`Estimate sheet ${est.no}`, `<section class="pg">${css}${header('Estimate sheet (internal) · ' + esc(est.no), esc(est.title) + ' · ' + esc(est.client || ''), X.company() || {})}
    <div class="eisum"><div><span>Price before GST</span><b>${money(T.price)}</b></div><div><span>Our cost</span><b>${money(T.cost)}</b></div><div><span>Margin</span><b>${Math.round(T.margin * 100)}%</b></div><div><span>Hours</span><b>${num(T.hrs, 1)} labour · ${num(T.eqh, 1)} equip.</b></div></div>
    ${T.secs.map(x => `<div class="eisec"><div class="eiband ${x.s.opt ? 'opt' : ''}"><b>${esc(x.s.name)}${x.s.opt ? ' (optional, not in the total)' : ''}</b><span>${esc(x.s.wt)} · markup ${c.mk[x.s.wt] ?? 25}% · ${num(x.hrs, 1)} h · <b style="font-size:11px">${money(x.price)}</b></span></div>
      <table class="eis"><colgroup><col class="c1"><col><col><col><col><col><col><col><col></colgroup><thead><tr><th>Item</th><th class="n">Qty</th><th class="n">Lab h</th><th class="n">Labour</th><th class="n">Equip.</th><th class="n">Materials</th><th class="n">Sub</th><th class="n">Cost</th><th class="n">Price</th></tr></thead><tbody>
      ${x.items.map(y => `<tr><td>${esc(y.it.desc)}<div class="ci">${esc(compTxt(y.it, c))}</div></td><td class="n">${num(y.it.qty)} ${esc(y.it.unit)}</td><td class="n">${num(y.k.hrs, 1)}</td><td class="n">${money(y.k.lab + y.k.crew)}</td><td class="n">${money(y.k.eq)}</td><td class="n">${money(y.k.mat)}</td><td class="n">${money(y.k.sub)}</td><td class="n">${money(y.k.total)}</td><td class="n"><b>${money(y.price)}</b></td></tr>`).join('')}
      <tr class="st"><td>Section total</td><td></td><td class="n">${num(x.hrs, 1)}</td><td class="n">${money(x.items.reduce((a, y) => a + y.k.lab + y.k.crew, 0))}</td><td class="n">${money(x.items.reduce((a, y) => a + y.k.eq, 0))}</td><td class="n">${money(x.items.reduce((a, y) => a + y.k.mat, 0))}</td><td class="n">${money(x.items.reduce((a, y) => a + y.k.sub, 0))}</td><td class="n">${money(x.cost)}</td><td class="n">${money(x.price)}</td></tr></tbody></table></div>`).join('')}
    <p style="margin-top:12px"><b>Cost ${money(T.cost)}</b>${T.cont ? ` (contingency ${money(T.cont)})` : ''} · <b>Price ${money(T.price)}</b> · margin ${Math.round(T.margin * 100)}% · ${num(T.hrs, 1)} labour h · ${num(T.eqh, 1)} equipment h</p>
    <div class="eiband" style="background:#4a5a50"><b>Takeoff</b></div><ul style="margin:6px 0">${(est.takeoffs || []).map(t => `<li>${esc(t.name)}: ${num(t.val)} ${esc(t.unit)} (${esc({ map: 'map', pdf: 'plans', typed: 'typed' }[t.src] || t.src)})</li>`).join('') || '<li>None</li>'}</ul></section>`);
}

/* ---------- Rates & assemblies ---------- */
function ratesView(el) {
  const c = cfg();
  const tbl = (kind, cols) => `<div class="tscroll"><table class="t"><thead><tr>${cols.map(x => `<th>${x[1]}</th>`).join('')}<th></th></tr></thead><tbody>${(c[kind] || []).map((r, i) => `<tr>${cols.map(([k, , t]) => `<td><input data-rt="${kind}|${i}|${k}" value="${esc(r[k] ?? '')}" ${t === 'n' ? 'type="number" step="any" style="width:100px"' : ''}></td>`).join('')}<td><button class="link small" type="button" data-rx="${kind}|${i}">✕</button></td></tr>`).join('')}</tbody></table></div><button class="btn sm" type="button" data-ra="${kind}">+ Add</button>`;
  el.innerHTML = `<div class="card"><button class="btn sm" type="button" id="rtBack">‹ Estimates</button><h2 style="margin:8px 0 2px">Rates & assemblies</h2><p class="small muted" style="margin:0">Changes save as you go and apply to drafts right away. Sent quotes keep the rates they were sent with. ${E.cfg && E.cfg.saved ? '' : '<b>These are sample numbers: replace them with yours.</b>'}</p></div>
    <div class="card"><h3 style="margin-top:0">Labour rates by trade ($ per hour)</h3><p class="small muted" style="margin-top:0">Your costed rate for each kind of worker (what an hour costs the company with WCB, CPP/EI and vacation), not anyone’s pay. Markup goes on top.</p>${tbl('labour', [['name', 'Trade'], ['rate', '$/h', 'n']])}</div>
    <div class="card"><h3 style="margin-top:0">Crews</h3><p class="small muted" style="margin-top:0">A crew rate is its people plus its equipment, per hour.</p>${(c.crews || []).map((cr, i) => `<p style="margin:4px 0"><b>${esc(cr.name)}</b>: ${cr.labour.map(x => `${x.n} × ${esc((R(c, 'labour', x.r) || {}).name || x.r)}`).join(', ')}${cr.equip.length ? ' + ' + cr.equip.map(id => esc((R(c, 'equip', id) || {}).name || id)).join(', ') : ''} = <b>${money(crewRate(c, cr))}/h</b> <button class="link small" type="button" data-crx="${i}">remove</button></p>`).join('')}<button class="btn sm" type="button" id="crAdd">+ Crew</button></div>
    <div class="card"><h3 style="margin-top:0">Equipment ($ per hour, without operator)</h3><p class="small muted" style="margin-top:0">From the Alberta guide rates you use, plus what you add on. Note where each came from.</p>${tbl('equip', [['name', 'Equipment'], ['rate', '$/h', 'n'], ['src', 'Source (e.g. guide 2026 + 10%)']])}</div>
    <div class="card"><h3 style="margin-top:0">Materials (your cost)</h3>${tbl('mats', [['name', 'Material'], ['unit', 'Unit'], ['cost', '$ per unit', 'n'], ['waste', 'Waste %', 'n']])}</div>
    <div class="card"><h3 style="margin-top:0">Markup by work type (%)</h3><div class="ee-grid">${WORK.map(w => `<label>${esc(w)}<input type="number" step="0.5" data-mk="${esc(w)}" value="${esc(c.mk[w] ?? 25)}"></label>`).join('')}</div><p class="small muted">Markup on cost. 25% markup is a 20% margin; 33% markup is a 25% margin.</p></div>
    <div class="card"><h3 style="margin-top:0">Assembly library (${c.asm.length})</h3><p class="small muted" style="margin-top:0">What one unit takes. The hours are starting points for an average crew: after a few jobs, compare with the field tickets and adjust.</p>
      ${WORK.map(w => { const l = c.asm.filter(a => a.wt === w); return l.length ? `<h4 style="margin:10px 0 4px">${esc(w)}</h4>${l.map(a => `<div class="row" style="justify-content:space-between;gap:8px;border-top:1px solid var(--line);padding:5px 0"><div><b>${esc(a.name)}</b> <span class="small muted">per ${esc(a.unit)}</span><div class="small muted">${esc(compTxt({ ...a, unit: '' }, c))} · cost ${money(itemCost({ ...a, qty: 1 }, c).total)} per ${esc(a.unit)}${a.note ? ' · ' + esc(a.note) : ''}</div></div><button class="link small" type="button" data-asx="${a.id}">remove</button></div>`).join('')}` : ''; }).join('')}
      <p class="small muted">To add one, build a custom line in an estimate and tick “Also save this to the assembly library”.</p></div>
    <div class="card"><h3 style="margin-top:0">Quote defaults</h3><label>Payment terms<textarea rows="2" data-rd="terms">${esc(c.terms)}</textarea></label><div class="two"><label>Included<textarea rows="4" data-rd="incl">${esc(c.incl)}</textarea></label><label>Not included<textarea rows="4" data-rd="excl">${esc(c.excl)}</textarea></label></div></div>`;
  const re = () => ratesView(el);
  $('#rtBack', el).onclick = () => X.draw();
  $$('[data-rt]', el).forEach(i => i.onchange = () => { const [k, n, f] = i.dataset.rt.split('|'), l = cfg()[k].map(x => ({ ...x })); l[+n][f] = i.type === 'number' ? +i.value || 0 : i.value; saveCfg({ [k]: l }); });
  $$('[data-rx]', el).forEach(b => twoTap(b, 'Tap again', () => { const [k, n] = b.dataset.rx.split('|'), l = cfg()[k].filter((_, i) => i !== +n); saveCfg({ [k]: l }).then(re); }));
  $$('[data-ra]', el).forEach(b => b.onclick = () => { const k = b.dataset.ra, blank = k === 'mats' ? { id: nid(), name: 'New material', unit: 'each', cost: 0, waste: 0 } : { id: nid(), name: k === 'labour' ? 'New trade' : 'New equipment', rate: 0 }; saveCfg({ [k]: [...cfg()[k], blank] }).then(re); });
  $$('[data-mk]', el).forEach(i => i.onchange = () => saveCfg({ mk: { ...cfg().mk, [i.dataset.mk]: +i.value || 0 } }));
  $$('[data-rd]', el).forEach(i => i.onchange = () => saveCfg({ [i.dataset.rd]: i.value }));
  $$('[data-asx]', el).forEach(b => twoTap(b, 'Tap again', () => saveCfg({ asm: cfg().asm.filter(a => a.id !== b.dataset.asx) }).then(re)));
  $$('[data-crx]', el).forEach(b => twoTap(b, 'Tap again', () => saveCfg({ crews: cfg().crews.filter((_, i) => i !== +b.dataset.crx) }).then(re)));
  $('#crAdd', el).onclick = () => X.dialog('Crew', `<label class="f" for="crN">Name</label><input id="crN" placeholder="e.g. Hardscape crew">${c.labour.map(l => `<div class="row" style="gap:6px;margin:3px 0"><span style="flex:1">${esc(l.name)}</span><input type="number" min="0" data-crl="${l.id}" value="0" style="width:70px"></div>`).join('')}<label class="f">Equipment that goes with it</label><div class="tecrew">${c.equip.map(q => `<label class="chk"><input type="checkbox" data-cre="${q.id}"> ${esc(q.name)}</label>`).join('')}</div>`,
    [{ label: 'Cancel' }, { label: 'Add', cls: 'primary', run: d => { const name = $('#crN').value.trim(); if (!name) return toast('Name it', 'bad'); const cr = { id: nid(), name, labour: $$('[data-crl]').filter(x => +x.value > 0).map(x => ({ r: x.dataset.crl, n: +x.value })), equip: $$('[data-cre]:checked').map(x => x.dataset.cre) }; saveCfg({ crews: [...cfg().crews, cr] }).then(() => { d.close(); re(); }); } }]);
}

/* ---------- Takeoff on the satellite map: tap points to trace an area (m²) or a line (m), or drop counts ---------- */
const LEAF = 'https://unpkg.com/leaflet@1.9.4/dist/';
const loadLeaf = () => window.L ? Promise.resolve(window.L) : new Promise((ok, bad) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = LEAF + 'leaflet.css'; document.head.appendChild(l); const s = document.createElement('script'); s.src = LEAF + 'leaflet.js'; s.onload = () => ok(window.L); s.onerror = () => bad(new Error('The map needs an internet connection.')); document.head.appendChild(s); });
// Area of a small polygon on the earth (m²): project to metres around its middle, then the shoelace formula. Good to well under 1% for a site.
export function geoArea(pts) { if (pts.length < 3) return 0; const lat0 = pts.reduce((a, p) => a + p[0], 0) / pts.length * Math.PI / 180, R0 = 6371008.8;
  const xy = pts.map(([la, lo]) => [R0 * lo * Math.PI / 180 * Math.cos(lat0), R0 * la * Math.PI / 180]); let s = 0; xy.forEach((p, i) => { const q = xy[(i + 1) % xy.length]; s += p[0] * q[1] - q[0] * p[1]; }); return Math.abs(s) / 2; }
export function geoLen(pts) { const R0 = 6371008.8, rad = Math.PI / 180; let s = 0; for (let i = 1; i < pts.length; i++) { const [a1, o1] = pts[i - 1], [a2, o2] = pts[i], dA = (a2 - a1) * rad, dO = (o2 - o1) * rad, h = Math.sin(dA / 2) ** 2 + Math.cos(a1 * rad) * Math.cos(a2 * rad) * Math.sin(dO / 2) ** 2; s += 2 * R0 * Math.asin(Math.sqrt(h)); } return s; }
async function mapTakeoff(est, lk) {
  const ov = document.createElement('div'); ov.className = 'pdfv';
  ov.innerHTML = `<div class="pdfvh"><button class="btn sm" type="button" data-x>‹ Done</button><b class="pdfvt">🛰 ${esc(est.no)} · trace on the map</b></div>
    <div class="tkbar"><input id="tkA" placeholder="Find an address" value="${esc(est.addr || '')}" style="flex:1 1 220px;width:auto"><button class="btn sm" type="button" id="tkGo">Go</button>
      ${lk ? '<span class="small" style="color:#b45309"><b>View only:</b> this estimate has been sent, so it can’t be measured. Close this and tap <b>Back to draft</b> first.</span>' : `<span class="tkmodes"><button class="btn sm" type="button" data-tm="area">▱ Area</button><button class="btn sm" type="button" data-tm="line">⟋ Length</button><button class="btn sm" type="button" data-tm="count">• Count</button></span>`}
      <span id="tkInfo" class="small"></span><button class="btn sm" type="button" id="tkUndo" hidden>Undo point</button><button class="btn sm primary" type="button" id="tkSave" hidden>Save</button></div>
    <div id="tkMap" style="flex:1;min-height:300px"></div>
    <div class="tklist small" id="tkList"></div>`;
  document.body.appendChild(ov); document.body.style.overflow = 'hidden';
  const close = () => { ov.remove(); document.body.style.overflow = ''; X.draw(); };
  $('[data-x]', ov).onclick = close;
  let L; try { L = await loadLeaf(); } catch (e) { $('#tkMap', ov).innerHTML = `<p style="padding:20px">${esc(errText(e))}</p>`; return; }
  const st = (X.sites() || {})[est.siteId], start = st && st.lat != null ? [st.lat, st.lon] : [51.0447, -114.0719];
  const map = L.map($('#tkMap', ov), { maxZoom: 21 }).setView(start, st && st.lat != null ? 19 : 12);
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 21, maxNativeZoom: 19, attribution: 'Imagery © Esri, Maxar, Earthstar Geographics' }).addTo(map);
  const COL = { area: '#22c55e', line: '#f59e0b', count: '#38bdf8' }, layer = L.layerGroup().addTo(map);
  const drawSaved = () => { layer.clearLayers(); (est.takeoffs || []).filter(t => t.src === 'map' && t.geo).forEach(t => { const g = t.geo; const sh = t.kind === 'area' ? L.polygon(g, { color: COL.area, weight: 2 }) : t.kind === 'line' ? L.polyline(g, { color: COL.line, weight: 3 }) : L.layerGroup(g.map(p => L.circleMarker(p, { radius: 6, color: COL.count })));
    sh.addTo(layer); if (sh.bindTooltip) sh.bindTooltip(`${t.name}: ${num(t.val)} ${t.unit}`, { permanent: t.kind !== 'count', direction: 'center', className: 'tktip' }); });
    $('#tkList', ov).innerHTML = (est.takeoffs || []).filter(t => t.src === 'map').map(t => `<span class="tag" style="margin:2px">${esc(t.name)}: ${num(t.val)} ${esc(t.unit)}</span>`).join('') || 'Tap Area, Length or Count, then tap the map to trace. Zoom in close for accuracy.'; };
  drawSaved();
  if (st && st.lat != null) L.circleMarker(start, { radius: 5, color: '#fff' }).addTo(map);
  $('#tkGo', ov).onclick = async () => { const q = $('#tkA', ov).value.trim(); if (!q) return; try { const r = await (await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ca&q=' + encodeURIComponent(q))).json(); if (r[0]) map.setView([+r[0].lat, +r[0].lon], 19); else toast('Address not found: zoom there by hand', 'bad'); } catch (e) { toast('Couldn’t look that up', 'bad'); } };
  let mode = '', pts = [], tmp = null;
  const info = () => { const v = mode === 'area' ? geoArea(pts) : mode === 'line' ? geoLen(pts) : pts.length; $('#tkInfo', ov).innerHTML = mode ? `<b>${num(v, mode === 'count' ? 0 : 1)} ${mode === 'area' ? 'm²' : mode === 'line' ? 'm' : 'each'}</b> · ${pts.length} point${pts.length === 1 ? '' : 's'}` : ''; $('#tkUndo', ov).hidden = !pts.length; $('#tkSave', ov).hidden = !(mode === 'count' ? pts.length : pts.length >= (mode === 'area' ? 3 : 2)); return v; };
  const redraw = () => { if (tmp) map.removeLayer(tmp); tmp = !pts.length ? null : mode === 'area' ? L.polygon(pts, { color: COL.area, dashArray: '5 5' }) : mode === 'line' ? L.polyline(pts, { color: COL.line, dashArray: '5 5' }) : L.layerGroup(pts.map(p => L.circleMarker(p, { radius: 6, color: COL.count }))); if (tmp) tmp.addTo(map); info(); };
  $$('[data-tm]', ov).forEach(b => b.onclick = () => { mode = b.dataset.tm; pts = []; $$('[data-tm]', ov).forEach(x => x.classList.toggle('primary', x === b)); redraw(); });
  map.on('click', e => { if (!mode) return; pts.push([e.latlng.lat, e.latlng.lng]); redraw(); });
  $('#tkUndo', ov).onclick = () => { pts.pop(); redraw(); };
  $('#tkSave', ov).onclick = () => { const v = info(), unit = mode === 'area' ? 'm²' : mode === 'line' ? 'm' : 'each';
    X.dialog('Name this measurement', `<p><b>${num(v, 1)} ${unit}</b></p><label class="f" for="tkNm">What is it</label><input id="tkNm" placeholder="${mode === 'area' ? 'e.g. Front lawn' : mode === 'line' ? 'e.g. Fence line' : 'e.g. Trees to plant'}">`,
      [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: d => { const name = $('#tkNm').value.trim() || (mode === 'area' ? 'Area' : mode === 'line' ? 'Length' : 'Count'); addTake(est, { name, val: v, unit, src: 'map', kind: mode, geo: pts.map(p => [+p[0].toFixed(7), +p[1].toFixed(7)]) }); d.close(); pts = []; redraw(); drawSaved(); toast('Saved: ' + name); } }]); };
  setTimeout(() => map.invalidateSize(), 50);
}

/* ---------- Takeoff on PDF plans: set the scale from a known length, then trace areas, lengths and counts ---------- */
let pdfjsP = null;
const loadPdfjs = () => pdfjsP || (pdfjsP = new Promise((res, rej) => { if (window.pdfjsLib) return res(window.pdfjsLib); const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'; s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; res(window.pdfjsLib); }; s.onerror = () => { pdfjsP = null; rej(new Error('Couldn’t load the PDF reader.')); }; document.head.appendChild(s); }));
export const pxArea = pts => { let s = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; s += p[0] * q[1] - q[0] * p[1]; }); return Math.abs(s) / 2; };
export const pxLen = pts => pts.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
async function pdfTakeoff(est, lk) {
  const ov = document.createElement('div'); ov.className = 'pdfv';
  const plans = est.plans || [];
  ov.innerHTML = `<div class="pdfvh"><button class="btn sm" type="button" data-x>‹ Done</button><b class="pdfvt">📐 ${esc(est.no)} · measure the plans</b></div>
    <div class="tkbar"><select id="pdP" style="width:auto">${plans.map((p, i) => `<option value="${i}">${esc(p.name)}</option>`).join('')}<option value="new">+ Upload a plan (PDF)…</option></select><input type="file" id="pdF" accept="application/pdf,.pdf" hidden>
      <button class="btn sm" type="button" id="pdPrev">‹</button><span id="pdPg" class="small"></span><button class="btn sm" type="button" id="pdNext">›</button>
      <button class="btn sm" type="button" id="pdScale">📏 Set scale</button>${lk ? '' : '<span class="tkmodes"><button class="btn sm" type="button" data-pm="area">▱ Area</button><button class="btn sm" type="button" data-pm="line">⟋ Length</button><button class="btn sm" type="button" data-pm="count">• Count</button></span>'}
      <span id="pdInfo" class="small"></span><button class="btn sm" type="button" id="pdUndo" hidden>Undo point</button><button class="btn sm primary" type="button" id="pdSave" hidden>Save</button></div>
    <div class="pdfvp" id="pdWrap" style="position:relative"><p class="muted">${plans.length ? 'Opening…' : 'Upload the plan drawing (PDF) to start.'}</p></div>`;
  document.body.appendChild(ov); document.body.style.overflow = 'hidden';
  const close = () => { ov.remove(); document.body.style.overflow = ''; X.draw(); };
  $('[data-x]', ov).onclick = close;
  let pdf = null, page = 1, cur = 0, mode = '', pts = [], W = 0, H = 0, K = 1;   // K: screen pixels per stored unit (plans marked norm store PDF units)
  const plan = () => (est.plans || [])[cur], scale = () => ((plan() || {}).scales || {})[page];   // metres per pixel at our drawing width
  const svgPts = (p0, col, closeIt, dots) => { const p = p0.map(q => [q[0] * K, q[1] * K]); return p.length ? (dots ? '' : closeIt ? `<polygon points="${p.map(q => q.join(',')).join(' ')}" fill="${col}33" stroke="${col}" stroke-width="2"/>` : p.length > 1 ? `<polyline points="${p.map(q => q.join(',')).join(' ')}" fill="none" stroke="${col}" stroke-width="3"/>` : '') + p.map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="4" fill="${col}"/>`).join('') : ''; };
  const paintOver = () => { const sv = $('#pdSvg', ov); if (!sv) return; const saved = (est.takeoffs || []).filter(t => t.src === 'pdf' && t.pdf && t.pdf.plan === cur && t.pdf.page === page);
    sv.innerHTML = saved.map(t => svgPts(t.pdf.pts, t.kind === 'area' ? '#16a34a' : t.kind === 'line' ? '#d97706' : '#0284c7', t.kind === 'area', t.kind === 'count') + (t.pdf.pts[0] ? `<text x="${t.pdf.pts[0][0] * K + 6}" y="${t.pdf.pts[0][1] * K - 6}" font-size="13" font-weight="700" fill="#111" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(t.name)}: ${num(t.val)} ${esc(t.unit)}</text>` : '')).join('')
      + (mode ? svgPts(pts, mode === 'scale' ? '#dc2626' : mode === 'area' ? '#16a34a' : mode === 'line' ? '#d97706' : '#0284c7', mode === 'area', mode === 'count') : ''); info(); };
  const info = () => { const s = scale(); let txt = s ? `Scale set · ` : '<span style="color:#b91c1c">Set the scale first</span> · ';
    const v = mode === 'area' && s ? pxArea(pts) * s * s : mode === 'line' && s ? pxLen(pts) * s : mode === 'count' ? pts.length : null;
    if (v != null) txt += `<b>${num(v, mode === 'count' ? 0 : 1)} ${mode === 'area' ? 'm²' : mode === 'line' ? 'm' : 'each'}</b>`; if (mode === 'scale') txt = 'Tap both ends of something with a known length (a dimension line or the scale bar)';
    $('#pdInfo', ov).innerHTML = txt; $('#pdUndo', ov).hidden = !pts.length; $('#pdSave', ov).hidden = !(mode === 'scale' ? pts.length === 2 : mode === 'count' ? pts.length : s && pts.length >= (mode === 'area' ? 3 : 2)); return v; };
  const render = async () => { const wrap = $('#pdWrap', ov); if (!pdf) return; wrap.innerHTML = '<p class="muted">Drawing…</p>'; const pg = await pdf.getPage(page), vp0 = pg.getViewport({ scale: 1 }), w = Math.min(1400, Math.max(600, wrap.clientWidth - 20)), vp = pg.getViewport({ scale: w / vp0.width });
    W = vp.width; H = vp.height; K = (plan() || {}).norm ? W / vp0.width : 1; const cv = document.createElement('canvas'); cv.width = W; cv.height = H; await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
    wrap.innerHTML = `<div style="position:relative;width:${W}px;height:${H}px;background:#fff"><img src="${cv.toDataURL('image/jpeg', .85)}" width="${W}" height="${H}" alt="Plan page ${page}" style="display:block"><svg id="pdSvg" width="${W}" height="${H}" style="position:absolute;inset:0;cursor:crosshair"></svg></div>`;
    $('#pdPg', ov).textContent = `Page ${page} of ${pdf.numPages}`; const sv = $('#pdSvg', ov);
    sv.onclick = e => { if (!mode) return; const r = sv.getBoundingClientRect(); pts.push([Math.round((e.clientX - r.left) * W / r.width / K * 10) / 10, Math.round((e.clientY - r.top) * H / r.height / K * 10) / 10]); if (mode === 'scale' && pts.length > 2) pts = pts.slice(-2); paintOver(); };
    paintOver(); };
  const open = async () => { const p = plan(); if (!p) return; try { const lib = await loadPdfjs(), url = await fileURL(X.backend, p.fileId); pdf = await lib.getDocument({ url }).promise; page = 1; await render(); } catch (e) { $('#pdWrap', ov).innerHTML = `<p>${esc(errText(e))}</p>`; } };
  $('#pdP', ov).onchange = e => { if (e.target.value === 'new') { $('#pdF', ov).click(); e.target.value = String(cur); return; } cur = +e.target.value; pts = []; open(); };
  $('#pdF', ov).onchange = async e => { const f = e.target.files[0]; if (!f) return; $('#pdWrap', ov).innerHTML = '<p class="muted">Uploading…</p>'; try { const fid = X.backend.newId('sfiles'), r = await putFile(X.backend, fid, f); est.plans = [...(est.plans || []), { fileId: fid, parts: r.parts, name: f.name.replace(/\.pdf$/i, ''), scales: {}, norm: true }]; saveEst(est, {}, true);
    cur = est.plans.length - 1; const sel = $('#pdP', ov); sel.innerHTML = est.plans.map((p, i) => `<option value="${i}">${esc(p.name)}</option>`).join('') + '<option value="new">+ Upload a plan (PDF)…</option>'; sel.value = String(cur); open(); } catch (er) { toast(errText(er), 'bad'); } };
  $('#pdPrev', ov).onclick = () => { if (pdf && page > 1) { page--; pts = []; render(); } };
  $('#pdNext', ov).onclick = () => { if (pdf && page < pdf.numPages) { page++; pts = []; render(); } };
  const setMode = m => { mode = m; pts = []; $$('[data-pm]', ov).forEach(x => x.classList.toggle('primary', x.dataset.pm === m)); $('#pdScale', ov).classList.toggle('primary', m === 'scale'); paintOver(); };
  $('#pdScale', ov).onclick = () => setMode('scale');
  $$('[data-pm]', ov).forEach(b => b.onclick = () => { if (!scale() && b.dataset.pm !== 'count') { toast('Set the scale on this page first', 'bad'); return setMode('scale'); } setMode(b.dataset.pm); });
  $('#pdUndo', ov).onclick = () => { pts.pop(); paintOver(); };
  $('#pdSave', ov).onclick = () => {
    if (mode === 'scale') return X.dialog('How long is that?', '<label class="f" for="scV">Real length</label><div class="row" style="gap:6px"><input id="scV" type="number" step="any" style="width:120px"><select id="scU" style="width:auto"><option value="1">m</option><option value="0.3048">ft</option><option value="0.001">mm</option></select></div>',
      [{ label: 'Cancel' }, { label: 'Set scale', cls: 'primary', run: d => { const v = +$('#scV').value * +$('#scU').value; if (!v) return toast('Type the length', 'bad'); if (pts.length !== 2 || !pxLen(pts)) return toast('Tap both ends first', 'bad'); const p = plan(); p.scales = { ...(p.scales || {}), [page]: v / pxLen(pts) }; saveEst(est, {}, true); d.close(); setMode(''); toast('Scale set for this page'); } }]);
    const v = info(), unit = mode === 'area' ? 'm²' : mode === 'line' ? 'm' : 'each';
    X.dialog('Name this measurement', `<p><b>${num(v, 1)} ${unit}</b></p><label class="f" for="pdNm">What is it</label><input id="pdNm" placeholder="e.g. Patio">`,
      [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: d => { const name = $('#pdNm').value.trim() || 'Measurement'; addTake(est, { name, val: v, unit, src: 'pdf', kind: mode, pdf: { plan: cur, page, pts: pts.slice() } }); d.close(); pts = []; paintOver(); toast('Saved: ' + name); } }]);
  };
  if (plans.length) open();
}
