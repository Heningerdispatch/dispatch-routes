// Crew app: sign in, pick tonight's route and crew, then Start / Complete each site.
import { backend } from './backend.js';
import { installBusyGuard, installSpell, installCamFix } from './common.js';
installBusyGuard(backend); installSpell(); installCamFix();
import { busyWrap , svcText } from './common.js';
import { svcKinds, doneElsewhere, DUP_H, isPriSite, onMs } from './common.js';
busyWrap(backend);   // "Working…" spinner while anything loads or saves
// 👀 Crew view (office only): look at a crew's route exactly as their phone shows it. Nothing can be saved while looking.
let peek = null;   // { eventId, routeId, as: personId }
for (const k of ['set', 'update', 'batch', 'del']) { const o = backend[k]; if (typeof o === 'function') backend[k] = function (...a) { if (peek) return Promise.reject(new Error('View only: you’re looking at a crew’s route. Tap Exit first.')); return o.apply(this, a); }; }
import {
  $, $$, esc, t12, dur, hrs, addrList, mapLink, legs, getGeo, twoTap, toast, errText, lsGet, lsSet,
  crewEmail, pinPassword, visitIndex, registerSW, appLook, appSwitch, whoHTML, PLANS, YARD, baseOf, driveLink, PHOTO_SLOTS, PHOTO_MIN, shrinkPhoto, flhaCfg, flhaOk, flhaRowOk, flhaControlsFor, flhaDup, flhaRate, flhaTask, flhaTasks, flhaRating, FLHA_MIN, dayTime, drawRouteMap, getWeather, wxText, evStops, machineOf, mapViewer, loadSiteMaps, siteInEffect
} from './common.js';
import { startClock, stopClock, periodOf, payAnchor, clockGate, clockPanel, clockInfo } from './timeclock.js';
import { initWorkflow, workflowHTML, wireWorkflow, myRole } from './workflow.js';
import { notifyIncident } from './incidents.js';
import { startCrewSign } from './safetyforms.js';
import { startCrewDocs } from './safetydocs.js';
import { startCrewQuiz } from './quiz.js';
import { startCrewOnboard } from './onboarding.js';
import { startLock } from './applock.js';
import { crewIncident } from './crewincident.js';
import { startCrewHome, showHome, showAddr, showProfile, showHospitals } from './crewhome.js';
import { groupsCfg, canUse, groupOf, isOwner, launchedOf } from './groups.js';
import { startMsgs, crewMsgs, msgUnread } from './messages.js';
import { startPO, crewPOs, poBadge, poBackHTML, wirePoBack } from './purchasing.js';
import { myPinHTML, wireMyPin } from './workorders.js';
import { GIFT_DEFAULT, GIFT_END, giftFor } from './giftdata.js';
import { startCrewDaily, myDailyTasks, crewTask } from './dailytask.js';
import { startProjects, crewProjects, myProjects } from './projects.js';
import { startAssets, assetByUnit } from './assets.js';
import { takeScanParams, openPendingScan } from './labels.js';
import { openBin } from './inventory.js';
takeScanParams();
import { startTickets, canEditTickets, recentTickets } from './ticketedit.js';
import { unitMenu } from './workorders.js';
import { startWO, equipMenu, openWO, wosFor, newWOForm, reportForm, preuseForm, printSheet, runningWork, stopWork, stopFlow, openTimeItem, assetShopHrs, myPreToday, crewList, lateReminder, crewInsp, myRepairs, myWOs, myWorkOrders } from './workorders.js';

const app = $('#app');
const S = { user: null, ident: null, event: null, active: [], routes: [], people: [], sites: {}, visits: [], visitsMeta: {}, route: null, crew: null, unsubs: [] };
const PICK = 'dr-pick';   // {eventId, routeId} chosen on this phone
const HOME = 'dr-home';   // {eventId, routeId} of their own route while they help on another one
const crewKey = () => 'dr-crew-' + (S.event && S.event.id) + '-' + (S.route && S.route.id);
let tick = null, installEvt = null, gotoSite = null, query = '', preview = null, view = null;   // view: 'home' | 'route' | 'addr' | 'profile' (null = decide on sign-in)   // preview: a route id being looked at read-only

registerSW(); appLook('crew');
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
window.addEventListener('online', netBadge); window.addEventListener('offline', netBadge);

function clearWatches() { S.unsubs.forEach(u => { try { u(); } catch (e) {} }); S.unsubs = []; stopClock(); }

backend.onAuth(async user => {
  clearWatches(); S.user = user; S.ident = null;
  view = null; $('#homeBtn').hidden = true;
  $('#menuBtn').hidden = !user; if (!user && $('#offBtn')) { $('#offBtn').hidden = true; $('#cwho').innerHTML = ''; } $('#poBtn').hidden = $('#eqBtn').hidden = true; if (!user) $('#docBtn').hidden = $('#incBtn').hidden = true; $('#net').hidden = !user;
  if (!user) return showLogin();
  try { S.ident = await backend.get('uids/' + user.uid); } catch (e) { S.ident = null; }
  if (!S.ident || S.ident.active === false) {
    app.innerHTML = `<div class="card" style="margin-top:24px"><h2>Login not active</h2><p>This login isn’t set up for routes yet. Ask the office to check it.</p><button class="btn" id="out">Sign out</button></div>`;
    $('#out').onclick = () => backend.signOut(); return;
  }
  // People who also use the office app open on My Day in HL Office; tapping Crew keeps them in the crew app until the app is closed.
  if (S.ident.role === 'admin') { let stay = false; try { stay = sessionStorage.getItem('hl-crew') === '1'; } catch (e) {}
    if (!stay) { lsSet('dr-admin-tab', 'my'); location.replace('admin.html'); return; } }
  // People who also use the office app get a big blue switch in the header (the office app has the green one back).
  { let ob = $('#offBtn'); if (!ob) { $('#menuBtn').insertAdjacentHTML('beforebegin', '<span class="who" id="cwho"></span><a id="offBtn" href="admin.html" hidden></a>'); ob = appSwitch($('#offBtn'), 'crew'); }
    ob.hidden = S.ident.role !== 'admin'; $('#cwho').innerHTML = whoHTML(personName(myId())); }
  startWatches();
});

/* ---------- Sign in ---------- */
async function showLogin() {
  $('#title').textContent = 'Heninger Landscaping';
  app.innerHTML = `<div class="login">
    <div class="brand"><img src="logo.png" alt="Heninger Landscaping" style="height:96px;width:auto;display:block;margin:0 auto 8px"><b>Sign in</b><span class="muted">Heninger Landscaping</span></div>
    <div class="tabs" role="tablist"><button role="tab" aria-selected="true" data-t="crew">Crew</button><button role="tab" aria-selected="false" data-t="office">Office</button></div>
    <div id="lcrew">
      <label class="f" for="who">Your name</label>
      <select id="who"><option value="">Loading names…</option></select>
      <div id="offnote" class="banner" style="margin:10px 0" hidden><b>You have an office login.</b> Sign in with your email, then tap <b>Crew</b> at the top to use the crew app.
        <p style="margin:8px 0 0"><button class="btn primary" type="button" id="toEm">Sign in with my email</button></p><button class="link small" type="button" id="pinAny" style="margin-top:6px">Use my PIN anyway (shared phone)</button></div>
      <div id="pinarea"><label class="f" id="pinlbl">Your PIN</label>
      <div class="pinbox" id="pinbox"></div>
      <div class="keypad">${[1,2,3,4,5,6,7,8,9].map(n => `<button type="button" data-k="${n}">${n}</button>`).join('')}<button type="button" data-k="c" aria-label="Clear">Clear</button><button type="button" data-k="0">0</button><button type="button" data-k="b" aria-label="Delete">⌫</button></div>
      <div class="err" id="lerr"></div>
      <button class="btn primary full" id="lgo" type="button">Sign in</button></div>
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
  let pinAny = false;
  const setLen = () => { const p = roster.find(x => x.id === $('#who').value); len = p ? (p.len || (p.pv === 2 ? 4 : 6)) : 4; pin = pin.slice(0, len); show();
    // Office people sign in once with their email (then use the Crew switch); a PIN stays possible for a shared phone.
    const off = !!(p && p.off) && !pinAny; $('#offnote').hidden = !off; $('#pinarea').hidden = off; };
  $('#toEm').onclick = () => { const b = $('.tabs button[data-t="office"]'); if (b) b.click(); setTimeout(() => { try { $('#em').focus(); } catch (e) {} }, 50); };
  $('#pinAny').onclick = () => { pinAny = true; setLen(); };
  $('#who').onchange = () => { pinAny = false; setLen(); }; setLen();
  $('#lgo').onclick = async () => {
    const id = $('#who').value, p = roster.find(x => x.id === id);
    if (!p) return $('#lerr').textContent = 'Choose your name first.';
    if (pin.length !== len) return $('#lerr').textContent = `Enter all ${len} digits of your PIN.`;
    $('#lgo').disabled = true; $('#lgo').textContent = 'Signing in…';
    try { try { localStorage.setItem('hl-fresh', String(Date.now())); } catch (x) {} await backend.signIn(crewEmail(p.id, p.gen), pinPassword(pin, p.pv)); lsSet('dr-last-who', p.id); }
    catch (e) { $('#lerr').textContent = errText(e); pin = ''; show(); $('#lgo').disabled = false; $('#lgo').textContent = 'Sign in'; }
  };
  $('#ogo').onclick = async () => {
    $('#ogo').disabled = true;
    try { try { localStorage.setItem('hl-fresh', String(Date.now())); } catch (x) {} await backend.signIn($('#em').value.trim(), $('#pw').value); }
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
  S.flha = flhaCfg(null);
  S.unsubs.push(backend.watch('meta/flha', d => { S.flha = flhaCfg(d); }, () => {}));
  S.gift = undefined; S.unsubs.push(backend.watch('meta/giftrun', d => { S.gift = d; if (view === 'home' && S.user) showHome(); }, () => {}));
  S.ctOn = null; S.unsubs.push(backend.watch('meta/crewtk', d => { S.ctOn = d; if (view === 'home' && S.user) showHome(); }, () => {}));
  S.gmeta = null; S.unsubs.push(backend.watch('meta/groups', d => { S.gmeta = d; crewMods(); if (ready()) render(); }, () => {}));
  S.unsubs.push(startAssets({ backend, me: myId, people: () => S.people, pname: personName, wos: wosFor, shopHrs: assetShopHrs, openWO, newWO: newWOForm, report: reportForm, preuse: preuseForm, printBlank: () => {} }));
  S.unsubs.push(startWO({ backend, app: 'crew', me: myId, people: () => S.people, pname: personName }));
  S.unsubs.push(startProjects({ backend, app: 'crew', me: myId, people: () => S.people, pname: personName, sites: () => S.sites || {}, changed: () => { if (!S.route && !S.event) render(); } }));
  S.unsubs.push(startMsgs({ backend, app: 'crew', me: myId, people: () => S.people, pname: personName, redraw: () => { if (view === 'home' && S.user) { const n = msgUnread(); if (n !== lastMsgN) { lastMsgN = n; showHome(); } } } }));
  S.unsubs.push(startPO({ backend, app: 'crew', me: myId, people: () => S.people, sites: () => S.sites, pname: personName,
    changed: () => { const n = poBadge(); $('#poBtn').textContent = n ? `🧾 POs (${n})` : '🧾 POs'; if (view === 'home' && S.user) { const k = poBackHTML(); if (k !== lastBack) { lastBack = k; showHome(); } } } }));
  // Time clock: dispatched snow routes give a start time (the route's crew start time, or any time once the event is running with none set).
  S.unsubs.push(startTickets({ backend, me: myId, people: () => S.people, pname: personName, sites: () => S.sites || {} }));
  S.unsubs.push(startCrewDaily({ backend, me: myId, sites: () => S.sites || {}, clockGate, changed: () => { if (view === 'home' && S.user) showHome(); } }));
  S.unsubs.push(startCrewSign({ backend, me: myId, people: () => S.people }));
  // My open sites on ANY dispatch or quick job (not just the one on screen): a crew finishes or pauses a site before starting another.
  S.unsubs.push(backend.watchList('visits', [['status', '==', 'open']], vs => { const me = myId(), mine = vs.filter(v => v.startBy === me || (v.crew || []).includes(me)), sig = mine.map(v => v.id + ':' + (v.pausedAt || '')).sort().join();
    S.openAll = mine; if (sig !== S.openSig) { S.openSig = sig; if (S.route) render(); } }, () => {}));
  S.unsubs.push(startCrewDocs({ backend, me: myId, people: () => S.people, flha: () => soloFlha() }));
  S.unsubs.push(startCrewQuiz({ backend, me: myId, people: () => S.people }));
  S.unsubs.push(startCrewOnboard({ backend, me: myId, people: () => S.people }));
  S.unsubs.push(startCrewHome({ backend, me: myId, people: () => S.people, sites: () => S.sites || {}, app, view: () => view, title: t => { $('#title').textContent = t; },
    can: () => ({ ...CAN, peek: !!(S.ident && S.ident.role === 'admin'), qc: qcOk(), tk: !!(S.ctOn && S.ctOn.on && (!S.ctOn.until || S.ctOn.until > Date.now())), mywo: myWOs().length, proj: myProjects().length, daily: myDailyTasks(), gift: Date.now() < GIFT_END ? giftFor(S.gift || GIFT_DEFAULT, myId()).length : 0 }), routeInfo, act: homeAct, work: runningWork, late: lateReminder, poBack: () => (CAN.po ? poBackHTML() : '') + myPinHTML(), wirePoBack: el => { wirePoBack(el); wireMyPin(el); }, msgN: msgUnread, workflow: () => (S.people.find(p => p.id === myId()) || {}).role === 'admin' ? (myRole(myId()) ? '<p class="small muted" style="margin:4px 2px 8px">📋 Your workflow is on My Day in HL Office.</p>' : '') : workflowHTML(), wireWorkflow }));
  // My workflow on Home for the Shop Foreman and the Safety Officer (the office sets the lists; Open goes to the crew app screen).
  const WFGO = { wo: 'wo', minsp: 'minsp', po: 'po', msgs: 'msgs', sdash: 'docs', sforms: 'docs', flha: 'docs' };
  initWorkflow({ compact: true, backend, unsubs: S.unsubs, me: myId, people: () => S.people, tab: () => view === 'home' ? 'my' : view, draw: () => { if (view === 'home' && S.user) showHome(); }, dialog: () => {}, isOwner: () => false,
    period: ms => periodOf(ms, payAnchor()), safetyLive: () => !!CAN.sf, goTo: g => { if (WFGO[g]) homeAct(WFGO[g]); }, canGo: g => !!WFGO[g] && (WFGO[g] === 'docs' ? CAN.sf : WFGO[g] === 'po' ? CAN.po : WFGO[g] === 'msgs' ? true : CAN.shop) });
  S.unsubs.push(startLock({ personId: myId(), name: () => personName(myId()), signOut: () => backend.signOut(), pinWord: 'PIN', app: 'crew' }));
  openPendingScan(s => s.clock ? (clockInfo().user ? (clockPanel(), true) : false) : s.u ? (assetByUnit(s.u) ? (unitMenu(s.u, (fn, what) => clockGate(fn, { what })), true) : false) : s.inv ? openBin(s.inv) : true);   // a QR label scanned with the phone's camera
  crewMods();   // shows the ⚠️ / 📘 buttons and safety to-dos only for people Safety is turned on for
  startClock({ backend, me: myId, pname: personName, person: () => S.people.find(p => p.id === myId()), sites: () => S.sites,
    starts: () => S.active.flatMap(ev => evRoutes(ev).filter(r => crewOf(ev, r).includes(myId())).map(r => { const c = callOf(ev, r.id), sites = (r.stops || []).map(x => x.siteId); return c ? { ms: c, label: r.label, sites, route: true } : { any: true, label: (ev.name || 'Snow event') + ' · ' + r.label, sites, route: true }; })) });
}
let visitUnsub = null, visitFor = null;
let signUnsub = null;
// The office changed this route's crew tonight (Crew for … in HL Office): use it on this phone, and on the site we're on now.
function officeCrewSync() {
  const r = S.route, d = r && (S.signonDoc || {})[r.id]; if (!d || !d.officeAt || !(d.crew || []).includes(myId())) return false;
  const k = crewKey() + '-oa'; if (d.officeAt <= (lsGet(k, 0) || 0)) return false;
  lsSet(k, d.officeAt); const was = (S.crew || []).slice().sort().join(); S.crew = d.crew.slice(); lsSet(crewKey(), S.crew); lsSet('dr-lastcrew', S.crew);
  if (was === S.crew.slice().sort().join()) return false;
  const open = (S.visits || []).find(v => v.status === 'open' && v.routeId === r.id && v.eventId === (S.event || {}).id && v.startBy === myId());
  if (open) save(backend.update('visits/' + open.id, { crew: S.crew }));
  toast(`The office updated your crew: ${S.crew.map(id => personName(id).split(' ')[0]).join(', ')}`); return true;
}
function watchVisits() {
  const want = S.event ? S.event.id : null;
  if (want === visitFor) return;
  if (visitUnsub) { visitUnsub(); visitUnsub = null; }
  if (signUnsub) { signUnsub(); signUnsub = null; }
  visitFor = want; S.visits = []; S.signon = {};
  if (!want) return;
  // Who each crew signed on with tonight (crews/{event}__{route}): people signed on together are one crew.
  signUnsub = backend.watchList('crews', [['eventId', '==', want]], ds => { S.signon = Object.fromEntries(ds.map(d => [d.routeId, d.crew || []])); S.signonDoc = Object.fromEntries(ds.map(d => [d.routeId, d])); if (officeCrewSync()) render(); }, () => {});
  let lastSig = null;
  visitUnsub = backend.watchList('visits', [['eventId', '==', want]], (vs, m) => {
    S.visits = vs; S.visitsMeta = m; netBadge(); if (crewBoardOpen()) crewBoard();
    // Only redraw when this crew's own route changed, so a half-done two-tap isn't reset by other crews' updates.
    const rid = (lsGet(PICK, null) || {}).routeId;
    const sig = JSON.stringify(vs.filter(v => v.routeId === rid || (v.status === 'open' && v.startBy === myId())).map(v => [v.id, v.status, v.addrTicks, v.nfMs, v.endMs, v.flha && v.flha.at, v.sanded, v.pausedAt || 0]).sort());
    if (sig === lastSig && S.route) return;
    lastSig = sig; render();
  });
  if (flagUnsub) flagUnsub();
  let lastFlags = null;
  flagUnsub = backend.watchList('photoflags', [['eventId', '==', want]], fs => {
    S.pflags = Object.fromEntries(fs.map(f => [f.id, f]));
    const sig = JSON.stringify(fs.map(f => [f.id, ...PHOTO_SLOTS.map(([k]) => f[k])]).sort());
    if (sig !== lastFlags) { lastFlags = sig; if (S.route) render(); }
  }, () => {});
  S.unsubs.push(() => { if (visitUnsub) visitUnsub(); visitUnsub = null; visitFor = null; if (flagUnsub) flagUnsub(); flagUnsub = null; });
}
/* ---------- FLHA: one per site visit ----------
   Starts from the last FLHA this phone did for the same task(s) (or the office's usual hazards), so most sites are
   check-and-save. From the second site on, "No change" copies the last site's FLHA and signatures in one tap.
   Everyone on tonight's crew signs with a finger; the pictures go in sigs/{visitId}, apart from the visit, so phones
   watching the route don't download them. */
const FLHA_LAST = 'dr-flha-last';
const flhaCrewRoute = () => (S.crew && S.crew.length ? S.crew : [myId()]);
const flhaCrew = flhaCrewRoute;
const flhaSigned = f => !!f && flhaCrew().every(id => (f.signed || []).includes(id));
const flhaDone = f => flhaOk(f) && flhaSigned(f);
function prevFlha(v) {
  return (S.visits || []).filter(x => x.id !== v.id && x.flha && flhaOk(x.flha) && x.routeId === v.routeId).sort((a, b) => (b.flha.at || 0) - (a.flha.at || 0))[0] || null;
}
function flhaBlock(v) {
  const f = v.flha;
  if (flhaDone(f)) return `<div class="flha got"><b>✓ FLHA done</b> <span class="small">· ${esc(flhaTasks(f).join(' + '))} · ${(f.rows || []).filter(flhaRowOk).length} hazards · signed${f.same ? ' · no change from last site' : ''}</span>
    <button type="button" class="link" data-flha="edit" data-vid="${esc(v.id)}">View / change</button></div>`;
  if (flhaOk(f)) return `<div class="flha"><b>📋 FLHA needs signatures</b><div class="small" style="margin:2px 0 8px">Everyone on the crew has to sign.</div>
    <button type="button" class="btn primary full" data-flha="edit" data-vid="${esc(v.id)}">✍️ Sign the FLHA</button></div>`;
  const p = prevFlha(v);
  if (p) return `<div class="flha"><b>📋 FLHA</b><div class="small" style="margin:2px 0 8px">Anything changed since <b>${esc((S.sites[p.siteId] || {}).name || 'your last site')}</b>?</div>
    <div class="row" style="gap:6px"><button type="button" class="btn go" data-flha="same" data-vid="${esc(v.id)}" style="flex:1 1 160px">No change: same FLHA</button>
    <button type="button" class="btn" data-flha="edit" data-vid="${esc(v.id)}" style="flex:1 1 160px">Something changed</button></div></div>`;
  return `<button type="button" class="btn primary full" data-flha="edit" data-vid="${esc(v.id)}" style="margin:8px 0">📋 Fill out FLHA (required)</button>`;
}
function flhaSave(v, f, sigImgs) {
  const tasks = flhaTasks(f);
  f = { ...f, tasks, task: tasks.join(' + '), rows: (f.rows || []).map(r => ({ h: String(r.h || '').trim(), c: String(r.c || '').trim(), s: r.s || '', l: r.l || '' })).filter(flhaRowOk),
    muster: String(f.muster || '').trim(), at: Date.now(), by: myId() };
  delete f.ppe;   // the old PPE checklist; PPE is one confirm tap now
  if (sigImgs && Object.keys(sigImgs).length) {
    // New signatures: keep any still-valid ones from where this FLHA's signatures were, add the new ones.
    const list = Object.entries(sigImgs).map(([id, x]) => ({ id, name: personName(id), img: x.img, at: x.at }));
    save(backend.set('sigs/' + v.id, { visitId: v.id, eventId: v.eventId, routeId: v.routeId, siteId: v.siteId, by: myId(), list, keep: f.sigFrom && f.sigFrom !== v.id ? f.sigFrom : null }));
    f.sigFrom = v.id;
  }
  f = JSON.parse(JSON.stringify(f));   // the live database refuses empty (undefined) fields
  save(backend.update('visits/' + v.id, { flha: f }));
  const last = lsGet(FLHA_LAST, {}) || {}; last[f.task] = { rows: f.rows, alone: f.alone, muster: f.muster, erp: f.erp }; lsSet(FLHA_LAST, last);
  v.flha = f; toast(flhaDone(f) ? '📋 FLHA saved and signed' : '📋 FLHA saved'); render();
}
function flhaSame(v) {
  const p = prevFlha(v); if (!p) return flhaForm(v);
  // A copy of the last site's FLHA, saved as this site's own FLHA (its own time, number and printout), keeping the signatures.
  const { tasks, task, alone, ppeOk, muster, erp, rows, signed, sigFrom } = p.flha;
  const f = { tasks: tasks || [task], task, alone: alone || 'No', ppeOk: ppeOk !== false, muster: muster || '', erp: erp || 'Yes', rows: rows || [], same: true, sameAs: p.siteId, signed: signed || [], sigFrom: sigFrom || null };
  if (!flhaSigned(f)) { flhaSave(v, f); return flhaForm(v); }      // someone new on the crew still has to sign
  flhaSave(v, f);
}
function flhaRowsFor(tasks) {
  const cfg = S.flha, last = lsGet(FLHA_LAST, {}) || {}, key = tasks.join(' + ');
  if (last[key]) return last[key].rows.map(r => ({ ...r }));
  const seen = new Set(), rows = [];
  for (const t of tasks) for (const r of ((last[t] && last[t].rows) || (cfg.defaults || {})[t] || [])) if (!seen.has(r.h)) { seen.add(r.h); rows.push({ ...r }); }
  return rows;
}
function flhaStart(tasks) {
  const cfg = S.flha, g = cfg.general || {}, all = lsGet(FLHA_LAST, {}) || {}, last = (tasks.length && (all[tasks.join(' + ')] || all[tasks[0]])) || Object.values(all)[0] || {};
  const rows = flhaRowsFor(tasks);
  while (rows.length < FLHA_MIN) rows.push({ h: '', c: '', s: '', l: '' });
  return { tasks, alone: last.alone || g.alone || '', ppeOk: false, muster: last.muster ?? g.muster ?? '', erp: last.erp || g.erp || '', rows, signed: [], sigFrom: null };
}
/* ---------- FLHA that isn't on a route (Safety → Fill out an FLHA) ----------
   For work outside a dispatched route: a one-off job, yard work, a site visit. Saved in flhas/{id} with its own signatures;
   the office sees them in Reports → FLHAs and they count on the COR stats. */
function soloFlha() {
  const sites = Object.values(S.sites || {}).filter(s => s.name && !s.archived).sort((a, b) => a.name.localeCompare(b.name));
  const ppl = S.people.filter(p => p.active !== false && p.pinUid).sort((a, b) => a.name.localeCompare(b.name));
  let crew = [myId()];
  let d = document.getElementById('flhaDlg');
  if (!d) { d = document.createElement('dialog'); d.id = 'flhaDlg'; d.innerHTML = '<div class="dh">FLHA</div><div class="db"></div><div class="df"></div>'; document.body.appendChild(d); }
  const paint = () => {
    d.querySelector('.db').innerHTML = `<p class="small muted" style="margin:6px 0">For work that isn’t on your route. On a route, do the FLHA at each site from My Route instead.</p>
      <label class="f" for="sfS">Where?</label><select id="sfS"><option value="">Pick a site…</option><option value="__yard">Shop / yard</option><option value="__other">Somewhere else (type it)</option>${sites.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select>
      <input id="sfO" placeholder="Address or description" hidden style="margin-top:6px">
      <label class="f">Who’s working with you?</label><div class="chips">${ppl.map(p => `<button type="button" class="chip ${crew.includes(p.id) ? 'on' : ''}" data-cw="${esc(p.id)}" ${p.id === myId() ? 'disabled' : ''}>${crew.includes(p.id) ? '✓ ' : ''}${esc(p.name)}</button>`).join('')}</div>`;
    const sel = d.querySelector('#sfS'), o = d.querySelector('#sfO'); sel.onchange = () => { o.hidden = sel.value !== '__other'; };
    d.querySelectorAll('[data-cw]').forEach(b => b.onclick = () => { const id = b.dataset.cw; const keep = [sel.value, o.value]; crew = crew.includes(id) ? crew.filter(x => x !== id) : [...crew, id]; paint(); d.querySelector('#sfS').value = keep[0]; d.querySelector('#sfO').value = keep[1]; d.querySelector('#sfO').hidden = keep[0] !== '__other'; });
  };
  d.querySelector('.dh').textContent = '📋 FLHA (not on a route)';
  d.querySelector('.df').innerHTML = '<button type="button" class="btn" id="sfX">Cancel</button><button type="button" class="btn go" id="sfN">Next: hazards ›</button>';
  paint(); if (!d.open) d.showModal();
  d.querySelector('#sfX').onclick = () => d.close();
  d.querySelector('#sfN').onclick = () => {
    const sv = d.querySelector('#sfS').value, other = d.querySelector('#sfO').value.trim(), site = S.sites[sv];
    if (!sv) return toast('Pick where you are', 'bad'); if (sv === '__other' && !other) return toast('Type where you are', 'bad');
    const where = sv === '__yard' ? 'Shop / yard' : sv === '__other' ? other : site.name, id = d._sfId || (d._sfId = backend.newId('flhas'));   // one FLHA per form
    flhaForm({ id }, { crew, where, onSave: (F, sigImgs) => {
      const sigs = Object.entries(sigImgs).map(([pid, x]) => ({ id: pid, name: personName(pid), img: x.img, at: x.at }));
      const doc = JSON.parse(JSON.stringify({ by: myId(), at: Date.now(), crew, where, siteId: site ? site.id : '', jobCode: (site && site.jobCode) || '', flha: { ...F, at: Date.now(), by: myId() }, sigs }));
      save(backend.set('flhas/' + id, doc));
      const last = lsGet(FLHA_LAST, {}) || {}; last[F.task] = { rows: F.rows, alone: F.alone, muster: F.muster, erp: F.erp }; lsSet(FLHA_LAST, last);
      toast('📋 FLHA saved and sent to the office');
    } });
  };
}
/* ---------- Field ticket entered by the crew (home → Field ticket) ----------
   For work that isn't on a route, or when the route screens aren't working: record what was done so it can still be billed.
   FLHA and photos are optional here (so a crew having app trouble isn't stuck). Saved as a finished visit with no route,
   marked crewTk and review: 'new' so the office checks it before billing. Prints like any field ticket. */
const CT_SVC = ['Snow plowing', 'Sidewalk snow clearing', 'Sanding / ice control', 'Ice melt application', 'Snow removal (haul away)', 'Site check & touch-up'];
const CT_WHY = ['Not on my route', 'Problem with the app', 'Extra work the client asked for'];
function crewTicket() {
  const sites = Object.values(S.sites || {}).filter(s => s.name && !s.archived).sort((a, b) => a.name.localeCompare(b.name));
  const ppl = S.people.filter(p => p.active !== false && p.pinUid).sort((a, b) => a.name.localeCompare(b.name));
  const loc = ms => { const d = new Date(ms - new Date(ms).getTimezoneOffset() * 6e4); return d.toISOString().slice(0, 16); };
  const F = { site: '', other: '', a: loc(Date.now() - 30 * 6e4), b: loc(Date.now()), svc: [], svcO: '', crew: [myId()], melt: '', note: '', why: '', whyO: '', phs: [] };
  let d = document.getElementById('ctDlg');
  if (!d) { d = document.createElement('dialog'); d.id = 'ctDlg'; d.innerHTML = '<div class="dh">🧾 Field ticket</div><div class="db"></div><div class="df"></div>'; document.body.appendChild(d); }
  const keep = () => { const v = id => (d.querySelector('#' + id) || {}).value; F.site = v('ctS') ?? F.site; F.other = v('ctO') ?? F.other; F.a = v('ctA') ?? F.a; F.b = v('ctB') ?? F.b; F.svcO = v('ctSo') ?? F.svcO; F.melt = v('ctM') ?? F.melt; F.note = v('ctN') ?? F.note; F.whyO = v('ctWo') ?? F.whyO; };
  const paint = () => {
    d.querySelector('.db').innerHTML = `<p class="small muted" style="margin:6px 0">For work that isn’t on your route, or if the route screens aren’t working. The office checks it before it’s billed.</p>
      <label class="f" for="ctS">Where?</label><select id="ctS"><option value="">Pick a site…</option><option value="__other" ${F.site === '__other' ? 'selected' : ''}>Somewhere else (type it)</option>${sites.map(s => `<option value="${esc(s.id)}" ${F.site === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
      <input id="ctO" placeholder="Site name and address" value="${esc(F.other)}" ${F.site === '__other' ? '' : 'hidden'} style="margin-top:6px">
      <div class="row" style="gap:8px"><label class="f grow">Started<input type="datetime-local" id="ctA" value="${F.a}"></label><label class="f grow">Finished<input type="datetime-local" id="ctB" value="${F.b}"></label></div>
      <label class="f">What did you do?</label><div class="chips">${CT_SVC.map(x => `<button type="button" class="chip" aria-pressed="${F.svc.includes(x)}" data-ctv="${esc(x)}">${F.svc.includes(x) ? '✓ ' : ''}${esc(x)}</button>`).join('')}</div>
      <input id="ctSo" placeholder="Something else (optional)" value="${esc(F.svcO)}" style="margin-top:6px">
      <label class="f">Who was with you?</label><div class="chips">${ppl.map(p => `<button type="button" class="chip" aria-pressed="${F.crew.includes(p.id)}" data-ctc="${esc(p.id)}" ${p.id === myId() ? 'disabled' : ''}>${F.crew.includes(p.id) ? '✓ ' : ''}${esc(p.name)}</button>`).join('')}</div>
      <div class="row" style="gap:8px"><label class="f" style="width:40%">Ice melt (bags)<input id="ctM" type="number" min="0" step="0.25" inputmode="decimal" placeholder="0" value="${esc(F.melt)}"></label><label class="f grow">Note for the ticket<input id="ctN" placeholder="Optional" value="${esc(F.note)}"></label></div>
      <label class="f">Why are you entering it here?</label><div class="chips">${CT_WHY.map(x => `<button type="button" class="chip" aria-pressed="${F.why === x}" data-ctw="${esc(x)}">${F.why === x ? '✓ ' : ''}${esc(x)}</button>`).join('')}</div>
      <input id="ctWo" placeholder="Or say why (optional)" value="${esc(F.whyO)}" style="margin-top:6px">
      <label class="f">Photos <span class="muted small">(optional, up to ${PHOTO_SLOTS.length})</span></label>
      <div class="row" style="gap:8px;flex-wrap:wrap;align-items:center">${F.phs.map((img, i) => `<span style="position:relative;display:inline-block"><img src="${img}" alt="Photo ${i + 1}" style="height:64px;border-radius:6px;display:block"><button type="button" class="btn sm" data-ctx="${i}" aria-label="Remove photo ${i + 1}" style="position:absolute;top:2px;right:2px;padding:0 6px">✕</button></span>`).join('')}
        ${F.phs.length < PHOTO_SLOTS.length ? `<label class="btn sm" style="cursor:pointer">📷 Add photo<input type="file" accept="image/*" capture="environment" id="ctP" hidden></label>` : ''}</div>`;
    const q = (k, fn) => d.querySelectorAll(`[data-${k}]`).forEach(b => b.onclick = () => { keep(); fn(b.dataset[k]); paint(); });
    q('ctv', x => { F.svc = F.svc.includes(x) ? F.svc.filter(y => y !== x) : [...F.svc, x]; });
    q('ctc', x => { F.crew = F.crew.includes(x) ? F.crew.filter(y => y !== x) : [...F.crew, x]; });
    q('ctw', x => { F.why = F.why === x ? '' : x; });
    q('ctx', i => { F.phs.splice(+i, 1); });
    d.querySelector('#ctS').onchange = e => { keep(); paint(); };
    const pf = d.querySelector('#ctP'); if (pf) pf.onchange = async () => { keep(); const file = pf.files && pf.files[0]; if (!file) return; const st = S.sites[F.site];
      try { F.phs.push(await shrinkPhoto(file, `${st ? st.name : F.other} · ${new Date().toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}`)); } catch (e) { toast(e.message || 'Couldn’t use that photo', 'bad'); } paint(); };
  };
  d.querySelector('.df').innerHTML = '<button type="button" class="btn" id="ctX">Cancel</button><button type="button" class="btn go" id="ctGo">Send to the office</button>';
  paint(); if (!d.open) d.showModal();
  d.querySelector('#ctX').onclick = () => d.close();
  d.querySelector('#ctGo').onclick = async () => {
    keep(); const a = new Date(F.a).getTime(), b = new Date(F.b).getTime(), site = S.sites[F.site], svcs = [...F.svc, ...(F.svcO.trim() ? [F.svcO.trim()] : [])], why = [F.why, F.whyO.trim()].filter(Boolean).join(': ');
    if (!F.site) return toast('Pick where you worked', 'bad'); if (F.site === '__other' && !F.other.trim()) return toast('Type the site name and address', 'bad');
    if (!a || !b || b <= a) return toast('Check the start and finish times', 'bad'); if (b > Date.now() + 5 * 6e4) return toast('The finish time is in the future', 'bad');
    if (!svcs.length) return toast('Pick what you did', 'bad'); if (!why) return toast('Say why you’re entering it here', 'bad');
    const go = d.querySelector('#ctGo'); go.disabled = true; go.textContent = 'Sending…';
    const geo = await Promise.race([getGeo(), new Promise(r => setTimeout(() => r(null), 6000))]).catch(() => null);
    const id = d._ctId || (d._ctId = backend.newId('visits')), m = +F.melt || 0, me = myId();   // same ticket if they tap Send again
    const v = JSON.parse(JSON.stringify({ eventId: null, routeId: null, siteId: site ? site.id : '', ...(site ? {} : { siteName: F.other.trim() }), n: 1, status: 'done', crew: F.crew, startMs: a, endMs: b, startBy: me, endBy: me,
      svc: svcs.join(' + '), melt: m ? { amt: m, unit: 'bags' } : null, tkNote: F.note.trim(), oneoff: true, crewTk: true, review: 'new', manual: { by: me, at: Date.now(), why, crew: true }, ...(geo ? { startGeo: geo } : {}) }));
    save(backend.set('visits/' + id, v));
    if (F.phs.length) { const base = { eventId: null, routeId: null, siteId: v.siteId, by: me }, flags = { ...base };
      F.phs.slice(0, PHOTO_SLOTS.length).forEach((img, i) => { const k = PHOTO_SLOTS[i][0]; flags[k] = Date.now(); save(backend.set(`photos/${id}~${k}`, { ...base, visitId: id, slot: k, img, at: Date.now() })); });
      save(backend.set('photoflags/' + id, flags)); }
    d.querySelector('.db').innerHTML = `<p style="font-size:1.1rem;margin:10px 0"><b>✓ Sent to the office.</b></p><p class="small">${esc(site ? site.name : F.other)} · ${esc(svcs.join(', '))}${F.phs.length ? ` · ${F.phs.length} photo${F.phs.length > 1 ? 's' : ''}` : ''}</p>
      <p class="small muted">${navigator.onLine ? '' : 'No signal right now: it sends on its own when you have signal again. '}If you didn’t do an FLHA for this job, you can still fill one out now.</p>`;
    d.querySelector('.df').innerHTML = '<button type="button" class="btn" id="ctF">📋 Fill out an FLHA</button><button type="button" class="btn go" id="ctD">Done</button>';
    d.querySelector('#ctD').onclick = () => d.close(); d.querySelector('#ctF').onclick = () => { d.close(); soloFlha(); };
  };
}
/* Finger signature: a full-width pad; returns a small PNG. */
function signPad(name) {
  return new Promise(done => {
    let d = document.getElementById('sigDlg');
    if (!d) { d = document.createElement('dialog'); d.id = 'sigDlg'; document.body.appendChild(d); }
    d.innerHTML = `<div class="dh">✍️ ${esc(name)}: sign with your finger</div><div class="db"><canvas id="sigC" width="640" height="240"></canvas>
      <div class="small muted" style="margin-top:6px">By signing, I confirm I took part in this hazard assessment.</div></div>
      <div class="df"><button type="button" class="btn" id="sigX">Cancel</button><button type="button" class="btn" id="sigClr">Clear</button><button type="button" class="btn go" id="sigOk" disabled>Done</button></div>`;
    const c = d.querySelector('#sigC'), x = c.getContext('2d'); let drawing = false, any = false, last = null;
    x.lineWidth = 4; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#10243a';
    const pt = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
    c.onpointerdown = e => { drawing = true; last = pt(e); c.setPointerCapture(e.pointerId); x.beginPath(); x.arc(last[0], last[1], 1.5, 0, 7); x.fill(); };
    c.onpointermove = e => { if (!drawing) return; const p = pt(e); x.beginPath(); x.moveTo(last[0], last[1]); x.lineTo(p[0], p[1]); x.stroke(); last = p; if (!any) { any = true; d.querySelector('#sigOk').disabled = false; } };
    c.onpointerup = c.onpointercancel = () => { drawing = false; };
    const end = v => { d.close(); done(v); };
    d.querySelector('#sigX').onclick = () => end(null);
    d.querySelector('#sigClr').onclick = () => { x.clearRect(0, 0, c.width, c.height); any = false; d.querySelector('#sigOk').disabled = true; };
    d.querySelector('#sigOk').onclick = () => {
      // crop to the ink and shrink, so each signature is a few KB
      const im = x.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
      for (let y = 0; y < c.height; y += 2) for (let xx = 0; xx < c.width; xx += 2) if (im[(y * c.width + xx) * 4 + 3] > 0) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const pad = 8; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(c.width, x1 + pad); y1 = Math.min(c.height, y1 + pad);
      const k = Math.min(1, 120 / Math.max(1, y1 - y0)), o = document.createElement('canvas'); o.width = Math.max(1, Math.round((x1 - x0) * k)); o.height = Math.max(1, Math.round((y1 - y0) * k));
      o.getContext('2d').drawImage(c, x0, y0, x1 - x0, y1 - y0, 0, 0, o.width, o.height);
      end({ img: o.toDataURL('image/png'), at: Date.now() });
    };
    d.showModal();
  });
}
// opt (an FLHA that isn't on a route): { crew: [ids], where, onSave(F, sigImgs) }
function flhaForm(v, opt = null) {
  const cfg = S.flha, r = opt ? null : S.routes.find(x => x.id === v.routeId), site = opt ? { name: opt.where } : S.sites[v.siteId] || {};
  const flhaCrew = () => opt ? opt.crew : flhaCrewRoute();
  // The night's first FLHA starts completely blank (nothing saved from other nights); after that, "Something changed"
  // starts from the last site's FLHA so only the changes need doing, and everyone signs again.
  const prevF = !opt && !v.flha && prevFlha(v);
  let F = v.flha ? JSON.parse(JSON.stringify(v.flha))
    : prevF ? { ...JSON.parse(JSON.stringify(prevF.flha)), signed: [], sigFrom: null, at: null }
    : { tasks: [], alone: '', ppeOk: false, muster: '', erp: '', rows: [], signed: [], sigFrom: null };
  F.tasks = flhaTasks(F); delete F.same; delete F.sameAs; if (F.ppeOk == null) F.ppeOk = !!v.flha;
  while (F.rows.length < FLHA_MIN) F.rows.push({ h: '', c: '', s: '', l: '' });
  const sigImgs = {}; let edited = true;   // never auto-fill hazards: crews pick them
  let d = document.getElementById('flhaDlg');
  if (!d) { d = document.createElement('dialog'); d.id = 'flhaDlg'; d.innerHTML = '<div class="dh">FLHA</div><div class="db"></div><div class="df"></div>'; document.body.appendChild(d); }
  const opts = (list, val, more) => { const l = [...list]; if (val && !l.includes(val)) l.push(val);
    return `<option value="">Pick…</option>${l.map(x => `<option ${x === val ? 'selected' : ''}>${esc(x)}</option>`).join('')}${more ? '<option value="__all">Show all controls…</option>' : ''}<option value="__other">Other (type my own)…</option>`; };
  const seg = (k, vals) => `<div class="seg">${vals.map(x => `<button type="button" class="${F[k] === x ? 'on' : ''}" data-seg="${k}" data-val="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;
  const usedElse = (i, k) => new Set(F.rows.filter((r, j) => j !== i).map(r => String(r[k] || '').trim().toLowerCase()).filter(Boolean));
  const notUsed = (i, k, list) => { const u = usedElse(i, k); return list.filter(x => !u.has(x.toLowerCase())); };
  const ctlList = (i, row) => { const all = notUsed(i, 'c', cfg.controls || []); if (row._allc) return [all, false]; const m = notUsed(i, 'c', flhaControlsFor(cfg, row.h)); return m.length ? [m, m.length < all.length] : [all, false]; };
  const pick = (i, k, list, label, more) => { const row = F.rows[i], own = row['_' + k];
    return `<label class="f">${label}</label>${own ? `<div class="row" style="gap:6px;flex-wrap:nowrap"><input data-ri="${i}" data-rk="${k}" value="${esc(row[k] || '')}" placeholder="Type it here" style="flex:1 1 auto;min-width:0"><button type="button" class="btn sm" data-list="${i}" data-lk="${k}">List</button></div>`
      : `<select data-ri="${i}" data-rk="${k}">${opts(list, row[k], more)}</select>`}`; };
  const dupMsg = (i, row) => { const out = [];
    for (const [k, n] of [['h', 'hazard'], ['c', 'control']]) if (row[k] && usedElse(i, k).has(String(row[k]).trim().toLowerCase())) out.push(`This ${n} is already used above: pick a different one`);
    return out.length ? `<div class="small" style="color:var(--bad,#b42318);font-weight:700;margin-top:4px">${out.join('<br>')}</div>` : ''; };
  const isSigned = id => !!sigImgs[id] || (F.signed || []).includes(id);
  const ready = () => flhaOk({ ...F, task: F.tasks.join(' + ') }) && flhaCrew().every(isSigned);
  const why = () => !F.tasks.length ? 'Tap your task(s)' : !F.ppeOk ? 'Confirm PPE' : flhaDup(F.rows) ? `Each ${flhaDup(F.rows)} only once` : !flhaOk({ ...F, task: F.tasks.join(' + ') }) ? 'Fill in everything above' : !flhaCrew().every(isSigned) ? 'Everyone signs' : '';
  const body = () => {
    const okN = F.rows.filter(flhaRowOk).length, allTasks = [...new Set([...(cfg.tasks || []), ...F.tasks])];
    return `<div class="small muted" style="margin:6px 0 10px"><b>${esc(site.name || '')}</b>${site.jobCode ? ' · Job ' + esc(site.jobCode) : ''} · ${esc(r ? r.label : opt ? 'Not on a route' : '')} · ${esc(new Date().toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))}</div>
      <label class="f">What are you doing here? <span class="muted small">(required: tap all that apply)</span></label>
      <div class="chips">${allTasks.map(t => `<button type="button" class="chip ${F.tasks.includes(t) ? 'on' : ''}" data-task="${esc(t)}">${F.tasks.includes(t) ? '✓ ' : ''}${esc(t)}</button>`).join('')}</div>
      <h3 style="margin:14px 0 4px">General</h3>
      <label class="f">Is anyone working alone?</label>${seg('alone', ['No', 'Yes'])}
      <label class="f">PPE</label><div class="small" style="margin-bottom:6px">${(cfg.ppe || []).map(esc).join(' · ')}</div>
      <button type="button" class="btn full ${F.ppeOk ? 'go' : ''}" id="fPpe">${F.ppeOk ? '✓ PPE confirmed' : 'Tap to confirm PPE'}</button>
      <label class="f">Muster point</label><input id="fMuster" value="${esc(F.muster || '')}" placeholder="e.g. Truck, front entrance">
      <label class="f">Emergency response plan discussed?</label>${seg('erp', ['Yes', 'No'])}
      <h3 style="margin:14px 0 4px">Hazards <span class="small muted">(at least ${FLHA_MIN})</span></h3>
      ${F.rows.map((row, i) => `<div class="hz ${flhaRowOk(row) ? 'ok' : ''}"><div class="row" style="justify-content:space-between"><b>Hazard ${i + 1}</b>${F.rows.length > FLHA_MIN ? `<button type="button" class="link" data-rm="${i}">Remove</button>` : ''}</div>
        ${pick(i, 'h', notUsed(i, 'h', cfg.hazards || []), 'Hazard')}${!row.h && !row['_c'] ? '<label class="f">Control</label><select disabled><option>Pick the hazard first</option></select>' : pick(i, 'c', ...((i, row) => { const [l, m] = ctlList(i, row); return [l, 'Control', m]; })(i, row))}
        ${dupMsg(i, row)}
        <div class="two"><div><label class="f">Severity</label><select data-ri="${i}" data-rk="s"><option value="">Pick…</option>${(cfg.sev || []).map(x => `<option ${x === row.s ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
          <div><label class="f">Likelihood</label><select data-ri="${i}" data-rk="l"><option value="">Pick…</option>${(cfg.like || []).map(x => `<option ${x === row.l ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div></div>
        ${flhaRowOk(row) ? `<div class="small muted">Rating ${esc(flhaRating(row))}</div>` : ''}</div>`).join('')}
      <button type="button" class="btn" id="fAdd" style="margin-top:6px">+ Add a hazard</button>
      <p class="small ${okN >= FLHA_MIN ? 'muted' : ''}" style="margin-top:10px">${okN >= FLHA_MIN ? `✓ ${okN} hazards filled in` : `${okN} of ${FLHA_MIN} hazards filled in`}</p>
      <h3 style="margin:14px 0 4px">Signatures <span class="small muted">(everyone on the crew)</span></h3>
      ${flhaCrew().map(id => `<div class="sigrow ${isSigned(id) ? 'ok' : ''}"><span>${esc(personName(id))}</span>${sigImgs[id] ? `<img src="${sigImgs[id].img}" alt="signature">` : isSigned(id) ? '<span class="small">✓ signed</span>' : ''}
        <button type="button" class="btn sm ${isSigned(id) ? '' : 'primary'}" data-sign="${esc(id)}">${isSigned(id) ? 'Sign again' : '✍️ Sign'}</button></div>`).join('')}`;
  };
  const upd = () => { const sb = d.querySelector('#fSave'), w = why(); if (sb) { sb.disabled = !!w; sb.textContent = w || 'Save FLHA'; } };
  const paint = () => { const db = d.querySelector('.db'), y = db.scrollTop; db.innerHTML = body(); db.scrollTop = y; wire(); upd(); };
  const reseed = () => { if (edited) return; const rows = flhaRowsFor(F.tasks); while (rows.length < FLHA_MIN) rows.push({ h: '', c: '', s: '', l: '' }); F.rows = rows; };
  const wire = () => {
    const q = sel => d.querySelectorAll(sel);
    q('[data-task]').forEach(b => b.onclick = () => { const t = b.dataset.task; F.tasks = F.tasks.includes(t) ? F.tasks.filter(x => x !== t) : [...F.tasks, t]; reseed(); paint(); });
    q('[data-seg]').forEach(b => b.onclick = () => { F[b.dataset.seg] = b.dataset.val; paint(); });
    d.querySelector('#fPpe').onclick = () => { F.ppeOk = !F.ppeOk; paint(); };
    d.querySelector('#fMuster').oninput = e => { F.muster = e.target.value; upd(); };
    q('select[data-ri]').forEach(el => el.onchange = () => { edited = true; const row = F.rows[+el.dataset.ri], k = el.dataset.rk;
      if (el.value === '__all') { row._allc = true; row.c = ''; }
      else if (el.value === '__other') { row['_' + k] = true; row[k] = ''; } else row[k] = el.value;
      // New hazard: its own controls list; a control that doesn't go with it is cleared.
      if (k === 'h' && el.value !== '__other') { delete row._allc; if (row.c && !row._c && !flhaControlsFor(cfg, row.h).includes(row.c)) row.c = ''; }
      // Severity and likelihood fill in from the hazard + control (the crew can still change them).
      if ((k === 'h' || k === 'c') && row.h && !row._h) { const rt = row.c && !row._c ? flhaRate(cfg, row.h, row.c) : { s: (cfg.hs || {})[row.h] || '', l: '' }; row.s = rt.s; row.l = rt.l; }
      paint(); });
    q('input[data-ri]').forEach(el => { el.oninput = () => { edited = true; F.rows[+el.dataset.ri][el.dataset.rk] = el.value; upd(); }; el.onblur = () => paint(); });
    q('[data-list]').forEach(b => b.onclick = () => { const row = F.rows[+b.dataset.list]; delete row['_' + b.dataset.lk]; row[b.dataset.lk] = ''; if (b.dataset.lk === 'h') { row.c = ''; delete row._c; delete row._allc; } paint(); });
    q('[data-rm]').forEach(b => b.onclick = () => { edited = true; F.rows.splice(+b.dataset.rm, 1); paint(); });
    q('[data-sign]').forEach(b => b.onclick = async () => { const id = b.dataset.sign; const got = await signPad(personName(id)); if (got) sigImgs[id] = got; paint(); });
    d.querySelector('#fAdd').onclick = () => { edited = true; F.rows.push({ h: '', c: '', s: '', l: '' }); paint(); setTimeout(() => { const db = d.querySelector('.db'); db.scrollTop = db.scrollHeight; }, 50); };
  };
  d.querySelector('.dh').textContent = '📋 FLHA: ' + (site.name || '');
  d.querySelector('.df').innerHTML = '<button type="button" class="btn" id="fCancel">Cancel</button><button type="button" class="btn go" id="fSave">Save FLHA</button>';
  d.querySelector('#fCancel').onclick = () => d.close();
  d.querySelector('#fSave').onclick = () => { if (why()) return toast(why(), 'bad'); d.close();
    const signed = [...new Set([...(F.signed || []).filter(id => flhaCrew().includes(id) || !sigImgs[id]), ...Object.keys(sigImgs)])];
    const out = { ...F, task: F.tasks.join(' + '), signed, rows: F.rows.map(({ h, c, s, l }) => ({ h, c, s, l })) };
    if (opt) return opt.onSave(out, sigImgs);
    flhaSave(v, out, sigImgs); };
  d.querySelector('.db').scrollTop = 0;
  paint(); if (!d.open) d.showModal();
}
/* ---------- Before / after photos ----------
   The picture itself is in photos/{visitId}~{slot}; photoflags/{visitId} just says which ones exist, so phones don't
   download every picture. Pictures taken on this phone are kept in memory for the thumbnails. */
let flagUnsub = null;
const photoMem = {}, photoBusy = {};
const photoCount = v => PHOTO_SLOTS.filter(([k]) => photoMem[v.id + '~' + k] || ((S.pflags || {})[v.id] || {})[k]).length;
// Ice melt typed in on site is kept on the phone until Complete, so a screen refresh doesn't lose it.
const MELT = 'dr-melt';
const meltDraft = vid => (lsGet(MELT, {}) || {})[vid] || { unit: 'bags' };
function setMelt(vid, patch) { const all = lsGet(MELT, {}) || {}; all[vid] = { ...(all[vid] || {}), ...patch }; lsSet(MELT, all); }
// Ice melt in bags, by hand or spreader: ¼, ½, ¾, full bag, then more in ¼ steps.
const qtr = n => { const w = Math.floor(n + 1e-9), f = Math.round((n - w) * 4); return (w ? String(w) : '') + ['', '¼', '½', '¾'][f] || '0'; };
const meltAmt = (amt, unit) => unit === 'bins' ? `${qtr(amt)} bin${amt > 1 ? 's' : ''} (${qtr(amt * 3)} bag${amt * 3 > 1 ? 's' : ''})` : `${qtr(amt)} bag${amt > 1 ? 's' : ''}`;
function meltHTML(vid) {
  const md = meltDraft(vid), amt = md.unit === 'bags' && md.amt != null ? +md.amt : null;
  return `<div class="meltrib"><span>🧂 Ice melt</span>${amt ? `<b>${esc(meltAmt(amt, 'bags'))} used</b>` : '<em>none yet</em>'}</div>
    <label>Ice melt applied</label>
    <div class="mq">${[[0.25, '¼'], [0.5, '½'], [0.75, '¾'], [1, 'Full']].map(([v, l]) => `<button type="button" data-mv="${v}" class="${amt === v ? 'on' : ''}">${l} bag</button>`).join('')}</div>
    <div class="mstep"><button type="button" data-ms="-0.25" ${amt ? '' : 'disabled'}>− ¼</button><b>${amt ? esc(meltAmt(amt, 'bags')) : 'More than a bag? Tap + ¼'}</b><button type="button" data-ms="0.25">+ ¼</button></div>
    ${amt ? '<button type="button" class="link small" data-mclr>Clear (no ice melt)</button>' : ''}`;
}
// Roof slide cleanup: snow that slid off the building's roof onto the sidewalk or lot. Billed hourly on top of the contract,
// so the crew says roughly how long it took (kept on the phone until Complete, like ice melt).
const rsMin = vid => +((lsGet(MELT, {}) || {})[vid] || {}).rs || 0;
function rsHTML(vid) {
  const m = rsMin(vid), hm = n => n >= 60 ? `${Math.floor(n / 60)} h${n % 60 ? ' ' + (n % 60) + ' min' : ''}` : n + ' min';
  return `<div class="meltrib"><span>🏠 Roof slide cleanup</span>${m ? `<b>${esc(hm(m))}</b>` : '<em>none</em>'}</div>
    <div class="small" style="margin-bottom:6px">Snow that slid off the roof onto the sidewalk or lot? It's billed hourly as an extra. Pick about how long it took, and take a photo of it.</div>
    <div class="mq">${[15, 30, 45, 60].map(v => `<button type="button" data-rv="${v}" class="${m === v ? 'on' : ''}">${v === 60 ? '1 hr' : v + ' min'}</button>`).join('')}</div>
    <div class="mstep"><button type="button" data-rs="-15" ${m ? '' : 'disabled'}>− 15</button><b>${m ? esc(hm(m)) : 'Longer? Tap + 15'}</b><button type="button" data-rs="15">+ 15</button></div>
    ${m ? '<button type="button" class="link small" data-rclr>Clear (no roof slide)</button>' : ''}`;
}
function wireRs(box) {
  const vid = box.dataset.rsbox, redraw = () => { box.innerHTML = rsHTML(vid); wireRs(box); };
  $$('[data-rv]', box).forEach(b => b.onclick = () => { setMelt(vid, { rs: +b.dataset.rv }); redraw(); });
  $$('[data-rs]', box).forEach(b => b.onclick = () => { setMelt(vid, { rs: Math.max(0, Math.min(600, rsMin(vid) + +b.dataset.rs)) || null }); redraw(); });
  const c = $('[data-rclr]', box); if (c) c.onclick = () => { setMelt(vid, { rs: null }); redraw(); };
}
function wireMelt(box) {
  const vid = box.dataset.meltbox, md = () => meltDraft(vid), redraw = () => { box.innerHTML = meltHTML(vid); wireMelt(box); };
  const cur = () => md().unit === 'bags' && md().amt != null ? +md().amt : 0;
  $$('[data-mv]', box).forEach(b => b.onclick = () => { setMelt(vid, { unit: 'bags', amt: +b.dataset.mv }); redraw(); });
  $$('[data-ms]', box).forEach(b => b.onclick = () => { const n = Math.max(0, Math.round((cur() + +b.dataset.ms) * 4) / 4); setMelt(vid, { unit: 'bags', amt: n || null }); redraw(); });
  const c = $('[data-mclr]', box); if (c) c.onclick = () => { setMelt(vid, { amt: null }); redraw(); };
}
// Before a site is completed the crew must say how much ice melt went down: 0 (none) up to 100 bags.
function askMelt(vid) {
  return new Promise(res => {
    const d = document.createElement('dialog'); d.className = 'meltask';
    d.innerHTML = `<div class="db"><h3 style="margin:0 0 4px">🧂 How much ice melt did you use?</h3>
      <p class="small muted" style="margin:0 0 10px">Enter 0 if you didn’t use any. You can’t finish the site without it.</p>
      <button type="button" class="btn full" data-none style="margin-bottom:10px">0 – No ice melt used</button>
      <div class="mq">${[[0.25, '¼'], [0.5, '½'], [0.75, '¾'], [1, '1'], [2, '2'], [3, '3']].map(([v, l]) => `<button type="button" data-q="${v}">${l} bag${v > 1 ? 's' : ''}</button>`).join('')}</div>
      <label class="f" style="margin-top:10px">Or type the bags (0 to 100)<input id="maN" type="number" min="0" max="100" step="0.25" inputmode="decimal" placeholder="e.g. 4.5"></label>
      <div class="row" style="gap:8px;margin-top:12px"><button type="button" class="btn grow" data-x>Back</button><button type="button" class="btn go grow" data-ok>Save &amp; finish</button></div></div>`;
    document.body.appendChild(d); d.showModal();
    let done = false; const end = ok => { if (done) return; done = true; d.close(); d.remove(); res(ok); };
    const put = n => { setMelt(vid, { unit: 'bags', amt: n }); end(true); };
    d.querySelector('[data-none]').onclick = () => put(0);
    d.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { d.querySelector('#maN').value = b.dataset.q; d.querySelectorAll('[data-q]').forEach(x => x.classList.toggle('on', x === b)); });
    d.querySelector('[data-ok]').onclick = () => {
      const raw = d.querySelector('#maN').value.trim(), n = Math.round(+raw * 4) / 4;
      if (raw === '' || !isFinite(n) || n < 0 || n > 100) { toast('Enter a number of bags from 0 to 100', 'bad'); d.querySelector('#maN').focus(); return; }
      put(n);
    };
    d.querySelector('[data-x]').onclick = () => end(false);
    d.addEventListener('cancel', e => { e.preventDefault(); end(false); });
  });
}
function photosHTML(v, edit) {
  const f = (S.pflags || {})[v.id] || {};
  return `<div class="photos">${PHOTO_SLOTS.map(([k, t]) => { const key = v.id + '~' + k, img = photoMem[key], has = !!(f[k] || img), busy = photoBusy[key];
    const inner = busy ? '<span class="phi">⏳</span><span class="pht">Saving…</span>'
      : img ? `<img src="${img}" alt="${t} photo"><span class="pht">✓ Photo${edit ? ' · retake' : ''}</span>`
      : has ? `<span class="phi">✓</span><span class="pht">Photo saved${edit ? ' · retake' : ''}</span>`
      : `<span class="phi">📷</span><span class="pht">Add photo</span><span class="small" style="opacity:.75">${PHOTO_SLOTS.findIndex(x => x[0] === k) < PHOTO_MIN ? 'needed' : 'optional'}</span>`;
    return edit ? `<label class="ph ${has ? 'got' : ''}">${inner}<input type="file" accept="image/*" capture="environment" data-photo="${esc(v.id)}" data-slot="${k}" hidden></label>`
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
    if (sig !== recentSig) { recentSig = sig; if (S.route && (S.route.plan === 'checks' || svcKinds(S.route).length)) render(); }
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

const myId = () => (peek && peek.as) || (S.ident && S.ident.personId);
const personName = id => (S.people.find(p => p.id === id) || {}).name || 'Someone';
// Office's crew for this event (falls back to the route's usual crew) and the crew start time the office set.
// Office "Send to help": a crew sent over to another route keeps its own people and works it from the bottom up (ev.mods[route].help).
const helpsOf = (ev, r) => ((ev && ev.mods && ev.mods[r.id]) || {}).help || [];
// Crews don't move themselves: a phone can work a route only if the office put this person on it tonight, or sent them to help it.
const mayWork = (ev, r) => !!(ev && r) && (crewOf(ev, r).includes(myId()) || helpsOf(ev, r).some(h => (h.crew || []).includes(myId())));
const routeOfPerson = (pid, notR) => { for (const ev of S.active) for (const x of evRoutes(ev)) if (x.id !== (notR && notR.id) && (crewOf(ev, x).includes(pid) || helpsOf(ev, x).some(h => (h.crew || []).includes(pid)))) return x; return null; };
const myHelps = () => S.active.flatMap(ev => evRoutes(ev).flatMap(r => helpsOf(ev, r).filter(h => (h.crew || []).includes(myId())).map(h => ({ ev, r, h }))));
const goHelp = ({ ev, r, h }) => { lsSet(PICK, { eventId: ev.id, routeId: r.id }); lsSet(HOME, null); lsSet('dr-crew-' + ev.id + '-' + r.id, h.crew); lsSet('dr-lastcrew', h.crew); lsSet(`bu:${ev.id}:${r.id}`, true); lsSet('dr-helpseen', Math.max(h.at || 0, lsGet('dr-helpseen', 0))); view = 'route'; render(); };
function helpNotice() {
  const seen = lsGet('dr-helpseen', 0), n = myHelps().filter(x => (x.h.at || 0) > seen).sort((a, b) => b.h.at - a.h.at)[0];
  if (!n || $('#helpDlg')) return;
  try { navigator.vibrate && navigator.vibrate([300, 150, 300]); } catch (e) {}
  const d = document.createElement('dialog'); d.className = 'podlg'; d.id = 'helpDlg';
  d.innerHTML = `<div class="dh">🤝 You’ve been sent to help</div><div class="db"><p style="font-size:1.1rem">Go help <b>${esc(n.r.label)}</b>${n.h.byName ? ` (from ${esc(n.h.byName)})` : ''}.</p>
    <p><b>Work from the bottom of the list up.</b> The crew already there is working from the top, and you’ll meet in the middle.</p><p class="small muted">Your crew: ${esc(n.h.crew.map(id => personName(id).split(' ')[0]).join(', '))}</p></div>
    <div class="df"><button class="btn" type="button" data-later>Later</button><button class="btn primary" type="button" data-go>Go to ${esc(n.r.label)}</button></div>`;
  document.body.appendChild(d); d.showModal(); d.addEventListener('close', () => d.remove());
  d.querySelector('[data-later]').onclick = () => { lsSet('dr-helpseen', n.h.at || Date.now()); d.close(); };
  d.querySelector('[data-go]').onclick = () => { d.close(); goHelp(n); };
}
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
// A site map: the copy saved on the phone if there is one (works with no signal), else the server, giving up after 15 s.
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]);
async function getMapDoc(path) { const c = backend.getCached ? await backend.getCached(path).catch(() => null) : null; return c || withTimeout(backend.get(path), 15000); }
// While there's signal, quietly fetch the maps for the next couple of stops so they open without signal on site.
const smapAhead = new Set();
function prefetchMaps(siteIds) {
  if (navigator.onLine === false) return;
  for (const id of siteIds) { const st = S.sites[id]; if (!st || !st.mapAt || smapAhead.has(id + st.mapAt) || (smapCache[id] && smapCache[id].at === st.mapAt)) continue;
    smapAhead.add(id + st.mapAt);
    withTimeout(loadSiteMaps(p => backend.get(p), st), 30000).then(list => { smapCache[id] = { at: st.mapAt, list }; }).catch(() => smapAhead.delete(id + st.mapAt)); }
}
function wireSiteMaps() {
  $$('[data-smap]').forEach(b => b.onclick = () => { const id = b.dataset.smap, st = S.sites[id] || {};
    mapViewer(st.name || 'Site map', async () => { const c = smapCache[id]; if (!c || c.at !== st.mapAt) smapCache[id] = { at: st.mapAt, list: await loadSiteMaps(getMapDoc, st) }; return smapCache[id].list; }); });
  $$('[data-smapfile]').forEach(b => b.onclick = () => { const st = S.sites[b.dataset.smapfile] || {};
    mapViewer(st.name || 'Site map', async () => 'maps/' + encodeURIComponent(st.mapFile)); });
}
// a route the office closed on its own (the rest of the event keeps going) drops off the crews' list
const evRoutes = ev => !ev ? [] : S.routes.filter(r => !r.archived && !r.hidden && !(ev.closedR && ev.closedR[r.id]) && (ev.routes ? ev.routes.includes(r.id) : [ev.plowPlan || 'plow', 'sidewalk', 'day'].includes(r.plan)));

/* ---------- Screens ---------- */
// POs and equipment buttons only for people whose group has them, and only once the module is turned on for staff (Owner always).
const safetyOn = () => { const me = S.people.find(p => p.id === myId()); return !!S.user && canUse(S.gmeta, groupsCfg(S.gmeta), me, 'sforms'); };
const CAN = { po: false, shop: false, eq: false, sf: false };
function routeInfo() { const pick = lsGet(PICK, null) || {}, ev = S.active.find(e => e.id === pick.eventId), r = ev ? evRoutes(ev).find(x => x.id === pick.routeId) : null; return { running: !!S.active.length, picked: !!r, label: r ? r.label : '' }; }
/* 🔍 Quality checks (supervisors with the Quality checks switch): shadow any route or quick job that's out or just ended,
   drive to each site and rate the work. Saved on its own (qchecks), never on the visit: no billing, field ticket, FLHA or time clock. Crews don't see it. */
const QC_MISS = ['Walks', 'Handicap stalls', 'Ramps / crossings', 'Stairs & doors', 'Ice melt', 'Snow piles', 'Garbage / recycling areas', 'Parking stalls / slopes'];
const QC_R = { good: ['✓ Good', '#1e7b45'], touch: ['⚠ Touch-up needed', '#b45309'], redo: ['✗ Redo', '#b42318'] };
const meReal = () => S.ident && S.ident.personId;
const qcOk = () => !!(((S.people || []).find(p => p.id === meReal()) || {}).extra || {}).qc;
let QCV = null;   // { eventId, routeId, ev, r, visits, checks }
async function qcPick() {
  let recent = []; try { recent = (await backend.list('events')).filter(e => e.active !== true && (e.endMs || e.startMs || 0) > Date.now() - 2 * 864e5); } catch (e) {}
  const evs = [...S.active, ...recent.filter(e => !S.active.some(a => a.id === e.id))];
  if (!evs.length) return toast('Nothing out or just finished to check');
  let d = document.getElementById('qcDlg'); if (!d) { d = document.createElement('dialog'); d.id = 'qcDlg'; d.className = 'cbdlg'; document.body.appendChild(d); }
  const rOf = (ev, id) => S.routes.find(x => x.id === id);
  d.innerHTML = `<div class="dh">🔍 Quality checks</div><div class="db"><p class="small muted" style="margin-top:0">Pick a route to follow and check. Just for us: crews don’t see it, and it’s not billed.</p>
    ${evs.map(ev => { const rs = (ev.routes || []).map(id => rOf(ev, id)).filter(Boolean); return rs.length ? `<h3 style="margin:10px 0 4px">${esc(ev.name || 'Snow event')}${ev.active === true ? '' : ' <span class="small muted">(ended)</span>'}</h3><div class="pick">${rs.map(r => { const c = ((S.signon || {})[r.id] || []).length ? S.signon[r.id] : crewOf(ev, r);
      return `<button type="button" data-qcp="${esc(ev.id)}|${esc(r.id)}" style="--c:${esc(r.color || '#1d5fa8')}"><b>${esc(r.label)}</b><small>${c.length ? esc(c.map(id => personName(id).split(' ')[0]).join(', ')) : 'No crew'}</small></button>`; }).join('')}</div>` : ''; }).join('')}</div>
    <div class="df"><button class="btn" type="button" id="qcClose">Close</button></div>`;
  d.querySelector('#qcClose').onclick = () => d.close();
  d.querySelectorAll('[data-qcp]').forEach(b => b.onclick = async () => { const [eid, rid] = b.dataset.qcp.split('|'), ev = evs.find(e => e.id === eid), r = rOf(ev, rid); d.close(); closeHomePanel(); QCV = { eventId: eid, routeId: rid, ev, r, visits: [], checks: [] }; view = 'qc'; await qcLoad(); });
  if (!d.open) d.showModal();
}
async function qcLoad() {
  if (!QCV) return; try { QCV.visits = await backend.list('visits', [['eventId', '==', QCV.eventId]]); QCV.checks = await backend.list('qchecks', [['eventId', '==', QCV.eventId]]); } catch (e) { toast(errText(e), 'bad'); }
  qcShow();
}
function qcShow() {
  const { ev, r } = QCV, stops = evStops(ev, r, S.sites).filter(s => !s.skip || QCV.visits.some(v => v.siteId === s.siteId && v.routeId === r.id));
  $('#homeBtn').hidden = false;
  app.innerHTML = `<div class="banner peekbar" style="position:sticky;top:0;z-index:5;display:flex;gap:8px;align-items:center;justify-content:space-between;margin:6px 0;background:#eef3ef">
      <div>🔍 <b>Quality checks: ${esc(r.label)}</b><div class="small">${esc(ev.name || '')} · just for us, crews don’t see this</div></div><div style="display:flex;gap:6px"><button class="btn sm" type="button" id="qcRef">⟳</button><button class="btn sm primary" type="button" id="qcX">Done</button></div></div>
    <ol class="stops">${stops.map((s, i) => { const site = s.site || S.sites[s.siteId] || {}, vs = QCV.visits.filter(v => v.routeId === r.id && v.siteId === s.siteId && v.status !== 'cancelled'), dn = vs.filter(v => v.status === 'done');
      const ck = QCV.checks.filter(c => c.siteId === s.siteId && c.routeId === r.id).sort((a, b) => b.at - a.at)[0];
      return `<li class="stop ${dn.length ? 'done' : ''}" data-site="${esc(s.siteId)}"><span class="num">${i + 1}</span><div class="body"><div class="nm">${esc(site.name || s.siteId)}</div><div class="owner">${esc((site.addresses || [])[0] || site.address || '')}</div>
        <div class="small" style="margin:3px 0">${dn.length ? dn.map(v => `✓ Done ${t12(v.endMs)} by ${esc((v.crew || [v.startBy]).map(id => personName(id).split(' ')[0]).join(', '))} · ${dur((v.endMs || 0) - (v.startMs || 0))} on site${v.melt && +v.melt.amt ? ' · ice melt ' + esc(v.melt.amt + ' ' + (v.melt.unit || '')) : ''}`).join('<br>') : vs.some(v => v.status === 'open') ? '● Crew on site now' : '<span class="muted">Not done yet</span>'}</div>
        ${ck ? `<div class="small" style="margin:3px 0;color:${QC_R[ck.rating][1]}"><b>${QC_R[ck.rating][0]}</b> · checked ${t12(ck.at)} by ${esc(personName(ck.by).split(' ')[0])}${(ck.miss || []).length ? ' · missed: ' + esc(ck.miss.join(', ')) : ''}${ck.note ? ' · “' + esc(ck.note) + '”' : ''}</div>` : ''}
        <div class="acts" style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn" target="_blank" rel="noopener" href="${esc(driveLink(site))}">🧭 Directions</a><button class="btn ${ck ? '' : 'go'}" type="button" data-qck="${esc(s.siteId)}">🔍 ${ck ? 'Check again' : 'Check this site'}</button></div></div></li>`; }).join('')}</ol>`;
  $('#qcX').onclick = () => { QCV = null; view = 'home'; window.scrollTo(0, 0); render(); };
  $('#qcRef').onclick = () => qcLoad();
  $$('[data-qck]').forEach(b => b.onclick = () => qcForm(b.dataset.qck));
}
function qcForm(siteId) {
  const site = S.sites[siteId] || {}, { ev, r } = QCV, vs = QCV.visits.filter(v => v.routeId === r.id && v.siteId === siteId && v.status === 'done').sort((a, b) => b.endMs - a.endMs);
  let d = document.getElementById('qcF'); if (!d) { d = document.createElement('dialog'); d.id = 'qcF'; d.className = 'cbdlg'; document.body.appendChild(d); }
  let img = null;
  d.innerHTML = `<div class="dh">🔍 ${esc(site.name || '')}</div><div class="db">
    <label class="f">How does it look?</label><div class="checks">${Object.entries(QC_R).map(([k, [l, c]]) => `<label style="color:${c};font-weight:700"><input type="radio" name="qcR" value="${k}"> ${l}</label>`).join('')}</div>
    <div id="qcMiss" hidden><label class="f">What was missed?</label><div class="checks">${QC_MISS.map(m => `<label><input type="checkbox" value="${esc(m)}"> ${esc(m)}</label>`).join('')}</div></div>
    <label class="f" for="qcN">Note <span class="muted small">(optional)</span></label><textarea id="qcN" rows="2" placeholder="e.g. north walk not scraped, no melt on the ramp"></textarea>
    <label class="btn" style="margin-top:8px;display:inline-block">📷 Add a photo<input type="file" accept="image/*" capture="environment" id="qcP" hidden></label> <span class="small" id="qcPs"></span></div>
    <div class="df"><button class="btn" type="button" id="qcC">Cancel</button><button class="btn primary" type="button" id="qcS">Save check</button></div>`;
  const rad = () => (d.querySelector('input[name=qcR]:checked') || {}).value;
  d.querySelectorAll('input[name=qcR]').forEach(x => x.onchange = () => { d.querySelector('#qcMiss').hidden = rad() === 'good'; });
  d.querySelector('#qcP').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { img = await shrinkPhoto(f, `${site.name || ''} · quality check`); d.querySelector('#qcPs').textContent = '✓ photo added'; } catch (er) { toast(errText(er), 'bad'); } };
  d.querySelector('#qcC').onclick = () => d.close();
  d.querySelector('#qcS').onclick = async () => { const rating = rad(); if (!rating) return toast('Pick Good, Touch-up or Redo', 'bad');
    const id = backend.newId('qchecks'), at = Date.now(), v = vs[0];
    const doc = { eventId: ev.id, routeId: r.id, siteId, rating, miss: rating === 'good' ? [] : [...d.querySelectorAll('#qcMiss input:checked')].map(x => x.value), note: d.querySelector('#qcN').value.trim(), by: meReal(), at, photo: !!img,
      visitId: v ? v.id : null, crew: v ? (v.crew || [v.startBy]) : [], doneAt: v ? v.endMs : null, routeLabel: r.label, eventName: ev.name || '' };
    try { if (img) await backend.set('qcimg/' + id, { img, at }); await backend.set('qchecks/' + id, doc); QCV.checks.push({ id, ...doc }); d.close(); toast('Check saved'); qcShow(); } catch (er) { toast(errText(er), 'bad'); } };
  d.showModal();
}
function peekBar() {
  const r = S.route; if (!r) return;
  app.insertAdjacentHTML('afterbegin', `<div class="banner warn peekbar" style="position:sticky;top:0;z-index:5;display:flex;gap:8px;align-items:center;justify-content:space-between;margin:6px 0">
    <div>👀 <b>Crew view: ${esc(r.label)}</b><div class="small">What ${peek.as ? esc(personName(peek.as)) + '’s' : 'the crew’s'} phone shows. View only: nothing can be changed here.</div></div><button class="btn sm primary" type="button" id="peekX">Exit</button></div>`);
  // Everything that would change something is switched off; maps, directions and site maps still open.
  $$('#app button, #app input, #app select, #app textarea').forEach(b => { if (!b.closest('.peekbar') && !b.matches('[data-smv], .mapbox *')) b.disabled = true; });
  $$('#app [data-tick]').forEach(x => { x.removeAttribute('data-tick'); x.style.pointerEvents = 'none'; });
  $('#peekX').onclick = () => { peek = null; view = 'home'; window.scrollTo(0, 0); render(); };
}
function peekPick() {
  if (!S.active.length) return toast('No snow event running right now');
  const lead = (ev, r) => ((S.signon || {})[r.id] || [])[0] || crewOf(ev, r)[0] || null;
  let d = document.getElementById('pkDlg'); if (!d) { d = document.createElement('dialog'); d.id = 'pkDlg'; d.className = 'cbdlg'; document.body.appendChild(d); }
  d.innerHTML = `<div class="dh">👀 Crew view</div><div class="db"><p class="small muted" style="margin-top:0">Pick a route to see it exactly as the crew’s phone shows it. View only.</p>
    ${S.active.map(ev => `<h3 style="margin:10px 0 4px">${esc(ev.name || 'Snow event')}</h3><div class="pick">${evRoutes(ev).map(r => { const c = ((S.signon || {})[r.id] || []).length ? S.signon[r.id] : crewOf(ev, r);
      return `<button type="button" data-pk="${esc(ev.id)}|${esc(r.id)}" style="--c:${esc(r.color || '#1d5fa8')}"><b>${esc(r.label)}</b><small>${c.length ? esc(c.map(id => personName(id).split(' ')[0]).join(', ')) : 'No crew yet'}</small></button>`; }).join('')}</div>`).join('')}</div>
    <div class="df"><button class="btn" type="button" id="pkClose">Close</button></div>`;
  d.querySelector('#pkClose').onclick = () => d.close();
  d.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => { const [eid, rid] = b.dataset.pk.split('|'), ev = S.active.find(e => e.id === eid), r = ev && evRoutes(ev).find(x => x.id === rid);
    d.close(); closeHomePanel(); peek = { eventId: eid, routeId: rid, as: r ? lead(ev, r) : null }; view = 'route'; window.scrollTo(0, 0); render(); });
  if (!d.open) d.showModal();
}
function homeAct(k) {
  if (k === 'peek') return peekPick();
  if (k === 'qc') return qcPick();
  const ctx = { backend, me: myId, people: () => S.people, sites: () => S.sites || {} };
  if (k === 'route' || k === 'addr' || k === 'me' || k === 'hosp') { view = k === 'me' ? 'profile' : k; window.scrollTo(0, 0); render(); if (k === 'route') preReminder(); return; }
  if (k.startsWith('dt:')) return crewTask(k.slice(3));
  if (k === 'clock' && view !== 'home') { closeHomePanel(); view = 'home'; render(); }
  if (k === 'clock') return clockPanel();
  if (k === 'wkopen') return openTimeItem(runningWork()); if (k === 'wkstop') return stopFlow(runningWork());
  if (k === 'tk') return S.ctOn && S.ctOn.on && (!S.ctOn.until || S.ctOn.until > Date.now()) ? crewTicket() : toast('The office has field tickets turned off: use your route', 'bad'); if (k === 'pre') return clockGate(() => preuseForm(), { what: 'A pre-use inspection' }); if (k === 'rep') return clockGate(() => reportForm(), { what: 'A repair request' }); if (k === 'myrr') return myRepairs(); if (k === 'gift') { location.href = './giftrun.html?me=' + encodeURIComponent(myId() || ''); return; } if (k === 'mywo') return myWorkOrders(); if (k === 'proj') return crewProjects(); if (k === 'wo') return crewList(); if (k === 'msgs') return crewMsgs(); if (k === 'minsp') return crewInsp();
  if (k === 'where') return crewBoard();
  if (k === 'inc') return crewIncident(ctx); if (k === 'docs') return $('#docBtn').onclick && $('#docBtn').onclick(); if (k === 'po') return crewPOs();
}
// Opening My Route: every time, a reminder to do the pre-use inspection; they tap Done or do it now (no skipping). The tap is kept on the phone and in preack/{person}_{day} for the office.
function preReminder() {
  const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, key = 'hl-preack-' + myId() + '-' + day;
  if ($('#preRem')) return;   // every time My Route opens: they confirm, or do it now
  const ov = document.createElement('div'); ov.id = 'preRem'; ov.className = 'remov';
  ov.innerHTML = `<div class="remcard"><div style="font-size:2.2rem">✅</div><h2 style="margin:4px 0 6px">Pre-use inspection</h2>
    <p>Before you head out, do a walk-around and pre-use inspection on your truck, trailer and equipment.</p>
    ${CAN.eq ? '<button class="btn primary full" type="button" data-pr="do">Do my pre-use inspection now</button>' : ''}
    <button class="btn ${CAN.eq ? '' : 'primary'} full" type="button" data-pr="ok" style="margin-top:8px">✓ Done, I did my pre-use inspection</button>
</div>`;
  document.body.appendChild(ov);
  ov.onclick = e => { const b = e.target.closest('[data-pr]'); if (!b) return; const k = b.dataset.pr; ov.remove();
    if (k === 'ok') { lsSet(key, Date.now()); backend.set(`preack/${myId()}_${day}`, { pid: myId(), day, at: Date.now(), route: routeInfo().label || '' }).catch(() => {}); toast('Thanks: pre-use inspection checked off for today'); }
    if (k === 'do') clockGate(() => preuseForm(), { what: 'A pre-use inspection' }); };
}
function crewMods() {
  const me = S.people.find(p => p.id === myId()), ok = mod => !!S.user && canUse(S.gmeta, groupsCfg(S.gmeta), me, mod);
  // Equipment (pre-use inspections, repair requests): everyone in the crew app once Fleet & Shop is turned on; the shop tools inside need the group setting.
  CAN.po = ok('po'); CAN.shop = ok('assets'); CAN.eq = CAN.shop || (!!S.user && !!launchedOf(S.gmeta).assets); CAN.sf = ok('sforms') || (!!S.user && !!launchedOf(S.gmeta).sforms);   // incidents and safety documents: every crew member once Safety is turned on for staff
  $('#poBtn').hidden = $('#eqBtn').hidden = true;   // these live on the home screen now
  const sf = CAN.sf; $('#incBtn').hidden = $('#docBtn').hidden = true; ['signbar', 'docbar', 'quizbar', 'onbbar'].forEach(i => { const el = document.getElementById(i); if (el) el.hidden = !sf; });   // Safety: Owner only until launched
}
let lastBack = '', lastMsgN = -1;
function render() {
  if ($('#cwho') && S.ident) $('#cwho').innerHTML = whoHTML(personName(myId()));
  crewMods();
  const meX = S.people.find(p => p.id === myId());
  if (meX && !isOwner(meX) && groupOf(groupsCfg(S.gmeta), meX).crew === false) {   // their group has the crew app switched off (Admin → Groups & access)
    app.innerHTML = `<div class="card" style="margin-top:24px"><h2>Crew app not turned on</h2><p>The crew app isn’t turned on for your group. Ask the office if you need it.</p><button class="btn" id="out" type="button">Sign out</button></div>`;
    $('#out').onclick = () => backend.signOut(); return;
  }
  clearInterval(tick); tick = null;
  if (view === 'qc' && QCV) { clearInterval(tick); tick = null; qcShow(); return; }
  if (peek) { const ev = S.active.find(e => e.id === peek.eventId), r = ev && evRoutes(ev).find(x => x.id === peek.routeId);
    if (!r) { peek = null; toast('That route isn’t out any more'); view = 'home'; return render(); }
    S.event = ev; S.route = r; watchVisits(); S.crew = ((S.signon || {})[r.id] || []).length ? S.signon[r.id] : crewOf(ev, r).length ? crewOf(ev, r) : [peek.as].filter(Boolean);
    $('#homeBtn').hidden = true; const fab = $('#chFab'); if (fab) fab.hidden = true;
    showRoute(); peekBar(); return; }
  setTimeout(helpNotice, 0);
  if (view === null) view = routeInfo().picked ? 'route' : 'home';   // a route already under way opens straight to it
  $('#homeBtn').hidden = !S.user || view === 'home';
  if ($('#clock')) $('#clock').hidden = view !== 'home';   // the time clock lives on the Home screen, not on the route
  if (view !== null) { const r0 = !preview && !['home', 'addr', 'profile', 'hosp'].includes(view); $('#homeBtn').textContent = r0 ? '☰ Home' : '‹ Back';
    // Always within thumb reach on the route: a floating ☰ Home (opens the slide-in Home panel).
    let fab = $('#chFab'); if (!fab) { fab = document.createElement('button'); fab.type = 'button'; fab.id = 'chFab'; fab.className = 'chfab noprint'; fab.innerHTML = '<span aria-hidden="true">☰</span> Home'; fab.onclick = () => openHomePanel(); document.body.appendChild(fab); }
    fab.hidden = !(S.user && r0); }
  if (view === 'home') return showHome();
  if (view === 'addr') return showAddr();
  if (view === 'profile') return showProfile();
  if (view === 'hosp') return showHospitals();
  if (preview) { if (S.routes.some(r => r.id === preview && viewable(r))) return showPreview(); preview = null; }
  if (!S.active.length) {
    S.event = null; watchVisits();
    $('#title').textContent = 'Heninger Landscaping';
    app.innerHTML = `<div class="card" style="margin-top:20px"><h2>No snow event running</h2><p>The office starts each snow event. When it starts, your route shows here and you can start sites.</p><p class="muted small">Signed in as ${esc(personName(myId()))}.</p></div>` + browseHTML();
    wireBrowse();
    return;
  }
  const pick = lsGet(PICK, null) || {};
  S.event = S.active.find(e => e.id === pick.eventId) || null;
  S.route = S.event ? evRoutes(S.event).find(r => r.id === pick.routeId) || null : null;
  // Taken off this route by the office (and no site of mine still open on it): back to the pick screen.
  if (S.route && !mayWork(S.event, S.route) && !(S.visits || []).some(v => v.status === 'open' && v.routeId === S.route.id && v.eventId === S.event.id && (v.crew || [v.startBy]).includes(myId()))) { lsSet(PICK, null); lsSet(HOME, null); S.route = null; }
  if (!S.route) { S.event = null; watchVisits(); return showPick(); }
  watchVisits();
  S.crew = lsGet(crewKey(), null);
  if (!S.crew) return showCrew();
  officeCrewSync();
  showRoute();
}

function showPick() {
  $('#title').textContent = 'Pick your route';
  const me = myId();
  // Their usual route(s) in the running snow events, shown first so nobody has to remember.
  const helping = myHelps();
  const usual = S.active.flatMap(ev => evRoutes(ev).filter(r => crewOf(ev, r).includes(me) && !helping.some(x => x.r.id === r.id)).map(r => ({ ev, r })));
  const helpHTML = helping.length ? `<div class="banner warn" style="margin-top:6px"><div>🤝 <b>You’ve been sent to help:</b></div><div class="pick" style="margin-top:8px">${helping.map((x, i) => `<button type="button" data-help="${i}" class="mine" style="--c:${esc(x.r.color || '#1d5fa8')}"><b>${esc(x.r.label)}</b><small>Work from the bottom up · your crew: ${esc(x.h.crew.map(id => personName(id).split(' ')[0]).join(', '))}</small></button>`).join('')}</div></div>` : '';
  const usualHTML = usual.length
    ? `<div class="banner info" style="margin-top:6px"><div>Your route${usual.length > 1 ? 's' : ''} tonight:</div><div class="pick" style="margin-top:8px">${usual.map(({ ev, r }) =>
        `<button type="button" data-e="${esc(ev.id)}" data-r="${esc(r.id)}" class="mine" style="--c:${esc(r.color || '#1d5fa8')}"><b>${esc(r.label)}${crewLbl(ev, r) ? ' · ' + esc(crewLbl(ev, r)) : ''}</b><small>${esc(ev.name || '')} · ${esc(r.area || '')} · ${(r.stops || []).length} stops${esc(callTag(ev, r.id))}</small></button>`).join('')}</div>
        <div class="small muted" style="margin-top:6px">Tap it to start. If you’re needed somewhere else, Art moves you from the office and your phone buzzes.</div></div>`
    : helping.length ? '' : `<div class="banner warn" style="margin-top:6px"><b>You’re not on a route tonight.</b> Ask Art to put you on one. It shows up here as soon as he does.</div>`;
  app.innerHTML = `${searchHTML()}<h2>Which route are you on?</h2>${helpHTML}${usualHTML}<h3 style="margin-top:18px">All routes running now</h3><p class="small muted" style="margin:0 0 6px">Other crews’ routes open view only.</p>` + S.active.map(ev => {
    const rs = evRoutes(ev);
    const groups = ['quick', 'plow', 'drivelanes', 'sanding', 'sidewalk', 'heavy', 'day', 'checks'].map(p => [p, rs.filter(r => r.plan === p)]).filter(g => g[1].length);
    return `<div class="card" style="padding:10px 12px"><h2 style="margin:0">${esc(ev.name || 'Snow event')}</h2><div class="muted small">${esc(evWhen(ev))}</div>` +
      groups.map(([p, list]) => `<h3>${esc(PLANS[p].label)}</h3><div class="pick">${list.map(r => `<button type="button" ${mayWork(ev, r) ? `data-e="${esc(ev.id)}" data-r="${esc(r.id)}"` : `data-view="${esc(r.id)}"`} class="${crewOf(ev, r).includes(me) ? 'mine' : ''}" style="--c:${esc(r.color || '#1d5fa8')}"><b>${esc(r.label)}${crewLbl(ev, r) ? ' · ' + esc(crewLbl(ev, r)) : ''}</b><small>${esc(r.area || '')} · ${(r.stops || []).length} stops${esc(callTag(ev, r.id))}</small></button>`).join('')}</div>`).join('') + '</div>';
  }).join('');
  app.insertAdjacentHTML('beforeend', `<details class="browse" style="margin-top:18px"><summary><b>Look at other routes</b> <span class="muted small">(view only)</span></summary>${browseHTML(true)}</details>`);
  $$('.pick button[data-e]').forEach(b => b.onclick = () => { lsSet(PICK, { eventId: b.dataset.e, routeId: b.dataset.r }); lsSet(HOME, null); render(); });
  $$('.pick button[data-help]').forEach(b => b.onclick = () => goHelp(helping[+b.dataset.help]));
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
  const groups = ['plow', 'drivelanes', 'sanding', 'sidewalk', 'heavy', 'day', 'checks'].map(p => [p, rs.filter(r => r.plan === p)]).filter(g => g[1].length);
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
      return `<li class="stop"><span class="num">${s.n}</span><div class="body"><div class="nm">${isPriSite(S.event, s.siteId, site) ? '<span class="pristar" title="Priority site">⭐</span>' : ''}${esc(site.name)}</div><div class="owner">${esc(site.owner || '')}${site.jobCode ? ` <span style="font-weight:700">· Job ${esc(site.jobCode)}</span>` : ''}</div>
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
  // Another crew already working this route (two crews on one route): don't pre-tick the whole assigned list, or this phone's sites would list the other crew too.
  // My own crew: who was with me last time I signed on, or else the crew of my other route tonight, or else this route's usual crew.
  const lastCrew = lsGet('dr-lastcrew', null), home = S.active.flatMap(ev => evRoutes(ev).filter(x => x.id !== r.id && crewOf(ev, x).includes(me)).flatMap(x => crewOf(ev, x)));
  const mates = lastCrew || (home.length ? home : r.members || []);
  // Someone the office put on this same route crew tonight is one crew with me, not a second crew (so no bottom-up).
  const sameCrew = id => [crewOf(S.event, r), (S.signon || {})[r.id] || []].some(c => c.includes(me) && c.includes(id));
  const otherOn = S.visits.some(v => v.routeId === r.id && v.eventId === S.event.id && v.startBy && v.startBy !== me && !mates.includes(v.startBy) && !sameCrew(v.startBy));
  const sent = helpsOf(S.event, r).find(h => (h.crew || []).includes(me));
  const signed = (S.signon || {})[r.id] || [];   // already signed on with me by someone else on this route tonight: same crew, tick them
  const pre = new Set(helping ? [me] : sent ? sent.crew : signed.includes(me) ? [me, ...signed] : otherOn ? [me, ...mates] : [me, ...crewOf(S.event, r)]);
  const ppl = S.people.filter(p => p.active !== false).sort((a, b) => (pre.has(b.id) - pre.has(a.id)) || a.name.localeCompare(b.name));
  $('#title').textContent = r.label;
  app.innerHTML = `${callBanner(S.event, r.id)}<h2>Who’s with you tonight?</h2><p class="muted small">${helping ? `You’re doing a site on ${esc(r.label)}. Tick anyone who’s with you.` : `${esc(r.label)}. Untick anyone who isn’t here and tick anyone filling in.`}</p>
    <div class="crewtop"><p style="margin:8px 0 6px"><button class="btn primary full" id="crewGo" type="button">${helping ? 'Go to the site' : 'Start route'}</button></p>
    ${helping ? '' : `<p style="margin:0 0 6px"><button class="btn full" id="crewLook" type="button">👀 Just looking (don’t sign on)</button></p>`}</div>
    <h3 style="margin:12px 0 4px">Who’s with you</h3><div class="checks">${ppl.map(p => { const away = p.id !== me && !crewOf(S.event, r).includes(p.id) && !helpsOf(S.event, r).some(h => (h.crew || []).includes(p.id)) ? routeOfPerson(p.id, r) : null;
      return `<label ${away ? 'style="opacity:.55"' : ''}><input type="checkbox" value="${esc(p.id)}" ${pre.has(p.id) && !away ? 'checked' : ''} ${p.id === me || away ? 'disabled' : ''}>${esc(p.name)}${p.id === me ? ' (you)' : ''}${away ? ` <span class="small muted">· on ${esc(away.label)} (Art moves people)</span>` : ''}</label>`; }).join('')}</div>
    <p><button class="link" id="back" type="button">Pick a different route</button></p>`;
  // Just looking: show the route read-only, without telling the office this phone's crew is on it.
  const look = () => { const id = r.id; lsSet(PICK, null); lsSet(HOME, null); preview = id; window.scrollTo(0, 0); render(); };
  if ($('#crewLook')) $('#crewLook').onclick = look;
  const go = () => {
    const ids = [me, ...$$('.checks input:checked').map(i => i.value).filter(v => v !== me)];
    lsSet(crewKey(), ids); lsSet('dr-lastcrew', ids);
    if (!helping && (otherOn || sent)) lsSet(`bu:${S.event.id}:${r.id}`, true);   // the second crew on a route starts from the bottom
    // Tell the office who's out on this route tonight (shows on the dashboard before the first site).
    if (!helping) save(backend.set(`crews/${S.event.id}__${r.id}`, { eventId: S.event.id, routeId: r.id, crew: ids, by: me, at: Date.now() }));
    render();
  };
  // Someone who isn't on this route's crew (a supervisor checking routes) is asked first, so they don't sign on by mistake.
  const usual = crewOf(S.event, r);
  $('#crewGo').onclick = () => clockGate(() => crewGoNow(), { what: 'Starting your route', look, lookLabel: '👀 Just looking (don’t sign on)' });
  const crewGoNow = () => {
    if (helping || sent || !usual.length || usual.includes(me)) return go();
    const d = document.createElement('dialog'); d.className = 'podlg';
    d.innerHTML = `<div class="dh">Sign on to this route?</div><div class="db"><p>You’re not on <b>${esc(r.label)}</b>’s crew (${esc(usual.map(personName).join(', '))}).</p><p class="small muted">If you just want to see it, pick <b>Just looking</b>. Signing on tells the office your crew is doing this route.</p></div>
      <div class="df"><button class="btn" type="button" data-look>👀 Just looking</button><button class="btn primary" type="button" data-go>Yes, I’m doing this route</button></div>`;
    document.body.appendChild(d); d.showModal(); d.addEventListener('close', () => d.remove());
    d.querySelector('[data-look]').onclick = () => { d.close(); look(); };
    d.querySelector('[data-go]').onclick = () => { d.close(); go(); };
  };
  $('#back').onclick = () => { lsSet(PICK, null); lsSet(HOME, null); render(); };
}

/* ---------- Where's everyone: every route in tonight's snow event at a glance (live) ---------- */
const crewBoardOpen = () => { const d = document.getElementById('cbDlg'); return !!(d && d.open); };
// Open from My Route (tonight's event) or from Home any time (every running event, watched while the board is open).
const BW = {}; let bwUnsubs = [];
function crewBoard() {
  const evs = S.event ? [S.event] : (S.active || []).filter(e => e.active !== false);
  if (!evs.length) return toast('No snow event running right now');
  let d = document.getElementById('cbDlg');
  if (!d) { d = document.createElement('dialog'); d.id = 'cbDlg'; d.className = 'cbdlg'; d.innerHTML = '<div class="dh">📍 Where’s everyone</div><div style="padding:6px 12px 0"><input id="cbFind" type="search" placeholder="🔍 Find a person, route or site" autocomplete="off"></div><div class="db"></div><div class="df"><button type="button" class="btn full" id="cbClose">Close</button></div>'; document.body.appendChild(d);
    d.querySelector('#cbClose').onclick = () => d.close(); d.querySelector('#cbFind').oninput = () => crewBoard(); d.addEventListener('close', () => { const f = d.querySelector('#cbFind'); if (f) f.value = ''; bwUnsubs.forEach(u => { try { u(); } catch (e) {} }); bwUnsubs = []; }); }
  if (!S.event && !bwUnsubs.length) evs.forEach(ev => bwUnsubs.push(backend.watchList('visits', [['eventId', '==', ev.id]], vs => { BW[ev.id] = vs; if (crewBoardOpen()) crewBoard(); }, () => {})));
  const first = n => personName(n).split(' ')[0];
  const sname = id => (S.sites[id] || {}).name || 'a site';
  d.querySelector('.db').innerHTML = evs.map(ev => {
    const vis = ev === S.event ? S.visits : (BW[ev.id] || []);
    const rows = evRoutes(ev).map(r => {
      const stops = evStops(ev, r, S.sites).filter(s => !s.skip), vs = vis.filter(v => v.routeId === r.id && v.status !== 'cancelled');
      const opens = vs.filter(v => v.status === 'open'), open = opens[0], done = vs.filter(v => v.status === 'done' && fresh(v)), doneSet = new Set(done.map(v => v.siteId));
      const doneN = stops.filter(s => doneSet.has(s.siteId)).length, last = done.sort((a, b) => (b.endMs || 0) - (a.endMs || 0))[0];
      const next = stops.find(s => !doneSet.has(s.siteId) && !opens.some(o => o.siteId === s.siteId));
      const crew = (open && open.crew) || (last && last.crew) || crewOf(ev, r);
      const st = open ? 0 : doneN && doneN >= stops.length ? 3 : doneN ? 1 : 2;
      return { r, stops, opens, open, last, next, doneN, crew, st, mine: S.route && S.route.id === r.id };
    }).filter(x => x.stops.length || x.open).sort((a, b) => a.st - b.st || (a.r.order || 0) - (b.r.order || 0));
    const q = ((d.querySelector('#cbFind') || {}).value || '').trim().toLowerCase();
    const hit = x => !q || [x.r.label, ...x.crew.map(personName), ...x.opens.flatMap(o => [...(o.crew || []), o.startBy].map(personName)), ...x.opens.map(o => sname(o.siteId)), x.next && x.next.site.name].filter(Boolean).some(t => String(t).toLowerCase().includes(q));
    const counts = [rows.filter(x => x.st === 0).length, rows.filter(x => x.st === 1).length, rows.filter(x => x.st === 2).length, rows.filter(x => x.st === 3).length];
    return `<div class="small muted" style="margin:4px 0 8px">${evs.length > 1 ? `<b>${esc(ev.name || 'Snow event')}</b>` : esc(ev.name || 'Snow event')} · updates live · ${counts[0]} on site · ${counts[1]} between sites · ${counts[2]} not started · ${counts[3]} done</div>
    ${rows.filter(hit).map(x => `<div class="cbrow" style="--c:${esc(x.r.color || '#1d5fa8')}"><div class="cbh"><b>${esc(x.r.label)}</b>${x.mine ? ' <span class="pill">You</span>' : ''}<span class="cbn">${x.doneN}/${x.stops.length}</span></div>
      <div class="small muted">${x.crew.length ? x.crew.map(id => esc(first(id))).join(', ') : 'No crew set'}${machineOf(ev, x.r) ? ' · 🚜 ' + esc(machineOf(ev, x.r)) : ''}</div>
      <div class="bar"><b style="width:${x.stops.length ? x.doneN / x.stops.length * 100 : 0}%"></b></div>
      ${x.opens.length ? x.opens.map(o => `<div class="cw on">● ${x.opens.length > 1 ? esc((o.crew && o.crew.length ? o.crew : [o.startBy]).map(first).join(' & ')) + ' on' : 'On site:'} <b>${esc(sname(o.siteId))}</b> · ${t12(o.startMs)} (<span data-since="${o.startMs}">${dur(Date.now() - o.startMs)}</span>) <a href="${esc(mapLink(S.sites[o.siteId] || {}))}" target="_blank" rel="noopener">Map ↗</a></div>`).join('')
        : x.st === 3 ? `<div class="cw done">✓ Route done${x.last ? ' · last site ' + t12(x.last.endMs) : ''}</div>`
        : x.last ? `<div class="cw done">✓ Last: ${esc(sname(x.last.siteId))} · finished ${t12(x.last.endMs)} (${dur(Date.now() - x.last.endMs)} ago)</div>` : '<div class="cw none">⏳ Not started yet</div>'}
      ${x.next && x.st !== 3 ? `<div class="small" style="margin-top:4px">Next: <b>${esc(x.next.site.name)}</b></div>` : ''}</div>`).join('') || (q ? '<p class="muted">No one matches.</p>' : '<p class="muted">No routes running in this snow event.</p>')}`; }).join('<hr style="margin:12px 0">');
  if (!d.open) d.showModal();
}

function stopsOf(r) { return (r.stops || []).map(st => ({ ...st, site: S.sites[st.siteId] })).filter(s => siteInEffect(s.site)).map((s, i) => ({ ...s, n: i + 1 })); }

function showRoute() {
  const r = S.route, tonight = evStops(S.event, r, S.sites), stops = tonight.filter(s => !s.skip), me = myId();
  const vi = visitIndex(S.visits.filter(v => v.routeId === r.id));
  const vOf = s => (vi[r.id + '|' + s.siteId] || []).filter(v => !s.since || (v.startMs || 0) >= s.since);   // sent back to do again: counts from then
  // One open site per crew, not per route: a crew that comes over to help can start any site that isn't done or being worked,
  // while each crew still has to finish its own open site (FLHA, addresses, photos) before starting another anywhere.
  // Only visits I started, or that someone on my own crew (as ticked on this phone) started, count as mine: another crew that listed me by mistake can't lock my route.
  const myCrew = lsGet(crewKey(), null) || [me];
  const isMineV = v => v.startBy === me || ((v.crew || []).includes(me) && myCrew.includes(v.startBy));
  const open = S.visits.find(v => v.routeId === r.id && v.status === 'open' && !v.pausedAt && v.startBy === me) || S.visits.find(v => v.routeId === r.id && v.status === 'open' && !v.pausedAt && isMineV(v));   // the site I started comes first, so I can always close my own
  const away = open ? null : S.visits.find(v => v.status === 'open' && !v.pausedAt && isMineV(v) && v.routeId !== r.id) || openOther(r);
  // My open site was taken off this route (or moved) while I was on it: keep its card at the top so I can still finish or cancel it.
  if (open && !stops.some(x => x.siteId === open.siteId) && S.sites[open.siteId]) tonight.unshift({ siteId: open.siteId, site: S.sites[open.siteId], n: '!', gone: true });
  const busyBy = {}; S.visits.filter(v => v.routeId === r.id && v.status === 'open' && !isMineV(v)).forEach(v => { busyBy[v.siteId] = v; });
  if (svcKinds(r).length) watchRecent(true);
  // Already done for this kind of work on another route / quick job in the last DUP_H hours: ask the crew to skip or do it again (their choice is kept on this phone).
  const routeOf = id => S.routes.find(x => x.id === id), dupKey = s => `dup:${S.event.id}:${r.id}:${s.siteId}`;
  for (const s of stops) { s._else = vOf(s).length || s.again ? null : doneElsewhere(s.siteId, r, Date.now(), recent.filter(v => v.eventId !== S.event.id || v.routeId !== r.id), routeOf); s._dec = s._else ? lsGet(dupKey(s), '') : ''; }
  const isDone = s => vOf(s).some(v => v.status === 'done' && fresh(v)) || (s._else && s._dec === 'skip');
  const doneN = stops.filter(isDone).length;
  const checks = r.plan === 'checks'; watchRecent(checks || svcKinds(r).length > 0);
  const crewDone = s => crewWork(s.siteId).some(v => v.status === 'done');
  const doneAt = s => Math.max(0, ...crewWork(s.siteId).filter(v => v.status === 'done').map(v => v.endMs || 0));
  // Crews are out (or were, in the last 24 hrs) on any of these sites: then a site is only ready once they've finished it.
  // With no crew work around (a check on its own), every site is ready.
  const crewsOut = checks && (stops.some(s => crewWork(s.siteId).length) || S.active.some(e => evRoutes(e).some(x => x.plan !== 'checks' && evStops(e, x, S.sites).some(y => !y.skip && stops.some(s => s.siteId === y.siteId)))));
  const ready = s => !checks || !crewsOut || crewDone(s);
  // Two crews on one route: the second works from the bottom of the list up (set when they sign on, or with the button).
  // People on the same route crew tonight (the office's crew for this route) aren't "another crew".
  const myCrewTonight = [crewOf(S.event, r), (S.signon || {})[r.id] || [], lsGet(crewKey(), null) || []].filter(c => c.includes(myId())).flat();
  const others = [...new Set(S.visits.filter(v => v.routeId === r.id && fresh(v) && !isMineV(v) && !myCrewTonight.includes(v.startBy)).map(v => v.startBy))];
  const buKey = `bu:${S.event.id}:${r.id}`, bottomUp = !checks && !!lsGet(buKey, false) && (others.length > 0 || helpsOf(S.event, r).some(h => (h.crew || []).includes(myId())));
  const next = (bottomUp ? stops.slice().reverse() : stops).filter(s => !isDone(s) && !(open && open.siteId === s.siteId) && !busyBy[s.siteId] && ready(s) && !S.visits.some(v => v.routeId === r.id && v.siteId === s.siteId && v.status === 'open' && v.pausedAt)).sort((a, b) => crewsOut ? doneAt(a) - doneAt(b) : 0)[0];
  const readyN = stops.filter(s => ready(s) && !isDone(s)).length, waitN = stops.filter(s => !ready(s) && !isDone(s)).length;
  // Ready to check: in the order the crews finished them, so the checker follows behind.
  const shown = !checks || checkFilter === 'all' ? stops : checkFilter === 'done' ? stops.filter(s => ready(s) && !isDone(s)).sort((a, b) => doneAt(a) - doneAt(b)) : stops.filter(s => !ready(s) && !isDone(s));
  const checkBar = checks ? `<div class="card" style="padding:10px 12px"><b>Site checks</b> <span class="muted small">· ${crewsOut ? `${readyN} ready to check · ${waitN} waiting on crews · ${doneN} checked` : `No crews out on these sites: all ${stops.length} are ready to check`}</span>
      ${crewsOut ? `<div class="row" style="margin-top:8px;gap:6px">${[['done', `Ready to check (${readyN})`], ['todo', `Waiting on crews (${waitN})`], ['all', 'All my sites']].map(([k, l]) => `<button class="btn sm ${checkFilter === k ? 'primary' : ''}" data-cf="${k}" type="button">${l}</button>`).join('')}</div>
      <div class="small muted" style="margin-top:6px">Your phone buzzes when crews finish one of your sites. Keep this screen open.</div>` : ''}</div>` : '';
  // After a site is completed, the orange "Drive to next stop" button sits right under it.
  const lastV = open ? null : (S.visits || []).filter(v => v.routeId === r.id && v.status === 'done' && fresh(v) && stops.some(x => x.siteId === v.siteId)).sort((a, b) => (b.endMs || 0) - (a.endMs || 0))[0];
  const justDone = lastV ? lastV.siteId : null;
  const driveNextHTML = !justDone ? '' : next ? `<li class="drivenext"><a class="btn go full" target="_blank" rel="noopener" href="${esc(driveLink(next.site))}">🚗 Drive to next stop: ${esc(next.site.name)} ↗</a></li>`
    : doneN === stops.length ? `<li class="drivenext"><a class="btn full" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${baseOf(r).q}&travelmode=driving">🚗 All done: drive back to ${esc(baseOf(r) === YARD ? YARD.name : baseOf(r).name)} ↗</a></li>` : '';
  $('#title').textContent = r.label;
  const keepScroll = window.scrollY, home = lsGet(HOME, null), homeR = isHelping() && S.routes.find(x => x.id === home.routeId);
  const touch = !!(S.event && S.event.touch);
  app.innerHTML = `${searchHTML()}${touch ? '<div class="banner" style="background:#fdf0d8;border-color:#e3b25f;color:#6b3f00"><b>🧹 SITE CHECK & TOUCH-UP</b><br>Check each site and touch up anything that needs it (shovel, sand, salt). FLHA and at least 2 photos at every site, like a normal visit.</div>' : ''}${reasonBanner(S.event)}${callBanner(S.event, r.id)}${notesHTML(S.event, r)}${isHelping() ? `<div class="banner info helpbar"><span>You’re doing a site on <b>${esc(r.label)}</b>.</span>${homeR ? `<button class="btn sm" id="goHome" type="button">← Back to ${esc(homeR.label)}</button>` : ''}</div>` : ''}<div class="card rhead" style="--c:${esc(r.color || '#1d5fa8')}">
      <h2>${touch ? '🧹 Site check: ' : ''}${esc(r.label)}</h2>
      <div class="muted small">${esc(S.event.name || '')} · Crew: ${S.crew.map(id => esc(personName(id))).join(', ')}${machineOf(S.event, r) ? ' · 🚜 ' + esc(machineOf(S.event, r)) : ''}${(S.event.trig && S.event.trig[r.id]) || S.event.trigger ? ' · ❄ Trigger <b>' + esc((S.event.trig && S.event.trig[r.id]) || S.event.trigger) + '</b>' : ''}${callOf(S.event, r.id) ? ` · ⏰ Crew start <b>${esc(whenTxt(callOf(S.event, r.id)))}</b>` : ''}</div>
      ${svcText(r) ? `<div class="svcline" style="margin:2px 0 8px">🧰 Tonight’s work: <b>${esc(svcText(r))}</b></div>` : ''}${priRestCheck(stops)}${S.event.prio && !S.event.prioAll ? '<div class="prinote">⭐ <b>Priority sites first.</b> These are the priority sites on your route. The rest of your route shows up here when the office sends it out.</div>' : ''}
      <div class="prog"><b>${doneN} of ${stops.length}${S.event.prio && !S.event.prioAll ? ' priority sites' : ''} done</b> <span class="muted small">${open ? '· On site: ' + esc(S.sites[open.siteId] ? S.sites[open.siteId].name : '') : next ? '· Next: ' + esc(next.site.name) : '· Route complete'}</span>
        <div class="bar"><b style="width:${stops.length ? doneN / stops.length * 100 : 0}%"></b></div></div>
      ${!checks && (others.length || bottomUp) ? `<div class="bubar ${bottomUp ? 'on' : ''}">${others.length ? `👥 <b>${esc(others.map(id => personName(id).split(' ')[0]).join(', '))}</b>${others.length > 1 ? '’ crews are' : '’s crew is'} also on this route. ` : ''}${bottomUp ? '<b>You’re working from the bottom of the list up.</b>' : 'They’re working from the top.'} <button class="btn sm" type="button" id="buTog">${bottomUp ? '⬇ Work from the top instead' : '⬆ Work from the bottom up'}</button></div>` : ''}
      <details class="morebox"><summary>⋯ More: crew, route, directions</summary><div class="row rtbtns" style="gap:6px;margin:8px 0 4px"><button class="btn sm" type="button" id="cbOpen">📍 Where’s everyone</button><button class="btn sm" type="button" id="swCrew">👥 Change crew</button><button class="btn sm" type="button" id="swRoute">🔄 Change route</button></div>
      <div class="legs">${legs(stops.map(s => s.site), baseOf(r)).map((l, i) => `<a class="btn sm" target="_blank" rel="noopener" href="${esc(l.url)}">Directions ${l.from === 0 ? baseOf(r).short : l.from}–${l.to} ↗</a>`).join('')}</div></details>
    </div>
    ${doneN === stops.length && stops.length ? '<div class="banner ok">✓ All stops done. Head back to the yard.</div>' : ''}${checkBar}
    <ol class="stops" style="--c:${esc(r.color || '#1d5fa8')}">${(checks && !crewsOut ? stops : checks ? shown : bottomUp ? tonight.slice().reverse() : tonight).map(s => stopHTML(s, vOf(s), open, next, checks ? { crewsOut, ready: ready(s) } : null, away, busyBy[s.siteId]) + (s.siteId === justDone ? driveNextHTML : '')).join('') || `<p class="muted" style="padding:10px">${checkFilter === 'done' ? 'Nothing ready yet. Your phone buzzes when crews finish one of your sites.' : 'No sites in this list right now.'}</p>`}</ol>
    <div class="yardrow"><span class="num">Y</span><span>Back to ${esc(YARD.name)}</span></div>
    ${mapBox(lsGet('dr-map-bottom', true), checks && crewsOut ? 'checks' : true)}`;
  window.scrollTo(0, keepScroll);
  wireStops(stops, vOf, open); wireSearch(); wireSiteMaps();
  { const bt = $('#buTog'); if (bt) bt.onclick = () => { lsSet(buKey, !bottomUp); render(); }; }
  { const i = next ? stops.indexOf(next) : -1; prefetchMaps([open && open.siteId, ...(i >= 0 ? stops.slice(i, i + 3) : []).map(x => x.siteId)].filter(Boolean)); }
  $$('[data-cf]').forEach(b => b.onclick = () => { checkFilter = b.dataset.cf; lsSet('dr-check-filter', checkFilter); render(); });
  wireMap(stops.map(s => ({ ...s, state: open && open.siteId === s.siteId ? 'onsite' : isDone(s) ? 'done' : next && next.siteId === s.siteId ? 'next' : !ready(s) ? 'wait' : '' })), 'run-' + r.id, r.color, true, baseOf(r));
  if ($('#cbOpen')) $('#cbOpen').onclick = crewBoard;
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
  if (site.notes) rows.push(`<div class="sitenote"><b>❗ Notes:</b> ${esc(site.notes)}</div>`);
  return rows.length ? `<div class="notes">${rows.join('')}</div>` : '';
}

// A snow event can run for days. A site counts as done only if it was done in the last FRESH_H hours; after that it's
// back to "to do" (with the earlier visit shown), so the next shift gets Start site, the FLHA and photos again.
const FRESH_H = 10, fresh = v => !v.endMs || v.endMs >= Date.now() - FRESH_H * 36e5;
// When the job is for: the crew start time the office set (it may have been set up the night before), else when it was started.
const evWhen = (ev, r) => { const c = (r && ev.callBy && ev.callBy[r.id]) || ev.callMs; return c ? `For ${new Date(c).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' })} · crews start ${t12(c)}` : 'Started ' + dayTime(ev.startMs); };
const doneWhen = ms => `${new Date(ms).toDateString() === new Date().toDateString() ? 'today' : new Date(ms).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' })} ${t12(ms)}`;
const sandsHere = siteId => (S.routes || []).some(r => r.plan === 'sanding' && !r.archived && !r.temp && (r.stops || []).some(x => x.siteId === siteId));
function stopHTML(s, vs, open, next, checks, away = null, theirs = null) {
  const site = s.site, adr = addrList(site.addresses), multi = adr.length > 1;
  // Skipped or moved by the office tonight (and not already visited): greyed out, no buttons.
  if (s.skip && !vs.length) return `<li class="stop" data-site="${esc(s.siteId)}" style="opacity:.55"><span class="num">–</span><div class="body">
    <div class="nm">${esc(site.name)}<span class="tag" style="background:#8a96a3;color:#fff">${s.skip.to ? 'MOVED' : 'SKIP'}</span></div><div class="owner">${esc(site.owner || '')}${site.jobCode ? ` <span style="font-weight:700">· Job ${esc(site.jobCode)}</span>` : ''}</div>
    <div class="small"><b>Office: ${esc(s.skip.why || 'not needed tonight')}</b></div></div></li>`;
  if (s._else && s._dec === 'skip' && !vs.length) return `<li class="stop dupdone" data-site="${esc(s.siteId)}"><span class="num">✓</span><div class="body">
    <div class="nm">${esc(site.name)}<span class="tag" style="background:#5b7fa6;color:#fff">ALREADY DONE</span></div><div class="owner">${esc(site.owner || '')}</div>
    <div class="small">✓ Done ${esc(dupTxt(s._else))}. You skipped it. <button type="button" class="link" data-dupundo="${esc(s.siteId)}">Undo</button></div></div></li>`;
  const mine = open && open.siteId === s.siteId ? open : null;
  const done = vs.filter(v => v.status === 'done' && fresh(v)), earlier = vs.filter(v => v.status === 'done' && !fresh(v)).sort((a, b) => a.endMs - b.endMs);
  const cls = mine ? 'onsite' : done.length ? 'done' : (next && next.siteId === s.siteId ? 'next' : '');
  const wait = checks && checks.crewsOut && !checks.ready && !done.length && !mine;
  // Quick job: this site gets different work from the rest of the job (the office picked it when adding the site).
  const qjWork = x => { const r0 = S.route || {}; if (r0.plan !== 'quick' || !x.svcs || !x.svcs.length) return ''; const job = r0.svcs && r0.svcs.length ? r0.svcs : r0.svc ? [r0.svc] : [];
    return x.svcs.slice().sort().join() === job.slice().sort().join() ? '' : `<span class="tag" style="background:#b45309;color:#fff">🧰 ${esc(svcText({ plan: 'quick', svcs: x.svcs }))} here</span>`; };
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
    const needPh = Math.max(0, PHOTO_MIN - photoCount(mine)), md = meltDraft(mine.id);
    const fOk = checks || flhaDone(mine.flha);   // follow-behind checks: no FLHA, they're only confirming the site was visited
    // Site checks (follow-behind or site checks & touch-ups) at a lot that gets sanding: the crew says whether they sanded it this time
    // (counts as a sanding service when they did). Asked before Complete so it's never forgotten.
    const isCheck = checks || !!(S.event && S.event.touch), sandSite = isCheck && sandsHere(s.siteId), needSand = sandSite && mine.sanded == null;
    const block = !fOk ? (flhaOk(mine.flha) ? 'Everyone signs the FLHA' : 'Fill out the FLHA first') : left ? `Tick ${left === adr.length ? 'all ' + left : left + ' more'} address${left > 1 ? 'es' : ''}` : needPh ? `Add ${needPh === PHOTO_MIN ? needPh + ' photos' : needPh === 1 ? '1 more photo' : needPh + ' more photos'}` : '';
    act = `<div class="onsince">On site since ${t12(mine.startMs)} · <span data-since="${mine.startMs}">${dur(Date.now() - mine.startMs)}</span></div>
      ${checks ? '' : flhaBlock(mine)}
      ${photosHTML(mine, true)}
      <div class="melt" data-meltbox="${esc(mine.id)}">${meltHTML(mine.id)}</div>
      ${['plow', 'sanding', 'drivelanes'].includes((S.route || {}).plan) ? '' : `<div class="melt rsbox" data-rsbox="${esc(mine.id)}">${rsHTML(mine.id)}</div>`}
      ${sandSite ? `<div class="sandq"><b>🚛 Did this lot need sanding?</b> <span class="small muted">If it did, did you sand it?</span><div class="seg2" style="margin-top:6px"><button type="button" data-sand="1" aria-pressed="${mine.sanded === true}">Yes, I sanded it</button><button type="button" data-sand="0" aria-pressed="${mine.sanded === false}">No, it didn’t need it</button></div></div>` : ''}
      <div class="acts"><button type="button" class="btn ${block || needSand ? '' : 'go'} full big1" data-complete ${!checks && next && next.siteId !== s.siteId ? `data-andnext="${esc(next.siteId)}"` : ''} ${block || needSand ? 'disabled' : ''}>${block || (needSand ? 'Answer: did this lot need sanding?' : '') || (!checks && next && next.siteId !== s.siteId ? `✓ Done · start ${esc(next.site.name)}` : S.event && S.event.touch ? '✓ Complete site check' : '✓ Complete site')}</button>
      ${!checks && next && next.siteId !== s.siteId && !block && !needSand ? '<button type="button" class="link" data-finonly>Finish without starting the next site (break, fuel, end of shift)</button>' : ''}
      <button type="button" class="link" data-pause style="display:block;margin:6px 0">⏸ Pause: leaving to do another site, coming back</button>
      <button type="button" class="link" data-cancel>Started by mistake? Cancel this visit</button></div>`;
  } else {
    const lines = done.map((v, i) => `<div>✓ ${done.length > 1 ? 'Visit ' + (i + 1) + ': ' : 'Done '}${t12(v.startMs)}–${t12(v.endMs)} · ${dur(onMs(v))}${(v.pauses || []).length ? ' (paused time left out)' : ''}</div>`).join('');
    const holdV = open || away, holdR = holdV && holdV.routeId !== (S.route || {}).id ? (S.routes.find(x => x.id === holdV.routeId) || {}).label : ''; let blocked = holdV ? `Finish or pause ${esc((S.sites[holdV.siteId] || {}).name || 'the open site')}${holdR ? ' (' + esc(holdR) + ')' : ''} first` : '';
    // ⏸ Paused here (left for another site, coming back): time stops until they tap Resume.
    const pz = vs.find(v => v.status === 'open' && v.pausedAt);
    if (pz) return `<li class="stop onsite" data-site="${esc(s.siteId)}" style="border-color:#b45309"><span class="num">⏸</span><div class="body">
      <div class="nm">${esc(site.name)}<span class="tag" style="background:#b45309;color:#fff">PAUSED</span></div><div class="owner">${esc(site.owner || '')}</div>
      <div class="small" style="margin:4px 0">⏸ Paused at <b>${t12(pz.pausedAt)}</b>. Started ${t12(pz.startMs)}. The time you’re away isn’t counted. Your FLHA and photos are kept.</div>
      <div class="acts"><button type="button" class="btn go full big1" data-resume="${esc(pz.id)}" ${holdV ? 'disabled' : ''}>${holdV ? `Finish or pause ${esc((S.sites[holdV.siteId] || {}).name || 'the open site')} first` : '▶ I’m back: resume'}</button></div></div></li>`;
    const pauseHold = holdV ? `<button type="button" class="link small" data-pausev="${esc(holdV.id)}" style="display:block;margin-top:4px">⏸ Pause ${esc((S.sites[holdV.siteId] || {}).name || 'the open site')} to do this one first</button>` : '';
    if (theirs && !holdV) return `<li class="stop" data-site="${esc(s.siteId)}"><span class="num">${s.n ?? '–'}</span><div class="body"><div class="nm">${isPriSite(S.event, s.siteId, site) ? '<span class="pristar" title="Priority site">⭐</span>' : ''}${esc(site.name)}</div><div class="owner">${esc(site.owner || '')}</div>
      <div class="small" style="margin-top:4px;color:#1d5fa8"><b>● ${esc((theirs.crew && theirs.crew.length ? theirs.crew : [theirs.startBy]).map(id => personName(id).split(' ')[0]).join(' & '))} ${theirs.crew && theirs.crew.length > 1 ? 'are' : 'is'} on this site</b> · since ${t12(theirs.startMs)}</div></div></li>`;
    const lastDone = done[done.length - 1];
    const prev = !done.length && earlier.length ? `<div class="small muted" style="margin:4px 0">Done earlier this storm: ${earlier.slice(-2).map(v => `${esc(doneWhen(v.endMs))}${v.endBy ? ' by ' + esc(personName(v.endBy).split(' ')[0]) : ''}`).join('; ')}</div>` : '';
    act = prev + (lines ? `<div class="visits">${lines}</div>` : '') + (lastDone && S.event && lastDone.eventId === S.event.id ? photosHTML(lastDone, true) : '') +
      (done.length ? `<div class="acts"><button type="button" class="link" data-start ${holdV ? 'disabled' : ''}>${holdV ? blocked : '+ Start another visit'}</button></div>`
        : !checks && !holdV && !(next && next.siteId === s.siteId) ? `<div class="acts"><button type="button" class="link" data-start data-alt>Do this one next instead</button></div>`
        : holdV && !checks ? (next && next.siteId === s.siteId || s.added ? `<div class="acts"><button type="button" class="btn full" disabled>${blocked}</button>${pauseHold}</div>` : '') : `<div class="acts">${holdV && !checks ? pauseHold : ''}<button type="button" class="btn ${next && next.siteId === s.siteId && !holdV ? 'go big1' : ''} full" data-start ${wait ? 'data-wait' : ''} ${holdV ? 'disabled' : ''}>${holdV ? blocked : checks ? 'Start check' : S.event && S.event.touch ? 'Start site check' : 'Start site'}</button></div>`);
  }
  return `<li class="stop ${cls}" data-site="${esc(s.siteId)}"><span class="num">${done.length && !mine ? '✓' : s.n ?? '–'}</span><div class="body">
    <div class="nm">${isPriSite(S.event, s.siteId, site) ? '<span class="pristar" title="Priority site">⭐</span>' : ''}${esc(site.name)}${tag}${qjWork(s)}${s.added ? `<span class="tag" style="background:#7c3aed;color:#fff">${s.again ? 'DO AGAIN' : s.from ? 'MOVED TO YOU' : 'ADDED TONIGHT'}</span>` : ''}${s.gone ? '<span class="tag" style="background:#b42318;color:#fff">TAKEN OFF YOUR ROUTE: finish it here</span>' : ''}</div><div class="owner">${esc(site.owner || '')}${site.jobCode ? ` <span style="font-weight:700">· Job ${esc(site.jobCode)}</span>` : ''}</div>
    ${s._else && !vs.length && !s._dec ? `<div class="dupban"><div>✓ <b>Already done ${esc(dupTxt(s._else))}</b></div><div class="small">Same kind of work, on another route. Skip it, or do it again if it needs it.</div>
      <div class="row" style="gap:6px;margin-top:6px"><button type="button" class="btn sm primary" data-dupskip="${esc(s.siteId)}">Skip, already done</button><button type="button" class="btn sm" data-dupagain="${esc(s.siteId)}">Do it again</button></div></div>`
      : s._else && !vs.length && s._dec === 'again' ? `<div class="small" style="color:#3f6690;margin:4px 0">↻ Doing it again: it was done ${esc(dupTxt(s._else))}. <button type="button" class="link" data-dupundo="${esc(s.siteId)}">Change</button></div>` : ''}
    ${checks ? `<div class="cws">${crewWorkHTML(s.siteId, checks.crewsOut)}</div>` : ''}${addrs}${noteHTML(site)}
    <div class="meta">${hrs(s.lo, s.hi) ? `<span>${hrs(s.lo, s.hi)}</span>` : ''}<a href="${esc(driveLink(site))}" target="_blank" rel="noopener" style="font-weight:700">🚗 Drive here ↗</a><a href="${esc(mapLink(site))}" target="_blank" rel="noopener">Map ↗</a>${site.mapAt ? `<button type="button" class="link" data-smap="${esc(site.id)}" style="font-weight:700">🗺 Site map</button>` : ''}${site.mapFile ? (/\.pdf$/i.test(site.mapFile) ? `<a href="maps/${encodeURIComponent(site.mapFile)}" target="_blank" rel="noopener">Site map ↗</a>` : `<button type="button" class="link" data-smapfile="${esc(site.id)}" style="font-weight:700">🗺 Site map</button>`) : ''}</div>
    ${act}</div></li>`;
}

// Priority pass: remember this phone saw the priority-only list; when the office sends out the rest, pop up once and buzz.
function priRestCheck(stops) {
  const ev = S.event; if (!ev || !ev.prio || !S.route) return '';
  const k = `pri:${ev.id}:${S.route.id}`;
  if (!ev.prioAll) { if (lsGet(k, '') !== 'saw') lsSet(k, 'saw'); return ''; }
  if (lsGet(k, '') === 'saw') { lsSet(k, 'told');
    const more = stops.filter(s => !isPriSite(ev, s.siteId, s.site) && !s.skip).length;
    if (more) setTimeout(() => { try { navigator.vibrate && navigator.vibrate([300, 150, 300]); } catch (e) {}
      const d = document.createElement('dialog'); d.className = 'podlg';
      d.innerHTML = `<div class="dh">📍 The rest of your route is out</div><div class="db"><p style="font-size:1.1rem;margin-top:0"><b>${more} more site${more === 1 ? '' : 's'}</b> ${more === 1 ? 'is' : 'are'} now on your list, in your normal route order. ⭐ sites stay marked.</p></div><div class="df"><button class="btn primary" type="button">Got it</button></div>`;
      document.body.appendChild(d); d.showModal(); d.addEventListener('close', () => d.remove()); d.querySelector('button').onclick = () => d.close(); }, 50); }
  return '';
}
const dupTxt = v => { const ev = (S.active || []).find(e => e.id === v.eventId), r = S.routes.find(x => x.id === v.routeId), who = (v.crew || [v.startBy]).map(id => personName(id).split(' ')[0]).join(', ');
  return `${v.endMs ? doneWhen(v.endMs) : ''}${who ? ' by ' + who : ''} on ${ev ? ev.name : r ? r.label : 'another route'}`; };
function wireStops(stops, vOf, open) {
  const me = myId();
  { const key = id => `dup:${S.event.id}:${S.route.id}:${id}`;
    $$('[data-dupskip]').forEach(b => b.onclick = () => { lsSet(key(b.dataset.dupskip), 'skip'); toast('Skipped: already done'); render(); });
    $$('[data-dupagain]').forEach(b => b.onclick = () => { lsSet(key(b.dataset.dupagain), 'again'); render(); });
    $$('[data-dupundo]').forEach(b => b.onclick = () => { lsSet(key(b.dataset.dupundo), ''); render(); }); }
  wirePhotos(id => (S.visits || []).find(v => v.id === id));
  $$('[data-flha]').forEach(b => b.onclick = () => { const v = (S.visits || []).find(x => x.id === b.dataset.vid); if (!v) return;
    if (b.dataset.flha === 'same') flhaSame(v); else flhaForm(v); });
  // ⏸ Pause a site to do another and come back; ▶ Resume when back. Paused time isn't counted on the ticket.
  const pauseV = async id => { const v = (S.visits || []).find(x => x.id === id) || (S.openAll || []).find(x => x.id === id); if (!v || v.pausedAt) return; const now = Date.now();
    await save(backend.update('visits/' + id, { pausedAt: now, pauses: [...(v.pauses || []), { s: now, e: null }] })); toast(`⏸ ${(S.sites[v.siteId] || {}).name || 'Site'} paused. Tap Resume when you’re back.`); };
  $$('[data-pause]').forEach(b => twoTap(b, 'Tap again to pause this site', () => { const li = b.closest('li.stop'); const v = open && li && open.siteId === li.dataset.site ? open : null; if (v) pauseV(v.id); }));
  $$('[data-pausev]').forEach(b => twoTap(b, 'Tap again to pause it', () => pauseV(b.dataset.pausev)));
  $$('[data-resume]').forEach(b => { if (!b.disabled) b.onclick = async () => { const v = (S.visits || []).find(x => x.id === b.dataset.resume); if (!v || !v.pausedAt) return; const now = Date.now();
    const ps = (v.pauses || []).slice(); if (ps.length && !ps[ps.length - 1].e) ps[ps.length - 1] = { ...ps[ps.length - 1], e: now }; else ps.push({ s: v.pausedAt, e: now });
    await save(backend.update('visits/' + v.id, { pausedAt: null, pauses: ps })); toast('▶ Back on ' + ((S.sites[v.siteId] || {}).name || 'the site') + '. The clock is running again.'); }; });
  $$('li.stop').forEach(li => {
    const s = stops.find(x => x.siteId === li.dataset.site) || (open && open.siteId === li.dataset.site ? { siteId: open.siteId, site: S.sites[open.siteId], gone: true } : null); if (!s) return;
    const mine = open && open.siteId === s.siteId ? open : null;
    const st = li.querySelector('[data-start]');
    if (st && !st.disabled) {
      const go = () => startVisit(s, vOf(s));
      if (st.hasAttribute('data-alt')) twoTap(st, 'Tap again to start this site now', go);
      else if (st.classList.contains('link')) twoTap(st, 'Tap again to start another visit', go);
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
    const mb = li.querySelector('[data-meltbox]'); if (mb) wireMelt(mb);
    const rsb = li.querySelector('[data-rsbox]'); if (rsb) wireRs(rsb);
    li.querySelectorAll('[data-sand]').forEach(b => b.onclick = () => save(backend.update(path, { sanded: b.dataset.sand === '1' })));
    const finish = async andNext => {
      if (mb && (meltDraft(mine.id).amt == null || meltDraft(mine.id).amt === '')) { if (!(await askMelt(mine.id))) return; }
      cb.disabled = true; cb.textContent = 'Saving… getting GPS';
      const endMs = Date.now(), geo = await getGeo(), md = mine ? meltDraft(mine.id) : {};
      const melt = md.amt != null && md.amt !== '' && +md.amt >= 0 && (md.unit === 'bags' || md.unit === 'bins') ? { amt: +md.amt, unit: md.unit } : null;
      const rsm = mine && !['plow', 'sanding', 'drivelanes'].includes((S.route || {}).plan) ? rsMin(mine.id) : 0;
      save(backend.update(path, { status: 'done', endMs, endSrv: backend.serverTime(), endBy: me, endGeo: geo, crew: S.crew, ...(melt ? { melt } : {}), ...(rsm ? { roofslide: { min: rsm } } : {}) }));
      if (mine) { const all = lsGet(MELT, {}) || {}; delete all[mine.id]; lsSet(MELT, all); }
      // Done & start next: the next site's clock starts now, so the drive there counts against it (how the crews work).
      const nxt = andNext && stops.find(x => x.siteId === andNext);
      if (nxt) { toast(`✓ ${s.site.name} done · ${nxt.site.name} started. Drive there.`); setTimeout(() => startVisit(nxt, (S.visits || []).filter(v => v.siteId === nxt.siteId && v.eventId === S.event.id), true), 300); }
      else toast(`✓ ${s.site.name} done`);
      setTimeout(() => { const nx = $('li.stop.onsite') || $('li.drivenext') || $('li.stop.next'); if (nx) nx.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 900);
    };
    if (cb && !cb.disabled) twoTap(cb, cb.dataset.andnext ? 'Tap again: this site locks and the next one starts' : 'Tap again to lock', () => finish(cb.dataset.andnext));
    { const fo = li.querySelector('[data-finonly]'); if (fo && cb && !cb.disabled) twoTap(fo, 'Tap again to finish here (next site not started)', () => finish(null)); }
    const cx = li.querySelector('[data-cancel]');
    // Cancelling right after starting is a quick two-tap. After 5 minutes on site it needs a reason, so a site can't be left without its photos unexplained.
    if (cx) { let armed = 0; const was = cx.textContent;
      cx.onclick = () => { const v = (S.visits || []).find(x => x.id === mine.id) || mine;
        if (Date.now() - v.startMs >= 5 * 60e3) return cancelWhy(path, s.site.name);
        if (Date.now() - armed > 4000) { armed = Date.now(); cx.textContent = 'Tap again to cancel this visit'; setTimeout(() => { if (cx.isConnected) cx.textContent = was; }, 4000); return; }
        save(backend.update(path, { status: 'cancelled', endMs: Date.now(), endBy: me })); }; }
  });
}

function cancelWhy(path, name) {
  const d = document.createElement('dialog'); d.className = 'podlg';
  const R = ['Wrong site (started by mistake)', 'Site blocked / can’t get in', 'Client or office said not needed', 'Equipment broke down', 'Other'];
  d.innerHTML = `<div class="dh">Cancel the visit at ${esc(name)}?</div><div class="db"><p class="small">You’ve been on site a while. The office will see this visit as cancelled (no photos), with your reason.</p>
    ${R.map((r, i) => `<label class="chk" style="display:flex;margin:6px 0"><input type="radio" name="cw" value="${i}"> ${esc(r)}</label>`).join('')}<textarea id="cwN" rows="2" placeholder="Anything the office should know"></textarea></div>
    <div class="df"><button class="btn" type="button" data-x>Keep working here</button><button class="btn danger" type="button" data-ok>Cancel visit</button></div>`;
  document.body.appendChild(d); d.showModal(); d.addEventListener('close', () => d.remove());
  d.querySelector('[data-x]').onclick = () => d.close();
  d.querySelector('[data-ok]').onclick = () => { const i = (d.querySelector('[name="cw"]:checked') || {}).value, note = d.querySelector('#cwN').value.trim();
    if (i == null) return toast('Pick a reason', 'bad'); if (+i === R.length - 1 && !note) return toast('Say what happened', 'bad');
    save(backend.update(path, { status: 'cancelled', endMs: Date.now(), endBy: myId(), cancelWhy: R[+i] + (note ? ': ' + note : '') })); d.close(); toast('Visit cancelled'); };
}
// An open (not paused) site of mine on another dispatch or quick job, started in the last 24 hours (older ones are for the office to close).
function openOther(r) {
  const me = myId(); return (S.openAll || []).find(v => v.status === 'open' && !v.pausedAt && (v.startBy === me || (v.crew || []).includes(me)) && (v.startMs || 0) > Date.now() - 24 * 3600e3 && !(S.event && v.eventId === S.event.id && r && v.routeId === r.id)) || null;
}
async function startVisit(s, vs, ok, clocked) {
  { const hold = openOther(S.route) || ((S.visits || []).find(v => v.status === 'open' && !v.pausedAt && (v.startBy === myId() || (v.crew || []).includes(myId())) && v.siteId !== s.siteId));
    if (hold) { toast(`Finish or pause ${(S.sites[hold.siteId] || {}).name || 'your open site'} first`, 'bad'); return render(); } }
  if (!clocked) return clockGate(() => startVisit(s, vs, ok, true), { what: 'Starting a site' });
  // Already finished in the last 12 hours on this route (not a "do it again" from the office): ask first, and show the finished visit.
  // After a site locks it leaves the to-do list, and crews have started a new, empty visit thinking their photos were lost.
  if (!ok && !s.again && startVisit.okFor !== s.siteId) {
    const fin = (vs || []).filter(v => v.status === 'done' && (v.endMs || 0) > Date.now() - 12 * 3600e3).sort((a, b) => (b.endMs || 0) - (a.endMs || 0))[0];
    if (fin) { const d = document.createElement('dialog'), name = (s.site || S.sites[s.siteId] || {}).name || 'This site', np = photoCount(fin); d.className = 'podlg';
      d.innerHTML = `<div class="dh">Already finished today</div><div class="db"><p><b>${esc(name)}</b> was finished at <b>${esc(new Date(fin.endMs).toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit' }))}</b> by ${esc(personName(fin.endBy || fin.startBy))}${np ? ` with ${np} photo${np > 1 ? 's' : ''}` : ''}${fin.flha ? ' and the FLHA' : ''}.</p>
        <p>✓ Those photos and the field ticket are saved on that visit. Nothing was lost.</p><p class="small muted">Only start a second visit if you’re really going back to do more work here.</p></div>
        <div class="df" style="display:grid;gap:8px"><button class="btn primary" type="button" data-no>Don’t start: it’s done</button><button class="btn" type="button" data-yes>Yes, start a second visit</button></div>`;
      document.body.appendChild(d); d.showModal(); d.addEventListener('close', () => d.remove());
      d.querySelector('[data-no]').onclick = () => { d.close(); render(); };
      d.querySelector('[data-yes]').onclick = () => { d.close(); startVisit.okFor = s.siteId; try { startVisit(s, vs, ok, true); } finally { startVisit.okFor = null; } };
      return; }
  }
  // One person can't be on two sites at once: if someone ticked as "with you" is on an open site with another crew, ask first.
  if (!ok) { const me = myId(), seen = new Set(), all = [...S.visits, ...recent].filter(v => !seen.has(v.id) && seen.add(v.id));
    const clash = (S.crew || []).filter(id => id !== me).map(id => ({ id, v: all.find(v => v.status === 'open' && v.startBy !== me && !(S.crew || []).includes(v.startBy) && (v.crew || []).includes(id)) })).filter(x => x.v);
    if (clash.length) { const d = document.createElement('dialog'); d.className = 'podlg';
      d.innerHTML = `<div class="dh">Is everyone really with you?</div><div class="db">${clash.map(x => `<p>⚠ <b>${esc(personName(x.id))}</b> is on site at <b>${esc((S.sites[x.v.siteId] || {}).name || 'another site')}</b> with ${esc(personName(x.v.startBy).split(' ')[0])}’s crew.</p>`).join('')}
        <p class="small muted">Untick them so this site only lists the people in your truck.</p></div><div class="df"><button class="btn" type="button" data-keep>They’re with me</button><button class="btn primary" type="button" data-un>Untick and start</button></div>`;
      document.body.appendChild(d); d.showModal(); d.addEventListener('close', () => d.remove());
      d.querySelector('[data-keep]').onclick = () => { d.close(); startVisit(s, vs, true, true); };
      d.querySelector('[data-un]').onclick = () => { d.close(); S.crew = S.crew.filter(id => !clash.some(x => x.id === id)); lsSet(crewKey(), S.crew); lsSet('dr-lastcrew', S.crew); startVisit(s, vs, true, true); };
      return; } }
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
      ${on.length ? `<div class="row">${on.map(({ ev, r }) => !mayWork(ev, r) ? `<span class="small muted" style="border-left:5px solid ${esc(r.color || '#1d5fa8')};padding:4px 8px">On ${esc(r.label)}: ask Art to send you</span>` : `<button class="btn sm" type="button" data-e="${esc(ev.id)}" data-r="${esc(r.id)}" data-go="${esc(st.id)}" style="border-left:5px solid ${esc(r.color || '#1d5fa8')}">${esc(r.label)}${S.active.length > 1 ? ' · ' + esc(ev.name || '') : ''} ›</button>`).join('')}</div>`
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
// ‹ Back: out of a route you're only looking at, otherwise back to the home screen.
$('#homeBtn').onclick = () => { if (onRoute()) return openHomePanel(); preview = null; view = 'home'; window.scrollTo(0, 0); render(); };
// On the route: ☰ Home slides the home screen in from the left, over the route. ✕ (or tapping outside) slides it away and the route is
// exactly as it was (same place on the page, nothing reloaded). Tapping a tile closes the panel and opens that thing.
// On a route = they actually picked one on this phone (just looking at a route doesn't count).
const onRoute = () => !!S.user && !preview && !!lsGet(PICK, null) && !['home', 'addr', 'profile', 'hosp', null].includes(view);
function openHomePanel() {
  let ov = $('#chPanel');
  if (!ov) { ov = document.createElement('div'); ov.id = 'chPanel'; ov.className = 'chpanel';
    ov.innerHTML = '<div class="chp-in" role="dialog" aria-modal="true" aria-label="Home"><div class="chp-top"><b>Home</b><button type="button" class="btn go" id="chpBack">✕ Back to my route</button></div><div class="chp-body"></div></div>';
    document.body.appendChild(ov); ov.onclick = e => { if (e.target === ov) closeHomePanel(); }; $('#chpBack', ov).onclick = closeHomePanel; }
  const body = $('.chp-body', ov); showHome(body);
  $$('[data-ch]', body).forEach(b => b.onclick = () => { const k = b.dataset.ch; closeHomePanel(); if (k !== 'route') setTimeout(() => homeAct(k), 220); });
  document.documentElement.classList.add('chp-lock'); requestAnimationFrame(() => ov.classList.add('open'));
}
function closeHomePanel() { const ov = $('#chPanel'); if (!ov) return; ov.classList.remove('open'); document.documentElement.classList.remove('chp-lock'); }
$('#menuBtn').onclick = () => {
  const b = $('#menuBody');
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.navigator.standalone;
  b.innerHTML = `<p class="muted small">Signed in as <b>${esc(personName(myId()))}</b>${S.event ? ' · ' + esc(S.event.name || '') + ' (' + esc(evWhen(S.event, S.route)) + ')' : ''}</p>
    <div class="acts">
      ${S.active.length ? '<button class="btn full" data-m="route" type="button">Change route</button>' : '<p class="small muted" style="margin:0">No snow event is running right now. Your route shows here once the office starts one.</p>'}
      ${S.event && S.route ? '<button class="btn full" data-m="crew" type="button">Change tonight’s crew</button>' : ''}
      ${canEditTickets() && !(S.ident && S.ident.role === 'admin') ? '<button class="btn full" data-m="tickets" type="button">✏️ Fix a field ticket</button>' : ''}
      ${installEvt ? '<button class="btn full" data-m="install" type="button">Install app on this phone</button>' : ''}
      <button class="btn full danger" data-m="out" type="button">Sign out</button>
    </div>
    ${ios ? '<p class="small muted">To install on iPhone: tap the Share button in Safari, then “Add to Home Screen”.</p>' : ''}
`;
  $$('[data-m]', b).forEach(x => x.onclick = async () => {
    const m = x.dataset.m; $('#menu').close();
    if (m === 'route') { preview = null; lsSet(PICK, null); lsSet(HOME, null); render(); }
    if (m === 'crew') { lsSet(crewKey(), null); render(); }
    if (m === 'tickets') recentTickets();
    if (m === 'incident') crewIncident(incCtx());
    if (m === 'install' && installEvt) { installEvt.prompt(); installEvt = null; }
    if (m === 'out') { preview = null; backend.signOut(); }
  });
  $('#menu').showModal();
};
$('#menuClose').onclick = () => $('#menu').close();
$('#poBtn').onclick = () => crewPOs();
$('#eqBtn').onclick = () => equipMenu();
$('#incBtn').onclick = () => crewIncident(incCtx());
// After a crew incident report: tell all of management (held until Safety is launched).
function incCtx() { return { backend, me: myId, people: () => S.people, sites: () => S.sites || {}, onSent: rec => notifyIncident({ people: () => S.people, me: myId, safetyLive: () => !!launchedOf(S.gmeta).sforms }, rec) }; }
// Same as the menu items, as buttons on the route screen so crews can find them.
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('#swRoute, #swCrew'); if (!t) return;
  if (t.id === 'swRoute') { preview = null; lsSet(PICK, null); lsSet(HOME, null); window.scrollTo(0, 0); render(); }
  else { lsSet(crewKey(), null); window.scrollTo(0, 0); render(); }
});
