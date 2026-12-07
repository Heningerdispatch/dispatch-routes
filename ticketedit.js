/* Field ticket editing: only groups with "Edits field tickets" (Owner, Office Manager, Operations Manager and Shop Foreman by default).
   Every change needs a reason and is kept on the visit: edits: [{ by, at, why, what: [..] }]. The crew's original numbers are
   saved once in `orig`, so the printed ticket can mark what the office changed. Used by the office app and the crew app. */
import { $, $$, esc, t12, day, toast, errText, getPastWeather, wxText } from './common.js';
import { groupsCfg, canUse } from './groups.js';

const K = { gcfg: groupsCfg(null), meta: null, ctx: null };
export function startTickets(ctx) {
  K.ctx = ctx;
  return ctx.backend.watch('meta/groups', d => { K.meta = d; K.gcfg = groupsCfg(d); ctx.changed && ctx.changed(); }, () => {});
}
export const canEditTickets = () => { const c = K.ctx; if (!c) return false; const me = c.people().find(p => p.id === c.me()); return canUse(K.meta, K.gcfg, me, 'tickets'); };

const qtr = n => { const w = Math.floor(n + 1e-9), f = Math.round((n - w) * 4); return ((w ? String(w) : '') + ['', '¼', '½', '¾'][f]) || '0'; };
export const meltBags = m => !m || m.amt == null ? 0 : m.unit === 'bins' ? +m.amt * 3 : m.unit === 'bin' ? +m.amt / 100 * 3 : m.unit === 'bags' ? +m.amt : 0;
const bagsTxt = b => b ? `${qtr(b)} bag${b > 1 ? 's' : ''}` : 'none';
const toLocal = ms => { if (!ms) return ''; const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };

function dlg(title, body, buttons) {
  let d = $('#tkDlg');
  if (!d) { d = document.createElement('dialog'); d.id = 'tkDlg'; d.innerHTML = '<div class="dh"></div><div class="db"></div><div class="df"></div>'; document.body.appendChild(d); }
  $('.dh', d).textContent = title; $('.db', d).innerHTML = body; const f = $('.df', d); f.innerHTML = '';
  for (const b of buttons) { const el = document.createElement('button'); el.type = 'button'; el.className = 'btn ' + (b.cls || ''); el.textContent = b.label; el.onclick = () => b.run ? b.run(d) : d.close(); f.appendChild(el); }
  if (!d.open) d.showModal(); return d;
}

// Edit one completed visit (one service on the field ticket).
export function editTicket(v, done) {
  const c = K.ctx;
  if (!canEditTickets()) return toast('Only the Owner, Office Manager, Operations Manager and Shop Foreman can change field tickets', 'bad');
  const site = (c.sites()[v.siteId] || {}).name || '', bags = meltBags(v.melt), crew = v.crew || [v.startBy];
  const ppl = c.people().filter(p => p.active !== false || crew.includes(p.id)).sort((a, b) => a.name.localeCompare(b.name));
  const d = dlg('Edit field ticket', `<p class="small muted"><b>${esc(site)}</b> · ${esc(day(v.startMs))}${(v.edits || []).length ? '' : '. The crew’s original numbers are kept and the ticket shows what was changed.'}</p>
    <div class="two"><div><label class="f" for="teS">Start</label><input type="datetime-local" id="teS" value="${toLocal(v.startMs)}"></div>
      <div><label class="f" for="teE">Complete</label><input type="datetime-local" id="teE" value="${toLocal(v.endMs)}"></div></div>
    <label class="f">Ice melt (bags)</label>
    <div class="mstep" style="display:flex;gap:8px;align-items:center"><button class="btn sm" type="button" data-tq="-0.25">− ¼</button><b id="teMt" style="min-width:90px;text-align:center">${esc(bagsTxt(bags))}</b><button class="btn sm" type="button" data-tq="0.25">+ ¼</button><button class="btn sm" type="button" data-tq="1">+ 1</button><button class="link small" type="button" data-tq="0">None</button></div>
    <input type="hidden" id="teM" value="${bags}">
    <label class="f">Crew</label><div class="tecrew">${ppl.map(p => `<label class="chk"><input type="checkbox" value="${esc(p.id)}" ${crew.includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('')}</div>
    <label class="f" for="teN">Note on the ticket <span class="muted small">(the client sees this)</span></label><input id="teN" value="${esc(v.tkNote || '')}" placeholder="e.g. Extra ice melt at the north entrance, as requested">
    <label class="f">Weather at start</label><div class="row" style="gap:8px;align-items:center;flex-wrap:nowrap"><div id="teWx" class="small" style="flex:1">${v.weather ? esc(wxText(v.weather)) + `<div class="muted">${esc(v.weather.place || '')} · ${esc(v.weather.src || 'Environment Canada')}</div>` : '<span class="muted">None stamped</span>'}</div><button type="button" class="btn sm" id="teWxB">🌨 ${v.weather ? 'Look up again' : 'Look up'} (Environment Canada)</button></div>
    <label class="f" for="teW">Reason for the change <span class="muted small">(kept with the record, not printed)</span></label><input id="teW" placeholder="e.g. Crew entered 1 bag, used 2 (confirmed with Mike)">
    ${(v.edits || []).length ? `<h4 style="margin:12px 0 4px">Changes</h4>${v.edits.map(e => `<div class="small">${esc(c.pname(e.by).split(' ')[0])} ${esc(day(e.at))} ${esc(t12(e.at))}: ${esc(e.what.join('; '))}. <i>${esc(e.why)}</i></div>`).join('')}` : ''}
    ${v.orig ? `<p class="small muted">Crew entered: ${esc(t12(v.orig.startMs))}–${esc(v.orig.endMs ? t12(v.orig.endMs) : '…')}, ice melt ${esc(bagsTxt(meltBags(v.orig.melt)))}.</p>` : ''}`,
    [{ label: 'Cancel', run: dd => { dd.close(); done && done(false); } }, { label: 'Save', cls: 'primary', run: async dd => {
      const s = new Date($('#teS').value).getTime(), e = $('#teE').value ? new Date($('#teE').value).getTime() : null;
      if (!s || !e || e < s) return toast('Check the start and complete times', 'bad');
      const nb = +$('#teM').value || 0, ncrew = $$('.tecrew input', dd).filter(x => x.checked).map(x => x.value), note = $('#teN').value.trim(), why = $('#teW').value.trim();
      if (!ncrew.length) return toast('Pick at least one crew member', 'bad');
      const mins = ms => Math.floor(ms / 60000), S0 = mins(s) === mins(v.startMs) ? v.startMs : s, E0 = v.endMs && mins(e) === mins(v.endMs) ? v.endMs : e;
      const what = [];
      if (S0 !== v.startMs) what.push(`start ${t12(v.startMs)} → ${t12(s)}`);
      if (E0 !== v.endMs) what.push(`complete ${v.endMs ? t12(v.endMs) : 'none'} → ${t12(e)}`);
      if (Math.abs(nb - bags) > 1e-9) what.push(`ice melt ${bagsTxt(bags)} → ${bagsTxt(nb)}`);
      if (ncrew.slice().sort().join() !== crew.slice().sort().join()) what.push(`crew ${crew.map(id => c.pname(id).split(' ')[0]).join(', ')} → ${ncrew.map(id => c.pname(id).split(' ')[0]).join(', ')}`);
      if (note !== (v.tkNote || '')) what.push(note ? `ticket note “${note}”` : 'ticket note removed');
      const nwx = wx.at === s && wx.w ? wx.w : null; if (nwx) what.push('weather from Environment Canada history');
      if (!what.length) { dd.close(); return done && done(false); }
      if (!why) return toast('Add a reason for the change', 'bad');
      const data = { ...(nwx ? { weather: nwx } : {}), startMs: S0, endMs: E0, status: 'done', melt: nb ? { amt: nb, unit: 'bags' } : null, crew: ncrew, tkNote: note,
        editedBy: c.me(), editedMs: Date.now(), edits: [...(v.edits || []), { by: c.me(), at: Date.now(), why, what }] };
      if (!v.orig) data.orig = { startMs: v.startMs, endMs: v.endMs || null, melt: v.melt || null, crew };
      try { await c.backend.update('visits/' + v.id, data); dd.close(); toast('Field ticket updated'); done && done(true); } catch (err) { toast(errText(err), 'bad'); }
    } }]);
  let wx = {}; const stE = c.sites()[v.siteId] || {};
  $('#teWxB').onclick = async () => { const a = new Date($('#teS').value).getTime(), box = $('#teWx'); if (!a) return; box.textContent = '⏳ Looking up Environment Canada…'; wx = { key: a };
    const r = await getPastWeather(stE.lat, stE.lon, a); if (wx.key !== a) return; wx = { key: a, at: a, w: r.wx || null };
    box.innerHTML = r.wx ? `🌨 <b>${esc(wxText(r.wx))}</b><div class="muted">${esc(r.wx.place || '')} · ${esc(r.wx.src)} · saved when you press Save</div>` : `<span style="color:var(--warn)">${esc(r.why)}</span>`; };
  $$('[data-tq]', d).forEach(b => b.onclick = () => {
    const q = +b.dataset.tq, cur = +$('#teM').value || 0, nv = q === 0 ? 0 : Math.max(0, Math.round((cur + q) * 4) / 4);
    $('#teM').value = nv; $('#teMt').textContent = bagsTxt(nv);
  });
}

// A visit the crew did but never recorded in the app (missed field ticket): the office enters it so the ticket prints.
// It's saved like any finished visit, with manual: { by, at, why } so reports and the ticket show it was entered by the office.
export function addMissedVisit(o, done) {
  const c = K.ctx;
  if (!canEditTickets()) return toast('Only people who can edit field tickets can add a missed visit', 'bad');
  const ppl = c.people().filter(p => p.active !== false && p.pinUid).sort((a, b) => a.name.localeCompare(b.name));
  const d0 = new Date(o.dayMs || Date.now()); d0.setHours(6, 0, 0, 0); const s0 = d0.getTime(), e0 = s0 + 20 * 60000;
  const d = dlg('Add a missed visit', `<p class="small muted"><b>${esc(o.siteName || '')}</b>${o.routeLabel ? ' · ' + esc(o.routeLabel) : ''}${o.eventName ? ' · ' + esc(o.eventName) : ''}. For a site the crew did but didn’t record in the app. It prints a normal field ticket.</p>
    <div class="two"><div><label class="f" for="mvS">Start</label><input type="datetime-local" id="mvS" value="${toLocal(s0)}"></div>
      <div><label class="f" for="mvE">Complete</label><input type="datetime-local" id="mvE" value="${toLocal(e0)}"></div></div>
    <label class="f">Ice melt (bags)</label>
    <div class="mstep" style="display:flex;gap:8px;align-items:center"><button class="btn sm" type="button" data-tq="-0.25">− ¼</button><b id="teMt" style="min-width:90px;text-align:center">none</b><button class="btn sm" type="button" data-tq="0.25">+ ¼</button><button class="btn sm" type="button" data-tq="1">+ 1</button></div>
    <input type="hidden" id="teM" value="0">
    <label class="f">Crew</label><div class="tecrew">${ppl.map(p => `<label class="chk"><input type="checkbox" value="${esc(p.id)}" ${(o.crew || []).includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('')}</div>
    <label class="f" for="teN">Note on the ticket <span class="muted small">(the client sees this)</span></label><input id="teN" placeholder="Optional">
    <label class="f">Weather at start</label><div class="row" style="gap:8px;align-items:center;flex-wrap:nowrap"><div id="mvWx" class="small" style="flex:1">⏳</div><button type="button" class="btn sm" id="mvWxB">🌨 Look up (Environment Canada)</button></div>
    <label class="f" for="teW">Why it’s being added <span class="muted small">(kept with the record, not printed)</span></label><input id="teW" placeholder="e.g. Crew forgot to tap Start; confirmed with Mike">`,
    [{ label: 'Cancel', run: dd => { dd.close(); done && done(false); } }, { label: 'Save visit', cls: 'primary', run: async dd => {
      const s = new Date($('#mvS').value).getTime(), e = new Date($('#mvE').value).getTime(), nb = +$('#teM').value || 0, crew = $$('.tecrew input', dd).filter(x => x.checked).map(x => x.value), why = $('#teW').value.trim(), note = $('#teN').value.trim();
      if (!s || !e || e <= s) return toast('Check the start and complete times', 'bad'); if (e > Date.now()) return toast('The complete time is in the future', 'bad');
      if (!crew.length) return toast('Pick who did it', 'bad'); if (!why) return toast('Say why it’s being added', 'bad');
      const data = { eventId: o.eventId, routeId: o.routeId, siteId: o.siteId, n: 1, status: 'done', crew, startMs: s, endMs: e, startBy: crew[0], endBy: crew[0], addrTicks: [], nfMs: null,
        ...(wx.at === s && wx.w ? { weather: wx.w } : {}), melt: nb ? { amt: nb, unit: 'bags' } : null, tkNote: note, manual: { by: c.me(), at: Date.now(), why }, editedBy: c.me(), editedMs: Date.now(), edits: [{ by: c.me(), at: Date.now(), why, what: ['visit added by the office'] }] };
      try { await c.backend.set('visits/' + c.backend.newId('visits'), data); dd.close(); toast('Visit added: the field ticket is ready'); done && done(true); } catch (err) { toast(errText(err), 'bad'); }
    } }]);
  $$('[data-tq]', d).forEach(b => b.onclick = () => { const cur = +$('#teM').value || 0, nv = Math.max(0, Math.round((cur + +b.dataset.tq) * 4) / 4); $('#teM').value = nv; $('#teMt').textContent = bagsTxt(nv); });
  // Weather from Environment Canada's history at the start time; looked up again when the start time changes.
  let wx = {}, wxT = null; const st = c.sites()[o.siteId] || {};
  const wxGo = async () => { const a = new Date($('#mvS').value).getTime(), box = $('#mvWx'); if (!a) return; box.textContent = '⏳ Looking up Environment Canada…'; wx = { key: a };
    const r = await getPastWeather(st.lat, st.lon, a); if (wx.key !== a) return; wx = { key: a, at: a, w: r.wx || null };
    box.innerHTML = r.wx ? `🌨 <b>${esc(wxText(r.wx))}</b><div class="muted">${esc(r.wx.place || '')} · ${esc(r.wx.src)}</div>` : `<span style="color:var(--warn)">${esc(r.why)}</span>`; };
  $('#mvWxB').onclick = wxGo; $('#mvS').onchange = () => { clearTimeout(wxT); wxT = setTimeout(wxGo, 700); }; wxGo();
}

// For the crew app (Shop Foreman): recent completed visits to pick from.
export async function recentTickets() {
  const c = K.ctx, from = Date.now() - 14 * 864e5;
  let vs = [];
  try { vs = (await c.backend.list('visits', [['startMs', '>=', from]])).filter(v => v.status === 'done'); } catch (e) { return toast(errText(e), 'bad'); }
  vs.sort((a, b) => b.startMs - a.startMs);
  const sites = c.sites();
  const draw = q => {
    const ql = (q || '').toLowerCase(), list = vs.filter(v => !ql || ((sites[v.siteId] || {}).name || '').toLowerCase().includes(ql)).slice(0, 80);
    return list.map(v => `<button type="button" class="tkrow" data-tv="${esc(v.id)}"><b>${esc((sites[v.siteId] || {}).name || v.siteId)}</b>
      <span class="small muted">${esc(day(v.startMs))} ${esc(t12(v.startMs))}–${esc(t12(v.endMs))} · ${esc((v.crew || [v.startBy]).map(id => c.pname(id).split(' ')[0]).join(', '))}${meltBags(v.melt) ? ' · 🧂 ' + esc(bagsTxt(meltBags(v.melt))) : ''}${v.editedBy ? ' · edited' : ''}</span></button>`).join('') || '<p class="muted small">No completed visits in the last 14 days.</p>';
  };
  const open = () => {
    dlg('Fix a field ticket', `<input id="tkQ" placeholder="Search by site" style="margin-bottom:8px"><div id="tkL">${draw('')}</div>`, [{ label: 'Close' }]);
    const wire = () => $$('[data-tv]').forEach(b => b.onclick = () => { const v = vs.find(x => x.id === b.dataset.tv); editTicket(v, ch => { if (ch) recentTickets(); else open(); }); });
    $('#tkQ').oninput = e => { $('#tkL').innerHTML = draw(e.target.value); wire(); }; wire();
  };
  open();
}
