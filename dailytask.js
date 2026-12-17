// Daily tasks: one site, the same job on set days, no snow event (e.g. Faig's litter bin service at Willow Park Village).
// Each day's work is a normal site visit (visits/{id} with daily = the task id), so it has a field ticket, shows in Reports
// and keeps its own FLHA: the site's standing FLHA, which the worker confirms with one tap or updates with a note.
// meta/dailytasks = { tasks: [{ id, name, icon, siteId, people, days, due, note, on, flha, cover: { 'YYYY-MM-DD': personId } }] }
// Included in the site's contract price: tracked for proof, never billed on its own (incl: true).
import { $, $$, esc, t12, day, toast, errText, twoTap, getGeo, FLHA_DEFAULT, docWin, metres, flhaRating } from './common.js';

const pad = n => String(n).padStart(2, '0');
export const dayKey = (ms = Date.now()) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const atMid = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const hm = ms => { const m = Math.max(0, Math.round(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} h ${pad(m % 60)} m` : `${m} min`; };
const dueTxt = s => { const [h, m] = String(s || '09:30').split(':').map(Number); return t12(new Date(2000, 0, 1, h, m).getTime()); };
const dueMs = (t, k = dayKey()) => { const [h, m] = String(t.due || '09:30').split(':').map(Number); const d = atMid(k); d.setHours(h, m, 0, 0); return d.getTime(); };

// Starting FLHA for changing public litter bins around a property.
export const DT_FLHA = {
  task: 'Litter bin service',
  rows: [
    { h: '3. Traffic & Pedestrian Hazards', c: 'High Visibility Clothing', s: '2 Serious', l: 'C Remote' },
    { h: '6. Lifting and Repetitive Motion', c: 'Safe Lifting Procedures', s: '1 Minor', l: 'C Remote' },
    { h: 'Sharps, needles or broken glass in the garbage', c: 'Personal Protective Equipment', s: '2 Serious', l: 'C Remote' },
    { h: '1. Slip, Trips, & Falls', c: 'Situational Awareness', s: '1 Minor', l: 'B Possible' },
    { h: '2. Extreme Weather', c: 'Personal Protective Equipment', s: '2 Serious', l: 'C Remote' },
    { h: '9. Working Alone', c: 'Working Alone Procedures', s: '1 Minor', l: 'C Remote' }
  ],
  ppe: ['Hi-vis vest / jacket', 'Safety boots', 'Gloves'],
  alone: 'Yes', erp: 'Yes', muster: 'Truck'
};
export const tasksOf = doc => ((doc && doc.tasks) || []);
const onDay = (t, k) => t.on !== false && (!(t.days || []).length || t.days.includes(atMid(k).getDay()));
// Who does it on a day: the person covering that day, else the regular people.
export const whoOn = (t, k = dayKey()) => (t.cover && t.cover[k]) ? [t.cover[k]] : (t.people || []);
export const todaysTasks = (doc, pid, k = dayKey()) => tasksOf(doc).filter(t => onDay(t, k) && whoOn(t, k).includes(pid));
const isDaily = v => !!v.daily && v.status !== 'cancelled';

/* ---------- Crew app ---------- */
let CC = null, DOC = null, MINE = [], ERR = '';
export function startCrewDaily(ctx) {
  CC = ctx;
  const re = () => { ctx.changed && ctx.changed(); if ($('#dtDlg')) crewTask($('#dtDlg').dataset.tid); };
  const u1 = ctx.backend.watch('meta/dailytasks', d => { DOC = d || null; re(); coverNotice(); }, () => {});
  const u2 = ctx.backend.watchList('visits', [['daily', '>', '']], vs => { MINE = vs.filter(v => v.startBy === ctx.me() || (v.crew || []).includes(ctx.me())); re(); }, () => {});
  return () => { try { u1(); u2(); } catch (e) {} };
}
export const myDailyTasks = () => CC ? todaysTasks(DOC, CC.me()) : [];
const siteOf = t => ((CC && CC.sites()) || {})[t.siteId] || {};
const addrOf = s => (Array.isArray(s.addresses) ? s.addresses[0] : s.addresses) || '';
const driveUrl = s => s.lat != null ? `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}&travelmode=driving` : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addrOf(s) + ', Calgary, AB')}&travelmode=driving`;
// Covering for someone today: buzz once and say so.
function coverNotice() {
  const k = dayKey(), t = myDailyTasks().find(x => x.cover && x.cover[k] === CC.me()); if (!t) return;
  const seen = 'hl-dtcover-' + t.id + '-' + k; try { if (localStorage.getItem(seen)) return; localStorage.setItem(seen, '1'); } catch (e) { return; }
  try { navigator.vibrate && navigator.vibrate([300, 120, 300]); } catch (e) {}
  const s = siteOf(t), d = document.createElement('dialog'); d.className = 'podlg';
  d.innerHTML = `<div class="dh">${esc(t.icon || '🗑️')} You’re covering today</div><div class="db"><p><b>${esc(t.name)}</b> at <b>${esc(s.name || 'the site')}</b> today.</p><p class="small muted">It’s on your home screen. Done by ${esc(dueTxt(t.due))}.</p></div>
    <div class="df"><button class="btn" type="button" data-x>Later</button><button class="btn primary" type="button" data-go>Open it</button></div>`;
  document.body.appendChild(d); d.showModal(); d.addEventListener('close', () => d.remove());
  d.querySelector('[data-x]').onclick = () => d.close(); d.querySelector('[data-go]').onclick = () => { d.close(); crewTask(t.id); };
}
function flhaList(f) {
  return `<ul class="dtfl">${(f.rows || []).map(r => `<li><b>${esc(String(r.h).replace(/^\d+\.\s*/, ''))}</b> <span>→ ${esc(r.c)}</span></li>`).join('')}</ul>
    <div class="small">PPE: ${esc((f.ppe || []).join(', '))} · Working alone: <b>${esc(f.alone || '')}</b> · Muster: <b>${esc(f.muster || '')}</b></div>`;
}
// The whole job on one screen: Start (the safety check is confirmed with the same tap) → Done.
export function crewTask(tid) {
  const tasks = myDailyTasks(); const t = tasks.find(x => x.id === tid) || tasks[0]; if (!t) return toast('No daily task for you today', 'bad');
  const s = siteOf(t), today = dayKey(), vs = MINE.filter(v => v.daily === t.id && isDaily(v) && dayKey(v.startMs) === today).sort((a, b) => a.startMs - b.startMs);
  const open = vs.find(v => v.status === 'open'), done = vs.filter(v => v.status === 'done'), f = t.flha || DT_FLHA;
  let d = $('#dtDlg'); if (!d) { d = document.createElement('dialog'); d.id = 'dtDlg'; d.className = 'dtdlg'; document.body.appendChild(d); d.addEventListener('close', () => d.remove()); }
  d.dataset.tid = t.id;
  d.innerHTML = `<div class="dh">${esc(t.icon || '🗑️')} ${esc(t.name)}<button type="button" class="dlgx" aria-label="Close" data-x>✕</button></div><div class="db">
    <div class="dtsite"><b>${esc(s.name || 'Site')}</b><div class="small">${esc(addrOf(s))}</div>
      <a class="btn full" target="_blank" rel="noopener" href="${esc(driveUrl(s))}" style="margin-top:8px">🚗 Directions ↗</a></div>
    ${ERR ? `<div class="banner warn" style="margin:10px 0"><b>Couldn’t save.</b> ${esc(ERR)}</div>` : ''}
    ${done.length ? `<div class="banner ok" style="margin:10px 0">✓ Done today ${done.map(v => `${t12(v.startMs)}–${t12(v.endMs)}`).join(', ')}</div>` : ''}
    ${open ? `<div class="dton"><div>On site since <b>${t12(open.startMs)}</b> · ${hm(Date.now() - open.startMs)}</div>
        <div class="small" style="margin-top:4px">🦺 Safety check: ${open.flha && open.flha.ok === 'changed' ? 'updated: “' + esc(open.flha.note || '') + '”' : 'nothing changed ✓'}</div></div>
        ${t.note ? `<p class="small" style="margin:8px 0 0">📝 ${esc(t.note)}</p>` : ''}
        </div><div class="dtfoot"><button type="button" class="btn go full dtbig" data-done>✓ Done</button>
        <button type="button" class="link small" data-cancel style="margin-top:6px">Started by mistake? Cancel</button>`
      : `<div class="dtfla"><div class="dtflh">🦺 Today’s safety check (FLHA)</div>${flhaList(f)}</div>
        ${t.note ? `<p class="small" style="margin:8px 0 0">📝 ${esc(t.note)}</p>` : ''}
        </div><div class="dtfoot"><button type="button" class="btn go full dtbig" data-start>▶ Start · safety check OK</button>
        <button type="button" class="link" data-chg style="margin-top:8px">Something’s different today? Tap here first</button>
        <div data-chgbox hidden style="margin-top:6px"><label class="f" for="dtN">What’s different? (ice, a broken bin, needles, people around…)</label><textarea id="dtN" rows="2"></textarea>
          <button type="button" class="btn primary full" data-start2 style="margin-top:8px">▶ Start with this note</button></div>`}
  </div>`;
  if (!d.open) d.showModal();
  d.querySelector('[data-x]').onclick = () => d.close();
  const start = note => (CC.clockGate || (fn => fn()))(async () => {
    const b = d.querySelector('[data-start]') || d.querySelector('[data-start2]'); if (b) { b.disabled = true; b.textContent = 'Starting… getting your location'; }
    const g = await getGeo().catch(() => null), now = Date.now(), id = CC.backend.newId('visits'), me = CC.me();
    const rec = { eventId: null, routeId: null, daily: t.id, svc: t.name, incl: true, siteId: t.siteId || '', n: 1, status: 'open', crew: [me], startMs: now, startSrv: CC.backend.serverTime(), startBy: me, startGeo: g || null, addrTicks: [], nfMs: null,
      flha: { ...f, task: f.task || t.name, ppeOk: true, signed: [me], ok: note ? 'changed' : 'same', note: note || '', at: now } };
    ERR = ''; MINE = [...MINE, { id, ...rec }]; crewTask(t.id);
    try { await CC.backend.set('visits/' + id, rec); toast(note ? 'Started. Your note is saved with today’s FLHA.' : 'Started. Safety check saved.'); }
    catch (e) { MINE = MINE.filter(v => v.id !== id); ERR = (e && e.code === 'permission-denied' ? 'The app isn’t allowed to save this yet. Call the office.' : errText(e)) + ' (' + ((e && e.code) || 'error') + ')'; crewTask(t.id); }
  }, { what: 'Starting ' + t.name });
  const st = d.querySelector('[data-start]'); if (st) st.onclick = () => start('');
  const ch = d.querySelector('[data-chg]'); if (ch) ch.onclick = () => { d.querySelector('[data-chgbox]').hidden = false; ch.hidden = true; st.hidden = true; d.querySelector('#dtN').focus(); };
  const s2 = d.querySelector('[data-start2]'); if (s2) s2.onclick = () => { const n = d.querySelector('#dtN').value.trim(); if (!n) return toast('Say what’s different, or go back and tap Start', 'bad'); start(n); };
  const dn = d.querySelector('[data-done]'); if (dn) twoTap(dn, 'Tap again to finish', async () => {
    dn.disabled = true; dn.textContent = 'Saving…';
    const g = await getGeo().catch(() => null), now = Date.now();
    try { await CC.backend.update('visits/' + open.id, { status: 'done', endMs: now, endSrv: CC.backend.serverTime(), endBy: CC.me(), endGeo: g || null }); ERR = ''; d.close(); toast(`✓ ${t.name} done · ${hm(now - open.startMs)}`); }
    catch (e) { ERR = errText(e) + ' (' + ((e && e.code) || 'error') + ')'; crewTask(t.id); }
  });
  const cx = d.querySelector('[data-cancel]'); if (cx) twoTap(cx, 'Tap again to cancel this visit', async () => {
    try { await CC.backend.update('visits/' + open.id, { status: 'cancelled', endMs: Date.now(), endBy: CC.me(), cancelWhy: 'Started by mistake' }); toast('Cancelled'); } catch (e) { toast(errText(e), 'bad'); }
  });
}

/* ---------- HL Office ---------- */
let OX = null, ODOC = null, OV = [], CAL = null;
export function startOfficeDaily(ctx) {
  OX = ctx;
  const re = () => { if (['dash', 'daily', 'my'].includes(OX.view())) OX.draw(); };
  const u1 = ctx.backend.watch('meta/dailytasks', d => { ODOC = d || null; re(); }, () => {});
  const u2 = ctx.backend.watchList('visits', [['daily', '>', '']], vs => { OV = vs.filter(isDaily); re(); }, () => {});
  const tick = setInterval(() => { if (OX.view() === 'dash' && tasksOf(ODOC).length) OX.draw(); }, 5 * 60e3);   // turns red at the due time
  return () => { try { u1(); u2(); clearInterval(tick); } catch (e) {} };
}
const pn = id => ((OX.people() || []).find(p => p.id === id) || {}).name || id;
const first = id => pn(id).split(' ')[0];
const osite = id => (OX.sites() || {})[id] || {};
const visitsOn = (t, k) => OV.filter(v => v.daily === t.id && dayKey(v.startMs) === k).sort((a, b) => a.startMs - b.startMs);
// Today's status for one task: on site, done (with the ticket), not started, or late.
function statusHTML(t, k = dayKey(), dash = false) {
  const vs = visitsOn(t, k), o = vs.find(v => v.status === 'open'), dn = vs.filter(v => v.status === 'done');
  if (o) return `<span class="tag amber">● ${esc(first(o.startBy))} on site since ${t12(o.startMs)}</span>`;
  if (dn.length) return `<span class="tag green">✓ Done ${dn.map(v => `${t12(v.startMs)}–${t12(v.endMs)}`).join(', ')} · ${esc(first(dn[0].startBy))}</span> <button class="btn sm" type="button" data-dtss="${esc(dn.map(v => v.id).join(','))}">📄 Slip</button>${dash ? '' : `<button class="btn sm" type="button" data-dttk="${esc(dn.map(v => v.id).join(','))}">🧾 Ticket</button>`}`;
  if (!onDay(t, k)) return '<span class="muted small">Not today</span>';
  return Date.now() > dueMs(t, k) ? `<span class="tag red">⚠ Not done by ${esc(dueTxt(t.due))}</span>` : `<span class="tag">Not started · due ${esc(dueTxt(t.due))}</span>`;
}
const rowHTML = (t, i, k = dayKey()) => `<div class="dtrow"><div><b>${esc(t.icon || '🗑️')} ${esc(t.name)}</b> <span class="small muted">· ${esc(osite(t.siteId).name || 'No site')} · 👤 ${esc(whoOn(t, k).map(first).join(', ') || 'nobody')}${t.cover && t.cover[k] && !(t.people || []).includes(t.cover[k]) ? ' <b>(covering)</b>' : ''}</span></div>
  <div class="row" style="gap:6px;align-items:center">${statusHTML(t, k, true)}${onDay(t, k) ? `<button class="btn sm" type="button" data-dtcv="${i}">👤 Assign person</button>` : ''}</div></div>`;
// Live dashboard (all year, snow or not): today's daily tasks and where they're at.
export function dailyDashHTML() {
  if (!OX) return ''; const k = dayKey(), ts = tasksOf(ODOC).map((t, i) => [t, i]).filter(([t]) => onDay(t, k)); if (!ts.length) return '';
  return `<div class="card dtdash"><div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">🗓️ Daily tasks</h3><button class="btn sm" type="button" data-dtgo>Open daily tasks</button></div>${ts.map(([t, i]) => rowHTML(t, i, k)).join('')}</div>`;
}
/* ---------- Service slip: a small separate proof-of-service record for each visit (the field ticket stays as it is) ----------
   Number: SS-date-job code-start time, e.g. SS-261216-WIL-0001-0905. Same number every time it's printed. */
const ymd6 = ms => { const d = new Date(ms); return `${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}`; };
export const slipNo = v => { const s = osite(v.siteId), jc = String(s.jobCode || '').split(/[,\s]+/).filter(Boolean)[0] || String(v.siteId || '').slice(0, 6).toUpperCase(), d = new Date(v.startMs); return `SS-${ymd6(v.startMs)}-${jc}-${pad(d.getHours())}${pad(d.getMinutes())}`; };
const gpsTxt = (s, g) => { const m = g && s && s.lat != null ? metres(s, g) : null; return m == null ? 'no GPS' : m <= 300 ? `on site ✓` : `${m >= 1000 ? (m / 1000).toFixed(1) + ' km' : m + ' m'} from the site`; };
// Same look as the field tickets (TK_CSS from the office app): logo, green rules, the site table. Two slips per letter page.
const SLIP_CSS = `.tk.slip { min-height: 0; padding: 0.35in 0.5in; page-break-after: auto; break-after: auto; break-inside: avoid; page-break-inside: avoid; margin-bottom: 0.25in }
  .flt th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: .04em; color: #4a5866; border-bottom: 1.5px solid #2f5a1f; padding: 3px 6px 3px 0 } .flt td { padding: 4px 6px 4px 0; border-bottom: 1px solid #dde3e8; vertical-align: top }
  .tk.slip .logo img { height: 74px } .tk.slip .co { height: 74px; font-size: 11.5px } .tk.slip .co b { font-size: 17px }
  .ok { margin: 10px 0 4px; padding: 7px 10px; border: 1.5px solid #2f5a1f; border-left-width: 6px; font-weight: 700; color: #2f5a1f; font-size: 13px }
  .gen.three { grid-template-columns: repeat(3, 1fr) } .incl { font-size: 10.5px; color: #4a5866 }
  @page { size: letter portrait; margin: 0.5in }
  @media print { .tk.slip { margin: 0; border: 0; width: auto; padding: 0; min-height: 0; page-break-after: always; break-after: page } .tk.slip:last-of-type { page-break-after: auto; break-after: auto } }`;
export function openSlips(vs, title) {
  const list = (vs || []).filter(v => v && v.status === 'done').sort((a, b) => a.startMs - b.startMs); if (!list.length) return toast('No completed visits', 'bad');
  const w = docWin(); if (!w) return toast('Allow pop-ups for this page to open the slips', 'bad');
  const slip = v => { const s = osite(v.siteId), t = tasksOf(ODOC).find(x => x.id === v.daily) || {}, f = v.flha || {}, svc = v.svc || t.name || 'Service';
    return `<section class="tk slip">${OX.coHeader ? OX.coHeader() : ''}
      <div class="ttl"><h1>Service slip</h1><div><b>No. ${esc(slipNo(v))}</b><div>${esc(new Date(v.startMs).toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }))}</div></div></div>
      <table class="site"><tr><th>Site</th><td><b>${esc(s.name || '')}</b></td><th>Customer</th><td>${esc(s.owner || '')}</td></tr>
        <tr><th>Address</th><td>${esc(addrOf(s))}</td><th>Job code</th><td>${esc(s.jobCode || '')}</td></tr></table>
      <h2>Service</h2>
      <table class="svc"><thead><tr><th>Service</th><th>On site</th><th>Time</th><th>Done by</th></tr></thead>
        <tbody><tr><td><b>${esc(svc)}</b>${t.note ? `<div class="m">${esc(t.note)}</div>` : ''}</td><td>${t12(v.startMs)} – ${t12(v.endMs)}</td><td>${hm(v.endMs - v.startMs)}</td><td>${esc((v.crew || [v.startBy]).map(pn).join(', '))}</td></tr></tbody></table>
      <div class="ok">✓ ${esc(svc)} completed</div>
      <div class="gen three"><div><span>Location at start</span><b>${esc(gpsTxt(s, v.startGeo))}</b></div><div><span>Location at finish</span><b>${esc(gpsTxt(s, v.endGeo))}</b></div>
        <div><span>Safety check (FLHA) ${esc(t12(f.at || v.startMs))}</span><b>${f.ok === 'changed' ? 'Updated on site' : 'Reviewed, no change'}</b></div></div>
      <h2>Field level hazard assessment (FLHA) · ${esc(f.task || svc)}</h2>
      <table class="flt"><thead><tr><th>Hazard</th><th>Control</th><th>Rating</th></tr></thead><tbody>${(f.rows || []).map(r => `<tr><td>${esc(r.h)}</td><td>${esc(r.c)}</td><td>${esc(flhaRating(r))}</td></tr>`).join('')}</tbody></table>
      <div class="gen" style="margin-top:6px"><div><span>PPE</span><b>${esc((f.ppe || []).join(', ') || '—')}</b></div><div><span>Working alone</span><b>${esc(f.alone || '—')}</b></div><div><span>Emergency plan reviewed</span><b>${esc(f.erp || '—')}</b></div><div><span>Muster point</span><b>${esc(f.muster || '—')}</b></div></div>
      <p class="flnote">${f.ok === 'changed' ? `Changed on site: “${esc(f.note || '')}”` : 'Reviewed on site: nothing changed from the site’s standing FLHA.'} Signed by ${esc((f.signed || [v.startBy]).map(pn).join(', '))} at ${esc(t12(f.at || v.startMs))} on ${esc(day(f.at || v.startMs))}.</p>
      <footer class="incl">Included in the contract price: not billed separately. Recorded in the HL app with GPS and time stamps.</footer></section>`; };
  w.document.open();
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title || 'Service slip')}</title><style>${OX.tkCss ? OX.tkCss() : ''}${SLIP_CSS}</style></head><body>
    <div class="bar"><b>${list.length} service slip${list.length > 1 ? 's' : ''}</b><button class="p" onclick="print()">Print / Save as PDF</button></div>${list.map(slip).join('')}</body></html>`);
  w.document.close();
}
// How many are late today (for a My day notice).
export function dailyLateCount() { if (!OX) return 0; const k = dayKey(); return tasksOf(ODOC).filter(t => onDay(t, k) && !visitsOn(t, k).length && Date.now() > dueMs(t, k)).length; }
export function wireDailyDash(p) {
  $$('[data-dttk]', p).forEach(b => b.onclick = () => { const ids = b.dataset.dttk.split(','); OX.openTickets(OV.filter(v => ids.includes(v.id))); });
  $$('[data-dtss]', p).forEach(b => b.onclick = () => { const ids = b.dataset.dtss.split(','); openSlips(OV.filter(v => ids.includes(v.id))); });
  // A day on the calendar: pick the service slip or the field ticket.
  $$('[data-dtday]', p).forEach(b => b.onclick = () => { const ids = b.dataset.dtday.split(','), vs = OV.filter(v => ids.includes(v.id));
    OX.dialog(day(vs[0].startMs), `<p>${vs.map(v => `${esc(first(v.startBy))} ${t12(v.startMs)}–${t12(v.endMs)}${v.flha && v.flha.ok === 'changed' ? ` · ⚠ FLHA note: “${esc(v.flha.note)}”` : ' · FLHA: no change'}`).join('<br>')}</p>`,
      [{ label: 'Close' }, { label: '🧾 Field ticket', run: dd => { dd.close(); OX.openTickets(vs); } }, { label: '📄 Service slip', cls: 'primary', run: dd => { dd.close(); openSlips(vs); } }]); });
  $$('[data-dtcv]', p).forEach(b => b.onclick = () => coverForm(+b.dataset.dtcv));
  $$('[data-dtgo]', p).forEach(b => b.onclick = () => OX.go('daily'));
}
async function saveTasks(tasks, msg) {
  try { await OX.backend.set('meta/dailytasks', { tasks, updBy: OX.me(), updAt: Date.now() }); toast(msg || 'Saved'); } catch (e) { toast(errText(e), 'bad'); }
}
// 👤 Assign person: for just some days (a cover: only they see it, their phone buzzes, then it goes back to the regular person),
// or from now on (they become the regular person, and covers booked from today on are cleared).
function coverForm(i) {
  const all = tasksOf(ODOC).map(x => JSON.parse(JSON.stringify(x))), t = all[i]; if (!t) return; const k = dayKey();
  const ppl = (OX.people() || []).filter(p => p.active !== false).sort((a, b) => a.name.localeCompare(b.name));
  const cur = whoOn(t, k)[0] || '', booked = Object.entries(t.cover || {}).filter(([x]) => x >= k).sort();
  OX.dialog('Assign person: ' + t.name, `<p class="small muted">Regular: <b>${esc((t.people || []).map(pn).join(', ') || 'nobody')}</b>${t.cover && t.cover[k] ? ` · today: <b>${esc(pn(t.cover[k]))}</b> (covering)` : ''}</p>
    <label class="f" for="cvP">Who</label><select id="cvP">${ppl.map(x => `<option value="${esc(x.id)}" ${cur === x.id ? 'selected' : ''}>${esc(x.name)}${(t.people || []).includes(x.id) ? ' (regular)' : ''}</option>`).join('')}</select>
    <div class="row" style="gap:14px;margin-top:10px;flex-wrap:wrap"><label style="margin:0"><input type="radio" name="cvM" value="days" checked> Just these days</label><label style="margin:0"><input type="radio" name="cvM" value="reg"> Every day from now on</label></div>
    <div class="two" id="cvD"><div><label class="f" for="cvA">From</label><input id="cvA" type="date" value="${k}"></div><div><label class="f" for="cvB">To</label><input id="cvB" type="date" value="${k}"></div></div>
    <p class="small muted" id="cvH">Only that person gets it on their phone those days, and their phone buzzes. After that it goes back to the regular person. Pick the regular person to undo a cover.</p>
    ${booked.length ? `<p class="small">Covers booked: ${booked.map(([x, p]) => `${esc(day(atMid(x).getTime()))} ${esc(first(p))}`).join(' · ')}</p>` : ''}`,
    [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: dd => {
      const p = $('#cvP').value, mode = (document.querySelector('input[name="cvM"]:checked') || {}).value;
      if (!p) return toast('Pick who', 'bad');
      t.cover = Object.fromEntries(Object.entries(t.cover || {}).filter(([x]) => x >= dayKey(Date.now() - 60 * 864e5)));   // keep the last 2 months for history
      if (mode === 'reg') {
        t.people = [p]; for (const x of Object.keys(t.cover)) if (x >= k) delete t.cover[x];
        all[i] = t; saveTasks(all, `${first(p)} does ${t.name} every day now`); return dd.close();
      }
      const a = $('#cvA').value, b = $('#cvB').value || a; if (!a || b < a) return toast('Check the dates', 'bad');
      let n = 0; for (let d0 = atMid(a); dayKey(d0.getTime()) <= b && n < 62; d0 = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + 1), n++) {
        const key = dayKey(d0.getTime()); if ((t.people || []).includes(p)) delete t.cover[key]; else t.cover[key] = p; }
      const when = a === b ? (a === k ? 'today' : day(atMid(a).getTime())) : day(atMid(a).getTime()) + ' to ' + day(atMid(b).getTime());
      all[i] = t; saveTasks(all, (t.people || []).includes(p) ? `Back to ${first(p)} ${when}` : `${first(p)} is doing ${t.name} ${when}`); dd.close();
    } }]);
  document.querySelectorAll('input[name="cvM"]').forEach(r => r.onchange = () => { const reg = document.querySelector('input[name="cvM"]:checked').value === 'reg';
    $('#cvD').hidden = reg; $('#cvH').textContent = reg ? 'They become the regular person: it shows on their phone on the task’s days from today on.' : 'Only that person gets it on their phone those days, and their phone buzzes. After that it goes back to the regular person. Pick the regular person to undo a cover.'; });
}
// Dispatch & Jobs → 🗓️ Daily tasks: today, a month calendar of each task (✓ per day, tap for the ticket), setup.
export function dailyTab(p) {
  const all = tasksOf(ODOC), k = dayKey();
  if (!CAL) { const n = new Date(); CAL = { y: n.getFullYear(), m: n.getMonth() }; }
  const mStart = new Date(CAL.y, CAL.m, 1), mDays = new Date(CAL.y, CAL.m + 1, 0).getDate(), lead = mStart.getDay();
  const keyOf = dd => dayKey(new Date(CAL.y, CAL.m, dd).getTime());
  const late = (t, key) => onDay(t, key) && key >= (t.since || '') && (key < k || (key === k && Date.now() > dueMs(t, key)));
  const cal = (t, i) => {
    const cells = []; for (let x = 0; x < lead; x++) cells.push('<div class="dtc pad"></div>');
    let doneN = 0, missN = 0;
    for (let dd = 1; dd <= mDays; dd++) { const key = keyOf(dd), vs = visitsOn(t, key).filter(v => v.status === 'done'), sched = onDay(t, key), miss = !vs.length && late(t, key);
      if (vs.length) doneN++; if (miss) missN++;
      const cls = vs.length ? 'ok' : miss ? 'miss' : sched ? 'due' : 'off';
      cells.push(`<button type="button" class="dtc ${cls}" ${vs.length ? `data-dtday="${esc(vs.map(v => v.id).join(','))}" title="${esc(vs.map(v => `${first(v.startBy)} ${t12(v.startMs)}–${t12(v.endMs)}${v.flha && v.flha.ok === 'changed' ? ' · FLHA note: ' + v.flha.note : ''}`).join('\n'))}"` : 'disabled'}><b>${dd}</b><span>${vs.length ? '✓ ' + esc(t12(vs[0].startMs)) : miss ? '✕' : ''}</span>${vs.some(v => v.flha && v.flha.ok === 'changed') ? '<i>⚠</i>' : ''}${t.cover && t.cover[key] ? `<em>${esc(first(t.cover[key]))}</em>` : ''}</button>`); }
    return `<div class="card"><div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap"><div><h3 style="margin:0">${esc(t.icon || '🗑️')} ${esc(t.name)}${t.on === false ? ' <span class="tag">Off</span>' : ''}</h3>
        <div class="small muted">${esc(osite(t.siteId).name || 'No site')} · 👤 ${esc((t.people || []).map(pn).join(', ') || 'nobody')} · ${(t.days || []).length === 7 || !(t.days || []).length ? 'Every day' : esc(t.days.map(x => WD[x]).join(' '))} · done by ${esc(dueTxt(t.due))} · included in the contract (tracked, not billed)</div></div>
        <div class="row" style="gap:6px"><button class="btn sm" type="button" data-dtrs="${i}">📄 This month’s slips</button><button class="btn sm" type="button" data-dtrng="${i}">🧾 This month’s tickets</button><button class="btn sm" type="button" data-dte="${i}">Edit</button></div></div>
      <div style="margin:8px 0">Today: ${statusHTML(t, k)} ${onDay(t, k) ? `<button class="btn sm" type="button" data-dtcv="${i}">👤 Assign person</button>` : ''}</div>
      <div class="small"><b>${doneN}</b> done${missN ? ` · <b style="color:#b91c1c">${missN} missed</b>` : ''} in ${esc(mStart.toLocaleDateString('en-CA', { month: 'long', year: 'numeric' }))}</div>
      <div class="dtcal">${WD.map(w => `<div class="dtwd">${w}</div>`).join('')}${cells.join('')}</div>
      <div class="small muted">✓ done (tap for the service slip or field ticket) · ✕ missed · ⚠ the FLHA had a note · a name = someone covering</div></div>`;
  };
  p.innerHTML = `<div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h2 style="margin:0">🗓️ Daily tasks</h2>
      <div class="row" style="gap:6px;align-items:center"><button class="btn sm" type="button" id="dtPrev">‹</button><b>${esc(mStart.toLocaleDateString('en-CA', { month: 'long', year: 'numeric' }))}</b><button class="btn sm" type="button" id="dtNext">›</button><button class="btn primary sm" type="button" id="dtNew">+ New daily task</button></div></div>
    <p class="small muted">The same job at the same site on set days, without a snow event. Only the person doing it that day sees it on their phone. Each visit has its own field ticket and FLHA: they confirm the standing FLHA with one tap, or add what’s different.</p>
    ${all.length ? all.map(cal).join('') : '<div class="card"><p class="muted">No daily tasks yet. Tap <b>+ New daily task</b>.</p></div>'}`;
  $('#dtPrev', p).onclick = () => { CAL.m--; if (CAL.m < 0) { CAL.m = 11; CAL.y--; } OX.draw(); };
  $('#dtNext', p).onclick = () => { CAL.m++; if (CAL.m > 11) { CAL.m = 0; CAL.y++; } OX.draw(); };
  $('#dtNew', p).onclick = () => editTask(null);
  $$('[data-dte]', p).forEach(b => b.onclick = () => editTask(+b.dataset.dte));
  $$('[data-dtrng]', p).forEach(b => b.onclick = () => { const t = all[+b.dataset.dtrng], a = new Date(CAL.y, CAL.m, 1).getTime(), z = new Date(CAL.y, CAL.m + 1, 1).getTime();
    const vs = OV.filter(v => v.daily === t.id && v.status === 'done' && v.startMs >= a && v.startMs < z).sort((x, y) => x.startMs - y.startMs);
    if (!vs.length) return toast('No completed visits that month', 'bad'); OX.openTickets(vs, `${t.name} · ${mStart.toLocaleDateString('en-CA', { month: 'long', year: 'numeric' })}`); });
  $$('[data-dtrs]', p).forEach(b => b.onclick = () => { const t = all[+b.dataset.dtrs], a = new Date(CAL.y, CAL.m, 1).getTime(), z = new Date(CAL.y, CAL.m + 1, 1).getTime();
    openSlips(OV.filter(v => v.daily === t.id && v.status === 'done' && v.startMs >= a && v.startMs < z), `${t.name} slips · ${mStart.toLocaleDateString('en-CA', { month: 'long', year: 'numeric' })}`); });
  wireDailyDash(p);
}
function editTask(i) {
  const all = tasksOf(ODOC).map(x => JSON.parse(JSON.stringify(x))), t = i == null ? { id: 'dt' + Date.now().toString(36), name: 'Litter bin service', icon: '🗑️', siteId: '', people: [], days: [0, 1, 2, 3, 4, 5, 6], due: '09:30', since: dayKey(), on: true, note: '', flha: JSON.parse(JSON.stringify(DT_FLHA)) } : all[i];
  const sites = Object.values(OX.sites() || {}).filter(s => !s.archived).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  const ppl = (OX.people() || []).filter(p => p.active !== false).sort((a, b) => a.name.localeCompare(b.name));
  const cfg = OX.flhaCfg ? OX.flhaCfg() : FLHA_DEFAULT, f = t.flha || DT_FLHA;
  const rowH = (r, k) => `<div class="row dtfr" data-fr="${k}" style="gap:6px;flex-wrap:nowrap;margin-top:4px"><input data-h value="${esc(r.h)}" list="dtHz" placeholder="Hazard" style="flex:2"><input data-c value="${esc(r.c)}" list="dtCt" placeholder="Control" style="flex:2">
    <select data-s style="flex:1">${cfg.sev.map(x => `<option ${x === r.s ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select><select data-l style="flex:1">${cfg.like.map(x => `<option ${x === r.l ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select><button type="button" class="btn sm" data-frx title="Remove">✕</button></div>`;
  const d = OX.dialog(i == null ? 'New daily task' : 'Edit daily task: ' + t.name, `<div class="two"><div><label class="f" for="dtNm">Task name</label><input id="dtNm" value="${esc(t.name)}"></div>
      <div><label class="f" for="dtS">Site</label><select id="dtS"><option value="">Pick a site</option>${sites.map(s => `<option value="${esc(s.id)}" ${s.id === t.siteId ? 'selected' : ''}>${esc(s.name)}${s.owner ? ' · ' + esc(s.owner) : ''}</option>`).join('')}</select></div></div>
    <label class="f">Who does it (regular)</label><div class="checks" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:2px 8px">${ppl.map(x => `<label style="margin:0"><input type="checkbox" data-dp value="${esc(x.id)}" ${(t.people || []).includes(x.id) ? 'checked' : ''}> ${esc(x.name)}</label>`).join('')}</div>
    <p class="small muted" style="margin:2px 0 0">For a day off, use <b>👤 Assign person → just these days</b> on the dashboard instead of ticking a second person.</p>
    <div class="two"><div><label class="f">Days</label><div class="row" style="gap:10px;flex-wrap:wrap">${WD.map((w, k) => `<label style="margin:0"><input type="checkbox" data-dd value="${k}" ${!(t.days || []).length || t.days.includes(k) ? 'checked' : ''}> ${w}</label>`).join('')}</div></div>
      <div><label class="f" for="dtDue">Done by (turns red on the dashboard after)</label><input id="dtDue" type="time" value="${esc(t.due || '09:30')}"></div></div>
    <label class="f" for="dtNo">Note on their screen (optional)</label><input id="dtNo" value="${esc(t.note || '')}" placeholder="e.g. Change every public garbage can around the property">
    <h4 style="margin:14px 0 2px">🦺 Standing FLHA (shown every visit; they confirm it with one tap)</h4>
    <label class="f" for="dtFt">Task on the FLHA</label><input id="dtFt" value="${esc(f.task || t.name)}">
    <div id="dtRows">${(f.rows || []).map(rowH).join('')}</div><button type="button" class="btn sm" id="dtAddR" style="margin-top:6px">+ Hazard</button>
    <datalist id="dtHz">${cfg.hazards.map(x => `<option value="${esc(x)}">`).join('')}</datalist><datalist id="dtCt">${cfg.controls.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
    <label class="f">PPE</label><div class="row" style="gap:10px;flex-wrap:wrap">${cfg.ppe.map(x => `<label style="margin:0"><input type="checkbox" data-pp value="${esc(x)}" ${(f.ppe || []).includes(x) ? 'checked' : ''}> ${esc(x)}</label>`).join('')}</div>
    <div class="two"><div><label class="f" for="dtAl">Working alone</label><select id="dtAl"><option ${f.alone === 'Yes' ? 'selected' : ''}>Yes</option><option ${f.alone === 'No' ? 'selected' : ''}>No</option></select></div><div><label class="f" for="dtMu">Muster point</label><input id="dtMu" value="${esc(f.muster || 'Truck')}"></div></div>
    <label class="chk" style="margin-top:10px"><input type="checkbox" id="dtOn" ${t.on !== false ? 'checked' : ''}> On (shows on their phone on those days)</label>`,
    [...(i != null ? [{ label: 'Delete', cls: 'danger', two: 'Tap again to delete this task (past visits and tickets stay)', run: dd => { all.splice(i, 1); saveTasks(all, 'Deleted'); dd.close(); } }] : []), { label: 'Cancel' }, { label: 'Save', cls: 'primary', run: dd => {
      const rows = $$('#dtRows [data-fr]').map(el => ({ h: el.querySelector('[data-h]').value.trim(), c: el.querySelector('[data-c]').value.trim(), s: el.querySelector('[data-s]').value, l: el.querySelector('[data-l]').value })).filter(r => r.h && r.c);
      const nt = { ...t, name: $('#dtNm').value.trim(), siteId: $('#dtS').value, people: $$('[data-dp]').filter(c => c.checked).map(c => c.value), days: $$('[data-dd]').filter(c => c.checked).map(c => +c.value), due: $('#dtDue').value || '09:30', note: $('#dtNo').value.trim(), on: $('#dtOn').checked,
        flha: { task: $('#dtFt').value.trim() || $('#dtNm').value.trim(), rows, ppe: $$('[data-pp]').filter(c => c.checked).map(c => c.value), alone: $('#dtAl').value, erp: 'Yes', muster: $('#dtMu').value.trim() || 'Truck' } };
      if (!nt.name) return toast('Give the task a name', 'bad'); if (!nt.siteId) return toast('Pick the site', 'bad'); if (!nt.people.length) return toast('Tick who does it', 'bad'); if (!nt.days.length) return toast('Tick at least one day', 'bad'); if (rows.length < 3) return toast('The FLHA needs at least 3 hazards with controls', 'bad');
      if (i == null) all.push(nt); else all[i] = nt; saveTasks(all, 'Daily task saved'); dd.close();
    } }]);
  d.classList.add('wide'); d.addEventListener('close', () => d.classList.remove('wide'), { once: true });
  const wireRows = () => $$('#dtRows [data-frx]').forEach(b => b.onclick = () => b.closest('[data-fr]').remove());
  $('#dtAddR').onclick = () => { $('#dtRows').insertAdjacentHTML('beforeend', rowH({ h: '', c: '', s: cfg.sev[0], l: cfg.like[1] }, Date.now())); wireRows(); };
  wireRows();
}
