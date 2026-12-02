// Crew app: sign in, pick tonight's route and crew, then Start / Complete each site.
import { backend } from './backend.js';
import {
  $, $$, esc, t12, dur, hrs, addrList, mapLink, legs, getGeo, twoTap, toast, errText, lsGet, lsSet,
  crewEmail, pinPassword, visitIndex, registerSW, PLANS, YARD, baseOf, driveLink, PHOTO_SLOTS, shrinkPhoto, dayTime, drawRouteMap, getWeather, wxText, evStops, machineOf, mapViewer, loadSiteMaps, siteInEffect
} from './common.js';

const app = $('#app');
const S = { user: null, ident: null, event: null, active: [], routes: [], people: [], sites: {}, visits: [], visitsMeta: {}, route: null, crew: null, unsubs: [] };
const PICK = 'dr-pick';   // {eventId, routeId} chosen on this phone
const HOME = 'dr-home';   // {eventId, routeId} of their own route while they help on another one
const crewKey = () => 'dr-crew-' + (S.event && S.event.id) + '-' + (S.route && S.route.id);
let tick = null, installEvt = null, gotoSite = null, query = '', preview = null;   // preview: a route id being looked at read-only

registerSW();
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
window.addEventListener('online', netBadge); window.addEventListener('offline', netBadge);

function clearWatches() { S.unsubs.forEach(u => { try { u(); } catch (e) {} }); S.unsubs = []; }

backend.onAuth(async user => {
  clearWatches(); S.user = user; S.ident = null;
  $('#menuBtn').hidden = !user; $('#net').hidden = !user;
  if (!user) return showLogin();
  try { S.ident = await backend.get('uids/' + user.uid); } catch (e) { S.ident = null; }
  if (!S.ident || S.ident.active === false) {
    app.innerHTML = `<div class="card" style="margin-top:24px"><h2>Login not active</h2><p>This login isn’t set up for routes yet. Ask the office to check it.</p><button class="btn" id="out">Sign out</button></div>`;
    $('#out').onclick = () => backend.signOut(); return;
  }
  startWatches();
});

/* ---------- Sign in ---------- */
async function showLogin() {
  $('#title').textContent = 'Dispatch Routes';
  app.innerHTML = `<div class="login">
    <div class="brand"><b>Dispatch Routes</b><span class="muted">Heninger Landscaping</span></div>
    <div class="tabs" role="tablist"><button role="tab" aria-selected="true" data-t="crew">Crew</button><button role="tab" aria-selected="false" data-t="office">Office</button></div>
    <div id="lcrew">
      <label class="f" for="who">Your name</label>
      <select id="who"><option value="">Loading names…</option></select>
      <label class="f" id="pinlbl">Your PIN</label>
      <div class="pinbox" id="pinbox"></div>
      <div class="keypad">${[1,2,3,4,5,6,7,8,9].map(n => `<button type="button" data-k="${n}">${n}</button>`).join('')}<button type="button" data-k="c" aria-label="Clear">Clear</button><button type="button" data-k="0">0</button><button type="button" data-k="b" aria-label="Delete">⌫</button></div>
      <div class="err" id="lerr"></div>
      <button class="btn primary full" id="lgo" type="button">Sign in</button>
    </div>
    <div id="loffice" hidden>
      <label class="f" for="em">Email</label><input id="em" type="email" autocomplete="username">
      <label class="f" for="pw">Password</label><input id="pw" type="password" autocomplete="current-password">
      <div class="err" id="oerr"></div>
      <button class="btn primary full" id="ogo" type="button">Sign in</button>
      <p class="small muted">Office staff can also open the <a href="admin.html">office dashboard</a>.</p>
    </div>
  </div>`;
  $$('.tabs button').forEach(b => b.onclick = () => { $$('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); $('#lcrew').hidden = b.dataset.t !== 'crew'; $('#loffice').hidden = b.dataset.t !== 'office'; });
  let pin = '', len = 4;
  const show = () => {
    const box = $('#pinbox'); if (box.children.length !== len) box.innerHTML = '<span></span>'.repeat(len);
    $$('#pinbox span').forEach((s, i) => { s.textContent = pin[i] ? '•' : ''; s.classList.toggle('f', i === pin.length); });
    $('#pinlbl').textContent = `Your ${len}-digit PIN`;
  };
  show();
  $$('.keypad button').forEach(b => b.onclick = () => { const k = b.dataset.k; if (k === 'c') pin = ''; else if (k === 'b') pin = pin.slice(0, -1); else if (pin.length < len) pin += k; show(); $('#lerr').textContent = ''; });
  let roster = [];
  try { const r = await backend.get('roster/public'); roster = (r && r.people || []).slice().sort((a, b) => a.name.localeCompare(b.name)); } catch (e) {}
  const last = lsGet('dr-last-who', '');
  $('#who').innerHTML = roster.length ? '<option value="">Choose your name</option>' + roster.map(p => `<option value="${esc(p.id)}" ${p.id === last ? 'selected' : ''}>${esc(p.name)}</option>`).join('')
    : '<option value="">No names yet: the office adds crew</option>';
  const setLen = () => { const p = roster.find(x => x.id === $('#who').value); len = p ? (p.len || (p.pv === 2 ? 4 : 6)) : 4; pin = pin.slice(0, len); show(); };
  $('#who').onchange = setLen; setLen();
  $('#lgo').onclick = async () => {
    const id = $('#who').value, p = roster.find(x => x.id === id);
    if (!p) return $('#lerr').textContent = 'Choose your name first.';
    if (pin.length !== len) return $('#lerr').textContent = `Enter all ${len} digits of your PIN.`;
    $('#lgo').disabled = true; $('#lgo').textContent = 'Signing in…';
    try { await backend.signIn(crewEmail(p.id, p.gen), pinPassword(pin, p.pv)); lsSet('dr-last-who', p.id); }
    catch (e) { $('#lerr').textContent = errText(e); pin = ''; show(); $('#lgo').disabled = false; $('#lgo').textContent = 'Sign in'; }
  };
  $('#ogo').onclick = async () => {
    $('#ogo').disabled = true;
    try { await backend.signIn($('#em').value.trim(), $('#pw').value); }
    catch (e) { $('#oerr').textContent = errText(e).replace('name and PIN', 'email and password'); $('#ogo').disabled = false; }
  };
}

/* ---------- Live data ---------- */
function startWatches() {
  let got = { ev: false, routes: false, people: false, sites: false };
  const ready = () => got.ev && got.routes && got.people && got.sites;
  const fail = e => { app.innerHTML = `<div class="banner warn">Can’t load routes: ${esc(errText(e))}</div>`; };
  S.unsubs.push(backend.watchList('events', [['active', '==', true]], evs => {
    S.active = evs.sort((a, b) => (a.startMs || 0) - (b.startMs || 0)); got.ev = true; if (ready()) render();
  }, fail));
  S.unsubs.push(backend.watchList('routes', [], rs => { S.routes = rs.sort((a, b) => (a.order || 0) - (b.order || 0)); got.routes = true; if (ready()) render(); }, fail));
  S.unsubs.push(backend.watchList('people', [], ps => { S.people = ps; got.people = true; if (ready()) render(); }, fail));
  S.unsubs.push(backend.watchList('sites', [], ss => { S.sites = Object.fromEntries(ss.map(s => [s.id, s])); got.sites = true; if (ready()) render(); }, fail));
}
let visitUnsub = null, visitFor = null;
function watchVisits() {
  const want = S.event ? S.event.id : null;
  if (want === visitFor) return;
  if (visitUnsub) { visitUnsub(); visitUnsub = null; }
  visitFor = want; S.visits = [];
  if (!want) return;
  let lastSig = null;
  visitUnsub = backend.watchList('visits', [['eventId', '==', want]], (vs, m) => {
    S.visits = vs; S.visitsMeta = m; netBadge();
    // Only redraw when this crew's own route changed, so a half-done two-tap isn't reset by other crews' updates.
    const rid = (lsGet(PICK, null) || {}).routeId;
    const sig = JSON.stringify(vs.filter(v => v.routeId === rid).map(v => [v.id, v.status, v.addrTicks, v.nfMs, v.endMs]).sort());
    if (sig === lastSig && S.route) return;
    lastSig = sig; render();
  });
  if (flagUnsub) flagUnsub();
  let lastFlags = null;
  flagUnsub = backend.watchList('photoflags', [['eventId', '==', want]], fs => {
    S.pflags = Object.fromEntries(fs.map(f => [f.id, f]));
    const sig = JSON.stringify(fs.map(f => [f.id, f.before, f.after]).sort());
    if (sig !== lastFlags) { lastFlags = sig; if (S.route) render(); }
  }, () => {});
  S.unsubs.push(() => { if (visitUnsub) visitUnsub(); visitUnsub = null; visitFor = null; if (flagUnsub) flagUnsub(); flagUnsub = null; });
}
/* ---------- Before / after photos ----------
   The picture itself is in photos/{visitId}~{slot}; photoflags/{visitId} just says which ones exist, so phones don't
   download every picture. Pictures taken on this phone are kept in memory for the thumbnails. */
let flagUnsub = null;
const photoMem = {}, photoBusy = {};
const photoCount = v => PHOTO_SLOTS.filter(([k]) => photoMem[v.id + '~' + k] || ((S.pflags || {})[v.id] || {})[k]).length;
// Ice melt typed in on site is kept on the phone until Complete, so a screen refresh doesn't lose it.
const MELT = 'dr-melt';
const meltDraft = vid => (lsGet(MELT, {}) || {})[vid] || {};
function setMelt(vid, patch) { const all = lsGet(MELT, {}) || {}; all[vid] = { ...(all[vid] || {}), ...patch }; lsSet(MELT, all); }
function photosHTML(v, edit) {
  const f = (S.pflags || {})[v.id] || {};
  return `<div class="photos">${PHOTO_SLOTS.map(([k, t]) => { const key = v.id + '~' + k, img = photoMem[key], has = !!(f[k] || img), busy = photoBusy[key];
    const inner = busy ? '<span class="phi">⏳</span><span class="pht">Saving…</span>'
      : img ? `<img src="${img}" alt="${t} photo"><span class="pht">✓ Photo${edit ? ' · retake' : ''}</span>`
      : has ? `<span class="phi">✓</span><span class="pht">Photo saved${edit ? ' · retake' : ''}</span>`
      : `<span class="phi">📷</span><span class="pht">Add photo</span>`;
    return edit ? `<label class="ph ${has ? 'got' : ''}">${inner}<input type="file" accept="image/*" data-photo="${esc(v.id)}" data-slot="${k}" hidden></label>`
      : `<span class="ph ${has ? 'got' : ''}">${inner}</span>`; }).join('')}</div>`;
}
function wirePhotos(vById) {
  $$('input[data-photo]').forEach(inp => inp.onchange = async () => {
    const file = inp.files && inp.files[0]; if (!file) return;
    const v = vById(inp.dataset.photo), slot = inp.dataset.slot; if (!v) return;
    const key = v.id + '~' + slot, site = S.sites[v.siteId] || {}, label = 'Photo';
    photoBusy[key] = true; render();
    try {
      const img = await shrinkPhoto(file, `${site.name || ''} · ${new Date().toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}`);
      photoMem[key] = img;
      const base = { eventId: v.eventId, routeId: v.routeId, siteId: v.siteId, by: myId() };
      // Saved in the background: with no signal they wait on the phone and send when it's back.
      save(backend.set('photos/' + key, { ...base, visitId: v.id, slot, img, at: Date.now() }));
      save(backend.set('photoflags/' + v.id, { ...base, [slot]: Date.now() }, { merge: true }));
      toast('📷 Photo saved');
    } catch (e) { toast(e.message || 'Couldn’t use that photo', 'bad'); }
    delete photoBusy[key]; render();
  });
}
/* Site checks: a check route shows how the crews did each of its sites in the last 24 hours, in any snow event. */
const CHECK_MS = 24 * 3600e3;
let recentUnsub = null, recent = [], recentSig = null;
function watchRecent(on) {
  if (!on) { if (recentUnsub) { recentUnsub(); recentUnsub = null; } recent = []; recentSig = null; return; }
  if (recentUnsub) return;
  recentUnsub = backend.watchList('visits', [['startMs', '>=', Date.now() - CHECK_MS]], vs => {
    const before = new Set(recent.filter(v => v.status === 'done').map(v => v.id)), first = recentSig === null;
    recent = vs;
    if (!first && S.route && S.route.plan === 'checks') {
      const mine = new Set(evStops(S.event, S.route, S.sites).filter(x => !x.skip).map(x => x.siteId)), isCheck = rid => (S.routes.find(r => r.id === rid) || {}).plan === 'checks';
      const fresh = vs.filter(v => v.status === 'done' && !before.has(v.id) && mine.has(v.siteId) && !isCheck(v.routeId));
      if (fresh.length) { toast(`✓ Crews just finished ${fresh.map(v => (S.sites[v.siteId] || {}).name || 'a site').join(', ')}: ready to check`); try { navigator.vibrate && navigator.vibrate([120, 80, 120]); } catch (e) {} }
    }
    const sig = JSON.stringify(vs.map(v => [v.id, v.status, v.endMs]).sort());
    if (sig !== recentSig) { recentSig = sig; if (S.route && S.route.plan === 'checks') render(); }
  });
  S.unsubs.push(() => { if (recentUnsub) recentUnsub(); recentUnsub = null; recent = []; recentSig = null; });
}
// Crew work on a site, newest first: not check visits, not cancelled.
function crewWork(siteId) {
  const isCheck = rid => (S.routes.find(r => r.id === rid) || {}).plan === 'checks';
  return recent.filter(v => v.siteId === siteId && v.status !== 'cancelled' && !isCheck(v.routeId) && v.startMs >= Date.now() - CHECK_MS)
    .sort((a, b) => (b.endMs || b.startMs) - (a.endMs || a.startMs));
}
function crewWorkHTML(siteId, crewsOut) {
  const vs = crewWork(siteId);
  if (!vs.length) return crewsOut ? '<div class="cw none">⏳ Crews haven’t done this one yet</div>' : '<div class="small muted">No crew visit in the last 24 hrs</div>';
  const rname = id => (S.routes.find(r => r.id === id) || {}).label || 'another route';
  return vs.slice(0, 3).map(v => v.status === 'open'
    ? `<div class="cw on">● Crew on site now: ${esc(rname(v.routeId))} since ${t12(v.startMs)} · ${esc((v.crew || []).map(id => personName(id).split(' ')[0]).join(', '))}</div>`
    : `<div class="cw done">✓ Crew done ${esc(dayTime(v.endMs))} (${dur(Date.now() - v.endMs)} ago) · ${esc(rname(v.routeId))} · ${esc((v.crew || []).map(id => personName(id).split(' ')[0]).join(', '))}</div>`).join('');
}
let checkFilter = lsGet('dr-check-filter', 'done');

function netBadge() {
  const n = $('#net'); if (!n) return;
  const pend = S.visitsMeta && S.visitsMeta.pending;
  n.className = 'net' + (!navigator.onLine ? ' off' : pend ? ' pend' : '');
  n.querySelector('span').textContent = !navigator.onLine ? 'No signal – saving on phone' : pend ? 'Sending…' : 'Online';
}

const myId = () => S.ident && S.ident.personId;
const personName = id => (S.people.find(p => p.id === id) || {}).name || 'Someone';
// Office's crew for this event (falls back to the route's usual crew) and the crew start time the office set.
const crewOf = (ev, r) => (!r.temp && ev && ev.assign && ev.assign[r.id]) || r.members || [];
const callOf = (ev, rid) => { if (!ev) return null; const b = ev.callBy || {}; return rid in b ? b[rid] : ev.callMs || null; };
const whenTxt = ms => !ms ? '' : new Date(ms).toDateString() === new Date().toDateString() ? t12(ms) : dayTime(ms);
const crewLbl = (ev, r) => { const a = !r.temp && ev && ev.assign && ev.assign[r.id]; return a && a.length ? a.map(id => personName(id).split(' ')[0]).join(', ') : r.crewLabel || ''; };
// Start time banner: big and at the top, with a countdown until then.
function reasonBanner(ev) {
  if (!ev || !ev.reason) return '';
  const l = ev.reason === 'complaint' ? 'Complaint' : 'Customer call-back';
  return `<div class="banner warn" style="margin-top:8px">⚠ <b>${l}</b>${ev.reasonNote ? `: ${esc(ev.reasonNote)}` : ''}</div>`;
}
function callBanner(ev, rid) {
  const c = callOf(ev, rid); if (!c) return '';
  const left = c - Date.now();
  return `<div class="banner info" style="margin-top:8px;font-size:1.05rem">⏰ <b>Crew start: ${esc(whenTxt(c))}</b>${left > 0 ? ` <span class="small">· in ${esc(dur(left))}</span>` : ''}</div>`;
}
const callTag = (ev, rid) => { const c = callOf(ev, rid); return c ? ` · ⏰ start ${whenTxt(c)}` : ''; };
// Notes from the office for this route (and every crew in the event): banner at the top, and the phone buzzes once for each new one.
function notesHTML(ev, r) {
  const n = (ev && ev.notes) || {}, l = [n['*'], n[r.id]].filter(Boolean);
  return l.map(x => `<div class="banner warn" style="margin-top:8px;white-space:pre-line">📝 <b>From the office</b> <span class="small">(${esc(t12(x.at))})</span><br>${esc(x.text)}</div>`).join('');
}
function buzzNotes(ev, r) {
  const n = (ev && ev.notes) || {}, at = Math.max(0, ...[n['*'], n[r.id]].filter(Boolean).map(x => x.at || 0)), k = 'dr-note-seen-' + ev.id + '-' + r.id;
  if (at && at > lsGet(k, 0)) { lsSet(k, at); toast('📝 New note from the office'); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {} }
}
const smapCache = {};
function wireSiteMaps() {
  $$('[data-smap]').forEach(b => b.onclick = () => { const id = b.dataset.smap, st = S.sites[id] || {};
    mapViewer(st.name || 'Site map', async () => { const c = smapCache[id]; if (!c || c.at !== st.mapAt) smapCache[id] = { at: st.mapAt, list: await loadSiteMaps(p => backend.get(p), st) }; return smapCache[id].list; }); });
  $$('[data-smapfile]').forEach(b => b.onclick = () => { const st = S.sites[b.dataset.smapfile] || {};
    mapViewer(st.name || 'Site map', async () => 'maps/' + encodeURIComponent(st.mapFile)); });
}
const evRoutes = ev => !ev ? [] : S.routes.filter(r => !r.archived && !r.hidden && (ev.routes ? ev.routes.includes(r.id) : [ev.plowPlan || 'plow', 'sidewalk', 'day'].includes(r.plan)));

/* ---------- Screens ---------- */
function render() {
  clearInterval(tick); tick = null;
  if (preview) { if (S.routes.some(r => r.id === preview && viewable(r))) return showPreview(); preview = null; }
  if (!S.active.length) {
    S.event = null; watchVisits();
    $('#title').textContent = 'Dispatch Routes';
    app.innerHTML = `<div class="card" style="margin-top:20px"><h2>No snow event running</h2><p>The office starts each snow event. When it starts, your route shows here and you can start sites.</p><p class="muted small">Signed in as ${esc(personName(myId()))}.</p></div>` + browseHTML();
    wireBrowse();
    return;
  }
  const pick = lsGet(PICK, null) || {};
  S.event = S.active.find(e => e.id === pick.eventId) || null;
  S.route = S.event ? evRoutes(S.event).find(r => r.id === pick.routeId) || null : null;
  if (!S.route) { S.event = null; watchVisits(); return showPick(); }
  watchVisits();
  S.crew = lsGet(crewKey(), null);
  if (!S.crew) return showCrew();
  showRoute();
}

function showPick() {
  $('#title').textContent = 'Pick your route';
  const me = myId();
  // Their usual route(s) in the running snow events, shown first so nobody has to remember.
  const usual = S.active.flatMap(ev => evRoutes(ev).filter(r => crewOf(ev, r).includes(me)).map(r => ({ ev, r })));
  const usualHTML = usual.length
    ? `<div class="banner info" style="margin-top:6px"><div>Your route${usual.length > 1 ? 's' : ''} tonight:</div><div class="pick" style="margin-top:8px">${usual.map(({ ev, r }) =>
        `<button type="button" data-e="${esc(ev.id)}" data-r="${esc(r.id)}" class="mine" style="--c:${esc(r.color || '#1d5fa8')}"><b>${esc(r.label)}${crewLbl(ev, r) ? ' · ' + esc(crewLbl(ev, r)) : ''}</b><small>${esc(ev.name || '')} · ${esc(r.area || '')} · ${(r.stops || []).length} stops${esc(callTag(ev, r.id))}</small></button>`).join('')}</div>
        <div class="small muted" style="margin-top:6px">Tap it to start, or pick a different route below if the office moved you tonight.</div></div>`
    : `<div class="banner info" style="margin-top:6px">You don’t have a usual route in tonight’s snow event${S.active.length > 1 ? 's' : ''}. Check with the office which route you’re on, then pick it below.</div>`;
  app.innerHTML = `${searchHTML()}<h2>Which route are you on?</h2>${usualHTML}<h3 style="margin-top:18px">All routes running now</h3>` + S.active.map(ev => {
    const rs = evRoutes(ev);
    const groups = ['quick', 'plow', 'drivelanes', 'sanding', 'sidewalk', 'day', 'checks'].map(p => [p, rs.filter(r => r.plan === p)]).filter(g => g[1].length);
    return `<div class="card" style="padding:10px 12px"><h2 style="margin:0">${esc(ev.name || 'Snow event')}</h2><div class="muted small">Started ${esc(dayTime(ev.startMs))}</div>` +
      groups.map(([p, list]) => `<h3>${esc(PLANS[p].label)}</h3><div class="pick">${list.map(r => `<button type="button" data-e="${esc(ev.id)}" data-r="${esc(r.id)}" class="${crewOf(ev, r).includes(me) ? 'mine' : ''}" style="--c:${esc(r.color || '#1d5fa8')}"><b>${esc(r.label)}${crewLbl(ev, r) ? ' · ' + esc(crewLbl(ev, r)) : ''}</b><small>${esc(r.area || '')} · ${(r.stops || []).length} stops${esc(callTag(ev, r.id))}</small></button>`).join('')}</div>`).join('') + '</div>';
  }).join('');
  app.insertAdjacentHTML('beforeend', `<details class="browse" style="margin-top:18px"><summary><b>Look at other routes</b> <span class="muted small">(view only)</span></summary>${browseHTML(true)}</details>`);
  $$('.pick button[data-e]').forEach(b => b.onclick = () => { lsSet(PICK, { eventId: b.dataset.e, routeId: b.dataset.r }); lsSet(HOME, null); render(); });
  wireBrowse(); wireSearch();
}

/* ---------- Route map: open/closed is remembered on this phone ---------- */
const mapBox = (open, legend) => `<details class="mapbox card" ${open ? 'open' : ''}><summary>Route map <span class="muted small">(for reference)</span></summary><div id="rmap" class="rmap"></div>
  ${legend ? `<div class="maplegend"><span><i style="background:#1e7b45"></i>Done</span><span><i style="background:#1d5fa8"></i>On site</span><span><i style="background:#fff;box-shadow:0 0 0 3px #f5b301"></i>Next</span><span><i style="background:#1f2a36"></i>Yard</span>${legend === 'checks' ? '<span><i style="background:#8a96a3"></i>Crews not done</span>' : ''}</div>` : ''}</details>`;
function wireMap(stops, key, color, remember, base) {
  const box = $('.mapbox'); if (!box) return;
  const draw = () => drawRouteMap($('#rmap'), stops, { key, color, base });
  let was = box.open;   // the browser also fires 'toggle' for a box drawn open: only a real tap changes the saved choice
  box.addEventListener('toggle', () => { if (box.open === was) return; was = box.open; if (remember) lsSet('dr-map-bottom', box.open); if (box.open) draw(); });
  if (box.open) draw();
}

/* ---------- View-only routes: crews can look at any published route, no snow event needed ---------- */
// Not hidden or archived by the office, and not a quick job.
const viewable = r => !r.archived && !r.hidden && !r.temp && r.plan !== 'quick';
function browseHTML(bare) {
  const me = myId(), rs = S.routes.filter(viewable).sort((a, b) => (a.order || 0) - (b.order || 0));
  if (!rs.length) return '';
  const btn = r => `<button type="button" data-view="${esc(r.id)}" class="${(r.members || []).includes(me) ? 'mine' : ''}" style="--c:${esc(r.color || '#1d5fa8')}"><b>${esc(r.label)}${r.crewLabel ? ' · ' + esc(r.crewLabel) : ''}</b><small>${esc(r.area || '')} · ${(r.stops || []).length} stops</small></button>`;
  const mine = rs.filter(r => (r.members || []).includes(me));
  const groups = ['plow', 'drivelanes', 'sanding', 'sidewalk', 'day', 'checks'].map(p => [p, rs.filter(r => r.plan === p)]).filter(g => g[1].length);
  return `${bare ? '' : '<h2 style="margin-top:20px">Routes</h2><p class="muted small">Look over a route and its sites before the snow starts. You can’t start sites until the office starts a snow event.</p>'}
    ${mine.length ? `<h3>Your usual route${mine.length > 1 ? 's' : ''}</h3><div class="pick">${mine.map(btn).join('')}</div>` : ''}
    ${groups.map(([p, list]) => `<h3>${esc(PLANS[p].label)}</h3><div class="pick">${list.map(btn).join('')}</div>`).join('')}`;
}
function wireBrowse() { $$('[data-view]').forEach(b => b.onclick = () => { preview = b.dataset.view; window.scrollTo(0, 0); render(); }); }
function showPreview() {
  const r = S.routes.find(x => x.id === preview), stops = stopsOf(r);
  const lo = stops.reduce((t, s) => t + (+s.lo || 0), 0), hi = stops.reduce((t, s) => t + (+(s.hi ?? s.lo) || 0), 0);
  const live = S.active.length > 0;
  $('#title').textContent = r.label;
  app.innerHTML = `<p style="margin:10px 0 6px"><button class="link" id="pvBack" type="button">← ${live ? 'Back to tonight’s routes' : 'All routes'}</button></p>
    <div class="banner info"><b>View only.</b> ${live ? 'To start sites, go back and pick your route in tonight’s snow event.' : 'You can start sites once the office starts a snow event.'}</div>
    <div class="card rhead" style="--c:${esc(r.color || '#1d5fa8')}">
      <h2>${esc(r.label)}</h2>
      <div class="muted small">${esc(r.area || '')}${(r.members || []).length ? ' · Usual crew: ' + r.members.map(id => esc(personName(id))).join(', ') : ''}</div>
      <div class="small" style="margin:6px 0">${stops.length} stops${lo ? ` · about ${lo === hi ? lo : lo + '–' + hi} hrs` : ''}${r.machine ? ' · ' + esc(r.machine) : ''}</div>
      <div class="legs">${legs(stops.map(s => s.site), baseOf(r)).map(l => `<a class="btn sm" target="_blank" rel="noopener" href="${esc(l.url)}">Directions ${l.from === 0 ? baseOf(r).short : l.from}–${l.to} ↗</a>`).join('')}</div>
    </div>
    <ol class="stops" style="--c:${esc(r.color || '#1d5fa8')}">${stops.map(s => { const site = s.site;
      return `<li class="stop"><span class="num">${s.n}</span><div class="body"><div class="nm">${esc(site.name)}</div><div class="owner">${esc(site.owner || '')}${site.jobCode ? ` <span style="font-weight:700">· Job ${esc(site.jobCode)}</span>` : ''}</div>
        ${addrList(site.addresses).length ? `<ul class="addrs">${addrList(site.addresses).map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}${noteHTML(site)}
        <div class="meta">${hrs(s.lo, s.hi) ? `<span>${hrs(s.lo, s.hi)}</span>` : ''}<a href="${esc(driveLink(site))}" target="_blank" rel="noopener" style="font-weight:700">🚗 Drive here ↗</a><a href="${esc(mapLink(site))}" target="_blank" rel="noopener">Map ↗</a>${site.mapAt ? `<button type="button" class="link" data-smap="${esc(site.id)}" style="font-weight:700">🗺 Site map</button>` : ''}${site.mapFile ? (/\.pdf$/i.test(site.mapFile) ? `<a href="maps/${encodeURIComponent(site.mapFile)}" target="_blank" rel="noopener">Site map ↗</a>` : `<button type="button" class="link" data-smapfile="${esc(site.id)}" style="font-weight:700">🗺 Site map</button>`) : ''}</div></div></li>`; }).join('')}</ol>
    <div class="yardrow"><span class="num">Y</span><span>Back to ${esc(YARD.name)}</span></div>
    ${mapBox(true, false)}`;
  $('#pvBack').onclick = () => { preview = null; window.scrollTo(0, 0); render(); };
  wireMap(stops, 'view-' + r.id, r.color, false, baseOf(r)); wireSiteMaps();
}

function showCrew() {
  const r = S.route, me = myId();
  const helping = isHelping();
  const pre = new Set(helping ? [me] : [me, ...crewOf(S.event, r)]);
  const ppl = S.people.filter(p => p.active !== false).sort((a, b) => (pre.has(b.id) - pre.has(a.id)) || a.name.localeCompare(b.name));
  $('#title').textContent = r.label;
  app.innerHTML = `${callBanner(S.event, r.id)}<h2>Who’s with you tonight?</h2><p class="muted small">${helping ? `You’re doing a site on ${esc(r.label)}. Tick anyone who’s with you.` : `${esc(r.label)}. Untick anyone who isn’t here and tick anyone filling in.`}</p>
    <div class="checks">${ppl.map(p => `<label><input type="checkbox" value="${esc(p.id)}" ${pre.has(p.id) ? 'checked' : ''} ${p.id === me ? 'disabled' : ''}>${esc(p.name)}${p.id === me ? ' (you)' : ''}</label>`).join('')}</div>
    <p><button class="btn primary full" id="crewGo" type="button">${helping ? 'Go to the site' : 'Start route'}</button></p><p><button class="link" id="back" type="button">Pick a different route</button></p>`;
  $('#crewGo').onclick = () => {
    const ids = [me, ...$$('.checks input:checked').map(i => i.value).filter(v => v !== me)];
    lsSet(crewKey(), ids);
    // Tell the office who's out on this route tonight (shows on the dashboard before the first site).
    if (!helping) save(backend.set(`crews/${S.event.id}__${r.id}`, { eventId: S.event.id, routeId: r.id, crew: ids, by: me, at: Date.now() }));
    render();
  };
  $('#back').onclick = () => { lsSet(PICK, null); lsSet(HOME, null); render(); };
}

function stopsOf(r) { return (r.stops || []).map(st => ({ ...st, site: S.sites[st.siteId] })).filter(s => siteInEffect(s.site)).map((s, i) => ({ ...s, n: i + 1 })); }

function showRoute() {
  const r = S.route, tonight = evStops(S.event, r, S.sites), stops = tonight.filter(s => !s.skip), me = myId();
  const vi = visitIndex(S.visits.filter(v => v.routeId === r.id));
  const vOf = s => vi[r.id + '|' + s.siteId] || [];
  const open = S.visits.find(v => v.routeId === r.id && v.status === 'open');
  const isDone = s => vOf(s).some(v => v.status === 'done');
  const doneN = stops.filter(isDone).length;
  const checks = r.plan === 'checks'; watchRecent(checks);
  const crewDone = s => crewWork(s.siteId).some(v => v.status === 'done');
  const doneAt = s => Math.max(0, ...crewWork(s.siteId).filter(v => v.status === 'done').map(v => v.endMs || 0));
  // Crews are out (or were, in the last 24 hrs) on any of these sites: then a site is only ready once they've finished it.
  // With no crew work around (a check on its own), every site is ready.
  const crewsOut = checks && (stops.some(s => crewWork(s.siteId).length) || S.active.some(e => evRoutes(e).some(x => x.plan !== 'checks' && evStops(e, x, S.sites).some(y => !y.skip && stops.some(s => s.siteId === y.siteId)))));
  const ready = s => !checks || !crewsOut || crewDone(s);
  const next = stops.filter(s => !isDone(s) && !(open && open.siteId === s.siteId) && ready(s)).sort((a, b) => crewsOut ? doneAt(a) - doneAt(b) : 0)[0];
  const readyN = stops.filter(s => ready(s) && !isDone(s)).length, waitN = stops.filter(s => !ready(s) && !isDone(s)).length;
  // Ready to check: in the order the crews finished them, so the checker follows behind.
  const shown = !checks || checkFilter === 'all' ? stops : checkFilter === 'done' ? stops.filter(s => ready(s) && !isDone(s)).sort((a, b) => doneAt(a) - doneAt(b)) : stops.filter(s => !ready(s) && !isDone(s));
  const checkBar = checks ? `<div class="card" style="padding:10px 12px"><b>Site checks</b> <span class="muted small">· ${crewsOut ? `${readyN} ready to check · ${waitN} waiting on crews · ${doneN} checked` : `No crews out on these sites: all ${stops.length} are ready to check`}</span>
      ${crewsOut ? `<div class="row" style="margin-top:8px;gap:6px">${[['done', `Ready to check (${readyN})`], ['todo', `Waiting on crews (${waitN})`], ['all', 'All my sites']].map(([k, l]) => `<button class="btn sm ${checkFilter === k ? 'primary' : ''}" data-cf="${k}" type="button">${l}</button>`).join('')}</div>
      <div class="small muted" style="margin-top:6px">Your phone buzzes when crews finish one of your sites. Keep this screen open.</div>` : ''}</div>` : '';
  // After a site is completed, the orange "Drive to next stop" button sits right under it.
  const lastV = open ? null : (S.visits || []).filter(v => v.routeId === r.id && v.status === 'done' && stops.some(x => x.siteId === v.siteId)).sort((a, b) => (b.endMs || 0) - (a.endMs || 0))[0];
  const justDone = lastV ? lastV.siteId : null;
  const driveNextHTML = !justDone ? '' : next ? `<li class="drivenext"><a class="btn go full" target="_blank" rel="noopener" href="${esc(driveLink(next.site))}">🚗 Drive to next stop: ${esc(next.site.name)} ↗</a></li>`
    : doneN === stops.length ? `<li class="drivenext"><a class="btn full" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${baseOf(r).q}&travelmode=driving">🚗 All done: drive back to ${esc(baseOf(r) === YARD ? YARD.name : baseOf(r).name)} ↗</a></li>` : '';
  $('#title').textContent = r.label;
  const keepScroll = window.scrollY, home = lsGet(HOME, null), homeR = isHelping() && S.routes.find(x => x.id === home.routeId);
  app.innerHTML = `${searchHTML()}${reasonBanner(S.event)}${callBanner(S.event, r.id)}${notesHTML(S.event, r)}${isHelping() ? `<div class="banner info helpbar"><span>You’re doing a site on <b>${esc(r.label)}</b>.</span>${homeR ? `<button class="btn sm" id="goHome" type="button">← Back to ${esc(homeR.label)}</button>` : ''}</div>` : ''}<div class="card rhead" style="--c:${esc(r.color || '#1d5fa8')}">
      <h2>${esc(r.label)}</h2>
      <div class="muted small">${esc(S.event.name || '')} · Crew: ${S.crew.map(id => esc(personName(id))).join(', ')}${machineOf(S.event, r) ? ' · 🚜 ' + esc(machineOf(S.event, r)) : ''}${(S.event.trig && S.event.trig[r.id]) || S.event.trigger ? ' · ❄ Trigger <b>' + esc((S.event.trig && S.event.trig[r.id]) || S.event.trigger) + '</b>' : ''}${callOf(S.event, r.id) ? ` · ⏰ Crew start <b>${esc(whenTxt(callOf(S.event, r.id)))}</b>` : ''}</div>
      <div class="prog"><b>${doneN} of ${stops.length} done</b> <span class="muted small">${open ? '· On site: ' + esc(S.sites[open.siteId] ? S.sites[open.siteId].name : '') : next ? '· Next: ' + esc(next.site.name) : '· Route complete'}</span>
        <div class="bar"><b style="width:${stops.length ? doneN / stops.length * 100 : 0}%"></b></div></div>
      <div class="row" style="gap:6px;margin:8px 0 4px"><button class="btn sm" type="button" id="swRoute">🔄 Switch route / see other jobs</button><button class="btn sm" type="button" id="swCrew">👥 Change crew</button></div>
      <div class="legs">${legs(stops.map(s => s.site), baseOf(r)).map((l, i) => `<a class="btn sm" target="_blank" rel="noopener" href="${esc(l.url)}">Directions ${l.from === 0 ? baseOf(r).short : l.from}–${l.to} ↗</a>`).join('')}</div>
    </div>
    ${doneN === stops.length && stops.length ? '<div class="banner ok">✓ All stops done. Head back to the yard.</div>' : ''}${checkBar}
    <ol class="stops" style="--c:${esc(r.color || '#1d5fa8')}">${(checks && !crewsOut ? stops : checks ? shown : tonight).map(s => stopHTML(s, vOf(s), open, next, checks ? { crewsOut, ready: ready(s) } : null) + (s.siteId === justDone ? driveNextHTML : '')).join('') || `<p class="muted" style="padding:10px">${checkFilter === 'done' ? 'Nothing ready yet. Your phone buzzes when crews finish one of your sites.' : 'No sites in this list right now.'}</p>`}</ol>
    <div class="yardrow"><span class="num">Y</span><span>Back to ${esc(YARD.name)}</span></div>
    ${mapBox(lsGet('dr-map-bottom', true), checks && crewsOut ? 'checks' : true)}`;
  window.scrollTo(0, keepScroll);
  wireStops(stops, vOf, open); wireSearch(); wireSiteMaps();
  $$('[data-cf]').forEach(b => b.onclick = () => { checkFilter = b.dataset.cf; lsSet('dr-check-filter', checkFilter); render(); });
  wireMap(stops.map(s => ({ ...s, state: open && open.siteId === s.siteId ? 'onsite' : isDone(s) ? 'done' : next && next.siteId === s.siteId ? 'next' : !ready(s) ? 'wait' : '' })), 'run-' + r.id, r.color, true, baseOf(r));
  if ($('#goHome')) $('#goHome').onclick = () => { lsSet(PICK, home); lsSet(HOME, null); window.scrollTo(0, 0); render(); };
  if (gotoSite) { const li = $(`li.stop[data-site="${CSS.escape(gotoSite)}"]`); gotoSite = null;
    if (li) { li.scrollIntoView({ block: 'center' }); li.classList.add('flash'); setTimeout(() => li.classList.remove('flash'), 2500); } }
  buzzNotes(S.event, r);
  tick = setInterval(() => $$('[data-since]').forEach(e => { e.textContent = dur(Date.now() - +e.dataset.since); }), 30000);
}

function noteHTML(site) {
  const rows = [];
  if (site.deadline) rows.push(`<div class="deadline">⚠ ${esc(site.deadline)}</div>`);
  if (site.access) rows.push(`<div><b>Access:</b> ${esc(site.access)}</div>`);
  if (site.piles) rows.push(`<div><b>Snow piles:</b> ${esc(site.piles)}</div>`);
  if (site.hazards) rows.push(`<div><b>Hazards:</b> ${esc(site.hazards)}</div>`);
  if (site.notes) rows.push(`<div><b>Notes:</b> ${esc(site.notes)}</div>`);
  return rows.length ? `<div class="notes">${rows.join('')}</div>` : '';
}

function stopHTML(s, vs, open, next, checks) {
  const site = s.site, adr = addrList(site.addresses), multi = adr.length > 1;
  // Skipped or moved by the office tonight (and not already visited): greyed out, no buttons.
  if (s.skip && !vs.length) return `<li class="stop" data-site="${esc(s.siteId)}" style="opacity:.55"><span class="num">–</span><div class="body">
    <div class="nm">${esc(site.name)}<span class="tag" style="background:#8a96a3;color:#fff">${s.skip.to ? 'MOVED' : 'SKIP'}</span></div><div class="owner">${esc(site.owner || '')}${site.jobCode ? ` <span style="font-weight:700">· Job ${esc(site.jobCode)}</span>` : ''}</div>
    <div class="small"><b>Office: ${esc(s.skip.why || 'not needed tonight')}</b></div></div></li>`;
  const mine = open && open.siteId === s.siteId ? open : null;
  const done = vs.filter(v => v.status === 'done');
  const cls = mine ? 'onsite' : done.length ? 'done' : (next && next.siteId === s.siteId ? 'next' : '');
  const wait = checks && checks.crewsOut && !checks.ready && !done.length && !mine;
  const tag = mine ? '<span class="tag on">ON SITE</span>' : done.length ? '' : (next && next.siteId === s.siteId ? '<span class="tag next">NEXT</span>' : wait ? '<span class="tag" style="background:#8a96a3;color:#fff">WAIT</span>' : '');
  const ticks = (mine && mine.addrTicks) || [];
  let addrs = '';
  if (adr.length) {
    addrs = (multi && !done.length ? `<div class="multitag">${adr.length} addresses – tick each</div>` : '') +
      `<ul class="addrs ${multi ? 'multi' : ''}">${adr.map((a, i) => {
        if (!multi) return `<li>${esc(a)}</li>`;
        const got = done.length && !mine ? true : !!ticks[i];
        return `<li class="${got ? 'got' : ''} ${mine ? '' : 'locked'}" ${mine ? `data-tick="${i}" role="checkbox" tabindex="0" aria-checked="${got}"` : ''}><span class="box">${got ? '✓' : ''}</span><span>${esc(a)}</span></li>`;
      }).join('')}</ul>`;
  }
  let act = '';
  if (mine) {
    const left = multi ? adr.filter((a, i) => !ticks[i]).length : 0, nf = !!mine.nfMs;
    const needPh = checks ? 0 : Math.max(0, 2 - photoCount(mine)), md = meltDraft(mine.id);
    const block = left ? `Tick ${left === adr.length ? 'all ' + left : left + ' more'} address${left > 1 ? 'es' : ''}` : needPh ? `Add ${needPh === 2 ? '2 photos' : '1 more photo'}` : !nf ? 'Confirm Nektar Daily Log & FLHA' : '';
    act = `<div class="onsince">On site since ${t12(mine.startMs)} · <span data-since="${mine.startMs}">${dur(Date.now() - mine.startMs)}</span></div>
      ${checks ? '' : photosHTML(mine, true)}
      ${checks ? '' : `<div class="melt"><label for="melt-${esc(mine.id)}">Ice melt applied</label><div class="row" style="gap:6px;flex-wrap:nowrap"><input id="melt-${esc(mine.id)}" data-melt="${esc(mine.id)}" type="number" inputmode="decimal" min="0" step="any" placeholder="0" value="${esc(md.amt ?? '')}" style="flex:1 1 auto;min-width:0">
        <select data-meltu="${esc(mine.id)}" style="flex:0 0 auto;width:auto"><option value="kg" ${md.unit !== 'bin' ? 'selected' : ''}>kg</option><option value="bin" ${md.unit === 'bin' ? 'selected' : ''}>% of a bin</option></select></div></div>`}
      <label class="conf ${nf ? 'got' : ''}" data-nf role="checkbox" tabindex="0" aria-checked="${nf}"><span class="box">${nf ? '✓' : ''}</span>Nektar Daily Log &amp; FLHA</label>
      <div class="acts"><button type="button" class="btn ${block ? '' : 'go'} full" data-complete ${block ? 'disabled' : ''}>${block || 'Complete site'}</button>
      <button type="button" class="link" data-cancel>Started by mistake? Cancel this visit</button></div>`;
  } else {
    const lines = done.map((v, i) => `<div>✓ ${done.length > 1 ? 'Visit ' + (i + 1) + ': ' : 'Done '}${t12(v.startMs)}–${t12(v.endMs)} · ${dur(v.endMs - v.startMs)}</div>`).join('');
    const blocked = open ? `Finish ${esc((S.sites[open.siteId] || {}).name || 'the open site')} first` : '';
    const lastDone = done[done.length - 1];
    act = (lines ? `<div class="visits">${lines}</div>` : '') + (lastDone && !checks && S.event && lastDone.eventId === S.event.id ? photosHTML(lastDone, true) : '') +
      (done.length ? `<div class="acts"><button type="button" class="link" data-start ${open ? 'disabled' : ''}>${open ? blocked : '+ Start another visit'}</button></div>`
        : `<div class="acts"><button type="button" class="btn ${next && next.siteId === s.siteId && !open ? 'go' : ''} full" data-start ${wait ? 'data-wait' : ''} ${open ? 'disabled' : ''}>${open ? blocked : checks ? 'Start check' : 'Start site'}</button></div>`);
  }
  return `<li class="stop ${cls}" data-site="${esc(s.siteId)}"><span class="num">${done.length && !mine ? '✓' : s.n ?? '–'}</span><div class="body">
    <div class="nm">${esc(site.name)}${tag}${s.added ? `<span class="tag" style="background:#7c3aed;color:#fff">${s.from ? 'MOVED TO YOU' : 'ADDED TONIGHT'}</span>` : ''}</div><div class="owner">${esc(site.owner || '')}${site.jobCode ? ` <span style="font-weight:700">· Job ${esc(site.jobCode)}</span>` : ''}</div>
    ${checks ? `<div class="cws">${crewWorkHTML(s.siteId, checks.crewsOut)}</div>` : ''}${addrs}${noteHTML(site)}
    <div class="meta">${hrs(s.lo, s.hi) ? `<span>${hrs(s.lo, s.hi)}</span>` : ''}<a href="${esc(driveLink(site))}" target="_blank" rel="noopener" style="font-weight:700">🚗 Drive here ↗</a><a href="${esc(mapLink(site))}" target="_blank" rel="noopener">Map ↗</a>${site.mapAt ? `<button type="button" class="link" data-smap="${esc(site.id)}" style="font-weight:700">🗺 Site map</button>` : ''}${site.mapFile ? (/\.pdf$/i.test(site.mapFile) ? `<a href="maps/${encodeURIComponent(site.mapFile)}" target="_blank" rel="noopener">Site map ↗</a>` : `<button type="button" class="link" data-smapfile="${esc(site.id)}" style="font-weight:700">🗺 Site map</button>`) : ''}</div>
    ${act}</div></li>`;
}

function wireStops(stops, vOf, open) {
  const me = myId();
  wirePhotos(id => (S.visits || []).find(v => v.id === id));
  $$('li.stop').forEach(li => {
    const s = stops.find(x => x.siteId === li.dataset.site); if (!s) return;
    const mine = open && open.siteId === s.siteId ? open : null;
    const st = li.querySelector('[data-start]');
    if (st && !st.disabled) {
      const go = () => startVisit(s, vOf(s));
      if (st.classList.contains('link')) twoTap(st, 'Tap again to start another visit', go);
      else if (st.hasAttribute('data-wait')) twoTap(st, 'Crews aren’t done here yet. Tap again to check anyway', go);
      else st.onclick = go;
    }
    if (!mine) return;
    const path = 'visits/' + mine.id;
    li.querySelectorAll('[data-tick]').forEach(el => {
      const go = () => { const t = (mine.addrTicks || []).slice(); const i = +el.dataset.tick; t[i] = !t[i]; for (let k = 0; k < t.length; k++) t[k] = !!t[k]; save(backend.update(path, { addrTicks: t })); };
      el.onclick = go; el.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); go(); } };
    });
    const nf = li.querySelector('[data-nf]');
    if (nf) { const go = () => save(backend.update(path, { nfMs: mine.nfMs ? null : Date.now() })); nf.onclick = go; nf.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); go(); } }; }
    const cb = li.querySelector('[data-complete]');
    const mi = li.querySelector('[data-melt]'), mu = li.querySelector('[data-meltu]');
    if (mi) mi.oninput = () => setMelt(mi.dataset.melt, { amt: mi.value === '' ? null : mi.value });
    if (mu) mu.onchange = () => setMelt(mu.dataset.meltu, { unit: mu.value });
    if (cb && !cb.disabled) twoTap(cb, 'Tap again to lock', async () => {
      cb.disabled = true; cb.textContent = 'Saving… getting GPS';
      const endMs = Date.now(), geo = await getGeo(), md = mine ? meltDraft(mine.id) : {};
      const melt = md.amt != null && md.amt !== '' && +md.amt >= 0 ? { amt: +md.amt, unit: md.unit === 'bin' ? 'bin' : 'kg' } : null;
      save(backend.update(path, { status: 'done', endMs, endSrv: backend.serverTime(), endBy: me, endGeo: geo, crew: S.crew, ...(melt ? { melt } : {}) }));
      if (mine) { const all = lsGet(MELT, {}) || {}; delete all[mine.id]; lsSet(MELT, all); }
      toast(`✓ ${s.site.name} done`);
      setTimeout(() => { const nx = $('li.drivenext') || $('li.stop.next'); if (nx) nx.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 400);
    });
    const cx = li.querySelector('[data-cancel]');
    if (cx) twoTap(cx, 'Tap again to cancel this visit', () => save(backend.update(path, { status: 'cancelled', endMs: Date.now(), endBy: me })));
  });
}

async function startVisit(s, vs) {
  const btn = $(`li.stop[data-site="${CSS.escape(s.siteId)}"] [data-start]`);
  if (btn) { btn.disabled = true; btn.textContent = 'Starting… getting your location'; }
  const startMs = Date.now();
  // GPS and the weather stamp are fetched at the same time, so Start takes no longer than before.
  const pin = s.site.lat != null ? s.site : YARD;
  const [geo, wx] = await Promise.all([getGeo(), getWeather(pin.lat, pin.lon)]);
  const id = backend.newId('visits');
  const adr = addrList(s.site.addresses);
  const data = {
    eventId: S.event.id, routeId: S.route.id, siteId: s.siteId, n: vs.filter(v => v.status === 'done').length + 1, status: 'open',
    crew: S.crew, startMs, startSrv: backend.serverTime(), startBy: myId(), startGeo: geo, addrTicks: adr.length > 1 ? adr.map(() => false) : [], nfMs: null
  };
  if (wx) data.weather = wx;
  save(backend.set('visits/' + id, data));
}
function save(p) { if (p && p.catch) p.catch(e => toast(errText(e), 'bad')); }

/* ---------- Find a site (crews who do odd sites on other routes) ---------- */
function isHelping() { const h = lsGet(HOME, null), p = lsGet(PICK, null); return !!(h && p && (h.routeId !== p.routeId || h.eventId !== p.eventId)); }
function searchHTML() {
  return `<div class="search"><input id="q" type="search" placeholder="🔍 Find a site: name or address" autocomplete="off" value="${esc(query)}"><div id="qres"></div></div>`;
}
function wireSearch() {
  const q = $('#q'); if (!q) return;
  const show = () => { query = q.value; $('#qres').innerHTML = searchResults(query); $$('#qres [data-go]').forEach(b => b.onclick = () => goTo(b.dataset.e, b.dataset.r, b.dataset.go)); };
  q.oninput = show; if (query) show();
}
function searchResults(text) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean); if (!words.length) return '';
  const hits = Object.values(S.sites).filter(st => { const hay = [st.name, st.owner, ...addrList(st.addresses)].join(' ').toLowerCase(); return words.every(w => hay.includes(w)); }).slice(0, 12);
  if (!hits.length) return '<p class="small muted">No site matches. Check the spelling or try part of the address.</p>';
  return '<div class="sres">' + hits.map(st => {
    const on = S.active.flatMap(ev => evRoutes(ev).filter(r => evStops(ev, r, S.sites).some(x => x.siteId === st.id && !x.skip)).map(r => ({ ev, r })));
    const done = () => on.length && S.visits.some(v => v.siteId === st.id && v.status === 'done');
    return `<div class="sr"><b>${esc(st.name)}</b><div class="small muted">${esc(st.owner ? st.owner + ' · ' : '')}${addrList(st.addresses).map(esc).join(' / ')}</div>
      ${on.length ? `<div class="row">${on.map(({ ev, r }) => `<button class="btn sm" type="button" data-e="${esc(ev.id)}" data-r="${esc(r.id)}" data-go="${esc(st.id)}" style="border-left:5px solid ${esc(r.color || '#1d5fa8')}">${esc(r.label)}${S.active.length > 1 ? ' · ' + esc(ev.name || '') : ''} ›</button>`).join('')}</div>`
        : '<div class="small" style="color:var(--warn)">Not on tonight’s routes. Call the office before doing it.</div>'}
      ${done() ? '<div class="small" style="color:var(--ok)">✓ Already done tonight</div>' : ''}</div>`;
  }).join('') + '</div>';
}
function goTo(eventId, routeId, siteId) {
  const cur = lsGet(PICK, null), home = lsGet(HOME, null);
  // Remember their own route so they can get back to it; if they're going to their own route, they're not helping.
  if (!home) lsSet(HOME, cur || { eventId: null, routeId: null });   // no route of their own yet: they're just doing odd sites
  const h = lsGet(HOME, null);
  if (h && h.routeId === routeId && h.eventId === eventId) lsSet(HOME, null);
  const crew = cur ? S.crew : null;   // only carry over a crew they already confirmed on their own route
  lsSet(PICK, { eventId, routeId });
  if (crew && !lsGet('dr-crew-' + eventId + '-' + routeId, null) && lsGet(HOME, null)) lsSet('dr-crew-' + eventId + '-' + routeId, crew);
  query = ''; gotoSite = siteId; render();
}

/* ---------- Menu ---------- */
$('#menuBtn').onclick = () => {
  const b = $('#menuBody');
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.navigator.standalone;
  b.innerHTML = `<p class="muted small">Signed in as <b>${esc(personName(myId()))}</b>${S.event ? ' · ' + esc(S.event.name || '') + ' (started ' + esc(dayTime(S.event.startMs)) + ')' : ''}</p>
    <div class="acts">
      ${S.event && S.route ? '<button class="btn full" data-m="route" type="button">Change route</button><button class="btn full" data-m="crew" type="button">Change tonight’s crew</button>' : ''}
      ${installEvt ? '<button class="btn full" data-m="install" type="button">Install app on this phone</button>' : ''}
      <button class="btn full danger" data-m="out" type="button">Sign out</button>
    </div>
    ${ios ? '<p class="small muted">To install on iPhone: tap the Share button in Safari, then “Add to Home Screen”.</p>' : ''}
    ${S.ident && S.ident.role === 'admin' ? '<p><a href="admin.html">Open office dashboard</a></p>' : ''}`;
  $$('[data-m]', b).forEach(x => x.onclick = async () => {
    const m = x.dataset.m; $('#menu').close();
    if (m === 'route') { preview = null; lsSet(PICK, null); lsSet(HOME, null); render(); }
    if (m === 'crew') { lsSet(crewKey(), null); render(); }
    if (m === 'install' && installEvt) { installEvt.prompt(); installEvt = null; }
    if (m === 'out') { preview = null; backend.signOut(); }
  });
  $('#menu').showModal();
};
$('#menuClose').onclick = () => $('#menu').close();
// Same as the menu items, as buttons on the route screen so crews can find them.
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('#swRoute, #swCrew'); if (!t) return;
  if (t.id === 'swRoute') { preview = null; lsSet(PICK, null); lsSet(HOME, null); window.scrollTo(0, 0); render(); }
  else { lsSet(crewKey(), null); window.scrollTo(0, 0); render(); }
});
