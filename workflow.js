// My Day → "My workflow": the Office Manager's and Operations Manager's daily, weekly, pay period, monthly and quarterly routine.
// It's a new process for them, so for now every item is ticked by hand (building the habit), each has a short "how" and a button to the
// screen, and where the app can tell, a hint says what it sees ("3 waiting" / "app shows this done"). Auto-ticking can be switched on later.
// The owner sees everyone's progress and can edit the lists.
//   meta/workflow = { roles: { office: [item], ops: [item] }, who: { office: [pids], ops: [pids] }, auto: false }
//   item = { id, t, how, freq: 'daily'|'weekly'|'payperiod'|'monthly'|'quarterly', day, go, hint }
//     weekly day: 1–5 (Mon–Fri); monthly day: 1–28, 'first' (first business day) or 'last' (last business day); quarterly: day of the month after the quarter
//   meta/wf_{pid} = { done: { 'itemId|periodKey': { at } } }
import { $, $$, esc, toast, errText } from './common.js';

let X = null;
const W = { cfg: null, done: {}, team: {}, tab: 'today', open: {}, own: 'ops', exp: {}, closed: {} };
const ROLES = { office: 'Office Manager', ops: 'Operations Manager' };
const FREQ = { daily: 'Every day', weekly: 'Every week', payperiod: 'Every pay period', monthly: 'Every month', quarterly: 'Every quarter' };
const DOW = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const I = (id, freq, day, t, go, hint, how) => ({ id, freq, day, t, go, hint, how });

export const WF_DEFAULT = {
  ops: [
    I('o-wx', 'daily', null, 'Check the forecast and decide on the work', 'my', '', 'Look at the 7-day forecast on My Day. Snow coming? Decide on a snow event or quick jobs and give crews a heads-up by mid-afternoon.'),
    I('o-close', 'daily', null, 'Close out routes and jobs that are finished', 'dash', 'events', 'On Dispatch, end every snow event and quick job that is done. Nothing should still be running from yesterday: crews get stuck on old routes. Check any sites that weren’t finished.'),
    I('o-tk', 'daily', null, 'Check crew field tickets', 'events', 'crewtk', 'Open the crew field tickets waiting for a check: right site, services and ice melt, photos. Fix or send back anything wrong. The office bills from these.'),
    I('o-time', 'daily', null, 'Review time clock items', 'time', 'time', 'Late clock-ins, no GPS, clock-outs away from the shop: OK them or ask the person (💬 Ask). Don’t let them pile up to payroll day.'),
    I('o-wo', 'daily', null, 'Check new repair requests and work orders', 'wo', 'wo', 'New repair requests from the crews and new work orders: assign them, or decide if the unit is out of service.'),
    I('o-msg', 'daily', null, 'Answer crew messages', 'msgs', 'msgs', 'Reply to crew messages and questions in Messages.'),
    I('o-jobs', 'daily', null, 'Move jobs along', 'contracts:oneoff', '', 'In Jobs: schedule approved jobs; when one is finished, mark it Complete with the hours, materials and notes the office needs to bill it.'),
    I('o-ts', 'weekly', 1, 'First OK on last week’s timesheets', 'time', '', 'Monday: go through last week’s hours in Time Clock and give your OK, so the Office Manager can finish payroll.'),
    I('o-safety', 'weekly', 1, 'Toolbox talk with the crews', 'sdash', '', 'A short safety talk: a hazard, an incident or a near miss from last week. Record who attended.'),
    I('o-fleet', 'weekly', 3, 'Fleet check', 'fdash', '', 'Units out of service, maintenance coming due, pre-use inspection defects that aren’t fixed.'),
    I('o-po', 'weekly', 4, 'Approve waiting POs', 'po', 'poapp', 'POs waiting for your approval. Approve or send back with a note.'),
    I('o-plan', 'weekly', 5, 'Plan next week', 'cal', '', 'Friday: crews, equipment and jobs for next week. Put the big ones on the calendar.'),
    I('o-ready', 'weekly', 5, 'Hand finished jobs to the office', 'contracts:oneoff', '', 'Friday: every job that’s done goes to Ready to invoice, with what to bill (price, hours or quantities) in the description.'),
    I('o-mclose', 'monthly', 'first', 'Last month closed out before billing', 'dash', 'events', 'First business day: every route, quick job and field ticket from last month is finished and checked. The office bills straight from them.'),
    I('o-mend', 'monthly', 2, 'Go over Month-end billing with the Office Manager', 'contracts:mend', '', 'Extra work, overages and ice melt by property: make sure nothing is missed and the quick job billing (contract / extra / on call) was right.'),
    I('o-routes', 'monthly', 15, 'Route review', 'reports', '', 'Reports Centre → Route timing and Problems: routes running long, missed sites, call-backs. Fix the routes before the next storm.'),
    I('o-insp', 'monthly', 20, 'Work site inspections for the month', 'sdash', '', 'The monthly work site and shop inspections are done and recorded.'),
  ],
  office: [
    I('f-my', 'daily', null, 'Read notices, tasks and messages', 'my', '', 'Start of the day: anything new on My Day and in Messages.'),
    I('f-code', 'daily', null, 'Coding review: new POs', 'pocode', 'code', 'Check each new PO’s GL account (5000s or 6000s), job code and GST. Send back anything unclear.'),
    I('f-bills', 'daily', null, 'Enter received bills in QuickBooks', 'pobills', 'bills', 'Received POs that aren’t paid by card: enter the bill in QuickBooks, then mark it entered.'),
    I('f-codes', 'daily', null, 'Job codes for approved jobs', 'contracts:oneoff', '', 'Approved jobs without a job code: add the site in the Address Book and give it the next code for that customer.'),
    I('f-pay', 'daily', null, 'Record customer payments', '', '', 'Record cheques, e-transfers and deposits against invoices in QuickBooks.'),
    I('f-ar', 'weekly', 1, 'Follow up overdue invoices', '', '', 'Monday: QuickBooks A/R aging. Call or email anything past 30 days; tell the owner about anything past 60.'),
    I('f-clean', 'weekly', 3, 'Jobs clean-up', 'contracts:oneoff', '', 'Fix 5 to 10 jobs on Jobs → 🧹 Clean up until the list is empty.'),
    I('f-inv', 'weekly', 5, 'Invoice jobs that are Ready to invoice', 'contracts:oneoff', 'ready', 'Friday: invoice each job in QuickBooks, then set its billing to Invoiced with the date.'),
    I('f-payroll', 'payperiod', null, 'Payroll: final timesheet approval and lock the pay period', 'time', '', 'Last day of the pay period: check the Operations Manager’s OK is in, approve, lock the period, and run payroll.'),
    I('f-cb1', 'monthly', 'first', 'Contract billing: beginning-of-month contracts', 'contracts:bill', 'cbinv', 'Sales & Invoicing → Contract billing: work out billing, print the sheet, invoice each contract in QuickBooks and tap Invoiced with the QuickBooks #.'),
    I('f-fuel', 'monthly', 'first', 'Enter last month’s diesel average', 'contracts:bill', 'fuel', 'For the fuel surcharge: the average diesel price per litre from last month’s fuel bills.'),
    I('f-cc', 'monthly', 5, 'Upload and code last month’s credit card statements', 'poacct', 'ccup', 'Purchasing → Credit cards: upload each card’s statement, match the POs, code the rest, make the QuickBooks file.'),
    I('f-rec', 'monthly', 10, 'Reconcile the bank and credit cards', '', '', 'In QuickBooks, reconcile each bank account and credit card to its statement.'),
    I('f-mend', 'monthly', 'last', 'Month-end billing: extras, overages and ice melt', 'contracts:mend', '', 'Last business day: Month-end billing → one invoice per property. Open the field tickets to match each line. Use Reports → Dispatch summary by site.'),
    I('f-cbe', 'monthly', 'last', 'Contract billing: end-of-month contracts', 'contracts:bill', '', 'Contract billing for the contracts billed at the end of the month.'),
    I('f-gst', 'quarterly', 20, 'GST return (if you file quarterly)', '', '', 'Prepare and file the GST return for the quarter that just ended.'),
  ],
};

const today = () => { const d = new Date(); return ymd(d); };
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dLong = k => new Date(k + 'T12:00').toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' });
const cfg = () => ({ roles: { ...WF_DEFAULT, ...((W.cfg || {}).roles || {}) }, who: (W.cfg || {}).who || {}, auto: !!(W.cfg || {}).auto });
const busDay = (y, m, which) => { const d = which === 'first' ? new Date(y, m, 1) : new Date(y, m + 1, 0); while ([0, 6].includes(d.getDay())) d.setDate(d.getDate() + (which === 'first' ? 1 : -1)); return ymd(d); };

// The period an item belongs to right now, its key, and its due date.
export function periodFor(it, now = new Date()) {
  const y = now.getFullYear(), m = now.getMonth(), t = ymd(now);
  if (it.freq === 'daily') return { key: t, due: t, show: ![0, 6].includes(now.getDay()) };
  if (it.freq === 'weekly') { const mon = new Date(now); mon.setDate(now.getDate() - ((now.getDay() + 6) % 7)); const due = new Date(mon); due.setDate(mon.getDate() + (+it.day || 1) - 1); return { key: ymd(mon), due: ymd(due), show: true }; }
  if (it.freq === 'payperiod') { const p = X.period ? X.period(now.getTime()) : null; return p ? { key: p.key, due: p.end, show: true } : { key: t, due: t, show: false }; }
  if (it.freq === 'monthly') { const due = it.day === 'first' || it.day === 'last' ? busDay(y, m, it.day) : ymd(new Date(y, m, Math.min(+it.day || 1, 28))); return { key: `${y}-${String(m + 1).padStart(2, '0')}`, due, show: true }; }
  if (it.freq === 'quarterly') { const q = Math.floor(m / 3); return { key: `${y}-Q${q}`, due: ymd(new Date(y, q * 3, Math.min(+it.day || 15, 28))), show: m % 3 === 0 }; }
  return { key: t, due: t, show: false };
}
export const myRole = (pid = X && X.me()) => { const c = cfg(), p = X.people().find(x => x.id === pid); for (const r of Object.keys(ROLES)) { if ((c.who[r] || []).includes(pid)) return r; }
  if (Object.values(c.who).some(l => (l || []).includes(pid))) return ''; const g = p && (p.group || ''); return g === 'office' ? 'office' : g === 'ops' ? 'ops' : ''; };
const peopleIn = r => X.people().filter(p => p.active !== false && myRole(p.id) === r);

export function initWorkflow(ctx) {
  X = ctx;
  ctx.unsubs.push(ctx.backend.watch('meta/workflow', d => { W.cfg = d; redraw(); }, () => {}));
  ctx.unsubs.push(ctx.backend.watch('meta/evclose', d => { W.closed = d || {}; redraw(); }, () => {}));
  ctx.unsubs.push(ctx.backend.watch('meta/wf_' + ctx.me(), d => { W.done = (d && d.done) || {}; redraw(); }, () => {}));
  // The owner sees the team's progress.
  if (ctx.isOwner()) setTimeout(() => X.people().filter(p => p.active !== false && myRole(p.id) && p.id !== ctx.me()).forEach(p => ctx.unsubs.push(ctx.backend.watch('meta/wf_' + p.id, d => { W.team[p.id] = (d && d.done) || {}; redraw(); }, () => {}))), 1500);
}
const redraw = () => { if (X && X.tab() === 'my') X.draw(); };

// The close-out item is done only when every dispatch is closed out (not just ended).
const hintOf = it => { if (it.hint === 'events' && X.events) { const n = closeouts().length; return { done: !n, txt: `${n} to close out` }; } if (!it.hint || !X.hint) return null; try { return X.hint(it.hint); } catch (e) { return null; } };
const isDone = (it, done) => { const P = periodFor(it); return !!done[it.id + '|' + P.key] || (cfg().auto && (hintOf(it) || {}).done === true); };
const listFor = r => (cfg().roles[r] || []).filter(it => periodFor(it).show);
const GROUPS = [['today', 'Today', it => it.freq === 'daily'], ['week', 'This week', it => it.freq === 'weekly'], ['pay', 'Pay period', it => it.freq === 'payperiod'], ['month', 'This month', it => it.freq === 'monthly' || it.freq === 'quarterly']];
// Nothing due before the workflows started counts as overdue (no wall of red on day one).
const startOf = done => cfg().start || Object.values(done || {}).reduce((a, v) => { const k = v && v.at ? ymd(new Date(v.at)) : null; return k && (!a || k < a) ? k : a; }, '') || today();
const late = (it, done) => { const due = periodFor(it).due; return !isDone(it, done) && due < today() && due >= startOf(done); };
const stats = (r, done) => { const L = listFor(r), d = L.filter(it => isDone(it, done)), over = L.filter(it => late(it, done)); return { L, d, over }; };

// Every dispatch (snow event or quick job) becomes a close-out item on the Operations list until it's closed out: end it, check the
// sites that weren't visited, make a field ticket for any that were done (that's what gets it invoiced), then tap Closed out.
const closeouts = () => (X.events ? X.events() : []).filter(e => !W.closed[e.id]);
function closeHTML() {
  const L = closeouts(); if (!L.length) return '';
  const hrs = ms => Math.round((Date.now() - ms) / 36e5);
  return `<div class="wfclose"><b>🚚 Close out ${L.length === 1 ? 'this dispatch' : `these ${L.length} dispatches`}</b>${L.map(e => `<div class="wfev ${e.active && hrs(e.startMs) >= 14 ? 'late' : ''}">
    <div class="row" style="justify-content:space-between;gap:6px;flex-wrap:wrap"><div><b>${esc(e.name)}</b> <span class="small muted">${e.quick ? 'quick job' : 'snow event'} · started ${esc(new Date(e.startMs).toLocaleString('en-CA', { weekday: 'short', hour: 'numeric', minute: '2-digit' }))}</span></div>
      ${e.active ? `<span class="tag ${hrs(e.startMs) >= 14 ? 'red' : 'amber'}">Still running ${hrs(e.startMs)} h: end it when the crews are done</span>` : '<span class="tag green">Ended</span>'}</div>
    ${!e.loaded ? '<p class="small muted" style="margin:4px 0">Checking the sites…</p>' : e.missed.length ? `<p class="small" style="margin:4px 0"><b>${e.missed.length} site${e.missed.length > 1 ? 's' : ''} not visited.</b> Still need service? Done but not logged? Make a field ticket so it gets invoiced.</p><ul class="tclist">${e.missed.map(m => `<li class="row" style="justify-content:space-between;gap:6px;flex-wrap:wrap"><span>${esc(m.name)}${(W.closed['_skip_' + e.id] || {})[m.siteId] ? ' <span class="tag">not needed</span>' : ''}</span><span class="row" style="gap:4px"><button class="btn sm" type="button" data-wft2="${e.id}|${m.siteId}">🧾 Field ticket</button>${(W.closed['_skip_' + e.id] || {})[m.siteId] ? '' : `<button class="link small" type="button" data-wfns="${e.id}|${m.siteId}">not needed</button>`}</span></li>`).join('')}</ul>` : '<p class="small" style="margin:4px 0">✓ Every site was visited.</p>'}
    <div class="row" style="gap:6px;margin-top:4px">${e.active ? '<button class="btn sm" type="button" data-wfg="dash">Open Dispatch ›</button>' : ''}<button class="btn sm ${e.active ? '' : 'primary'}" type="button" data-wfcl="${e.id}" ${e.active ? 'disabled title="End it first"' : ''}>✓ Closed out</button></div></div>`).join('')}</div>`;
}
export function workflowHTML() {
  if (!X) return '';
  const owner = X.isOwner(), r = myRole() || (owner ? W.own : '');
  let h = '';
  if (r) {
    const L = listFor(r); if (!L.some((GROUPS.find(x => x[0] === W.tab) || GROUPS[0])[2])) { const f = GROUPS.find(x => L.some(x[2])); if (f) W.tab = f[0]; }
    const g = GROUPS.find(x => x[0] === W.tab) || GROUPS[0], items = L.filter(g[2]).sort((a, b) => periodFor(a).due.localeCompare(periodFor(b).due)), s = stats(r, W.done);
    h += `<div class="card wfcard"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><h3 style="margin:0">📋 My workflow ${owner && !myRole() ? Object.entries(ROLES).map(([k, l]) => `<button class="btn sm ${r === k ? 'primary' : ''}" type="button" data-wfown="${k}">${l}</button>`).join(' ') : `<span class="small muted">· ${esc(ROLES[r])}</span>`}</h3><span class="small">${s.d.length} of ${s.L.length} done${s.over.length ? ` · <b style="color:#b91c1c">${s.over.length} overdue</b>` : ''}</span></div>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin:8px 0">${GROUPS.map(([k, l, f]) => { const n = L.filter(f), dn = n.filter(it => isDone(it, W.done)).length; return n.length ? `<button class="btn sm ${W.tab === k ? 'primary' : ''}" type="button" data-wft="${k}">${l} <span class="small">${dn}/${n.length}</span></button>` : ''; }).join('')}</div>${[0, 6].includes(new Date().getDay()) ? '<p class="small muted" style="margin:0 0 4px">Weekend: no daily list today.</p>' : ''}
      ${r === 'ops' ? closeHTML() : ''}
      <ul class="wflist">${items.map(it => { const P = periodFor(it), dn = isDone(it, W.done), hi = hintOf(it), lt = late(it, W.done), soon = !dn && P.due === today();
        return `<li class="${dn ? 'done' : ''}"><label class="wfck"><input type="checkbox" data-wfc="${it.id}" ${dn ? 'checked' : ''}><span><b>${esc(it.t)}</b>${it.freq !== 'daily' ? ` <span class="small ${lt ? '' : 'muted'}" style="${lt ? 'color:#b91c1c;font-weight:600' : ''}">${lt ? 'was due' : soon ? 'due today' : P.due < today() && !dn ? 'was due' : 'due'} ${esc(dLong(P.due))}</span>` : ''}
          ${hi && !dn ? `<span class="tag ${hi.done ? 'green' : 'amber'}" style="margin-left:4px">${hi.done ? '✓ app shows this done' : esc(hi.txt || '')}</span>` : ''}</span></label>
          <div class="wfact">${it.how ? `<button class="link small" type="button" data-wfh="${it.id}">${W.open[it.id] ? 'hide' : 'how'}</button>` : ''}${it.go ? `<button class="btn sm" type="button" data-wfg="${esc(it.go)}">Open ›</button>` : ''}</div>
          ${W.open[it.id] ? `<div class="small wfhow">${esc(it.how)}</div>` : ''}</li>`; }).join('') || '<li class="small muted">Nothing in this list.</li>'}</ul>
      ${owner ? '<p class="small" style="margin:6px 0 0"><button class="link small" type="button" id="wfEdit">Edit the lists</button></p>' : ''}</div>`;
  }
  if (owner) {
    const team = Object.keys(ROLES).flatMap(rr => peopleIn(rr).filter(p => p.id !== X.me()).map(p => ({ p, rr, s: stats(rr, W.team[p.id] || {}) })));
    h += `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><h3 style="margin:0">📋 Team workflows</h3><div class="row" style="gap:6px"><button class="btn sm" type="button" id="wfWho">Who does which</button><button class="btn sm" type="button" id="wfEdit2">Edit the lists</button></div></div>
      ${team.length ? `<div class="tscroll"><table class="t"><thead><tr><th>Person</th><th>Today</th><th>This week</th><th>This month</th><th>Overdue</th></tr></thead><tbody>${team.map(({ p, rr, s }) => { const d = W.team[p.id] || {}, f = fn => { const n = s.L.filter(fn); return n.length ? `${n.filter(it => isDone(it, d)).length}/${n.length}` : '–'; };
        return `<tr><td><button class="link" type="button" data-wfx="${p.id}" style="text-align:left;padding-left:0"><b>${W.exp[p.id] ? '▾' : '▸'} ${esc(p.name)}</b></button><div class="small muted">${esc(ROLES[rr])}</div></td><td>${f(GROUPS[0][2])}</td><td>${f(GROUPS[1][2])}</td><td>${f(GROUPS[3][2])}</td><td class="small">${s.over.length ? s.over.map(it => `<div style="color:#b91c1c">${esc(it.t)}</div>`).join('') : '<span class="tag green">none</span>'}</td></tr>
          ${W.exp[p.id] ? `<tr><td colspan="5" style="background:var(--soft,#f6f8f7)">${rr === 'ops' && closeouts().length ? `<p class="small" style="margin:2px 0 6px"><b>🚚 Dispatches to close out:</b> ${closeouts().map(e => `${esc(e.name)}${e.active ? ' (still running)' : e.missed.length ? ` (${e.missed.length} not visited)` : ''}`).join(' · ')}</p>` : ''}${GROUPS.map(([, l, fn]) => { const n = s.L.filter(fn); return n.length ? `<div class="small" style="margin:4px 0"><b>${l}:</b> ${n.map(it => { const dn = isDone(it, d), lt = late(it, d); return `<span style="white-space:nowrap;margin-right:10px;${lt ? 'color:#b91c1c' : dn ? 'color:#1e7b45' : ''}">${dn ? '✓' : lt ? '!' : '○'} ${esc(it.t)}</span>`; }).join('')}</div>` : ''; }).join('')}</td></tr>` : ''}`; }).join('')}</tbody></table></div>` : '<p class="small muted" style="margin:6px 0 0">No one has a workflow yet. Tap “Who does which”.</p>'}
      <p class="small muted" style="margin:6px 0 0">While they learn, they tick each item themselves${cfg().auto ? '' : ' (the app only shows a hint)'}. ${cfg().auto ? 'Items the app can see done tick themselves.' : 'Once they’re in the habit, switch on auto-ticking under “Edit the lists”.'}</p></div>`;
  }
  return h;
}
async function setDone(it, on) {
  const P = periodFor(it), k = it.id + '|' + P.key, done = { ...W.done };
  if (on) done[k] = { at: Date.now() }; else delete done[k];
  // Keep the last ~3 months of ticks.
  const cut = Date.now() - 100 * 864e5; Object.keys(done).forEach(x => { if ((done[x].at || 0) < cut) delete done[x]; });
  W.done = done; try { await X.backend.set('meta/wf_' + X.me(), { done }); } catch (e) { toast(errText(e), 'bad'); }
}
export function wireWorkflow(p) {
  if (!X) return;
  const r = myRole() || (X.isOwner() ? W.own : ''), L = r ? cfg().roles[r] : [];
  $$('[data-wfown]', p).forEach(b => b.onclick = () => { W.own = b.dataset.wfown; X.draw(); });
  $$('[data-wfx]', p).forEach(b => b.onclick = () => { W.exp[b.dataset.wfx] = !W.exp[b.dataset.wfx]; X.draw(); });
  $$('[data-wft2]', p).forEach(b => b.onclick = () => { const [eid, sid] = b.dataset.wft2.split('|'), e = closeouts().find(x => x.id === eid); X.ticket({ siteId: sid, eventId: eid, start: e ? e.startMs : undefined, why: 'Not logged by the crew during ' + (e ? e.name : 'the dispatch') }); });
  const ev = async patch => { try { await X.backend.set('meta/evclose', patch, { merge: true }); } catch (e) { toast(errText(e), 'bad'); } };
  $$('[data-wfns]', p).forEach(b => b.onclick = () => { const [eid, sid] = b.dataset.wfns.split('|'); ev({ ['_skip_' + eid]: { ...(W.closed['_skip_' + eid] || {}), [sid]: { by: X.me(), at: Date.now() } } }); });
  $$('[data-wfcl]', p).forEach(b => b.onclick = () => { const e = closeouts().find(x => x.id === b.dataset.wfcl); if (!e || e.active) return; const open = e.missed.filter(m => !(W.closed['_skip_' + e.id] || {})[m.siteId]);
    const go = () => ev({ [e.id]: { by: X.me(), at: Date.now(), missed: e.missed.length } }).then(() => toast('Closed out: ' + e.name));
    if (open.length) X.dialog('Close it out?', `<p>${open.length} site${open.length > 1 ? 's were' : ' was'} not visited and ${open.length > 1 ? 'have' : 'has'} no field ticket:</p><ul>${open.map(m => `<li>${esc(m.name)}</li>`).join('')}</ul><p class="small muted">If any of them were done, make the field ticket first so they get invoiced.</p>`, [{ label: 'Go back' }, { label: 'Close it out anyway', cls: 'primary', run: d => { d.close(); go(); } }]); else go(); });
  $$('[data-wft]', p).forEach(b => b.onclick = () => { W.tab = b.dataset.wft; X.draw(); });
  $$('[data-wfc]', p).forEach(c => c.onchange = async () => { const it = L.find(x => x.id === c.dataset.wfc); if (it) { await setDone(it, c.checked); X.draw(); } });
  $$('[data-wfh]', p).forEach(b => b.onclick = () => { W.open[b.dataset.wfh] = !W.open[b.dataset.wfh]; X.draw(); });
  $$('[data-wfg]', p).forEach(b => b.onclick = () => X.goTo(b.dataset.wfg));
  ['#wfEdit', '#wfEdit2'].forEach(s => { const b = $(s, p); if (b) b.onclick = () => editLists('ops'); });
  const w = $('#wfWho', p); if (w) w.onclick = whoForm;
}
function whoForm() {
  const c = cfg(), ppl = X.people().filter(p => p.active !== false && (p.role === 'admin' || ['office', 'ops', 'owner', 'cfo'].includes(p.group))).sort((a, b) => a.name.localeCompare(b.name));
  X.dialog('Who does which workflow', `<p class="small muted" style="margin-top:0">Until you set this, the Office Manager group gets the office list and the Operations Manager group gets the operations list.</p>
    ${ppl.map(p => `<div class="row" style="justify-content:space-between;gap:8px;margin:4px 0"><span>${esc(p.name)}</span><select data-wfw="${p.id}" style="width:auto"><option value="">No workflow</option>${Object.entries(ROLES).map(([k, l]) => `<option value="${k}" ${myRole(p.id) === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`).join('')}`,
    [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async d => { const who = { office: [], ops: [], none: [] }; $$('[data-wfw]').forEach(s => (who[s.value || 'none']).push(s.dataset.wfw));
      try { await X.backend.set('meta/workflow', { who, ...(cfg().start ? {} : { start: today() }) }, { merge: true }); d.close(); toast('Saved'); } catch (e) { toast(errText(e), 'bad'); } } }]);
}
function editLists(r) {
  const c = cfg(), L = (c.roles[r] || []).map(x => ({ ...x }));
  const goOpts = X.screens ? X.screens() : [];
  const row = (it, i) => `<div class="wfedit"><div class="row" style="gap:6px;flex-wrap:wrap"><input data-we="${i}|t" value="${esc(it.t)}" style="flex:1 1 240px" aria-label="Task">
      <select data-we="${i}|freq" style="width:auto">${Object.entries(FREQ).map(([k, l]) => `<option value="${k}" ${it.freq === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <select data-we="${i}|day" style="width:auto" aria-label="Day">${it.freq === 'weekly' ? DOW.slice(1).map((d, j) => `<option value="${j + 1}" ${+it.day === j + 1 ? 'selected' : ''}>${d}</option>`).join('') : it.freq === 'monthly' ? [['first', 'First business day'], ['last', 'Last business day'], ...Array.from({ length: 28 }, (_, j) => [String(j + 1), 'Day ' + (j + 1)])].map(([v, l]) => `<option value="${v}" ${String(it.day) === v ? 'selected' : ''}>${l}</option>`).join('') : it.freq === 'quarterly' ? Array.from({ length: 28 }, (_, j) => `<option value="${j + 1}" ${+it.day === j + 1 ? 'selected' : ''}>Day ${j + 1} after the quarter</option>`).join('') : '<option value="">–</option>'}</select>
      <select data-we="${i}|go" style="width:auto;max-width:180px" aria-label="Screen"><option value="">No screen</option>${goOpts.map(([k, l]) => `<option value="${esc(k)}" ${it.go === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
      <button class="link small" type="button" data-wx="${i}">✕</button></div><textarea data-we="${i}|how" rows="2" placeholder="How to do it (for training)">${esc(it.how || '')}</textarea></div>`;
  const body = () => `<div class="row" style="gap:6px;margin-bottom:8px">${Object.entries(ROLES).map(([k, l]) => `<button class="btn sm ${k === r ? 'primary' : ''}" type="button" data-wr="${k}">${l}</button>`).join('')}</div>
    <label class="chk"><input type="checkbox" id="wfAuto" ${c.auto ? 'checked' : ''}> Tick items off by themselves when the app can see they’re done (leave off while they’re learning)</label>
    <div id="wfL">${L.map(row).join('')}</div><button class="btn sm" type="button" id="wfAdd">+ Task</button>`;
  const read = () => $$('[data-we]').forEach(x => { const [i, k] = x.dataset.we.split('|'); L[+i][k] = k === 'day' && /^\d+$/.test(x.value) ? +x.value : x.value; });
  const wire = () => {
    $$('[data-wr]').forEach(b => b.onclick = () => { read(); save(false).then(() => editLists(b.dataset.wr)); });
    $$('[data-wx]').forEach(b => b.onclick = () => { read(); L.splice(+b.dataset.wx, 1); $('#dlgB').innerHTML = body(); wire(); });
    $$('[data-we$="|freq"]').forEach(s => s.onchange = () => { read(); const i = +s.dataset.we.split('|')[0]; L[i].day = L[i].freq === 'weekly' ? 1 : L[i].freq === 'monthly' ? 'first' : L[i].freq === 'quarterly' ? 20 : null; $('#dlgB').innerHTML = body(); wire(); });
    $('#wfAdd').onclick = () => { read(); L.push({ id: 'u' + Math.random().toString(36).slice(2, 8), t: '', freq: 'daily', day: null, go: '', how: '' }); $('#dlgB').innerHTML = body(); wire(); };
  };
  const save = async close => { read(); const roles = { ...c.roles, [r]: L.filter(x => x.t.trim()) }; try { await X.backend.set('meta/workflow', { roles, auto: $('#wfAuto').checked }, { merge: true }); W.cfg = { ...(W.cfg || {}), roles, auto: $('#wfAuto').checked }; if (close) toast('Saved'); } catch (e) { toast(errText(e), 'bad'); } };
  X.dialog(`Workflow: ${ROLES[r]}`, body(), [{ label: 'Back to the starting list', two: 'Tap again: your changes to this list go', run: async d => { const roles = { ...c.roles }; delete roles[r]; try { await X.backend.set('meta/workflow', { roles: { ...WF_DEFAULT, ...Object.fromEntries(Object.entries(roles).filter(([k]) => k !== r)) } }, { merge: true }); d.close(); toast('Back to the starting list'); } catch (e) { toast(errText(e), 'bad'); } } },
    { label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async d => { await save(true); d.close(); X.draw(); } }]);
  wire();
}
