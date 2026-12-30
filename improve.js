// Safety → Action plan: the yearly HSE evaluation, the action plan with quarterly check-ins, and the annual trend report.
// From the "HSE Administration & Continuous Improvement" policy; answers COR audit questions 10.2, 10.3, 10.5 and 10.6.
// One doc per year: coraudit/plan-YYYY = { year, eval: { date, by, srcs: [..], notes }, actions: [{ id, t, why, owner, due, measure, st, doneAt, notes }],
//   checkins: { Q1: { date, by, notes } }, comms: { date, how } }
import { $, $$, esc, toast, errText } from './common.js';
import { trendData, COR_LISTS } from './safetyforms.js';
import { header, printDoc } from './printkit.js';

let X = null;
const P = { year: new Date().getFullYear(), docs: {}, ext: {}, busy: {} };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dLong = k => k ? new Date(k + 'T12:00').toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const pname = id => (X.people().find(p => p.id === id) || {}).name || '';
const nid = () => Math.random().toString(36).slice(2, 9);
const WHY = ['Gap found in the yearly evaluation', 'Severity / frequency of a risk', 'Incident or investigation finding', 'Audit finding', 'Legislation change', 'Worker feedback'];
const ST = { open: ['Open', 'amber'], done: ['Done', 'green'], delayed: ['Delayed', 'red'], revised: ['Revised', 'blue'] };
const SRCS = ['Internal audit checklist (COR audit binder)', 'Worker feedback', 'Investigation summaries', 'Last year’s action plan completed', 'Compliance with OHS legislation', 'All HSE elements reviewed'];
const qOf = k => 'Q' + (Math.floor((+k.slice(5, 7) - 1) / 3) + 1);

export function initPlan(ctx) {
  X = ctx;
  const y = new Date().getFullYear();
  [y, y - 1].forEach(yy => ctx.unsubs.push(ctx.backend.watch('coraudit/plan-' + yy, d => { P.docs[yy] = d; if (['simp', 'sdash', 'saudit'].includes(ctx.tab())) ctx.draw(); }, () => {})));
}
const doc = () => P.docs[P.year] || { year: P.year, actions: [], checkins: {}, eval: {} };
async function save(patch) { const d = { ...doc(), ...patch, year: P.year, upd: Date.now() }; P.docs[P.year] = d; try { await X.backend.set('coraudit/plan-' + P.year, d); } catch (e) { toast(errText(e), 'bad'); } X.draw(); }
function ext(year) {
  if (P.ext[year] || P.busy[year] || !X.corData) return P.ext[year] || null;
  P.busy[year] = true; X.corData(year + '-01-01', year + '-12-31').then(e => { P.ext[year] = e; }).catch(() => { P.ext[year] = { visits: [], nlog: [], preuse: [], punch: [] }; }).finally(() => { P.busy[year] = false; X.draw(); });
  return null;
}
// For the dashboard and the audit binder.
export function planNote() {
  const y = new Date().getFullYear(), d = P.docs[y], q = qOf(today()), lines = [];
  if (!d || !(d.actions || []).length) { if (+today().slice(5, 7) >= 2) lines.push(`No ${y} HSE action plan yet. Do the yearly evaluation and set the plan.`); }
  else { const over = d.actions.filter(a => !['done'].includes(a.st) && a.due && a.due < today()); if (!(d.checkins || {})[q]) lines.push(`${q} check-in on the ${y} action plan is due`); if (over.length) lines.push(`${over.length} action${over.length > 1 ? 's' : ''} past due`); }
  return lines.length ? lines.join(' · ') : '';
}
export function planStats(year) { const d = P.docs[year] || P.docs[year - 1]; if (!d) return null; const a = d.actions || []; return { year: d.year, n: a.length, done: a.filter(x => x.st === 'done').length, ck: Object.keys(d.checkins || {}).length, eval: d.eval && d.eval.date, comms: d.comms && d.comms.date }; }

export function planTab(p) {
  const d = doc(), E = ext(P.year), a = d.actions || [], q = qOf(today());
  p.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><h2 style="margin:0">HSE action plan</h2><p class="small muted" style="margin:2px 0 0">Continuous improvement: the yearly evaluation, the action plan, quarterly check-ins and the annual trend report (COR audit 10.2 to 10.6).</p></div>
      <div class="row" style="gap:6px;flex-wrap:wrap"><select id="plY" style="width:auto">${[0, 1, 2, 3].map(i => new Date().getFullYear() - i).map(y => `<option ${y === P.year ? 'selected' : ''}>${y}</option>`).join('')}</select><button class="btn sm" type="button" id="plTrend">📈 ${P.year} trend report</button><button class="btn sm" type="button" id="plPrint">🖨 Print plan</button></div></div></div>
  <div class="card"><h3 style="margin-top:0">1. Yearly HSE evaluation</h3><p class="small muted" style="margin-top:0">Is the HSE program working? Review every element, legislation, and last year’s plan, using the sources below.</p>
    <div class="row" style="gap:8px;flex-wrap:wrap"><label class="small">Done on <input type="date" id="plEd" value="${esc((d.eval || {}).date || '')}" style="width:auto"></label><label class="small">By <select id="plEb" style="width:auto"><option value="">–</option>${X.people().filter(x => x.active !== false).map(x => `<option value="${x.id}" ${(d.eval || {}).by === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label></div>
    <div class="sfopts" style="margin:6px 0">${SRCS.map(s => `<label class="chk"><input type="checkbox" data-plsrc="${esc(s)}" ${((d.eval || {}).srcs || []).includes(s) ? 'checked' : ''}> ${esc(s)}</label>`).join('')}</div>
    <label class="small">Findings: strengths and gaps<textarea id="plEn" rows="3">${esc((d.eval || {}).notes || '')}</textarea></label>
    <p class="small muted" style="margin:4px 0 0">Tip: the ${P.year} trend report and the COR audit binder’s “Not ready yet” list are good starting points.</p></div>
  <div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h3 style="margin:0">2. Action plan</h3><button class="btn sm primary" type="button" id="plAdd">+ Add an action</button></div>
    <div class="tscroll" style="margin-top:8px"><table class="t"><thead><tr><th>Action</th><th>Why</th><th>Who</th><th>Due</th><th>How we’ll measure it</th><th>Status</th></tr></thead><tbody>
    ${a.map(x => `<tr><td><button class="link" type="button" data-pla="${x.id}"><b>${esc(x.t)}</b></button>${x.notes ? `<div class="small muted">${esc(x.notes)}</div>` : ''}</td><td class="small">${esc(x.why || '')}</td><td>${esc(pname(x.owner))}</td><td>${x.due ? `<span class="${x.st !== 'done' && x.due < today() ? 'tag red' : ''}">${esc(dLong(x.due))}</span>` : ''}</td><td class="small">${esc(x.measure || '')}</td>
      <td><span class="tag ${ST[x.st || 'open'][1]}">${ST[x.st || 'open'][0]}</span>${x.doneAt ? `<div class="small muted">${esc(dLong(x.doneAt))}</div>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">No actions yet.</td></tr>'}</tbody></table></div>
    <p class="small muted" style="margin:6px 0 0">${a.length ? `${a.filter(x => x.st === 'done').length} of ${a.length} done.` : ''} Prioritize by gaps found, how bad and how often a risk is, legislation changes and audit findings. Give each one an owner, a date and a way to measure it.</p></div>
  <div class="card"><h3 style="margin-top:0">3. Tell the crews</h3><p class="small muted" style="margin-top:0">Present the evaluation and the plan at a safety meeting, update the safety board and the app, and train staff on any changes.</p>
    <div class="row" style="gap:8px;flex-wrap:wrap"><label class="small">Presented on <input type="date" id="plCd" value="${esc((d.comms || {}).date || '')}" style="width:auto"></label><label class="small" style="flex:1;min-width:200px">How <input id="plCh" value="${esc((d.comms || {}).how || '')}" placeholder="e.g. April safety meeting, posted on the board"></label></div></div>
  <div class="card"><h3 style="margin-top:0">4. Quarterly check-ins</h3><p class="small muted" style="margin-top:0">Review progress every quarter: what’s done, delayed or revised, and adjust the plan.</p>
    ${['Q1', 'Q2', 'Q3', 'Q4'].map(k => { const c = (d.checkins || {})[k]; return `<div class="row" style="gap:8px;align-items:flex-start;flex-wrap:wrap;border-top:1px solid var(--line);padding:6px 0"><b style="width:30px">${k}</b>${c ? `<span class="small" style="flex:1">${esc(dLong(c.date))} · ${esc(pname(c.by))}<br>${esc(c.notes || '')}</span><button class="link small" type="button" data-plck="${k}">Edit</button>` : `<span class="small ${k === q && P.year === new Date().getFullYear() ? '' : 'muted'}" style="flex:1">${k === q && P.year === new Date().getFullYear() ? '<span class="tag amber">Due this quarter</span>' : 'Not done'}</span><button class="btn sm" type="button" data-plck="${k}">Record check-in</button>`}</div>`; }).join('')}</div>
  <div class="card"><h3 style="margin-top:0">5. ${P.year} at a glance</h3>${E ? glance(trendData(P.year, E)) : '<p class="muted">Loading…</p>'}</div>`;
  $('#plY', p).onchange = e => { P.year = +e.target.value; if (!P.docs[P.year]) X.backend.get('coraudit/plan-' + P.year).then(d => { P.docs[P.year] = d; X.draw(); }).catch(() => {}); X.draw(); };
  const ev = () => save({ eval: { date: $('#plEd', p).value, by: $('#plEb', p).value, srcs: $$('[data-plsrc]', p).filter(c => c.checked).map(c => c.dataset.plsrc), notes: $('#plEn', p).value } });
  $('#plEd', p).onchange = ev; $('#plEb', p).onchange = ev; $$('[data-plsrc]', p).forEach(c => c.onchange = ev); $('#plEn', p).onchange = ev;
  const cm = () => save({ comms: { date: $('#plCd', p).value, how: $('#plCh', p).value } }); $('#plCd', p).onchange = cm; $('#plCh', p).onchange = cm;
  $('#plAdd', p).onclick = () => actionForm(null); $$('[data-pla]', p).forEach(b => b.onclick = () => actionForm(a.find(x => x.id === b.dataset.pla)));
  $$('[data-plck]', p).forEach(b => b.onclick = () => { const k = b.dataset.plck, c = (d.checkins || {})[k] || {};
    X.dialog(`${k} check-in`, `<label>Date<input type="date" id="ckD" value="${esc(c.date || today())}"></label><label>By<select id="ckB">${X.people().filter(x => x.active !== false).map(x => `<option value="${x.id}" ${(c.by || X.me()) === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label><label>Progress, delays and changes<textarea id="ckN" rows="4">${esc(c.notes || '')}</textarea></label><p class="small muted">Update each action’s status in the plan too.</p>`,
      [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: dd => { save({ checkins: { ...(d.checkins || {}), [k]: { date: $('#ckD').value, by: $('#ckB').value, notes: $('#ckN').value.trim() } } }); dd.close(); } }]); });
  $('#plTrend', p).onclick = () => { const e2 = ext(P.year); if (!e2) return toast('Still loading the year’s numbers. Try again in a moment.'); printDoc(`${P.year} safety trend report`, trendPage(trendData(P.year, e2))); };
  $('#plPrint', p).onclick = () => printDoc(`${P.year} HSE action plan`, `<section class="pg">${planHTML(d)}</section>`);
}
function actionForm(x) {
  const d = doc(), a = [...(d.actions || [])], ppl = X.people().filter(q => q.active !== false);
  X.dialog(x ? 'Action' : 'Add an action', `<label>What will be done<input id="acT" value="${esc((x && x.t) || '')}"></label>
    <label>Why<select id="acW"><option value="">–</option>${WHY.map(w => `<option ${(x && x.why) === w ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select></label>
    <div class="two"><label>Who<select id="acO"><option value="">–</option>${ppl.map(q => `<option value="${q.id}" ${(x && x.owner) === q.id ? 'selected' : ''}>${esc(q.name)}</option>`).join('')}</select></label><label>Due<input type="date" id="acD" value="${esc((x && x.due) || '')}"></label></div>
    <label>How we’ll measure it<input id="acM" value="${esc((x && x.measure) || '')}" placeholder="e.g. FLHA rate above 95% for 3 months"></label>
    <label>Status<select id="acS">${Object.entries(ST).map(([k, [l]]) => `<option value="${k}" ${((x && x.st) || 'open') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label>Notes<textarea id="acN" rows="2">${esc((x && x.notes) || '')}</textarea></label>`,
    [...(x ? [{ label: 'Delete', cls: 'danger', two: 'Tap again to delete', run: dd => { save({ actions: a.filter(y => y.id !== x.id) }); dd.close(); } }] : []), { label: 'Cancel' },
     { label: 'Save', cls: 'primary', run: dd => { const t = $('#acT').value.trim(); if (!t) return toast('Say what will be done', 'bad');
       const st = $('#acS').value, r = { id: (x && x.id) || nid(), t, why: $('#acW').value, owner: $('#acO').value, due: $('#acD').value, measure: $('#acM').value.trim(), st, notes: $('#acN').value.trim(), doneAt: st === 'done' ? ((x && x.doneAt) || today()) : '' };
       save({ actions: x ? a.map(y => y.id === x.id ? r : y) : [...a, r] }); dd.close(); } }]);
}
const pct = (n, d) => d ? Math.round(n / d * 100) + '%' : '–';
function glance(T) {
  const t = T.tot;
  return `<div class="sdtiles"><div class="sdtile"><b>${T.inc}</b><span>Incident reports</span></div><div class="sdtile"><b>${t.near || 0}</b><span>Near misses</span></div><div class="sdtile"><b>${t.hazard || 0}</b><span>Hazard reports</span></div>
    <div class="sdtile"><b>${(t.medical || 0) + (t.lost || 0) + (t.modified || 0)}</b><span>Recordable injuries</span></div><div class="sdtile"><b>${t.inspAll || 0}</b><span>Crew work inspections</span></div><div class="sdtile"><b>${pct(T.train.fa, T.train.ppl)}</b><span>Staff with current First Aid</span></div></div>
    <p class="small muted" style="margin:8px 0 0">The full breakdown by month, season, type, cause, place and unit is in the trend report.</p>`;
}
function list(rows, empty = 'None') { return rows.length ? `<table><tbody>${rows.map(([k, n]) => `<tr><td>${esc(k)}</td><td class="n" style="width:60px"><b>${n}</b></td></tr>`).join('')}</tbody></table>` : `<p class="muted">${empty}</p>`; }
export function trendHTML(T) {
  const { COR_INC, COR_ACT } = COR_LISTS(), mo = T.ms.map(m => new Date(m + '-15T12:00').toLocaleDateString('en-CA', { month: 'short' }));
  const tbl = rows => `<table><thead><tr><th></th><th class="n">Total</th>${mo.map(m => `<th class="n">${m}</th>`).join('')}</tr></thead><tbody>${rows.map(([k, l]) => `<tr><td>${esc(l)}</td><td class="n"><b>${(T.tot[k] || 0).toLocaleString()}</b></td>${T.byM.map(o => `<td class="n">${o[k] ? o[k].toLocaleString() : ''}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const rec = (T.tot.medical || 0) + (T.tot.lost || 0) + (T.tot.modified || 0), h = T.tot.hours;
  return `${header(`${T.year} safety trend report`, 'Annual data collection and trend analysis (HSE administration policy · COR audit 10.2)', X.company())}
    <h2>Incidents by month</h2>${tbl(COR_INC)}${h ? `<p>Recordable injury rate <b>${(rec * 200000 / h).toFixed(2)}</b> · lost time rate <b>${((T.tot.lost || 0) * 200000 / h).toFixed(2)}</b> per 200,000 hours worked.</p>` : ''}
    <h2>Safety activity by month</h2>${tbl(COR_ACT)}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px 22px"><div><h2>Incidents by season</h2>${list(T.seasons)}</div><div><h2>Incidents by type</h2>${list(T.types)}</div>
      <div><h2>Classification</h2>${list(T.cls)}</div><div><h2>Root causes (investigations)</h2>${list(T.causes, 'No investigations with causes recorded')}</div>
      <div><h2>Where incidents happened</h2>${list(T.places)}</div><div><h2>Units involved</h2>${list(T.units)}</div>
      <div><h2>Most common “No” answers on crew work inspections</h2>${list(T.siteNo, 'None recorded')}</div>
      <div><h2>Training completion (active staff: ${T.train.ppl})</h2><table><tbody><tr><td>Orientation on file</td><td class="n"><b>${pct(T.train.orient, T.train.ppl)}</b></td></tr><tr><td>Current First Aid</td><td class="n"><b>${pct(T.train.fa, T.train.ppl)}</b></td></tr><tr><td>Current WHMIS</td><td class="n"><b>${pct(T.train.whmis, T.train.ppl)}</b></td></tr><tr><td>Safety quiz passed</td><td class="n"><b>${pct(T.train.quiz, T.train.ppl)}</b></td></tr></tbody></table></div></div>
    <h2>What the numbers say</h2><div style="border:1px solid #9aa6b0;border-radius:4px;height:110px"></div><p class="foot">Use the findings in the yearly HSE evaluation and action plan.</p>`;
}
const trendPage = T => `<section class="pg">${trendHTML(T)}</section>`;
export function planHTML(d) {
  const a = d.actions || [];
  return `${header(`${d.year || P.year} HSE evaluation and action plan`, 'Continuous improvement · COR audit 10.3, 10.5, 10.6', X.company())}
    <h2>Yearly HSE evaluation</h2><p>${(d.eval || {}).date ? `Done ${esc(dLong(d.eval.date))}${d.eval.by ? ' by ' + esc(pname(d.eval.by)) : ''}.` : 'Not recorded yet.'}</p>${((d.eval || {}).srcs || []).length ? `<p>Sources: ${d.eval.srcs.map(esc).join(' · ')}</p>` : ''}${(d.eval || {}).notes ? `<p class="pre">${esc(d.eval.notes)}</p>` : ''}
    <h2>Action plan</h2><table><thead><tr><th>Action</th><th>Why</th><th>Who</th><th>Due</th><th>Measure</th><th>Status</th></tr></thead><tbody>${a.map(x => `<tr><td>${esc(x.t)}${x.notes ? `<br><span class="muted">${esc(x.notes)}</span>` : ''}</td><td>${esc(x.why || '')}</td><td>${esc(pname(x.owner))}</td><td>${esc(dLong(x.due))}</td><td>${esc(x.measure || '')}</td><td>${esc(ST[x.st || 'open'][0])}${x.doneAt ? ' ' + esc(dLong(x.doneAt)) : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">None.</td></tr>'}</tbody></table>
    <h2>Communicated to workers</h2><p>${(d.comms || {}).date ? `${esc(dLong(d.comms.date))}${d.comms.how ? ': ' + esc(d.comms.how) : ''}` : 'Not recorded yet.'}</p>
    <h2>Quarterly check-ins</h2><table><tbody>${['Q1', 'Q2', 'Q3', 'Q4'].map(k => { const c = (d.checkins || {})[k]; return `<tr><td style="width:40px"><b>${k}</b></td><td>${c ? `${esc(dLong(c.date))} · ${esc(pname(c.by))}<br>${esc(c.notes || '')}` : '<span class="muted">Not done</span>'}</td></tr>`; }).join('')}</tbody></table>`;
}
// Copies for the COR auditor (latest year with a plan, and last full year's trend report).
export async function auditCopies() {
  const y = new Date().getFullYear(), out = [], d = P.docs[y] || P.docs[y - 1];
  if (d) out.push({ id: 'plan', t: `${d.year} HSE evaluation and action plan`, html: `<!doctype html><html><head><meta charset="utf-8"><style>${(await import('./printkit.js')).PCSS}</style></head><body><section class="pg">${planHTML(d)}</section>${(await import('./printkit.js')).PG_WRAP}</body></html>` });
  const ty = +today().slice(5, 7) >= 3 ? y : y - 1, e = P.ext[ty] || (X.corData ? await X.corData(ty + '-01-01', ty + '-12-31').catch(() => null) : null);
  if (e) out.push({ id: 'trend', t: `${ty} safety trend report`, html: `<!doctype html><html><head><meta charset="utf-8"><style>${(await import('./printkit.js')).PCSS}</style></head><body><section class="pg">${trendHTML(trendData(ty, e))}</section>${(await import('./printkit.js')).PG_WRAP}</body></html>` });
  return out;
}
// Add an action to a year's plan (used by internal audit findings).
export async function addPlanAction(year, act) {
  const cur = P.docs[year] || await X.backend.get('coraudit/plan-' + year).catch(() => null) || { year, actions: [], checkins: {}, eval: {} };
  const d = { ...cur, year, actions: [...(cur.actions || []), { id: nid(), st: 'open', ...act }], upd: Date.now() }; P.docs[year] = d;
  await X.backend.set('coraudit/plan-' + year, d);
}
