// My Day → "My workflow": the Office Manager's and Operations Manager's daily, weekly, pay period, monthly and quarterly routine.
// It's a new process for them, so for now every item is ticked by hand (building the habit), each has a short "how" and a button to the
// screen, and where the app can tell, a hint says what it sees ("3 waiting" / "app shows this done"). Auto-ticking can be switched on later.
// The owner sees everyone's progress and can edit the lists.
//   meta/workflow = { roles: { office: [item], ops: [item] }, who: { office: [pids], ops: [pids] }, auto: false }
//   item = { id, t, how, freq: 'daily'|'weekly'|'payperiod'|'monthly'|'quarterly', day, go, hint }
//     weekly day: 1–5 (Mon–Fri); monthly day: 1–28, 'first' (first business day) or 'last' (last business day); quarterly: day of the month after the quarter
//   meta/wf_{pid} = { done: { 'itemId|periodKey': { at } } }
import { $, $$, esc, toast, errText, lsGet, lsSet } from './common.js';

let X = null;
const W = { cfg: null, done: {}, team: {}, tab: 'today', open: {}, own: '', exp: {}, closed: {}, rolled: {}, shared: {} };
const ROLES = { cfo: 'CFO', owner: 'Owner', office: 'Office Manager', ops: 'Operations Manager', shop: 'Shop Foreman', safety: 'Safety Officer' };
const FREQ = { daily: 'Every day', weekly: 'Every week', payperiod: 'Every pay period', monthly: 'Every month', quarterly: 'Every quarter' };
const DOW = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
// shared: the same task on more than one list (same id); whoever ticks it, it's ticked for everyone (meta/wfshared).
const I = (id, freq, day, t, go, hint, how, sec = '', shared = false) => ({ id, freq, day, t, go, hint, how, sec, ...(shared ? { shared: true } : {}) });
// Hand-offs: when one person's task starts another person's (e.g. Operations marks a job Ready to invoice → the Office Manager invoices it).
const HANDOFF = [['o-ready', 'f-inv'], ['o-ts', 'f-payroll'], ['o-tsd', 'f-tsd'], ['o-mclose', 'f-cb1'], ['o-mclose', 'f-mend'], ['o-tk', 'f-mend'], ['o-close', 'f-mend'], ['o-mend', 'f-mend'], ['o-jobs', 'f-codes'], ['r-parts', 'f-bills'], ['o-po', 'f-code']];
const SALES = (sec = '') => I('x-sales', 'daily', null, 'Check the Sales inbox', '', '', 'New requests for quotes, customer questions and bids. Reply or hand it on, and start an estimate for anything to price. Shared: when one of you ticks it, it’s ticked for both.', sec, true);

export const WF_DEFAULT = {
  // Jody: owner and CFO. A starting list to edit.
  cfo: [
    SALES(),
    I('j-team', 'daily', null, 'Look over Team workflows', 'my', '', 'Anything overdue on the team’s lists below. A quick word now saves a mess at month end.'),
    I('j-po', 'daily', null, 'Approve POs over the limit', 'po', 'poapp', 'POs over a person’s limit wait for you.'),
    I('j-cash', 'weekly', 1, 'Cash and receivables', '', '', 'Monday: bank balance, what’s coming in and going out this week, and anything over 60 days on the A/R aging.'),
    I('j-est', 'weekly', 2, 'Estimates out and follow-ups', 'contracts:est', '', 'Quotes out with customers: anything past its valid date or not followed up. Who calls whom.'),
    I('j-week', 'weekly', 5, 'Review the week', 'dash', '', 'Friday: dispatches closed out, sites missed, overtime, units down, jobs ready to invoice.'),
    I('j-pay', 'payperiod', null, 'Payroll check before it goes', 'time', '', 'Hours, overtime and anything unusual, before the Office Manager runs it.'),
    I('j-cc', 'monthly', 8, 'Credit cards uploaded and coded', 'poacct', 'ccup', 'Every card’s statement is in, matched to POs and coded.'),
    I('j-close', 'monthly', 12, 'Month-end close', '', '', 'Bank and card reconciliations done, A/P entered, A/R followed up. Then the P&L.'),
    I('j-pl', 'monthly', 15, 'P&L and job costing review', 'reports', '', 'Last month’s P&L against budget, and the jobs that made or lost money.'),
    I('j-bill', 'monthly', 'last', 'Billing totals check', 'contracts:mend', '', 'Contract billing and month-end billing: totals look right, nothing missed before invoices go out.'),
    I('j-safety', 'monthly', 20, 'Safety numbers and the H&S committee', 'scor', '', 'COR numbers for the month and the committee’s open items.'),
    I('j-gst', 'quarterly', 25, 'GST and WCB', '', '', 'GST return filed (if quarterly) and WCB reporting up to date.'),
    I('j-rates', 'quarterly', 28, 'Estimating rates and markups', 'contracts:est', '', 'Labour, equipment and material costs still right? Compare a few finished jobs with their estimates.'),
  ],
  // Ryan: owner. A starting list to edit.
  owner: [
    I('y-apc', 'weekly', 2, 'Check Alberta Purchasing Connection for bids', 'https://purchasing.alberta.ca/', '', 'Search for landscaping, snow removal and grounds maintenance opportunities. Anything worth pricing: start an estimate and note the closing date.'),
    I('y-quotes', 'weekly', 4, 'Follow up quotes sent', 'contracts:est', '', 'Estimates out with customers: call or email the ones a week old or more. Mark them won or lost.'),
    I('y-cust', 'weekly', 5, 'Touch base with key customers', 'contracts:cust', '', 'Call or visit two of the bigger contract customers: how’s the service, anything coming up.'),
    I('y-winloss', 'monthly', 5, 'Win/loss review', 'contracts:est', '', 'Quotes won and lost last month and why. Adjust pricing or follow-up if a pattern shows.'),
    I('y-sites', 'monthly', 15, 'Quality check on contract sites', 'sites', '', 'Drive by three contract sites: is the work up to standard? Tell the Operations Manager what you find.'),
  ],
  ops: [
    SALES('Dispatch'),
    I('o-wx', 'daily', null, 'Check the forecast and decide on the work', 'my', '', 'Look at the 7-day forecast on My Day. Snow coming? Decide on a snow event or quick jobs and give crews a heads-up by mid-afternoon.', 'Dispatch'),
    I('o-close', 'daily', null, 'Close out routes and jobs that are finished', 'dash', 'events', 'Every snow event and quick job you start shows in the 🚚 Close out box above: end it when the crews are done, check the sites not visited, make field tickets for any that were done (that’s what gets invoiced), then tap Closed out.', 'Dispatch'),
    I('o-mclose', 'monthly', 'first', 'Last month closed out before billing', 'dash', 'events', 'First business day: every route, quick job and field ticket from last month is finished and checked. The office bills straight from them.', 'Dispatch'),
    I('o-routes', 'monthly', 15, 'Route review', 'reports', '', 'Reports Centre → Route timing and Problems: routes running long, missed sites, call-backs. Fix the routes before the next storm.', 'Dispatch'),
    I('o-tk', 'daily', null, 'Check crew field tickets', 'events', 'crewtk', 'Open the crew field tickets waiting for a check: right site, services and ice melt, photos. Fix or send back anything wrong. The office bills from these.', 'Crews & time'),
    I('o-tsd', 'daily', null, 'Check yesterday’s timesheets', 'time', '', 'Every day until the routine is set: missing clock-ins or clock-outs, forgot to clock out, hours that look wrong, notes from the crews. Fix or ask now, not on payroll day. Cut-off is every other Tuesday; the new pay period starts Wednesday.', 'Crews & time'),
    I('o-time', 'daily', null, 'Review time clock items', 'time', 'time', 'Late clock-ins, no GPS, clock-outs away from the shop: OK them or ask the person (💬 Ask). Don’t let them pile up to payroll day.', 'Crews & time'),
    I('o-msg', 'daily', null, 'Answer crew messages', 'msgs', 'msgs', 'Reply to crew messages and questions in Messages.', 'Crews & time'),
    I('o-ts', 'payperiod', null, 'First OK on the pay period’s timesheets', 'time', '', 'Cut-off Tuesday (every other week): give your OK on everyone’s hours in Time Clock first thing, so the Office Manager can finish payroll that day.', 'Crews & time'),
    I('o-safety', 'weekly', 1, 'Toolbox talk with the crews', 'sdash', '', 'A short safety talk: a hazard, an incident or a near miss from last week. Record who attended.', 'Crews & time'),
    I('o-insp', 'monthly', 20, 'Work site inspections for the month', 'sdash', '', 'The monthly work site inspections are done and recorded.', 'Crews & time'),
    I('o-jobs', 'daily', null, 'Move jobs along', 'contracts:oneoff', '', 'In Jobs: schedule approved jobs; when one is finished, mark it Complete with the hours, materials and notes the office needs to bill it.', 'Jobs & billing'),
    I('o-plan', 'weekly', 5, 'Plan next week', 'cal', '', 'Friday: crews, equipment and jobs for next week. Put the big ones on the calendar.', 'Jobs & billing'),
    I('o-ready', 'weekly', 5, 'Hand finished jobs to the office', 'contracts:oneoff', '', 'Friday: every job that’s done goes to Ready to invoice, with what to bill (price, hours or quantities) in the description.', 'Jobs & billing'),
    I('o-mend', 'monthly', 2, 'Go over Month-end billing with the Office Manager', 'contracts:mend', '', 'Extra work, overages and ice melt by property: make sure nothing is missed and the quick job billing (contract / extra / on call) was right.', 'Jobs & billing'),
    I('o-po', 'weekly', 4, 'Approve waiting POs', 'po', 'poapp', 'POs waiting for your approval. Approve or send back with a note.', 'Equipment & approvals'),
  ],
  office: [
    I('f-my', 'daily', null, 'Read notices, tasks and messages', 'my', '', 'Start of the day: anything new on My Day and in Messages.'),
    I('f-tsd', 'daily', null, 'Check yesterday’s timesheets', 'time', '', 'Every day until the routine is set: same check as the Operations Manager, so problems are fixed before payroll. Cut-off is every other Tuesday; the new pay period starts Wednesday.'),
    I('f-code', 'daily', null, 'Coding review: new POs', 'pocode', 'code', 'Check each new PO’s GL account (5000s or 6000s), job code and GST. Send back anything unclear.'),
    I('f-bills', 'daily', null, 'Enter received bills in QuickBooks', 'pobills', 'bills', 'Received POs that aren’t paid by card: enter the bill in QuickBooks, then mark it entered.'),
    I('f-codes', 'daily', null, 'Job codes for approved jobs', 'contracts:oneoff', '', 'Approved jobs without a job code: add the site in the Address Book and give it the next code for that customer.'),
    I('f-pay', 'daily', null, 'Record customer payments', '', '', 'Record cheques, e-transfers and deposits against invoices in QuickBooks.'),
    I('f-ar', 'weekly', 1, 'Follow up overdue invoices', '', '', 'Monday: QuickBooks A/R aging. Call or email anything past 30 days; tell the owner about anything past 60.'),
    I('f-clean', 'weekly', 3, 'Jobs clean-up', 'contracts:oneoff', '', 'Fix 5 to 10 jobs on Jobs → 🧹 Clean up until the list is empty.'),
    I('f-inv', 'weekly', 5, 'Invoice jobs that are Ready to invoice', 'contracts:oneoff', 'ready', 'Friday: invoice each job in QuickBooks, then set its billing to Invoiced with the date.'),
    I('f-payroll', 'payperiod', null, 'Payroll: final timesheet approval and lock the pay period', 'time', '', 'Cut-off is every other Tuesday (the new pay period starts Wednesday): check the Operations Manager’s OK is in, approve, lock the period, and run payroll.'),
    I('f-cb1', 'monthly', 'first', 'Contract billing: beginning-of-month contracts', 'contracts:bill', 'cbinv', 'Sales & Invoicing → Contract billing: work out billing, print the sheet, invoice each contract in QuickBooks and tap Invoiced with the QuickBooks #.'),
    I('f-fuel', 'monthly', 'first', 'Enter last month’s diesel average', 'contracts:bill', 'fuel', 'For the fuel surcharge: the average diesel price per litre from last month’s fuel bills.'),
    I('f-cc', 'monthly', 5, 'Upload and code last month’s credit card statements', 'poacct', 'ccup', 'Purchasing → Credit cards: upload each card’s statement, match the POs, code the rest, make the QuickBooks file.'),
    I('f-rec', 'monthly', 10, 'Reconcile the bank and credit cards', 'poacct', '', 'In QuickBooks, reconcile each bank account and credit card to its statement.'),
    I('f-mend', 'monthly', 'last', 'Month-end billing: extras, overages and ice melt', 'contracts:mend', '', 'Last business day: Month-end billing → one invoice per property. Open the field tickets to match each line. Use Reports → Dispatch summary by site.'),
    I('f-cbe', 'monthly', 'last', 'Contract billing: end-of-month contracts', 'contracts:bill', '', 'Contract billing for the contracts billed at the end of the month.'),
    I('f-gst', 'quarterly', 20, 'GST return (if you file quarterly)', '', '', 'Prepare and file the GST return for the quarter that just ended.'),
  ],
  // Shop Foreman: works in the HL crew app (Work orders, Maintenance inspections, POs, Pre-use inspections).
  shop: [
    I('r-wo', 'daily', null, 'Check new repair requests and work orders', 'wo', '', 'Open Work orders: new repair requests from the crews come in here. Decide what gets fixed first and who does it.'),
    I('r-pre', 'daily', null, 'Pre-use inspection problems', 'wo', '', 'Any unit that failed its pre-use check: fix it now, or take it out of service and tell the Operations Manager.'),
    I('r-time', 'daily', null, 'Log your time on each work order', 'wo', '', 'Start and stop the timer on the work order you’re on, so the hours go against the right unit.'),
    I('r-parts', 'daily', null, 'Receive parts that came in', 'po', '', 'Purchase orders: mark parts received and attach the packing slip or invoice photo.'),
    I('r-close', 'daily', null, 'Finish work orders properly', 'wo', '', 'Before you close one: what was done, parts used, photos of the work (receipts go on the PO), and hours or km.'),
    I('r-plan', 'weekly', 1, 'Plan the shop week', 'minsp', '', 'Monday: units coming due for service by hours, km or date, and the parts to order for them.'),
    I('r-fleet', 'weekly', 3, 'Fleet check', 'wo', '', 'Units out of service, maintenance coming due, pre-use inspection defects that aren’t fixed. Mark units out of service (or back in) so the Operations Manager knows.'),
    I('r-walk', 'weekly', 3, 'Shop and yard walk-around', '', '', 'Housekeeping, spills, the fuel area, extinguishers in place, nothing blocking exits. Fix it or write it up.'),
    I('r-oos', 'weekly', 5, 'Units out of service: update the Operations Manager', '', '', 'Friday: which units are down, why, and when they’ll be back, so next week’s crews can be planned.'),
    I('r-svc', 'monthly', 'first', 'Service schedule for the month', 'minsp', '', 'Maintenance inspections: what is due this month by hours, km or date. Book the time.'),
    I('r-insp', 'monthly', 20, 'Monthly maintenance inspections done', 'minsp', '', 'Every unit due this month has its maintenance inspection recorded.'),
    I('r-tools', 'monthly', 15, 'Shop tools and equipment check', '', '', 'Compressor, hoist, chargers, grinders, guards, cords: anything damaged gets tagged out.'),
    I('r-stock', 'monthly', 'last', 'Parts and fluids: count and reorder', 'po', '', 'Oil, filters, grease, washer fluid, blades and common parts. Make the POs for what’s low.'),
  ],
  // Safety Officer: incidents, inspections, training and the COR program. Hidden from the person until Safety is launched.
  safety: [
    I('s-inc', 'daily', null, 'New incident and hazard reports', 'sdash', '', 'Read each new report the same day. Start the investigation for anything serious; WCB and OHS reporting deadlines are short.'),
    I('s-flha', 'daily', null, 'Spot-check yesterday’s FLHAs', 'flha', '', 'Pick a few FLHAs from yesterday: are the hazards real and the controls specific? Coach the crew if they’re copy-paste.'),
    I('s-msg', 'daily', null, 'Answer crew safety questions', 'msgs', '', 'Messages from crews about PPE, procedures or hazards.'),
    I('s-tbt', 'weekly', 1, 'Toolbox talk ready', 'sforms', '', 'Monday: a topic from last week’s incidents, near misses or the season (cold, ice, fatigue). Record who attended.'),
    I('s-visit', 'weekly', 3, 'Visit a crew in the field', 'sforms', '', 'An unannounced site visit or work site inspection with one crew. Record it.'),
    I('s-acts', 'weekly', 5, 'Follow up open safety actions', 'sdash', '', 'Friday: corrective actions from inspections and incidents that are due or overdue. Chase the owner.'),
    I('s-minsp', 'monthly', 5, 'Monthly workplace inspections', 'sforms', '', 'The shop, the yard and at least one work site, each recorded with its action items.'),
    I('s-kits', 'monthly', 10, 'First aid kits, eyewash and extinguishers', '', '', 'Every truck and the shop: kits stocked, eyewash in date, extinguishers charged and tagged.'),
    I('s-train', 'monthly', 15, 'Training and tickets coming due', 'speople', '', 'Employee profiles: first aid, WHMIS, licences and other tickets expiring in the next 60 days. Book the renewals.'),
    I('s-jhsc', 'monthly', 20, 'H&S committee: actions and next meeting', 'jhsc', '', 'Committee actions due, recommendations waiting on an answer, and is the next meeting booked.'),
    I('s-cor', 'monthly', 'last', 'Monthly COR numbers', 'scor', '', 'Incidents, near misses, inspections and FLHA completion for the month. Anything trending the wrong way goes to the action plan.'),
    I('s-docs', 'monthly', 25, 'Documents due for review', 'sctl', '', 'Document control: anything overdue or due soon. Review it, or revise it with the change recorded.'),
    I('s-drill', 'quarterly', 15, 'Emergency response drill', 'sforms', '', 'Run a drill (fire, injury, spill or vehicle) and record who took part and what to improve.'),
    I('s-fha', 'quarterly', 20, 'Hazard assessments up to date', 'sctl', '', 'Any new task, equipment or site since the last review needs a hazard assessment.'),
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
  if (Object.values(c.who).some(l => (l || []).includes(pid))) return ''; const g = p && (p.group || ''); return g === 'owner' ? (/^jody\b/i.test(p.name || '') ? 'cfo' : 'owner') : { cfo: 'cfo', office: 'office', ops: 'ops', shop: 'shop', safety: 'safety' }[g] || ''; };
const peopleIn = r => X.people().filter(p => p.active !== false && myRole(p.id) === r);

const officeP = p => !!p && (p.role === 'admin' || ['owner', 'cfo', 'office', 'ops'].includes(p.group));
const pathOf = pid => officeP(X.people().find(p => p.id === pid)) ? 'meta/wf_' + pid : 'profiles/' + pid;
const readDone = (path, d) => !d ? {} : path.startsWith('meta/') ? d.done || {} : Object.fromEntries(((d.wf || {}).list || []).map(([k, at]) => [k, { at }]));
const watchDone = (pid, cb) => { const path = pathOf(pid); return X.backend.watch(path, d => cb(readDone(path, d)), () => {}); };
export function initWorkflow(ctx) {
  X = ctx;
  ctx.unsubs.push(ctx.backend.watch('meta/workflow', d => { W.cfg = d; redraw(); }, () => {}));
  ctx.unsubs.push(ctx.backend.watch('meta/evclose', d => { W.closed = d || {}; redraw(); }, () => {}));
  ctx.unsubs.push(ctx.backend.watch('meta/wfshared', d => { W.shared = (d && d.done) || {}; redraw(); }, () => {}));
  W.mine = false; W.watched = {};
  // The owner sees the team's progress.
}
const redraw = () => { if (X && X.tab() === 'my') X.draw(); };

// The close-out item is done only when every dispatch is closed out (not just ended).
const hintOf = it => { if (it.hint === 'oos' && X.units) { const o = oosState(); return { done: !o.changed, txt: o.changed ? 'changes to check' : '' }; }
  if (it.hint === 'events' && X.events) { const n = closeouts().length; return { done: !n, txt: `${n} to close out` }; } if (!it.hint || !X.hint) return null; try { return X.hint(it.hint); } catch (e) { return null; } };
const sharedBy = it => it.shared ? W.shared[it.id + '|' + periodFor(it).key] : null;
const isDone = (it, done) => { const P = periodFor(it); return !!done[it.id + '|' + P.key] || !!sharedBy(it) || (cfg().auto && (hintOf(it) || {}).done === true); };
const listFor = r => (cfg().roles[r] || []).filter(it => periodFor(it).show);
const GROUPS = [['today', 'Today', it => it.freq === 'daily'], ['week', 'This week', it => it.freq === 'weekly'], ['pay', 'Pay period', it => it.freq === 'payperiod'], ['month', 'This month', it => it.freq === 'monthly' || it.freq === 'quarterly']];
// Nothing due before the workflows started counts as overdue (no wall of red on day one).
const startOf = done => cfg().start || Object.values(done || {}).reduce((a, v) => { const k = v && v.at ? ymd(new Date(v.at)) : null; return k && (!a || k < a) ? k : a; }, '') || today();
const late = (it, done) => { const due = periodFor(it).due; return !isDone(it, done) && due < today() && due >= startOf(done); };
const stats = (r, done) => { const L = listFor(r), d = L.filter(it => isDone(it, done)), over = L.filter(it => late(it, done)); return { L, d, over }; };

// Every dispatch (snow event or quick job) becomes a close-out item on the Operations list once it's ended (or still running after
// 24 h, in red) until it's closed out: end it, check the
// sites that weren't visited, make a field ticket for any that were done (that's what gets it invoiced), then tap Closed out.
// A dispatch that was ended before any crew started a site (set up by mistake, then ended) isn't a close-out: it shows as one
// short line to confirm, and doesn't count against the task. Marked a mistake, it goes to Jody to delete. Deleted ones never show.
const OPEN_H = 24, openLong = e => !e.active || Date.now() - e.startMs >= OPEN_H * 36e5;
const closeouts = () => (X.events ? X.events(id => !!W.closed[id]) : []).filter(e => !W.closed[e.id] && !(e.none && !e.active) && openLong(e));
const mistakes = () => (X.events ? X.events(id => !!W.closed[id]) : []).filter(e => !W.closed[e.id] && e.none && !e.active);
const toDelete = () => (X.allEvents ? X.allEvents() : []).filter(e => (W.closed[e.id] || {}).mistake && !(W.closed[e.id] || {}).kept);
function mistakeHTML() {
  const M = mistakes(); if (!M.length) return '';
  return `<div class="wfclose" style="border-style:dashed;background:transparent"><p class="small" style="margin:0 0 4px"><b>Ended before anyone started</b> <span class="muted">· set up by mistake? These don't count as close-outs.</span></p>${M.map(e => `<div class="row small" style="justify-content:space-between;gap:6px;flex-wrap:wrap;margin:3px 0"><span>${esc(e.name)} <span class="muted">· ${esc(new Date(e.startMs).toLocaleString('en-CA', { weekday: 'short', hour: 'numeric', minute: '2-digit' }))}</span></span><span class="row" style="gap:4px"><button class="btn sm" type="button" data-wfmis="${e.id}">Mistake: ask Jody to delete</button><button class="btn sm" type="button" data-wfok="${e.id}">It's fine</button></span></div>`).join('')}</div>`;
}
function delHTML() {
  const D = toDelete(); if (!D.length) return '';
  return `<div class="wfclose"><b>🗑 ${D.length === 1 ? 'A dispatch was' : D.length + ' dispatches were'} set up by mistake</b> <span class="small muted">· ended before anyone started. Delete to clear it from the records.</span>${D.map(e => `<div class="row small" style="justify-content:space-between;gap:6px;flex-wrap:wrap;margin:4px 0"><span>${esc(e.name || 'Dispatch')} <span class="muted">· ${esc(new Date(e.startMs || 0).toLocaleString('en-CA', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))}</span></span><span class="row" style="gap:4px"><button class="btn sm" type="button" data-wfdel="${e.id}">🗑 Delete</button><button class="btn sm" type="button" data-wfkeep="${e.id}">Keep</button></span></div>`).join('')}</div>`;
}
function closeHTML() {
  const L = closeouts(); if (!L.length) return '';
  const hrs = ms => Math.round((Date.now() - ms) / 36e5);
  return `<div class="wfclose"><b>🚚 Close out ${L.length === 1 ? 'this dispatch' : `these ${L.length} dispatches`}</b>${L.map(e => `<div class="wfev ${e.active ? 'late' : ''}">
    <div class="row" style="justify-content:space-between;gap:6px;flex-wrap:wrap"><div><b>${esc(e.name)}</b> <span class="small muted">${e.quick ? 'quick job' : e.touch ? 'site checks & touch-ups' : 'snow event'} · started ${esc(new Date(e.startMs).toLocaleString('en-CA', { weekday: 'short', hour: 'numeric', minute: '2-digit' }))}</span>${e.crew && e.crew.length ? `<div class="wfcrew">👷 ${esc(e.crew.join(', '))}</div>` : ''}</div>
      ${e.active ? `<span class="tag red">Still running ${hrs(e.startMs)} h: end it when the crews are done</span>` : '<span class="tag green">Ended</span>'}</div>
    ${!e.loaded ? '<p class="small muted" style="margin:4px 0">Checking the sites…</p>' : e.missed.length ? `<p class="small" style="margin:4px 0"><b>${e.missed.length} site${e.missed.length > 1 ? 's' : ''} not visited.</b> Still need service? Done but not logged? Make a field ticket so it gets invoiced.</p><ul class="tclist">${e.missed.map(m => `<li class="row" style="justify-content:space-between;gap:6px;flex-wrap:wrap"><span>${esc(m.name)}${m.crew || m.route ? ` <span class="small muted">· ${esc([m.route, m.crew].filter(Boolean).join(': '))}</span>` : ''}${(W.closed['_skip_' + e.id] || {})[m.siteId] ? ' <span class="tag" style="background:#6b7785">not needed</span>' : ''}</span><span class="row" style="gap:4px"><button class="btn sm" type="button" data-wft2="${e.id}|${m.siteId}">🧾 Field ticket</button>${(W.closed['_skip_' + e.id] || {})[m.siteId] ? `<button class="link small" type="button" data-wfnsu="${e.id}|${m.siteId}">undo</button>` : `<button class="link small" type="button" data-wfns="${e.id}|${m.siteId}">not needed</button>`}</span></li>`).join('')}</ul>` : '<p class="small" style="margin:4px 0">✓ Every site was visited.</p>'}${e.loaded && e.elsewhere && e.elsewhere.length ? `<p class="small muted" style="margin:2px 0 4px">✓ ${e.elsewhere.length} more done on another route or quick job: ${esc(e.elsewhere.map(m => m.name).join(', '))}</p>` : ''}
    <div class="row" style="gap:6px;margin-top:4px;flex-wrap:wrap">${e.active ? '<button class="btn sm" type="button" data-wfg="dash">Open Dispatch ›</button>' : `<button class="btn sm" type="button" data-wfview="${e.id}">🗺 View routes</button><button class="btn sm" type="button" data-wfrep="${e.id}">📊 Report</button>`}<button class="btn sm ${e.active ? '' : 'primary'}" type="button" data-wfcl="${e.id}" ${e.active ? 'disabled title="End it first"' : ''}>✓ Closed out</button></div></div>`).join('')}</div>`;
}
// Watches start once the people list has loaded (it can arrive after the app starts): mine, and for the owner, everyone with a list.
function ensureWatch() {
  if (!X.people().length) return;
  if (!W.mine) { W.mine = true; X.unsubs.push(watchDone(X.me(), d => { W.done = d; redraw(); })); }
  const team = X.isOwner() ? r => !!r : (X.seesTeam && X.seesTeam()) ? r => ['office', 'ops'].includes(r) : null;
  if (team) X.people().filter(p => p.active !== false && p.id !== X.me() && team(myRole(p.id)) && !W.watched[p.id]).forEach(p => { W.watched[p.id] = true; X.unsubs.push(watchDone(p.id, d => { W.team[p.id] = d; redraw(); })); });
}
// Out of service / back in service, for the Operations Manager: what changed since they last tapped Got it.
const oosNow = () => (X.units ? X.units() : []).filter(u => u.oos);
const oosSeen = () => W.closed['_oos_' + X.me()] || null;
function oosState() { const now = oosNow(), seen = oosSeen(), ids = new Set(now.map(u => u.id));
  if (!seen) return { now, added: now, back: [], changed: now.length > 0 };
  const was = new Set(seen.ids || []), added = now.filter(u => !was.has(u.id)), back = (seen.units || []).filter(u => !ids.has(u.id)); return { now, added, back, changed: added.length + back.length > 0 }; }
function oosHTML() {
  if (!X.units) return ''; const o = oosState(); if (!o.now.length && !o.back.length) return '';
  return `<div class="wfclose"><div class="row" style="justify-content:space-between;gap:6px;flex-wrap:wrap"><b>🚧 Equipment: ${o.now.length ? `${o.now.length} out of service` : 'everything is running'}</b>${o.changed ? '<button class="btn sm primary" type="button" id="wfOos">Got it</button>' : '<span class="small muted">no change since you last checked</span>'}</div>
    ${o.now.length ? `<ul class="tclist" style="margin:4px 0 0">${o.now.map(u => `<li>${esc(u.name)}${o.added.some(x => x.id === u.id) && oosSeen() ? ' <span class="tag red">new</span>' : ''}${u.note ? ` <span class="small muted">· ${esc(u.note)}</span>` : ''}</li>`).join('')}</ul>` : ''}
    ${o.back.length ? `<p class="small" style="margin:6px 0 0;color:#1e7b45"><b>Back in service:</b> ${o.back.map(u => esc(u.name)).join(', ')}</p>` : ''}</div>`;
}
// "➜ Dianna: Invoice jobs…" / "⬅ from Art: Hand finished jobs…" under a task that hands off to (or comes from) someone else's.
const roleOfItem = id => Object.keys(ROLES).find(r => (cfg().roles[r] || []).some(x => x.id === id));
const firstName = r => { const p = peopleIn(r)[0]; return p ? p.name.split(' ')[0] : ROLES[r]; };
function handoffHTML(it) {
  const out = HANDOFF.filter(([a]) => a === it.id).map(([, b]) => [roleOfItem(b), b]).filter(x => x[0]), inn = HANDOFF.filter(([, b]) => b === it.id).map(([a]) => [roleOfItem(a), a]).filter(x => x[0]);
  const name = (r, id) => esc(((cfg().roles[r] || []).find(x => x.id === id) || {}).t || '');
  return [...out.map(([r, id]) => `<span class="wfho">➜ starts ${esc(firstName(r))}’s “${name(r, id)}”</span>`), ...inn.map(([r, id]) => `<span class="wfho">⬅ after ${esc(firstName(r))}’s “${name(r, id)}”</span>`)].join('');
}
// One item.
function itemHTML(it) {
  const P = periodFor(it), dn = isDone(it, W.done), hi = hintOf(it), lt = late(it, W.done), soon = !dn && P.due === today();
        return `<li class="${dn ? 'done' : ''}"><label class="wfck"><input type="checkbox" data-wfc="${it.id}" ${dn ? 'checked' : ''}><span><b>${esc(it.t)}</b>${it.freq !== 'daily' ? ` <span class="small ${lt ? '' : 'muted'}" style="${lt ? 'color:#b91c1c;font-weight:600' : ''}">${lt ? 'was due' : soon ? 'due today' : P.due < today() && !dn ? 'was due' : 'due'} ${esc(dLong(P.due))}</span>` : ''}
          ${handoffHTML(it)}${it.shared ? (sb => sb && sb.by !== X.me() ? ` <span class="tag green" style="margin-left:4px">done by ${esc(((X.people().find(p => p.id === sb.by) || {}).name || '').split(' ')[0])}</span>` : ` <span class="tag" style="margin-left:4px">shared</span>`)(sharedBy(it)) : ''}${hi && !dn ? `<span class="tag ${hi.done ? 'green' : 'amber'}" style="margin-left:4px">${hi.done ? '✓ app shows this done' : esc(hi.txt || '')}</span>` : ''}</span></label>
          <div class="wfact">${it.how ? `<button class="link small" type="button" data-wfh="${it.id}">${W.open[it.id] ? 'hide' : 'how'}</button>` : ''}${it.go && (/^https?:/.test(it.go) || !X.canGo || X.canGo(it.go)) ? `<button class="btn sm" type="button" data-wfg="${esc(it.go)}">${/^https?:/.test(it.go) ? 'Open website ↗' : 'Open ›'}</button>` : ''}</div>
          ${W.open[it.id] ? `<div class="small wfhow">${esc(it.how)}</div>` : ''}</li>`;
}
// Items under section headings (Operations): tap a heading to roll it up; a finished section rolls itself up.
function listHTML(items, r) {
  if (!items.length) return '<li class="small muted">Nothing in this list.</li>';
  if (!items.some(it => it.sec)) return items.map(itemHTML).join('');
  const secs = [...new Set(items.map(it => it.sec || 'Other'))];
  return secs.map(sec => { const L = items.filter(it => (it.sec || 'Other') === sec), d = L.filter(it => isDone(it, W.done)).length, k = r + '|' + sec, rolled = W.rolled[k] ?? (d === L.length), lt = L.some(it => late(it, W.done));
    return `<li class="wfsec"><button type="button" class="wfsech" data-wfsec="${esc(k)}" aria-expanded="${!rolled}"><span>${rolled ? '▸' : '▾'} <b>${esc(sec)}</b></span><span class="small ${d === L.length ? '' : 'muted'}" style="${d === L.length ? 'color:#1e7b45' : lt ? 'color:#b91c1c' : ''}">${d === L.length ? '✓ ' : ''}${d} of ${L.length}${lt ? ' · overdue' : ''}</span></button></li>${rolled ? '' : L.map(itemHTML).join('')}`; }).join('');
}
export function workflowHTML() {
  if (!X) return '';
  ensureWatch();
  const owner = X.isOwner(); let r = owner ? (W.own || myRole() || 'cfo') : myRole();
  if (r === 'safety' && !owner && !(X.safetyLive && X.safetyLive())) r = '';
  let h = '';
  if (r) {
    const L = listFor(r); if (!L.some((GROUPS.find(x => x[0] === W.tab) || GROUPS[0])[2])) { const f = GROUPS.find(x => L.some(x[2])); if (f) W.tab = f[0]; }
    if (X.compact && !W.openCard) { const s0 = stats(r, W.done), next = L.filter(GROUPS[0][2]).find(it => !isDone(it, W.done)) || L.find(it => !isDone(it, W.done));
      return h + `<div class="card wfcard"><div class="row" style="justify-content:space-between;gap:8px;align-items:center"><div><b>📋 My workflow</b> <span class="small">${s0.d.length} of ${s0.L.length} done${s0.over.length ? ` · <b style="color:#b91c1c">${s0.over.length} overdue</b>` : ''}</span>${next ? `<div class="small muted">Next: ${esc(next.t)}</div>` : '<div class="small" style="color:#1e7b45">All done for now ✓</div>'}</div><button class="btn sm" type="button" data-wfopen="1">Open ▾</button></div></div>`; }
    const s = stats(r, W.done), byDue = (a, b) => periodFor(a).due.localeCompare(periodFor(b).due) || (L.indexOf(a) - L.indexOf(b));
    const open = L.filter(it => !isDone(it, W.done)), over = open.filter(it => late(it, W.done)).sort(byDue), now = open.filter(it => !late(it, W.done) && periodFor(it).due <= today()).sort(byDue),
      later = open.filter(it => periodFor(it).due > today()).sort(byDue), done = L.filter(it => isDone(it, W.done)), LMAX = 5;
    const pct = s.L.length ? Math.round(s.d.length / s.L.length * 100) : 0;
    // Folded (the default on the office My day): one line with the counts that matter and the next thing to do.
    if (W.big == null) W.big = !!lsGet('wf-big', false);
    const nxt = over[0] || now[0] || later[0], nCl = r === 'ops' ? closeouts().length : 0, nDel = X.canDel && X.canDel() ? toDelete().length : 0;
    if (!X.compact && !W.big) h += `<div class="card wfrib"><b class="wfribt">📋 My workflow</b>${owner ? `<select data-wfrole style="width:auto;font-size:.85rem;padding:2px 6px" aria-label="Whose list">${Object.entries(ROLES).map(([k, l]) => `<option value="${k}" ${r === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>` : `<span class="small muted">${esc(ROLES[r])}</span>`}<span class="wfbar" style="max-width:140px"><i style="width:${pct}%"></i></span><span class="small">${s.d.length}/${s.L.length}</span>
      ${now.length ? `<span class="tag amber" style="margin:0">${now.length} due today</span>` : ''}${over.length ? `<span class="tag red" style="margin:0">${over.length} overdue</span>` : ''}${nCl ? `<span class="tag red" style="margin:0">🚚 ${nCl} to close out</span>` : ''}${nDel ? `<span class="tag" style="margin:0;background:#6b7785">🗑 ${nDel} to delete</span>` : ''}${!now.length && !over.length ? '<span class="small" style="color:#1e7b45">✓ caught up</span>' : ''}
      ${nxt ? `<span class="small muted wfnext">Next: ${esc(nxt.t)}</span>` : '<span class="wfnext"></span>'}<button class="btn sm" type="button" data-wfbig="1">Open ▾</button></div>`;
    else h += `<div class="card wfcard"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px;align-items:center"><h3 style="margin:0">📋 My workflow ${owner ? `<select data-wfrole style="width:auto;font-size:.85rem;padding:2px 6px;margin-left:4px" aria-label="Whose list">${Object.entries(ROLES).map(([k, l]) => `<option value="${k}" ${r === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>` : `<span class="small muted">· ${esc(ROLES[r])}</span>`}</h3><span class="row" style="gap:8px;align-items:center"><span class="small">${s.d.length} of ${s.L.length} done${s.over.length ? ` · <b style="color:#b91c1c">${s.over.length} overdue</b>` : ''}</span>${X.compact ? '' : '<button class="btn sm" type="button" data-wfbig="0">Close ▴</button>'}</span></div>
      <div class="wfbar" style="margin:8px 0 6px"><i style="width:${pct}%"></i></div>${[0, 6].includes(new Date().getDay()) ? '<p class="small muted" style="margin:0 0 4px">Weekend: no daily list today.</p>' : ''}
      ${r === 'ops' ? closeHTML() + mistakeHTML() : ''}${X.canDel && X.canDel() ? delHTML() : ''}
      ${over.length ? `<div class="wfhd" style="color:#b91c1c">Overdue</div><ul class="wflist">${listHTML(over, r + '|o')}</ul>` : ''}
      <div class="wfhd">Due today</div><ul class="wflist">${now.length ? listHTML(now, r) : `<li class="small" style="color:#1e7b45;padding:6px 0">${L.length ? 'All caught up for today ✓' : 'Nothing in this list.'}</li>`}</ul>
      ${later.length ? `<div class="wfhd">Coming up</div><ul class="wflist wflater">${(W.allLater ? later : later.slice(0, LMAX)).map(itemHTML).join('')}</ul>${later.length > LMAX ? `<button class="link small" type="button" id="wfMore">${W.allLater ? 'Show less' : `+ ${later.length - LMAX} more · show all`}</button>` : ''}` : ''}
      ${done.length ? `<details class="wfdone" ${W.doneOpen ? 'open' : ''}><summary class="small muted">✓ ${done.length} done</summary><ul class="wflist">${done.sort(byDue).map(itemHTML).join('')}</ul></details>` : ''}
      ${owner ? '<p class="small" style="margin:6px 0 0"><button class="link small" type="button" id="wfEdit">Edit the lists</button></p>' : !X.compact && X.canAddOwn && X.canAddOwn() ? '<p class="small" style="margin:6px 0 0"><button class="link small" type="button" id="wfMine">+ Add to my list</button></p>' : ''}${X.compact ? '<p style="margin:6px 0 0"><button class="btn sm" type="button" data-wfopen="0">Close ▴</button></p>' : ''}</div>`;
  }
  if (owner || (X.seesTeam && X.seesTeam())) {
    const team = Object.keys(ROLES).filter(rr => owner || ['office', 'ops'].includes(rr)).flatMap(rr => peopleIn(rr).map(p => ({ p, rr, s: stats(rr, p.id === X.me() ? W.done : (W.team[p.id] || {})) })));
    if (W.teamBig == null) W.teamBig = !!lsGet('wf-team-big', false);
    const lateN = team.reduce((a, t) => a + t.s.over.length, 0);
    if (!W.teamBig) h += `<div class="card wfrib"><b class="wfribt">📋 Team workflows</b><span class="row" style="gap:6px;flex-wrap:wrap">${team.map(({ p, s }) => { const pc = s.L.length ? Math.round(s.d.length / s.L.length * 100) : 0, ini = (p.name || '?').split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();
        return `<span class="wfav sm" title="${esc(p.name)}: ${s.d.length} of ${s.L.length} done${s.over.length ? ', ' + s.over.length + ' late' : ''}" style="${s.over.length ? 'background:#fde8e8;color:#b91c1c' : pc === 100 ? 'background:#e6f4ea;color:#1e7b45' : ''}">${esc(ini)}</span>`; }).join('')}</span>
      ${lateN ? `<span class="tag red" style="margin:0">${lateN} late</span>` : '<span class="small" style="color:#1e7b45">no one late</span>'}<span class="wfnext"></span><button class="btn sm" type="button" data-wftb="1">Open ▾</button></div>`;
    else h += `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><h3 style="margin:0">📋 Team workflows</h3><div class="row" style="gap:6px">${owner ? '<button class="btn sm" type="button" id="wfWho">Who does which</button><button class="btn sm" type="button" id="wfEdit2">Edit the lists</button>' : ''}<button class="btn sm" type="button" data-wftb="0">Close ▴</button></div></div>${owner ? '' : '<p class="small muted" style="margin:4px 0 0">So you can see each other’s routine and timing. Tap a name to see their whole list; ➜ shows where one person’s task starts the other’s.</p>'}
      ${team.length ? `<div class="wfteam">${team.map(({ p, rr, s }) => { const d = p.id === X.me() ? W.done : (W.team[p.id] || {}), pc = s.L.length ? Math.round(s.d.length / s.L.length * 100) : 0, ini = (p.name || '?').split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();
        return `<button type="button" class="wfprow" data-wfx="${p.id}" aria-expanded="${!!W.exp[p.id]}"><span class="wfav">${esc(ini)}</span><span class="wfpn"><b>${esc((p.name || '').split(' ')[0])}</b><span class="small muted">${esc(ROLES[rr])}</span></span><span class="wfbar"><i style="width:${pc}%;${s.over.length ? 'background:#c26a00' : ''}"></i></span><span class="small" style="min-width:42px;text-align:right">${s.d.length}/${s.L.length}</span>${s.over.length ? `<span class="tag red" style="margin-left:0">${s.over.length} late</span>` : '<span style="min-width:52px"></span>'}</button>
          ${W.exp[p.id] ? `<div class="wfpdet">${rr === 'ops' && closeouts().length ? `<p class="small" style="margin:2px 0 6px"><b>🚚 Dispatches to close out:</b> ${closeouts().map(e => `${esc(e.name)}${e.active ? ' (still running)' : e.missed.length ? ` (${e.missed.length} not visited)` : ''}`).join(' · ')}</p>` : ''}${GROUPS.map(([, l, fn]) => { const n = s.L.filter(fn); return n.length ? `<div class="small" style="margin:4px 0"><b>${l}:</b> ${n.map(it => { const dn = isDone(it, d), lt = late(it, d); return `<span style="white-space:nowrap;margin-right:10px;${lt ? 'color:#b91c1c' : dn ? 'color:#1e7b45' : ''}">${dn ? '✓' : lt ? '!' : '○'} ${esc(it.t)}</span>`; }).join('')}</div>` : ''; }).join('')}</div>` : ''}`; }).join('')}</div><p class="small muted" style="margin:6px 0 0">Tap a person to see their list.</p>` : '<p class="small muted" style="margin:6px 0 0">No one has a workflow yet. Tap “Who does which”.</p>'}
      ${owner ? `<p class="small muted" style="margin:6px 0 0">While they learn, they tick each item themselves${cfg().auto ? '' : ' (the app only shows a hint)'}. ${cfg().auto ? 'Items the app can see done tick themselves.' : 'Once they’re in the habit, switch on auto-ticking under “Edit the lists”.'}</p>` : ''}</div>`;
  }
  return h;
}
async function setDone(it, on) {
  if (it.shared) { const k = it.id + '|' + periodFor(it).key, sh = { ...W.shared }; if (on) sh[k] = { by: X.me(), at: Date.now() }; else delete sh[k];
    const cut = Date.now() - 100 * 864e5; Object.keys(sh).forEach(x => { if ((sh[x].at || 0) < cut) delete sh[x]; }); W.shared = sh;
    try { await X.backend.set('meta/wfshared', { done: sh }); } catch (e) { toast(errText(e), 'bad'); } return; }
  const P = periodFor(it), k = it.id + '|' + P.key, done = { ...W.done };
  if (on) done[k] = { at: Date.now() }; else delete done[k];
  // Keep the last ~3 months of ticks.
  const cut = Date.now() - 100 * 864e5; Object.keys(done).forEach(x => { if ((done[x].at || 0) < cut) delete done[x]; });
  W.done = done; const path = pathOf(X.me());
  try { if (path.startsWith('meta/')) await X.backend.set(path, { done }); else await X.backend.set(path, { wf: { list: Object.entries(done).map(([k2, v]) => [k2, v.at]), upd: Date.now() } }, { merge: true }); } catch (e) { toast(errText(e), 'bad'); }
}
export function wireWorkflow(p) {
  if (!X) return;
  const r = X.isOwner() ? (W.own || myRole() || 'cfo') : myRole(), L = r ? cfg().roles[r] || [] : [];
  $$('[data-wfown]', p).forEach(b => b.onclick = () => { W.own = b.dataset.wfown; X.draw(); });
  $$('[data-wfbig]', p).forEach(b => b.onclick = () => { W.big = b.dataset.wfbig === '1'; lsSet('wf-big', W.big); X.draw(); });
  $$('[data-wftb]', p).forEach(b => b.onclick = () => { W.teamBig = b.dataset.wftb === '1'; lsSet('wf-team-big', W.teamBig); X.draw(); });
  $$('[data-wfopen]', p).forEach(b => b.onclick = () => { W.openCard = b.dataset.wfopen === '1'; X.draw(); });
  $$('[data-wfsec]', p).forEach(b => b.onclick = () => { const k = b.dataset.wfsec; W.rolled[k] = b.getAttribute('aria-expanded') === 'true'; X.draw(); });
  const oo = $('#wfOos', p); if (oo) oo.onclick = async () => { const now = oosNow(); try { await X.backend.set('meta/evclose', { ['_oos_' + X.me()]: { ids: now.map(u => u.id), units: now.map(u => ({ id: u.id, name: u.name })), at: Date.now() } }, { merge: true }); } catch (e) { toast(errText(e), 'bad'); } };
  $$('[data-wfx]', p).forEach(b => b.onclick = () => { W.exp[b.dataset.wfx] = !W.exp[b.dataset.wfx]; X.draw(); });
  $$('[data-wft2]', p).forEach(b => b.onclick = () => { const [eid, sid] = b.dataset.wft2.split('|'), e = closeouts().find(x => x.id === eid); X.ticket({ siteId: sid, eventId: eid, start: e ? e.startMs : undefined, why: 'Not logged by the crew during ' + (e ? e.name : 'the dispatch') }); });
  const ev = async patch => { try { await X.backend.set('meta/evclose', patch, { merge: true }); } catch (e) { toast(errText(e), 'bad'); } };
  $$('[data-wfnsu]', p).forEach(b => b.onclick = () => { const [eid, sid] = b.dataset.wfnsu.split('|'), m = { ...(W.closed['_skip_' + eid] || {}) }; delete m[sid]; X.backend.update('meta/evclose', { ['_skip_' + eid]: m }).catch(e => toast(errText(e), 'bad')); });
  $$('[data-wfns]', p).forEach(b => b.onclick = () => { const [eid, sid] = b.dataset.wfns.split('|'); ev({ ['_skip_' + eid]: { ...(W.closed['_skip_' + eid] || {}), [sid]: { by: X.me(), at: Date.now() } } }); });
  $$('[data-wfcl]', p).forEach(b => b.onclick = () => { const e = closeouts().find(x => x.id === b.dataset.wfcl); if (!e || e.active) return; const open = e.missed.filter(m => !(W.closed['_skip_' + e.id] || {})[m.siteId]);
    const go = () => ev({ [e.id]: { by: X.me(), at: Date.now(), missed: e.missed.length } }).then(() => toast('Closed out: ' + e.name));
    if (open.length) X.dialog('Close it out?', `<p>${open.length} site${open.length > 1 ? 's were' : ' was'} not visited and ${open.length > 1 ? 'have' : 'has'} no field ticket:</p><ul>${open.map(m => `<li>${esc(m.name)}</li>`).join('')}</ul><p class="small muted">If any of them were done, make the field ticket first so they get invoiced.</p>`, [{ label: 'Go back' }, { label: 'Close it out anyway', cls: 'primary', run: d => { d.close(); go(); } }]); else go(); });
  $$('[data-wft]', p).forEach(b => b.onclick = () => { W.tab = b.dataset.wft; X.draw(); });
  $$('[data-wfrole]', p).forEach(s => s.onchange = () => { W.own = s.value; s.blur(); X.draw(); });
  { const m = $('#wfMore', p); if (m) m.onclick = () => { W.allLater = !W.allLater; X.draw(); }; }
  $$('details.wfdone', p).forEach(dd => dd.ontoggle = () => { W.doneOpen = dd.open; });
  $$('[data-wfview]', p).forEach(b => b.onclick = () => X.viewEvent && X.viewEvent(b.dataset.wfview));
  $$('[data-wfrep]', p).forEach(b => b.onclick = () => X.reportEvent && X.reportEvent(b.dataset.wfrep));
  $$('[data-wfmis]', p).forEach(b => b.onclick = () => ev({ [b.dataset.wfmis]: { by: X.me(), at: Date.now(), missed: 0, mistake: true } }).then(() => toast('Sent to Jody to delete')));
  $$('[data-wfok]', p).forEach(b => b.onclick = () => ev({ [b.dataset.wfok]: { by: X.me(), at: Date.now(), missed: 0 } }));
  $$('[data-wfkeep]', p).forEach(b => b.onclick = () => ev({ [b.dataset.wfkeep]: { ...(W.closed[b.dataset.wfkeep] || {}), kept: true } }));
  $$('[data-wfdel]', p).forEach(b => { let armed = false; b.onclick = async () => { if (!armed) { armed = true; b.textContent = 'Tap again to delete'; setTimeout(() => { armed = false; b.textContent = '🗑 Delete'; }, 4000); return; } b.disabled = true; try { await X.delEvent(b.dataset.wfdel); toast('Deleted'); X.draw(); } catch (e) { toast(errText(e), 'bad'); b.disabled = false; } }; });
  $$('[data-wfc]', p).forEach(c => c.onchange = async () => { const it = L.find(x => x.id === c.dataset.wfc); if (it) { await setDone(it, c.checked); X.draw(); } });
  $$('[data-wfh]', p).forEach(b => b.onclick = () => { W.open[b.dataset.wfh] = !W.open[b.dataset.wfh]; X.draw(); });
  $$('[data-wfg]', p).forEach(b => b.onclick = () => /^https?:/.test(b.dataset.wfg) ? window.open(b.dataset.wfg, '_blank', 'noopener') : X.goTo(b.dataset.wfg));
  { const b = $('#wfMine', p); if (b) b.onclick = () => editLists(myRole(), true); }
  ['#wfEdit', '#wfEdit2'].forEach(s => { const b = $(s, p); if (b) b.onclick = () => editLists('ops'); });
  const w = $('#wfWho', p); if (w) w.onclick = whoForm;
}
function whoForm() {
  const c = cfg(), ppl = X.people().filter(p => p.active !== false && (p.role === 'admin' || ['office', 'ops', 'owner', 'cfo', 'shop', 'safety'].includes(p.group))).sort((a, b) => a.name.localeCompare(b.name));
  X.dialog('Who does which workflow', `<p class="small muted" style="margin-top:0">Until you set this, each list goes to the group with the same name (Office Manager, Operations Manager, Shop Foreman, Safety). Shop Foreman and Safety see theirs on the HL crew app’s Home screen too.</p>
    ${ppl.map(p => `<div class="row" style="justify-content:space-between;gap:8px;margin:4px 0"><span>${esc(p.name)}</span><select data-wfw="${p.id}" style="width:auto"><option value="">No workflow</option>${Object.entries(ROLES).map(([k, l]) => `<option value="${k}" ${myRole(p.id) === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`).join('')}`,
    [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async d => { const who = { cfo: [], owner: [], office: [], ops: [], shop: [], safety: [], none: [] }; $$('[data-wfw]').forEach(s => (who[s.value || 'none']).push(s.dataset.wfw));
      try { await X.backend.set('meta/workflow', { who, ...(cfg().start ? {} : { start: today() }) }, { merge: true }); d.close(); toast('Saved'); } catch (e) { toast(errText(e), 'bad'); } } }]);
}
// mine = an office person adding to their own list: they can add, change and remove only the items they added; the rest is read-only.
function editLists(r, mine = false) {
  const c = cfg(), L = (c.roles[r] || []).map(x => ({ ...x })), me = X.me(), canEd = it => !mine || it.by === me;
  const pn = id => { const p = X.people().find(x => x.id === id); return p ? (p.name || '').split(' ')[0] : id; };
  const goOpts = X.screens ? X.screens() : [];
  const row = (it, i) => !canEd(it) ? `<div class="wfedit" style="opacity:.75"><span class="small">🔒 ${esc(it.t)}</span> <span class="small muted">· ${esc(FREQ[it.freq] || '')}${it.sec ? ' · ' + esc(it.sec) : ''}</span></div>` : `<div class="wfedit">${it.by && !mine ? `<div class="small muted" style="margin-bottom:2px">Added by ${esc(pn(it.by))}</div>` : ''}<div class="row" style="gap:6px;flex-wrap:wrap"><input data-we="${i}|t" value="${esc(it.t)}" style="flex:1 1 240px" aria-label="Task"><input data-we="${i}|sec" value="${esc(it.sec || '')}" placeholder="Section" style="width:150px" aria-label="Section" list="wfSecs">
      <select data-we="${i}|freq" style="width:auto">${Object.entries(FREQ).map(([k, l]) => `<option value="${k}" ${it.freq === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <select data-we="${i}|day" style="width:auto" aria-label="Day">${it.freq === 'weekly' ? DOW.slice(1).map((d, j) => `<option value="${j + 1}" ${+it.day === j + 1 ? 'selected' : ''}>${d}</option>`).join('') : it.freq === 'monthly' ? [['first', 'First business day'], ['last', 'Last business day'], ...Array.from({ length: 28 }, (_, j) => [String(j + 1), 'Day ' + (j + 1)])].map(([v, l]) => `<option value="${v}" ${String(it.day) === v ? 'selected' : ''}>${l}</option>`).join('') : it.freq === 'quarterly' ? Array.from({ length: 28 }, (_, j) => `<option value="${j + 1}" ${+it.day === j + 1 ? 'selected' : ''}>Day ${j + 1} after the quarter</option>`).join('') : '<option value="">–</option>'}</select>
      <select data-we="${i}|go" style="width:auto;max-width:180px" aria-label="Screen"><option value="">No screen</option>${goOpts.map(([k, l]) => `<option value="${esc(k)}" ${it.go === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
      <button class="link small" type="button" data-wx="${i}">✕</button></div><textarea data-we="${i}|how" rows="2" placeholder="How to do it (for training)">${esc(it.how || '')}</textarea></div>`;
  const body = () => `${mine ? '<p class="small muted" style="margin-top:0">Add anything that’s missing from your list. You can change or remove what you add; 🔒 items were set up by Jody. Jody sees who added what.</p>' : `<div class="row" style="gap:6px;margin-bottom:8px">${Object.entries(ROLES).map(([k, l]) => `<button class="btn sm ${k === r ? 'primary' : ''}" type="button" data-wr="${k}">${l}</button>`).join('')}</div>
    <label class="chk"><input type="checkbox" id="wfAuto" ${c.auto ? 'checked' : ''}> Tick items off by themselves when the app can see they’re done (leave off while they’re learning)</label>`}
    <datalist id="wfSecs">${[...new Set(L.map(x => x.sec).filter(Boolean))].map(x => `<option>${esc(x)}</option>`).join('')}</datalist><div id="wfL">${L.map(row).join('')}</div><button class="btn sm" type="button" id="wfAdd">+ Task</button>`;
  const read = () => $$('[data-we]').forEach(x => { const [i, k] = x.dataset.we.split('|'); L[+i][k] = k === 'day' && /^\d+$/.test(x.value) ? +x.value : x.value; });
  const wire = () => {
    $$('[data-wr]').forEach(b => b.onclick = () => { read(); save(false).then(() => editLists(b.dataset.wr)); });
    $$('[data-wx]').forEach(b => b.onclick = () => { read(); L.splice(+b.dataset.wx, 1); $('#dlgB').innerHTML = body(); wire(); });
    $$('[data-we$="|freq"]').forEach(s => s.onchange = () => { read(); const i = +s.dataset.we.split('|')[0]; L[i].day = L[i].freq === 'weekly' ? 1 : L[i].freq === 'monthly' ? 'first' : L[i].freq === 'quarterly' ? 20 : null; $('#dlgB').innerHTML = body(); wire(); });
    $('#wfAdd').onclick = () => { read(); L.push({ id: 'u' + Math.random().toString(36).slice(2, 8), t: '', freq: 'daily', day: null, go: '', how: '', ...(mine ? { by: me } : {}) }); $('#dlgB').innerHTML = body(); wire(); };
  };
  const save = async close => { read(); const auto = $('#wfAuto') ? $('#wfAuto').checked : c.auto, roles = { ...cfg().roles, [r]: L.filter(x => x.t.trim()) }; try { await X.backend.set('meta/workflow', { roles, auto }, { merge: true }); W.cfg = { ...(W.cfg || {}), roles, auto }; if (close) toast('Saved'); } catch (e) { toast(errText(e), 'bad'); } };
  X.dialog(mine ? 'Add to my workflow' : `Workflow: ${ROLES[r]}`, body(), [...(mine ? [] : [{ label: 'Back to the starting list', two: 'Tap again: your changes to this list go', run: async d => { const roles = { ...c.roles }; delete roles[r]; try { await X.backend.set('meta/workflow', { roles: { ...WF_DEFAULT, ...Object.fromEntries(Object.entries(roles).filter(([k]) => k !== r)) } }, { merge: true }); d.close(); toast('Back to the starting list'); } catch (e) { toast(errText(e), 'bad'); } } }]),
    { label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async d => { await save(true); d.close(); X.draw(); } }]);
  wire();
}
