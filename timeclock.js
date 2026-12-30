// Time clock and timesheets. Payroll is shift start to finish (not site times): paid from clock-in to clock-out, travel and breaks included.
// Crew app: a Clock in / Clock out bar (GPS + time checked). Office app: the Time tab (pay periods, overtime, banked time, leave, approval, QuickBooks export).
import { $, $$, esc, t12, day, toast, errText, getGeo, metres, YARD, parseLatLon, twoTap , timeHelp, docWin, abDay } from './common.js';
import { askPerson, askThread, openMsg } from './messages.js';
import { qrSvg } from './qr.js';

/* ---------- Settings and dates ---------- */
export const TIME_DEFAULT = { radius: 250, early: 15, needStart: false, otRule: 'period88', warnHrs: 78, maxHrs: 88, dayWarn: 7, callNum: '403-453-1466', notice: 14, routeSites: false, qb: { reg: 'Hourly Rate', ot: 'Overtime Rate', stat: 'Stat Holiday Worked', statPay: 'Stat Holiday Pay', sick: 'Sick Hourly', vac: 'Vacation Hourly', bank: 'Banked Time Off', payout: 'Banked Time Paid Out' }, phoneLock: true, unlock: true, selfie: true, face: false, faceMax: 0.55, shareMin: 10, round: 15, users: [], yards: [], opsBy: [], finBy: [], anchor: '2026-12-02' };
// Settings saved before the 8 a day / 88 a pay period rule kept the old 70 / 80 warnings: move those to 78 / 88.
export const timeCfg = m => { const c = { ...TIME_DEFAULT, ...(m || {}) }; XTYPES = Array.isArray(c.leaveTypes) ? c.leaveTypes.filter(t => t && t.k && t.label) : []; if (m && !m.otRule && +m.warnHrs === 70 && +m.maxHrs === 80) { c.warnHrs = 78; c.maxHrs = 88; } OTR.rule = c.otRule; OTR.round = +c.round || 0; OTR.sickPaid = !!c.sickPaid; OTR.lunchAfter = c.lunchAfter == null ? 5 : +c.lunchAfter || 0; OTR.lunchMin = c.lunchMin == null ? 30 : +c.lunchMin || 0; OTR.shiftGap = c.shiftGap == null ? 2 : +c.shiftGap || 0; return c; };
// Overtime rule in use: 'period88' = over 8 a day or over 88 in the 2-week pay period (needs a written 2-week averaging arrangement);
// 'week44' = Alberta's standard over 8 a day or over 44 a week. Whichever gives more overtime hours is paid.
// sickPaid: sick hours are only recorded (not paid) unless Time clock → Settings says sick days are paid.
// lunchAfter/lunchMin: a shift of lunchAfter hours or more has lunchMin unpaid minutes taken off (0 = off)
// (breaks are required: there's no "no lunch taken" override). Work day: each shift is its own work day for daily overtime (over 8 in a shift), so two
// shifts that start on the same day aren't lumped together. Clock-ins less than OTR.shiftGap hours apart are one shift.
const OTR = { rule: 'period88', round: 15, sickPaid: false, lunchAfter: 5, lunchMin: 30, shiftGap: 2 };
const SICK_LBL = () => 'Sick (paid)';
export const otTxt = () => OTR.rule === 'week44' ? 'over 8 hrs a day or 44 a week' : 'over 8 hrs a day or 88 in the pay period';
const HR = 3600e3, DAY = 864e5;
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const dayKey = ms => abDay(ms);
// A phone whose clock is set wrong (by hand, or a dead battery) would save the wrong time. Each punch also carries the server's time:
// when the save went through straight away (online) and the two differ by more than 2 minutes, the server's time is used and the
// punch is flagged "phone clock was off" for the office. Offline saves are left alone (their server time is when they synced, not when they punched).
const srvMs = x => !x ? null : typeof x === 'number' ? x : x.toMillis ? x.toMillis() : x.seconds != null ? x.seconds * 1000 + Math.round((x.nanoseconds || 0) / 1e6) : null;
export async function clockCheck(id, k, t0) {
  try { if (Date.now() - t0 > 20000) return; const p = await CX.backend.get('punches/' + id); if (!p) return;
    const s = srvMs(p[k + 'Srv']), ph = p[k + 'Ms']; if (!s || !ph) return; const off = ph - s;
    if (Math.abs(off) > 2 * 60e3) await CX.backend.update('punches/' + id, { [k + 'Ms']: s, [k + 'PhoneOff']: off, [k + 'PhoneMs']: ph });
  } catch (e) {}
}   // the day in Alberta Time, whatever the phone's time zone
const atMid = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const dLabel = k => day(atMid(k).getTime());
const longDate = ms => new Date(ms).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
const h2 = x => (Math.round((x || 0) * 100) / 100).toFixed(2);
const hz = x => x ? h2(x) : '<span class="muted">–</span>';
const dtVal = ms => { const d = new Date(ms); return `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const hm = ms => { const m = Math.max(0, Math.round(ms / 60000)); return `${Math.floor(m / 60)} h ${pad(m % 60)} m`; };

// The pay period start set in Time Clock settings (for My Day workflows).
export const payAnchor = () => (T.raw ? T.cfg : C.cfg).anchor || TIME_DEFAULT.anchor;
// Biweekly pay periods counted from the anchor (Wed Dec 2, 2026): Dec 2–15, Dec 16–29, …
export function periodOf(ms, anchor = TIME_DEFAULT.anchor) {
  const a = atMid(anchor), d = new Date(ms), d0 = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const k = Math.floor(Math.round((d0 - a) / DAY) / 14), s = addDays(a, k * 14), e = addDays(s, 14);
  return { key: ymd(s), a: s.getTime(), b: e.getTime(), end: ymd(addDays(s, 13)), days: Array.from({ length: 14 }, (_, i) => ymd(addDays(s, i))) };
}
const periodTxt = P => `${longDate(P.a)} – ${longDate(P.b - DAY)}`;
/* ---------- Pay calendar: every biweekly pay period whose payday falls in a year (26 most years, 27 in some) ----------
   Cut-off = the period's last day. Payday = the cut-off + payLag days (Settings, 3 to start: Tue cut-off → Fri payday);
   a payday on a weekend or Alberta stat holiday moves to the business day before. */
export function payday(P, lag = 3) {
  let d = addDays(atMid(P.end), lag); const hol = y => new Set(abHolidays(y).map(h => h.k));
  while (d.getDay() === 0 || d.getDay() === 6 || hol(d.getFullYear()).has(ymd(d))) d = addDays(d, -1);
  return d;
}
export function payCalendar(year, anchor = TIME_DEFAULT.anchor, lag = 3) {
  const out = []; let P = periodOf(new Date(year - 1, 11, 1).getTime(), anchor);
  for (let i = 0; i < 30; i++) { const pd = payday(P, lag); if (pd.getFullYear() === year) out.push({ P, pay: pd }); else if (pd.getFullYear() > year) break; P = periodOf(P.b + 12 * HR, anchor); }
  return out.map((x, i) => ({ n: i + 1, start: x.P.days[0], cut: x.P.end, pay: ymd(x.pay), P: x.P }));
}
const payLagOf = c => Math.max(0, Math.min(14, c && c.payLag != null ? +c.payLag : 3));
function payCalHTML(year, anchor, lag, opts = {}) {
  const rows = payCalendar(year, anchor, lag), today = ymd(new Date()), cur = rows.find(r => r.start <= today && r.cut >= today), next = rows.find(r => r.pay >= today);
  const f = k => atMid(k).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  return `<table class="${opts.print ? '' : 't'}"><thead><tr><th>#</th><th>Pay period starts</th><th>Cut-off (last day)</th><th>Payday</th></tr></thead><tbody>${rows.map(r => { const now = cur && r.n === cur.n, nx = !now && next && r.n === next.n && !cur;
    return `<tr${now ? ' style="background:#e8f5e9;font-weight:600"' : r.pay < today ? ' style="color:#8a96a3"' : ''}><td>${r.n}</td><td>${esc(f(r.start))}</td><td>${esc(f(r.cut))}</td><td>${esc(f(r.pay))}${now ? ' <span class="tag green">now</span>' : nx ? ' <span class="tag">next</span>' : ''}</td></tr>`; }).join('')}</tbody></table>
    <p class="small muted" style="margin:6px 0 0">${rows.length} pay periods with a payday in ${year}. Biweekly, 14 days each. Payday is ${lag} day${lag === 1 ? '' : 's'} after the cut-off; when that lands on a weekend or stat holiday it’s the business day before (a Friday stat means Thursday).</p>`;
}
// Calendar view: the 12 months of the year, with each pay period's first day, cut-off and payday marked, and stat holidays.
const PCV = { mode: 'list' };
function payGridHTML(year, anchor, lag) {
  const rows = payCalendar(year, anchor, lag), today = ymd(new Date()), mark = {};
  // periods that touch this year (the first one can start in the year before, the last one's payday can be next year)
  [...rows, ...payCalendar(year + 1, anchor, lag).slice(0, 1)].forEach(r => { (mark[r.start] = mark[r.start] || []).push('st'); (mark[r.cut] = mark[r.cut] || []).push('cut'); (mark[r.pay] = mark[r.pay] || []).push('pay'); });
  const hol = new Set(abHolidays(year).map(h => h.k)), names = Object.fromEntries(abHolidays(year).map(h => [h.k, h.name]));
  const cur = periodOf(Date.now(), anchor), inCur = k => k >= cur.days[0] && k <= cur.end;
  const month = m => { const first = new Date(year, m, 1), n = new Date(year, m + 1, 0).getDate(), cells = [];
    for (let i = 0; i < first.getDay(); i++) cells.push('<td></td>');
    for (let d = 1; d <= n; d++) { const k = ymd(new Date(year, m, d)), mk = mark[k] || [], cls = [...mk, hol.has(k) ? 'hol' : '', inCur(k) ? 'now' : '', k === today ? 'today' : ''].filter(Boolean).join(' ');
      const tip = [mk.includes('st') ? 'Pay period starts' : '', mk.includes('cut') ? 'Cut-off' : '', mk.includes('pay') ? 'Payday' : '', names[k] || ''].filter(Boolean).join(' · ');
      cells.push(`<td class="${cls}"${tip ? ` title="${esc(tip)}"` : ''}>${d}</td>`); }
    const wk = []; for (let i = 0; i < cells.length; i += 7) wk.push('<tr>' + cells.slice(i, i + 7).join('') + '</tr>');
    return `<div class="pcm"><div class="pcmh">${esc(first.toLocaleDateString(undefined, { month: 'long' }))}</div><table><thead><tr>${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${wk.join('')}</tbody></table></div>`; };
  return `<style>.pcg{display:grid;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:10px}.pcm table{width:100%;border-collapse:collapse;font-size:12px;text-align:center}.pcm th{color:#8a96a3;font-weight:600;padding:2px}
    .pcm td{padding:3px 0;border-radius:6px}.pcmh{font-weight:700;margin:2px 0 4px}.pcm td.now{background:#e8f5e9}.pcm td.st{box-shadow:inset 0 0 0 2px #1d5fa8}.pcm td.cut{background:#fff1d6;color:#8a5300;font-weight:700}
    .pcm td.pay{background:#2f6b3a;color:#fff;font-weight:700}.pcm td.hol{background:#fde2e4;color:#b8323a;font-weight:700}.pcm td.now.hol{background:#fde2e4}.pcm td.today{outline:2px solid #14202b}
    .pckey{display:flex;gap:12px;flex-wrap:wrap;font-size:12px;margin:8px 0 0}.pckey span::before{content:'';display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:4px;vertical-align:-2px}
    .pckey .k1::before{box-shadow:inset 0 0 0 2px #1d5fa8}.pckey .k2::before{background:#fff1d6}.pckey .k3::before{background:#2f6b3a}.pckey .k4::before{background:#e8f5e9}.pckey .k5::before{background:#fde2e4}
    @media print{.pcg{grid-template-columns:repeat(3,1fr)}.pcm td{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style>
    <div class="pcg">${[...Array(12).keys()].map(month).join('')}</div>
    <div class="pckey"><span class="k1">Pay period starts</span><span class="k2">Cut-off</span><span class="k3">Payday</span><span class="k4">Current pay period</span><span class="k5">Stat holiday</span></div>`;
}
function payCalOpen(c, opts = {}) {
  const lag = payLagOf(c), anchor = c.anchor || TIME_DEFAULT.anchor;
  const P0 = periodOf(Date.now(), anchor), pd = payday(P0, lag); let y = pd.getFullYear(); const now = `Now: <b>${esc(periodTxt(P0))}</b> · cut-off <b>${esc(longDate(P0.b - DAY))}</b> · payday <b>${esc(longDate(pd.getTime()))}</b>`;
  const dlg = opts.dialog, draw = el => { el.innerHTML = `<p class="small" style="margin-top:0">${now}</p><div class="row" style="gap:6px;align-items:center;margin-bottom:6px"><button class="btn sm" type="button" data-pcy="-1">‹ ${y - 1}</button><b>${y}</b><button class="btn sm" type="button" data-pcy="1">${y + 1} ›</button><span style="margin-left:auto"></span><button class="btn sm ${PCV.mode === 'list' ? 'primary' : ''}" type="button" data-pcv="list">☰ List</button><button class="btn sm ${PCV.mode === 'cal' ? 'primary' : ''}" type="button" data-pcv="cal">📅 Calendar</button>${opts.print ? `<button class="btn sm" type="button" id="pcPrint">🖨 Print</button>` : ''}</div><div class="tscroll">${PCV.mode === 'cal' ? payGridHTML(y, anchor, lag) : payCalHTML(y, anchor, lag)}</div>`;
    el.querySelectorAll('[data-pcy]').forEach(b => b.onclick = () => { y += +b.dataset.pcy; draw(el); });
    el.querySelectorAll('[data-pcv]').forEach(b => b.onclick = () => { PCV.mode = b.dataset.pcv; draw(el); });
    const pr = el.querySelector('#pcPrint'); if (pr) pr.onclick = () => { const w = docWin(); if (!w) return toast('Allow pop-ups for this page to print', 'bad');
      w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Pay calendar ${y}</title><style>${PRINT_CSS}</style></head><body><section class="pg">${coHead('Pay calendar ' + y, 'Biweekly pay periods, cut-off and payday')}${PCV.mode === 'cal' ? payGridHTML(y, anchor, lag) : payCalHTML(y, anchor, lag, { print: true })}</section><script>setTimeout(()=>print(),400)<\/script></body></html>`); w.document.close(); }; };
  if (opts.el) return draw(opts.el);
  const d = dlg('📅 Pay calendar', '<div id="pcBody"></div>', [{ label: 'Close' }]); draw((d && d.el ? d.el : document).querySelector('#pcBody') || document.getElementById('pcBody'));
}

// Alberta general holidays.
function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451); return new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1); }
const nthMon = (y, mo, n) => { const d = new Date(y, mo, 1); while (d.getDay() !== 1) d.setDate(d.getDate() + 1); d.setDate(d.getDate() + 7 * (n - 1)); return d; };
export function abHolidays(y) {
  const vic = new Date(y, 4, 24); while (vic.getDay() !== 1) vic.setDate(vic.getDate() - 1);
  return [[new Date(y, 0, 1), 'New Year’s Day'], [nthMon(y, 1, 3), 'Family Day'], [addDays(easter(y), -2), 'Good Friday'], [vic, 'Victoria Day'], [new Date(y, 6, 1), 'Canada Day'],
    [nthMon(y, 8, 1), 'Labour Day'], [nthMon(y, 9, 2), 'Thanksgiving'], [new Date(y, 10, 11), 'Remembrance Day'], [new Date(y, 11, 25), 'Christmas Day']].map(([d, n]) => ({ k: ymd(d), name: n }));
}
const holidaysIn = P => [...new Set([P.days[0].slice(0, 4), P.days[13].slice(0, 4)])].flatMap(y => abHolidays(+y)).filter(h => P.days.includes(h.k));

/* ---------- People ---------- */
export const ptime = p => ({ pay: 'hourly', ot: 'pay', sched: null, bankStart: 0, bankAsOf: '', ...((p && p.time) || {}) });
const OT_TXT = { pay: 'Paid at 1.5×', bank: 'Banked (agreement)', none: 'No overtime' };
export const LEAVE = { sick: 'Sick', vacation: 'Vacation', holiday: 'Stat holiday', banked: 'Day off in lieu (from bank, 1×)', unpaid: 'Unpaid / other' };
// The office's own absence types (Time clock → Settings), e.g. "No-show", "Called in (not sick)". They're unpaid: counted with Unpaid / other.
let XTYPES = [];
export const LV = () => ({ ...LEAVE, ...Object.fromEntries(XTYPES.map(t => [t.k, t.label])) });
export const leaveName = k => LV()[k] || k || 'Off';
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/* ---------- Punches ---------- */
// A punch counts once it's closed, not deleted, and any request has been OK'd by the office. A shift belongs to the day it started.
const pending = p => (!!(p.req && p.req.ok == null) || !!(p.outReq && p.outReq.ok == null)) && p.status !== 'deleted';
const outPending = p => !!(p.outReq && p.outReq.ok == null) && p.status !== 'deleted';
const counted = p => p.status === 'closed' && !(p.req && p.req.ok !== true) && !outPending(p) && p.outMs;
const payIn = p => p.payIn || p.inMs;
// Each finished shift is rounded once to the nearest OTR.round minutes (15 = quarter hour; 0 = exact). Punch times stay exact.
const roundH = h => OTR.round ? Math.round(h * 60 / OTR.round) * OTR.round / 60 : h;
const rawH = p => Math.max(0, (p.outMs - payIn(p)) / HR);
const INSHIFT = new WeakSet();   // punches that are part of a multi-punch shift: lunch is taken once for the whole shift
const lunchOf = p => (!INSHIFT.has(p) && OTR.lunchAfter && OTR.lunchMin && rawH(p) >= OTR.lunchAfter ? OTR.lunchMin / 60 : 0);
const hoursOf = p => Math.max(0, roundH(rawH(p) - lunchOf(p)));
// Shifts: counted punches in time order, joined when the next clock-in is less than OTR.shiftGap hours after the last clock-out.
// Each shift belongs to the day it started and is its own work day for daily overtime.
// Lunch for a joined shift: once, when the shift is lunchAfter hours or more, unless they already clocked out at least lunchMin
// minutes in the middle of it (that was their lunch) or the office ticked No lunch taken.
function shiftsOf(list) {
  const out = []; for (const p of list.filter(counted).sort((a, b) => payIn(a) - payIn(b))) {
    const last = out[out.length - 1];
    if (last && payIn(p) - last.end < OTR.shiftGap * HR) { last.gap = Math.max(last.gap, payIn(p) - last.end); last.end = Math.max(last.end, p.outMs); last.ps.push(p); }
    else out.push({ k: dayKey(payIn(p)), start: payIn(p), end: p.outMs, gap: 0, ps: [p] });
  }
  for (const sh of out) {
    if (sh.ps.length === 1) { INSHIFT.delete(sh.ps[0]); sh.h = hoursOf(sh.ps[0]); continue; }
    sh.ps.forEach(p => INSHIFT.add(p));
    const raw = sh.ps.reduce((a, p) => a + rawH(p), 0), took = sh.gap >= OTR.lunchMin * 60e3;
    sh.lunch = OTR.lunchAfter && OTR.lunchMin && !took && raw >= OTR.lunchAfter ? OTR.lunchMin / 60 : 0;
    sh.h = Math.max(0, roundH(raw - sh.lunch));
  } return out;
}
const WHY = { nouv: 'didn’t confirm with Face ID / fingerprint', face: 'face didn’t match their reference', noface: 'no face found in the photo', phone: 'not their registered phone', shared: 'someone else clocked in on this phone just before', noselfie: 'no selfie', far: 'not at the shop or their start site', outfar: 'clocked out away from the shop or a job site', outnogps: 'clocked out with no GPS location', early: 'too early for their start time', nogps: 'no GPS location', nosched: 'no start time scheduled' };

// One person's timesheet for one pay period: overtime is the greater of hours over 8 a day or over 88 in the pay period (or 44 a week; see OTR).
/* ---------- Stat holidays (Alberta general holidays), paid at 1.5× when worked ----------
   Qualifies: 30 days worked in the 12 months before the holiday (or ticked in their time settings, for history before this app).
   Regular day of work: in their usual schedule, or worked that weekday in at least 5 of the 9 weeks before ("5 of 9").
   Average daily wage (ADW): 5% of straight-time hours and paid leave in the 4 weeks before, paid at their regular rate.
   Regular day, off: ADW. Regular day, worked: ADW + hours worked at 1.5×. Not a regular day, worked: hours at 1.5×. Otherwise nothing.
   A "Stat holiday" entry the office adds by hand for that day replaces the ADW. Overtime hours on the holiday stay overtime. */
function statFor(person, h, dayObj, H) {
  const pid = person.id, t = ptime(person), hd = atMid(h.k), hMs = hd.getTime();
  const byDay = {};
  H.punches.filter(p => p.personId === pid && counted(p) && p.inMs < hMs && p.inMs >= hMs - 365 * DAY).forEach(p => { const k = dayKey(p.inMs); byDay[k] = (byDay[k] || 0) + hoursOf(p); });
  const nDays = Object.keys(byDay).length, elig = !!t.statOk || nDays >= 30;
  let five = 0; for (let j = 1; j <= 9; j++) if (byDay[ymd(addDays(hd, -7 * j))]) five++;
  const sched = !!(t.sched && (t.sched.days || []).includes(hd.getDay())), regular = sched || five >= 5;
  const worked = dayObj ? dayObj.hrs : 0, manual = !!(dayObj && dayObj.leave.some(l => l.kind === 'holiday'));
  const from = ymd(addDays(hd, -28));
  let base = Object.entries(byDay).filter(([k]) => k >= from).reduce((a, [, v]) => a + Math.min(v, 8), 0);
  base += (H.leave || []).filter(l => l.personId === pid && l.day >= from && l.day < h.k && [...(OTR.sickPaid ? ['sick'] : []), 'vacation', 'holiday', 'banked'].includes(l.kind)).reduce((a, l) => a + (+l.hrs || 0), 0);
  const adw = Math.round(base * 5) / 100;
  const sal = t.pay === 'salary';   // salaried: no stat pay unless they work it; then the hours worked are paid at 1.5×
  return { k: h.k, name: h.name, elig: elig || sal, nDays, regular, sched, five, worked, manual, base, adwCalc: adw, adw: !sal && elig && regular && !manual ? adw : 0, prem: elig || sal ? Math.min(worked, 8) : 0, sal };
}
export function statTxt(r) {
  if (!r.elig) return `${r.name}: doesn’t qualify yet (${r.nDays} of 30 days worked in the last 12 months). ${r.worked ? h2(r.worked) + ' h worked at the regular rate.' : 'No stat pay.'}`;
  const reg = r.regular ? `a regular work day (${r.sched ? 'usual schedule' : `worked ${r.five} of the last 9 ${WD[atMid(r.k).getDay()]}s`})` : `not a regular work day (${r.five} of the last 9 ${WD[atMid(r.k).getDay()]}s)`;
  const pay = [r.manual ? 'stat holiday hours entered by the office' : r.adw ? `${h2(r.adw)} h average daily wage (5% of ${h2(r.base)} h in the 4 weeks before)` : '', r.prem ? `${h2(r.prem)} h worked at 1.5×` : ''].filter(Boolean);
  return `${r.name}: qualifies, ${reg}${r.worked ? `, worked ${h2(r.worked)} h` : ', day off'}. ${pay.length ? 'Pays ' + pay.join(' + ') + '.' : 'No stat pay (not a regular work day and not worked).'}`;
}

export function calcSheet(person, P, punches, leave, ts, H = null, yearLeave = null) {
  const t = ptime(person), pid = person.id;
  const days = Object.fromEntries(P.days.map(k => [k, { k, hrs: 0, list: [], leave: [] }]));
  const mine = punches.filter(p => p.personId === pid && p.inMs >= P.a && p.inMs < P.b && p.status !== 'deleted').sort((a, b) => a.inMs - b.inMs);
  const flags = [];
  for (const p of mine) {
    const d = days[dayKey(p.inMs)]; if (!d) continue; d.list.push(p);
    if (counted(p)) { const h = hoursOf(p); if (h > 12) flags.push(`${dLabel(d.k)}: ${h2(h)} hr shift (over 12)`); }
    if (p.status === 'open' && Date.now() - p.inMs > 14 * HR) flags.push(`${dLabel(d.k)}: no clock-out`);
    if (pending(p)) flags.push(`${dLabel(d.k)}: ${outPending(p) ? 'clock-out' : 'clock-in'} waiting for an OK`);
    if (p.inPhoneOff || p.outPhoneOff) flags.push(`${dLabel(d.k)}: phone clock was off by ${Math.round(Math.abs(p.inPhoneOff || p.outPhoneOff) / 60e3)} min (server time used)`);
  }
  Object.values(days).forEach(d => { d.ot = 0; d.shifts = 0; });
  shiftsOf(mine).forEach(sh => { const d = days[sh.k]; if (!d) return; d.shifts++; d.hrs += sh.h; if (sh.lunch) d.shLunch = (d.shLunch || 0) + sh.lunch; d.ot += Math.max(0, sh.h - 8); if (sh.ps.length > 1 && sh.h > 12) flags.push(`${dLabel(d.k)}: ${h2(sh.h)} hr shift (over 12)`); });
  const lv = leave.filter(l => l.personId === pid && days[l.day]);
  lv.forEach(l => days[l.day].leave.push(l));
  // Sick: each person's paid sick hours a year (Time profile, resets Jan 1) are paid in date order; the rest is recorded, not paid.
  // "Sick days are paid" in Settings pays all of them. sickBy[leave id] = the paid part of that entry.
  const sickAll = [...lv, ...(yearLeave || []), ...((H && H.leave) || []), ...(leave || [])].filter((l, i, a) => l.personId === pid && l.kind === 'sick' && l.day && a.findIndex(y => y.id === l.id) === i)
    .sort((a, b) => a.day.localeCompare(b.day) || String(a.id).localeCompare(String(b.id)));
  const sickPer = +t.sickHrs || 0, sickBy = {};
  lv.filter(l => l.kind === 'sick').forEach(l => {
    if (OTR.sickPaid) { sickBy[l.id] = +l.hrs || 0; return; }
    const y = l.day.slice(0, 4), i = sickAll.findIndex(x => x.id === l.id), before = sickAll.slice(0, i).filter(x => x.day.startsWith(y)).reduce((a, x) => a + (+x.hrs || 0), 0);
    sickBy[l.id] = Math.min(+l.hrs || 0, Math.max(0, sickPer - before));
  });
  const sickPay = Object.values(sickBy).reduce((a, v) => a + v, 0);
  const noOT = t.ot === 'none' || (t.pay === 'salary' && !t.clock);   // salaried: overtime only if they use the clock and it's set
  const weeks = [0, 1].map(i => {
    const ds = P.days.slice(i * 7, i * 7 + 7).map(k => days[k]), tot = ds.reduce((s, d) => s + d.hrs, 0);
    const dOT = ds.reduce((s, d) => s + d.ot, 0), wOT = OTR.rule === 'week44' ? Math.max(0, tot - 44) : 0;
    const ot = noOT ? 0 : Math.max(dOT, wOT);
    return { tot, ot, reg: tot - ot, dOT };
  });
  if (OTR.rule !== 'week44' && !noOT) {   // 88 in the pay period: if that gives more than the daily overtime, the extra goes in week 2
    const extra = Math.max(0, weeks[0].tot + weeks[1].tot - 88) - (weeks[0].ot + weeks[1].ot);
    if (extra > 0) { weeks[1].ot += extra; weeks[1].reg = weeks[1].tot - weeks[1].ot; }
  }
  const L = k => lv.filter(l => k === 'unpaid' ? (l.kind === 'unpaid' || !(l.kind in LEAVE)) : l.kind === k).reduce((s, l) => s + (+l.hrs || 0), 0);   // the office's own types count as unpaid
  const worked = weeks[0].tot + weeks[1].tot, ot = weeks[0].ot + weeks[1].ot, reg = worked - ot;
  // Bank or pay overtime: each day's overtime follows their setting unless the office picked differently for that day
  // (ts.otDay[day] = 'bank' | 'pay'). Overtime from the pay-period / weekly total (not tied to one day) follows ts.otExtra.
  const def = t.ot === 'bank' ? 'bank' : 'pay', dayOT = {};
  if (!noOT) P.days.forEach(k => { const o = days[k].ot; if (o > 0) dayOT[k] = o; });
  const dailyTot = Object.values(dayOT).reduce((a, v) => a + v, 0), extraOT = Math.max(0, ot - dailyTot);
  const choice = k => (ts && ts.otDay && ts.otDay[k]) || def;
  const byDay = ts && (ts.otDay || ts.otExtra);
  const banked = Math.min(ot, Math.max(0, byDay || !(ts && ts.bankHrs != null)
    ? Object.entries(dayOT).reduce((a, [k, v]) => a + (choice(k) === 'bank' ? v : 0), 0) + (((ts && ts.otExtra) || def) === 'bank' ? extraOT : 0)
    : +ts.bankHrs));
  const payout = Math.max(0, +(ts && ts.payout) || 0);
  const stat = H && (t.pay !== 'salary' || t.clock) ? holidaysIn(P).map(h => statFor(person, h, days[h.k], H)).filter(r => t.pay !== 'salary' || r.worked > 0) : [];
  let statWorked = Math.min(reg, stat.reduce((a, r) => a + r.prem, 0));
  const statPay = stat.reduce((a, r) => a + r.adw, 0);
  const s = { worked, reg: reg - statWorked, ot, otPaid: ot - banked, banked, statWorked, sick: sickPay, sickNP: Math.max(0, L('sick') - sickPay), sickBy, vacation: L('vacation'), holiday: L('holiday') + statPay, statPay, bankUsed: L('banked'), unpaid: L('unpaid'), payout, weeks, stat, dayOT, extraOT, otDef: def, otChoice: choice };
  s.paid = s.reg + s.statWorked + s.otPaid + s.sick + s.vacation + s.holiday + s.bankUsed + s.payout;
  s.outside = mine.filter(p => p.req && (p.req.why || []).some(w => w === 'early' || w === 'nosched')).map(p => ({ k: dayKey(p.inMs), why: p.req.why.includes('early') ? 'early' : 'no start time', ms: p.inMs }));
  s.pending = mine.filter(pending).length; s.open = mine.filter(p => p.status === 'open').length;
  return { s, days, mine, leave: lv, flags };
}

// Bank hours free to book: the balance from approved pay periods, less days off in lieu already booked in periods not approved yet.
// All leave we know of (this year, plus the pay period on screen), for bank checks.
const bankLeave = () => (T.yleave || []).concat((T.leave || []).filter(l => !(T.yleave || []).some(y => y.id === l.id)));
const bankBooked = x => { const fin = new Set(T.tsheets.filter(t => t.personId === x.id && t.fin).map(t => t.period)); return bankLeave().filter(l => l.personId === x.id && l.kind === 'banked' && !fin.has(periodOf(atMid(l.day).getTime() + 12 * HR, T.cfg.anchor).key)).reduce((a, l) => a + (+l.hrs || 0), 0); };
export function bankFree(person, tsheets, leave, anchor) {
  const b = bankInfo(person, tsheets, anchor), fin = new Set(tsheets.filter(x => x.personId === person.id && x.fin).map(x => x.period));
  const booked = (leave || []).filter(l => l.personId === person.id && l.kind === 'banked' && !fin.has(periodOf(atMid(l.day).getTime() + 12 * HR, anchor).key)).reduce((a, l) => a + (+l.hrs || 0), 0);
  return Math.max(0, b.bal - booked);
}
// Banked hours: first in, first out. Each lot must be used within 6 months of the end of the pay period it was earned in, or paid out at 1.5×.
export function bankInfo(person, tsheets, anchor) {
  const t = ptime(person), lots = [];
  if (+t.bankStart > 0) lots.push({ hrs: +t.bankStart, from: t.bankAsOf || '', what: 'Brought forward' });
  let used = 0;
  tsheets.filter(x => x.personId === person.id && x.fin && x.snap).sort((a, b) => a.period.localeCompare(b.period)).forEach(x => {
    if (x.snap.banked > 0) lots.push({ hrs: x.snap.banked, from: periodOf(atMid(x.period).getTime(), anchor).end, what: 'Pay period ' + dLabel(x.period) });
    used += (x.snap.bankUsed || 0) + (x.snap.payout || 0);
  });
  for (const l of lots) { const u = Math.min(l.hrs, used); l.left = l.hrs - u; used -= u; if (l.from) { const d = atMid(l.from); d.setMonth(d.getMonth() + 6); l.exp = d.getTime(); } }
  const left = lots.filter(l => l.left > 0.001);
  return { bal: left.reduce((s, l) => s + l.left, 0) - used, lots: left, soon: left.filter(l => l.exp && l.exp - Date.now() < 30 * DAY) };
}

/* =====================================================================================
   CREW APP: clock bar
   ===================================================================================== */
const C = { face: undefined, dev: undefined, on: false, unsubs: [], punches: [], shifts: [], tsheets: [], leave: [], lreq: [], cfg: timeCfg(null), timer: null };
let CX = null;
export function startClock(ctx) {
  stopClock(); CX = ctx; C.on = true;
  const me = ctx.me(), fail = () => {};
  C.unsubs.push(ctx.backend.watchList('punches', [['personId', '==', me]], ps => { C.punches = ps; drawClock(); }, fail));
  C.unsubs.push(ctx.backend.watchList('shifts', [['people', 'array-contains', me]], ss => { C.shifts = ss; drawClock(); }, fail));
  C.unsubs.push(ctx.backend.watchList('tsheets', [['personId', '==', me]], ts => { C.tsheets = ts; }, fail));
  C.unsubs.push(ctx.backend.watchList('leave', [['personId', '==', me]], ls => { C.leave = ls; }, fail));
  // Phone lock: the first phone a time-clock user signs in on becomes theirs. Signing in elsewhere is fine (and tells no one);
  // the office is only asked when they try to CLOCK IN on a phone that isn't theirs (see askPhone).
  C.unsubs.push(ctx.backend.watch('devices/' + me, d => {
    C.dev = d || null;
    if ((!d || !d.dev) && isPhone() && clockInfo().user) ctx.backend.set('devices/' + me, { dev: devId(), label: devLabel(), at: Date.now() }).catch(() => {});
    drawClock();
  }, () => {}));
  C.unsubs.push(ctx.backend.watch('faces/' + me, d => { C.face = d || null; }, () => { C.face = null; }));
  C.unsubs.push(ctx.backend.watchList('leavereq', [['personId', '==', me]], rs => { C.lreq = rs; drawClock(); if ($('#toBody')) timeOff(); }, fail));
  C.unsubs.push(ctx.backend.watch('meta/time', d => { C.cfg = timeCfg(d); drawClock(); }, fail));
  C.timer = setInterval(drawClock, 30000);
  drawClock();
  return stopClock;
}
export function stopClock() { C.unsubs.forEach(u => { try { u(); } catch (e) {} }); C.unsubs = []; clearInterval(C.timer); C.on = false; const el = $('#clock'); if (el) el.innerHTML = ''; }

// Start times that let this person clock in: dispatched snow routes, one-off shifts from the office, and their usual weekly schedule.
function myStarts(now = Date.now()) {
  const out = (CX.starts ? CX.starts() : []).slice();
  C.shifts.forEach(s => out.push({ ms: s.startMs, label: s.note || 'Scheduled shift', site: s.startSite || '' }));
  const sc = ptime(CX.person()).sched;
  if (sc && sc.start && (sc.days || []).length) for (const off of [-1, 0, 1]) {
    const d = addDays(new Date(now), off); if (!sc.days.includes(d.getDay())) continue;
    const [h, m] = sc.start.split(':').map(Number); d.setHours(h, m, 0, 0); out.push({ ms: d.getTime(), label: 'Usual start' });
  }
  return out;
}
const openPunch = () => C.punches.filter(p => p.status === 'open').sort((a, b) => b.inMs - a.inMs)[0] || null;
function nextStart(now = Date.now()) {
  const early = C.cfg.early * 60e3;
  const st = myStarts(now).filter(s => s.any || (s.ms && now <= s.ms + 16 * HR));
  const okNow = st.find(s => s.any || now >= s.ms - early);
  const later = st.filter(s => !s.any && now < s.ms - early).sort((a, b) => a.ms - b.ms)[0];
  return { okNow, later };
}
// Hours today for the signed-in person (finished shifts plus the one they're on).
function todayMine() { const k = dayKey(Date.now()); return C.punches.filter(p => p.status !== 'deleted' && dayKey(p.inMs) === k && (counted(p) || p.status === 'open')).reduce((a, p) => a + (p.status === 'open' ? (Date.now() - payIn(p)) / HR : hoursOf(p)), 0); }
// For the crew home screen: does this person use the clock, and are they on it right now?
let lastCI = '';
export function clockInfo() { const person = CX && CX.person(); const user = !!(C.on && person && (C.cfg.users || []).includes(person.id)); const o = user ? openPunch() : null;
  return { user, salary: user && ptime(person).pay === 'salary' && !ptime(person).clock, on: !!o, since: o ? o.inMs : 0 }; }
// Crew app: work (pre-use inspection, starting a route or site, a repair request) needs a clock-in first, for everyone who punches
// (hourly, and salaried people with "Uses the time clock"). then() runs once they're on the clock; look() is the view-only way out.
export function clockGate(then, opts = {}) {
  const ci = clockInfo();
  if (!ci.user || ci.salary || ci.on || ptime(CX.person()).noGate) return then();
  const o = C.punches.find(p => p.status === 'open');
  crewDlg('⏱ You’re not clocked in', `<p><b>Clock in before you start work.</b> ${esc(opts.what || 'This')} needs you on the clock.</p>
    <p class="small muted">It uses the same Face ID and location check as always, then takes you straight back to what you tapped.</p>`,
    [...(opts.look ? [{ label: opts.lookLabel || 'Just looking', run: d => { d.close(); opts.look(); } }] : [{ label: 'Cancel' }]),
     { label: '⏱ Clock in now', cls: 'primary', run: d => { d.close(); clockIn(); const t0 = Date.now();
        const w = setInterval(() => { if (clockInfo().on) { clearInterval(w); then(); } else if (Date.now() - t0 > 180e3 || (!document.querySelector('dialog[open]') && Date.now() - t0 > 20e3 && !clockInfo().on)) clearInterval(w); }, 600); } }]);
}
// Crew home "Time clock" tile: one pop-up with the big button (clock in or out), my hours and time off.
export function clockPanel() {
  const ci = clockInfo(); if (!ci.user) return toast('You don’t use the time clock', 'bad');
  if (ci.salary) return timeOff();
  const o = openPunch(), now = Date.now(), { okNow, later } = nextStart(now);
  const d = crewDlg('⏱ Time clock', o ? `<p style="font-size:1.1rem"><b>On the clock</b> since ${esc(t12(o.inMs))}${new Date(o.inMs).toDateString() !== new Date().toDateString() ? ' ' + esc(day(o.inMs)) : ''} · <b>${esc(hm(now - o.inMs))}</b></p>${pending(o) ? '<p class="small">Waiting for the office to OK your clock-in</p>' : ''}`
    : `<p style="font-size:1.1rem"><b>Not clocked in</b></p><p class="small muted">${esc(okNow ? (okNow.ms ? 'Start ' + t12(okNow.ms) + (okNow.label ? ' · ' + okNow.label : '') : okNow.label || '') : later ? 'Next start ' + t12(later.ms) : '')}</p>`,
    [...(C.cfg.crewHours ? [{ label: 'My hours', run: dd => { dd.close(); myHours(0); } }] : []), { label: 'Time off', run: dd => { dd.close(); timeOff(); } }, { label: '📅 Payday', run: dd => { dd.close(); payCalOpen(C.cfg, { dialog: crewDlg }); } }, { label: o ? 'Clock out' : '⏱ Clock in', cls: o ? 'danger' : 'primary', run: dd => { if (!o) { dd.close(); clockIn(); } } }]);
  { const P0 = periodOf(now, C.cfg.anchor || TIME_DEFAULT.anchor); $('.db', d).insertAdjacentHTML('beforeend', `<p class="small" style="margin:6px 0 0">📅 This pay period ends <b>${esc(longDate(P0.b - DAY))}</b> · payday <b>${esc(longDate(payday(P0, payLagOf(C.cfg)).getTime()))}</b></p>`); }
  if (o) { const b = [...d.querySelectorAll('.df button')].pop(); twoTap(b, 'Tap again to clock out', () => { d.close(); clockOut(); }); }
}
// Still on the clock 14+ hours (forgot to clock out): ask before anything else. "Still working" snoozes it for 4 hours on this phone.
// "I forgot" clocks them out now with the finish time they give; the office fixes the time before payroll, and they can clock straight back in.
const STALE_H = 14, SNOOZE = 'hl-stale-snooze';
function checkStale() {
  const o = openPunch(); if (!o || !CX || !clockInfo().user || clockInfo().salary) return;
  const age = Date.now() - o.inMs; if (age < STALE_H * HR) return;
  let sn = {}; try { sn = JSON.parse(localStorage.getItem(SNOOZE) || '{}'); } catch (e) {}
  if (sn[o.id] && Date.now() < sn[o.id]) return;
  if (document.querySelector('#tcDlg[open]')) return;
  const dflt = new Date(Math.min(Date.now(), o.inMs + 10 * HR));
  crewDlg('⏱ Did you forget to clock out?', `<p>You’ve been on the clock since <b>${esc(t12(o.inMs))} ${esc(day(o.inMs))}</b>. That’s <b>${esc(hm(age))}</b>.</p>
    <label class="f" for="stF">What time did you finish?</label><input id="stF" type="datetime-local" data-native value="${dtVal(dflt.getTime())}" max="${dtVal(Date.now())}">
    <label class="f" for="stN">Note for the office</label><textarea id="stN" rows="2" placeholder="e.g. Forgot after the Strathmore sites, finished at the shop"></textarea>
    <p class="small muted">You can clock back in right away. The office fixes the time before payroll.</p>`,
    [{ label: 'I’m still working', run: d => { sn[o.id] = Date.now() + 4 * HR; try { localStorage.setItem(SNOOZE, JSON.stringify(sn)); } catch (e) {} d.close(); toast('OK. It’ll ask again in 4 hours.'); } },
     { label: 'Clock out with this time', cls: 'primary', run: d => {
        const f = $('#stF').value, note = $('#stN').value.trim(), fin = f ? new Date(f).getTime() : NaN;
        if (!f || isNaN(fin)) return toast('Enter the time you finished', 'bad');
        if (fin <= o.inMs || fin > Date.now()) return toast('Pick a time after you clocked in and not in the future', 'bad');
        if (!note) return toast('Add a short note for the office', 'bad');
        d.close(); forgotOut(o, fin, note);
      } }]);
}
async function forgotOut(o, fin, note) {
  const now = Date.now(), g = await getGeo().catch(() => null), n = nearest(g, places('out'));
  tryLog('out', 'forgot', { g, n, note });
  const d2 = { outMs: now, outSrv: CX.backend.serverTime(), outGeo: g || null, outAt: n && atPlace(g, n) ? n.name : '', outM: n ? n.d : null, status: 'closed', outDev: devId(),
    outReq: { why: ['forgot'], note, finish: fin, ok: null, m: n ? n.d : null, near: n ? n.name : '' } };
  C.punches = C.punches.map(p => p.id === o.id ? { ...p, ...d2 } : p); drawClock();
  try { await CX.backend.update('punches/' + o.id, d2); toast(`Clocked out. You said you finished at ${t12(fin)}. The office will fix the time. You can clock in now.`); try { window.dispatchEvent(new Event('hlclockout')); } catch (e) {} }
  catch (e) { C.punches = C.punches.map(p => p.id === o.id ? o : p); drawClock(); saveFailed('clock-out', e); }
}
function drawClock() {
  setTimeout(checkStale, 0);
  const ci = clockInfo(), ck = JSON.stringify(ci); if (ck !== lastCI) { lastCI = ck; try { window.dispatchEvent(new Event('hlclock')); } catch (e) {} }
  const el = $('#clock'); if (!el || !C.on || !CX) return;
  const person = CX.person(); if (!person || !(C.cfg.users || []).includes(person.id)) { el.innerHTML = ''; return; }
  const news = C.lreq.filter(r => r.status !== 'pending' && r.status !== 'cancelled' && !r.seen).length;
  const toBtn = `<button class="btn sm" type="button" id="tcOff">Time off${news ? ` <span class="tag ${C.lreq.some(r => r.status === 'denied' && !r.seen) ? 'red' : 'green'}">${news}</span>` : ''}</button>`;
  if (ptime(person).pay === 'salary' && !ptime(person).clock) {
    el.innerHTML = `<div class="tc"><div class="tcl">🌴 <b>Time off</b><div class="small">Ask for vacation, a sick day or time off</div></div><div class="row">${toBtn}<button class="btn sm" type="button" id="tcPay">📅 Payday</button></div></div>`;
    $('#tcOff').onclick = () => timeOff(); $('#tcPay').onclick = () => payCalOpen(C.cfg, { dialog: crewDlg }); return;
  }
  const o = openPunch(), now = Date.now();
  const phoneNote = wrongPhone() ? `<div class="banner warn small" style="margin:6px 0 0">📱 This isn’t the phone registered to you${C.dev && C.dev.label ? ` (${esc(C.dev.label)})` : ''}. Clock-ins here need the office’s OK.</div>` : '';
  if (o) {
    el.innerHTML = `<div class="tc on"><div class="tcl">⏱ <b>On the clock</b> since ${esc(t12(o.inMs))}${new Date(o.inMs).toDateString() !== new Date().toDateString() ? ' ' + esc(day(o.inMs)) : ''} · ${esc(hm(now - o.inMs))}
      ${pending(o) ? '<div class="small">Waiting for the office to OK your clock-in</div>' : ''}</div>
      <div class="row">${C.cfg.crewHours ? '<button class="btn sm" type="button" id="tcMine">My hours</button>' : ''}${toBtn}<button class="btn sm" type="button" id="tcPay" aria-label="Pay calendar">📅 Payday</button><button class="btn sm danger" type="button" id="tcOut">Clock out</button></div></div>`;
    twoTap($('#tcOut'), 'Tap again to clock out', clockOut);
  } else {
    const { okNow, later } = nextStart(now);
    const hint = okNow ? (okNow.ms ? `Start ${t12(okNow.ms)}${okNow.label ? ' · ' + okNow.label : ''}` : okNow.label || '') + ' · at ' + whereTxt(okNow)
      : later ? `Next start ${t12(later.ms)}${new Date(later.ms).toDateString() !== new Date().toDateString() ? ' ' + day(later.ms) : ''} at ${whereTxt(later)} · clock in from ${t12(later.ms - C.cfg.early * 60e3)}` : C.cfg.needStart ? 'No start time scheduled' : 'Clock in when you start work';
    el.innerHTML = `<div class="tc off"><div class="tcl">⏱ <b>Not clocked in</b><div class="small">${esc(hint)}</div></div>
      <div class="row">${C.cfg.crewHours ? '<button class="btn sm" type="button" id="tcMine">My hours</button>' : ''}${toBtn}<button class="btn sm" type="button" id="tcPay" aria-label="Pay calendar">📅 Payday</button><button class="btn sm primary" type="button" id="tcIn">Clock in</button></div></div>`;
    $('#tcIn').onclick = clockIn;
  }
  if (phoneNote) el.insertAdjacentHTML('beforeend', phoneNote);
  if ($('#tcMine')) $('#tcMine').onclick = () => myHours(0);
  $('#tcOff').onclick = () => timeOff();
  if ($('#tcPay')) $('#tcPay').onclick = () => payCalOpen(C.cfg, { dialog: crewDlg });
}
// Where someone can clock in: the shop (4605 1st Street SE) and any other yard, always. A job site only when today's start
// puts them there: a scheduled shift that starts at a site, or (if turned on in settings) a dispatched route's sites.
const siteIdsFor = st => st ? (st.site ? [st.site] : st.route && C.cfg.routeSites ? st.sites || [] : []) : [];
const whereTxt = st => { const ids = siteIdsFor(st), ss = CX.sites() || {}; return ids.length ? (ids.length === 1 ? (ss[ids[0]] || {}).name || 'the job site' : 'your route’s sites or the shop') : 'the shop'; };
// The shop's pin for the time clock: Settings can move it to where crews really stand at the yard (the built-in pin was 160 m off,
// closer to Paradise Bay Hot Tubs across the street).
const shopPin = c => c && c.shop && c.shop.lat != null && c.shop.lon != null ? { ...YARD, lat: +c.shop.lat, lon: +c.shop.lon } : YARD;
function places(mode, st) {
  const ps = [shopPin(C.cfg), ...(C.cfg.yards || [])].map(y => ({ name: y.name, lat: y.lat, lon: y.lon, shop: true })), ss = CX.sites() || {};
  const pin = s => s && s.lat != null && s.lon != null && s.active !== false ? { name: s.name, lat: s.lat, lon: s.lon } : null;
  if (mode === 'out') Object.values(ss).forEach(s => { const p = pin(s); if (p) ps.push(p); });   // clock out at the shop or any job site
  else siteIdsFor(st).forEach(id => { const p = pin(ss[id]); if (p) ps.push(p); });
  return ps;
}
function nearest(g, list = places('out')) {
  if (!g) return null; let best = null, shop = null;
  for (const p of list) { const d = metres(g, p); if (d == null) continue; if (!best || d < best.d) best = { name: p.name, d }; if (p.shop && (!shop || d < shop.d)) shop = { name: p.name, d }; }
  // At the shop or a yard, it's the shop, even when a job site across the street (Paradise Bay Hot Tubs) is a little closer.
  return shop && atPlace(g, shop) ? shop : best;
}
const atPlace = (g, n) => !!(g && n && n.d - Math.min(g.acc || 0, 150) <= C.cfg.radius);
const pn2 = id => (CX && CX.pname ? CX.pname(id) : id).split(' ')[0];
const far = d => d >= 1000 ? (d / 1000).toFixed(1) + ' km' : d + ' m';
function crewDlg(title, body, buttons) {
  let d = $('#tcDlg');
  if (!d) { d = document.createElement('dialog'); d.id = 'tcDlg'; d.innerHTML = '<div class="dh"></div><div class="db"></div><div class="df"></div>'; document.body.appendChild(d); }
  $('.dh', d).textContent = title; $('.db', d).innerHTML = body; const f = $('.df', d); f.innerHTML = '';
  for (const b of buttons) { const el = document.createElement('button'); el.type = 'button'; el.className = 'btn ' + (b.cls || ''); el.textContent = b.label; el.onclick = () => b.run ? b.run(d) : d.close(); f.appendChild(el); }
  if (!d.open) d.showModal(); return d;
}

/* ---------- Phone lock, shared phones, selfies ---------- */
// Each phone (browser) gets its own id the first time the app opens on it.
export function devId() { try { let id = localStorage.getItem('hl-dev'); if (!id) { id = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); localStorage.setItem('hl-dev', id); } return id; } catch (e) { return 'unknown'; } }
export function devLabel() {
  const u = navigator.userAgent || '', os = /iphone/i.test(u) ? 'iPhone' : /ipad/i.test(u) ? 'iPad' : /android/i.test(u) ? 'Android phone' : /windows/i.test(u) ? 'Windows computer' : /mac/i.test(u) ? 'Mac' : 'Device';
  const br = /edg\//i.test(u) ? 'Edge' : /crios|chrome/i.test(u) ? 'Chrome' : /fxios|firefox/i.test(u) ? 'Firefox' : /safari/i.test(u) ? 'Safari' : '';
  return br ? `${os} · ${br}` : os;
}
const LAST = 'hl-dev-last';   // who clocked in or out on this phone lately: [{ p, ms }]
const lastOnPhone = () => { try { return JSON.parse(localStorage.getItem(LAST) || '[]'); } catch (e) { return []; } };
const notePhone = pid => { try { localStorage.setItem(LAST, JSON.stringify([...lastOnPhone().filter(x => Date.now() - x.ms < DAY), { p: pid, ms: Date.now() }])); } catch (e) {} };
// Someone else clocked in or out on this phone in the last few minutes.
const sharedWith = me => lastOnPhone().filter(x => x.p !== me && Date.now() - x.ms < (C.cfg.shareMin || 10) * 60e3).map(x => x.p).filter((x, i, a) => a.indexOf(x) === i);
const isPhone = () => /iphone|ipad|android/i.test(navigator.userAgent || '');
const myPhones = d => [d.dev, ...(d.ids || [])].filter(Boolean);
const wrongPhone = () => C.cfg.phoneLock && C.dev && C.dev.dev && !myPhones(C.dev).includes(devId());
// Clocking in on a phone that isn't theirs: tell the office once (they can make it theirs, or say it's the same phone).
function askPhone() { const id = devId(); if (!C.dev || (C.dev.ask && C.dev.ask.id === id)) return; CX.backend.update('devices/' + CX.me(), { ask: { id, label: devLabel(), at: Date.now() } }).catch(() => {}); }
async function selfieData(file, stamp) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('Couldn’t open that photo')); i.src = url; });
    const k = Math.min(1, 420 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h);
    const fs = Math.max(12, Math.round(w / 24)); x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(0, h - fs - 10, w, fs + 10); x.fillStyle = '#fff'; x.font = `600 ${fs}px system-ui, sans-serif`; x.textBaseline = 'middle'; x.fillText(stamp, 6, h - fs / 2 - 5, w - 12);
    return c.toDataURL('image/jpeg', 0.6);
  } finally { URL.revokeObjectURL(url); }
}
// Quick selfie before the clock-in is saved. done(data or null).
function selfieStep(done) {
  const fc = C.cfg.face && C.face && !C.face.declined;
  crewDlg(fc ? 'Face check to clock in' : 'Quick selfie to clock in', `<p class="small">${fc ? (C.face.desc ? 'Take a selfie. Your phone checks it’s you; the photo is only kept if it doesn’t match.' : 'Take a clear selfie, face the camera, with your hood and glasses off. This first photo becomes your face reference.') : 'Take a selfie so the office can see who clocked in. It’s only kept with your time record.'}</p>
    <input type="file" id="tcSf" accept="image/*" capture="user" hidden>
    <div id="tcSfP" style="text-align:center;margin:8px 0"><button class="btn primary" type="button" id="tcSfB" style="font-size:1.1rem;padding:14px 22px">📷 Take selfie</button></div>
    <button class="link small" type="button" id="tcSfX">Camera won’t work</button>`,
    [{ label: 'Cancel' }, { label: 'Clock in', cls: 'primary', run: d => { if (!d.dataset.sf) return toast('Take a selfie first', 'bad'); const v = d.dataset.sf; d.dataset.sf = ''; d.close(); done(v); } }]);
  const d = $('#tcDlg'); d.dataset.sf = '';
  $('#tcSfB').onclick = () => $('#tcSf').click();
  $('#tcSf').onchange = async e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    try { const v = await selfieData(f, `${CX.pname ? CX.pname(CX.me()) : ''} · ${t12(Date.now())}`); d.dataset.sf = v;
      $('#tcSfP').innerHTML = `<img src="${v}" alt="Your selfie" style="max-width:220px;border-radius:10px;display:block;margin:0 auto 6px"><button class="link small" type="button" id="tcSfB">Retake</button>`; $('#tcSfB').onclick = () => $('#tcSf').click();
    } catch (err) { toast(errText(err), 'bad'); }
  };
  $('#tcSfX').onclick = () => { d.dataset.sf = ''; d.close(); done(null); };
}

/* ---------- Face check (instead of a selfie the office has to look at) ----------
   With their consent, the first clock-in photo makes a face reference (128 numbers, not a picture) kept in faces/{person}.
   Each clock-in photo is compared with it on the phone. A match keeps no photo. No match, or no face found, keeps the photo and
   waits for the office's OK; it never stops anyone clocking in. If the face model can't load (no signal, old phone) the photo is
   kept for the office to look at instead. The model (about 7 MB, once) comes from jsDelivr and is cached on the phone. */
const FACE_LIB = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/dist/face-api.esm.js';
const FACE_MODELS = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/model/';
const FACE_TEXT = 'Face check for the time clock: the first time you clock in, the app makes a face reference from your photo (a list of numbers, not a picture). Each clock-in after that, your phone compares your photo with it. Photos are only kept when the check doesn’t match, so the office can look. Your face reference is only used for the time clock, only the office can see it, and it is deleted when you leave or ask the office to delete it.';
let faceLib = null;
async function loadFace() {
  if (!faceLib) faceLib = (async () => {
    const f = await import(FACE_LIB);
    await Promise.all([f.nets.tinyFaceDetector.loadFromUri(FACE_MODELS), f.nets.faceLandmark68Net.loadFromUri(FACE_MODELS), f.nets.faceRecognitionNet.loadFromUri(FACE_MODELS)]);
    return f;
  })().catch(e => { faceLib = null; throw e; });
  return faceLib;
}
async function faceOf(dataUrl) {
  const f = await Promise.race([loadFace(), new Promise((_, bad) => setTimeout(() => bad(new Error('Face check took too long')), 45000))]);
  const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('photo')); i.src = dataUrl; });
  const r = await f.detectSingleFace(img, new f.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.35 })).withFaceLandmarks().withFaceDescriptor();
  return r ? Array.from(r.descriptor) : null;
}
const faceDist = (a, b) => Math.sqrt(a.reduce((s2, v, i) => s2 + (v - b[i]) ** 2, 0));
// Consent once per person. done(true) = face check, done(false) = plain selfie for them.
function faceConsent(done) {
  crewDlg('Face check for the time clock', `<p>${esc(FACE_TEXT)}</p><p class="small muted">If you’d rather not, you’ll take a selfie at clock-in instead and the office looks at it.</p>`,
    [{ label: 'No thanks', run: async d => { d.close(); await CX.backend.set('faces/' + CX.me(), { declined: true, at: Date.now() }).catch(() => {}); C.face = { declined: true }; done(false); } },
     { label: 'I agree', cls: 'primary', run: async d => { d.close(); const consent = { at: Date.now(), text: FACE_TEXT }; C.face = { consent }; try { localStorage.setItem('hl-face-ok-' + CX.me(), JSON.stringify(consent)); } catch (e) {} done(true); } }]);
}
// Photo step at clock-in. done({ sf, face: {...}, why: [...] })
function photoStep(done) {
  const useFace = C.cfg.face && !(C.face && C.face.declined);
  if (useFace && !C.face) { let ok = null; try { ok = JSON.parse(localStorage.getItem('hl-face-ok-' + CX.me()) || 'null'); } catch (e) {} if (ok) C.face = { consent: ok }; else return faceConsent(() => photoStep(done)); }
  if (!useFace && !C.cfg.selfie) return done({ sf: null, face: null, why: [] });
  selfieStep(async sf => {
    if (!sf) return done({ sf: null, face: null, why: ['noselfie'] });
    if (!useFace) return done({ sf, face: null, why: [] });
    toast('Checking your face…');
    let desc = null;
    try { desc = await faceOf(sf); } catch (e) { return done({ sf, face: { err: String(e.message || e).slice(0, 80) }, why: [] }); }
    if (!desc) return done({ sf, face: { none: true }, why: ['noface'] });
    if (!C.face.desc) {   // first time: this photo becomes their reference (the office checks it's really them)
      const ref = { desc, at: Date.now(), consent: C.face.consent || { at: Date.now(), text: FACE_TEXT }, checked: false };
      return done({ sf, face: { enrolled: true }, why: [], ref });
    }
    const d = Math.round(faceDist(desc, C.face.desc) * 1000) / 1000, ok = d <= (+C.cfg.faceMax || 0.55);
    done({ sf: ok ? null : sf, face: { d, ok }, why: ok ? [] : ['face'] });
  });
}
// A clock-in or clock-out the database refused: say so plainly instead of a toast that's easy to miss.
function saveFailed(what, e) {
  const perm = /permission|insufficient/i.test((e && (e.code || e.message)) || '');
  crewDlg(`Your ${what} wasn’t saved`, perm
    ? `<p>The database refused it. The office needs to update the app’s security rules (setup.html → Copy rules → Firebase → Rules → Publish).</p><p class="small muted">Tell the office the time you tried: ${esc(t12(Date.now()))}.</p>`
    : `<p>${esc(errText(e))}</p><p class="small muted">Try again. If it keeps happening, tell the office the time you tried: ${esc(t12(Date.now()))}.</p>`, [{ label: 'OK' }]);
}

/* ---------- Face ID / fingerprint at clock-in (the phone's own unlock, a "passkey") ----------
   The face or fingerprint never leaves the phone and the company stores no biometric data. Set up once per phone: the passkey's id
   is kept on this phone. With the phone lock (one phone per person) this shows the phone's owner was holding it.
   iPhones and many Androids allow the phone's passcode instead when Face ID fails. Phones that can't do it fall back to the photo step. */
const pkKey = () => 'hl-pk-' + CX.me();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s2 => Uint8Array.from(atob(s2.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s2.length + 3) % 4)), c => c.charCodeAt(0));
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
async function canUnlock() {
  try { return !!(window.PublicKeyCredential && navigator.credentials && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch (e) { return false; }
}
const uvFlag = ad => { try { return !!(new Uint8Array(ad)[32] & 4); } catch (e) { return true; } };
// done({ face: { uv: true, ... } }) when confirmed, or falls back to the photo step.
async function unlockStep(done, fallback) {
  if (!C.cfg.unlock || !(await canUnlock())) return fallback();
  const id = (() => { try { return localStorage.getItem(pkKey()); } catch (e) { return null; } })();
  const fail = e => {
    const why = e && e.name === 'NotAllowedError' ? 'It was cancelled or didn’t recognise you.' : esc((e && e.message) || 'It didn’t work on this phone.');
    crewDlg('Face ID / fingerprint didn’t work', `<p>${why}</p>${id ? '<p class="small muted">New phone settings, or removed the passkey? Tap Set up again.</p>' : ''}`, [{ label: 'Use a selfie instead', run: d => { d.close(); fallback(['nouv']); } },
      ...(id ? [{ label: 'Set up again', run: d => { try { localStorage.removeItem(pkKey()); } catch (x) {} d.close(); unlockStep(done, fallback); } }] : []), { label: 'Try again', cls: 'primary', run: d => { d.close(); unlockStep(done, fallback); } }]);
  };
  if (!id) {
    // First time on this phone. The button tap starts it straight away (phones only allow it right after a tap).
    return crewDlg('Clock in with Face ID or fingerprint', `<p>From now on you clock in by looking at your phone or touching the fingerprint sensor, like unlocking it.</p>
      <p class="small muted">Your face or fingerprint stays on your phone. Heninger never gets a copy.</p>`,
      [{ label: 'Not now', run: d => { d.close(); fallback(['nouv']); } }, { label: 'Set it up', cls: 'primary', run: d => {
        const name = (CX.pname ? CX.pname(CX.me()) : CX.me()) || 'Crew';
        navigator.credentials.create({ publicKey: { challenge: rnd(32), rp: { name: 'Heninger HL time clock' }, user: { id: new TextEncoder().encode(CX.me()), name, displayName: name },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], timeout: 60000, attestation: 'none',
          authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' } } })
          .then(cr => { try { localStorage.setItem(pkKey(), b64u(cr.rawId)); } catch (e) {} d.close(); done({ face: { uv: true, set: true } }); })
          .catch(e => { d.close(); fail(e); });
      } }]);
  }
  crewDlg('Confirm it’s you', `<p>Look at your phone or touch the fingerprint sensor to clock in.</p>`,
    [{ label: 'Cancel' }, { label: 'Use Face ID / fingerprint', cls: 'primary', run: d => {
      navigator.credentials.get({ publicKey: { challenge: rnd(32), allowCredentials: [{ type: 'public-key', id: unb64u(id) }], userVerification: 'required', timeout: 60000 } })
        .then(a => { d.close(); if (!uvFlag(a.response.authenticatorData)) return fail(new Error('The phone didn’t confirm who you are.')); done({ face: { uv: true } }); })
        .catch(e => { d.close(); if (e && e.name === 'InvalidStateError') { try { localStorage.removeItem(pkKey()); } catch (x) {} } fail(e); });
    } }]);
}
// No location: stop them first with how to turn it on and Try again. Only if it still won't work can they send the office a note.
async function locDenied() { try { return navigator.permissions ? (await navigator.permissions.query({ name: 'geolocation' })).state === 'denied' : false; } catch (e) { return false; } }
async function locHelp(what, retry, still) {
  drawClock();
  const ios = /iphone|ipad/i.test(navigator.userAgent), denied = await locDenied();
  const steps = ios
    ? '<ol><li>Open <b>Settings</b> → <b>Privacy & Security</b> → <b>Location Services</b>: turn it <b>On</b>.</li><li>In that list, tap <b>Safari Websites</b> (or the browser you use) → <b>While Using the App</b>, and turn on <b>Precise Location</b>.</li><li>Back in the app, tap <b>Try again</b> and choose <b>Allow</b> when it asks.</li></ol>'
    : '<ol><li>Pull down from the top of the screen and turn on <b>Location</b>.</li><li>In <b>Chrome</b>, tap ⋮ → <b>Settings</b> → <b>Site settings</b> → <b>Location</b>, and make sure this app isn’t blocked.</li><li>Back in the app, tap <b>Try again</b> and choose <b>Allow</b> when it asks.</li></ol>';
  crewDlg('Your location is off', `<div class="banner warn"><b>You can’t ${what} without your location.</b> The time clock needs it to show you’re at the shop or a job site.</div>
    <p>${denied ? 'This phone is set to <b>block location</b> for the app. Turn it back on:' : 'Your phone didn’t give a location. Check it’s on:'}</p>${steps}
    <p class="small muted">Inside a building or in a dead spot? Step outside for a few seconds, then try again.</p>`,
    [{ label: 'Still not working', run: d => { tryLog(/out/.test(what) ? 'out' : 'in', 'still', { err: denied ? 'location blocked for the app' : '' }); d.close(); still(); } }, { label: 'Try again', cls: 'primary', run: d => { tryLog(/out/.test(what) ? 'out' : 'in', 'retry', { err: denied ? 'location blocked for the app' : '' }); d.close(); retry(); } }]);
}
// Every clock-in / clock-out attempt on the phone, step by step (tapped, no location, cancelled, note sent, saved, save failed),
// so the office can see exactly what happened when someone says "the app won't clock me out". clocktries/{id}, read in Clock-in checks.
function tryLog(kind, step, x = {}) {
  try { const g = x.g, n = x.n;
    CX.backend.set('clocktries/' + CX.backend.newId(), { personId: CX.me(), at: Date.now(), kind, step, dev: devId(), label: devLabel(),
      geo: g ? { lat: +(+g.lat).toFixed(6), lon: +(+g.lon).toFixed(6), acc: Math.round(g.acc || 0) } : null, near: n ? n.name : '', m: n ? Math.round(n.d) : null,
      ...(x.why ? { why: x.why } : {}), ...(x.err ? { err: String(x.err).slice(0, 200) } : {}), ...(x.note ? { note: String(x.note).slice(0, 200) } : {}) }).catch(() => {});
  } catch (e) {}
}
async function clockIn() {
  const b = $('#tcIn'); if (b) { b.disabled = true; b.textContent = 'Finding you…'; }
  // Already on the clock (from another tab, a reinstalled app or a double tap)? Check the server first, so nobody gets two open shifts.
  const already = openPunch() || ((await CX.backend.list('punches', [['personId', '==', CX.me()], ['status', '==', 'open']]).catch(() => [])) || []).sort((x, y) => y.inMs - x.inMs)[0];
  if (already) { tryLog('in', 'already'); if (!C.punches.some(p => p.id === already.id)) C.punches = [...C.punches, already]; toast(`You’re already clocked in since ${t12(already.inMs)}`); drawClock(); return; }
  const now = Date.now(), g = await getGeo(), { okNow, later } = nextStart(now), st = okNow || later, n = nearest(g, places('in', st));
  const why = [];
  if (!g) why.push('nogps'); else if (!atPlace(g, n)) why.push('far');
  // needStart off (Settings): no start time from the office is fine; they clock in when they start. Too early for a set start still asks.
  if (!okNow && (later || C.cfg.needStart)) why.push(later ? 'early' : 'nosched');
  if ((!C.dev || !C.dev.dev) && isPhone()) CX.backend.set('devices/' + CX.me(), { dev: devId(), label: devLabel(), at: Date.now() }).catch(() => {});   // first clock-in on a phone makes it theirs
  if (wrongPhone()) { why.push('phone'); askPhone(); }
  const others = sharedWith(CX.me()); if (others.length) why.push('shared');
  const base = { personId: CX.me(), inMs: now, inSrv: CX.backend.serverTime(), inGeo: g || null, inAt: n && atPlace(g, n) ? n.name : '', inM: n ? n.d : null, status: 'open', src: 'app', dev: devId(), devLabel: devLabel() };
  if (others.length) base.sharedWith = others;
  if (why.includes('early')) base.reqStart = later.ms;
  tryLog('in', 'tap', { g, n, why });
  const write = (req, sf, face, ref) => {
    const id = CX.backend.newId(), rec = { ...base, req, selfie: !!sf, ...(face ? { face } : {}) };
    const t0 = Date.now(); CX.backend.set('punches/' + id, rec).then(() => { tryLog('in', 'saved', { why: req ? req.why || [] : [] }); clockCheck(id, 'in', t0); }).catch(e => { tryLog('in', 'savefail', { err: errText(e) }); C.punches = C.punches.filter(p => p.id !== id); drawClock(); saveFailed('clock-in', e); });
    if (sf) CX.backend.set('selfies/' + id, { personId: CX.me(), data: sf, at: now }).catch(() => {});
    if (ref) { ref.punchId = id; CX.backend.set('faces/' + CX.me(), ref).then(() => { C.face = ref; }).catch(() => {}); }
    notePhone(CX.me());
    C.punches = [...C.punches.filter(p => p.id !== id), { id, ...rec }]; drawClock();
    toast(req ? 'Clocked in. The office will check it.' : `Clocked in ${t12(now)}${base.inAt ? ' at ' + base.inAt : ''}`);
  };
  // With selfies on, the selfie comes last. No selfie (camera won't work) means the office checks the clock-in.
  // The photo / face check comes last. Anything it flags joins the reasons and waits for the office's OK.
  const withPhoto = (req, extra = []) => photoStep(({ sf, face, why: w2, ref }) => { const w3 = [...extra, ...w2]; write(w3.length ? { ...(req || { note: w2.includes('noselfie') ? 'Camera wouldn’t work' : extra.length ? 'Didn’t use Face ID / fingerprint' : '' }), why: [...((req && req.why) || []), ...w3], ok: null } : req, sf, face, ref); });
  // Face ID / fingerprint first; the photo step only if the phone can't (or they skip it, which the office then checks).
  const save = req => unlockStep(({ face }) => write(req, null, face, null), (extra = []) => {
    if (extra.length && !C.cfg.selfie && !C.cfg.face) return write({ ...(req || { note: 'Didn’t use Face ID / fingerprint' }), why: [...((req && req.why) || []), ...extra], ok: null }, null, null, null);
    withPhoto(req, extra);
  });
  if (!why.length) return save(null);
  if (why.includes('nogps')) { tryLog('in', 'nogps'); return locHelp('clock in', () => clockIn(), () => askIn()); }
  askIn();
  function askIn() {
  drawClock();
  const lines = [];
  if (why.includes('far')) lines.push(`You’re ${far(n.d)} from ${esc(n.name)}. Today you start at <b>${esc(whereTxt(st))}</b>${siteIdsFor(st).length ? '' : ' (4605 1st Street SE)'}. Clock in when you get there.`);
  if (why.includes('nogps')) lines.push('<b>Your phone still isn’t giving a location.</b> You can clock in with a note, but it won’t count for payroll until the office OKs it.');
  if (why.includes('early')) lines.push(`Your start time is <b>${esc(t12(later.ms))}</b>${later.label ? ' (' + esc(later.label) + ')' : ''}. You can clock in from <b>${esc(t12(later.ms - C.cfg.early * 60e3))}</b>.`);
  if (why.includes('nosched')) lines.push('You don’t have a start time from the office right now.');
  if (why.includes('phone')) lines.push(`<b>This isn’t the phone registered to you.</b> Clock in on your own phone. If you have a new phone, tell the office: they can make this one yours.`);
  if (why.includes('shared')) lines.push(`<b>${esc(others.map(pn2).join(', '))} just clocked in or out on this phone.</b> Everyone clocks in on their own phone.`);
  crewDlg(why.some(w => w === 'phone' || w === 'shared') ? 'Check before you clock in' : 'Can’t clock in yet', `${lines.map(l => `<p>${l}</p>`).join('')}
    <p class="small muted">If the office asked you to start now, send them a note and clock in. They’ll OK it before payroll.</p>
    <label class="f" for="tcWhy">Note for the office</label><textarea id="tcWhy" rows="2" placeholder="${why.includes('phone') || why.includes('shared') ? 'e.g. My phone died, using Mike’s' : 'e.g. Art called me in early for the Strathmore sites'}"></textarea>`,
    [{ label: 'Cancel', run: d => { tryLog('in', 'cancel', { g, n, why }); d.close(); } }, { label: 'Clock in and ask the office', cls: 'primary', run: d => {
      const note = $('#tcWhy').value.trim(); if (!note) { toast('Add a short note for the office', 'bad'); return; }
      tryLog('in', 'note', { why, note }); d.close(); save({ why, note, ok: null });
    } }]);
  }
}
// Clock-out is GPS stamped. Away from the shop and every job site (e.g. already home), it needs a note and waits for the office.
async function clockOut() {
  const o = openPunch(); if (!o) return;
  const b = $('#tcOut'); if (b) { b.disabled = true; b.textContent = 'Clocking out…'; }
  const now = Date.now(), g = await getGeo(), n = nearest(g, places('out'));
  const data = { outMs: now, outSrv: CX.backend.serverTime(), outGeo: g || null, outAt: n && atPlace(g, n) ? n.name : '', outM: n ? n.d : null, status: 'closed' };
  tryLog('out', 'tap', { g, n, why: !g ? ['outnogps'] : atPlace(g, n) ? [] : ['outfar'] });
  const save = outReq => {
    const d2 = { ...data, outReq, outDev: devId() }; notePhone(CX.me());
    const t0 = Date.now(); CX.backend.update('punches/' + o.id, d2).then(() => { tryLog('out', 'saved', { why: outReq ? outReq.why : [] }); clockCheck(o.id, 'out', t0); }).catch(e => { tryLog('out', 'savefail', { err: errText(e) }); C.punches = C.punches.map(p => p.id === o.id ? o : p); drawClock(); saveFailed('clock-out', e); });
    C.punches = C.punches.map(p => p.id === o.id ? { ...p, ...d2 } : p); drawClock(); try { window.dispatchEvent(new Event('hlclockout')); } catch (e) {}
    toast(outReq ? 'Clocked out. The office will check the time.' : `Clocked out ${t12(now)} · ${hm(now - o.inMs)}`);
  };
  if (g && atPlace(g, n)) return save(null);
  if (!g && !clockOut.still) tryLog('out', 'nogps');
  if (!g && !clockOut.still) return locHelp('clock out', () => clockOut(), () => { clockOut.still = true; askOut(); });
  askOut();
  function askOut() {
  clockOut.still = false;
  drawClock();
  crewDlg('You’re not at the shop or a job site', `<p>${g ? `You’re ${far(n.d)} from the nearest one (${esc(n.name)}).` : 'Your phone didn’t give a location.'} Clock out at the shop or the job site where your work ends, not after you get home.</p>
    <p class="small muted">If you’re somewhere else for work (picking up parts, dropping off a machine), say so and clock out. The office will check the time before payroll.</p>
    <label class="f" for="tcOw">Note for the office</label><textarea id="tcOw" rows="2" placeholder="e.g. Dropped the skid steer at Brandt"></textarea>`,
    [{ label: 'Cancel', run: d => { tryLog('out', 'cancel', { g, n, why: [g ? 'outfar' : 'outnogps'] }); d.close(); } }, { label: 'Clock out and tell the office', cls: 'primary', run: d => {
      const note = $('#tcOw').value.trim(); if (!note) { toast('Add a short note for the office', 'bad'); return; }
      tryLog('out', 'note', { note }); d.close(); save({ why: [g ? 'outfar' : 'outnogps'], note, ok: null, m: n ? n.d : null, near: n ? n.name : '' });
    } }]);
  }
}
function myHours(back = 0) {
  const P0 = periodOf(Date.now(), C.cfg.anchor), P = periodOf(P0.a - back * 14 * DAY + 3 * DAY, C.cfg.anchor), person = CX.person();
  const ts = C.tsheets.find(x => x.period === P.key);
  const { s, days } = calcSheet(person, P, C.punches, C.leave, ts, { punches: C.punches, leave: C.leave }), bank = bankInfo(person, C.tsheets, C.cfg.anchor);
  const rows = P.days.map(k => days[k]).filter(d => d.list.length || d.leave.length).map(d => `<tr><td>${esc(dLabel(d.k))}</td><td>${d.list.map(p => `${esc(t12(payIn(p)))} – ${p.outMs ? esc(t12(p.outMs)) : '<i>on the clock</i>'}${pending(p) ? ' <span class="tag amber">waiting for OK</span>' : p.req && p.req.ok === false ? ' <span class="tag red">not OK’d</span>' : ''}`).join('<br>')}${d.leave.map(l => `<div class="small">${esc(leaveName(l.kind))} ${h2(l.hrs)} h</div>`).join('')}</td><td style="text-align:right">${hz(d.hrs)}</td></tr>`).join('');
  crewDlg('My hours', `<div class="row" style="justify-content:space-between"><b>${esc(periodTxt(P))}</b><span>${back ? '<button class="link" type="button" id="mhN">Newer ›</button>' : ''} <button class="link" type="button" id="mhP">‹ Older</button></span></div>
    <div class="small muted">${ts && ts.fin ? '✓ Approved by the office' : 'Not approved yet'}</div>
    ${!back ? (() => { const o = openPunch(), td = todayMine(), cf = C.cfg; return td >= cf.dayWarn ? `<div class="banner ${td >= 8 ? 'bad' : 'warn'} small" style="margin-top:6px">${h2(td)} hours today. ${td >= 8 ? 'You’re into overtime.' : 'After 8 hours is overtime.'} Check with Operations before staying on.</div>` : ''; })() : ''}
    ${!back ? (() => { const o = openPunch(), h = s.worked + (o ? (Date.now() - payIn(o)) / HR : 0), cf = C.cfg; return h >= cf.warnHrs ? `<div class="banner ${h > cf.maxHrs ? 'bad' : 'warn'} small" style="margin-top:6px">${h2(h)} hours so far this pay period${h > cf.maxHrs ? ` (over ${cf.maxHrs})` : ` (close to ${cf.maxHrs})`}. Check with the office before taking extra shifts.</div>` : ''; })() : ''}
    <table class="t" style="margin-top:8px"><thead><tr><th>Day</th><th>In – out</th><th style="text-align:right">Hours</th></tr></thead><tbody>${rows || '<tr><td colspan="3" class="muted">No hours this pay period yet.</td></tr>'}</tbody></table>
    <table class="t" style="margin-top:10px"><tbody><tr><td>Regular</td><td style="text-align:right">${h2(s.reg)}</td></tr>${s.statWorked ? `<tr><td>Worked on a stat holiday (1.5×)</td><td style="text-align:right">${h2(s.statWorked)}</td></tr>` : ''}<tr><td>Overtime${s.banked ? ' (banked ' + h2(s.banked) + ')' : ''}</td><td style="text-align:right">${h2(s.ot)}</td></tr>
      ${['sick', 'sickNP', 'vacation', 'holiday', 'bankUsed'].filter(k => s[k]).map(k => `<tr><td>${esc({ sick: SICK_LBL(), sickNP: 'Sick (not paid)', vacation: 'Vacation', holiday: 'Stat holiday pay', bankUsed: 'Banked time off' }[k])}</td><td style="text-align:right">${h2(s[k])}</td></tr>`).join('')}</tbody></table>
    ${ptime(person).ot === 'bank' || bank.bal > 0 ? `<p class="small">Banked hours (approved): <b>${h2(bank.bal)}</b>${bank.soon.length ? ` · <span class="tag amber">${h2(bank.soon.reduce((a, l) => a + l.left, 0))} h to use by ${esc(day(Math.min(...bank.soon.map(l => l.exp))))}</span>` : ''}</p>` : ''}
    ${(s.stat || []).map(r => `<p class="small">🍁 ${esc(statTxt(r))}</p>`).join('')}
    <p class="small muted">Paid from clock-in to clock-out, travel included. Overtime is ${otTxt()}. Ask the office if something looks wrong.</p>`, [{ label: 'Close' }]);
  const pB = $('#mhP'), nB = $('#mhN'); if (pB) pB.onclick = () => myHours(back + 1); if (nB) nB.onclick = () => myHours(back - 1);
}

/* ---------- Crew: time off requests ---------- */
// Crews ask; the office approves in the Time tab. Approving turns the request into leave on their timesheet.
// Sick days aren't on the list on purpose: crews call Operations first, and the office enters the sick day after the call.
export const ASK = { vacation: 'Vacation', banked: 'Day off in lieu (from my bank)', unpaid: 'Unpaid / personal (appointments etc.)', sick: 'Sick day' };
const CREW_ASK = ['vacation', 'banked', 'unpaid'];
const yearOf = (k = ymd(new Date())) => k.slice(0, 4);
// Vacation left this calendar year: their yearly hours (set by the office) less vacation already on the books or approved.
export function vacInfo(person, leave, year = yearOf()) {
  const per = +ptime(person).vacHrs || 0;
  const used = leave.filter(l => l.personId === person.id && l.kind === 'vacation' && (l.day || '').startsWith(year)).reduce((a, l) => a + (+l.hrs || 0), 0);
  const sick = leave.filter(l => l.personId === person.id && l.kind === 'sick' && (l.day || '').startsWith(year)).reduce((a, l) => a + (+l.hrs || 0), 0);
  const sickPer = +ptime(person).sickHrs || 0;
  return { per, used, left: per - used, sick, sickPer, sickLeft: sickPer - sick };
}
export const reqDays = (from, to, wk) => { const out = []; for (let d = atMid(from); ymd(d) <= (to || from) && out.length < 62; d = addDays(d, 1)) if (!wk || d.getDay() % 6) out.push(ymd(d)); return out; };
export const rangeTxt = r => r.from === r.to || !r.to ? dLabel(r.from) : `${dLabel(r.from)} – ${dLabel(r.to)}`;
const ST = { pending: ['amber', 'Waiting for the office'], approved: ['green', 'Approved'], denied: ['red', 'Not approved'], cancelled: ['grey', 'Cancelled'] };
function timeOff() {
  const person = CX.person(); if (!person) return;
  const t = ptime(person), v = vacInfo(person, C.leave), bank = bankInfo(person, C.tsheets, C.cfg.anchor), today = ymd(new Date());
  const mine = C.lreq.filter(r => r.status !== 'cancelled' && (r.to || r.from) >= ymd(new Date(Date.now() - 60 * DAY))).sort((a, b) => (b.from || '').localeCompare(a.from || ''));
  const up = mine.filter(r => (r.to || r.from) >= today), past = mine.filter(r => (r.to || r.from) < today);
  const card = r => { const [c, l] = ST[r.status] || ['grey', r.status]; return `<div class="toreq"><div><b>${esc(ASK[r.kind] || r.kind)}</b> · ${esc(rangeTxt(r))}<div class="small muted">${(r.days || []).length} day${(r.days || []).length === 1 ? '' : 's'} · ${h2(r.hrs)} h a day${r.note ? ' · “' + esc(r.note) + '”' : ''}</div>
      ${r.status === 'denied' && r.reply ? `<div class="small"><b>Office:</b> ${esc(r.reply)}</div>` : ''}${r.status === 'approved' && r.asKind ? `<div class="small"><b>Approved as:</b> ${esc(r.asKind === 'banked' ? 'Day off in lieu, from your bank' : LEAVE[r.asKind] || r.asKind)}</div>` : ''}${r.status === 'approved' && r.reply ? `<div class="small"><b>Office:</b> ${esc(r.reply)}</div>` : ''}</div>
      <div style="text-align:right"><span class="tag ${c}">${esc(l)}</span>${r.status === 'pending' ? `<div><button class="link small" type="button" data-tocx="${r.id}">Cancel request</button></div>` : ''}</div></div>`; };
  crewDlg('Time off', `<div id="toBody">
    <div class="tobal">${(t.pay !== 'salary' || t.clock) && (t.ot === 'bank' || bank.bal > 0) ? `<div><small>Banked hours</small><b>${h2(bank.bal)}</b>${bank.soon.length ? `<small class="warn">use some by ${esc(day(Math.min(...bank.soon.map(l => l.exp))))}</small>` : ''}</div>` : ''}
      ${v.per ? `<div><small>Vacation left ${esc(yearOf())}</small><b>${h2(v.left)} h</b><small>of ${h2(v.per)} h</small></div>` : `<div><small>Vacation taken ${esc(yearOf())}</small><b>${h2(v.used)} h</b></div>`}
      <div><small>Sick ${esc(yearOf())}</small><b>${v.sickPer ? h2(v.sickLeft) + ' h left' : h2(v.sick) + ' h'}</b>${v.sickPer ? `<small>of ${h2(v.sickPer)} h</small>` : ''}</div></div>
    <button class="btn primary full" type="button" id="toNew" style="margin:10px 0 6px">Ask for time off</button><p class="small muted" style="margin:0 0 6px">Ask at least ${esc(C.cfg.notice)} days ahead.</p>
    <div class="banner warn small" style="margin:6px 0 10px">Sick, can’t make your shift, or need time off sooner than ${esc(C.cfg.notice)} days? <b>Call Operations.</b> The office puts sick days on your timesheet after you talk to them.
      <a class="btn sm" style="margin-top:6px;display:inline-block" href="tel:${esc(String(C.cfg.callNum || '').replace(/[^0-9+]/g, ''))}">📞 Call ${esc(C.cfg.callNum || 'the office')}</a></div>
    <h4 style="margin:12px 0 4px">Coming up</h4>${up.map(card).join('') || '<p class="muted small">Nothing booked.</p>'}
    ${past.length ? `<h4 style="margin:12px 0 4px">Recent</h4>${past.map(card).join('')}` : ''}
    <p class="small muted">The office approves time off, and approved days go on your timesheet for you. Sick days and stat holidays are entered by the office.</p></div>`, [{ label: 'Close' }]);
  $('#toNew').onclick = () => askForm({});
  $$('[data-tocx]').forEach(b => twoTap(b, 'Tap again to cancel', () => CX.backend.update('leavereq/' + b.dataset.tocx, { status: 'cancelled', at2: Date.now() }).then(() => toast('Request cancelled')).catch(e => toast(errText(e), 'bad'))));
  // Seen: answered requests stop showing on the button once opened.
  C.lreq.filter(r => (r.status === 'approved' || r.status === 'denied') && !r.seen).forEach(r => CX.backend.update('leavereq/' + r.id, { seen: Date.now() }).catch(() => {}));
}
function askForm(pre) {
  const person = CX.person(), t = ptime(person), today = ymd(new Date()), bank = bankInfo(person, C.tsheets, C.cfg.anchor), v = vacInfo(person, C.leave);
  const soonest = ymd(addDays(new Date(), +C.cfg.notice || 0));
  const free = bankFree(person, C.tsheets, C.leave, C.cfg.anchor), reqId = CX.backend.newId();
  const kinds = Object.entries(ASK).filter(([k]) => CREW_ASK.includes(k) && (k !== 'banked' || t.ot === 'bank' || free > 0));
  const lab = (k, l) => k === 'banked' ? `Day off in lieu, from my bank (${h2(free)} h banked)` : k === 'vacation' && v.per ? `Vacation (${h2(v.left)} h left)` : l;
  crewDlg('Ask for time off', `<label class="f" for="aK">What for</label><select id="aK">${kinds.map(([k, l]) => `<option value="${k}" ${pre.kind === k ? 'selected' : ''}>${esc(lab(k, l))}</option>`).join('')}</select>
    ${free > 0 ? '<p class="small muted" style="margin:2px 0 0">You can take banked overtime as paid days off instead of vacation or unpaid time.</p>' : ''}
    <div class="two"><div><label class="f" for="aA">First day</label><input id="aA" type="date" min="${soonest}" value="${esc(pre.from || '')}"></div><div><label class="f" for="aB">Last day</label><input id="aB" type="date" min="${soonest}" value="${esc(pre.to || '')}"></div></div>
    <label class="f">How much of each day</label><div class="seg" id="aSeg"><button type="button" data-hh="8" aria-pressed="true">Full day (8 h)</button><button type="button" data-hh="4" aria-pressed="false">Half day (4 h)</button><button type="button" data-hh="" aria-pressed="false">Other</button></div>
    <input id="aH" type="number" step="0.25" min="0.25" max="12" value="8" hidden style="margin-top:6px" placeholder="Hours a day">
    <label class="chk" style="margin-top:8px"><input type="checkbox" id="aW" checked> Weekdays only</label>
    <label class="f" for="aN">Note for the office</label><textarea id="aN" rows="2" placeholder="e.g. Family trip to BC"></textarea>
    <div id="aSum" class="small" style="margin-top:8px"></div>`,
    [{ label: 'Back', run: () => timeOff() }, { label: 'Send to the office', cls: 'primary', run: async d => {
      const kind = $('#aK').value, from = $('#aA').value, to = $('#aB').value || from, hrs = +$('#aH').value, wk = $('#aW').checked;
      if (!from) return toast('Pick the first day', 'bad'); if (to < from) return toast('The last day is before the first day', 'bad');
      if (!(hrs > 0)) return toast('Enter the hours for each day', 'bad');
      const days = reqDays(from, to, wk); if (!days.length) return toast('No work days in those dates', 'bad'); if (days.length > 31) return toast('Ask for at most 31 days at a time', 'bad');
      if (from < soonest) return toast(`Time off needs ${C.cfg.notice} days’ notice. For anything sooner, call Operations.`, 'bad');
      const id = reqId, data = { personId: CX.me(), kind, from, to, wk, days, hrs, note: $('#aN').value.trim(), status: 'pending', at: Date.now() };   // same id if they tap Send again
      try { await CX.backend.set('leavereq/' + id, data); C.lreq = [...C.lreq.filter(r => r.id !== id), { id, ...data }]; toast('Sent to the office'); timeOff(); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  const sum = () => {
    const kind = $('#aK').value, from = $('#aA').value, to = $('#aB').value || from, hrs = +$('#aH').value || 0;
    if (!from) { $('#aSum').innerHTML = ''; return; }
    const days = to >= from ? reqDays(from, to, $('#aW').checked) : [], tot = days.length * hrs, warn = [];
    if (kind === 'vacation' && v.per && tot > v.left) warn.push(`That’s more than your ${h2(v.left)} h of vacation left this year.`);
    if (kind === 'banked' && tot > free) warn.push(`You have ${h2(free)} banked hours free to use.`);
    if (kind !== 'banked' && free >= tot && tot > 0) warn.push(`You have ${h2(free)} banked hours: you could take this from your bank instead.`);
    if (from < soonest) warn.push(`Time off needs ${C.cfg.notice} days’ notice (first day ${dLabel(soonest)} or later). For anything sooner, call Operations.`);
    $('#aSum').innerHTML = `<b>${days.length} day${days.length === 1 ? '' : 's'} · ${h2(tot)} h</b>${warn.map(w => `<div class="banner warn small" style="margin:6px 0 0">${esc(w)}</div>`).join('')}`;
  };
  $$('#aSeg button').forEach(b => b.onclick = () => { $$('#aSeg button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#aH').hidden = b.dataset.hh !== ''; if (b.dataset.hh) $('#aH').value = b.dataset.hh; sum(); });
  ['#aK', '#aA', '#aB', '#aH', '#aW'].forEach(s2 => { $(s2).oninput = $(s2).onchange = () => { if (s2 === '#aA' && (!$('#aB').value || $('#aB').value < $('#aA').value)) $('#aB').value = $('#aA').value; sum(); }; });
  sum();
}

/* =====================================================================================
   OFFICE APP: Time tab
   ===================================================================================== */
const T = { pp: {}, faces: [], devs: [], sf: {}, H: null, lreq: [], yleave: [], rates: {}, det: {}, punches: [], open: [], leave: [], tsheets: [], shifts: [], cfg: timeCfg(null), raw: null, P: null, w: [], sheet: null };
let OX = null;
export function initTime(ctx) {
  OX = ctx; const be = ctx.backend, fail = e => toast(errText(e), 'bad');
  ctx.unsubs.push(be.watch('meta/time', d => { T.raw = d; T.cfg = timeCfg(d); if (!T.P) setPeriod(periodOf(Date.now(), T.cfg.anchor)); redraw(); }, () => { if (!T.P) setPeriod(periodOf(Date.now(), T.cfg.anchor)); }));
  ctx.unsubs.push(be.watchList('punches', [['status', '==', 'open']], ps => { T.open = ps; redraw(); }, fail));
  // The last 16 days whatever pay period is showing, so a clock-out waiting for the office from the end of last period still shows.
  ctx.unsubs.push(be.watchList('punches', [['inMs', '>=', Date.now() - 16 * DAY]], ps => { T.recent = ps; redraw(); }, fail));
  ctx.unsubs.push(be.watchList('tsheets', [], ts => { T.tsheets = ts; redraw(); }, fail));
  // Wage rates live apart from people records (crews can read people; only the office reads pay rates).
  ctx.unsubs.push(be.watchList('payrates', [], rs => { T.rates = Object.fromEntries(rs.map(r => [r.id, r])); }, () => {}));
  ctx.unsubs.push(be.watchList('shifts', [['startMs', '>=', Date.now() - 14 * DAY]], ss => { T.shifts = ss.sort((a, b) => a.startMs - b.startMs); redraw(); }, fail));
  // Time-off requests from crews, and this year's leave (for vacation balances and who's off).
  ctx.unsubs.push(be.watchList('leavereq', [], rs => { T.lreq = rs; redraw(); }, () => {}));
  ctx.unsubs.push(be.watchList('devices', [], ds => { T.devs = ds; redraw(); }, () => {}));
  ctx.unsubs.push(be.watchList('faces', [], fs => { T.faces = fs; redraw(); }, () => {}));
  ctx.unsubs.push(be.watch('meta/payperiods', d => { T.pp = d || {}; redraw(); }, () => {}));
  ctx.unsubs.push(be.watchList('leave', [['day', '>=', new Date().getFullYear() + '-01-01']], ls => { T.yleave = ls; redraw(); }, () => {}));
  ctx.unsubs.push(() => T.w.forEach(u => u()));
}
function setPeriod(P) {
  T.P = P; T.w.forEach(u => { try { u(); } catch (e) {} }); T.w = []; T.punches = []; T.leave = [];
  const be = OX.backend, fail = e => toast(errText(e), 'bad');
  T.w.push(be.watchList('punches', [['inMs', '>=', P.a], ['inMs', '<', P.b]], ps => { T.punches = ps; redraw(); }, fail));
  T.w.push(be.watchList('leave', [['day', '>=', P.days[0]], ['day', '<=', P.days[13]]], ls => { T.leave = ls; redraw(); }, fail));
  // Stat holiday in this pay period: load the year of clock-ins before it (to see who qualifies) and the 4 weeks of leave before it.
  // A year of clock-ins is big: it only loads when someone opens Time Clock or a timesheet (not on every HL Office page load).
  T.H = null; T.Hkey = null;
}
function needStat() {
  const P = T.P; if (!P || T.H || T.Hkey === P.key) return; const hol = holidaysIn(P); if (!hol.length) return;
  const be = OX.backend, h0 = atMid(hol[0].k).getTime(), key = P.key; T.Hkey = key;
  Promise.all([be.list('punches', [['inMs', '>=', h0 - 366 * DAY], ['inMs', '<', P.b]]), be.list('leave', [['day', '>=', ymd(new Date(h0 - 29 * DAY))], ['day', '<=', P.days[13]]])])
    .then(([punches, leave]) => { if (T.P && T.P.key === key) { T.H = { punches, leave }; redraw(); } }).catch(e => { T.Hkey = null; toast(errText(e), 'bad'); });
}
function redraw() {
  if (!OX) return; if (String(OX.tab()).startsWith('time')) OX.draw();
  const ae = document.activeElement, typing = ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName) && $('#dlg').contains(ae) && ae.value;
  if (T.sheet && $('#dlg').open && $('#tsBody') && !typing) openSheet(T.sheet, true);
}
const people = () => OX.people().filter(p => p.active !== false);
const admins = () => people().filter(p => p.role === 'admin');
const pn = id => OX.pname(id);
const canOps = () => T.cfg.opsBy.includes(OX.me());
const canFin = () => !T.cfg.finBy.length || T.cfg.finBy.includes(OX.me());
const tsOf = (pid, P = T.P) => T.tsheets.find(x => x.personId === pid && x.period === P.key) || null;
const tsId = (pid, P = T.P) => `${P.key}_${pid}`;
// Closed pay periods (meta/payperiods.closed[periodKey]): nothing in them can be added or changed until someone allowed reopens it.
const closedOf = key => (T.pp.closed || {})[key] || null;
const canReopen = () => (T.cfg.reopenBy || []).length ? T.cfg.reopenBy.includes(OX.me()) : !!(OX.owner && OX.owner());
const locked = (pid, ms) => { const P = periodOf(ms, T.cfg.anchor), t = T.tsheets.find(x => x.personId === pid && x.period === P.key); return !!(t && t.fin) || !!closedOf(P.key); };
const sheetOf = p => calcSheet(p, T.P, T.punches, T.leave, tsOf(p.id), T.H ? { punches: T.H.punches.filter(x => x.inMs < T.P.a).concat(T.punches), leave: T.H.leave } : null, T.yleave);
function statusTxt(ts) {
  if (ts && ts.fin) return `<span class="tag green">✓ Approved</span> <span class="small muted">${esc(pn(ts.fin.by).split(' ')[0])}${T.cfg.opsBy.length && !ts.ops ? ' (without Ops)' : ''}</span>`;
  if (ts && ts.ops) return `<span class="tag blue">Ops ✓</span> <span class="small muted">waiting on final</span>`;
  return `<span class="muted small">${T.cfg.opsBy.length ? 'Waiting on Ops' : 'Not approved'}</span>`;
}
// Hours so far this pay period, counting anyone still on the clock up to now. Orange from warnHrs, red over maxHrs.
const liveHrs = (x, P = T.P, s = null) => (s || sheetOf(x).s).worked + T.punches.concat(T.open).filter((v, i, a) => a.findIndex(y => y.id === v.id) === i)
  .filter(o => o.personId === x.id && o.status === 'open' && !pending(o) && o.inMs >= P.a && o.inMs < P.b).reduce((t, o) => t + Math.max(0, (Date.now() - payIn(o)) / HR), 0);
const lvl = h => h > T.cfg.maxHrs ? 'red' : h >= T.cfg.warnHrs ? 'amber' : '';
const hrsTag = h => `<span class="tag ${lvl(h) || 'grey'}" title="${esc(lvl(h) === 'red' ? `Over ${T.cfg.maxHrs} hrs this pay period` : lvl(h) ? `Close to ${T.cfg.maxHrs} hrs this pay period` : 'Hours this pay period')}">${h2(h)} h</span>`;
// Hours today for someone on the clock now: orange from dayWarn (7), red at 8 (daily overtime has started).
function todayTag(pid) {
  const k = dayKey(Date.now()), h = T.punches.concat(T.open).filter((v, i, a) => a.findIndex(y => y.id === v.id) === i)
    .filter(p => p.personId === pid && p.status !== 'deleted' && dayKey(p.inMs) === k && (counted(p) || p.status === 'open'))
    .reduce((a, p) => a + (p.status === 'open' ? (Date.now() - payIn(p)) / HR : hoursOf(p)), 0);
  return `<span class="tag ${h >= 8 ? 'red' : h >= T.cfg.dayWarn ? 'amber' : 'grey'}" title="On the clock now">on now · ${h2(h)} h today${h >= 8 ? ' (OT)' : ''}</span>`;
}
// Who to call in: how many more hours each person can work before it costs more overtime.
// With "over 8 a day or over 88 a pay period, whichever is more", overtime already earned on long days
// pushes the 88 line out: room = 88 + daily OT so far − hours worked (or 44 a week with the weekly rule),
// and never more than 8 h a day for the days left.
function roomOf(x) {
  const s = sheetOf(x).s, t = ptime(x), cur = T.P.key === periodOf(Date.now(), T.cfg.anchor).key, today = dayKey(Date.now());
  const noOT = t.ot === 'none' || (t.pay === 'salary' && !t.clock);
  const all = T.punches.concat(T.open).filter((v, i, a) => a.findIndex(y => y.id === v.id) === i);
  const open = cur ? all.filter(o => o.personId === x.id && o.status === 'open' && !pending(o) && o.inMs >= T.P.a && o.inMs < T.P.b) : [];
  const onNow = open.length > 0, live = open.reduce((a, o) => a + Math.max(0, (Date.now() - payIn(o)) / HR), 0);
  const dayH = k => (T.P.days.includes(k) ? all.filter(p => p.personId === x.id && p.status !== 'deleted' && dayKey(p.inMs) === k && counted(p)).reduce((a, p) => a + hoursOf(p), 0) : 0);
  const todayH = cur ? dayH(today) + live : 0;
  const hrsOn = k => k === today && cur ? todayH : dayH(k);
  const iT = T.P.days.indexOf(today), w = OTR.rule === 'week44' ? (iT >= 7 ? 1 : 0) : null;
  const span = w == null ? T.P.days : T.P.days.slice(w * 7, w * 7 + 7);
  const worked = span.reduce((a, k) => a + hrsOn(k), 0), dOT = span.reduce((a, k) => a + Math.max(0, hrsOn(k) - 8), 0);
  const cap = w == null ? 88 : 44, otNow = noOT ? 0 : Math.max(dOT, worked - cap);
  const left = cur ? span.filter(k => k > today).length : 0, maxLeft = (cur ? Math.max(0, 8 - todayH) : 0) + left * 8;
  const room = noOT ? null : Math.max(0, Math.min(cap + dOT - worked, maxLeft));
  const off = cur && T.yleave.concat(T.leave).some(l => l.personId === x.id && l.day === today);
  const st = noOT ? 'free' : room <= 0.01 ? 'red' : room < 16 ? 'amber' : 'green';
  return { x, worked, otNow, room, todayH, onNow, off, st, noOT, cap, wk: w, periodOT: s.ot, cur };
}
function hoursCard(hourly) {
  const rows = hourly.map(roomOf).sort((a, b) => (b.noOT ? 999 : b.room) - (a.noOT ? 999 : a.room) || a.worked - b.worked);
  const cur = T.P.key === periodOf(Date.now(), T.cfg.anchor).key, wk = rows.length && rows[0].wk != null;
  const best = rows.filter(r => !r.noOT && r.room > 0.01 && !r.onNow && !r.off && r.todayH < T.cfg.dayWarn).slice(0, 4);
  const mx = Math.max(1, ...rows.map(r => r.worked + (r.room || 0)));
  const ST = { green: ['green', '🟢 Plenty of room'], amber: ['amber', '🟡 Some room'], red: ['red', '🔴 Any more is OT'], free: ['grey', 'No OT'] };
  const todayTxt = r => !r.cur ? '' : r.onNow ? `<span class="tag ${r.todayH >= 8 ? 'red' : r.todayH >= T.cfg.dayWarn ? 'amber' : 'grey'}">on now · ${h2(r.todayH)} h today${r.noOT ? '' : r.todayH >= 8 ? ' (OT)' : `, ${h2(8 - r.todayH)} h to OT`}</span>` : r.off ? '<span class="tag blue">off today</span>' : r.todayH ? `<span class="small muted">${h2(r.todayH)} h today</span>` : '';
  return `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><h3 style="margin:0">Who to call in</h3>
      <span class="small muted">Room = hours they can still work at regular pay ${wk ? 'this week (44 h rule)' : 'this pay period'}, at up to 8 h a day. Most room first.</span></div>
    ${cur ? `<div class="callin small">${best.length ? `<b>Best to call in:</b> ${best.map(r => `${esc(r.x.name)} <span class="muted">(${h2(r.room)} h room)</span>`).join(' · ')}` : '<b>Nobody has room right now</b> without overtime (skipping anyone on the clock, off today or past ' + T.cfg.dayWarn + ' h today).'}</div>` : ''}
    <div class="callrows">${rows.map(r => { const reg = Math.max(0, r.worked - r.otNow); return `<div class="callrow ${ST[r.st][0]}">
      <div class="cn"><b>${esc(r.x.name)}</b> ${todayTxt(r)}</div>
      <i title="${esc(`${h2(reg)} h regular, ${h2(r.otNow)} h overtime${r.noOT ? '' : `, ${h2(r.room)} h room before more overtime`}`)}"><b style="width:${reg / mx * 100}%"></b><u style="left:${reg / mx * 100}%;width:${r.otNow / mx * 100}%"></u>${r.noOT ? '' : `<s style="left:${r.worked / mx * 100}%;width:${r.room / mx * 100}%"></s><em style="left:${(r.worked + r.room) / mx * 100}%"></em>`}</i>
      <div class="cs"><span><small>Worked</small><b>${h2(r.worked)}</b></span><span><small>OT so far</small><b${r.otNow ? ' style="color:#b8323a"' : ''}>${r.noOT ? '–' : h2(r.otNow)}</b></span><span><small>Room</small><b>${r.noOT ? '–' : h2(r.room)}</b></span></div>
      <span class="tag ${ST[r.st][0]} cst">${ST[r.st][1]}</span></div>`; }).join('') || '<p class="muted small">Nobody on the time clock.</p>'}</div>
    <p class="small muted" style="margin:6px 0 0"><span class="gkey reg"></span> regular · <span class="gkey ot"></span> overtime so far · <span class="gkey room"></span> room before more overtime. Overtime already earned on long days doesn’t mean every extra hour is overtime: it moves the ${wk ? 44 : 88} h line out.</p></div>`;
}
/* Ask the person about a punch (e.g. "What time did you actually clock out?"). It goes to their Messages as an important message;
   their answer shows right here under the punch, and in Messages. */
const askBtn = r => `<button class="btn sm" data-tcask="${r.id}" type="button">💬 Ask ${esc(pn(r.personId).split(' ')[0])}</button>`;
function askHTML(r) {
  const th = askThread({ kind: 'punch', id: r.id }); if (!th.length) return '';
  return th.map(({ m, reps }) => `<div class="tcask"><div class="small"><b>💬 ${esc(pn(m.by).split(' ')[0])} asked</b> ${esc(day(m.at))} ${esc(t12(m.at))}: “${esc(m.body)}”</div>
    ${reps.map(x => `<div class="small" style="margin-top:2px"><b>${esc(pn(x.by).split(' ')[0])}:</b> “${esc(x.text)}” <span class="muted">${esc(day(x.at))} ${esc(t12(x.at))}</span></div>`).join('') || '<div class="small muted">No answer yet.</div>'}
    <button class="link small" data-tcmsg="${m.id}" type="button">Open the conversation</button></div>`).join('');
}
function askAboutPunch(r) {
  if (!r) return; const who = pn(r.personId), first = who.split(' ')[0];
  const sug = r.outMs ? `Hi ${first}, what time did you actually clock out on ${day(r.outMs)}?` : `Hi ${first}, you clocked in ${day(r.inMs)} at ${t12(r.inMs)} and didn’t clock out. What time did you finish?`;
  OX.dialog(`Ask ${who}`, `<p class="small muted" style="margin-top:0">Goes to ${esc(first)}’s Messages as an important message. Their answer shows here under the clock-in, so you can fix the time.</p>
    <label class="f" for="tqB">Question</label><textarea id="tqB" rows="3">${esc(sug)}</textarea>`, [{ label: 'Cancel' }, { label: 'Send', cls: 'primary', run: async d => {
      const body = $('#tqB').value.trim(); if (!body) return toast('Type the question', 'bad');
      try { await askPerson(r.personId, `Your time clock: ${day(r.inMs)}`, body, { kind: 'punch', id: r.id }); toast('Sent to ' + first); d.close(); OX.draw && OX.draw(); } catch (e) { toast(errText(e), 'bad'); } } }]);
}
const openQ = ts => { const n = (ts && ts.notes) || []; const last = n[n.length - 1]; return !!(last && last.to === 'ops'); };

// Time clock pages (the office app shows these as tabs across the top). 'dash' is the default.
export const TIME_VIEWS = [['dash', 'Dashboard'], ['sheets', 'Timesheets'], ['off', 'Time off'], ['paycal', 'Pay calendar'], ['watch', 'Clock watch'], ['sched', 'Schedules & people'], ['checks', 'Clock-in checks'], ['settings', 'Settings']];
// Today: each person's shifts over the last 24 hours as bars (snow shifts run overnight), now at the right edge.
function todayCard() {
  const end = Date.now(), start = end - 24 * HR, all = T.punches.concat(T.open).filter((v, i, a) => a.findIndex(y => y.id === v.id) === i)
    .filter(p => p.status !== 'deleted' && (p.outMs || end) > start && payIn(p) < end);
  const by = {}; all.forEach(p => { (by[p.personId] = by[p.personId] || []).push(p); });
  const rows = Object.entries(by).sort((a, b) => Math.min(...a[1].map(payIn)) - Math.min(...b[1].map(payIn)));
  const pct = ms => Math.max(0, Math.min(100, (ms - start) / (end - start) * 100));
  const ticks = []; { const t0 = new Date(start); t0.setMinutes(0, 0, 0); for (let t = t0.getTime() + HR; t < end; t += HR) if (new Date(t).getHours() % 3 === 0) ticks.push(t); }
  return `<div class="card"><h3 style="margin-top:0">Last 24 hours</h3>${rows.length ? `<div class="gantt">
    <div class="gx">${ticks.map(t => `<span style="left:${pct(t)}%">${esc(new Date(t).toLocaleTimeString([], { hour: 'numeric' }).replace(':00', ''))}</span>`).join('')}<span class="gnow" style="left:100%">now</span></div>
    ${rows.map(([pid, ps]) => { const hrs = ps.reduce((a, p) => a + (Math.min(p.outMs || end, end) - Math.max(payIn(p), start)) / HR, 0); return `<div class="grow"><div class="gname">${esc(pn(pid))}<span class="small muted"> ${h2(hrs)} h</span></div><div class="gbar">${ticks.map(t => `<i style="left:${pct(t)}%"></i>`).join('')}
      ${ps.map(p => { const a = pct(payIn(p)), b = pct(p.outMs || end), h = ((p.outMs || end) - payIn(p)) / HR; return `<button type="button" class="gseg ${p.status === 'open' ? 'on' : ''} ${h >= 8 ? 'ot' : h >= T.cfg.dayWarn ? 'near' : ''}" data-onp="${p.id}" style="left:${a}%;width:${Math.max(0.6, b - a)}%" title="${esc(`${pn(pid)}: ${t12(payIn(p))} – ${p.outMs ? t12(p.outMs) : 'now'} (${h2(h)} h). Click to change.`)}"></button>`; }).join('')}</div></div>`; }).join('')}</div>
    <p class="small muted" style="margin:6px 0 0"><span class="gkey on"></span> on the clock now · <span class="gkey near"></span> ${T.cfg.dayWarn}+ h shift · <span class="gkey ot"></span> 8+ h (overtime). Click a bar to change it.</p>` : '<p class="muted small" style="margin:0">Nobody has worked in the last 24 hours.</p>'}</div>`;
}
export function timeTab(p, view = 'dash') {
  if (!T.P) { p.innerHTML = '<p class="muted">Loading…</p>'; return; }
  needStat();
  const P = T.P, cur = periodOf(Date.now(), T.cfg.anchor), hol = holidaysIn(P);
  const clocks = x => ptime(x).pay !== 'salary' || !!ptime(x).clock;   // hourly, or salaried who use the time clock
  const ppl = people(), hourly = ppl.filter(clocks);
  const sheets = ppl.map(x => ({ x, ...sheetOf(x), ts: tsOf(x.id) })).filter(r => clocks(r.x) || r.leave.length || r.ts || r.mine.length);
  // Clock-ins or outs with no GPS in the last 30 days, per person, so the office can see who keeps doing it.
  const noGps = id => T.punches.concat(T.open).filter((v, i, a) => a.findIndex(y => y.id === v.id) === i).filter(p => p.personId === id && p.inMs > Date.now() - 30 * DAY && p.status !== 'deleted' && (!p.inGeo || (p.outMs && !p.outGeo))).length;
  const gpsTag = id => { const k = noGps(id); return k >= 2 ? ` <span class="tag ${k >= 3 ? 'red' : 'amber'}">${k} times with no GPS in 30 days</span>` : ''; };
  const reqs = T.punches.concat(T.open).filter((v, i, a) => a.findIndex(y => y.id === v.id) === i).filter(p => p.req && p.req.ok == null && p.status !== 'deleted');
  const outs = T.punches.concat(T.recent || []).filter((v, i, a) => a.findIndex(y => y.id === v.id) === i).filter(outPending);
  const stale = T.open.filter(o => Date.now() - o.inMs > 14 * HR);
  const qs = sheets.filter(r => openQ(r.ts));
  const onNow = T.open.filter(o => Date.now() - o.inMs <= 14 * HR).sort((a, b) => a.inMs - b.inMs);
  const need = [
    ...T.faces.filter(f => f.desc && !f.checked).map(f => `<li>${f.punchId ? `<img class="sfth" data-sf="${f.punchId}" alt="Face reference photo">` : ''}🙂 <b>${esc(pn(f.id))}</b> set up face check ${esc(day(f.at))} ${esc(t12(f.at))}. Is this really them?
      <div class="row" style="gap:6px;margin-top:4px"><button class="btn sm primary" data-fc="ok" data-id="${f.id}" type="button">Yes, that’s them</button><button class="btn sm danger" data-fc="no" data-id="${f.id}" type="button">Wrong person (start over)</button></div></li>`),
    ...T.devs.filter(d => d.ask && !myPhones(d).includes(d.ask.id)).map(d => `<li>📱 <b>${esc(pn(d.id))}</b> tried to clock in on a different phone or browser (${esc(d.ask.label || 'unknown')}, ${esc(day(d.ask.at))} ${esc(t12(d.ask.at))}). Their phone: ${esc(d.label || 'unknown')}, since ${esc(day(d.at))}.
      <div class="small muted">New phone → <b>Make this their phone</b>. Same phone, but the home-screen app and the browser (they count as two) → <b>Same phone, keep both</b>. Otherwise → Not OK.</div>
      <div class="row" style="gap:6px;margin-top:4px;flex-wrap:wrap"><button class="btn sm primary" data-dv="ok" data-id="${d.id}" type="button">Make this their phone</button><button class="btn sm" data-dv="both" data-id="${d.id}" type="button">Same phone, keep both</button><button class="btn sm danger" data-dv="no" data-id="${d.id}" type="button">Not OK (keep their phone)</button></div></li>`),
    ...reqs.map(r => `<li>${r.selfie ? `<img class="sfth" data-sf="${r.id}" alt="Selfie" title="Selfie at clock-in">` : ''}<b>${esc(pn(r.personId))}</b> clocked in ${esc(day(r.inMs))} ${esc(t12(r.inMs))}: ${esc((r.req.why || []).map(w => WHY[w] || w).join(', '))}${(r.req.why || []).includes('nogps') ? gpsTag(r.personId) : ''}${r.inM != null && (r.req.why || []).includes('far') ? ` (${esc(far(r.inM))} from ${r.inAt ? esc(r.inAt) : 'the nearest shop or site'})` : ''}. <i>“${esc(r.req.note || '')}”</i>
      <div class="row" style="gap:6px;margin-top:4px"><button class="btn sm primary" data-rq="ok" data-id="${r.id}" type="button">OK as clocked</button>${r.req.why.includes('early') && r.reqStart ? `<button class="btn sm" data-rq="start" data-id="${r.id}" type="button">OK from start time ${esc(t12(r.reqStart))}</button>` : ''}${askBtn(r)}<button class="btn sm" data-rq="edit" data-id="${r.id}" type="button">Change times</button><button class="btn sm danger" data-rq="no" data-id="${r.id}" type="button">Not OK</button></div></li>`),
    ...T.lreq.filter(r => r.status === 'pending').sort((a, b) => a.from.localeCompare(b.from)).map(reqLine),
    ...outs.filter(r => (r.outReq.why || []).includes('forgot')).map(r => `<li>⏱ <b>${esc(pn(r.personId))}</b> forgot to clock out. Clocked in ${esc(day(r.inMs))} ${esc(t12(r.inMs))}; says they finished <b>${esc(day(r.outReq.finish))} ${esc(t12(r.outReq.finish))}</b> (${h2(Math.max(0, (r.outReq.finish - payIn(r)) / HR))} h). <i>“${esc(r.outReq.note || '')}”</i>
      <div class="row" style="gap:6px;margin-top:4px"><button class="btn sm primary" data-rq="fin" data-id="${r.id}" type="button">OK: out at ${esc(t12(r.outReq.finish))}</button>${askBtn(r)}<button class="btn sm" data-rq="edit" data-id="${r.id}" type="button">Change clock-out time</button></div>${askHTML(r)}</li>`),
    ...outs.filter(r => !(r.outReq.why || []).includes('forgot')).map(r => `<li><b>${esc(pn(r.personId))}</b> clocked out ${esc(day(r.outMs))} ${esc(t12(r.outMs))} ${r.outReq.why.includes('outnogps') ? 'with no GPS location' + gpsTag(r.personId) : `${esc(far(r.outReq.m || r.outM || 0))} from the nearest shop or job site${r.outReq.near ? ' (' + esc(r.outReq.near) + ')' : ''}`} (${h2(hoursOf(r))} h shift). <i>“${esc(r.outReq.note || '')}”</i>
      <div class="row" style="gap:6px;margin-top:4px"><button class="btn sm primary" data-rq="ook" data-id="${r.id}" type="button">OK as clocked</button>${askBtn(r)}<button class="btn sm" data-rq="edit" data-id="${r.id}" type="button">Change clock-out time</button></div>${askHTML(r)}</li>`),
    ...stale.map(o => `<li><b>${esc(pn(o.personId))}</b> clocked in ${esc(day(o.inMs))} ${esc(t12(o.inMs))} and never clocked out. ${askBtn(o)}<button class="btn sm" data-rq="edit" data-id="${o.id}" type="button">Set clock-out</button>${askHTML(o)}</li>`),
    ...(canOps() ? qs.map(r => `<li>Question about <b>${esc(r.x.name)}</b>’s timesheet: <i>“${esc(r.ts.notes[r.ts.notes.length - 1].text)}”</i> <button class="btn sm" data-sheet="${r.x.id}" type="button">Open</button></li>`) : [])
  ];
  const closed = closedOf(P.key), unapproved = closed ? [] : sheets.filter(r => !(r.ts && r.ts.fin) && (r.s.worked || r.s.paid || r.mine.length));
  const H_HEAD = `<div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">Timeclock Dashboard</h2>
      <div class="row" style="gap:6px"><button class="btn sm" id="tpP" type="button">‹ Earlier</button><b>${esc(periodTxt(P))}</b><button class="btn sm" id="tpN" type="button">Later ›</button>${P.key !== cur.key ? '<button class="btn sm" id="tpC" type="button">This pay period</button>' : ''}</div></div>
    <p class="muted small">Biweekly pay period. Paid from clock-in to clock-out (travel and breaks included). Overtime: hours ${otTxt()}, whichever gives more; weeks start ${esc(WD[new Date(P.a).getDay()])}.${hol.length ? ` <b>Stat holidays:</b> ${hol.map(h => esc(h.name + ' ' + dLabel(h.k))).join(', ')}.` : ''}</p>
`;
  const H_NEED = `    ${need.length ? `<div class="card" style="border-left:4px solid #c96a12"><h3 style="margin-top:0">Needs a look (${need.length})</h3><ul class="tclist">${need.join('')}</ul></div>` : ''}
`;
  // Recently handled: what the office OK'd (or didn't) in the last 14 days, so a message that's gone from "Needs a look" can still be read.
  const since = Date.now() - 14 * DAY, who = id => esc(pn(id || '').split(' ')[0] || '?'), when = ms => `${esc(day(ms))} ${esc(t12(ms))}`;
  const done = [
    ...T.devs.flatMap(d => (d.log || []).filter(e => e.at >= since).map(e => ({ at: e.at, h: `📱 <b>${esc(pn(d.id))}</b> clocked in on a different phone or browser (${esc(e.label || 'unknown')}${e.askAt ? ', ' + when(e.askAt) : ''})${e.from ? `. Their phone was ${esc(e.from)}` : ''}. <b>${esc({ ok: 'Made it their phone', both: 'Same phone, kept both', no: 'Not OK, kept their phone' }[e.kind] || e.kind)}</b> by ${who(e.by)}` }))),
    ...T.devs.filter(d => !(d.log || []).length && d.okAt && d.okAt >= since).map(d => ({ at: d.okAt, h: `📱 <b>${esc(pn(d.id))}</b>: a second phone or browser was OK’d (same phone, kept both) by ${who(d.okBy)}` })),
    ...T.devs.filter(d => !(d.log || []).length && d.by && d.prev && d.at >= since).map(d => ({ at: d.at, h: `📱 <b>${esc(pn(d.id))}</b>: ${esc(d.label || 'a new phone')} made their phone (was ${esc(d.prev.label || 'unknown')}) by ${who(d.by)}` })),
    ...T.faces.filter(f => f.checked && f.checkedAt >= since).map(f => ({ at: f.checkedAt, h: `🙂 <b>${esc(pn(f.id))}</b>’s face check reference: <b>Yes, that’s them</b> by ${who(f.checkedBy)}` })),
    ...T.punches.concat(T.recent || []).filter((v, i, a) => a.findIndex(y => y.id === v.id) === i).flatMap(r => [
      r.req && r.req.ok != null && (r.req.at || r.inMs) >= since ? { at: r.req.at || r.inMs, h: `<b>${esc(pn(r.personId))}</b> clocked in ${when(r.inMs)}: ${esc((r.req.why || []).map(w => WHY[w] || w).join(', '))}${r.req.note ? ` <i>“${esc(r.req.note)}”</i>` : ''}. <b>${r.req.ok ? 'OK’d' : 'Not OK’d'}</b> by ${who(r.req.by)}` } : null,
      r.outReq && r.outReq.ok != null && (r.outReq.at || r.outMs || 0) >= since ? { at: r.outReq.at || r.outMs, h: `<b>${esc(pn(r.personId))}</b> ${(r.outReq.why || []).includes('forgot') ? `forgot to clock out (said they finished ${when(r.outReq.finish)})` : `clocked out ${when(r.outMs)}: ${esc((r.outReq.why || []).map(w => WHY[w] || w).join(', '))}`}${r.outReq.note ? ` <i>“${esc(r.outReq.note)}”</i>` : ''}. <b>${r.outReq.ok ? 'OK’d' : 'Not OK’d'}</b> by ${who(r.outReq.by)}` } : null]).filter(Boolean),
    ...T.lreq.filter(r => r.status !== 'pending' && (r.at2 || 0) >= since).map(r => ({ at: r.at2, h: `🌴 <b>${esc(pn(r.personId))}</b> asked for ${esc(ASK[r.kind] || r.kind)} ${esc(r.from)}${r.to && r.to !== r.from ? ' to ' + esc(r.to) : ''}. <b>${r.status === 'approved' ? 'Approved' : 'Not approved'}</b> by ${who(r.by)}` }))
  ].sort((a, b) => b.at - a.at);
  const H_DONE = done.length ? `    <details class="card"><summary><b>Recently handled (${done.length})</b> <span class="small muted">what was OK’d in the last 14 days</span></summary><ul class="tclist" style="margin-top:8px">${done.slice(0, 80).map(x => `<li><span class="small muted">${esc(day(x.at))} ${esc(t12(x.at))}</span> · ${x.h}</li>`).join('')}</ul></details>
` : '';
  const H_ON = `    <div class="card"><h3 style="margin-top:0">On the clock now (${onNow.length})</h3>${onNow.length ? `<div class="row" style="gap:8px;flex-wrap:wrap">${onNow.map(o => { const px = OX.people().find(y => y.id === o.personId), h = px ? liveHrs(px, cur) : 0; return `<button type="button" class="tag flagbtn ${lvl(h) || (pending(o) ? 'amber' : 'green')}" data-onp="${o.id}" title="Change times or clock them out">${esc(pn(o.personId))} · since ${esc(t12(o.inMs))}${o.inAt ? ' · ' + esc(o.inAt) : ''} · ${h2(h)} h this period ✏️</button>`; }).join('')}</div><p class="small muted" style="margin:6px 0 0">Click someone to change their clock-in or clock them out (e.g. they forgot).</p>` : '<p class="muted small" style="margin:0">Nobody right now.</p>'}</div>
`;
  // Timesheets: one row per person with only what's not zero, filters, progress, and one Export menu.
  const stOf = r => r.ts && r.ts.fin ? 'appr' : (r.flags.length || r.mine.some(pending) || r.mine.some(q => q.status === 'open') || openQ(r.ts)) ? 'need' : (r.s.paid || r.s.worked || r.s.unpaid) ? 'ready' : 'none';
  const ST = { appr: ['green', '✓ Approved'], need: ['amber', 'Needs a look'], ready: ['blue', 'Ready to approve'], none: ['grey', 'No hours'] };
  const withSt = sheets.map(r => ({ ...r, st: stOf(r) })), nAppr = withSt.filter(r => r.st === 'appr').length, nAll = withSt.filter(r => r.st !== 'none').length;
  const F = T.tsFilter || 'all', Q = (T.tsQ || '').toLowerCase();
  const shown = withSt.filter(r => (F === 'all' || r.st === F) && (!Q || r.x.name.toLowerCase().includes(Q)));
  T.order = shown.map(r => r.x.id);
  const chip = (v, l, c = '') => v ? `<span class="hchip ${c}">${l} <b>${h2(v)}</b></span>` : '';
  const H_SHEETS = `<div class="tsbar">
      <div class="row" style="gap:6px;align-items:center"><button class="btn sm" id="tpP" type="button">‹ Earlier</button><b>${esc(periodTxt(P))}</b><button class="btn sm" id="tpN" type="button">Later ›</button>${P.key !== cur.key ? '<button class="btn sm" id="tpC" type="button">This pay period</button>' : ''}</div>
      <div class="tsprog"><div class="small"><b>${nAppr} of ${nAll}</b> approved${closed ? ' · 🔒 closed' : ''}</div><div class="pbar"><i style="width:${nAll ? nAppr / nAll * 100 : 0}%"></i></div></div>
      <div class="row" style="gap:6px">${canFin() && !closed ? `<button class="btn primary sm" id="tFinAll" type="button" ${unapproved.length ? '' : 'disabled'}>Approve all (${unapproved.length})</button>` : ''}${!closed && canFin() ? `<button class="btn sm" id="tClose" type="button" title="${unapproved.length ? 'Approve every timesheet first' : 'Lock this pay period'}" ${unapproved.length || P.b > Date.now() ? 'disabled' : ''}>🔒 Close pay period</button>` : ''}
        <details class="xmenu"><summary class="btn sm">Export / Print ▾</summary><div><button type="button" id="tIif">QuickBooks Desktop file (IIF)</button><button type="button" id="tCsv">Summary spreadsheet (CSV)</button><button type="button" id="tSum">Print payroll summary</button><button type="button" id="tPrint">Print individual timesheets</button></div></details></div></div>
    ${closed ? `<div class="banner small">🔒 <b>This pay period is closed</b> (${esc(pn(closed.by))}, ${esc(day(closed.at))}). Nothing in it can be changed.${canReopen() ? ' <button class="btn sm" id="tReopen" type="button">Reopen pay period</button>' : ` Only ${esc(((T.cfg.reopenBy || []).length ? T.cfg.reopenBy.map(pn) : ['the Owner']).join(' or '))} can reopen it.`}</div>` : ''}
    <div class="row tsfilt" style="justify-content:space-between;gap:8px;align-items:center">
      <div class="seg2">${[['all', 'All', withSt.length], ['need', 'Needs a look', withSt.filter(r => r.st === 'need').length], ['ready', 'Ready to approve', withSt.filter(r => r.st === 'ready').length], ['appr', 'Approved', nAppr]].map(([k, l, n]) => `<button type="button" data-tsf="${k}" aria-pressed="${F === k}">${l} <span>${n}</span></button>`).join('')}</div>
      <div class="row" style="gap:6px"><input id="tsQ" placeholder="Search a name" value="${esc(T.tsQ || '')}" style="width:170px"><button class="btn sm" id="tLeave" type="button">+ Absence</button><button class="btn sm" id="tPunch" type="button">+ Missed punch</button></div></div>
    <div class="tslist">${shown.map(({ x, s, flags, ts, st }) => { const b = bankInfo(x, T.tsheets, T.cfg.anchor), t = ptime(x); return `<div class="tsrow">
      <button type="button" class="tsname" data-sheet="${x.id}"><b>${esc(x.name)}</b><span class="small muted">${t.pay === 'salary' ? 'Salary' + (t.clock ? ' · time clock' : '') : 'Hourly'}${t.ot === 'bank' ? ' · banks OT' : ''}${b.bal ? ` · bank ${h2(b.bal)} h` : ''}${b.soon.length ? ' · <span style="color:#c96a12">bank expiring</span>' : ''}</span></button>
      <div class="tschips">${chip(s.reg, 'Regular')}${chip(s.statWorked, 'Stat worked 1.5×', 'ot')}${chip(s.otPaid, 'OT 1.5×', 'ot')}${chip(s.banked, 'OT banked', 'bk')}${chip(s.sick, SICK_LBL(), 'lv')}${chip(s.sickNP, 'Sick (not paid)', 'lv')}${chip(s.vacation, 'Vacation', 'lv')}${chip(s.holiday, 'Stat pay', 'lv')}${chip(s.bankUsed, 'Day off in lieu', 'lv')}${chip(s.payout, 'Bank paid out', 'ot')}${chip(s.unpaid, 'Unpaid', '')}${!s.paid && !s.unpaid ? '<span class="small muted">No hours this pay period</span>' : ''}</div>
      <div class="tstot"><b>${h2(s.paid)}</b><span class="small muted">paid h</span></div>
      <div class="tsact"><span class="tag ${ST[st][0]}">${ST[st][1]}</span>${ts && ts.fin ? `<span class="small muted">${esc(pn(ts.fin.by).split(' ')[0])}</span>` : ts && ts.ops ? '<span class="small muted">Ops ✓</span>' : ''}
        ${flags.length ? `<button type="button" class="tag amber flagbtn" data-sheet="${x.id}" title="${esc(flags.join('\n'))}">⚠ ${flags.length}</button>` : ''}${openQ(ts) ? '<span class="tag blue">?</span>' : ''}
        ${!closed && !(ts && ts.fin) && canFin() && (s.paid || s.unpaid) ? `<button class="btn sm primary" type="button" data-appr="${x.id}">Approve</button>` : ''}${!closed && !(ts && ts.fin) && !(ts && ts.ops) && canOps() && T.cfg.opsBy.length && (s.paid || s.unpaid) ? `<button class="btn sm" type="button" data-opsok="${x.id}">Ops OK</button>` : ''}
        <button class="btn sm" data-sheet="${x.id}" type="button">Open</button></div></div>`; }).join('') || '<p class="muted" style="padding:10px">Nobody matches.</p>'}</div>
    <p class="small muted">${T.cfg.opsBy.length ? `Operations Manager OK: ${esc(T.cfg.opsBy.map(pn).join(', '))} (optional step). ` : ''}Final approval: ${esc(T.cfg.finBy.length ? T.cfg.finBy.map(pn).join(', ') : 'any office admin')}. Close the pay period once everyone is approved and payroll is done: it locks the whole period.</p>
`;
  const reqsOff = T.lreq.filter(r => r.status === 'pending').sort((a, b) => a.from.localeCompare(b.from));
  const V = {
    dash: H_HEAD + H_NEED + H_DONE + H_ON + todayCard() + hoursCard(hourly) + offCard(),
    sheets: (need.length ? `<div class="banner warn small">⚠ ${need.length} thing${need.length === 1 ? '' : 's'} need a look on the Dashboard.</div>` : '') + H_SHEETS,
    off: `<div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Time-off requests waiting (${reqsOff.length})</h3><button class="btn sm" id="tLeave" type="button">+ Absence</button></div>${reqsOff.length ? `<ul class="tclist">${reqsOff.map(reqLine).join('')}</ul>` : '<p class="muted small">None waiting.</p>'}</div>` + offCard(),
    sched: `<div class="row" style="gap:6px;margin:0 0 8px"><button class="btn sm primary" id="tShift" type="button">+ Schedule a shift</button></div>` + shiftsCard() + `<div class="card"><h3 style="margin-top:0">People: pay type, overtime, usual schedule</h3>${peopleTable(ppl)}</div>`,
    settings: `<div class="card"><h3 style="margin-top:0">Time clock settings</h3>${settingsHTML()}</div>`,
    checks: view === 'checks' ? ckView() : '',
    watch: view === 'watch' ? cwView() : '',
    paycal: '<div class="card"><h3 style="margin-top:0">📅 Pay calendar</h3><div id="pcView"></div></div>',
  };
  p.innerHTML = V[view] || V.dash;
  $$('[data-det]', p).forEach(d => d.addEventListener('toggle', () => { T.det[d.dataset.det] = d.open; }));
  if ($('#tpP')) $('#tpP').onclick = () => { setPeriod(periodOf(P.a - DAY, T.cfg.anchor)); OX.draw(); };
  if ($('#tpN')) $('#tpN').onclick = () => { setPeriod(periodOf(P.b + DAY, T.cfg.anchor)); OX.draw(); };
  if ($('#tpC')) $('#tpC').onclick = () => { setPeriod(cur); OX.draw(); };
  $$('[data-sheet]', p).forEach(b => b.onclick = () => openSheet(b.dataset.sheet));
  $$('[data-appr]', p).forEach(b => b.onclick = () => approve(b.dataset.appr, 'fin'));
  $$('[data-opsok]', p).forEach(b => b.onclick = () => approve(b.dataset.opsok, 'ops'));
  $$('[data-onp]', p).forEach(b => b.onclick = () => { const o = T.open.concat(T.punches).find(x => x.id === b.dataset.onp); if (o) { T.sheet = null; punchForm(o); } });
  $$('[data-rq]', p).forEach(b => b.onclick = () => request(b.dataset.rq, b.dataset.id));
  $$('[data-tcask]', p).forEach(b => b.onclick = () => askAboutPunch(T.punches.find(x => x.id === b.dataset.tcask)));
  $$('[data-tcmsg]', p).forEach(b => b.onclick = () => openMsg(b.dataset.tcmsg));
  $$('[data-lr]', p).forEach(b => b.onclick = () => decide(b.dataset.lr, b.dataset.id));
  $$('[data-dv]', p).forEach(b => b.onclick = () => phoneOk(b.dataset.dv, b.dataset.id));
  $$('[data-fc]', p).forEach(b => b.onclick = () => (b.dataset.fc === 'ok' ? OX.backend.update('faces/' + b.dataset.id, { checked: true, checkedBy: OX.me(), checkedAt: Date.now() }) : OX.backend.del('faces/' + b.dataset.id)).then(() => toast(b.dataset.fc === 'ok' ? 'Face reference OK’d' : 'Face data deleted: they’ll set it up again at their next clock-in')).catch(e => toast(errText(e), 'bad')));
  fillSelfies(p);
  if ($('#tLeave')) $('#tLeave').onclick = () => leaveForm();
  if ($('#tPunch')) $('#tPunch').onclick = () => punchForm(null);
  if ($('#tShift')) $('#tShift').onclick = () => shiftForm();
  if ($('#tFinAll')) twoTap($('#tFinAll'), 'Tap again to approve all', () => approveAll(unapproved));
  if ($('#tClose')) twoTap($('#tClose'), 'Tap again to close and lock it', () => OX.backend.set('meta/payperiods', { closed: { ...(T.pp.closed || {}), [P.key]: { by: OX.me(), at: Date.now() } } }, { merge: true }).then(() => toast('Pay period closed and locked')).catch(e => toast(errText(e), 'bad')));
  $$('[data-tsf]', p).forEach(b => b.onclick = () => { T.tsFilter = b.dataset.tsf; OX.draw(); });
  if ($('#tsQ')) $('#tsQ').oninput = e => { T.tsQ = e.target.value; clearTimeout(T.tsQt); T.tsQt = setTimeout(() => { timeTab(p, view); const q = $('#tsQ'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 250); };
  $$('.xmenu button', p).forEach(b => b.addEventListener('click', () => { const m = b.closest('details'); if (m) m.open = false; }));
  if ($('#tReopen')) $('#tReopen').onclick = () => OX.dialog('Reopen pay period', `<p>Reopening ${esc(periodTxt(P))} lets people change times, leave and approvals in it again. If payroll already ran, fix it in QuickBooks too.</p><label class="f" for="roW">Reason</label><input id="roW" placeholder="e.g. Bob’s Nov 20 clock-out was wrong">`,
    [{ label: 'Cancel' }, { label: 'Reopen', cls: 'danger', run: async d => {
      const why = $('#roW').value.trim(); if (!why) return toast('Add a reason', 'bad');
      const c = { ...(T.pp.closed || {}) }; delete c[P.key];
      try { await OX.backend.set('meta/payperiods', { closed: c, log: [...(T.pp.log || []), { period: P.key, what: 'reopened', by: OX.me(), at: Date.now(), why }] }); d.close(); toast('Reopened'); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  if ($('#tCsv')) $('#tCsv').onclick = () => exportCsv(sheets);
  if ($('#tIif')) $('#tIif').onclick = () => exportIif(sheets);
  if ($('#tPrint')) $('#tPrint').onclick = () => printSheets(sheets.filter(r => r.s.paid || r.s.banked || r.s.unpaid));
  if ($('#tSum')) $('#tSum').onclick = () => printSummary(sheets.filter(r => r.s.paid || r.s.banked || r.s.unpaid));
  $$('[data-pt]', p).forEach(b => b.onclick = () => personTime(OX.people().find(x => x.id === b.dataset.pt)));
  $$('[data-delshift]', p).forEach(b => twoTap(b, 'Tap again', () => OX.backend.del('shifts/' + b.dataset.delshift).catch(e => toast(errText(e), 'bad'))));
  if (view === 'settings') wireSettings();
  if (view === 'checks') ckWire(p);
  if (view === 'watch') cwWire(p);
  if (view === 'paycal' && $('#pcView', p)) payCalOpen(T.cfg, { el: $('#pcView', p), print: true });
}
function shiftsCard() {
  const up = T.shifts.filter(s => s.startMs > Date.now() - DAY);
  return `<details class="card" data-det="sh" ${(T.det.sh ?? up.length) ? 'open' : ''}><summary><b>Scheduled shifts (${up.length})</b> <span class="muted small">one-off start times, on top of usual schedules and snow dispatch</span></summary>
    ${up.length ? `<table class="t"><tbody>${up.map(s => `<tr><td>${esc(day(s.startMs))} ${esc(t12(s.startMs))}<div class="small muted">at ${esc(s.startSite ? ((OX.sites ? OX.sites() : {})[s.startSite] || {}).name || 'a job site' : 'the shop')}</div></td><td>${esc((s.people || []).map(pn).join(', '))}</td><td>${esc(s.note || '')}</td><td><button class="btn sm danger" data-delshift="${s.id}" type="button">Delete</button></td></tr>`).join('')}</tbody></table>` : '<p class="muted small">None coming up.</p>'}</details>`;
}
function peopleTable(ppl) {
  return `<p class="small muted">Edit opens the person’s Employee setup (everything about them in one place). Salaried people only clock in if “Uses the time clock” is ticked; their sick days, vacation and holidays are tracked either way. Usual schedule = the start time they can clock in for (up to ${T.cfg.early} min early). Snow dispatch start times and scheduled shifts also count.</p>
    <div class="tscroll"><table class="t"><thead><tr><th>Name</th><th>Pay</th><th>Overtime</th><th>Usual start</th><th>Time clock</th><th>Vacation / yr</th><th>Sick / yr</th><th></th></tr></thead><tbody>
    ${ppl.map(x => { const t = ptime(x); return `<tr><td>${esc(x.name)}</td><td>${t.pay === 'salary' ? 'Salary' : 'Hourly'}</td><td>${esc(t.pay === 'salary' && !t.clock ? '–' : OT_TXT[t.ot])}</td>
      <td>${t.sched && t.sched.start && t.sched.days.length ? esc(t.sched.days.map(d => WD[d]).join(' ') + ' ' + t12(atMid('2026-01-01').getTime() + (+t.sched.start.split(':')[0] * 60 + +t.sched.start.split(':')[1]) * 60e3)) : '<span class="muted">–</span>'}</td>
      <td>${(T.cfg.users || []).includes(x.id) ? '<span class="tag green">uses it</span>' : '<span class="muted">–</span>'}</td><td>${+t.vacHrs ? (() => { const v = vacInfo(x, T.yleave); return `${h2(v.per)} h <span class="small muted">${h2(v.left)} left</span>`; })() : '<span class="muted">–</span>'}</td><td>${+t.sickHrs ? (() => { const v = vacInfo(x, T.yleave); return `${h2(v.sickPer)} h <span class="small muted">${h2(v.sickLeft)} left</span>`; })() : '<span class="muted">–</span>'}</td><td><button class="btn sm" data-pt="${x.id}" type="button">Edit</button></td></tr>`; }).join('')}</tbody></table></div>`;
}
function settingsHTML() {
  const c = T.cfg, ad = admins();
  const box = (name, list) => ad.map(a => `<label class="chk"><input type="checkbox" data-${name}="${a.id}" ${list.includes(a.id) ? 'checked' : ''}> ${esc(a.name)}</label>`).join(' ');
  return `<div class="two"><div><label class="f" for="tsR">Clock-in distance (metres from the shop or a site)</label><input id="tsR" type="number" min="50" max="2000" value="${c.radius}"></div>
    <div><label class="f" for="tsE">Earliest clock-in (minutes before start)</label><input id="tsE" type="number" min="0" max="120" value="${c.early}"></div></div>
    <label class="chk" style="margin-top:6px"><input type="checkbox" id="tsNS" ${c.needStart ? 'checked' : ''} style="width:auto"> Need a start time from the office to clock in <span class="small muted">(off: people with no schedule, shift or dispatch can clock in any time without asking the office; a set start time still stops them clocking in too early)</span></label>
    <label class="f" for="tsRD">Round each shift to</label><select id="tsRD">${[[15, 'Nearest quarter hour (0.25)'], [30, 'Nearest half hour (0.50)'], [0, 'Exact minutes']].map(([v, l]) => `<option value="${v}" ${+c.round === v ? 'selected' : ''}>${l}</option>`).join('')}</select><p class="small muted" style="margin:2px 0 8px">Clock-in and clock-out times are kept exactly as punched. The shift length is rounded once, and those hours are used for overtime, banked time, reports and QuickBooks.</p>
    <label class="f" for="tsOT">Overtime rule</label><select id="tsOT"><option value="period88" ${c.otRule !== 'week44' ? 'selected' : ''}>Over 8 hrs a day or over 88 hrs in the 2-week pay period</option><option value="week44" ${c.otRule === 'week44' ? 'selected' : ''}>Over 8 hrs a day or over 44 hrs a week (Alberta standard)</option></select>
    <p class="small muted" style="margin:2px 0 0">Whichever gives more overtime is paid. The 88-hour rule needs a written 2-week averaging arrangement with each employee (or group).</p>
    <div class="two"><div><label class="f" for="tsDW">Turn orange when someone on the clock reaches (hours today)</label><input id="tsDW" type="number" min="1" max="12" step="0.5" value="${c.dayWarn}"></div><div><p class="small muted" style="margin-top:26px">Red at 8 hours today: daily overtime has started.</p></div></div>
    <div class="two"><div><label class="f" for="tsW">Turn orange at (hours in a pay period)</label><input id="tsW" type="number" min="1" max="200" value="${c.warnHrs}"></div>
    <div><label class="f" for="tsX">Turn red over (hours in a pay period)</label><input id="tsX" type="number" min="1" max="200" value="${c.maxHrs}"></div></div>
    <div class="two"><div><label class="f" for="tsN">Notice needed for time off (days)</label><input id="tsN" type="number" min="0" max="90" value="${c.notice}"></div>
    <div><label class="chk" style="margin-top:28px"><input type="checkbox" id="tsRS" ${c.routeSites ? 'checked' : ''}> Dispatched crews can clock in at their route’s sites</label></div></div>
    <p class="small muted" style="margin:2px 0 0">Off: crews clock in at the shop unless a scheduled shift starts them at a job site. Turn on for construction season if crews go straight to their route.</p>
    <h4 style="margin:14px 0 4px">QuickBooks payroll item names (for the IIF import)</h4>
    <p class="small muted" style="margin:0 0 4px">Type them exactly as they appear in QuickBooks Desktop (Lists → Payroll Item List).</p>
    <div class="two">${[['reg', 'Regular hours'], ['ot', 'Overtime 1.5×'], ['stat', 'Stat holiday worked 1.5×'], ['statPay', 'Stat holiday pay'], ['sick', 'Sick'], ['vac', 'Vacation'], ['bank', 'Banked time off (1×)'], ['payout', 'Bank paid out (1.5×)']].map(([k, l]) => `<div><label class="f" for="qb_${k}">${esc(l)}</label><input id="qb_${k}" data-qb="${k}" value="${esc((c.qb || TIME_DEFAULT.qb)[k] || '')}"></div>`).join('')}</div>
    <h4 style="margin:14px 0 4px">Who can reopen a closed pay period</h4>
    <p class="small muted" style="margin:0 0 4px">Nobody ticked means the Owner (Jody) only.</p>
    <div class="tecrew">${people().filter(x => x.role === 'admin' || x.group).sort((a, b) => a.name.localeCompare(b.name)).map(x => `<label class="chk"><input type="checkbox" data-ro value="${esc(x.id)}" ${(c.reopenBy || []).includes(x.id) ? 'checked' : ''} ${canReopen() ? '' : 'disabled'}> ${esc(x.name)}</label>`).join('')}</div>
    <h4 style="margin:14px 0 4px">Who uses the time clock</h4>
    <p class="small muted" style="margin:0 0 4px">Only these people see Clock in / Clock out and Time off in the crew app.</p>
    <div class="tecrew">${people().sort((a, b) => a.name.localeCompare(b.name)).map(x => `<label class="chk"><input type="checkbox" data-tu value="${esc(x.id)}" ${(c.users || []).includes(x.id) ? 'checked' : ''}> ${esc(x.name)}</label>`).join('')}</div>
    <h4 style="margin:14px 0 4px">Stopping buddy punching</h4>
    <label class="chk"><input type="checkbox" id="tsPL" ${c.phoneLock ? 'checked' : ''}> Each person clocks in on their own phone <span class="small muted">(the first phone they sign in on; a different phone needs your OK)</span></label>
    <label class="chk"><input type="checkbox" id="tsUV" ${c.unlock ? 'checked' : ''}> Confirm with the phone’s Face ID or fingerprint at clock-in <span class="small muted">(nothing biometric leaves the phone)</span></label>
    <label class="chk"><input type="checkbox" id="tsFC" ${c.face ? 'checked' : ''}> Photo face check for phones without Face ID / fingerprint <span class="small muted">(with each person’s consent; flags a mismatch for you, never blocks)</span></label>
    <label class="chk"><input type="checkbox" id="tsSF" ${c.selfie ? 'checked' : ''}> Selfie for anyone whose phone can’t use Face ID / fingerprint (or who skips it)</label>
    <label class="f" for="tsSM">Flag a phone used to clock in two people within (minutes)</label><input id="tsSM" type="number" min="1" max="120" value="${c.shareMin}">
    <div class="two"><div><label class="f" for="tsLA">Unpaid lunch on shifts of this many hours and over (0 = off)</label><input id="tsLA" type="number" min="0" max="12" step="0.5" value="${c.lunchAfter == null ? 5 : c.lunchAfter}"></div><div><label class="f" for="tsLM">Lunch taken off (minutes)</label><input id="tsLM" type="number" min="0" max="60" step="5" value="${c.lunchMin == null ? 30 : c.lunchMin}"></div></div>
    <label class="f" for="tsSG">Each shift is its own work day for daily overtime. Clock-ins less than this many hours after the last clock-out are the same shift</label><input id="tsSG" type="number" min="0" max="8" step="0.5" value="${c.shiftGap == null ? 2 : c.shiftGap}" style="max-width:120px">
    <label class="chk" style="margin:8px 0"><input type="checkbox" id="tsCH" ${c.crewHours ? 'checked' : ''}> Crew can see their hours history in the crew app (My hours)</label>
    <label class="chk" style="margin:8px 0"><input type="checkbox" id="tsSP" ${c.sickPaid ? 'checked' : ''}> Pay all sick hours for everyone <span class="small muted">(off: each person is paid up to their Paid sick hours a year on their time profile, reset Jan 1; the rest is recorded, not paid)</span></label>
    <label class="f" for="tsPD">Payday is this many days after the pay period’s cut-off <span class="small muted">(3: cut-off Tuesday, paid Friday)</span></label><input id="tsPD" type="number" min="0" max="14" step="1" value="${payLagOf(c)}" style="max-width:120px">
    <label class="f" for="tsC">Call-in number (crews call this when they’re sick or can’t make a shift)</label><input id="tsC" type="tel" value="${esc(c.callNum || '')}">
    <label class="f">Operations Manager approval (optional first step)</label><div>${box('ops', c.opsBy)}</div>
    <label class="f">Final approval (can approve without the Operations Manager)</label><div>${box('fin', c.finBy)}</div><p class="small muted">Nobody ticked for final = any office admin can approve.</p>
    <label class="f" for="tsShop">Shop pin: ${esc(YARD.name)} (${esc(YARD.address)}) <span class="small muted">the spot the clock-in distance is measured from</span></label>
    <div class="row" style="gap:6px;flex-wrap:wrap;align-items:center"><input id="tsShop" style="flex:1 1 220px" value="${esc(`${shopPin(c).lat}, ${shopPin(c).lon}`)}" placeholder="51.0124, -114.0625">
      <button class="btn sm" type="button" id="tsShopAvg">📍 Where crews really clock in at the shop</button><button class="btn sm" type="button" id="tsShopHere">📍 Where I am now</button>
      <a class="btn sm" id="tsShopMap" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${shopPin(c).lat},${shopPin(c).lon}">See it on the map</a></div>
    <p class="small muted" id="tsShopTxt" style="margin:2px 0 0">${c.shop ? `Moved from the built-in pin (${metres(YARD, shopPin(c))} m).` : 'The built-in pin. Use the first button to move it to the average of where crews’ phones are when they clock in or out at the shop.'} Save to keep it.</p>
    <button class="btn sm" type="button" id="tsQR" style="margin:8px 0">🖨 Print clock-in QR posters</button> <span class="small muted">One letter page per shop / yard to post by the door. Scanning it opens the crew app on the time clock; GPS and Face ID still do the checking.</span>
    <label class="f" for="tsY">Other shops or yards crews can clock in at, one per line: <i>Name | Google Maps pin</i></label>
    <textarea id="tsY" rows="3" placeholder="Shop 2 | 51.0412, -114.0101">${esc((c.yards || []).map(y => `${y.name} | ${y.lat}, ${y.lon}`).join('\n'))}</textarea>
    <p class="small muted">Crews clock in at ${esc(YARD.name)} (4605 1st Street SE) or these yards, unless their start is at a job site. They can clock out at the shop or any job site with a map pin; anywhere else needs a note and an OK.</p>
    <label class="f" for="tsLT">Extra absence types, one per line <span class="small muted">(unpaid; added to the list after Sick, Vacation, Stat holiday, Day off in lieu and Unpaid / other)</span></label>
    <textarea id="tsLT" rows="3" placeholder="No-show&#10;Called in (not sick)&#10;Bereavement (unpaid)">${esc(XTYPES.map(t => t.label).join('\n'))}</textarea>
    <button class="btn primary" id="tsSave" type="button">Save settings</button>`;
}
function wireSettings() {
  if ($('#tsQR')) $('#tsQR').onclick = () => qrPosters();
  const b = $('#tsSave'); if (!b) return;
  const setShop = (ll, txt) => { $('#tsShop').value = `${ll.lat.toFixed(6)}, ${ll.lon.toFixed(6)}`; $('#tsShopMap').href = `https://www.google.com/maps/search/?api=1&query=${ll.lat.toFixed(6)},${ll.lon.toFixed(6)}`; $('#tsShopTxt').textContent = txt + ' Save to keep it.'; };
  if ($('#tsShopAvg')) $('#tsShopAvg').onclick = async () => {
    try { const since = Date.now() - 60 * 86400e3, ps = await OX.backend.list('punches', [['inMs', '>=', since]]), pts = [];
      ps.forEach(p => { if (p.inAt === YARD.name && p.inGeo && p.inGeo.acc && p.inGeo.acc <= 30) pts.push(p.inGeo); if (p.outAt === YARD.name && p.outGeo && p.outGeo.acc && p.outGeo.acc <= 30) pts.push(p.outGeo); });
      if (pts.length < 5) return toast('Not enough precise clock-ins at the shop yet', 'bad');
      const med = k => { const a = pts.map(g => g[k]).sort((x, y) => x - y); return a[a.length >> 1]; }, ll = { lat: med('lat'), lon: med('lon') };
      setShop(ll, `Middle of ${pts.length} precise phone locations at the shop in the last 60 days: ${metres(YARD, ll)} m from the built-in pin.`);
    } catch (e) { toast(errText(e), 'bad'); } };
  if ($('#tsShopHere')) $('#tsShopHere').onclick = async () => { const g = await getGeo(); if (!g) return toast('No location from this device', 'bad'); setShop(g, `Where this device is now (±${Math.round(g.acc || 0)} m).`); };
  b.onclick = async () => {
    const yards = [];
    for (const line of $('#tsY').value.split('\n').map(l => l.trim()).filter(Boolean)) {
      const [name, pin] = line.split('|').map(x => (x || '').trim()); const ll = parseLatLon(pin || '');
      if (!name || !ll) return toast(`Can’t read “${line}”. Use: Name | 51.04, -114.01`, 'bad');
      yards.push({ name, lat: ll.lat, lon: ll.lon });
    }
    const data = { radius: Math.max(50, +$('#tsR').value || 250), early: Math.max(0, +$('#tsE').value || 0), needStart: $('#tsNS').checked, payLag: Math.max(0, Math.min(14, +$('#tsPD').value || 0)), lunchAfter: Math.max(0, +$('#tsLA').value || 0), lunchMin: Math.max(0, Math.min(60, +$('#tsLM').value || 0)), shiftGap: Math.max(0, Math.min(8, +$('#tsSG').value || 0)), crewHours: $('#tsCH').checked, sickPaid: $('#tsSP').checked, otRule: $('#tsOT').value, round: +$('#tsRD').value, dayWarn: +$('#tsDW').value || 7, warnHrs: +$('#tsW').value || 78, maxHrs: +$('#tsX').value || 88, callNum: $('#tsC').value.trim(), notice: Math.max(0, +$('#tsN').value || 0), routeSites: $('#tsRS').checked, phoneLock: $('#tsPL').checked, selfie: $('#tsSF').checked, face: $('#tsFC').checked, unlock: $('#tsUV').checked, users: $$('[data-tu]').filter(x => x.checked).map(x => x.value), ...(canReopen() ? { reopenBy: $$('[data-ro]').filter(x => x.checked).map(x => x.value) } : {}), qb: Object.fromEntries($$('[data-qb]').map(x => [x.dataset.qb, x.value.trim()])), shareMin: Math.max(1, +$('#tsSM').value || 10), yards,
      opsBy: $$('[data-ops]').filter(x => x.checked).map(x => x.dataset.ops), finBy: $$('[data-fin]').filter(x => x.checked).map(x => x.dataset.fin), anchor: T.cfg.anchor,
      // keep each type's key once made (absences already entered keep their name); new names get a new key
      leaveTypes: [...new Set(($('#tsLT') ? $('#tsLT').value : '').split('\n').map(l => l.trim()).filter(Boolean))].map(label => { const old = XTYPES.find(t => t.label.toLowerCase() === label.toLowerCase()); return old ? { k: old.k, label } : { k: 'x-' + label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30), label }; })
        .concat(XTYPES.filter(t => !($('#tsLT') ? $('#tsLT').value : '').toLowerCase().split('\n').map(l => l.trim()).includes(t.label.toLowerCase())).map(t => ({ ...t, gone: true }))).filter(t => !t.gone) };
    if ($('#tsShop')) { const ll = parseLatLon($('#tsShop').value); if (!ll) return toast('Can’t read the shop pin. Use: 51.0124, -114.0625', 'bad'); data.shop = metres(YARD, ll) < 3 ? null : { lat: ll.lat, lon: ll.lon }; }
    try { await OX.backend.set('meta/time', data, { merge: true }); toast('Saved'); } catch (e) { toast(errText(e), 'bad'); }
  };
}

/* ---------- Office: time-off requests ---------- */
// Who else is off on any of these days (approved leave, plus other requests still waiting).
function alsoOff(r) {
  const ds = new Set(r.days || []), names = {};
  T.yleave.filter(l => l.personId !== r.personId && ds.has(l.day)).forEach(l => { names[l.personId] = names[l.personId] || 'off'; });
  T.lreq.filter(q => q.id !== r.id && q.status === 'pending' && q.personId !== r.personId && (q.days || []).some(k => ds.has(k))).forEach(q => { names[q.personId] = names[q.personId] || 'asked'; });
  return Object.entries(names).map(([id, w]) => `${pn(id).split(' ')[0]}${w === 'asked' ? ' (asked)' : ''}`);
}
function reqLine(r) {
  const x = OX.people().find(y => y.id === r.personId), tot = (r.days || []).length * (+r.hrs || 0), extra = [];
  const v = x ? vacInfo(x, T.yleave, r.from.slice(0, 4)) : null, free = x ? bankFree(x, T.tsheets, bankLeave(), T.cfg.anchor) : 0;
  if (x) extra.push(`${v.per ? `${h2(v.left)} h vacation left` : 'no vacation hours set'}${r.kind === 'vacation' && v.per && tot > v.left ? ' <span class="tag red">not enough</span>' : ''} · ${h2(free)} h banked${r.kind === 'banked' && tot > free ? ' <span class="tag red">not enough</span>' : ''}`);
  const off = alsoOff(r); if (off.length) extra.push(`also off: ${esc(off.join(', '))}`);
  if (x) { const h = sheetOf(x).s.worked; if (r.days.some(k => T.P.days.includes(k)) && h >= T.cfg.warnHrs) extra.push(`${h2(h)} h worked this pay period`); }
  return `<li><b>${esc(pn(r.personId))}</b> asks for <b>${esc(ASK[r.kind] || r.kind)}</b>: ${esc(rangeTxt(r))} (${r.days.length} day${r.days.length === 1 ? '' : 's'}, ${h2(tot)} h)${r.note ? ` <i>“${esc(r.note)}”</i>` : ''}
    ${extra.length ? `<div class="small muted">${extra.join(' · ')}</div>` : ''}
    <div class="row" style="gap:6px;margin-top:4px;align-items:center"><label class="small">Take it as <select data-lrk="${r.id}" aria-label="Take the time off as">${[['vacation', 'Vacation'], ['banked', `Day off in lieu, from bank (${h2(free)} h)`], ['unpaid', 'Unpaid']].map(([k, l]) => `<option value="${k}" ${(r.kind === k || (k === 'unpaid' && !['vacation', 'banked'].includes(r.kind))) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      <button class="btn sm primary" data-lr="ok" data-id="${r.id}" type="button">Approve</button><button class="btn sm danger" data-lr="no" data-id="${r.id}" type="button">Not approved</button></div></li>`;
}
function offCard() {
  const today = ymd(new Date()), end = ymd(new Date(Date.now() + 28 * DAY)), by = {};
  T.yleave.filter(l => l.day >= today && l.day <= end).forEach(l => { (by[l.personId] = by[l.personId] || []).push(l); });
  const rows = Object.entries(by).map(([pid, ls]) => { ls.sort((a, b) => a.day.localeCompare(b.day)); return { pid, ls, first: ls[0].day }; }).sort((a, b) => a.first.localeCompare(b.first));
  const runs = ls => { const out = []; ls.forEach(l => { const last = out[out.length - 1]; if (last && last.kind === l.kind && ymd(addDays(atMid(last.to), 1)) <= l.day && l.day <= ymd(addDays(atMid(last.to), 3))) { last.to = l.day; last.n++; last.h += +l.hrs || 0; } else out.push({ kind: l.kind, from: l.day, to: l.day, n: 1, h: +l.hrs || 0 }); }); return out; };
  return `<div class="card"><h3 style="margin-top:0">Time off coming up <span class="small muted">next 4 weeks, approved</span></h3>
    ${rows.length ? `<ul class="tooff">${rows.map(({ pid, ls }) => `<li><b>${esc(pn(pid))}</b>: ${runs(ls).map(u => `<button type="button" class="link" data-lvgo="${esc(pid)}|${esc(u.from)}" style="padding:0">${esc(leaveName(u.kind))} ${esc(rangeTxt(u))}${u.n > 1 ? ` (${u.n} days)` : ` (${h2(u.h)} h)`}</button>`).join('; ')}</li>`).join('')}</ul>` : '<p class="muted small" style="margin:0">Nobody booked off.</p>'}</div>`;
}
async function decide(kind, id) {
  const r = T.lreq.find(x => x.id === id); if (!r) return;
  if (kind === 'no') return OX.dialog(`Not approved: ${pn(r.personId)}`, `<p>${esc(ASK[r.kind] || r.kind)}, ${esc(rangeTxt(r))}</p><label class="f" for="lrW">Reason (they’ll see this)</label><textarea id="lrW" rows="2" placeholder="e.g. We’re short that week for the Christmas storms. Can you take Jan 6–8 instead?"></textarea>`,
    [{ label: 'Cancel' }, { label: 'Send', cls: 'danger', run: async d => {
      const reply = $('#lrW').value.trim(); if (!reply) return toast('Add a short reason', 'bad');
      try { await OX.backend.update('leavereq/' + id, { status: 'denied', reply, by: OX.me(), at2: Date.now(), seen: null }); d.close(); toast('Sent'); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  if (r.days.some(k => locked(r.personId, atMid(k).getTime()))) return toast('Part of that is in an approved or closed pay period.', 'bad');
  const pick = document.querySelector(`[data-lrk="${id}"]`), lk = pick ? pick.value : r.kind in LEAVE ? r.kind : 'unpaid', ids = r.days.map(() => OX.backend.newId());
  if (lk === 'banked') { const x = OX.people().find(y => y.id === r.personId), free = x ? bankFree(x, T.tsheets, bankLeave(), T.cfg.anchor) : 0; if (r.days.length * (+r.hrs || 0) > free + 0.001) return toast(`Only ${h2(free)} h in their bank`, 'bad'); }
  try {
    await OX.backend.batch([...r.days.map((k, i) => ({ op: 'set', path: 'leave/' + ids[i], data: { personId: r.personId, day: k, kind: lk, hrs: +r.hrs, note: r.note || '', by: OX.me(), at: Date.now(), reqId: id } })),
      { op: 'update', path: 'leavereq/' + id, data: { status: 'approved', by: OX.me(), at2: Date.now(), leaveIds: ids, seen: null, ...(lk !== r.kind ? { asKind: lk } : {}) } }]);
    toast(`Approved${lk !== r.kind ? ' as ' + (LEAVE[lk] || lk).toLowerCase() : ''}. ${r.days.length} day${r.days.length === 1 ? '' : 's'} added to ${pn(r.personId).split(' ')[0]}’s timesheet.`);
  } catch (e) { toast(errText(e), 'bad'); }
}

/* ---------- Erase test records (Owner only) ----------
   For trying the time clock on yourself: removes the person's clock-ins (and their photos), leave, time-off requests and
   approved timesheets in a date range, for good. Normal mistakes should use Change times or Delete on a punch instead, which keep a record. */
async function eraseTime(x) {
  const today = ymd(new Date()); let F = null;
  OX.dialog(`Erase time records: ${x.name}`, `<p>Pick the entries to remove from <b>${esc(x.name)}</b>’s records for good. It can’t be undone.</p>
    <div class="two"><div><label class="f" for="erA">Look from</label><input id="erA" type="date" value="${esc(ymd(addDays(new Date(), -30)))}"></div><div><label class="f" for="erB">To</label><input id="erB" type="date" value="${today}"></div></div>
    <div class="thelp" style="margin-top:8px"><button class="btn sm" type="button" id="erAll">Tick all</button><button class="btn sm" type="button" id="erNone">Untick all</button></div>
    <div id="erL" class="erlist"><p class="muted small">Looking…</p></div>
    <label class="chk" style="margin-top:8px"><input type="checkbox" id="erD"> Also reset their phone and Face ID / face check set-up</label>
    <label class="f" for="erT">Type ERASE to confirm</label><input id="erT" autocomplete="off">`,
    [{ label: 'Cancel' }, { label: 'Erase ticked entries', cls: 'danger', run: async d => {
      if ($('#erT').value.trim().toUpperCase() !== 'ERASE') return toast('Type ERASE to confirm', 'bad');
      const picked = $$('[data-er]').filter(c => c.checked).map(c => c.dataset.er), ops = [];
      picked.forEach(path => { ops.push({ op: 'delete', path }); const pu = path.startsWith('punches/') && F && F.punches.find(p => 'punches/' + p.id === path); if (pu && pu.selfie) ops.push({ op: 'delete', path: 'selfies/' + pu.id }); });
      if ($('#erD').checked) ops.push({ op: 'delete', path: 'devices/' + x.id }, { op: 'delete', path: 'faces/' + x.id });
      if (!ops.length) return toast('Tick at least one entry', 'bad');
      try { for (let i = 0; i < ops.length; i += 400) await OX.backend.batch(ops.slice(i, i + 400)); d.close(); toast(`Erased ${picked.length} entr${picked.length === 1 ? 'y' : 'ies'}`); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  const found = async (pid, a, b) => {
    const A = atMid(a).getTime(), B = atMid(b).getTime() + DAY;
    const [punches, leave, lreq, ts] = await Promise.all([OX.backend.list('punches', [['personId', '==', pid]]), OX.backend.list('leave', [['personId', '==', pid]]), OX.backend.list('leavereq', [['personId', '==', pid]]), OX.backend.list('tsheets', [['personId', '==', pid]])]);
    return { punches: punches.filter(p => p.inMs >= A && p.inMs < B).sort((p, q) => p.inMs - q.inMs), leave: leave.filter(l => l.day >= a && l.day <= b).sort((p, q) => p.day.localeCompare(q.day)),
      lreq: lreq.filter(r => (r.from || '') <= b && (r.to || r.from || '') >= a), ts: ts.filter(t => { const P = periodOf(atMid(String(t.period || '').slice(0, 10) || a).getTime() + 12 * HR, T.cfg.anchor); return P.days[13] >= a && P.days[0] <= b; }) };
  };
  const row = (path, label, sub) => `<label class="chk erow"><input type="checkbox" data-er="${esc(path)}"> <span><b>${label}</b>${sub ? ` <span class="small muted">${sub}</span>` : ''}</span></label>`;
  const draw = async () => {
    const a = $('#erA').value, b = $('#erB').value; if (!a || !b || b < a) return;
    try {
      F = await found(x.id, a, b);
      const items = [
        ...F.punches.map(p => row('punches/' + p.id, `Clock-in ${esc(dLabel(dayKey(p.inMs)))} ${esc(t12(payIn(p)))} – ${p.outMs ? esc(t12(p.outMs)) : 'on the clock'}`, `${p.outMs ? h2(hoursOf(p)) + ' h' : ''}${p.status === 'deleted' ? ' · already deleted (hidden)' : ''}`)),
        ...F.leave.map(l => row('leave/' + l.id, `${esc(leaveName(l.kind))} ${esc(dLabel(l.day))}`, `${h2(l.hrs)} h${l.note ? ' · ' + esc(l.note) : ''}`)),
        ...F.lreq.map(r => row('leavereq/' + r.id, `Time-off request ${esc(rangeTxt(r))}`, `${esc(ASK[r.kind] || r.kind)} · ${esc(r.status)}`)),
        ...F.ts.map(t => row('tsheets/' + t.id, `Timesheet approval, pay period starting ${esc(dLabel(t.period))}`, t.fin ? 'approved' : 'not approved')),
      ];
      $('#erL').innerHTML = items.join('') || '<p class="muted small">Nothing in those dates.</p>';
    } catch (e) { $('#erL').innerHTML = `<p class="small">${esc(errText(e))}</p>`; }
  };
  $('#erA').onchange = $('#erB').onchange = draw; draw();
  $('#erAll').onclick = () => $$('[data-er]').forEach(c => { c.checked = true; }); $('#erNone').onclick = () => $$('[data-er]').forEach(c => { c.checked = false; });
}
/* ---------- Employee setup: the pay & time part (the office app puts it in the one Employee setup form) ----------
   No SIN and no rate of pay are kept. */
const albertaVac = hired => { if (!hired) return null; const y = (Date.now() - atMid(hired).getTime()) / (365.25 * DAY); return y >= 5 ? 120 : y >= 1 ? 80 : 0; };
export function empTimeHTML(x) {
  const t = ptime(x), sc = t.sched || { days: [], start: '' }, uses = (T.cfg.users || []).includes(x.id), av = albertaVac(t.hired);
  return `<h4 class="esec">Pay &amp; time</h4>
    <div class="two"><div><label class="f" for="ptPay">Pay</label><select id="ptPay"><option value="hourly">Hourly</option><option value="salary" ${t.pay === 'salary' ? 'selected' : ''}>Salary</option></select></div>
      <div><label class="f" for="ptHire">Hire date</label><input id="ptHire" type="date" value="${esc(t.hired || '')}"></div></div>
    <label class="chk" style="margin-top:8px"><input type="checkbox" id="ptUse" ${uses ? 'checked' : ''}> Uses the time clock in the crew app</label>
    <label class="chk" style="margin-top:4px"><input type="checkbox" id="ptGate" ${t.noGate ? '' : 'checked'}> Must clock in before pre-use, repair requests and starting routes or sites</label>
    <p class="small muted" id="ptSalNote" style="margin:2px 0 0" ${t.pay === 'salary' ? '' : 'hidden'}>Salaried: their hours are tracked if they use the time clock, and overtime is paid only if you pick it below. No stat holiday pay unless they work the stat (then the hours worked are paid at 1.5×).</p>
    <label class="f" for="ptOt">Overtime</label><select id="ptOt">${Object.entries(OT_TXT).map(([k, l]) => `<option value="${k}" ${t.ot === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
    <p class="small muted" style="margin:2px 0 0">Banked: overtime goes into their bank 1 for 1 (written agreement needed), taken later as days off in lieu at 1× or paid out at 1.5× within 6 months.</p>
    <label class="f">Usual work days</label><div>${[1, 2, 3, 4, 5, 6, 0].map(d => `<label class="chk"><input type="checkbox" data-wd="${d}" ${sc.days.includes(d) ? 'checked' : ''}> ${WD[d]}</label>`).join(' ')}</div>
    <div class="thelp"><button class="btn sm" type="button" id="ptMF">Mon–Fri</button><button class="btn sm" type="button" id="ptMS">Mon–Sat</button><button class="btn sm" type="button" id="ptNone">Clear days</button></div>
    <label class="f" for="ptSt">Usual start time</label><input id="ptSt" type="time" value="${esc(sc.start || '')}">
    <h4 class="esec">Time off allowances (per calendar year)</h4>
    <div class="two"><div><label class="f" for="ptV">Vacation hours</label><input id="ptV" type="number" step="1" min="0" value="${+t.vacHrs || ''}">
        <div class="small muted" id="ptVHint">${av == null ? 'Alberta minimum: 2 weeks (80 h) after 1 year, 3 weeks (120 h) after 5 years.' : `Alberta minimum for their time here: <b>${av} h</b>${av ? '' : ' (under 1 year)'}.`}</div></div>
      <div><label class="f" for="ptSk">Paid sick hours a year</label><input id="ptSk" type="number" step="1" min="0" value="${+t.sickHrs || ''}"><div class="small muted">Resets Jan 1. Blank or 0: no paid sick days (sick hours are recorded, not paid). Past this, sick hours are recorded, not paid.</div></div></div>
    <div class="two"><div><label class="f" for="ptB">Banked overtime brought forward (h)</label><input id="ptB" type="number" step="0.25" min="0" value="${+t.bankStart || ''}"></div>
      <div><label class="f" for="ptBd">As of (end of the pay period it was earned)</label><input id="ptBd" type="date" value="${esc(t.bankAsOf || '')}"></div></div>
    <label class="chk" style="margin-top:8px"><input type="checkbox" id="ptSO" ${t.statOk ? 'checked' : ''}> Qualifies for stat holiday pay (worked 30+ days in the last 12 months, including before this app)</label>
    <h4 class="esec">Payroll export</h4>
    <label class="f" for="ptQ">Name in QuickBooks <span class="muted small">exactly as in the QuickBooks employee list</span></label><input id="ptQ" value="${esc(t.qbName || '')}" placeholder="${esc(x.name || '')}">
    ${x.id ? `<h4 class="esec">Time clock security</h4>
    ${(fc => `<p class="small" style="margin:4px 0">🙂 <b>Face check:</b> ${!fc ? 'not set up yet' : fc.declined ? `said no thanks ${esc(day(fc.at))}: selfies instead` : fc.desc ? `reference set ${esc(day(fc.at))}${fc.checked ? '' : ' <span class="tag amber">not checked yet</span>'}` : 'agreed, reference not set yet'}${fc ? ` <button class="link small" type="button" id="ptFace">Delete face data</button>` : ''}</p>`)(T.faces.find(y => y.id === x.id))}
    ${(dv => `<p class="small" style="margin:4px 0">📱 <b>Phone:</b> ${dv ? `${esc(dv.label || 'registered')} since ${esc(day(dv.at))}${dv.ask ? ' <span class="tag amber">asked for a new phone</span>' : ''} <button class="link small" type="button" id="ptDev">Reset</button>` : 'none yet: the first phone they sign in on becomes theirs.'}</p>`)(T.devs.find(y => y.id === x.id))}
    ${OX.owner && OX.owner() ? `<p class="small" style="margin:4px 0">🧹 <button class="link small" type="button" id="ptErase">Erase test time records…</button> <span class="muted">Jody only.</span></p>` : ''}` : ''}`;
}
export const timeUsersList = () => (T.cfg && T.cfg.users) || [];
export function empTimeWire(x) {
  timeHelp($('#ptSt'), { picks: ['05:00', '06:00', '06:30', '07:00', '07:30', '08:00'] });
  const setDays = ds => $$('[data-wd]').forEach(c => { c.checked = ds.includes(+c.dataset.wd); });
  $('#ptMF').onclick = () => setDays([1, 2, 3, 4, 5]); $('#ptMS').onclick = () => setDays([1, 2, 3, 4, 5, 6]); $('#ptNone').onclick = () => setDays([]);
  $('#ptPay').onchange = () => { $('#ptSalNote').hidden = $('#ptPay').value !== 'salary'; if ($('#ptPay').value === 'salary' && $('#ptOt').value === 'pay') $('#ptOt').value = 'none'; };
  $('#ptHire').onchange = () => { const av = albertaVac($('#ptHire').value); $('#ptVHint').innerHTML = av == null ? 'Alberta minimum: 2 weeks (80 h) after 1 year, 3 weeks (120 h) after 5 years.' : `Alberta minimum for their time here: <b>${av} h</b>${av ? '' : ' (under 1 year)'}.`; if (!$('#ptV').value && av) $('#ptV').value = av; };
  if (!x || !x.id) return;
  const re = $('#ptErase'); if (re) re.onclick = () => eraseTime(x);
  const rf = $('#ptFace'); if (rf) twoTap(rf, 'Tap again to delete their face data', () => OX.backend.del('faces/' + x.id).then(() => { rf.parentElement.textContent = '🙂 Face data deleted. They’ll be asked again at their next clock-in.'; toast('Face data deleted'); }).catch(e => toast(errText(e), 'bad')));
  const rd = $('#ptDev'); if (rd) twoTap(rd, 'Tap again to reset their phone', () => OX.backend.del('devices/' + x.id).then(() => { rd.parentElement.textContent = '📱 Phone reset: their next sign-in becomes their phone.'; toast('Phone reset'); }).catch(e => toast(errText(e), 'bad')));
}
export function empTimeRead() {
  const days = $$('[data-wd]').filter(c => c.checked).map(c => +c.dataset.wd), start = $('#ptSt').value, pay = $('#ptPay').value;
  return { time: { pay, ot: $('#ptOt').value, clock: pay === 'salary' && $('#ptUse').checked, sched: days.length && start ? { days, start } : null, hired: $('#ptHire').value || '',
    bankStart: Math.max(0, +$('#ptB').value || 0), bankAsOf: $('#ptBd').value || '', vacHrs: Math.max(0, +$('#ptV').value || 0), sickHrs: Math.max(0, +$('#ptSk').value || 0), statOk: $('#ptSO').checked, qbName: $('#ptQ').value.trim(), noGate: !$('#ptGate').checked },
    uses: $('#ptUse').checked };
}
// Saves the pay & time settings and adds or removes them from the time clock users list.
export async function empTimeSave(pid, r) {
  const px = OX.people().find(y => y.id === pid), keep = { ...((px && px.time) || {}), ...r.time };
  await OX.backend.update('people/' + pid, { time: keep });
  const users = T.cfg.users || [], has = users.includes(pid);
  if (r.uses !== has) await OX.backend.set('meta/time', { users: r.uses ? [...users, pid] : users.filter(u => u !== pid) }, { merge: true });
}
function personTime(x) {
  if (OX.editPerson) return OX.editPerson(x);   // the office app's Employee setup form
  OX.dialog(`Pay & time: ${x.name}`, empTimeHTML(x), [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async d => { try { await empTimeSave(x.id, empTimeRead()); d.close(); toast('Saved'); } catch (e) { toast(errText(e), 'bad'); } } }]);
  empTimeWire(x);
}

/* ---------- Office: phones and selfies ---------- */
async function phoneOk(kind, pid) {
  const d = T.devs.find(x => x.id === pid); if (!d || !d.ask) return;
  const logE = { kind, label: d.ask.label || '', askAt: d.ask.at || null, from: d.label || '', by: OX.me(), at: Date.now() };
  const data0 = kind === 'ok' ? { dev: d.ask.id, label: d.ask.label, at: Date.now(), by: OX.me(), ask: null, ids: [], prev: { dev: d.dev || null, label: d.label || '', at: d.at || null } }
    : kind === 'both' ? { ids: [...(d.ids || []), d.ask.id].filter((v, i, a) => a.indexOf(v) === i), ask: null, okBy: OX.me(), okAt: Date.now() } : { ask: null, refused: { ...d.ask, by: OX.me(), at2: Date.now() } };
  const data = { ...data0, log: [...(d.log || []), logE].slice(-30) };
  try { await OX.backend.update('devices/' + pid, data); toast(kind === 'ok' ? `That’s now ${pn(pid).split(' ')[0]}’s phone` : kind === 'both' ? 'OK: both count as their phone' : 'Kept their phone'); } catch (e) { toast(errText(e), 'bad'); }
}
// Selfies load only when shown (they're small photos kept apart from the time records).
function fillSelfies(root) {
  $$('img[data-sf]', root).forEach(async img => {
    const id = img.dataset.sf;
    if (!(id in T.sf)) { T.sf[id] = null; try { const d = await OX.backend.get('selfies/' + id); T.sf[id] = d ? d.data : ''; } catch (e) { T.sf[id] = ''; } }
    if (T.sf[id]) { img.src = T.sf[id]; img.onclick = () => showSelfie(id); } else img.remove();
  });
}
function showSelfie(id) {
  const r = T.punches.concat(T.open).find(x => x.id === id);
  OX.dialog(`Selfie: ${r ? pn(r.personId) : ''}`, `<img src="${T.sf[id]}" alt="Selfie" style="max-width:100%;border-radius:10px;display:block;margin:0 auto">
    ${r ? `<p class="small muted">Clocked in ${esc(day(r.inMs))} ${esc(t12(r.inMs))}${r.inAt ? ' at ' + esc(r.inAt) : ''}${r.devLabel ? ' · ' + esc(r.devLabel) : ''}.</p>` : ''}`, [{ label: 'Close' }]);
}
async function request(kind, id) {
  const r = T.punches.concat(T.open, T.recent || []).find(x => x.id === id); if (!r) return;
  if (kind === 'edit') return punchForm(r);
  if (locked(r.personId, r.inMs)) return toast('That timesheet is approved or the pay period is closed.', 'bad');
  if (kind === 'fin') { const fin = r.outReq && r.outReq.finish; if (!fin) return;
    try { await OX.backend.update('punches/' + id, { outMs: fin, outReq: { ...r.outReq, ok: true, by: OX.me(), at: Date.now() }, edits: [...(r.edits || []), { by: OX.me(), at: Date.now(), note: `Forgot to clock out: set to their finish time ${t12(fin)} (${r.outReq.note || ''})` }] }); toast('OK’d with their finish time'); } catch (e) { toast(errText(e), 'bad'); } return; }
  if (kind === 'ook') { try { await OX.backend.update('punches/' + id, { outReq: { ...r.outReq, ok: true, by: OX.me(), at: Date.now() } }); toast('OK’d'); } catch (e) { toast(errText(e), 'bad'); } return; }
  const req = { ...r.req, ok: kind !== 'no', by: OX.me(), at: Date.now() }, data = { req };
  if (kind === 'start') data.payIn = r.reqStart;
  try { await OX.backend.update('punches/' + id, data); toast(kind === 'no' ? 'Marked not OK: those hours don’t count' : 'OK’d'); } catch (e) { toast(errText(e), 'bad'); }
}
function punchForm(r, dayK) {
  const isNew = !r;
  if (r && locked(r.personId, r.inMs)) return toast('That timesheet is approved or the pay period is closed.', 'bad');
  OX.dialog(isNew ? 'Add a missed punch' : `Change times: ${pn(r.personId)}`, `${isNew ? `<label class="f" for="pfP">Person</label><select id="pfP">${people().filter(x => ptime(x).pay !== 'salary' || ptime(x).clock || T.sheet === x.id).map(x => `<option value="${x.id}" ${T.sheet === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>` : ''}
    <div class="two"><div><label class="f" for="pfI">Clock in</label><input id="pfI" type="datetime-local" value="${r ? dtVal(payIn(r)) : dayK ? dayK + 'T07:00' : ''}"></div>
      <div><label class="f" for="pfO">Clock out</label><input id="pfO" type="datetime-local" value="${r && r.outReq && r.outReq.finish && r.outReq.ok == null ? dtVal(r.outReq.finish) : r && r.outMs ? dtVal(r.outMs) : ''}"></div></div>
    ${r && r.payIn ? `<p class="small muted">Clocked in on the phone at ${esc(t12(r.inMs))}; paid from ${esc(t12(r.payIn))}.</p>` : ''}
    ${r && (r.inAt || r.outAt || r.outReq) ? `<p class="small muted">Phone: in at ${esc(r.inAt || 'unknown place')}${r.outMs ? `, out ${r.outAt ? 'at ' + esc(r.outAt) : r.outM != null ? far(r.outM) + ' from the nearest shop or job site' : 'with no GPS'}` : ''}.${r.outReq ? ` Their note: “${esc(r.outReq.note)}”` : ''}</p>` : ''}
    ${OTR.lunchAfter && OTR.lunchMin ? `<p class="small muted" style="margin:6px 0">Shifts of ${OTR.lunchAfter} h and over have ${OTR.lunchMin} min unpaid lunch taken off.</p>` : ''}
    <label class="f" for="pfN">Reason (kept with the record)</label><input id="pfN" placeholder="e.g. forgot to clock out, confirmed with Art">
    ${(r && r.edits || []).length ? `<p class="small muted">Changes: ${r.edits.map(e => esc(`${pn(e.by).split(' ')[0]} ${day(e.at)}: ${e.note}`)).join(' · ')}</p>` : ''}`,
    [...(r && OX.owner && OX.owner() ? [{ label: 'Erase for good', cls: 'danger', two: 'Tap again to erase for good', run: async d => {
      try { await OX.backend.batch([{ op: 'delete', path: 'punches/' + r.id }, ...(r.selfie ? [{ op: 'delete', path: 'selfies/' + r.id }] : [])]); back(d); toast('Erased for good'); } catch (e) { toast(errText(e), 'bad'); }
    } }] : []),
    ...(r ? [{ label: 'Delete', cls: 'danger', two: 'Tap again to delete', run: async d => {
      const note = $('#pfN').value.trim(); if (!note) return toast('Add a reason', 'bad');
      try { await OX.backend.update('punches/' + r.id, { status: 'deleted', edits: [...(r.edits || []), { by: OX.me(), at: Date.now(), note: 'Deleted: ' + note }] }); back(d); toast('Deleted'); } catch (e) { toast(errText(e), 'bad'); }
    } }] : []), { label: 'Cancel', run: back }, { label: 'Save', cls: 'primary', run: async d => {
      const i = $('#pfI').value, o = $('#pfO').value, note = $('#pfN').value.trim();
      if (!i) return toast('Enter the clock-in time', 'bad'); if (!note) return toast('Add a reason', 'bad');
      const inMs = r && dtVal(payIn(r)) === i ? payIn(r) : new Date(i).getTime(), outMs = !o ? null : r && r.outMs && dtVal(r.outMs) === o ? r.outMs : new Date(o).getTime();
      if (outMs && outMs <= inMs) return toast('Clock-out must be after clock-in', 'bad');
      if (outMs && outMs - inMs > 24 * HR) return toast('That’s over 24 hours. Check the dates.', 'bad');
      const pid = r ? r.personId : $('#pfP').value; if (locked(pid, inMs)) return toast('That pay period is approved for them or closed.', 'bad');
      const edit = { by: OX.me(), at: Date.now(), note };
      try {
        if (r) await OX.backend.update('punches/' + r.id, { payIn: inMs !== r.inMs ? inMs : null, outMs, status: outMs ? 'closed' : 'open', ...(r.req && r.req.ok == null ? { req: { ...r.req, ok: true, by: OX.me(), at: Date.now() } } : {}), ...(outPending(r) ? { outReq: { ...r.outReq, ok: true, by: OX.me(), at: Date.now() } } : {}), edits: [...(r.edits || []), edit] });
        else await OX.backend.set('punches/' + OX.backend.newId(), { personId: pid, inMs, outMs, status: outMs ? 'closed' : 'open', src: 'office', inAt: '', outAt: '', inGeo: null, outGeo: null, req: null, edits: [edit] });
        back(d); toast('Saved');
      } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  timeHelp($('#pfI'), { now: true }); timeHelp($('#pfO'), { now: true });
  function back(d) { if (T.sheet) openSheet(T.sheet); else d.close(); }
}
// Change one absence: its type, day, hours or note. Back to the timesheet after.
function leaveEdit(l) {
  const back = d => T.sheet ? openSheet(T.sheet) : d.close();
  OX.dialog('Change absence · ' + (OX.people().find(x => x.id === l.personId) || {}).name, `<label class="f" for="leK">Type</label><select id="leK">${Object.entries(LV()).map(([k, lb]) => `<option value="${esc(k)}" ${l.kind === k ? 'selected' : ''}>${esc(lb)}</option>`).join('')}${l.kind in LV() ? '' : `<option value="${esc(l.kind)}" selected>${esc(l.kind)}</option>`}</select>
    <div class="two"><div><label class="f" for="leD">Day</label><input id="leD" type="date" value="${esc(l.day)}"></div><div><label class="f" for="leH">Hours</label><input id="leH" type="number" step="0.25" min="0" max="24" value="${+l.hrs || 0}"></div></div>
    <label class="f" for="leN">Note</label><input id="leN" value="${esc(l.note || '')}"><p class="small muted">Entered by ${esc((OX.people().find(x => x.id === l.by) || {}).name || l.by || '')}${l.at ? ' · ' + esc(new Date(l.at).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })) : ''}</p>`,
    [{ label: 'Cancel', run: back }, { label: 'Save', cls: 'primary', run: async d => {
      const kind = $('#leK').value, day = $('#leD').value, hrs = +$('#leH').value; if (!day || !(hrs > 0)) return toast('Pick the day and hours', 'bad');
      if (locked(l.personId, atMid(day).getTime()) || locked(l.personId, atMid(l.day).getTime())) return toast('That’s in an approved or closed pay period.', 'bad');
      if (kind === 'banked' && l.kind !== 'banked') { const x = OX.people().find(y => y.id === l.personId), free = x ? bankFree(x, T.tsheets, bankLeave(), T.cfg.anchor) : 0; if (hrs > free + 0.001) return toast(`Only ${h2(free)} h in the bank`, 'bad'); }
      try { await OX.backend.update('leave/' + l.id, { kind, day, hrs, note: $('#leN').value.trim(), edBy: OX.me(), edAt: Date.now() }); toast('Absence changed'); back(d); } catch (e) { toast(errText(e), 'bad'); } } }]);
}
// From the calendar: open that person's timesheet on the pay period with that absence, and point at the day.
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-lvgo]'); if (!b) return; const [pid, day] = b.dataset.lvgo.split('|'); showLeave(pid, day); });
export function showLeave(pid, day) {
  if (!T.cfg) return false; const P = periodOf(atMid(day).getTime(), T.cfg.anchor);
  if (!T.P || T.P.key !== P.key) setPeriod(P);
  setTimeout(() => { openSheet(pid); setTimeout(() => { const r = document.getElementById('tsd-' + day); if (r) { r.scrollIntoView({ block: 'center' }); r.classList.add('flash'); setTimeout(() => r.classList.remove('flash'), 2500); } }, 300); }, T.P && T.P.key === P.key ? 0 : 900);
  return true;
}
function leaveForm(pid, kind) {
  const today = ymd(new Date());
  OX.dialog(kind === 'banked' ? 'Day off in lieu' : 'Absence', `<label class="f" for="lvP">Person</label><select id="lvP">${people().map(x => `<option value="${x.id}" ${pid === x.id ? 'selected' : ''}>${esc(x.name)}${ptime(x).pay === 'salary' ? ' (salary)' : ''}</option>`).join('')}</select>
    <label class="f" for="lvK">Kind</label><select id="lvK">${Object.entries(LV()).map(([k, l]) => `<option value="${k}" ${kind === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
    <div class="two"><div><label class="f" for="lvA">From</label><input id="lvA" type="date" value="${today}"></div><div><label class="f" for="lvB">To</label><input id="lvB" type="date" value="${today}"></div></div>
    <div class="two"><div><label class="f" for="lvH">Hours per day</label><input id="lvH" type="number" step="0.25" min="0" max="24" value="8"></div><div><label class="chk" style="margin-top:28px"><input type="checkbox" id="lvW" checked> Weekdays only</label></div></div>
    <label class="f" for="lvN">Note (optional)</label><input id="lvN">
    <p class="small muted" id="lvBank"></p>`,
    [{ label: 'Cancel', run: d => T.sheet ? openSheet(T.sheet) : d.close() }, { label: 'Save', cls: 'primary', run: async d => {
      const who = $('#lvP').value, kind = $('#lvK').value, a = $('#lvA').value, b = $('#lvB').value || a, hrs = +$('#lvH').value, wk = $('#lvW').checked;
      if (!a || !(hrs > 0)) return toast('Pick the date and hours', 'bad');
      const ks = []; for (let dd = atMid(a); ymd(dd) <= b; dd = addDays(dd, 1)) if (!wk || (dd.getDay() % 6)) ks.push(ymd(dd));
      if (!ks.length) return toast('No days in that range', 'bad'); if (ks.length > 31) return toast('Enter at most 31 days at a time', 'bad');
      if (ks.some(k => locked(who, atMid(k).getTime()))) return toast('Part of that is in an approved or closed pay period.', 'bad');
      if (kind === 'banked') {   // a day off in lieu can't take more than is in their bank
        const x = OX.people().find(y => y.id === who), free = x ? bankFree(x, T.tsheets, bankLeave(), T.cfg.anchor) : 0;
        if (ks.length * hrs > free + 0.001) return toast(`Only ${h2(free)} h in ${x ? x.name.split(' ')[0] + '’s' : 'their'} bank. Enter ${h2(free)} h or less, or use vacation or unpaid for the rest.`, 'bad');
      }
      const note = $('#lvN').value.trim();
      try { await OX.backend.batch(ks.map(k => ({ op: 'set', path: 'leave/' + OX.backend.newId(), data: { personId: who, day: k, kind, hrs, note, by: OX.me(), at: Date.now() } })));
        toast(`Added ${ks.length} day${ks.length > 1 ? 's' : ''} of ${leaveName(kind).toLowerCase()}`); if (T.sheet) openSheet(T.sheet); else d.close(); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  const showBank = () => { const x = OX.people().find(y => y.id === $('#lvP').value); $('#lvBank').innerHTML = $('#lvK').value === 'banked' && x ? `<b>${esc(x.name.split(' ')[0])} has ${h2(bankFree(x, T.tsheets, bankLeave(), T.cfg.anchor))} h free in their bank</b> (after days off in lieu already booked).` : ''; };
  $('#lvP').onchange = $('#lvK').onchange = showBank; showBank();
}
function shiftForm() {
  const hourly = people().filter(x => (ptime(x).pay !== 'salary' || ptime(x).clock) && ((T.cfg.users || []).includes(x.id) || T.punches.some(q => q.personId === x.id)));
  OX.dialog('Schedule a shift', `<p class="small muted">For one-off start times (a weekend cleanup, an early start). Snow dispatch start times already count; no need to add them here.</p>
    <label class="f" for="sfS">Start</label><input id="sfS" type="datetime-local">
    <label class="f" for="sfN">What for (optional)</label><input id="sfN" placeholder="e.g. Saturday yard cleanup">
    <label class="f" for="sfW">Start at</label><select id="sfW"><option value="">The shop (4605 1st Street SE)</option>${Object.values(OX.sites ? OX.sites() : {}).filter(x => x.active !== false && x.lat != null).sort((a, b) => a.name.localeCompare(b.name)).map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select>
    <p class="small muted" style="margin:2px 0 0">Pick a job site to let them clock in there instead of at the shop.</p>
    <label class="f">Who <span class="small muted">(tick one person or as many as you need)</span></label>
    <div class="thelp"><button class="btn sm" type="button" id="sfAll">Everyone</button><button class="btn sm" type="button" id="sfNone">Clear</button></div>
    <div class="tecrew">${hourly.map(x => `<label class="chk"><input type="checkbox" data-sfp="${x.id}"> ${esc(x.name)}</label>`).join('')}</div><div id="sfCnt" class="small muted"></div>`,
    [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async d => {
      const s = $('#sfS').value, who = $$('[data-sfp]').filter(c => c.checked).map(c => c.dataset.sfp);
      if (!s || !who.length) return toast('Pick a start time and at least one person', 'bad');
      try { await OX.backend.set('shifts/' + OX.backend.newId(), { startMs: new Date(s).getTime(), people: who, note: $('#sfN').value.trim(), startSite: $('#sfW').value || '', by: OX.me() }); d.close(); toast('Shift scheduled'); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  timeHelp($('#sfS'), { picks: ['05:00', '06:00', '06:30', '07:00', '07:30', '08:00'] });
  const cnt = () => { const n = $$('[data-sfp]').filter(c => c.checked).length; $('#sfCnt').textContent = n ? `${n} ${n === 1 ? 'person' : 'people'} picked` : ''; };
  $$('[data-sfp]').forEach(c => c.onchange = cnt);
  $('#sfAll').onclick = () => { $$('[data-sfp]').forEach(c => { c.checked = true; }); cnt(); }; $('#sfNone').onclick = () => { $$('[data-sfp]').forEach(c => { c.checked = false; }); cnt(); };
}
async function saveTs(pid, data) { const cur = tsOf(pid) || {}; await OX.backend.set('tsheets/' + tsId(pid), { personId: pid, period: T.P.key, notes: cur.notes || [], ...data }, { merge: true }); }
async function approve(pid, level) {
  const x = OX.people().find(y => y.id === pid), { s, mine } = sheetOf(x);
  if (level === 'fin' && mine.some(pending)) return toast('OK or refuse the waiting clock-ins first', 'bad');
  if (level === 'fin' && mine.some(p => p.status === 'open')) return toast(`${x.name.split(' ')[0]} is still clocked in. Set the clock-out first.`, 'bad');
  if (level === 'fin' && s.bankUsed > bankInfo(x, T.tsheets, T.cfg.anchor).bal + 0.001) return toast(`${x.name.split(' ')[0]} has ${h2(s.bankUsed)} h of days off in lieu but only ${h2(bankInfo(x, T.tsheets, T.cfg.anchor).bal)} h in the bank. Change the extra to vacation or unpaid first.`, 'bad');
  const snap = JSON.parse(JSON.stringify({ ...s, weeks: undefined }));
  try { await saveTs(pid, level === 'fin' ? { fin: { by: OX.me(), at: Date.now() }, snap } : { ops: { by: OX.me(), at: Date.now() } }); toast(level === 'fin' ? 'Approved and locked' : 'Operations OK saved'); return true; } catch (e) { toast(errText(e), 'bad'); }
}
async function approveAll(rows) {
  let ok = 0; const skip = [];
  for (const r of rows) {
    if (r.mine.some(pending) || r.mine.some(p => p.status === 'open') || r.s.bankUsed > bankInfo(r.x, T.tsheets, T.cfg.anchor).bal + 0.001) { skip.push(r.x.name.split(' ')[0]); continue; }
    const snap = JSON.parse(JSON.stringify({ ...r.s, weeks: undefined }));
    try { await saveTs(r.x.id, { fin: { by: OX.me(), at: Date.now() }, snap }); ok++; } catch (e) { skip.push(r.x.name.split(' ')[0]); }
  }
  toast(`Approved ${ok}${skip.length ? `. Not yet: ${skip.join(', ')} (still clocked in, waiting for an OK, or more days off in lieu than their bank)` : ''}`, skip.length ? 'bad' : '');
}

function openSheet(pid, quiet) {
  needStat();
  T.sheet = pid;
  const x = OX.people().find(y => y.id === pid); if (!x) return;
  const ts = tsOf(pid), { s, days, flags, leave } = sheetOf(x), closedP = closedOf(T.P.key), lock = !!(ts && ts.fin) || !!closedP, b = bankInfo(x, T.tsheets, T.cfg.anchor), t = ptime(x);
  const P = T.P, rows = [0, 1].map(w => P.days.slice(w * 7, w * 7 + 7).map(k => days[k]).map(d => `<tr id="tsd-${d.k}" class="${holidaysIn(P).some(h => h.k === d.k) ? 'hol' : ''}"><td>${esc(dLabel(d.k))}${holidaysIn(P).filter(h => h.k === d.k).map(h => `<div class="small muted">${esc(h.name)}</div>`).join('')}</td>
    <td>${d.list.map(p => `<div class="${p.req && p.req.ok === false ? 'strike' : ''}">${lock ? '' : `<button type="button" class="tedit" data-pe="${p.id}" title="Click to change these times">`}${esc(t12(payIn(p)))} – ${p.outMs ? esc(t12(p.outMs)) + (dayKey(p.outMs) !== d.k ? ' <span class="small muted">next day</span>' : '') : '<i>on the clock</i>'}${lock ? '' : ' ✏️</button>'} <span class="small muted">${p.outMs ? h2(hoursOf(p)) + ' h' + (lunchOf(p) ? ` (${Math.round(lunchOf(p) * 60)} min lunch off)` : '') : ''}${p.src === 'office' && !p.inGeo ? ' · added by office' : ` · in ${p.inAt ? 'at ' + esc(p.inAt) : p.inM != null ? esc(far(p.inM)) + ' from shop/site' : '(no GPS)'}${p.outMs ? `, out ${p.outAt ? 'at ' + esc(p.outAt) : p.outM != null ? esc(far(p.outM)) + ' from shop/site' : '(no GPS)'}` : ''}`}</span>
      ${p.selfie ? ` <button class="link small" data-sfv="${p.id}" type="button">📷 photo</button>` : ''}${p.face ? (p.face.uv ? ' <span class="tag green">Face ID / fingerprint ✓</span>' : p.face.ok ? ' <span class="tag green">face ✓</span>' : p.face.enrolled ? ' <span class="tag grey">face reference set</span>' : p.face.err ? ' <span class="tag grey">face check didn’t run</span>' : p.face.none ? ' <span class="tag amber">no face found</span>' : ' <span class="tag red">face didn’t match</span>') : ''}${p.req && (p.req.why || []).includes('phone') ? ' <span class="tag amber">other phone</span>' : ''}${p.req && (p.req.why || []).includes('shared') ? ' <span class="tag red">shared phone</span>' : ''}${p.req && (p.req.why || []).includes('noselfie') ? ' <span class="tag grey">no selfie</span>' : ''}
      ${pending(p) ? ' <span class="tag amber">waiting for OK</span>' : ''}${p.req && p.req.ok === false ? ' <span class="tag red">not OK’d</span>' : ''}${(p.edits || []).length ? ' <span class="tag grey" title="' + esc(p.edits.map(e => e.note).join('\n')) + '">edited</span>' : ''}
</div>`).join('')}${d.shifts > 1 ? `<div class="small muted">${d.shifts} separate shifts: overtime is counted for each shift on its own</div>` : ''}${d.shLunch ? `<div class="small muted">${Math.round(d.shLunch * 60)} min lunch off the shift</div>` : ''}${lock ? '' : `<button type="button" class="link small" data-addday="${d.k}">+ add time</button>`}
      ${d.leave.map(l => `<div class="small">${esc(leaveName(l.kind))} ${h2(l.hrs)} h${l.note ? ' · ' + esc(l.note) : ''} ${lock ? '' : `<button class="link small" data-le="${l.id}" type="button">edit</button> <button class="link small" data-ld="${l.id}" type="button">remove</button>`}</div>`).join('')}</td>
    <td style="text-align:right">${hz(d.hrs)}${s.dayOT[d.k] ? `<div class="small" style="white-space:nowrap">${h2(s.dayOT[d.k])} h OT: ${lock ? `<b>${s.otChoice(d.k) === 'bank' ? 'banked' : 'paid'}</b>` : `<select class="otsel" data-otday="${d.k}" aria-label="Overtime on ${esc(dLabel(d.k))}"><option value="pay" ${s.otChoice(d.k) === 'pay' ? 'selected' : ''}>Pay 1.5×</option><option value="bank" ${s.otChoice(d.k) === 'bank' ? 'selected' : ''}>Bank</option></select>`}</div>` : ''}</td></tr>`).join('') + `<tr class="wk"><td colspan="2">Week ${w + 1}: ${h2(s.weeks[w].tot)} h worked${s.weeks[w].ot ? ` · ${h2(s.weeks[w].ot)} h overtime` : ''}</td><td></td></tr>`).join('');
  const notes = (ts && ts.notes) || [];
  const ord = T.order && T.order.includes(pid) ? T.order : OX.people().map(y => y.id), oi = ord.indexOf(pid), prevId = oi > 0 ? ord[oi - 1] : null, nextId = oi >= 0 && oi < ord.length - 1 ? ord[oi + 1] : null;
  const fl = new Set(flags.map(f => (P.days.find(k => f.startsWith(dLabel(k))) || ''))), maxH = Math.max(10, ...P.days.map(k => days[k].hrs));
  const cal = `<div class="tscal">${[0, 1].map(w => `<div class="tscw"><span class="small muted">Week ${w + 1} · ${h2(s.weeks[w].tot)} h</span><div class="tscd">${P.days.slice(w * 7, w * 7 + 7).map(k => { const dd = days[k], ot = s.dayOT[k] || 0, reg = dd.hrs - ot, lv = dd.leave.reduce((a, l) => a + (+l.hrs || 0), 0), hol = holidaysIn(P).find(h => h.k === k);
      return `<button type="button" class="tsday ${fl.has(k) ? 'flag' : ''} ${hol ? 'hol' : ''}" data-goday="${k}" title="${esc(dLabel(k))}${hol ? ' · ' + esc(hol.name) : ''}"><span class="dn">${esc(WD[atMid(k).getDay()])} ${atMid(k).getDate()}</span>
        <span class="bars"><i class="r" style="height:${reg / maxH * 100}%"></i><i class="o" style="height:${ot / maxH * 100}%"></i><i class="l" style="height:${Math.min(lv, maxH) / maxH * 100}%"></i></span>
        <span class="dh">${dd.hrs ? h2(dd.hrs) : lv ? (dd.leave[0].kind === 'sick' ? '🤒' : dd.leave[0].kind === 'vacation' ? '🌴' : dd.leave[0].kind === 'banked' ? '🏦' : dd.leave[0].kind === 'holiday' ? '🍁' : '·') : '–'}</span></button>`; }).join('')}</div></div>`).join('')}
    <div class="small muted tskey"><i class="r"></i> regular <i class="o"></i> overtime <i class="l"></i> absence · red outline = something to check · click a day to jump to it</div></div>`;
  const absences = s.sick + s.vacation + s.holiday + s.bankUsed;
  const cards = `<div class="tscards"><div><small>Regular</small><b>${h2(s.reg + s.statWorked)}</b>${s.statWorked ? `<small>${h2(s.statWorked)} on a stat (1.5×)</small>` : ''}</div>
    <div class="ot"><small>Overtime</small><b>${h2(s.ot)}</b><small>${h2(s.otPaid)} paid 1.5× · ${h2(s.banked)} banked</small></div>
    <div class="lv"><small>Absences</small><b>${h2(absences)}</b><small>${[['sick', 'sick'], ['vacation', 'vacation'], ['holiday', 'stat'], ['bankUsed', 'in lieu']].filter(([k]) => s[k]).map(([k, l]) => `${h2(s[k])} ${l}`).join(' · ') || 'none'}</small></div>
    <div class="tot"><small>Total paid</small><b>${h2(s.paid)}</b><small>${s.payout ? `incl. ${h2(s.payout)} bank paid out` : s.unpaid ? `${h2(s.unpaid)} unpaid not included` : 'hours'}</small></div></div>`;
  const body = `<div id="tsBody"><div class="tsnav"><button class="btn sm" type="button" id="shPrev" ${prevId ? '' : 'disabled'}>‹ ${prevId ? esc(pn(prevId).split(' ')[0]) : 'Previous'}</button><span class="small muted">${oi >= 0 ? `${oi + 1} of ${ord.length}` : ''}</span><button class="btn sm" type="button" id="shNext" ${nextId ? '' : 'disabled'}>${nextId ? esc(pn(nextId).split(' ')[0]) : 'Next'} ›</button></div>
    <div class="row" style="justify-content:space-between"><div><b>${esc(periodTxt(P))}</b><div class="small muted">${t.pay === 'salary' ? 'Salary' : 'Hourly'} · overtime ${esc(OT_TXT[t.ot].toLowerCase())}</div></div><div>${statusTxt(ts)}</div></div>
    ${flags.length ? `<div class="banner warn small" style="margin-top:8px"><b>To check before approving:</b><br>${flags.map(esc).join('<br>')}<div class="muted" style="margin-top:4px">These are reminders, not errors. Fix a time with Change times, or approve as is if it’s right.</div></div>` : ''}
    ${cal}${cards}
    <table class="t" style="margin-top:8px"><thead><tr><th>Day</th><th>Clock in – out ${lock ? '<span class="small muted">(approved: unlock to change)</span>' : '<span class="small muted">(click a time to change it)</span>'}</th><th style="text-align:right">Hours</th></tr></thead><tbody>${rows}</tbody></table>
    ${lock ? '' : '<div class="row" style="gap:6px;margin-top:6px"><button class="btn sm" id="shAddP" type="button">+ Missed punch</button><button class="btn sm" id="shAddL" type="button">+ Absence</button></div>'}
    <details style="margin-top:10px"><summary class="small"><b>Pay breakdown</b></summary><table class="t" style="margin-top:4px"><tbody>
      <tr><td>Regular</td><td style="text-align:right">${h2(s.reg)}</td></tr>
      ${s.statWorked ? `<tr><td>Worked on a stat holiday (1.5×)</td><td style="text-align:right">${h2(s.statWorked)}</td></tr>` : ''}
      <tr><td>Overtime (${h2(s.ot)} h)${(t.pay !== 'salary' || t.clock) && s.ot ? `: paid 1.5× <b>${h2(s.otPaid)}</b> · banked <b>${h2(s.banked)}</b>` : ''}</td><td style="text-align:right">${h2(s.otPaid)}</td></tr>
      ${['sick', 'sickNP', 'vacation', 'holiday', 'bankUsed', 'payout', 'unpaid'].map(k => s[k] ? `<tr><td>${esc({ sick: SICK_LBL(), sickNP: 'Sick (not paid)', vacation: 'Vacation', holiday: 'Stat holiday pay (regular rate)', bankUsed: 'Day off in lieu (banked, 1×)', payout: 'Bank paid out (1.5×)', unpaid: 'Unpaid / other (not paid)' }[k])}</td><td style="text-align:right">${h2(s[k])}</td></tr>` : '').join('')}
      <tr><td><b>Total paid hours</b></td><td style="text-align:right"><b>${h2(s.paid)}</b></td></tr></tbody></table></details>
    ${(s.stat || []).map(r => `<p class="small">🍁 ${esc(statTxt(r))}</p>`).join('')}${holidaysIn(P).length && !T.H && t.pay !== 'salary' ? '<p class="small muted">Working out stat holiday pay…</p>' : ''}
    ${s.ot || b.bal || t.ot === 'bank' ? `<div class="card" style="margin-top:10px;padding:10px"><b>Banked overtime</b> · balance from approved periods: <b>${h2(b.bal)} h</b>${(fr => { const booked = b.bal - fr; return ` · free to book: <b>${h2(fr)} h</b>${bankBooked(x) > b.bal + 0.001 ? ` <span class="tag red">overdrawn: ${h2(bankBooked(x))} h of days off in lieu booked</span>` : ''}`; })(bankFree(x, T.tsheets, bankLeave(), T.cfg.anchor))}
      ${b.lots.map(l => `<div class="small">${esc(l.what)}: ${h2(l.left)} h${l.exp ? ` · use by ${esc(day(l.exp))}` : ''}${l.exp && l.exp < Date.now() + 30 * DAY ? ' <span class="tag amber">use or pay out soon</span>' : ''}</div>`).join('')}
      ${lock ? '' : `${s.ot ? `<p class="small" style="margin:6px 0 2px">This period: <b>${h2(s.banked)} h</b> banked, <b>${h2(s.otPaid)} h</b> paid at 1.5×. Pick Pay or Bank for each day in the table above${t.ot === 'bank' ? ' (they’re set to bank by default)' : ' (they’re set to be paid by default)'}.</p>
        <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn sm" type="button" data-otall="bank">Bank all overtime</button><button class="btn sm" type="button" data-otall="pay">Pay all overtime</button>
        ${s.extraOT > 0 ? `<label class="small">${h2(s.extraOT)} h overtime from the ${OTR.rule === 'week44' ? 'weekly' : 'pay-period'} total: <select class="otsel" data-otextra="1"><option value="pay" ${((ts && ts.otExtra) || s.otDef) === 'pay' ? 'selected' : ''}>Pay 1.5×</option><option value="bank" ${((ts && ts.otExtra) || s.otDef) === 'bank' ? 'selected' : ''}>Bank</option></select></label>` : ''}</div>` : ''}
        <div class="row" style="gap:6px;margin-top:8px"><button class="btn sm" type="button" id="shLieu">+ Day off in lieu (from bank, 1×)</button><span class="small muted">Takes the hours out of their bank and pays them at their regular rate for that day.</span></div>
        <div class="two" style="margin-top:6px"><div><label class="f" for="shPay">Pay out from the bank (hrs, at 1.5×)</label><input id="shPay" type="number" step="0.25" min="0" value="${s.payout ? h2(s.payout) : ''}"></div><div><button class="btn sm" id="shBankSave" type="button" style="margin-top:26px">Save payout</button></div></div>`}</div>` : ''}
    <h3>Notes and questions</h3>${notes.map(n => `<div class="small"><b>${esc(pn(n.by).split(' ')[0])}</b> ${esc(day(n.at))} ${esc(t12(n.at))}${n.to === 'ops' ? ' <span class="tag blue">question for Ops</span>' : ''}: ${esc(n.text)}</div>`).join('') || '<p class="small muted">None.</p>'}
    <textarea id="shNote" rows="2" placeholder="${T.cfg.opsBy.length ? 'Ask the Operations Manager a question, or leave a note' : 'Add a note'}"></textarea>
    <div class="row" style="gap:6px;margin-top:4px">${T.cfg.opsBy.length ? '<button class="btn sm" id="shAsk" type="button">Ask Ops</button>' : ''}<button class="btn sm" id="shNoteB" type="button">${canOps() && openQ(ts) ? 'Answer' : 'Add note'}</button></div>
    ${ts && (ts.unlocks || []).length ? `<p class="small muted">Unlocked: ${ts.unlocks.map(u => esc(`${pn(u.by).split(' ')[0]} ${day(u.at)}: ${u.why}`)).join(' · ')}</p>` : ''}</div>`;
  const btns = [{ label: 'Print', run: () => printSheets([{ x, ...sheetOf(x), ts }]) }];
  if (lock && !closedP && canFin()) btns.push({ label: 'Unlock', run: () => unlock(pid) });
  if (!lock && canOps() && !(ts && ts.ops)) btns.push({ label: 'Ops OK', run: () => approve(pid, 'ops') });
  if (!lock && canFin()) btns.push({ label: T.cfg.opsBy.length && !(ts && ts.ops) ? 'Approve (skip Ops)' : 'Approve', cls: nextId ? '' : 'primary', run: () => approve(pid, 'fin') });
  if (!lock && canFin() && nextId) btns.push({ label: `Approve & next ›`, cls: 'primary', run: async () => { if (await approve(pid, 'fin')) openSheet(nextId); } });
  if (lock && nextId) btns.push({ label: `Next: ${pn(nextId).split(' ')[0]} ›`, run: () => openSheet(nextId) });
  btns.push({ label: 'Close', run: d => { T.sheet = null; d.close(); } });
  const d = OX.dialog(`Timesheet: ${x.name}`, body, btns); d.classList.add('wide', 'drawer');
  if (!d._tsClose) { d._tsClose = true; d.addEventListener('close', () => { T.sheet = null; d.classList.remove('wide', 'drawer'); }); }
  $$('[data-pe]', d).forEach(b2 => b2.onclick = () => punchForm(T.punches.find(p => p.id === b2.dataset.pe)));
  if ($('#shPrev') && prevId) $('#shPrev').onclick = () => openSheet(prevId);
  if ($('#shNext') && nextId) $('#shNext').onclick = () => openSheet(nextId);
  $$('[data-goday]', d).forEach(b2 => b2.onclick = () => { const row = $('#tsd-' + b2.dataset.goday); if (row) { row.scrollIntoView({ behavior: 'smooth', block: 'center' }); row.classList.add('pulse'); setTimeout(() => row.classList.remove('pulse'), 1400); } });
  $$('[data-sfv]', d).forEach(b2 => b2.onclick = async () => { const id = b2.dataset.sfv; if (!T.sf[id]) { const x = await OX.backend.get('selfies/' + id).catch(() => null); T.sf[id] = x ? x.data : ''; } if (T.sf[id]) showSelfie(id); else toast('No selfie saved', 'bad'); });
  $$('[data-ld]', d).forEach(b2 => twoTap(b2, 'tap again', () => OX.backend.del('leave/' + b2.dataset.ld).catch(e => toast(errText(e), 'bad'))));
  $$('[data-le]', d).forEach(b2 => b2.onclick = () => { const l = (T.leave || []).concat(T.yleave || []).find(x => x.id === b2.dataset.le); if (l) leaveEdit(l); });
  if ($('#shAddP')) $('#shAddP').onclick = () => punchForm(null);
  $$('[data-addday]', d).forEach(b2 => b2.onclick = () => punchForm(null, b2.dataset.addday));
  if ($('#shAddL')) $('#shAddL').onclick = () => leaveForm(pid);
  if ($('#shLieu')) $('#shLieu').onclick = () => leaveForm(pid, 'banked');
  if ($('#shBankSave')) $('#shBankSave').onclick = async () => {
    const po = Math.max(0, +$('#shPay').value || 0);
    if (po > b.bal + 0.001) return toast(`Only ${h2(b.bal)} h in the bank`, 'bad');
    try { await saveTs(pid, { payout: po }); toast('Saved'); } catch (e) { toast(errText(e), 'bad'); }
  };
  // Overtime: pay or bank, day by day (saved straight away; the timesheet redraws with the new totals).
  const otSave = async (otDay, otExtra) => { try { await saveTs(pid, { otDay, ...(otExtra ? { otExtra } : {}), bankHrs: null }); toast('Overtime updated'); } catch (e) { toast(errText(e), 'bad'); } };
  $$('[data-otday]', d).forEach(sel => sel.onchange = () => otSave({ ...((ts && ts.otDay) || {}), [sel.dataset.otday]: sel.value }));
  $$('[data-otextra]', d).forEach(sel => sel.onchange = () => otSave({ ...((ts && ts.otDay) || {}) }, sel.value));
  $$('[data-otall]', d).forEach(b2 => b2.onclick = () => { const v = b2.dataset.otall, o = {}; Object.keys(s.dayOT).forEach(k => { o[k] = v; }); otSave(o, v); });
  const addNote = async to => { const text = $('#shNote').value.trim(); if (!text) return toast('Type the note first', 'bad');
    try { await saveTs(pid, { notes: [...notes, { by: OX.me(), at: Date.now(), text, to }] }); } catch (e) { toast(errText(e), 'bad'); } };
  if ($('#shAsk')) $('#shAsk').onclick = () => addNote('ops');
  $('#shNoteB').onclick = () => addNote('all');
}
function unlock(pid) {
  OX.dialog('Unlock timesheet', `<p>Unlocking lets you change ${esc(pn(pid))}’s hours for ${esc(periodTxt(T.P))}. If payroll already ran, fix it in QuickBooks too.</p><label class="f" for="ulW">Reason</label><input id="ulW">`,
    [{ label: 'Cancel', run: () => openSheet(pid) }, { label: 'Unlock', cls: 'danger', run: async () => {
      const why = $('#ulW').value.trim(); if (!why) return toast('Add a reason', 'bad'); const ts = tsOf(pid) || {};
      try { await saveTs(pid, { fin: null, ops: null, snap: null, unlocks: [...(ts.unlocks || []), { by: OX.me(), at: Date.now(), why }] }); openSheet(pid); toast('Unlocked'); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
}

/* ---------- QuickBooks Desktop timesheet import (IIF, TIMEACT) ----------
   One line per employee, day and payroll item, ready for File > Utilities > Import > IIF Files. Banked overtime isn't paid, so it
   isn't in the file. Employee names must match QuickBooks exactly (set "Name in QuickBooks" per person if they differ), and the
   payroll item names must match the items set up in QuickBooks (Time clock settings). */
function iifRows({ x, s, days, leave, ts }) {
  const P = T.P, q = T.cfg.qb || TIME_DEFAULT.qb, out = [], add = (k, item, h) => { if (h > 0.004) out.push({ k, item, h }); };
  const hol = new Set((s.stat || []).filter(r => r.prem > 0).map(r => r.k));
  let extra = s.extraOT; const extraPaid = ((ts && ts.otExtra) || s.otDef) === 'pay';
  const lastWorked = [...P.days].reverse().find(k => days[k].hrs > 0);
  P.days.forEach(k => {
    const d = days[k], ot = s.dayOT[k] || 0; let reg = d.hrs - ot;
    if (k === lastWorked && extra > 0) { const take = Math.min(extra, reg); reg -= take; if (extraPaid) add(k, q.ot, take); extra -= take; }
    if (hol.has(k)) { const st = Math.min(reg, 8); add(k, q.stat, st); reg -= st; }
    add(k, q.reg, reg);
    if (ot && s.otChoice(k) === 'pay') add(k, q.ot, ot);
  });
  (leave || []).forEach(l => add(l.day, { sick: q.sick, vacation: q.vac, holiday: q.statPay, banked: q.bank }[l.kind] || '', l.kind === 'unpaid' ? 0 : l.kind === 'sick' ? +((s.sickBy || {})[l.id] || 0) : +l.hrs || 0));
  (s.stat || []).filter(r => r.adw > 0).forEach(r => add(r.k, q.statPay, r.adw));
  if (s.payout > 0) add(P.days[13], q.payout, s.payout);
  return out.filter(r => r.item);
}
function exportIif(rows) {
  // Salaried pay is set up in QuickBooks: for them only overtime, stat hours worked and bank payouts go in the file.
  const P = T.P, ok = rows.filter(r => (ptime(r.x).pay !== 'salary' && (r.s.paid > 0 || r.s.payout > 0)) || (ptime(r.x).pay === 'salary' && (r.s.otPaid > 0 || r.s.statWorked > 0 || r.s.payout > 0)));
  if (!ok.length) return toast('No hourly paid hours in this pay period', 'bad');
  if (ok.some(r => !(r.ts && r.ts.fin))) toast('Some timesheets aren’t approved yet: they’re still in the file. Approve them first if this is for payroll.', 'bad');
  const dur = h => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
  const mdy = k => `${k.slice(5, 7)}/${k.slice(8, 10)}/${k.slice(2, 4)}`;
  const lines = ['!TIMEACT\tDATE\tJOB\tEMP\tITEM\tPITEM\tDURATION\tPROJ\tNOTE\tXFERTOPAYROLL\tBILLINGSTATUS'];
  ok.forEach(r => { const emp = ptime(r.x).qbName || r.x.name, q = T.cfg.qb || TIME_DEFAULT.qb, sal = ptime(r.x).pay === 'salary'; iifRows(r).filter(l => !sal || [q.ot, q.stat, q.payout].includes(l.item)).forEach(l => lines.push(['TIMEACT', mdy(l.k), '', emp, '', l.item, dur(l.h), '', 'HL time clock', 'Y', '0'].join('\t'))); });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/plain' }));
  a.download = `quickbooks-timesheets-${P.days[0]}-to-${P.days[13]}.iif`; a.click();
  toast(`IIF file made: ${lines.length - 1} time entries for ${ok.length} people`);
}
function exportCsv(rows) {
  const P = T.P, q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['Employee', 'Period start', 'Period end', 'Regular hours', 'Stat holiday worked (1.5x)', 'Overtime hours (1.5x)', 'Overtime banked (not paid now)', 'Sick hours (paid)', 'Sick hours (recorded, not paid)', 'Vacation hours', 'Stat holiday pay hours (regular rate)', 'Day off in lieu, banked (1x)', 'Bank paid out (1.5x)', 'Unpaid hours', 'Total paid hours', 'Banked balance', 'Status', 'Approved by', 'Approved on'];
  const lines = rows.filter(r => r.s.paid || r.s.banked || r.s.unpaid).map(({ x, s, ts }) => [x.name, P.days[0], P.days[13], h2(s.reg), h2(s.statWorked), h2(s.otPaid), h2(s.banked), h2(s.sick), h2(s.sickNP), h2(s.vacation), h2(s.holiday), h2(s.bankUsed), h2(s.payout), h2(s.unpaid), h2(s.paid),
    h2(bankInfo(x, T.tsheets, T.cfg.anchor).bal + (ts && ts.fin ? 0 : s.banked - s.bankUsed - s.payout)), ts && ts.fin ? 'Approved' : 'NOT APPROVED', ts && ts.fin ? pn(ts.fin.by) : '', ts && ts.fin ? new Date(ts.fin.at).toLocaleDateString() : ''].map(q).join(','));
  if (rows.some(r => !(r.ts && r.ts.fin) && r.s.paid)) toast('Some timesheets aren’t approved yet: they’re marked NOT APPROVED in the file', 'bad');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([[head.map(q).join(','), ...lines].join('\r\n')], { type: 'text/csv' }));
  a.download = `payroll-${P.days[0]}-to-${P.days[13]}.csv`; a.click();
}

// Payroll summary for the pay period: every employee on one page (landscape), with totals and sign-off lines.
const PRINT_CSS = `body{font:11.5px/1.35 system-ui,Segoe UI,Arial;margin:0;color:#14202b}.pg{padding:26px 32px;page-break-after:always}
  header{display:flex;gap:16px;align-items:center;border-bottom:3px solid #2f6b3a;padding-bottom:10px;margin-bottom:12px}header img{height:56px}
  h1{margin:0;font-size:20px;letter-spacing:.2px}.sub{color:#4a5a68}.co{margin-left:auto;text-align:right;font-size:11px;color:#4a5a68}.co b{display:block;font-size:14px;color:#14202b}
  table{width:100%;border-collapse:collapse;margin-top:6px}th{background:#eef3ef;color:#20412a;font-weight:700;border-bottom:2px solid #2f6b3a}th,td{padding:5px 6px;text-align:left;border-bottom:1px solid #dde3e8}
  .n{text-align:right;font-variant-numeric:tabular-nums}tr.tot td{font-weight:700;border-top:2px solid #2f6b3a;background:#f6f8f6}tr.wk td{background:#f2f4f6;font-weight:700}
  .tag{display:inline-block;padding:1px 6px;border-radius:9px;font-size:10px;font-weight:700}.ok{background:#e2f2e5;color:#1d6b2f}.no{background:#fde9e0;color:#a2410f}
  .kpis{display:flex;gap:10px;margin:8px 0 4px}.kpis div{border:1px solid #dde3e8;border-radius:8px;padding:6px 10px;min-width:110px}.kpis b{display:block;font-size:16px}
  .sig{display:flex;gap:24px;justify-content:space-between;margin-top:30px}.sig div{flex:1;border-top:1px solid #14202b;padding-top:4px;font-size:10.5px;color:#4a5a68}
  .foot{margin-top:14px;font-size:10px;color:#6b7a87}@page{margin:12mm}@media print{.pg{padding:0}}`;
const coHead = (title, sub) => { const co = OX.company ? OX.company() : {}; return `<header><img src="${new URL('logo.png', location.href).href}" alt=""><div><h1>${esc(title)}</h1><div class="sub">${sub}</div></div>
  <div class="co"><b>${esc(co.name || 'Heninger Landscaping')}</b>${esc(co.address || '4605 1st Street SE, Calgary AB')}<br>${esc(co.phone || '403-453-1466')}</div></header>`; };
function printSummary(rows) {
  if (!rows.length) return toast('No hours to print for this pay period', 'bad');
  const w = docWin(); if (!w) return toast('Allow pop-ups for this page to print', 'bad');
  const P = T.P, cols = [['reg', 'Regular'], ['statWorked', 'Stat worked 1.5×'], ['otPaid', 'OT paid 1.5×'], ['banked', 'OT banked'], ['sick', SICK_LBL()], ['sickNP', 'Sick not paid'], ['vacation', 'Vacation'], ['holiday', 'Stat pay'], ['bankUsed', 'Day off in lieu'], ['payout', 'Bank paid out'], ['paid', 'Total paid']];
  const tot = k => rows.reduce((a, r) => a + (+r.s[k] || 0), 0), ok = rows.filter(r => r.ts && r.ts.fin).length;
  const body = `<section class="pg">${coHead('Payroll summary', `${esc(periodTxt(P))} · biweekly pay period`)}
    <div class="kpis"><div>Employees<b>${rows.length}</b></div><div>Total paid hours<b>${h2(tot('paid'))}</b></div><div>Overtime paid<b>${h2(tot('otPaid'))} h</b></div><div>Overtime banked<b>${h2(tot('banked'))} h</b></div><div>Approved<b>${ok} of ${rows.length}</b></div></div>
    <table><thead><tr><th>Employee</th>${cols.map(([, l]) => `<th class="n">${l}</th>`).join('')}<th class="n">Bank balance</th><th class="n">Outside schedule</th><th>Status</th></tr></thead><tbody>
    ${rows.map(({ x, s, ts }) => `<tr><td><b>${esc(x.name)}</b></td>${cols.map(([k]) => `<td class="n">${s[k] ? h2(s[k]) : '–'}</td>`).join('')}<td class="n">${h2(bankInfo(x, T.tsheets, T.cfg.anchor).bal + (ts && ts.fin ? 0 : s.banked - s.bankUsed - s.payout))}</td><td class="n">${s.outside.length || '–'}</td>
      <td>${ts && ts.fin ? `<span class="tag ok">Approved</span> ${esc(pn(ts.fin.by).split(' ')[0])}` : '<span class="tag no">Not approved</span>'}</td></tr>`).join('')}
    <tr class="tot"><td>Totals</td>${cols.map(([k]) => `<td class="n">${h2(tot(k))}</td>`).join('')}<td></td><td class="n">${rows.reduce((a, r) => a + r.s.outside.length, 0)}</td><td></td></tr></tbody></table>
    ${rows.some(r => r.s.outside.length) ? `<h3 style="margin:14px 0 4px;font-size:13px">Worked outside schedule</h3><table><thead><tr><th>Employee</th><th>Week 1</th><th>Week 2</th></tr></thead><tbody>${rows.filter(r => r.s.outside.length).map(({ x, s }) => `<tr><td><b>${esc(x.name)}</b></td>${[0, 1].map(w => `<td>${s.outside.filter(o => P.days.indexOf(o.k) >= w * 7 && P.days.indexOf(o.k) < w * 7 + 7).map(o => esc(`${dLabel(o.k)} ${t12(o.ms)} (${o.why})`)).join('<br>') || '–'}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="foot">Clock-ins more than ${esc(T.cfg.early)} minutes before their start time, or with no start time from the office (no schedule, shift or dispatch).</p>` : ''}
    <p class="foot">Overtime: hours ${esc(otTxt())}, whichever gives more. Hours are paid from clock-in to clock-out. Printed ${esc(new Date().toLocaleString())}.</p>
    <div class="sig"><div>Prepared by</div><div>Approved by (Operations)</div><div>Approved by (Office / payroll)</div></div></section>`;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Payroll summary ${esc(P.days[0])}</title><style>${PRINT_CSS}@page{size:landscape}</style></head><body>${body}<script>setTimeout(()=>print(),400)<\/script></body></html>`);
  w.document.close();
}
function printSheets(rows) {
  if (!rows.length) return toast('No hours to print for this pay period', 'bad');
  const w = docWin(); if (!w) return toast('Allow pop-ups for this page to print timesheets', 'bad');
  const P = T.P, logo = new URL('logo.png', location.href).href, co = OX.company ? OX.company() : {};
  const page = ({ x, s, days, ts }) => `<section class="pg">${coHead('Timesheet', `<b>${esc(x.name)}</b> · ${esc(periodTxt(P))}`)}
    <table><thead><tr><th>Day</th><th>Clock in</th><th>Clock out</th><th>Notes</th><th class="n">Regular</th><th class="n">OT</th><th class="n">Hours</th></tr></thead><tbody>
    ${[0, 1].map(wk => P.days.slice(wk * 7, wk * 7 + 7).map(k => days[k]).map(d => { const ps = d.list.filter(counted), ot = s.dayOT[d.k] || 0; return (ps.length ? ps : [null]).map((p, i) => `<tr><td>${i ? '' : esc(dLabel(d.k))}</td><td>${p ? esc(t12(payIn(p))) : ''}</td><td>${p ? esc(t12(p.outMs)) : ''}</td><td>${esc([...(p && p.src === 'office' ? ['Added by office'] : []), ...(p && (p.edits || []).length ? ['Time changed by office'] : []), ...(!i ? d.leave.map(l => LEAVE[l.kind] + ' ' + h2(l.hrs) + ' h') : []), ...(!i ? (s.stat || []).filter(r => r.k === d.k).map(r => r.name) : [])].join(' · '))}</td>
      <td class="n">${!i && d.hrs ? h2(d.hrs - ot) : ''}</td><td class="n">${!i && ot ? h2(ot) + (s.otChoice(d.k) === 'bank' ? ' <span class="tag ok">bank</span>' : '') : ''}</td><td class="n">${p ? h2(hoursOf(p)) : ''}</td></tr>`).join(''); }).join('') + `<tr class="wk"><td colspan="4">Week ${wk + 1}</td><td class="n">${h2(s.weeks[wk].tot - P.days.slice(wk * 7, wk * 7 + 7).reduce((a, k) => a + (s.dayOT[k] || 0), 0))}</td><td class="n">${h2(P.days.slice(wk * 7, wk * 7 + 7).reduce((a, k) => a + (s.dayOT[k] || 0), 0))}</td><td class="n">${h2(s.weeks[wk].tot)}</td></tr>`).join('')}</tbody></table>
    ${s.extraOT > 0 ? `<p class="foot">Plus ${h2(s.extraOT)} h overtime from the ${OTR.rule === 'week44' ? 'weekly' : 'pay-period'} total (over ${OTR.rule === 'week44' ? '44 a week' : '88 in the pay period'}), not tied to one day.</p>` : ''}
    <table class="tot"><tbody><tr><td>Regular</td><td class="n">${h2(s.reg)}</td></tr>${s.statWorked ? `<tr><td>Worked on a stat (1.5×)</td><td class="n">${h2(s.statWorked)}</td></tr>` : ''}<tr><td>Overtime paid (1.5×)</td><td class="n">${h2(s.otPaid)}</td></tr><tr><td>Overtime banked</td><td class="n">${h2(s.banked)}</td></tr>
      ${s.sick ? `<tr><td>${SICK_LBL()}</td><td class="n">${h2(s.sick)}</td></tr>` : ''}${s.sickNP ? `<tr><td>Sick (not paid)</td><td class="n">${h2(s.sickNP)}</td></tr>` : ''}${s.vacation ? `<tr><td>Vacation</td><td class="n">${h2(s.vacation)}</td></tr>` : ''}${s.holiday ? `<tr><td>Stat holiday pay</td><td class="n">${h2(s.holiday)}</td></tr>` : ''}${s.bankUsed ? `<tr><td>Day off in lieu (banked, 1×)</td><td class="n">${h2(s.bankUsed)}</td></tr>` : ''}${s.payout ? `<tr><td>Bank paid out (1.5×)</td><td class="n">${h2(s.payout)}</td></tr>` : ''}
      <tr><th>Total paid hours</th><th class="n">${h2(s.paid)}</th></tr></tbody></table>
    ${s.outside.length ? `<p class="foot"><b>Outside schedule:</b> ${s.outside.map(o => esc(`${dLabel(o.k)} ${t12(o.ms)} (${o.why})`)).join(' · ')}</p>` : ''}
    <div class="appr">${ts && ts.fin ? `<span class="tag ok">✓ Approved</span> by <b>${esc(pn(ts.fin.by))}</b> on ${esc(day(ts.fin.at))} ${esc(t12(ts.fin.at))}` : '<span class="tag no">Not approved yet</span>'}${ts && ts.ops ? ` · Operations OK by <b>${esc(pn(ts.ops.by))}</b> on ${esc(day(ts.ops.at))}` : ''}${closedOf(P.key) ? ' · 🔒 Pay period closed' : ''}</div></section>`;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Timesheets ${esc(P.days[0])}</title><style>${PRINT_CSS}.tot{width:55%;margin-left:auto}.appr{margin-top:18px;padding-top:8px;border-top:1px solid #dde3e8}@page{size:portrait}body{max-width:780px;margin:0 auto}</style></head><body>${rows.map(page).join('')}<script>setTimeout(()=>print(),400)<\/script></body></html>`);
  w.document.close();
}

// For "My day": what's waiting in the Time Clock, and leave for the shared calendar.
export function timeFlags() {
  if (!T.P) return null;
  const reqs = T.punches.concat(T.open).filter((v, i, a) => a.findIndex(y => y.id === v.id) === i).filter(p => p.req && p.req.ok == null && p.status !== 'deleted').length;
  const outs = T.punches.concat(T.recent || []).filter((v, i, a) => a.findIndex(y => y.id === v.id) === i).filter(outPending).length, stale = T.open.filter(o => Date.now() - o.inMs > 14 * HR).length;
  const faces = T.faces.filter(f => f.desc && !f.checked).length, devs = T.devs.filter(d => d.ask && d.ask.id !== d.dev).length, lreq = T.lreq.filter(r => r.status === 'pending').length;
  return { review: reqs + outs + faces + devs, stale, lreq, onNow: T.open.filter(o => Date.now() - o.inMs <= 14 * HR).length };
}
export const timeLeaveAll = () => ({ leave: T.yleave || [], lreq: T.lreq || [] });

/* ---------- Clock-in checks: who clocked in or out without the proper steps, over any dates ----------
   Reads what each punch already records (req.why / outReq.why, face, GPS, office edits). Nothing new is saved. */
const CK_IN = [['nouv', 'Skipped Face ID / fingerprint'], ['noselfie', 'No selfie'], ['face', 'Face didn’t match'], ['noface', 'No face in photo'], ['nogps', 'No GPS'], ['far', 'Away from shop / site'], ['early', 'Too early'], ['nosched', 'No start time'], ['phone', 'Other phone'], ['shared', 'Shared phone'], ['office', 'Forgot to clock in (office added it)']];
const CK_OUT = [['forgot', 'Forgot to clock out'], ['outnogps', 'No GPS'], ['outfar', 'Away from shop / site'], ['fixed', 'Times changed by the office'], ['long', 'Shift 14 h or more']];
const CKL = Object.fromEntries([...CK_IN, ...CK_OUT]);
function ckOf(p) {
  const off = p.src === 'office', i = new Set(off ? ['office'] : ((p.req && p.req.why) || [])), o = new Set((p.outReq && p.outReq.why) || []), ed = !off && (p.edits || []).length > 0;
  if (!off && !p.inGeo && p.inM == null) i.add('nogps');
  if (p.outMs && !off && !p.outGeo && p.outM == null && !o.has('forgot')) o.add(ed ? 'fixed' : 'outnogps');
  if (ed && !o.has('forgot')) o.add('fixed');
  if (p.outMs && p.outMs - p.inMs >= 14 * HR) o.add('long');
  return { i: [...i].filter(k => CKL[k]), o: [...o].filter(k => CKL[k]) };
}
const ckRange = () => { const c = T.ck || (T.ck = { days: 30 }); const to = new Date((c.to || ymd(new Date())) + 'T23:59:59').getTime(); const from = c.from ? new Date(c.from + 'T00:00:00').getTime() : to - c.days * DAY; return { from, to, key: from + '|' + to }; };
/* ---------- Clock watch: clock-in habits against the work they did ----------
   For time clock users, from their sites, quick jobs and field tickets (visits) and their punches:
   • Still on the clock: more than CW.min minutes between finishing their last site / ticket and clocking out (or now, if still on).
   • Worked, not clocked in: time on a site or ticket that no clock-in covers (15 min or more).
   • Clocked out, still on a site: a site they started is still open after they clocked out. */
const CW = { days: 1, min: 60, data: null, key: '', busy: false, only: '' };
function cwRange() { const t = atMid(ymd(new Date())).getTime() + DAY, f = t - CW.days * DAY; return { from: f, to: t, key: f + '-' + t }; }
function cwLoad() {
  const r = cwRange(); if (CW.key === r.key && (CW.data || CW.busy)) return;
  CW.key = r.key; CW.busy = true; CW.data = null;
  Promise.all([OX.backend.list('punches', [['inMs', '>=', r.from - DAY], ['inMs', '<', r.to]]), OX.backend.list('visits', [['startMs', '>=', r.from - DAY], ['startMs', '<', r.to]])])
    .then(([ps, vs]) => { if (CW.key !== r.key) return; CW.data = { ps: ps.filter(p => p.status !== 'deleted'), vs: vs.filter(v => v.status !== 'cancelled' && v.status !== 'deleted' && v.startMs) }; CW.busy = false; OX.draw(); })
    .catch(e => { CW.busy = false; CW.data = { ps: [], vs: [] }; toast(errText(e), 'bad'); });
}
function cwFind() {
  const r = cwRange(), users = new Set(T.cfg.users || []), now = Date.now(), out = [], { ps, vs } = CW.data;
  const siteOf = v => v.siteName || ((OX.sites ? OX.sites() : {})[v.siteId] || {}).name || (v.crewTk ? 'Field ticket' : 'Site');
  for (const pid of users) {
    const P = ps.filter(p => p.personId === pid).sort((a, b) => payIn(a) - payIn(b)), V = vs.filter(v => (v.crew || []).includes(pid)).sort((a, b) => a.startMs - b.startMs);
    for (const p of P) {
      const a = payIn(p), b = p.outMs || now; if (b < r.from || a >= r.to) continue;
      const mine = V.filter(v => v.startMs < b && (v.endMs || now) > a);
      const openV = mine.find(v => !v.endMs && v.status !== 'done');
      if (openV && p.outMs) out.push({ pid, k: 'site', ms: p.outMs, why: `Clocked out at ${t12(p.outMs)} but ${siteOf(openV)} (started ${t12(openV.startMs)}) is still open`, live: true });
      const done = mine.filter(v => v.endMs), last = done.length ? Math.max(...done.map(v => v.endMs)) : 0;
      if (!openV && last && b - last > CW.min * 60e3) {
        const lv = done.find(v => v.endMs === last);
        out.push({ pid, k: 'late', ms: last, live: !p.outMs, why: `${p.outMs ? 'Clocked out ' + t12(p.outMs) : 'Still on the clock now'}: ${hm(b - last)} after finishing ${siteOf(lv)} at ${t12(last)}` });
      }
    }
    for (const v of V) {
      const a = v.startMs, b = v.endMs || now; if (b < r.from || a >= r.to) continue;
      let covered = 0; P.forEach(p => { covered += Math.max(0, Math.min(b, p.outMs || now) - Math.max(a, payIn(p))); });
      const miss = (b - a) - covered;
      if (miss >= 15 * 60e3) out.push({ pid, k: 'noclock', ms: a, live: !v.endMs, why: `${siteOf(v)} ${t12(a)}${v.endMs ? '–' + t12(v.endMs) : ' (still open)'}: ${hm(miss)} not covered by a clock-in` });
    }
    // every clock-in / clock-out that missed a check: away from the shop or a site, no GPS, no Face ID / fingerprint, other or shared phone…
    for (const p of P) {
      if (p.inMs < r.from || p.inMs >= r.to) continue; const c = ckOf(p);
      if (c.i.length) out.push({ pid, k: 'ci', ms: p.inMs, live: false, why: `Clock-in ${t12(p.inMs)}${p.inAt ? ' at ' + p.inAt : ''}: ${c.i.map(x => CKL[x]).join(', ')}` });
      if (c.o.length) out.push({ pid, k: 'co', ms: p.outMs || p.inMs, live: false, why: `Clock-out ${p.outMs ? t12(p.outMs) : ''}${p.outAt ? ' at ' + p.outAt : ''}: ${c.o.map(x => CKL[x]).join(', ')}` });
    }
  }
  return out.sort((x, y) => (y.live - x.live) || y.ms - x.ms);
}
const CW_K = { late: ['amber', 'Still on the clock'], noclock: ['red', 'Worked, not clocked in'], site: ['amber', 'Clocked out, site still open'], ci: ['red', 'Clock-in check missed'], co: ['amber', 'Clock-out check missed'] };
function cwHTML(rows) {
  if (!rows.length) return '<p class="muted small">Nothing found for these days. 👍</p>';
  return `<div style="overflow-x:auto"><table class="t"><thead><tr><th>Crew member</th><th>Day</th><th>What</th><th>Details</th></tr></thead><tbody>${rows.map(x => `<tr${x.live ? ' style="background:#fff3e0"' : ''}><td><b>${esc(pn(x.pid))}</b>${x.live ? ' <span class="tag red">now</span>' : ''}</td><td>${esc(day(x.ms))}</td><td><span class="tag ${CW_K[x.k][0]}">${esc(CW_K[x.k][1])}</span></td><td>${esc(x.why)}</td></tr>`).join('')}</tbody></table></div>`;
}
function cwView() {
  cwLoad();
  const head = `<div class="card"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><div><h3 style="margin:0">⏰ Clock watch</h3><p class="small muted" style="margin:2px 0 0">Clock-ins that don’t match their sites, quick jobs and field tickets, and every clock-in or clock-out that missed a check (away from the shop, no GPS, no Face ID, someone else’s phone…).</p></div>
    <div class="row" style="gap:6px;align-items:center;flex-wrap:wrap">${[[1, 'Today'], [7, '7 days'], [14, '14 days']].map(([n, l]) => `<button type="button" class="btn sm ${CW.days === n ? 'primary' : ''}" data-cwd="${n}">${l}</button>`).join('')}
    <label class="small" for="cwMin">Flag after</label><input id="cwMin" type="number" min="15" max="240" step="15" value="${CW.min}" style="width:70px"><span class="small">min</span><button class="btn sm" type="button" id="cwRe">↻</button><button class="btn sm" type="button" id="cwPr">🖨 Print</button></div></div></div>`;
  if (!CW.data) return head + '<p class="muted">Loading…</p>';
  const all = cwFind(), rows = CW.only ? all.filter(x => x.k === CW.only) : all, n = k => all.filter(x => x.k === k).length;
  const chips = `<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px"><button type="button" class="btn sm ${!CW.only ? 'primary' : ''}" data-cwk="">All ${all.length}</button>${Object.entries(CW_K).map(([k, [, l]]) => `<button type="button" class="btn sm ${CW.only === k ? 'primary' : ''}" data-cwk="${k}">${esc(l)} ${n(k)}</button>`).join('')}</div>`;
  return head + `<div class="card">${chips}${cwHTML(rows)}<p class="small muted" style="margin:8px 0 0">Still on the clock: more than ${CW.min} min between finishing their last site or ticket and clocking out. Driving back to the yard counts here, so set the minutes to fit.</p></div>`;
}
function cwWire(p) {
  $$('[data-cwd]', p).forEach(b => b.onclick = () => { CW.days = +b.dataset.cwd; OX.draw(); });
  $$('[data-cwk]', p).forEach(b => b.onclick = () => { CW.only = b.dataset.cwk; OX.draw(); });
  if ($('#cwMin', p)) $('#cwMin', p).onchange = e => { CW.min = Math.max(15, +e.target.value || 60); OX.draw(); };
  if ($('#cwRe', p)) $('#cwRe', p).onclick = () => { CW.key = ''; OX.draw(); };
  if ($('#cwPr', p)) $('#cwPr', p).onclick = () => { if (!CW.data) return; const w = docWin(); if (!w) return toast('Allow pop-ups for this page to print', 'bad');
    const r = cwRange(); w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Clock watch</title><style>${PRINT_CSS}@page{size:landscape}</style></head><body><section class="pg">${coHead('Clock watch', esc(day(r.from)) + ' to ' + esc(day(r.to - DAY)))}${cwHTML(cwFind().filter(x => !CW.only || x.k === CW.only))}</section><script>setTimeout(()=>print(),400)<\/script></body></html>`); w.document.close(); };
}
function qrPosters() {
  const w = docWin(); if (!w) return toast('Allow pop-ups for this page to print', 'bad');
  const base = new URL('./', location.href).href.replace(/admin\.html.*$/, ''), c = T.cfg;
  const yards = [{ name: (shopPin(c).name || 'Shop') }, ...(c.yards || [])];
  const pg = y => `<section class="pg qp">${coHead('Time clock', y.name)}<h1>⏱ Clock in &amp; clock out here</h1>
    <div class="qr">${qrSvg(base + '?clock=' + encodeURIComponent(y.name))}</div>
    <ol><li>Open your phone’s camera and point it at the code.</li><li>Tap the link, sign in if it asks.</li><li>Tap <b>Clock in</b> when you start, <b>Clock out</b> when you’re done.</li></ol>
    <p class="foot">Your location and Face ID / fingerprint are checked when you clock in and out. Take your 30 min lunch on shifts of 5 h or more.</p></section>`;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Clock-in QR posters</title><style>${PRINT_CSS}@page{size:letter portrait;margin:0.4in}.qp{text-align:center}.qp h1{font-size:34px;margin:18px 0 10px}.qp .qr{width:5.2in;height:5.2in;margin:10px auto}.qp .qr svg{width:100%;height:100%}.qp ol{text-align:left;font-size:18px;max-width:6in;margin:14px auto;line-height:1.5}.qp .foot{font-size:14px}</style></head><body>${yards.map(pg).join('')}<script>setTimeout(()=>print(),500)<\/script></body></html>`);
  w.document.close();
}
function ckLoad() {
  const r = ckRange(), c = T.ck; if (c.key === r.key && (c.data || c.busy)) return;
  c.key = r.key; c.busy = true; c.data = null;
  OX.backend.list('punches', [['inMs', '>=', r.from], ['inMs', '<=', r.to]]).then(ps => { if (c.key !== r.key) return; c.data = ps.filter(p => p.status !== 'deleted'); c.busy = false; OX.draw(); })
    .catch(e => { c.busy = false; c.data = []; toast(errText(e), 'bad'); });
}
function ckRows(kind) {
  const by = {};
  (T.ck.data || []).forEach(p => { const k = ckOf(p)[kind], r = by[p.personId] || (by[p.personId] = { pid: p.personId, shifts: 0, bad: 0, n: {} }); r.shifts++; if (k.length) r.bad++; k.forEach(x => { r.n[x] = (r.n[x] || 0) + 1; }); });
  return Object.values(by).sort((a, b) => b.bad / b.shifts - a.bad / a.shifts || b.bad - a.bad || pn(a.pid).localeCompare(pn(b.pid)));
}
function ckTable(kind, cols) {
  const rows = ckRows(kind), used = cols.filter(([k]) => rows.some(r => r.n[k]));
  if (!rows.length) return '<p class="muted small">No shifts in these dates.</p>';
  return `<div style="overflow-x:auto"><table class="t"><thead><tr><th>Crew member</th><th class="n">Shifts</th><th class="n">With a problem</th>${used.map(([, l]) => `<th class="n">${esc(l)}</th>`).join('')}</tr></thead><tbody>
    ${rows.map(r => { const pc = Math.round(r.bad / r.shifts * 100); return `<tr><td><button type="button" class="link" data-ckp="${esc(r.pid)}"><b>${esc(pn(r.pid))}</b></button></td><td class="n">${r.shifts}</td><td class="n">${r.bad ? `<span class="tag ${pc >= 50 ? 'red' : 'amber'}">${r.bad} · ${pc}%</span>` : '<span class="tag green">0</span>'}</td>${used.map(([k]) => `<td class="n">${r.n[k] || '–'}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>
    ${used.length ? '' : '<p class="small muted">No problems in these dates.</p>'}`;
}
const ckWhere = (at, m, geo, off) => off ? 'added by office' : at ? esc(at) : m != null ? esc(far(m)) + ' from shop/site' : geo ? 'GPS, not near a site' : 'no GPS';
function ckDetail(pid) {
  const ps = (T.ck.data || []).filter(p => p.personId === pid).sort((a, b) => b.inMs - a.inMs);
  const tag = k => `<span class="tag ${['face', 'shared', 'office', 'forgot', 'noselfie', 'nogps', 'outnogps'].includes(k) ? 'red' : 'amber'}">${esc(CKL[k])}</span>`;
  const okBy = q => q && q.ok != null ? `<div class="small muted">${q.ok ? 'OK’d' : 'Not OK’d'} by ${esc(pn(q.by || '').split(' ')[0] || '?')}</div>` : q && q.ok == null ? '<div class="small muted">Waiting for the office</div>' : '';
  return `<table class="t"><thead><tr><th>Date</th><th>Clock in</th><th>Clock-in problems</th><th>Clock out</th><th>Clock-out problems</th></tr></thead><tbody>${ps.map(p => { const c = ckOf(p), off = p.src === 'office';
    const id = off ? '' : p.face && p.face.uv ? 'Face ID ✓' : p.face && p.face.ok ? 'face ✓' : p.face && p.face.enrolled ? 'face reference set' : p.selfie ? 'selfie' : '';
    return `<tr><td>${esc(day(p.inMs))}</td><td>${esc(t12(payIn(p)))}<div class="small muted">${ckWhere(p.inAt, p.inM, p.inGeo, off)}${id ? ' · ' + id : ''}</div></td><td>${c.i.map(tag).join(' ') || '<span class="muted">–</span>'}${p.req && p.req.note ? `<div class="small"><i>“${esc(p.req.note)}”</i></div>` : ''}${okBy(p.req)}</td>
      <td>${p.outMs ? esc(t12(p.outMs)) + `<div class="small muted">${ckWhere(p.outAt, p.outM, p.outGeo, off)} · ${h2(hoursOf(p))} h</div>` : '<i>on the clock</i>'}</td><td>${c.o.map(tag).join(' ') || '<span class="muted">–</span>'}${p.outReq && p.outReq.note ? `<div class="small"><i>“${esc(p.outReq.note)}”</i></div>` : ''}${okBy(p.outReq)}${(p.edits || []).length ? `<div class="small muted">${(p.edits || []).map(e => esc(`${pn(e.by).split(' ')[0]}: ${e.note}`)).join('<br>')}</div>` : ''}${askHTML(p)}</td></tr>`; }).join('') || '<tr><td colspan="5" class="muted">No shifts.</td></tr>'}</tbody></table>`;
}
// What the person's phone did at each clock-in / clock-out attempt (from clocktries), for the dates shown.
const TRY_STEP = { tap: k => k === 'in' ? 'Tapped Clock in' : 'Tapped Clock out', already: () => 'Already clocked in (nothing new saved)', nogps: () => 'Phone gave no location: “Your location is off” screen',
  retry: () => 'Tapped Try again', still: () => 'Tapped Still not working', cancel: k => k === 'in' ? 'Cancelled: did NOT clock in' : 'Cancelled: did NOT clock out', note: () => 'Sent a note to the office',
  saved: () => '✓ Saved', savefail: () => '✗ Didn’t save', forgot: () => 'Told the app they forgot to clock out' };
const TRY_WHY = { far: 'away from the start place', nogps: 'no location', early: 'before start time', nosched: 'no start time', phone: 'not their phone', shared: 'shared phone', outfar: 'away from the shop and every site', outnogps: 'no location' };
function triesFor(pid) { const c = T.ck, r = ckRange(); c.tries = c.tries || {}; const k = pid + '|' + r.key;
  if (!c.tries[k]) { c.tries[k] = { busy: true, list: [] }; OX.backend.list('clocktries', [['personId', '==', pid]]).then(l => { c.tries[k] = { list: l.filter(x => x.at >= r.from && x.at <= r.to).sort((a, b) => b.at - a.at) }; OX.draw(); }).catch(e => { c.tries[k] = { list: [], err: errText(e) }; OX.draw(); }); }
  return c.tries[k]; }
function triesHTML(pid) {
  const t = triesFor(pid); if (t.busy) return '<p class="small muted">Loading…</p>'; if (t.err) return `<p class="small muted">Couldn’t load: ${esc(t.err)}</p>`;
  if (!t.list.length) return '<p class="small muted">Nothing recorded for these dates. (Attempts are recorded from Dec 22, 2026, once their phone has the update.)</p>';
  const loc = x => !x.geo ? '<span style="color:#b8323a">no location</span>' : x.geo.acc > 500 ? `<span style="color:#8a5a00">rough location only (±${x.geo.acc >= 1000 ? (x.geo.acc / 1000).toFixed(1) + ' km' : x.geo.acc + ' m'})</span>${x.near ? `, ${x.m} m from ${esc(x.near)}` : ''}` : `±${x.geo.acc} m${x.near ? `, ${x.m} m from ${esc(x.near)}` : ''}`;
  return `<table class="t"><thead><tr><th>When</th><th></th><th>What happened</th><th>Location</th><th>Phone</th></tr></thead><tbody>${t.list.map(x => { const bad = /cancel|savefail|nogps|still/.test(x.step), good = x.step === 'saved';
    return `<tr><td style="white-space:nowrap">${esc(day(x.at))} ${esc(t12(x.at))}</td><td>${x.kind === 'in' ? 'In' : 'Out'}</td><td style="${bad ? 'color:#b8323a;font-weight:600' : good ? 'color:#1e7b45' : ''}">${esc((TRY_STEP[x.step] || (() => x.step))(x.kind))}${(x.why || []).length && x.step !== 'saved' ? ` <span class="small muted">(${esc(x.why.map(w => TRY_WHY[w] || w).join(', '))})</span>` : ''}${x.err ? `<div class="small">${esc(x.err)}</div>` : ''}${x.note ? `<div class="small"><i>“${esc(x.note)}”</i></div>` : ''}</td><td class="small">${loc(x)}</td><td class="small muted">${esc(x.label || '')}</td></tr>`; }).join('')}</tbody></table>`;
}
const AUTO_NOTE = /^(Camera wouldn’t work|Didn’t use Face ID \/ fingerprint)$/;
function ckComments(pid) {
  const L = [];
  (T.ck.data || []).filter(p => !pid || p.personId === pid).forEach(p => { const c = ckOf(p);
    if (p.req && p.req.note) L.push({ p, at: p.inMs, kind: 'Clock in', text: p.req.note, auto: AUTO_NOTE.test(p.req.note), tags: c.i });
    if (p.outReq && p.outReq.note) L.push({ p, at: p.outMs || p.inMs, kind: 'Clock out', text: p.outReq.note, auto: AUTO_NOTE.test(p.outReq.note), tags: c.o });
    askThread({ kind: 'punch', id: p.id }).forEach(({ reps }) => reps.filter(x => x.by === p.personId).forEach(x => L.push({ p, at: x.at, kind: 'Answer to the office', text: x.text, tags: [] }))); });
  return L.sort((a, b) => b.at - a.at);
}
function ckCommentsHTML(pid) {
  const L = ckComments(pid).filter(x => !x.auto || T.ck.auto);
  return `<table class="t"><thead><tr><th>When</th>${pid ? '' : '<th>Crew member</th>'}<th>At</th><th>Their comment</th><th>Problems</th></tr></thead><tbody>${L.map(x => `<tr><td style="white-space:nowrap">${esc(day(x.at))} ${esc(t12(x.at))}</td>${pid ? '' : `<td><button type="button" class="link" data-ckp="${esc(x.p.personId)}"><b>${esc(pn(x.p.personId))}</b></button></td>`}<td class="small">${esc(x.kind)}</td><td><i>“${esc(x.text)}”</i></td><td class="small">${x.tags.map(k => esc(CKL[k])).join(', ')}</td></tr>`).join('') || `<tr><td colspan="5" class="muted">No comments in these dates.</td></tr>`}</tbody></table>`;
}
function ckView() {
  ckLoad(); const c = T.ck, r = ckRange(), dv = ms => ymd(new Date(ms));
  const head = `<div class="card"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><div><h3 style="margin:0">Clock-in checks</h3><p class="small muted" style="margin:2px 0 0">Every shift where someone didn’t follow the clock-in or clock-out steps, even ones the office already OK’d.</p></div>
    <div class="row" style="gap:6px;align-items:center;flex-wrap:wrap">${[14, 30, 60, 90].map(n => `<button type="button" class="btn sm ${!c.from && c.days === n ? 'primary' : ''}" data-ckd="${n}">${n} days</button>`).join('')}<input type="date" id="ckF" value="${dv(r.from)}" style="width:auto" aria-label="From"><span class="small">to</span><input type="date" id="ckT" value="${dv(r.to)}" style="width:auto" aria-label="To"><button class="btn sm" id="ckPr" type="button">🖨 Print</button></div></div></div>`;
  if (!c.data) return head + '<p class="muted">Loading shifts…</p>';
  if (c.pid) return head + `<div class="card"><div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">${esc(pn(c.pid))}</h3><button class="btn sm" id="ckBack" type="button">‹ Everyone</button></div>${ckDetail(c.pid)}</div>
    <div class="card"><h3 style="margin-top:0">📱 What their phone did</h3><p class="small muted" style="margin-top:0">Every time they tapped Clock in or Clock out: where the phone said they were, any screen that stopped them, and whether they cancelled or it saved.</p>${triesHTML(c.pid)}</div>`;
  const nC = ckComments().filter(x => !x.auto).length;
  return head + `<div class="card"><h3 style="margin-top:0">Clock-in problems</h3>${ckTable('i', CK_IN)}</div><div class="card"><h3 style="margin-top:0">Clock-out problems</h3>${ckTable('o', CK_OUT)}</div>
    <div class="card"><div class="row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px"><h3 style="margin:0">Crew comments (${nC})</h3><label class="small" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="ckAuto" style="width:auto;margin:0" ${T.ck.auto ? 'checked' : ''}> also show the app’s automatic notes (camera wouldn’t work, no Face ID)</label></div><p class="small muted" style="margin:4px 0 8px">What they typed when they clocked in or out, and their answers to the office’s questions.</p>${ckCommentsHTML()}</div><p class="small muted">Tap a name to see each of their shifts, their notes and who OK’d them.</p>`;
}
function ckWire(p) {
  const c = T.ck;
  $$('[data-ckd]', p).forEach(b => b.onclick = () => { c.days = +b.dataset.ckd; c.from = c.to = null; OX.draw(); });
  const set = () => { const f = $('#ckF').value, t = $('#ckT').value; if (f && t && f <= t) { c.from = f; c.to = t; OX.draw(); } };
  if ($('#ckF')) { $('#ckF').onchange = set; $('#ckT').onchange = set; }
  $$('[data-ckp]', p).forEach(b => b.onclick = () => { c.pid = b.dataset.ckp; OX.draw(); });
  if ($('#ckBack')) $('#ckBack').onclick = () => { c.pid = null; OX.draw(); };
  if ($('#ckPr')) $('#ckPr').onclick = () => ckPrint();
  if ($('#ckAuto')) $('#ckAuto').onchange = e => { c.auto = e.target.checked; OX.draw(); };
}
function ckPrint() {
  const c = T.ck; if (!c.data) return; const w = docWin(); if (!w) return toast('Allow pop-ups for this page to print', 'bad');
  const r = ckRange(), sub = `${esc(day(r.from))} to ${esc(day(r.to))}`;
  const body = c.pid ? `<section class="pg">${coHead('Clock-in checks: ' + pn(c.pid), sub)}${ckDetail(c.pid)}<h3>What their phone did</h3>${triesHTML(c.pid)}<div class="sig"><div>Employee</div><div>Manager</div><div>Date</div></div></section>`
    : `<section class="pg">${coHead('Clock-in checks', sub)}<h3>Clock-in problems</h3>${ckTable('i', CK_IN)}<h3>Clock-out problems</h3>${ckTable('o', CK_OUT)}<h3>Crew comments</h3>${ckCommentsHTML()}<p class="foot">Counts every shift where a step was missed, including ones the office OK’d.</p></section>`;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Clock-in checks</title><style>${PRINT_CSS}@page{size:landscape}button.link{border:0;background:none;padding:0;font:inherit;color:inherit}.tag.red{background:#fde9e0;color:#a2410f}.tag.amber{background:#fff3d6;color:#8a5a00}.tag.green{background:#e2f2e5;color:#1d6b2f}.small{font-size:10px}.muted{color:#6b7a87}</style></head><body>${body}<script>setTimeout(()=>print(),400)<\/script></body></html>`);
  w.document.close();
}
