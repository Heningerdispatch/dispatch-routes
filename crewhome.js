// Crew app home: big module buttons instead of small icons along the top.
// My route (sites, FLHAs, field tickets) · Address Book · Pre-use inspection · Repair request · Report an incident · Safety documents · POs · Work orders · My profile.
// My profile: their own contact details and emergency contacts (profiles/{pid}, also copied into onboarding if they have one), and their
// tickets & certificates (sfcerts with fromCrew: true; the office sees them in Safety → Employee profiles).
import { $, $$, esc, toast, errText, addrList, mapLink, shrinkPhoto, fmtPhone } from './common.js';
import { CERT_KINDS } from './safetyforms.js';
import { clockInfo } from './timeclock.js';

let H = null;   // { backend, me, people, sites, app, title, can: () => ({ eq, shop, sf, po }), routeInfo: () => ({ running, picked, label }), go(view), act(name) }
const P = { prof: null, onb: null, certs: [], subs: [], q: '' };

export function startCrewHome(ctx) {
  H = ctx; P.subs.forEach(u => u()); P.subs = [];
  const re = () => { if (H.view() === 'profile') showProfile(); };
  const onClock = () => { if (H.view() === 'home') showHome(); if (H.late) setTimeout(H.late, 600); };
  window.addEventListener('hlclock', onClock); window.addEventListener('hlwotime', onClock); P.subs.push(() => { window.removeEventListener('hlclock', onClock); window.removeEventListener('hlwotime', onClock); });
  P.subs.push(ctx.backend.watch('profiles/' + ctx.me(), d => { P.prof = d; re(); }, () => {}));
  P.subs.push(ctx.backend.watch('onboard/' + ctx.me(), d => { P.onb = d; re(); }, () => {}));
  P.subs.push(ctx.backend.watchList('sfcerts', [['pid', '==', ctx.me()]], cs => { P.certs = cs; re(); }, () => {}));
  return () => { P.subs.forEach(u => u()); P.subs = []; };
}

const tile = (k, icon, label, sub, cls = '') => `<button type="button" class="chtile ${cls}" data-ch="${k}">${icon ? `<span class="chi">${icon}</span>` : ''}<b>${esc(label)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</button>`;
// A titled group of tiles; empty groups are left out.
const group = (title, tiles) => { const t = tiles.filter(Boolean).join(''); return t ? `<div class="chsec">${esc(title)}</div><div class="chgrid">${t}</div>` : ''; };

// el: where to draw it (the page, or the slide-in Home panel over the route).
export function showHome(el) {
  const me = H.people().find(p => p.id === H.me()) || {}, c = H.can(), r = H.routeInfo(), hr = new Date().getHours(), ck = clockInfo(), inPanel = !!el;
  const t12 = ms => new Date(ms).toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit' });
  el = el || H.app; if (!inPanel) H.title('Heninger Landscaping');
  el.innerHTML = `<div class="chhead"><h2>Good ${hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening'}${me.name ? ', ' + esc(me.name.split(' ')[0]) : ''}</h2></div>
    ${(wk => wk ? `<div class="banner ${wk.long ? 'warn' : 'info'} chwork"><div>🔧 <b>Working on ${esc(wk.woNo)} · unit ${esc(wk.unit)}</b><div class="small">since ${esc(t12(wk.startMs))}${wk.long ? ' · still running: did you forget to stop?' : wk.late ? ' · it’s after 5 pm: still working?' : ''}</div></div>
      <div class="row" style="gap:6px"><button class="btn sm" type="button" data-ch="wkopen">Open</button><button class="btn sm danger" type="button" data-ch="wkstop">■ Stop</button></div></div>` : '')(H.work && H.work())}
    ${H.workflow && !inPanel ? H.workflow() : ''}
    ${H.poBack ? H.poBack() : ''}
    ${r.running && r.picked && !inPanel ? `<button type="button" class="banner info chcont" data-ch="route">▶ <b>Continue: ${esc(r.label)}</b> <span class="small">your sites and FLHAs</span></button>` : ''}
    ${group('Today', [
      ck.user ? (ck.salary ? tile('clock', '🌴', 'Time off', 'Vacation, sick day, time off') : tile('clock', '⏱️', 'Time clock', ck.on ? 'On the clock since ' + t12(ck.since) : 'Clock in, my hours, time off', ck.on ? 'hot' : '')) : '',
      ...(c.daily || []).map(t => tile('dt:' + t.id, t.icon || '🗑️', t.name, (((H.sites && H.sites()) || {})[t.siteId] || {}).name || 'Today', 'hot')),
      tile('route', '🗺️', 'My Route', r.running ? 'Sites, FLHAs, field tickets' : 'No snow event running', r.running ? 'hot' : ''),
      c.tk ? tile('tk', '🧾', 'Field ticket', 'Record work off your route') : '',
      tile('where', '👥', 'Where’s everyone', r.running ? 'Every route, live' : 'No snow event running', r.running ? '' : ''),
      c.peek && r.running ? tile('peek', '👀', 'Crew view', 'See any route as the crew sees it') : '',
      c.qc ? tile('qc', '🔍', 'Quality checks', 'Follow a route and check the work') : '',
      tile('addr', '📍', 'Address Book', 'Find a site, open the map')])}
    ${group('Equipment', [
      c.gift ? tile('gift', '🎁', 'Christmas gift run', c.gift > 1 ? `${c.gift} routes · tap to pick yours` : 'Your delivery route', 'hot') : '',
      c.proj ? tile('proj', '🏗️', `My projects (${c.proj})`, 'Schedule, tasks and the daily log', 'hot') : '',
      c.mywo ? tile('mywo', '🔧', `My work orders (${c.mywo})`, 'Assigned to you: start your time', 'hot') : '',
      c.eq ? tile('pre', '✅', 'Pre-use inspection', 'Before you use a unit') : '',
      c.eq ? tile('rep', '🛠️', 'Repair request', 'Field or shop repair') : '',
      c.eq ? tile('myrr', '🏷️', 'My repair requests', 'WO numbers for repair tags') : '',
      c.shop ? tile('minsp', '🔍', 'Maintenance inspections', 'Check a unit over') : '',
      c.shop ? tile('wo', '🔧', 'Work orders', 'The shop’s list') : '',
      c.po ? tile('po', '🧾', 'Purchase orders', 'Request and receive') : ''])}
    ${group('Safety', [
      c.sf ? tile('inc', '⚠️', 'Report an incident', 'Injury, damage, near miss', 'red') : '',
      c.sf ? tile('docs', '📘', 'Safety', 'FLHA off-route, manual, SDS') : '',
      tile('hosp', '🏥', 'Hospitals', 'Closest emergency & urgent care', 'red')])}
    ${group('Me', [(n => tile('msgs', '💬', 'Messages', n ? `${n} new` : 'From the office', n ? 'hot' : ''))(H.msgN ? H.msgN() : 0), tile('me', '👤', 'My profile', 'Contacts, tickets & certificates')])}
    `;
  $$('[data-ch]', el).forEach(b => b.onclick = () => H.act(b.dataset.ch));
  if (H.wirePoBack) H.wirePoBack(el);
  if (H.wireWorkflow && !inPanel) H.wireWorkflow(el);
}

/* ---------- Address Book ---------- */
export function showAddr() {
  H.title('Address Book');
  const rows = () => { const w = P.q.toLowerCase().split(/\s+/).filter(Boolean), list = Object.values(H.sites()).filter(s => !s.archived && w.every(x => [s.name, s.owner || '', ...addrList(s.addresses)].join(' ').toLowerCase().includes(x))).sort((a, b) => a.name.localeCompare(b.name));
    return (list.slice(0, 200).map(s => `<div class="chaddr"><div><b>${esc(s.name)}</b><div class="small">${addrList(s.addresses).map(esc).join(' / ') || '<span class="muted">No address</span>'}</div></div><a class="btn sm" href="${esc(mapLink(s))}" target="_blank" rel="noopener">📍 Map</a></div>`).join('')
      || '<p class="muted" style="padding:12px">No addresses match.</p>') + (list.length > 200 ? `<p class="small muted" style="padding:8px 12px">Showing 200 of ${list.length}: type more to narrow it.</p>` : ''); };
  H.app.innerHTML = `<div class="card"><input id="chQ" type="search" placeholder="🔍 Site name, client or address" value="${esc(P.q)}" autocomplete="off"></div><div class="card" style="padding:0" id="chA">${rows()}</div>`;
  const q = $('#chQ', H.app); q.oninput = () => { P.q = q.value; $('#chA', H.app).innerHTML = rows(); };
}

/* ---------- My profile ---------- */
const empNow = () => { const a = (P.prof && P.prof.emp) || null, b = (P.onb && P.onb.emp) || null; return !a ? b || {} : !b ? a : ((a.at || 0) >= (b.at || 0) ? a : b); };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dL = k => k ? new Date(k + 'T12:00').toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
export function showProfile() {
  H.title('My profile');
  const me = H.people().find(p => p.id === H.me()) || {}, em = empNow(), eg = [...(em.emerg || []), {}, {}].slice(0, 2), t = today();
  const soon = (() => { const d = new Date(); d.setDate(d.getDate() + 30); return d.toISOString().slice(0, 10); })();
  H.app.innerHTML = `<div class="card"><h2 style="margin-top:0">${esc(me.name || '')}</h2><p class="small muted" style="margin:0">${esc([me.position, me.phone ? 'work phone ' + me.phone : ''].filter(Boolean).join(' · '))}</p>
      <p class="small muted" style="margin:4px 0 0">To change your name, position or work phone, ask the office.</p></div>
    <div class="card"><h3 style="margin-top:0">My contact details</h3><p class="small muted" style="margin-top:0">Only the office and your supervisors see these. Payroll details (SIN, banking) go to payroll on paper, not in the app.</p>
      <div class="two"><label class="f">Mobile phone<input data-e="phone" type="tel" value="${esc(em.phone || '')}"></label><label class="f">Other phone<input data-e="alt" type="tel" value="${esc(em.alt || '')}"></label></div>
      <label class="f">Email<input data-e="email" type="email" value="${esc(em.email || '')}" placeholder="you@example.com"></label>
      <label class="f">Mailing address<input data-e="addr" value="${esc(em.addr || '')}"></label><label class="f">City, province, postal code<input data-e="city" value="${esc(em.city || '')}"></label>
      ${eg.map((e, i) => `<h3>Emergency contact ${i + 1}${i ? ' (optional)' : ''}</h3><div class="two"><label class="f">Name<input data-g="${i}|name" value="${esc(e.name || '')}"></label><label class="f">Relationship<input data-g="${i}|rel" value="${esc(e.rel || '')}" placeholder="e.g. spouse"></label></div>
        <div class="two"><label class="f">Phone<input data-g="${i}|phone" type="tel" value="${esc(e.phone || '')}"></label><label class="f">Email<input data-g="${i}|email" type="email" value="${esc(e.email || '')}"></label></div>`).join('')}
      <button class="btn primary full" type="button" id="chSave" style="margin-top:12px">Save my details</button>${em.at ? `<p class="small muted" style="margin:6px 0 0">Last updated ${esc(new Date(em.at).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' }))}</p>` : ''}</div>
    <div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">My tickets & certificates</h3><button class="btn sm primary" type="button" id="chCert">+ Add</button></div>
      <p class="small muted">First aid, WHMIS, driver’s licence, ground disturbance and so on. Take a photo of the card; the office checks it and keeps it on your file.</p>
      ${P.certs.length ? `<ul class="tclist">${[...P.certs].sort((a, b) => String(a.kind).localeCompare(String(b.kind))).map(c => `<li><b>${esc(c.kind)}</b>${c.no ? ` <span class="small muted">#${esc(c.no)}</span>` : ''} ${c.expires ? `<span class="tag ${c.expires < t ? 'red' : c.expires <= soon ? 'amber' : 'green'}">${c.expires < t ? 'expired' : 'expires'} ${esc(dL(c.expires))}</span>` : ''}${c.fromCrew && !c.checked ? ' <span class="small muted">· sent to the office</span>' : ''}</li>`).join('')}</ul>` : '<p class="muted small">None on file yet.</p>'}</div>`;
  $('#chSave', H.app).onclick = async () => {
    const e = { ...em }; $$('[data-e]', H.app).forEach(i => { e[i.dataset.e] = i.type === 'tel' ? fmtPhone(i.value) : i.value.trim(); });
    const g = [{}, {}]; $$('[data-g]', H.app).forEach(i => { const [n, k] = i.dataset.g.split('|'); g[+n][k] = i.type === 'tel' ? fmtPhone(i.value) : i.value.trim(); });
    e.emerg = g.filter(x => x.name || x.phone); e.at = Date.now();
    if (!e.emerg.length) return toast('Add at least one emergency contact', 'bad');
    try { await H.backend.set('profiles/' + H.me(), { emp: e, upd: Date.now() }, { merge: true });
      if (P.onb) await H.backend.update('onboard/' + H.me(), { emp: e, upd: Date.now() }).catch(() => {});
      toast('Saved'); } catch (er) { toast(errText(er), 'bad'); } };
  $('#chCert', H.app).onclick = certForm;
}
function certForm() {
  let pics = [];
  const ov = document.createElement('div'); ov.className = 'pdfv'; document.body.appendChild(ov); document.body.style.overflow = 'hidden';
  const close = () => { ov.remove(); document.body.style.overflow = ''; };
  const paint = () => {
    ov.innerHTML = `<div class="pdfvh"><button class="btn sm" type="button" data-x>‹ Cancel</button><b class="pdfvt">Add a ticket or certificate</b></div><div class="wrap" style="padding-top:12px"><div class="card">
      <datalist id="chCK">${CERT_KINDS.map(k => `<option value="${esc(k)}">`).join('')}</datalist>
      <label class="f">What is it?<input id="ckK" list="chCK" placeholder="e.g. First Aid / CPR" value="${esc(ov.dataset.k || '')}"></label>
      <div class="two"><label class="f">Number (optional)<input id="ckN" value="${esc(ov.dataset.n || '')}"></label><label class="f">Issued by (optional)<input id="ckB" value="${esc(ov.dataset.b || '')}"></label></div>
      <div class="two"><label class="f">Date issued<input id="ckI" type="date" value="${esc(ov.dataset.i || '')}"></label><label class="f">Expires (blank if it doesn’t)<input id="ckE" type="date" value="${esc(ov.dataset.e || '')}"></label></div>
      <label class="f">Photos of the card (front and back)</label><div class="row" style="gap:8px;flex-wrap:wrap">${pics.map((u, i) => `<span style="position:relative"><img src="${u}" alt="" style="height:90px;border-radius:6px;border:1px solid var(--line)"><button type="button" class="btn sm" data-rm="${i}" style="position:absolute;top:2px;right:2px;padding:0 6px">✕</button></span>`).join('')}</div>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><label class="btn">📷 Take a photo<input type="file" accept="image/*" capture="environment" hidden id="ckCam"></label><label class="btn">⬆️ Choose a photo<input type="file" accept="image/*" hidden id="ckUp"></label></div>
      <button class="btn primary full" type="button" id="ckSave" style="margin-top:14px">Send to the office</button></div></div>`;
    const keep = () => { ['k', 'n', 'b', 'i', 'e'].forEach(k => { const el = $('#ck' + k.toUpperCase(), ov); if (el) ov.dataset[k] = el.value; }); };
    $('[data-x]', ov).onclick = close;
    $$('[data-rm]', ov).forEach(b => b.onclick = () => { keep(); pics.splice(+b.dataset.rm, 1); paint(); });
    const add = async inp => { const f = inp.files[0]; if (!f) return; keep(); if (pics.length >= 2) return toast('Two photos at most: front and back', 'bad');
      try { pics.push(await shrinkPhoto(f, '')); paint(); } catch (e) { toast(errText(e), 'bad'); } };
    $('#ckCam', ov).onchange = e => add(e.target); $('#ckUp', ov).onchange = e => add(e.target);
    $('#ckSave', ov).onclick = async () => { keep(); const kind = (ov.dataset.k || '').trim(); if (!kind) return toast('Say what it is', 'bad'); if (!pics.length) return toast('Add a photo of the card', 'bad');
      if (pics.join('').length > 880000) return toast('The photos are too big together: remove one', 'bad');
      try { await H.backend.set('sfcerts/' + H.backend.newId('sfcerts'), { pid: H.me(), kind, no: (ov.dataset.n || '').trim(), by: (ov.dataset.b || '').trim(), issued: ov.dataset.i || '', expires: ov.dataset.e || '', pics, photo: pics[0], fromCrew: true, upd: Date.now(), updBy: H.me() });
        toast('Sent to the office'); close(); } catch (e) { toast(errText(e), 'bad'); } };
  };
  paint();
}

/* ---------- Hospitals & urgent care (Calgary and the towns we work in) ----------
   Checked on Alberta Health Services' facility pages, Dec 2026. Emergency departments are open 24/7; urgent care is for injuries that
   aren't life-threatening and some have set hours. Map pins are approximate, only used to sort by distance; the Directions link goes by the address. */
export const HOSPITALS = [
  { n: 'Foothills Medical Centre', k: 'er', a: '1403 29 Street NW, Calgary', ph: '403-944-1110', ll: [51.0650, -114.1334] },
  { n: 'Peter Lougheed Centre', k: 'er', a: '3500 26 Avenue NE, Calgary', ph: '403-943-4555', ll: [51.0796, -113.9839] },
  { n: 'Rockyview General Hospital', k: 'er', a: '7007 14 Street SW, Calgary', ph: '403-943-3000', ll: [50.9905, -114.0985] },
  { n: 'South Health Campus', k: 'er', a: '4448 Front Street SE, Calgary', ph: '403-956-1111', ll: [50.8823, -113.9530] },
  { n: 'Strathmore District Health Services', k: 'er', a: '200 Brent Boulevard, Strathmore', ph: '403-361-7000', ll: [51.0420, -113.3990] },
  // hrs: [opens, last new patients] in 24-hour clock, every day; none = 24 hours.
  { n: 'Sheldon M. Chumir Health Centre', k: 'uc', a: '1213 4 Street SW, Calgary', ph: '403-955-6200', ll: [51.0411, -114.0717] },
  { n: 'South Calgary Health Centre', k: 'uc', a: '31 Sunpark Plaza SE, Calgary', ph: '403-943-9300', ll: [50.8975, -114.0420], hrs: [8, 20] },
  { n: 'Cochrane Community Health Centre', k: 'uc', a: '60 Grande Boulevard, Cochrane', ph: '403-851-6000', ll: [51.1690, -114.4580], hrs: [8, 22] },
  { n: 'Okotoks Health and Wellness Centre', k: 'uc', a: '11 Cimarron Common, Okotoks', ph: '403-995-2600', ll: [50.7262, -113.9890], hrs: [8, 22] },
  { n: 'Airdrie Community Health Centre', k: 'uc', a: '604 Main Street S, Airdrie', ph: '403-912-8400', ll: [51.2780, -114.0130] }];
// Open right now? Calgary time (the phone's clock). soon: closes within 45 minutes (they may send new patients elsewhere near closing).
const hAt = (h, n) => { const d = new Date(n); d.setHours(h, 0, 0, 0); return d.getTime(); };
const ampm = h => h === 12 ? '12 PM' : h === 0 || h === 24 ? 'midnight' : h > 12 ? (h - 12) + ' PM' : h + ' AM';
function openState(h, now = Date.now()) {
  if (h.k === 'er' || !h.hrs) return { open: true, soon: false, txt: h.k === 'er' ? 'Open 24/7' : 'Open 24 hours' };
  const [o, c] = h.hrs, op = hAt(o, now), cl = hAt(c, now);
  if (now >= op && now < cl) { const left = cl - now, soon = left < 45 * 6e4; return { open: true, soon, txt: soon ? `Closing soon: last patients ${ampm(c)} (${Math.max(1, Math.round(left / 6e4))} min)` : `Open now · until ${ampm(c)}` }; }
  return { open: false, soon: false, txt: `Closed now · opens ${ampm(o)}${now >= cl ? ' tomorrow' : ''} (hours ${ampm(o)}–${ampm(c)})` };
}
const km = (a, b) => { const R = 6371, r = x => x * Math.PI / 180, dLa = r(b[0] - a[0]), dLo = r(b[1] - a[1]); const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const HP = { at: null, busy: false };
export function showHospitals() {
  H.title('Hospitals');
  const here = HP.at, now = Date.now();
  const list = HOSPITALS.map(h => ({ ...h, d: here ? km([here.lat, here.lon], h.ll) : null, st: openState(h, now) }))
    .sort((a, b) => (b.st.open - a.st.open) || (here ? a.d - b.d : (a.k === b.k ? 0 : a.k === 'er' ? -1 : 1)));
  // Go here: the closest place that's open right now (emergency or urgent care, not about to close). Also flag the closest emergency department.
  const best = here ? list.filter(h => h.st.open && !h.st.soon && !h.kids).sort((a, b) => a.d - b.d)[0] : null;
  const nearER = here ? list.filter(h => h.k === 'er' && !h.kids).sort((a, b) => a.d - b.d)[0] : null;
  if (best) list.sort((a, b) => (b === best) - (a === best));   // the one to go to sits at the top
  const flag = h => h === best ? `<div class="chflag">⭐ Closest open now${h.k === 'uc' ? ': urgent care' : ': emergency'}</div>` : h === nearER ? '<div class="chflag">🚑 Closest emergency department</div>' : '';
  const row = h => `<div class="chhosp ${h === best ? 'near' : ''} ${h.st.open ? '' : 'shut'}">${flag(h)}
    <div><b>${esc(h.n)}</b> <span class="tag ${h.k === 'er' ? 'red' : 'amber'}">${h.k === 'er' ? 'Emergency' : 'Urgent care'}</span></div>
    <div class="small"><b class="${h.st.open ? (h.st.soon ? 'hsoon' : 'hopen') : 'hshut'}">${esc(h.st.txt)}</b>${h.d != null ? ` · <b>${h.d < 10 ? h.d.toFixed(1) : Math.round(h.d)} km</b> away` : ''}</div>
    <div class="small muted">${esc(h.a)}</div>
    <div class="row" style="gap:6px;margin-top:6px"><a class="btn sm" href="tel:${esc(h.ph.replace(/\D/g, ''))}">📞 ${esc(h.ph)}</a><a class="btn sm ${h === best ? 'primary' : ''}" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(h.n + ', ' + h.a + ', Alberta')}" target="_blank" rel="noopener">📍 Directions</a></div></div>`;
  H.app.innerHTML = `<a class="btn full danger" href="tel:911" style="margin-top:12px;font-size:1.15rem;padding:14px">📞 Call 911: life-threatening emergency</a>
    <p class="small muted" style="margin:8px 2px">Emergency departments are open 24/7. Urgent care is for injuries that aren’t life-threatening, and some close at night. Not sure? Call Health Link at <a href="tel:811">811</a>. Report every injury to your supervisor.</p>
    <div class="small" style="margin:4px 2px 8px" id="hpWhere">${here ? `📍 Closest to where you are now, open places first. Times are each place’s usual hours: call ahead if you can.` : HP.busy ? '📍 Finding where you are…' : '<button class="btn sm" type="button" id="hpFind">📍 Find the closest to me</button>'}</div>
    <div class="card" style="padding:0">${list.map(row).join('')}</div>`;
  const f = $('#hpFind', H.app); if (f) f.onclick = locate;
  if (!HP.busy && ((!here && !HP.tried) || (here && now - (HP.atMs || 0) > 3 * 6e4))) locate();   // fresh spot each visit (they move around)
}
async function locate() { HP.busy = true; HP.tried = true; if (H.view() === 'hosp') showHospitals();
  const { getGeo } = await import('./common.js'); const g = await getGeo(); HP.busy = false; if (g) { HP.at = g; HP.atMs = Date.now(); } else if (H.view() === 'hosp') { showHospitals(); const w = $('#hpWhere', H.app); if (w) w.insertAdjacentHTML('afterbegin', '<span style="color:#b8323a">Couldn’t get your location (turn on location for the app). </span>'); return; }
  if (H.view() === 'hosp') showHospitals(); }
