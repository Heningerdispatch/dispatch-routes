// "My day": each office user's home page, and the shared office calendar.
// My day: flags from every module they can use (built by admin.js), their own recurring task list, shortcuts, and today/this week from the calendar.
//   mytasks/{personId} = { tasks: [{ id, t, freq: 'daily'|'weekly'|'monthly'|'once', wd, md, due, link }], done: { taskId: periodKey }, pins: [tab] }
//   atasks/{id} = a task one office person gives another: { to, by, at, t, due, link, note, done, doneAt } (shows on the other person's My day)
// Calendar: office events (calev/{id} = { title, date, end, time, notes, kind, by, at }) plus items pulled from the modules
//   (time off and sick days, stat holidays, safety due dates, audits, expiring tickets and papers, service due, new hires' first days).
import { $, $$, esc, toast, errText, lsGet, lsSet } from './common.js';
// Shortcut tiles on My day: an icon in place of the number.
const PIN_ICONS = [[/^(dash|events|routes|sites|disp)/, '🗺️'], [/^time/, '⏱️'], [/^(wo|fdash|fleet|assets|minsp)/, '🔧'], [/^po/, '🧾'], [/^msgs/, '💬'], [/^cal/, '📅'], [/^(contracts|sales|oneoff|jobs)/, '💲'], [/^(s|flha|jhsc)/, '🦺'], [/^rep/, '📈'], [/^(people|admin|users)/, '⚙️']];
const pinIcon = k => (PIN_ICONS.find(([re]) => re.test(k)) || [, '↗'])[1];
import { forecastHTML, wireForecast } from './forecast.js';

let X = null;
const M = { mine: null, ev: [], mon: null, off: {}, sel: '', inbox: [], given: [], known: null, notes: [], nseen: {}, nKnown: null };

/* ---------- Notices: one message for everyone in the office, at the top of each person's My day ----------
   meta/notices = { list: [{ id, t, body, urgent, until, by, at }] }   meta/nseen_{personId} = { ids: { noticeId: ms } } (each person taps "Got it") */
// A notice past its "showing until" date stays for anyone who hasn't tapped "I've read it" yet (up to 60 days), so nobody misses it.
const expired = n => !!n.until && n.until < today();
// A notice goes to everyone, or only to the people picked (n.to). The sender always sees it.
const forMe = n => !(n.to && n.to.length) || n.by === (X && X.me()) || n.to.includes(X && X.me());
const toLine = n => n.to && n.to.length ? `To ${n.to.map(id => X.pname(id).split(' ')[0]).join(', ')}` : 'To everyone in the office app';
const liveNotes = () => M.notes.filter(forMe).filter(n => !expired(n) || (!M.nseen[n.id] && n.by !== (X && X.me()) && n.at > Date.now() - 60 * 864e5)).sort((a, b) => (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0) || b.at - a.at);
export const newNoticeCount = () => liveNotes().filter(n => !M.nseen[n.id] && n.by !== (X && X.me())).length;
function noticeForm(n) {
  const ppl = (X.officePeople ? X.officePeople() : []).filter(p => p.id !== X.me()), picked = new Set((n && n.to) || []), some = picked.size > 0;
  const dd0 = X.dialog(n ? 'Edit notice' : '📢 Create Notice', `<p class="small muted" style="margin-top:0">For people with the office app only: crews don’t see notices (use Messages for crews). Shows at the top of their My day until they tap “I’ve read it”. You’ll see who has read it.</p>
    <div class="ntwho" role="group"><button type="button" data-ntw="all" aria-pressed="${!some}">👥 Everyone in the office app</button><button type="button" data-ntw="pick" aria-pressed="${some}">☑️ Choose people</button></div>
    <div id="ntPpl" class="ntppl" ${some ? '' : 'hidden'}>${ppl.map(p => `<label class="chk"><input type="checkbox" data-ntp="${p.id}" ${picked.has(p.id) ? 'checked' : ''} style="width:auto"> ${esc(p.name)}</label>`).join('')}</div>
    <label>Headline<input id="ntT" value="${esc((n && n.t) || '')}" placeholder="e.g. Office closed Friday Dec 26"></label>
    <label>Message<textarea id="ntB" rows="5" placeholder="What everyone needs to know">${esc((n && n.body) || '')}</textarea></label>
    <div class="two"><label>Show until (optional)<input type="date" id="ntU" value="${esc((n && n.until) || '')}"></label>
      <label class="chk" style="align-self:end"><input type="checkbox" id="ntR" ${n && n.urgent ? 'checked' : ''} style="width:auto"> 🔴 Important (shown in red, at the top)</label></div>`,
    [...(n ? [{ label: 'Remove', cls: 'danger', two: 'Tap again to remove it for everyone', run: async dd => { await saveNotes(M.notes.filter(x => x.id !== n.id)); dd.close(); } }] : []), { label: 'Cancel' },
     { label: n ? 'Save' : 'Post notice', cls: 'primary', run: async dd => { const t = $('#ntT').value.trim(), body = $('#ntB').value.trim(); if (!t && !body) return toast('Write the notice first', 'bad');
       const pick = $('[data-ntw="pick"]').getAttribute('aria-pressed') === 'true', to = pick ? $$('[data-ntp]').filter(c => c.checked).map(c => c.dataset.ntp) : [];
       if (pick && !to.length) return toast('Pick at least one person, or choose Everyone in the office app', 'bad');
       const r = { id: (n && n.id) || nid() + nid(), t, body, to, urgent: $('#ntR').checked, until: $('#ntU').value, by: (n && n.by) || X.me(), at: (n && n.at) || Date.now(), ...(n ? { edited: Date.now() } : {}) };
       if (await saveNotes(n ? M.notes.map(x => x.id === n.id ? r : x) : [r, ...M.notes].slice(0, 30))) { toast(n ? 'Notice updated' : `📢 Posted to ${to.length ? to.map(id => X.pname(id).split(' ')[0]).join(', ') : 'everyone in the office app'}`); dd.close(); } } }]);
  $$('[data-ntw]', dd0).forEach(b => b.onclick = () => { $$('[data-ntw]', dd0).forEach(x => x.setAttribute('aria-pressed', x === b)); $('#ntPpl', dd0).hidden = b.dataset.ntw !== 'pick'; });
}
async function saveNotes(list) { try { await X.backend.set('meta/notices', { list }); return true; } catch (e) { toast(errText(e), 'bad'); return false; } }
async function noticeSeen(id) { const ids = { ...M.nseen, [id]: Date.now() }; M.nseen = ids; X.draw(); try { await X.backend.set('meta/nseen_' + X.me(), { ids }); } catch (e) { toast(errText(e), 'bad'); } }
// Every notice, newest first: when it was posted, until when it showed, and whether you read it. Senders and the owner can see who read each one.
function noticeHistory() {
  const me = X.me(), L = M.notes.filter(n => forMe(n) || X.isOwner()).sort((a, b) => b.at - a.at), when = ms => new Date(ms).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  let q = '';
  const d = X.dialog('🗂 Notice history', '<input id="nhQ" type="search" placeholder="Search notices" style="margin-bottom:8px"><div id="nhL"></div>', [{ label: 'Close', cls: 'primary' }]);
  const paint = () => { const ql = q.toLowerCase(), list = L.filter(n => !ql || [n.t, n.body, X.pname(n.by)].join(' ').toLowerCase().includes(ql));
    $('#nhL', d).innerHTML = list.map(n => `<div class="ntc ${n.urgent ? 'urgent' : ''}" style="margin:6px 0">
      ${n.t ? `<div class="ntt">${n.urgent ? '🔴 ' : ''}${esc(n.t)}</div>` : ''}${n.body ? `<div class="ntb">${esc(n.body).replace(/\n/g, '<br>')}</div>` : ''}
      <div class="small muted" style="margin-top:4px">From ${esc(X.pname(n.by))} · ${esc(toLine(n))} · posted ${esc(when(n.at))}${n.until ? ` · ${expired(n) ? 'ended' : 'showing until'} ${esc(dLong(n.until))}` : ''}</div>
      <div class="small" style="margin-top:2px">${!forMe(n) ? '<span class="tag grey" style="margin-left:0">Not sent to you</span>' : n.by === me ? '<span class="tag blue" style="margin-left:0">You posted this</span>' : M.nseen[n.id] ? `<span class="tag green" style="margin-left:0">✓ You read it ${esc(when(M.nseen[n.id]))}</span>` : `<span class="tag amber" style="margin-left:0">Not read yet</span> <button class="link small" type="button" data-nhok="${n.id}">Mark as read</button>`}
        ${n.by === me || X.isOwner() ? ` <button class="link small" type="button" data-nhrd="${n.id}">👀 Who has read it</button>` : ''}</div><div class="small" data-nhrl="${n.id}" style="margin-top:4px"></div></div>`).join('') || '<p class="muted">No notices match.</p>';
    $$('[data-nhok]', d).forEach(b => b.onclick = async () => { await noticeSeen(b.dataset.nhok); paint(); });
    $$('[data-nhrd]', d).forEach(b => b.onclick = () => { const n = M.notes.find(x => x.id === b.dataset.nhrd), el = $(`[data-nhrl="${b.dataset.nhrd}"]`, d); if (n && el) noticeReaders(n, el); }); };
  $('#nhQ', d).oninput = e => { q = e.target.value; paint(); };
  paint();
}
async function noticeReaders(n, el) {
  const ppl = (X.officePeople ? X.officePeople() : []).filter(p => p.id !== n.by && (!(n.to && n.to.length) || n.to.includes(p.id))); el.textContent = 'Checking…';
  const got = await Promise.all(ppl.map(p => X.backend.get('meta/nseen_' + p.id).then(d => [p, d && d.ids && d.ids[n.id]]).catch(() => [p, null])));
  const yes = got.filter(g => g[1]), no = got.filter(g => !g[1]);
  el.innerHTML = `<b>Read by ${yes.length} of ${got.length}</b>${yes.length ? ': ' + yes.map(([p, ms]) => `✅ ${esc(p.name.split(' ')[0])} <span class="muted">${esc(new Date(ms).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' }))}</span>`).join(', ') : ''}${no.length ? `<br>Not yet: ${no.map(([p]) => esc(p.name.split(' ')[0])).join(', ')}` : ''}`;
}
function noticesHTML() {
  const live = liveNotes(), me = X.me(), fresh = live.filter(n => !M.nseen[n.id] && n.by !== me), old = live.filter(n => !fresh.includes(n));
  const when = ms => new Date(ms).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' });
  return noticeList(live, fresh, old, true);
}
// home: true = My day (all notices, + Notice button); false = the phone office home (only the new ones, so they can tap Read right there).
export function noticesNewHTML() { const me = X.me(), fresh = liveNotes().filter(n => !M.nseen[n.id] && n.by !== me); return fresh.length ? noticeList(fresh, fresh, [], false) : ''; }
function noticeList(live, fresh, old, full) {
  const me = X.me(), when = ms => new Date(ms).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' });
  // One line each (headline, start of the message, who/when); tap to open the full message and the buttons.
  const card = (n, isNew) => `<details class="ntc ${n.urgent ? 'urgent' : ''} ${isNew ? 'new' : ''}" data-ntid="${n.id}" ${M.ntOpen && M.ntOpen.has(n.id) ? 'open' : ''}>
    <summary class="ntsum"><span class="ntline">${isNew ? '<span class="tag red" style="margin:0 6px 0 0">New</span>' : ''}<b>${n.urgent ? '🔴 ' : ''}${esc(n.t || n.body.split('\n')[0])}</b>${n.t && n.body ? `<span class="ntsnip"> · ${esc(n.body.replace(/\s+/g, ' '))}</span>` : ''}</span>
      ${isNew ? `<button class="btn sm primary ntread" type="button" data-ntq="${n.id}">✓ Read it</button>` : ''}<span class="ntwhen">${esc(X.pname(n.by).split(' ')[0])} · ${esc(when(n.at))}</span><span class="ntchev">▾</span></summary>
    ${n.body ? `<div class="ntb">${esc(n.body).replace(/\n/g, '<br>')}</div>` : ''}
    <div class="small muted" style="margin-top:4px">From ${esc(X.pname(n.by))} · ${esc(toLine(n))} · ${esc(when(n.at))}${n.until ? (expired(n) ? ' · <b>ended ' + esc(dLong(n.until)) + ': showing until you read it</b>' : ' · showing until ' + esc(dLong(n.until))) : ''}</div>
    <div class="row" style="gap:8px;margin-top:6px">${isNew ? `<button class="btn primary" type="button" data-ntok="${n.id}" style="min-height:46px;font-size:1.05rem">✓ I’ve read it</button>` : ''}
      ${n.by === me || X.isOwner() ? `<button class="link small" type="button" data-ntrd="${n.id}">👀 Who has read it</button><button class="link small" type="button" data-nted="${n.id}">✎ Edit / remove</button>` : ''}</div>
    <div class="small" data-ntrl="${n.id}" style="margin-top:4px"></div></details>`;
  return `<div class="card ntcard"><div class="row" style="justify-content:space-between"><h3 style="margin:0">📢 Notices${fresh.length ? ` <span class="tag red">${fresh.length} new</span>` : ''}</h3>${full ? `<div class="row" style="gap:6px">${M.notes.length ? '<button class="btn sm" type="button" id="ntHist">🗂 History</button>' : ''}<button class="btn sm" type="button" id="ntAdd">+ Create Notice</button></div>` : ''}</div>
    ${fresh.length ? '<div class="small muted" style="margin-top:4px">Tap <b>I’ve read it</b> so the sender knows you saw it.</div>' : ''}
    ${fresh.map(n => card(n, true)).join('')}
    ${old.length ? (fresh.length ? `<details><summary class="small">Earlier notices (${old.length})</summary>${old.map(n => card(n, false)).join('')}</details>` : old.slice(0, 2).map(n => card(n, false)).join('') + (old.length > 2 ? `<details><summary class="small">More (${old.length - 2})</summary>${old.slice(2).map(n => card(n, false)).join('')}</details>` : '')) : ''}
    ${!live.length ? '<p class="small muted" style="margin:6px 0 0">No notices right now. Post one for everyone in the office app or just the people you pick.</p>' : ''}</div>`;
}
/* ---------- Notebook: a private scratch pad on My day (only you see it) ----------
   mytasks/{me}.notebook = [{ id, t, at, pin, edited }] */
const NB = { q: '', all: false, open: null };
function notebookHTML() {
  const L = (mine().notebook || []).slice().sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.at - a.at), q = NB.q.trim().toLowerCase();
  const F = q ? L.filter(n => n.t.toLowerCase().includes(q)) : L, show = NB.all || q ? F : F.slice(0, 6);
  const when = ms => new Date(ms).toLocaleString('en-CA', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  // Folded by default to one line (remembered per device): note count and the top note; + Note opens it ready to type.
  if (NB.open == null) NB.open = !!lsGet('nb-open', false);
  if (!NB.open) return `<div class="card nbcard wfrib"><b class="wfribt">📓 Notebook</b><span class="small muted">${L.length ? `${L.length} note${L.length > 1 ? 's' : ''}` : 'only you see it'}</span><span class="small muted wfnext">${L[0] ? `${L[0].pin ? '📌 ' : ''}${esc(L[0].t.split('\n')[0])}` : ''}</span><button class="btn sm" type="button" data-nbo="new">+ Note</button><button class="btn sm" type="button" data-nbo="1">Open ▾</button></div>`;
  return `<div class="card nbcard"><div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">📓 Notebook</h3><span class="row" style="gap:8px;align-items:center"><span class="small muted">Only you can see these</span><button class="btn sm" type="button" data-nbo="0">Close ▴</button></span></div>
    <textarea id="nbT" rows="3" placeholder="Jot something down: a call, an idea, a reminder…" style="margin-top:8px"></textarea>
    <div class="row" style="gap:8px;margin-top:6px;align-items:center"><button class="btn primary sm" type="button" id="nbAdd">Save note</button>${L.length > 5 ? `<input id="nbQ" type="search" placeholder="Search my notes" value="${esc(NB.q)}" style="flex:1;width:auto">` : ''}</div>
    ${show.map(n => `<div class="nbn ${n.pin ? 'pin' : ''}"><div class="small muted">${n.pin ? '📌 ' : ''}${esc(when(n.at))}${n.edited ? ' · edited' : ''}
        <span style="float:right"><button class="link small" type="button" data-nbp="${n.id}">${n.pin ? 'Unpin' : '📌 Pin'}</button> <button class="link small" type="button" data-nbe="${n.id}">✎ Edit</button> <button class="link small" type="button" data-nbd="${n.id}">🗑</button></span></div>
      <div class="nbt">${esc(n.t).replace(/\n/g, '<br>')}</div></div>`).join('')}
    ${!NB.all && !q && F.length > show.length ? `<button class="link small" type="button" id="nbMore">Show all ${F.length} notes</button>` : ''}
    ${q && !F.length ? '<p class="small muted">No notes match.</p>' : ''}</div>`;
}
function wireNotebook(p) {
  $$('[data-nbo]', p).forEach(b => b.onclick = () => { const v = b.dataset.nbo; NB.open = v !== '0'; lsSet('nb-open', NB.open); const c = p.querySelector('.nbcard'); if (c) { c.outerHTML = notebookHTML(); wireNotebook(p); } if (v === 'new') { const tt = $('#nbT', p); if (tt) tt.focus(); } });
  const t = $('#nbT', p); if (!t) return;
  t.onfocus = () => { M.typing = true; }; t.onblur = () => { setTimeout(() => { M.typing = false; }, 300); };
  const list = () => mine().notebook || [];
  $('#nbAdd', p).onclick = () => { const v = t.value.trim(); if (!v) return toast('Write something first', 'bad'); M.typing = false; saveMine({ notebook: [{ id: Date.now().toString(36), t: v, at: Date.now() }, ...list()].slice(0, 500) }); toast('Note saved'); };
  const q = $('#nbQ', p); if (q) q.oninput = () => { NB.q = q.value; const c = p.querySelector('.nbcard'); c.outerHTML = notebookHTML(); wireNotebook(p); const q2 = $('#nbQ', p); q2.focus(); q2.setSelectionRange(q2.value.length, q2.value.length); };
  const m = $('#nbMore', p); if (m) m.onclick = () => { NB.all = true; X.draw(); };
  $$('[data-nbp]', p).forEach(b => b.onclick = () => saveMine({ notebook: list().map(n => n.id === b.dataset.nbp ? { ...n, pin: !n.pin } : n) }));
  $$('[data-nbd]', p).forEach(b => { let armed = false; b.onclick = () => { if (!armed) { armed = true; b.textContent = 'Tap again to delete'; setTimeout(() => { armed = false; b.textContent = '🗑'; }, 3000); return; } saveMine({ notebook: list().filter(n => n.id !== b.dataset.nbd) }); }; });
  $$('[data-nbe]', p).forEach(b => b.onclick = () => { const n = list().find(x => x.id === b.dataset.nbe); if (!n) return;
    X.dialog('Edit note', `<textarea id="nbE" rows="8">${esc(n.t)}</textarea>`, [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: d => { const v = $('#nbE').value.trim(); if (!v) return toast('The note is empty', 'bad'); d.close(); saveMine({ notebook: list().map(x => x.id === n.id ? { ...x, t: v, edited: Date.now() } : x) }); } }]); });
}
export function wireNotices(p) {
  const a = $('#ntAdd', p); if (a) a.onclick = () => noticeForm(null);
  const h = $('#ntHist', p); if (h) h.onclick = () => noticeHistory();
  $$('details[data-ntid]', p).forEach(d => d.ontoggle = () => { M.ntOpen = M.ntOpen || new Set(); d.open ? M.ntOpen.add(d.dataset.ntid) : M.ntOpen.delete(d.dataset.ntid); });
  $$('[data-ntok]', p).forEach(b => b.onclick = () => noticeSeen(b.dataset.ntok));
  // ✓ Read it right on the line: marks it read without opening it (the tap doesn't open or close the notice)
  $$('[data-ntq]', p).forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); noticeSeen(b.dataset.ntq); });
  $$('[data-nted]', p).forEach(b => b.onclick = () => noticeForm(M.notes.find(n => n.id === b.dataset.nted)));
  $$('[data-ntrd]', p).forEach(b => b.onclick = () => { const n = M.notes.find(x => x.id === b.dataset.ntrd), el = $(`[data-ntrl="${b.dataset.ntrd}"]`, p); if (n && el) noticeReaders(n, el); });
}
// New tasks from others nobody has tapped "Got it" on yet: a red count on My day, a banner, and a pop-up note when one arrives.
export const newTaskCount = () => M.inbox.filter(a => !a.done && !a.seenAt).length + [...M.inbox, ...M.given].filter(a => (a.newFor || []).includes(X && X.me())).length;
// Status and comments on a task someone sent (atasks/{id}): status 'progress', comments [{ by, at, t }], newFor [pid] = who hasn't read the latest.
const stTag = a => a.done ? '' : a.status === 'progress' ? ' <span class="tag amber">🔄 In progress</span>' : '';
const cmTag = a => { const n = (a.comments || []).length, nw = (a.newFor || []).includes(X.me()); return `<button class="link small" type="button" data-atc="${a.id}" style="${nw ? 'font-weight:700;color:var(--accent)' : ''}">💬 ${n ? n : 'Comment'}${nw ? ' new' : ''}</button>`; };
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const addD = (k, n) => { const d = new Date(k + 'T12:00'); d.setDate(d.getDate() + n); return ymd(d); };
const dLong = k => new Date(k + 'T12:00').toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' });
const ymdMs = ms => ymd(new Date(ms));
const nid = () => Math.random().toString(36).slice(2, 9);
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const FREQ = [['daily', 'Every day'], ['weekdays', 'Every weekday (Mon–Fri)'], ['weekly', 'Every week'], ['monthly', 'Every month'], ['once', 'Once (by a date)']];
export const SRC = { ev: ['Office events', '#1d5fa8'], off: ['Time off', '#7a4cc2'], sick: ['Sick days', '#b8323a'], hol: ['Stat holidays', '#c96a12'], safety: ['Safety due', '#2f6b3a'], audit: ['COR audit', '#2f6b3a'], tickets: ['Tickets & certificates', '#8a6d1d'], fleet: ['Fleet papers & service', '#4a5a68'], hire: ['New hires', '#0f7d7d'] };

// One task someone sent (or I sent): status, comments back and forth. Opening it marks the comments read for me.
function atTask(id) {
  const a = [...M.inbox, ...M.given].find(x => x.id === id); if (!a) return;
  const mineToDo = a.to === X.me(), other = mineToDo ? a.by : a.to, fmt = ms => new Date(ms).toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  if ((a.newFor || []).includes(X.me())) X.backend.update('atasks/' + id, { newFor: (a.newFor || []).filter(p => p !== X.me()) }).catch(() => {});
  const dd = X.dialog(a.t, `<p class="small muted" style="margin-top:0">${mineToDo ? 'From ' + esc(X.pname(a.by)) : 'For ' + esc(X.pname(a.to))} · sent ${esc(fmt(a.at))}${a.due ? ' · due ' + esc(dLong(a.due)) : ''}</p>
    ${a.note ? `<p>${esc(a.note)}</p>` : ''}
    <label class="f">Status</label><div class="seg2" id="atSt">${[['', 'Not started'], ['progress', '🔄 In progress'], ['done', '✅ Done']].map(([v, l]) => `<button type="button" data-st="${v}" aria-pressed="${(a.done ? 'done' : a.status || '') === v}" ${mineToDo ? '' : 'disabled'}>${l}</button>`).join('')}</div>
    ${mineToDo ? '' : '<p class="small muted">Only ' + esc(X.pname(a.to).split(' ')[0]) + ' changes the status.</p>'}
    <label class="f">Comments</label><div class="atcm">${(a.comments || []).map(c => `<div class="atc ${c.by === X.me() ? 'me' : ''}"><div class="small muted">${esc(X.pname(c.by).split(' ')[0])} · ${esc(fmt(c.at))}</div>${esc(c.t)}</div>`).join('') || '<p class="small muted">No comments yet.</p>'}</div>
    <textarea id="atNew" rows="2" placeholder="Write a comment for ${esc(X.pname(other).split(' ')[0])}…"></textarea>`,
    [{ label: 'Close' }, { label: 'Send comment', cls: 'primary', run: async d => { const t = $('#atNew').value.trim(); if (!t) return toast('Write a comment first', 'bad');
      try { await X.backend.update('atasks/' + id, { comments: [...(a.comments || []), { by: X.me(), at: Date.now(), t }], newFor: [other], ...(mineToDo && !a.seenAt ? { seenAt: Date.now() } : {}) }); toast('Comment sent to ' + X.pname(other).split(' ')[0]); d.close(); } catch (e) { toast(errText(e), 'bad'); } } }]);
  $$('[data-st]', dd).forEach(b => b.onclick = async () => { const v = b.dataset.st;
    try { await X.backend.update('atasks/' + id, v === 'done' ? { done: true, doneAt: Date.now(), seenAt: a.seenAt || Date.now(), status: 'done' } : { done: false, doneAt: null, status: v, seenAt: a.seenAt || Date.now() });
      $$('[data-st]', dd).forEach(x => x.setAttribute('aria-pressed', x.dataset.st === v)); toast(v === 'progress' ? 'Marked in progress' : v === 'done' ? 'Marked done' : 'Marked not started'); } catch (e) { toast(errText(e), 'bad'); } });
}
export function initMyDay(ctx) {
  X = ctx; M.known = null; M.inbox = []; M.given = []; M.gLoaded = false;
  try { M.off = JSON.parse(localStorage.getItem('hl-cal-off') || '{}'); } catch (e) { M.off = {}; }
  ctx.unsubs.push(ctx.backend.watch('mytasks/' + ctx.me(), d => { M.mine = d || { tasks: [], done: {}, pins: [] }; if (['my'].includes(ctx.tab()) && !M.typing) ctx.draw(); }, () => { M.mine = { tasks: [], done: {}, pins: [] }; }));
  const re = () => { if (ctx.tab() === 'my' && !M.typing) ctx.draw(); };
  ctx.unsubs.push(ctx.backend.watchList('atasks', [['to', '==', ctx.me()]], l => { const before = newTaskCount();
    const fresh = M.known ? l.filter(a => !a.done && !a.seenAt && !M.known.has(a.id)) : [];
    M.inbox = l; M.known = new Set(l.map(a => a.id)); M.tErr = '';
    fresh.forEach(a => toast(`📌 New task from ${X.pname(a.by).split(' ')[0]}: ${a.t}`));
    if (newTaskCount() !== before || fresh.length) { if (!M.typing) ctx.draw(); } else re(); }, e => { M.tErr = errText(e); re(); }));
  ctx.unsubs.push(ctx.backend.watchList('atasks', [['by', '==', ctx.me()]], l => { const before = newTaskCount(), was = new Set(M.given.filter(a => (a.newFor || []).includes(ctx.me())).map(a => a.id + (a.comments || []).length));
    M.given = l; if (M.gLoaded) l.filter(a => (a.newFor || []).includes(ctx.me()) && !was.has(a.id + (a.comments || []).length)).forEach(a => toast(`💬 ${X.pname(a.to).split(' ')[0]} commented on “${a.t}”`)); M.gLoaded = true;
    if (newTaskCount() !== before && !M.typing) ctx.draw(); else re(); }, e => { M.tErr = errText(e); re(); }));
  ctx.unsubs.push(ctx.backend.watch('meta/notices', d => { const l = (d && d.list) || [];
    if (M.nKnown) l.filter(n => !M.nKnown.has(n.id) && n.by !== ctx.me() && forMe(n)).forEach(n => toast(`📢 Notice from ${X.pname(n.by).split(' ')[0]}: ${n.t || n.body.slice(0, 60)}. Open My day and tap “I’ve read it”.`));
    M.notes = l; M.nKnown = new Set(l.map(n => n.id)); if (!M.typing) ctx.draw(); }, () => {}));
  ctx.unsubs.push(ctx.backend.watch('meta/nseen_' + ctx.me(), d => { M.nseen = (d && d.ids) || {}; if (ctx.tab() === 'my' && !M.typing) ctx.draw(); }, () => {}));
  ctx.unsubs.push(ctx.backend.watchList('calev', [['date', '>=', addD(today(), -120)]], es => { M.ev = es; if (['my', 'cal'].includes(ctx.tab())) ctx.draw(); }, () => {}));
}
const mine = () => M.mine || { tasks: [], done: {}, pins: [] };
async function saveMine(patch) { M.mine = { ...mine(), ...patch }; try { await X.backend.set('mytasks/' + X.me(), M.mine); } catch (e) { toast(errText(e), 'bad'); } X.draw(); }

/* ---------- Tasks ---------- */
const monday = k => { const d = new Date(k + 'T12:00'), w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return ymd(d); };
function periodOf(t, k) {   // the key for "this time round", or null if it isn't due on day k
  const d = new Date(k + 'T12:00');
  if (t.freq === 'daily') return k;
  if (t.freq === 'weekdays') return d.getDay() % 6 ? k : null;
  if (t.freq === 'weekly') return 'w' + monday(k);
  if (t.freq === 'monthly') return k.slice(0, 7);
  return 'once';
}
// Today's list: daily ones, this week's and this month's until done (shown from their weekday / day of month on), and one-offs until done.
function todays() {
  const k = today(), d = new Date(k + 'T12:00'), dn = mine().done || {};
  return (mine().tasks || []).map(t => { const p = periodOf(t, k); if (!p) return null;
    if (t.freq === 'weekly' && t.wd != null && (d.getDay() + 6) % 7 < (+t.wd + 6) % 7 && dn[t.id] !== p) return null;
    if (t.freq === 'monthly' && t.md && d.getDate() < +t.md && dn[t.id] !== p) return null;
    if (t.freq === 'once' && dn[t.id] === 'once' && dn[t.id + '_at'] && dn[t.id + '_at'] < k) return null;
    const late = t.freq === 'once' && t.due && t.due < k && dn[t.id] !== p;
    return { t, p, done: dn[t.id] === p, late }; }).filter(Boolean);
}
function taskForm(t) {
  const tabs = X.tabs();
  const who = X.officePeople ? X.officePeople().filter(p => p.id !== X.me()) : [];
  X.dialog(t ? 'Task' : 'Add a task', `${!t && who.length ? `<label>For <span class="small muted">(Me, or tap the people it’s for)</span></label><div class="chips" id="tkWho"><button type="button" class="chip on" data-who="">✓ Me</button>${who.map(p => `<button type="button" class="chip" data-who="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div>` : ''}
    <label>Task<input id="tkT" value="${esc((t && t.t) || '')}" placeholder="e.g. Approve timesheets"></label>
    <label id="tkNl" hidden>Note for them (optional)<textarea id="tkN" rows="2" placeholder="Anything they need to know"></textarea></label>
    <div class="two"><label>How often<select id="tkF">${FREQ.map(([v, l]) => `<option value="${v}" ${((t && t.freq) || 'daily') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label id="tkWl">On<select id="tkW">${WD.map((w, i) => `<option value="${i}" ${(t && +t.wd === i) || (!t && i === 1) ? 'selected' : ''}>${w}</option>`).join('')}</select></label>
      <label id="tkMl">Day of the month<input type="number" id="tkM" min="1" max="28" value="${esc((t && t.md) || 1)}"></label><label id="tkDl">By<input type="date" id="tkD" value="${esc((t && t.due) || '')}"></label></div>
    <label>Opens (optional)<select id="tkL"><option value="">–</option>${tabs.map(([k, l]) => `<option value="${esc(k)}" ${(t && t.link) === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`,
    [...(t ? [{ label: 'Delete', cls: 'danger', two: 'Tap again to delete', run: dd => { saveMine({ tasks: mine().tasks.filter(x => x.id !== t.id) }); dd.close(); } }] : []), { label: 'Cancel' },
     { label: 'Save', cls: 'primary', run: async dd => { const v = $('#tkT').value.trim(); if (!v) return toast('Say what the task is', 'bad');
       const picked = $('#tkWho') ? $$('#tkWho [data-who].on').map(b => b.dataset.who) : [''], to = picked.filter(Boolean), meToo = picked.includes('');
       if (!picked.length) return toast('Pick who it’s for', 'bad');
       if (to.length) { const grp = nid() + nid(), now = Date.now();
         try { for (const id of to) await X.backend.set('atasks/' + nid() + nid(), { to: id, by: X.me(), at: now, grp, n: to.length, t: v, due: $('#tkD').value, link: $('#tkL').value, note: $('#tkN').value.trim(), done: false, seenAt: null });
           toast(`Sent to ${to.map(id => X.pname(id).split(' ')[0]).join(', ')}`); } catch (e) { return toast(errText(e), 'bad'); }
         return dd.close(); }
       const r = { id: (t && t.id) || nid(), t: v, freq: picked.some(Boolean) ? 'once' : $('#tkF').value, wd: +$('#tkW').value, md: +$('#tkM').value || 1, due: $('#tkD').value, link: $('#tkL').value };
       saveMine({ tasks: t ? mine().tasks.map(x => x.id === t.id ? r : x) : [...(mine().tasks || []), r] }); dd.close(); } }]);
  // Someone else's task is one-off (with an optional date): their own repeating list stays theirs.
  const sh = () => { const other = $('#tkWho') && $$('#tkWho [data-who].on').some(b => b.dataset.who); $('#tkF').closest('label').hidden = !!other; $('#tkNl').hidden = !other; const f = other ? 'once' : $('#tkF').value; $('#tkWl').hidden = f !== 'weekly'; $('#tkMl').hidden = f !== 'monthly'; $('#tkDl').hidden = f !== 'once'; };
  $('#tkF').onchange = sh;
  // For: either me (my own task) or other people (sent to them, not on my list).
  $$('#tkWho [data-who]').forEach(b => b.onclick = () => { b.classList.toggle('on');
    const lbl = x => (x.classList.contains('on') ? '✓ ' : '') + (x.dataset.who ? X.pname(x.dataset.who) : 'Me');
    if (b.classList.contains('on')) $$('#tkWho [data-who]').forEach(x => { if (x !== b && (!b.dataset.who ? x.dataset.who : !x.dataset.who) && x.classList.contains('on')) { x.classList.remove('on'); x.textContent = lbl(x); } }); b.textContent = (b.classList.contains('on') ? '✓ ' : '') + (b.dataset.who ? X.pname(b.dataset.who) : 'Me'); sh(); });
  sh();
}

/* ---------- My day ---------- */
export function myDayTab(p) {
  // One-off tasks finished before Completed existed: file them there once.
  { const dn = mine().done || {}, old = (mine().tasks || []).filter(t => t.freq === 'once' && dn[t.id] === 'once');
    if (M.mine && old.length && !M.filedOld) { M.filedOld = true; saveMine({ tasks: mine().tasks.filter(t => !old.includes(t)), archive: [...old.map(t => ({ ...t, doneAt: dn[t.id + '_at'] ? new Date(dn[t.id + '_at'] + 'T12:00').getTime() : Date.now() })), ...(mine().archive || [])].slice(0, 150) }); return; } }
  const me = X.person() || {}, hr = new Date().getHours(), first = (me.name || '').split(' ')[0];
  const flags = X.flags().filter(f => f.go !== 'my'), td = todays(), week = items(today(), addD(today(), 7)).filter(i => !M.off[i.src]), pins = mine().pinsSet || (mine().pins || []).length ? (mine().pins || []) : X.defaultPins(), tabs = X.tabs();
  const left = td.filter(x => !x.done).length, disp = X.dispatch ? X.dispatch() : '';
  p.innerHTML = `<div class="card mdhead"><div><h2 style="margin:0">Good ${hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening'}${first ? ', ' + esc(first) : ''}</h2><p class="small muted" style="margin:2px 0 0">${esc(new Date().toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }))}${td.length ? ` · ${left ? `${left} task${left > 1 ? 's' : ''} left today` : 'all of today’s tasks done ✓'}` : ''}</p></div></div>
  ${noticesHTML()}
  ${X.urgent ? X.urgent() : ''}
  ${mine().noWx ? '' : forecastHTML().replace('<h3 style="margin:0">🌤 7-day forecast', '<h3 style="margin:0"><button type="button" class="link small" id="wxHide" title="Hide the forecast from your My day" style="float:right;margin-left:8px">Hide</button>🌤 7-day forecast')}
  ${disp}
  ${M.tErr ? `<div class="banner warn">Tasks from others couldn’t load: ${esc(M.tErr)}. Close the app fully and open it again; if it keeps happening, the database rules may need publishing.</div>` : ''}
  <div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Needs you</h3><button class="link small" type="button" id="pnEdit">✎ Shortcuts</button></div>${flags.length ? `<div class="sdtiles" style="margin-top:10px">${flags.map(f => `<button type="button" class="sdtile ${f.color || 'amber'}" data-go="${esc(f.go || '')}"><b>${esc(String(f.n))}</b><span>${esc(f.label)}</span></button>`).join('')}</div>` : '<p class="muted" style="margin:10px 0 0">Nothing waiting on you right now. 👍</p>'}
    ${(() => { const ps = pins.map(k => tabs.find(x => x[0] === k)).filter(Boolean); return ps.length ? `<div class="sdtiles" style="margin-top:10px">${ps.map(([k, l]) => `<button type="button" class="sdtile pin" data-go="${esc(k)}"><b>${pinIcon(k)}</b><span>${esc(l)}</span></button>`).join('')}</div>` : ''; })()}</div>
  ${X.alerts ? X.alerts() : ''}
  ${(() => { const nw = M.inbox.filter(a => !a.done && !a.seenAt); return nw.length ? `<div class="banner warn mdnew">${nw.map(a => `<div class="row" style="gap:8px;justify-content:space-between;flex-wrap:nowrap"><div>📌 <b>New task from ${esc(X.pname(a.by).split(' ')[0])}:</b> ${esc(a.t)}${a.due ? ` <span class="small">· by ${esc(dLong(a.due))}</span>` : ''}${a.note ? `<div class="small">${esc(a.note)}</div>` : ''}</div><button class="btn sm primary" type="button" data-seen="${a.id}">Got it</button></div>`).join('')}</div>` : ''; })()}
  ${(() => {
    // One Tasks card (tabs: Mine / Assigned to others) beside a compact agenda grouped by day.
    if (M.ttab == null) M.ttab = lsGet('md-ttab', 'mine');
    const k = today(), inb = M.inbox.filter(a => !a.done).sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9')));
    const groups = {}; M.given.forEach(a => { const g = a.grp || a.id; (groups[g] = groups[g] || []).push(a); });
    const allG = Object.values(groups).sort((x, y) => y[0].at - x[0].at), gl = allG.filter(g => !g.every(a => a.done)).slice(0, 40), fin = allG.filter(g => g.every(a => a.done)).slice(0, 40);
    const tab = M.ttab === 'given' && M.given.length ? 'given' : 'mine', nMine = td.filter(x => !x.done).length + inb.length;
    const due = x => x.t.freq === 'daily' || x.t.freq === 'weekdays' ? '' : x.t.freq === 'weekly' ? 'this week' : x.t.freq === 'monthly' ? 'this month' : x.t.due ? (x.late ? '<b style="color:#b8323a">was due ' + esc(dLong(x.t.due)) + '</b>' : 'by ' + esc(dLong(x.t.due))) : '';
    const own = td.map(x => `<li class="${x.done ? 'done' : ''}"><label class="chk"><input type="checkbox" data-tk="${x.t.id}" ${x.done ? 'checked' : ''}> <span>${esc(x.t.t)}</span></label><span class="small muted">${due(x)}</span>${x.t.link ? `<button class="link small" type="button" data-go="${esc(x.t.link)}">open ›</button>` : ''}<button class="tkmore" type="button" data-tke="${x.t.id}" aria-label="Edit task">✎</button></li>`).join('');
    const from = inb.map(a => `<li class="${!a.seenAt ? 'unseen' : ''}"><label class="chk"><input type="checkbox" data-at="${a.id}"> <span>${esc(a.t)}</span></label>${stTag(a)}${cmTag(a)}<span class="small muted">from ${esc(X.pname(a.by).split(' ')[0])}${a.due ? (a.due < k ? ' · <b style="color:#b8323a">was due ' + esc(dLong(a.due)) + '</b>' : ' · by ' + esc(dLong(a.due))) : ''}</span>${a.link ? `<button class="link small" type="button" data-go="${esc(a.link)}">open ›</button>` : ''}${a.note ? `<div class="small muted" style="width:100%;margin-left:28px">${esc(a.note)}</div>` : ''}</li>`).join('');
    const cut = Date.now() - 90 * 864e5, arch = [...(mine().archive || []).filter(a => a.doneAt >= cut).map(a => ({ id: a.id, t: a.t, at: a.doneAt, kind: 'own' })), ...M.inbox.filter(a => a.done && (a.doneAt || 0) >= cut).map(a => ({ id: a.id, t: a.t, at: a.doneAt, kind: 'at', from: a.by }))].sort((a, b) => b.at - a.at);
    const ST = a => a.done ? ['done', 'g'] : a.status === 'progress' ? ['in progress', 'b'] : a.seenAt ? ['seen', 's'] : ['not seen yet', 'n'];
    const ini = id => (X.pname(id) || '?').split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();
    const gRow = g => { const key = g[0].grp || g[0].id, dn = g.filter(a => a.done).length, seen = g.filter(a => a.seenAt || a.done).length, op = !!(M.gexp || {})[key];
      return `<li class="tkg"><button type="button" class="tkgh" data-gx="${esc(key)}" aria-expanded="${op}"><span class="tkar" aria-hidden="true">${op ? '▾' : '▸'}</span><span class="tkgt">${esc(g[0].t)}${g[0].due ? ` <span class="small muted">· by ${esc(dLong(g[0].due))}</span>` : ''}</span><span class="tkavs">${g.map(a => `<span class="tkav ${ST(a)[1]}" title="${esc(X.pname(a.to))}: ${ST(a)[0]}">${esc(ini(a.to))}</span>`).join('')}</span><span class="small muted tkgc">${dn ? `${dn} of ${g.length} done` : `${seen} of ${g.length} seen`}</span></button>
        ${op ? `<div class="tkgd">${g.map(a => `<div class="row small" style="gap:8px;align-items:center;flex-wrap:wrap;padding:3px 0"><span class="tkav ${ST(a)[1]}">${esc(ini(a.to))}</span><b>${esc(X.pname(a.to).split(' ')[0])}</b><span class="muted">${a.done ? 'done ' + esc(new Date(a.doneAt).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })) : ST(a)[0]}</span>${cmTag(a)}<button class="link small" type="button" data-atx="${a.id}" style="color:#b8323a;margin-left:auto">remove</button></div>`).join('')}</div>` : ''}</li>`; };
    const byDay = {}; week.slice(0, 14).forEach(i => { (byDay[i.date] = byDay[i.date] || []).push(i); });
    return `<div class="mdgrid md2"><div class="mdcol"><div class="card tkcard"><div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h3 style="margin:0">Tasks</h3><span class="row" style="gap:8px;align-items:center"><span class="seg">${[['mine', `Mine${nMine ? ' ' + nMine : ''}`], ...(M.given.length ? [['given', `Assigned${gl.length ? ' ' + gl.length : ''}`]] : [])].map(([v, l]) => `<button type="button" class="tt-${v} ${tab === v ? 'on' : ''}" data-ttab="${v}">${l}</button>`).join('')}</span><button class="btn sm" type="button" id="tkAdd">+ Task</button></span></div>
      ${tab === 'mine' ? `<ul class="mdtasks">${own || ''}${inb.length ? `<li class="tksub">📥 From others</li>${from}` : ''}${!own && !inb.length ? '<li class="small muted">Nothing on your list today.</li>' : ''}</ul>
        ${(mine().tasks || []).length > td.length ? `<details class="tkfoot"><summary class="small muted">All my tasks (${mine().tasks.length})</summary><ul class="tclist">${mine().tasks.map(t => `<li>${esc(t.t)} <span class="small muted">${esc((FREQ.find(f => f[0] === t.freq) || [])[1] || '')}${t.freq === 'weekly' ? ', ' + WD[t.wd || 0] : t.freq === 'monthly' ? ', day ' + (t.md || 1) : ''}</span> <button class="link small" type="button" data-tke="${t.id}">edit</button></li>`).join('')}</ul></details>` : ''}
        ${arch.length ? `<details class="tkfoot"><summary class="small muted">${arch.length} completed in the last 90 days</summary><ul class="tclist">${arch.slice(0, 100).map(a => `<li><span style="text-decoration:line-through;opacity:.75">${esc(a.t)}</span> <span class="small muted">${a.from ? 'from ' + esc(X.pname(a.from).split(' ')[0]) + ' · ' : ''}done ${esc(new Date(a.at).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' }))}</span> <button class="link small" type="button" data-undo="${a.kind}:${esc(a.id)}">↩ Put back</button></li>`).join('')}</ul></details>` : ''}`
      : `<ul class="mdtasks">${gl.map(gRow).join('') || '<li class="small muted">Nothing open.</li>'}</ul>${fin.length ? `<details class="tkfoot"><summary class="small muted">${fin.length} done</summary><ul class="mdtasks">${fin.map(gRow).join('')}</ul></details>` : ''}<p class="small muted" style="margin:6px 0 0">Tap a task to see each person, comments and remove.</p>`}
      </div></div><div class="mdcol"><div class="card"><div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">This week</h3><button class="btn sm" type="button" data-go="cal">Calendar ›</button></div>
      ${week.length ? Object.entries(byDay).map(([d, L]) => `<div class="calday-h">${d === today() ? 'Today' : esc(dLong(d))}</div><ul class="mdcal">${L.map(i => `<li ${i.open || i.go ? `data-wi="${week.indexOf(i)}" style="cursor:pointer" title="Open"` : ''}><span class="mddot" style="background:${SRC[i.src][1]}"></span><span style="flex:1">${esc(i.title)}${i.open || i.go ? ' <span class="small muted">›</span>' : ''}</span>${i.time ? `<span class="small muted">${esc(i.time)}</span>` : ''}</li>`).join('')}</ul>`).join('') : '<p class="muted small">Nothing on the calendar this week.</p>'}</div></div></div>`; })()}${X.workflow ? X.workflow() : ''}${notebookHTML()}
${mine().noWx ? '<p class="small muted" style="margin:10px 2px"><button type="button" class="link small" id="wxShow">🌤 Show the forecast</button></p>' : ''}`;
  $$('[data-go]', p).forEach(b => b.onclick = () => b.dataset.go && X.go(b.dataset.go));
  $$('[data-wi]', p).forEach(li => li.onclick = () => { const i = week[+li.dataset.wi]; if (!i) return; if (i.go) X.go(i.go); if (i.open) setTimeout(i.open, 150); });   // a sick day opens their timesheet on that day
  $$('[data-ttab]', p).forEach(b => b.onclick = () => { M.ttab = b.dataset.ttab; lsSet('md-ttab', M.ttab); X.draw(); });
  $$('[data-gx]', p).forEach(b => b.onclick = e => { if (e.target.closest('[data-atx],.link')) return; M.gexp = { ...(M.gexp || {}), [b.dataset.gx]: !(M.gexp || {})[b.dataset.gx] }; X.draw(); });
  if (X.wireAlerts) X.wireAlerts(p);
  if (X.wireWorkflow) X.wireWorkflow(p);
  wireNotices(p);
  if (!mine().noWx) wireForecast(p);
  { const h = $('#wxHide', p); if (h) h.onclick = () => { saveMine({ noWx: true }); toast('Forecast hidden. Bring it back with “Show the forecast” at the bottom of My day.'); }; }
  { const sh = $('#wxShow', p); if (sh) sh.onclick = () => saveMine({ noWx: false }); }
  wireNotebook(p);
  $('#tkAdd', p).onclick = () => taskForm(null);
  $$('[data-seen]', p).forEach(b => b.onclick = async () => { b.disabled = true; try { await X.backend.update('atasks/' + b.dataset.seen, { seenAt: Date.now() }); } catch (e) { toast(errText(e), 'bad'); b.disabled = false; } });
  $$('[data-at]', p).forEach(c => c.onchange = async () => { if (c.checked) { const li = c.closest('li'); if (li) li.classList.add('filing'); toast('✅ Done: filed under Completed'); } try { await X.backend.update('atasks/' + c.dataset.at, c.checked ? { done: true, doneAt: Date.now(), seenAt: Date.now() } : { done: false, doneAt: null }); } catch (e) { toast(errText(e), 'bad'); } });
  $$('[data-atx]', p).forEach(b => { let arm = false; b.onclick = async () => { if (!arm) { arm = true; b.textContent = 'tap again to remove'; return; } try { await X.backend.del('atasks/' + b.dataset.atx); } catch (e) { toast(errText(e), 'bad'); } }; });
  $$('[data-tke]', p).forEach(b => b.onclick = () => taskForm(mine().tasks.find(t => t.id === b.dataset.tke)));
  $$('[data-atc]', p).forEach(b => b.onclick = () => atTask(b.dataset.atc));
  $$('[data-undo]', p).forEach(b => b.onclick = async () => { const [kind, id] = b.dataset.undo.split(':');
    if (kind === 'own') { const a = (mine().archive || []).find(x => x.id === id); if (!a) return; const { doneAt, ...t } = a; const dn = { ...(mine().done || {}) }; delete dn[id]; delete dn[id + '_at'];
      saveMine({ tasks: [...(mine().tasks || []), t], archive: mine().archive.filter(x => x.id !== id), done: dn }); }
    else { try { await X.backend.update('atasks/' + id, { done: false, doneAt: null, status: 'progress' }); } catch (e) { toast(errText(e), 'bad'); } }
    toast('Put back on your list'); });
  // A one-off task checked done is filed in Completed (mytasks.archive) and leaves the list; recurring ones just tick for this period.
  $$('[data-tk]', p).forEach(c => c.onchange = () => { const x0 = td.find(y => y.t.id === c.dataset.tk);
    if (c.checked && x0 && x0.t.freq === 'once') { const li = c.closest('li'); if (li) li.classList.add('filing');
      setTimeout(() => saveMine({ tasks: mine().tasks.filter(t => t.id !== x0.t.id), archive: [{ ...x0.t, doneAt: Date.now() }, ...(mine().archive || [])].slice(0, 150) }), 450); toast('✅ Done: filed under Completed'); return; }
    const x = x0, dn = { ...(mine().done || {}) }; if (c.checked) { dn[x.t.id] = x.p; dn[x.t.id + '_at'] = today(); } else { delete dn[x.t.id]; delete dn[x.t.id + '_at']; } saveMine({ done: dn }); });
  // Each tick saves straight away (tiles appear or go as you tick); Done just closes. Unticking everything leaves no shortcuts.
  $('#pnEdit', p).onclick = () => { const cur = pins;
    const d = X.dialog('Shortcuts on My day', `<p class="small muted" style="margin-top:0">Tick the screens you want as tiles on My day. Changes save as you tick.</p><div class="sfopts">${tabs.map(([k, l]) => `<label class="chk"><input type="checkbox" data-pn="${esc(k)}" ${cur.includes(k) ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</div>`,
      [{ label: 'Done', cls: 'primary', run: dd => { dd.close(); X.draw(); } }]);
    const box = d && d.querySelectorAll ? d : document;
    box.querySelectorAll('[data-pn]').forEach(c => c.onchange = () => { const sel = [...box.querySelectorAll('[data-pn]')].filter(x => x.checked).map(x => x.dataset.pn); M.mine = { ...mine(), pins: sel, pinsSet: true }; X.backend.set('mytasks/' + X.me(), M.mine).catch(e => toast(errText(e), 'bad')); }); };
}

/* ---------- Calendar ---------- */
function items(from, to) {
  const ev = M.ev.filter(e => (e.end || e.date) >= from && e.date <= to).flatMap(e => { const out = []; for (let k = e.date < from ? from : e.date; k <= (e.end || e.date) && k <= to; k = addD(k, 1)) out.push({ date: k, title: e.title, time: k === e.date ? e.time : '', src: 'ev', id: e.id }); return out; });
  return [...ev, ...(X.calItems ? X.calItems(from, to) : [])].filter(i => SRC[i.src]).sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || '') || a.src.localeCompare(b.src));
}
export function calTab(p) {
  const base = M.mon || today().slice(0, 7), first = new Date(base + '-01T12:00'), start = addD(base + '-01', -first.getDay());   // weeks run Sunday to Saturday
  const days = Array.from({ length: 42 }, (_, i) => addD(start, i)), all = items(days[0], days[41]).filter(i => !M.off[i.src]);
  const by = {}; all.forEach(i => { (by[i.date] = by[i.date] || []).push(i); });
  const t = today(), sel = M.sel || t, selL = by[sel] || [];
  p.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div class="row" style="gap:6px;align-items:center"><button class="btn sm" type="button" id="cmP" aria-label="Previous month">‹</button><h2 style="margin:0;min-width:180px;text-align:center">${esc(first.toLocaleDateString('en-CA', { month: 'long', year: 'numeric' }))}</h2><button class="btn sm" type="button" id="cmN" aria-label="Next month">›</button><button class="btn sm" type="button" id="cmT">Today</button></div>
      <button class="btn sm primary" type="button" id="ceAdd">+ Event</button></div>
    <div class="row" style="gap:4px;flex-wrap:wrap;margin-top:8px">${Object.entries(SRC).map(([k, [l, c]]) => `<label class="chk small calsrc"><input type="checkbox" data-src="${k}" ${M.off[k] ? '' : 'checked'}> <span class="mddot" style="background:${c}"></span>${esc(l)}</label>`).join('')}</div></div>
  <div class="card calcard"><div class="calgrid">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<div class="calh">${d}</div>`).join('')}
    ${days.map(k => { const l = by[k] || []; return `<div role="button" tabindex="0" class="calday ${k.slice(0, 7) !== base ? 'other' : ''} ${k === t ? 'today' : ''} ${k === sel ? 'sel' : ''}" data-day="${k}" title="Open ${esc(k)}"><span class="caln">${+k.slice(8)}</span><span class="caladd" data-addday="${k}" title="Add an event on this day">＋</span>
      ${l.slice(0, 3).map((i, n) => `<span class="calchip" data-chip="${k}|${n}" style="background:${SRC[i.src][1]}" title="${esc(i.title)}">${esc(i.title)}</span>`).join('')}${l.length > 3 ? `<span class="small muted">+${l.length - 3} more</span>` : ''}</div>`; }).join('')}</div>
    <p class="small muted" style="margin:6px 2px 0">Tap a day to see everything on it, tap an item to open it, or tap ＋ on a day to add an event.</p></div>
  <div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">${esc(new Date(sel + 'T12:00').toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric' }))}</h3><button class="btn sm" type="button" id="ceAddDay">+ Event this day</button></div>
    ${selL.length ? `<ul class="mdcal">${selL.map(i => `<li><span class="mddot" style="background:${SRC[i.src][1]}"></span><span>${i.time ? '<b>' + esc(i.time) + '</b> ' : ''}${esc(i.title)} <span class="small muted">${esc(SRC[i.src][0])}</span></span>${i.id ? ` <button class="link small" type="button" data-ev="${i.id}">edit</button> <button class="link small" type="button" data-ics="${i.id}">📅 add to my calendar</button>` : i.open ? ` <button class="link small" type="button" data-oi="${selL.indexOf(i)}">open ›</button>` : i.go ? ` <button class="link small" type="button" data-go="${esc(i.go)}">open ›</button>` : ''}</li>`).join('')}</ul>` : '<p class="muted small">Nothing this day.</p>'}</div>`;
  const mv = n => { const d = new Date(base + '-15T12:00'); d.setMonth(d.getMonth() + n); M.mon = ymd(d).slice(0, 7); X.draw(); };
  $('#cmP', p).onclick = () => mv(-1); $('#cmN', p).onclick = () => mv(1); $('#cmT', p).onclick = () => { M.mon = null; M.sel = ''; X.draw(); };
  $$('[data-src]', p).forEach(c => c.onchange = () => { M.off[c.dataset.src] = !c.checked; try { localStorage.setItem('hl-cal-off', JSON.stringify(M.off)); } catch (e) {} X.draw(); });
  // Open one item: an office event opens its form; anything else goes to where it lives (time off, safety, fleet…).
  const openItem = i => { if (!i) return; if (i.open) { if (i.go) X.go(i.go); return setTimeout(i.open, 150); } if (i.id && i.src === 'ev') return evForm(M.ev.find(e => e.id === i.id)); if (i.id) { const e = M.ev.find(x => x.id === i.id); if (e) return evForm(e); } if (i.go) return X.go(i.go); dayDlg(i.date); };
  $$('[data-oi]', p).forEach(b => b.onclick = () => openItem(selL[+b.dataset.oi]));
  const dayDlg = k => { const l = by[k] || [];
    const d = X.dialog(new Date(k + 'T12:00').toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric' }), l.length ? `<div class="caldlg">${l.map((i, n) => `<button type="button" class="caldi" data-dli="${n}"><span class="mddot" style="background:${SRC[i.src][1]}"></span><span>${i.time ? '<b>' + esc(i.time) + '</b> ' : ''}${esc(i.title)} <span class="small muted">${esc(SRC[i.src][0])}</span></span><span class="small muted">${i.id ? 'Edit ›' : i.go ? 'Open ›' : ''}</span></button>`).join('')}</div>` : '<p class="muted">Nothing on this day.</p>',
      [{ label: 'Close' }, { label: '+ Event this day', cls: 'primary', run: dd => { dd.close(); evForm(null, k); } }]);
    $$('[data-dli]', d).forEach(b => b.onclick = () => { const i = l[+b.dataset.dli]; if (!i.id && !i.go && !i.open) return; d.close(); openItem(i); }); };
  $$('[data-day]', p).forEach(b => { b.onclick = e => { const k = b.dataset.day;
      const ad = e.target.closest('[data-addday]'); if (ad) { M.sel = k; return evForm(null, k); }
      const ch = e.target.closest('[data-chip]'); if (ch) { const [dk, n] = ch.dataset.chip.split('|'); return openItem((by[dk] || [])[+n]); }
      M.sel = k; dayDlg(k); setTimeout(() => X.draw(), 0); };
    b.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.click(); } }; });
  $('#ceAdd', p).onclick = () => evForm(null, sel); $('#ceAddDay', p).onclick = () => evForm(null, sel);
  $$('[data-ev]', p).forEach(b => b.onclick = () => evForm(M.ev.find(e => e.id === b.dataset.ev)));
  $$('[data-ics]', p).forEach(b => b.onclick = () => ics(M.ev.find(e => e.id === b.dataset.ics)));
  $$('[data-go]', p).forEach(b => b.onclick = () => X.go(b.dataset.go));
}
function evForm(e, day) {
  X.dialog(e ? 'Event' : 'Add an event', `<label>What<input id="evT" value="${esc((e && e.title) || '')}" placeholder="e.g. Safety meeting, insurance renewal call"></label>
    <div class="two"><label>Date<input type="date" id="evD" value="${esc((e && e.date) || day || today())}"></label><label>Ends (optional, for more than a day)<input type="date" id="evE" value="${esc((e && e.end) || '')}"></label></div>
    <label>Time (optional)<input type="time" id="evH" value="${esc((e && e.time) || '')}"></label><label>Notes<textarea id="evN" rows="2">${esc((e && e.notes) || '')}</textarea></label>
    ${e ? `<p class="small muted">Added by ${esc(X.pname(e.by) || '')}</p>` : ''}`,
    [...(e ? [{ label: 'Delete', cls: 'danger', two: 'Tap again to delete', run: async dd => { try { await X.backend.del('calev/' + e.id); dd.close(); } catch (er) { toast(errText(er), 'bad'); } } }] : []), { label: 'Cancel' },
     { label: 'Save', cls: 'primary', run: async dd => { const title = $('#evT').value.trim(), date = $('#evD').value; if (!title || !date) return toast('Add what and when', 'bad');
       const end = $('#evE').value > date ? $('#evE').value : '', data = { title, date, end, time: $('#evH').value, notes: $('#evN').value.trim(), ...(e ? { upd: Date.now() } : { by: X.me(), at: Date.now() }) };
       try { await X.backend.set('calev/' + ((e && e.id) || X.backend.newId('calev')), data, { merge: true }); dd.close(); toast('Saved'); } catch (er) { toast(errText(er), 'bad'); } } }]);
}
function ics(e) {
  const dt = k => k.replace(/-/g, ''), st = e.time ? `DTSTART:${dt(e.date)}T${e.time.replace(':', '')}00` : `DTSTART;VALUE=DATE:${dt(e.date)}`;
  const en = e.time ? `DTEND:${dt(e.date)}T${String(+e.time.slice(0, 2) + 1).padStart(2, '0')}${e.time.slice(3)}00` : `DTEND;VALUE=DATE:${dt(addD(e.end || e.date, 1))}`;
  const txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Heninger HL//EN', 'BEGIN:VEVENT', `UID:${e.id}@hl`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`, st, en, `SUMMARY:${e.title.replace(/[,;]/g, ' ')}`, e.notes ? `DESCRIPTION:${e.notes.replace(/\n/g, '\\n').replace(/[,;]/g, ' ')}` : '', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/calendar' })); a.download = e.title.replace(/[^\w ]/g, '').slice(0, 40) + '.ics'; a.click();
}

// Add a task from anywhere (the phone's ＋ New).
export const newTaskForm = () => taskForm();
