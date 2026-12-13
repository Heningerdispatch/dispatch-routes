// Message centre: the office sends messages to everyone, to groups or to people; they pop up in the crew app.
//   msgs/{id}    = { title, body, by, at, to: { all } | { groups: [] } | { pids: [] }, toTxt, pids: [recipient ids], imp, exp, share, office, seen: { officeId: ms } }
//   msgread/{msgId}_{pid} = { msgId, pid, at, ack, last, from, office }   (read / "Got it"; last = when they last looked at the replies)
//   msgrep/{id}  = { msgId, pid, by, at, text, shared, pids, from, office }
//   PRIVATE BY DEFAULT: only the sender (from = msgs.by) and the people it was sent to see a message and its replies.
//     office: true = the sender chose "Share with the office", so every office login can see it too.
//     Private (share off): each person has their own thread with the office (pid = that person). Shared: one thread everyone on the message sees.
import { $, $$, esc, t12, day, toast, errText, twoTap } from './common.js';
import { GROUPS, groupsCfg, groupOf } from './groups.js';

const M = { ctx: null, msgs: [], reads: [], reps: [], src: {}, unsubs: [], view: null };
const me = () => M.ctx.me(), pn = id => (M.ctx.pname ? M.ctx.pname(id) : id) || '';
const office = () => M.ctx.app === 'office';
const live = m => !m.exp || m.exp > Date.now();
const readOf = (m, pid = me()) => M.reads.find(r => r.msgId === m.id && r.pid === pid);
const repsOf = m => M.reps.filter(r => r.msgId === m.id).sort((a, b) => a.at - b.at);
const mine = m => m.by === me();   // I sent it (or it's shared with the office and I'm office)
const priv = m => m.office ? { from: m.by, office: true } : { from: m.by, office: false };

export function startMsgs(ctx) {
  stopMsgs(); M.ctx = ctx; const be = ctx.backend, re = () => { ctx.redraw && ctx.redraw(); if (M.view && $('#msgDlg') && $('#msgDlg').open && !typing()) M.view(); if (!office()) setTimeout(popup, 300); };
  const cut = Date.now() - 180 * 864e5, uniq = ks => { const o = new Map(); ks.forEach(k => (M.src[k] || []).forEach(x => o.set(x.id, x))); return [...o.values()]; };
  const merge = () => { M.msgs = uniq(['m1', 'm2', 'm3']).filter(m => !office() || m.at >= cut); M.reads = uniq(['r1', 'r2', 'r3']); M.reps = uniq(['p1', 'p2', 'p3', 'p4']); };
  const w = (k, coll, wh) => M.unsubs.push(be.watchList(coll, wh, l => { M.src[k] = l; merge(); re(); }, () => {}));
  M.src = {};
  // Everyone: messages sent to me, my own reads, my own replies and group conversations I'm on.
  w('m1', 'msgs', [['pids', 'array-contains', me()]]);
  w('r1', 'msgread', [['pid', '==', me()]]);
  w('p1', 'msgrep', [['pid', '==', me()]]);
  w('p2', 'msgrep', [['shared', '==', true], ['pids', 'array-contains', me()]]);
  if (office()) {
    // Office: plus messages I sent (and their reads/replies), plus any a sender shared with the office.
    w('m2', 'msgs', [['by', '==', me()]]);            w('m3', 'msgs', [['office', '==', true]]);
    w('r2', 'msgread', [['from', '==', me()]]);       w('r3', 'msgread', [['office', '==', true]]);
    w('p3', 'msgrep', [['from', '==', me()]]);        w('p4', 'msgrep', [['office', '==', true]]);
  }
  return stopMsgs;
}
export function stopMsgs() { M.unsubs.forEach(u => { try { u(); } catch (e) {} }); M.unsubs = []; }
const typing = () => { const a = document.activeElement; return a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && $('#msgDlg') && $('#msgDlg').contains(a); };

function dlg(title, body, buttons) {
  let d = $('#msgDlg');
  if (!d) { d = document.createElement('dialog'); d.id = 'msgDlg'; d.className = 'podlg'; d.innerHTML = '<div class="dh"></div><div class="db"></div><div class="df"></div>'; document.body.appendChild(d); d.addEventListener('close', () => { M.view = null; }); }
  M.view = null; const dh = $('.dh', d); if (!office()) { dh.innerHTML = `<button type="button" class="dback">‹ Back</button><span>${esc(title)}</span>`; $('.dback', dh).onclick = () => d.close(); } else dh.textContent = title;
  $('.db', d).innerHTML = body; d.onchange = null; const f = $('.df', d); f.innerHTML = '';
  for (const b of buttons) { const el = document.createElement('button'); el.type = 'button'; el.className = 'btn ' + (b.cls || ''); el.textContent = b.label; if (b.two) twoTap(el, b.two, () => b.run(d)); else el.onclick = () => b.run ? b.run(d) : d.close(); f.appendChild(el); }
  if (!d.open) d.showModal(); return d;
}
const thread = (L, mine) => L.length ? `<div class="msgthread">${L.map(r => `<div class="msgb ${r.by === mine ? 'me' : ''}"><div class="small muted">${esc(r.by === mine ? 'You' : pn(r.by))} · ${esc(day(r.at))} ${esc(t12(r.at))}</div><div class="pre">${esc(r.text)}</div></div>`).join('')}</div>` : '';
async function sendReply(m, pid, text) {
  const be = M.ctx.backend, id = be.newId(), r = { msgId: m.id, pid, by: me(), at: Date.now(), text, shared: !!m.share, ...(m.share ? { pids: m.pids } : {}), ...priv(m) };
  await be.set('msgrep/' + id, r); M.reps = [...M.reps, { id, ...r }];
}

/* ---------- Counts (badges) ---------- */
// Office: replies from crew the sender (or any office person) hasn't opened yet.
export const msgNewReplies = () => !M.ctx || !office() ? 0 : M.msgs.reduce((n, m) => n + (inbox(m) ? (unreadIn(m) ? 1 : 0) : repsOf(m).filter(r => r.by !== me() && r.at > ((m.seen || {})[me()] || 0) && (!m.office || !isOfficeId(r.by))).length), 0);
// Office person who received a message (not the sender, and not shared with the office): they see it like the crew do.
const inbox = m => !mine(m) && !m.office && (m.pids || []).includes(me());
const unreadIn = m => { const r = readOf(m); return live(m) && (!r || repsOf(m).some(x => x.by !== me() && x.at > (r.last || r.at))); };
const isOfficeId = id => { const p = (M.ctx.people() || []).find(x => x.id === id); return !!(p && (p.role === 'admin' || p.admin)); };
// Crew: messages not read yet + office replies not seen yet.
export const msgUnread = () => !M.ctx || office() ? 0 : M.msgs.filter(unreadIn).length;

/* ---------- Office: My day → Messages ---------- */
export function msgTab(p) {
  const L = M.msgs.slice().sort((a, b) => b.at - a.at);
  p.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><h2 style="margin:0">Messages</h2><p class="small muted" style="margin:2px 0 0">Send a message to the crew. It pops up in the crew app when they open it, and they can reply. 🔒 Messages are private: only you and the people you send it to see it, unless you tick <b>Share with the office</b>.</p></div><button class="btn primary" type="button" id="msNew">+ New message</button></div></div>
    <div class="card" style="padding:8px">${L.length ? `<div class="polist">${L.map(m => { if (inbox(m)) { const nw = unreadIn(m);
      return `<button type="button" class="porow" data-msg="${m.id}" style="text-align:left;display:block;width:100%;${nw ? 'border-left:4px solid var(--accent)' : ''}"><div class="row" style="justify-content:space-between;gap:6px"><b>${m.imp ? '<span class="tag red">Important</span> ' : ''}${esc(m.title)}</b><span class="small">${esc(day(m.at))}</span></div>
        <div class="small muted">🔒 To you · from ${esc(pn(m.by))}${nw ? ' · <b style="color:var(--accent)">new</b>' : ''}</div></button>`; }
      const nR = m.pids.filter(id => readOf(m, id)).length, nA = m.pids.filter(id => (readOf(m, id) || {}).ack).length, reps = repsOf(m), nNew = reps.filter(r => r.by !== me() && r.at > ((m.seen || {})[me()] || 0) && (!m.office || !isOfficeId(r.by))).length;
      return `<button type="button" class="porow" data-msg="${m.id}" style="text-align:left;display:block;width:100%"><div class="row" style="justify-content:space-between;gap:6px"><b>${m.imp ? '<span class="tag red">Important</span> ' : ''}${esc(m.title)}</b><span class="small">${esc(day(m.at))}</span></div>
        <div class="small muted">${m.office ? '👥 Shared with the office' : '🔒 Private'} · to ${esc(m.toTxt || '')} · from ${esc(pn(m.by))}${live(m) ? '' : ' · expired'}</div>
        <div><span class="tag ${nR === m.pids.length ? 'green' : 'amber'}">${nR} of ${m.pids.length} read</span>${m.imp ? ` <span class="tag ${nA === m.pids.length ? 'green' : 'grey'}">${nA} said got it</span>` : ''}${reps.length ? ` <span class="tag blue">${reps.length} repl${reps.length > 1 ? 'ies' : 'y'}</span>` : ''}${nNew ? ` <span class="tag red">${nNew} new</span>` : ''}</div></button>`; }).join('')}</div>` : '<p class="muted">No messages yet. Tap <b>+ New message</b>.</p>'}</div>`;
  $('#msNew', p).onclick = () => compose();
  $$('[data-msg]', p).forEach(b => b.onclick = () => openMsg(b.dataset.msg));
}
function recipients() {
  const cfg = M.ctx.gcfg ? M.ctx.gcfg() : groupsCfg(null), ppl = (M.ctx.people() || []).filter(x => x.active !== false && x.id !== me());
  return { cfg, ppl, gid: x => groupOf(cfg, x).id };
}
function compose(pre = {}) {
  const { cfg, ppl, gid } = recipients(), used = GROUPS.filter(g => ppl.some(x => gid(x) === g.id));
  const d = dlg('New message', `<label class="f" for="mgT">Subject</label><input id="mgT" value="${esc(pre.title || '')}" placeholder="e.g. Roads icy tonight: chains on the plows">
    <label class="f" for="mgB">Message</label><textarea id="mgB" rows="5">${esc(pre.body || '')}</textarea>
    <label class="f">Send to</label><div class="row" style="gap:12px;flex-wrap:wrap"><label class="chk"><input type="radio" name="mgTo" value="all" checked> Everyone</label><label class="chk"><input type="radio" name="mgTo" value="groups"> Groups</label><label class="chk"><input type="radio" name="mgTo" value="pids"> Pick people</label></div>
    <div id="mgG" hidden class="row" style="gap:4px 14px;flex-wrap:wrap;margin-top:6px">${used.map(g => `<label class="chk"><input type="checkbox" data-mgg="${g.id}"> ${esc(g.name)} <span class="small muted">(${ppl.filter(x => gid(x) === g.id).length})</span></label>`).join('')}</div>
    <div id="mgP" hidden style="margin-top:6px;max-height:220px;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:6px 10px">${ppl.sort((a, b) => a.name.localeCompare(b.name)).map(x => `<label class="chk" style="display:flex"><input type="checkbox" data-mgp="${x.id}"> ${esc(x.name)} <span class="small muted">· ${esc(groupOf(cfg, x).name)}</span></label>`).join('')}</div>
    <p class="small muted" id="mgN"></p>
    <label class="chk" style="display:flex;margin-top:8px"><input type="checkbox" id="mgI"> <span><b>Important</b>: they have to tap “Got it” (you’ll see who has)</span></label>
    <label class="chk" style="display:flex"><input type="checkbox" id="mgO"${pre.office ? ' checked' : ''}> <span><b>Share with the office</b>: other office staff can see this message and the replies. Leave off and only you and the people you send it to can see it.</span></label>
    <label class="chk" style="display:flex"><input type="checkbox" id="mgS"> <span><b>Group conversation</b>: everyone on the message sees the replies. Leave off and each reply is private between that person and you.</span></label>
    <div class="two"><div><label class="f" for="mgE">Stop showing it after</label><select id="mgE"><option value="">Never</option><option value="1">1 day</option><option value="3">3 days</option><option value="7" selected>1 week</option><option value="30">1 month</option></select></div><div></div></div>`,
    [{ label: 'Cancel' }, { label: 'Send', cls: 'primary', run: async dd => {
      const title = $('#mgT').value.trim(), body = $('#mgB').value.trim(), mode = $$('[name="mgTo"]').find(x => x.checked).value; if (!title) return toast('Add a subject', 'bad'); if (!body) return toast('Write the message', 'bad');
      const gs = $$('[data-mgg]').filter(x => x.checked).map(x => x.dataset.mgg), ps = $$('[data-mgp]').filter(x => x.checked).map(x => x.dataset.mgp);
      const pids = mode === 'all' ? ppl.map(x => x.id) : mode === 'groups' ? ppl.filter(x => gs.includes(gid(x))).map(x => x.id) : ps;
      if (!pids.length) return toast('Pick who it goes to', 'bad');
      const ex = $('#mgE').value, m = { title, body, by: me(), at: Date.now(), to: mode === 'all' ? { all: true } : mode === 'groups' ? { groups: gs } : { pids: ps }, pids,
        toTxt: mode === 'all' ? 'everyone' : mode === 'groups' ? gs.map(g => (GROUPS.find(x => x.id === g) || {}).name || g).join(', ') : ps.length <= 3 ? ps.map(x => pn(x)).join(', ') : `${ps.length} people`,
        imp: $('#mgI').checked, share: $('#mgS').checked, office: $('#mgO').checked, exp: ex ? Date.now() + +ex * 864e5 : null, seen: { [me()]: Date.now() } };
      try { const id = M.ctx.backend.newId(); await M.ctx.backend.set('msgs/' + id, m); if (!M.msgs.some(x => x.id === id)) M.msgs = [...M.msgs, { id, ...m }]; toast(`Sent to ${pids.length} ${pids.length === 1 ? 'person' : 'people'}`); dd.close(); M.ctx.redraw && M.ctx.redraw(); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  const sync = () => { const v = $$('[name="mgTo"]', d).find(x => x.checked).value; $('#mgG', d).hidden = v !== 'groups'; $('#mgP', d).hidden = v !== 'pids';
    const n = v === 'all' ? ppl.length : v === 'groups' ? ppl.filter(x => $$('[data-mgg]', d).filter(y => y.checked).map(y => y.dataset.mgg).includes(gid(x))).length : $$('[data-mgp]', d).filter(y => y.checked).length;
    $('#mgN', d).textContent = `Goes to ${n} ${n === 1 ? 'person' : 'people'}.`; };
  d.onchange = sync; sync();
}
export function openMsg(id) {
  const m = M.msgs.find(x => x.id === id); if (!m) return;
  if (inbox(m)) return crewMsg(id);
  const reps = repsOf(m);
  if (reps.some(r => r.at > ((m.seen || {})[me()] || 0))) { m.seen = { ...(m.seen || {}), [me()]: Date.now() }; M.ctx.backend.update('msgs/' + id, { seen: m.seen }).catch(() => {}); }
  const who = m.pids.map(pid => ({ pid, r: readOf(m, pid), t: reps.filter(x => x.pid === pid) })).sort((a, b) => (b.t.length - a.t.length) || (!!b.r - !!a.r) || pn(a.pid).localeCompare(pn(b.pid)));
  const d = dlg(m.title, `<p class="small muted" style="margin-top:0">${m.imp ? '<span class="tag red">Important</span> ' : ''}${m.office ? '👥 Shared with the office' : '🔒 Private'} · To ${esc(m.toTxt)} · ${esc(pn(m.by))} · ${esc(day(m.at))} ${esc(t12(m.at))}${m.exp ? ` · ${live(m) ? 'shows until' : 'stopped showing'} ${esc(day(m.exp))}` : ''}</p>
    <div class="msgbody pre">${esc(m.body)}</div>
    ${m.share ? `<h3>Group conversation (${reps.length})</h3>${thread(reps, me()) || '<p class="small muted">No replies yet.</p>'}<div class="row" style="gap:6px;margin-top:6px"><textarea id="mrT" rows="2" style="flex:1" placeholder="Reply to everyone on this message"></textarea><button class="btn primary" type="button" id="mrS">Send</button></div>` : ''}
    <h3>Who has seen it (${who.filter(x => x.r).length} of ${who.length})</h3>
    <div class="msgwho">${who.map(x => `<div class="msgp"><div class="row" style="justify-content:space-between;gap:6px"><b>${esc(pn(x.pid))}</b><span class="small">${x.r ? (x.r.ack ? `<span class="tag green">Got it</span> ${esc(day(x.r.at))} ${esc(t12(x.r.at))}` : `<span class="tag blue">Read</span> ${esc(day(x.r.at))} ${esc(t12(x.r.at))}`) : '<span class="tag grey">Not yet</span>'}</span></div>
      ${!m.share && x.t.length ? thread(x.t, me()) : ''}${!m.share ? `<div class="row" style="gap:6px;margin-top:4px"><input data-mrp="${x.pid}" placeholder="${x.t.length ? 'Reply to ' : 'Message '}${esc(pn(x.pid).split(' ')[0])} privately" style="flex:1"><button class="btn sm" type="button" data-mrs="${x.pid}">Send</button></div>` : ''}</div>`).join('')}</div>`,
    [{ label: 'Close' }, { label: 'Delete', cls: 'danger', two: 'Tap again: deletes the message for everyone', run: async dd => { try { await M.ctx.backend.del('msgs/' + id); M.msgs = M.msgs.filter(x => x.id !== id); toast('Deleted'); dd.close(); M.ctx.redraw && M.ctx.redraw(); } catch (e) { toast(errText(e), 'bad'); } } },
      { label: 'Send again as new', run: () => compose(m) }]);
  M.view = () => openMsg(id);
  const sb = $('#mrS', d); if (sb) sb.onclick = async () => { const t = $('#mrT').value.trim(); if (!t) return; try { await sendReply(m, me(), t); openMsg(id); } catch (e) { toast(errText(e), 'bad'); } };
  $$('[data-mrs]', d).forEach(b => b.onclick = async () => { const i = $(`[data-mrp="${b.dataset.mrs}"]`, d), t = i.value.trim(); if (!t) return; try { await sendReply(m, b.dataset.mrs, t); openMsg(id); } catch (e) { toast(errText(e), 'bad'); } });
  M.ctx.redraw && M.ctx.redraw();
}

/* ---------- Crew app ---------- */
async function markRead(m, ack) {
  const r = readOf(m), now = Date.now(), d = { msgId: m.id, pid: me(), at: r ? r.at : now, ack: !!(ack || (r && r.ack)), last: now, ...priv(m) };
  if (!ack && r && M.marking === m.id && now - M.markAt < 3000) return; M.marking = m.id; M.markAt = now;
  M.reads = [...M.reads.filter(x => x !== r), { id: `${m.id}_${me()}`, ...d }];   // local first, so a redraw doesn't mark it again
  try { await M.ctx.backend.set(`msgread/${m.id}_${me()}`, d); } catch (e) { toast(errText(e), 'bad'); }
}
// Pop-up: unread messages, one at a time, when the crew app opens (and when a new one arrives).
function popup() {
  if (office() || document.querySelector('.msgpop') || ($('#msgDlg') && $('#msgDlg').open)) return;
  const m = M.msgs.filter(live).filter(x => !readOf(x)).sort((a, b) => (b.imp - a.imp) || (a.at - b.at))[0]; if (!m) return;
  const ov = document.createElement('div'); ov.className = 'remov msgpop';
  ov.innerHTML = `<div class="remcard" style="text-align:left">${m.imp ? '<span class="tag red">Important</span>' : '<span class="tag blue">Message from the office</span>'}<h3 style="margin:8px 0 4px">${esc(m.title)}</h3><div class="small muted">${esc(pn(m.by))} · ${esc(day(m.at))} ${esc(t12(m.at))}</div>
    <div class="pre" style="margin:10px 0;max-height:45vh;overflow:auto">${esc(m.body)}</div>
    <div class="row" style="gap:8px;justify-content:flex-end;flex-wrap:wrap"><button class="btn" type="button" data-mp="reply">Reply</button><button class="btn primary" type="button" data-mp="ok">${m.imp ? 'Got it' : 'OK'}</button></div></div>`;
  document.body.appendChild(ov);
  ov.onclick = async e => { const b = e.target.closest('[data-mp]'); if (!b) return; ov.remove(); await markRead(m, true); if (b.dataset.mp === 'reply') crewMsg(m.id); else setTimeout(popup, 300); };
}
export function crewMsgs() {
  const L = M.msgs.slice().sort((a, b) => b.at - a.at);
  const d = dlg('Messages', L.length ? `<div class="polist">${L.map(m => { const r = readOf(m), nw = !r || repsOf(m).some(x => x.by !== me() && x.at > (r.last || r.at));
    return `<button type="button" class="porow" data-cm="${m.id}" style="text-align:left;display:block;width:100%;${nw ? 'border-left:4px solid var(--accent)' : ''}"><div class="row" style="justify-content:space-between;gap:6px"><b>${m.imp ? '<span class="tag red">Important</span> ' : ''}${esc(m.title)}</b><span class="small">${esc(day(m.at))}</span></div>
      <div class="small muted">${esc(pn(m.by))}${!r ? ' · <b style="color:var(--accent)">new</b>' : nw ? ' · <b style="color:var(--accent)">new reply</b>' : ''}${live(m) ? '' : ' · old'}</div></button>`; }).join('')}</div>` : '<p class="muted">No messages.</p>', [{ label: 'Close' }]);
  M.view = crewMsgs;
  $$('[data-cm]', d).forEach(b => b.onclick = () => crewMsg(b.dataset.cm));
}
export function crewMsg(id) {
  const m = M.msgs.find(x => x.id === id); if (!m) return;
  const reps = repsOf(m).filter(r => m.share || r.pid === me()), rd = readOf(m);
  if (!rd || reps.some(x => x.by !== me() && x.at > (rd.last || rd.at))) markRead(m, false);
  const d = dlg(m.title, `<p class="small muted" style="margin-top:0">${m.imp ? '<span class="tag red">Important</span> ' : ''}${esc(pn(m.by))} · ${esc(day(m.at))} ${esc(t12(m.at))}</p><div class="msgbody pre">${esc(m.body)}</div>
    <h3>${m.share ? 'Conversation (everyone on this message sees it)' : `Your replies (just you and ${esc(m.office ? 'the office' : pn(m.by).split(' ')[0] || 'the sender')})`}</h3>${thread(reps, me()) || '<p class="small muted">No replies yet.</p>'}
    <textarea id="cmT" rows="3" placeholder="${m.share ? 'Reply to everyone' : m.office ? 'Reply to the office' : 'Reply to ' + esc(pn(m.by).split(' ')[0] || 'the sender')}"></textarea>`,
    [office() ? { label: 'Close' } : { label: '‹ All messages', run: () => crewMsgs() }, { label: 'Send reply', cls: 'primary', run: async () => { const t = $('#cmT').value.trim(); if (!t) return toast('Write your reply', 'bad');
      try { await sendReply(m, me(), t); await markRead(m, true); toast('Sent'); crewMsg(id); } catch (e) { toast(errText(e), 'bad'); } } }]);
  M.view = () => crewMsg(id);
}

// Write a new message from anywhere (the phone's ＋ New).
export const newMessage = () => compose();

/* Ask one person about something (e.g. a clock-out from the time clock). Shared with the office so whoever approves time sees the answer.
   ref = { kind, id } ties the conversation to that record; askThread(ref) finds it again. */
export async function askPerson(pid, title, body, ref) {
  const m = { title, body, by: me(), at: Date.now(), to: { pids: [pid] }, pids: [pid], toTxt: pn(pid), imp: true, share: false, office: true, exp: null, seen: { [me()]: Date.now() }, ...(ref ? { ref } : {}) };
  const id = M.ctx.backend.newId(); await M.ctx.backend.set('msgs/' + id, m); if (!M.msgs.some(x => x.id === id)) M.msgs = [...M.msgs, { id, ...m }];
  return id;
}
// A message from the office to several people at once (e.g. a safety document changed, H&S minutes posted). Shows in their HL app.
export async function sendTo(pids, title, body, ref) {
  pids = [...new Set(pids)].filter(Boolean); if (!pids.length) return null;
  const m = { title, body, by: me(), at: Date.now(), to: { pids }, pids, toTxt: pids.length > 3 ? `${pids.length} people` : pids.map(pn).join(', '), imp: true, share: false, office: true, exp: null, seen: { [me()]: Date.now() }, ...(ref ? { ref } : {}) };
  const id = M.ctx.backend.newId(); await M.ctx.backend.set('msgs/' + id, m); if (!M.msgs.some(x => x.id === id)) M.msgs = [...M.msgs, { id, ...m }];
  return id;
}
export const askThread = ref => { const L = M.msgs.filter(m => m.ref && m.ref.kind === ref.kind && m.ref.id === ref.id).sort((a, b) => a.at - b.at); return L.map(m => ({ m, reps: repsOf(m) })); };
