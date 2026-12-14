// Incident reports reach all of management, not just the safety person: a message on everyone's HL app the moment a report is sent
// (crew app ⚠️ or a new incident in Safety forms), and a card on My Day until each person taps Got it.
// Management = the Owner, CFO, Operations Manager, Office Manager, Safety and Shop Foreman groups. Held until Safety is launched
// (owners still see the My Day card, so they can try it).
//   meta/incseen = { pid: [incident ids they tapped Got it on] }
import { $, $$, esc, toast, errText } from './common.js';
import { sendTo } from './messages.js';

export const MGMT = ['owner', 'cfo', 'ops', 'office', 'safety', 'shop'];
const isMgmt = p => !!p && p.active !== false && MGMT.includes(p.group || '');
const when = (d, t) => [d ? new Date(d + 'T12:00').toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' }) : '', t || ''].filter(Boolean).join(' ');

export function incidentSummary(rec) {
  const d = rec.data || {}, types = d.crewTypes || [], hurt = !!d.injury || types.some(t => /hurt|injur/i.test(t));
  return { title: rec.title || 'Incident report', who: rec.byName || d.rep || '', at: when(d.date, d.itime), where: d.iloc || '', hurt, treat: d.treat || '', desc: d.desc || '', types };
}

// Send the message. Called by the crew app after a crew report, and by Safety forms for a new incident entered in the office.
export async function notifyIncident(ctx, rec) {
  try {
    if (ctx.safetyLive && !ctx.safetyLive()) return;
    const S = incidentSummary(rec), to = ctx.people().filter(p => isMgmt(p) && p.id !== ctx.me()).map(p => p.id);
    if (!to.length) return;
    const body = [`${S.who || 'Someone'} sent an incident report.`, S.at ? `When: ${S.at}` : '', S.where ? `Where: ${S.where}` : '', S.types.length ? `What: ${S.types.join(', ')}` : '',
      S.hurt ? `Someone was hurt${S.treat ? ` (${S.treat.toLowerCase()})` : ''}. Check on them, and on WCB reporting: the employer report is due within 72 hours.` : '',
      S.desc ? `“${S.desc}”` : '', 'Open it from My Day in the office app (or Safety → Safety forms) to follow up.'].filter(Boolean).join('\n');
    await sendTo(to, `⚠️ Incident report: ${S.title}`, body, { kind: 'incident', id: rec.id || '' });
  } catch (e) { /* the report itself is saved; the message is a bonus */ }
}

/* ---------- My Day card (office app) ---------- */
let X = null;
const I = { list: [], seen: {} };
export function initIncidents(ctx) {
  X = ctx;
  const cut = Date.now() - 14 * 864e5;
  ctx.unsubs.push(ctx.backend.watchList('sforms', [['type', '==', 'incident']], l => { I.list = l.filter(r => (r.at || 0) > cut).sort((a, b) => (b.at || 0) - (a.at || 0)); if (ctx.tab() === 'my') ctx.draw(); }, () => {}));
  ctx.unsubs.push(ctx.backend.watch('meta/incseen', d => { I.seen = d || {}; if (ctx.tab() === 'my') ctx.draw(); }, () => {}));
}
const me = () => X.people().find(p => p.id === X.me());
const unseen = () => I.list.filter(r => r.by !== X.me() && !(I.seen[X.me()] || []).includes(r.id));
export function incidentsHTML() {
  if (!X || !isMgmt(me())) return '';
  if (!(X.safetyLive && X.safetyLive()) && !X.isOwner()) return '';
  const L = unseen(); if (!L.length) return '';
  return `<div class="card incnew rrurgent" role="alert"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><h3 style="margin:0;color:#b91c1c">🚨 ${L.length} new incident report${L.length > 1 ? 's' : ''}</h3>${L.length > 1 ? '<button class="btn sm" type="button" id="incAll">Got it, all</button>' : ''}</div>
    <p class="small muted" style="margin:2px 0 6px">All of management sees these, so everyone can react and follow up. The Safety Officer finishes the report.</p>
    ${L.map(r => { const S = incidentSummary(r); return `<div class="incrow"><div><b>${esc(S.title)}</b>${S.hurt ? ' <span class="tag red">Someone hurt</span>' : ''}<div class="small muted">${esc([S.who && 'by ' + S.who, S.at].filter(Boolean).join(' · '))}</div>${S.desc ? `<div class="small">“${esc(S.desc.slice(0, 180))}${S.desc.length > 180 ? '…' : ''}”</div>` : ''}${S.hurt ? '<div class="small" style="color:#b91c1c">Check on them, and on WCB reporting (employer report due within 72 hours).</div>' : ''}</div>
      <div class="row" style="gap:6px;flex-wrap:nowrap"><button class="btn sm" type="button" data-incv="${r.id}">View</button>${X.canSafety && X.canSafety() ? `<button class="btn sm" type="button" data-inco="${r.id}">Follow up ›</button>` : ''}<button class="btn sm primary" type="button" data-incs="${r.id}">Got it</button></div></div>`; }).join('')}</div>`;
}
async function markSeen(ids) {
  const mine = [...new Set([...(I.seen[X.me()] || []), ...ids])].slice(-200); I.seen = { ...I.seen, [X.me()]: mine };
  try { await X.backend.set('meta/incseen', { [X.me()]: mine }, { merge: true }); } catch (e) { toast(errText(e), 'bad'); }
  X.draw();
}
export function wireIncidents(p) {
  if (!X) return;
  const byId = id => I.list.find(r => r.id === id);
  $$('[data-incv]', p).forEach(b => b.onclick = () => { const r = byId(b.dataset.incv); if (r && X.printRec) X.printRec(r); });
  $$('[data-inco]', p).forEach(b => b.onclick = () => { const r = byId(b.dataset.inco); if (r && X.openRec) X.openRec(r); });
  $$('[data-incs]', p).forEach(b => b.onclick = () => markSeen([b.dataset.incs]));
  const a = $('#incAll', p); if (a) a.onclick = () => markSeen(unseen().map(r => r.id));
}
