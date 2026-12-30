// Office: live dashboard, snow events, reports, routes, people & PINs, import/backup.
import { backend } from './backend.js';
import { installBusyGuard, installSpell, installSortTables, installCamFix } from './common.js';
installBusyGuard(backend); installSpell(); installSortTables(); installCamFix();
import { busyWrap , svcText as routeSvcText, planSvcText } from './common.js';
import { svcKinds, doneElsewhere, DUP_H, dayKinds, isPriSite } from './common.js';
import { installDTPicker, onMs, pausedMs, pauseTxt } from './common.js';
installDTPicker();
busyWrap(backend);   // "Working…" spinner while anything loads or saves
backend.me = () => { try { return S.me || ''; } catch (e) { return ''; } }; backend.__slowPath = me => 'meta/slow_' + me;   // slow-load log (tap the Working… pill)
import {
  $, $$, esc, t12, day, dayTime, dur, hrs, slug, addrList, mapLink, parseLatLon, twoTap, toast, errText,
  crewEmail, pinPassword, randPin, visitIndex, geoLink, metres, PLANS, lsGet, lsSet, drawRouteMap, PHOTO_SLOTS, shrinkPhoto, FLHA_DEFAULT, flhaCfg, flhaOk, flhaRowOk, flhaRate, flhaRating, FLHA_MIN, YARD, SAND_YARD, baseOf, perLoadOf, siteQ, wxText, getPastWeather, evStops, machineOf, mapViewer, legendHTML, loadSiteMaps, mapDocIds, siteInEffect, contractTag, docWin } from './common.js';
import { initDocs, docsTab, openDoc, safetyMeta } from './safetydocs.js';
import { initCtl, ctlTab, jhscTab, ctlAlerts, jhscAlerts } from './safetyctl.js';
import { putFile, delFile } from './filestore.js';
import { inspectHTML, wireInspect } from './safetyforms.js';
import { initAudit, auditTab, auditNote } from './coraudit.js';
import { initAcct, acctTab, codeTab, billsTab, acctCounts, acctNewHTML, wireAcctNew, lastStmtAt, rcMatched } from './accounting.js';
import { initCR, crTab, cardReceiptForm, crCanAdd } from './cardreceipts.js';
import { initMyDay, myDayTab, calTab, newTaskCount, newTaskForm, newNoticeCount, noticesNewHTML, wireNotices } from './myday.js';
import { startLock } from './applock.js';
import { openBalance } from './balance.js';
import { safetyDue, certExpiries } from './safetyforms.js';
import { auditDates } from './coraudit.js';
import { onbFirstDays, onbOf } from './onboarding.js';
import { safetySummaryHTML, safetyFacts, openSafetyProfile } from './safetyforms.js';
import { header as pkHeader, printDoc as pkPrint, formTable } from './printkit.js';
const pkTable = pairs => formTable(pairs.map(([l, v]) => [l, esc(v)]));
import { fmtPhone, registerSW, appLook, appSwitch, whoHTML } from './common.js';
registerSW(); appLook('office'); appSwitch(document.getElementById('crewBtn'), 'office');
import { timeFlags, timeLeaveAll, abHolidays as hols, leaveName, showLeave, periodOf, payAnchor } from './timeclock.js';
import { initPlan, planTab, planNote, planStats, auditCopies } from './improve.js';
import { initOnboard, onbRender, onbViewing, onbCount, onbDash, startOnboard } from './onboarding.js';
import { onbFacts, printSfRec, openSfRec, meetingsIn, printMeetings } from './safetyforms.js';
import { initSafety, safetyTab, safetyOpenCount, safetyDash, corTab, profilesTab, safetyAlerts, startCrewSign } from './safetyforms.js';
import { initTime, timeTab, TIME_VIEWS, empTimeHTML, empTimeWire, empTimeRead, empTimeSave, timeUsersList } from './timeclock.js';
import { poBackHTML, wirePoBack, newPOForm } from './purchasing.js';
import { startMsgs, msgTab, msgNewReplies, newMessage } from './messages.js';
import { initWeather, wxTab } from './weather.js';
import { startPO, poTab, poBadge, poBackMine, poCanBooks, allPOs, PO_ST, poDash, poReportTab } from './purchasing.js';
import { startAssets, assetsTab, assetList, assetLabel, alertsOf, CATS, openAsset, printAssetCards, printAssetNotes } from './assets.js';
import { WO_ST, teamOf, inspTab, woToClose, printInspList, inspNoOf, inspItems, viewInsp, printInsp, printInspection, inspLoaded } from './workorders.js';
import { preTab, woBlockHTML, woSheetHTML, preSheetHTML, fleetDash, fleetNews } from './workorders.js';
import { startInv, invTab, openBin } from './inventory.js';
import { takeScanParams, openPendingScan } from './labels.js';
takeScanParams();
import { startWO, woTab, openWO, wosFor, newWOForm, reportForm, preuseForm, printSheet, allWOs, assetShopHrs, rrDefault, rrAlertHTML, rrUrgentHTML, wireRR } from './workorders.js';
import { maintFor } from './checklists.js';
import { startNektar, fuelFor, historyCard, wireHistory, browse as nektarBrowse, printLogs as nkPrint, printLogList as nkPrintList } from './nektar.js';
import { initEstimates } from './estimates.js';
import { initWorkflow, workflowHTML, wireWorkflow } from './workflow.js';
import { startProjects, projectsTab, createProject, projectFromJob, openProjectId } from './projects.js';
const goProject = id => { openProjectId(id); S.tab = 'proj'; window.scrollTo(0, 0); drawNow(); };
import { startGift, giftTab, giftDashHTML, giftArchived, giftYear } from './giftadmin.js';
import { startOfficeDaily, dailyDashHTML, dailyTab, wireDailyDash } from './dailytask.js';
import { GIFT_END, giftBestOrder } from './giftdata.js';
const wireGiftDash = p => { const b = $('#gdGo', p); if (b) b.onclick = () => { S.tab = 'gift'; window.scrollTo(0, 0); drawNow(); }; wireDailyDash(p); };
import { initIncidents, incidentsHTML, wireIncidents, notifyIncident } from './incidents.js';
import { workFor } from './contracts.js';
import { poCost } from './purchasing.js';
import { contractsView, setContractsView, contractInvState, fuelAvgOf, oneOffReady, startContracts, meltBagKg, contractsTab, oneOffsToSetUp, oneOffSite, openOneOff, oneOffSent } from './contracts.js';
import { GROUPS, GROUP_FLAGS, groupsCfg, groupId, groupOf, limitTxt, MODULES, isOwner, launchedOf, canUse, isPreview, setPv, levelOf, LEVEL_MODS } from './groups.js';
import { startTickets, canEditTickets, editTicket, meltBags, addMissedVisit } from './ticketedit.js';

const app = $('#app');
const S = { user: null, ident: null, me: null, events: [], viewEventId: null, repEventId: null, routes: [], sites: {}, people: [], visitsBy: {}, crewsBy: {}, calls: [], monthVis: [], shift: {}, watchers: {}, tab: (t => { const old = { 'rep:Snow & sites': 'rep:Dispatch & Field Tickets', 'rep:Time': 'rep:Time Clock', 'rep:Fleet & shop': 'rep:Fleet & Shop' }; return old[t] || t; })(lsGet('dr-admin-tab', 'dash')), unsubs: [] };
const OPEN_FLAG_MS = 3 * 3600e3, SHORT_MS = 5 * 60e3, FAR_M = 400;

function clear() { S.unsubs.forEach(u => { try { u(); } catch (e) {} }); S.unsubs = []; Object.values(S.watchers).forEach(u => { try { u(); } catch (e) {} }); S.watchers = {}; S.visitsBy = {}; }
$('#outBtn').onclick = () => backend.signOut();
$('#acctBtn').onclick = () => accountDialog();

backend.onAuth(async user => {
  clear(); S.user = user; $('#outBtn').hidden = $('#acctBtn').hidden = $('#crewBtn').hidden = !user; $('#who').textContent = '';
  if (!user) return loginView();
  try { S.ident = await backend.get('uids/' + user.uid); } catch (e) { S.ident = null; }
  if (S.ident && S.ident.role === 'admin' && S.ident.active !== false) return start();
  if (S.ident && S.ident.role === 'auditor') return import('./auditview.js').then(m => m.startAuditor(app, backend, S.ident)).catch(e => { app.innerHTML = `<div class="card"><p>${esc(errText(e))}</p></div>`; });
  // Signed in with a crew PIN (same phone, same sign-in): say so plainly, with the way to the office login or back to the crew app.
  if (S.ident && S.ident.active !== false && S.ident.role !== 'admin' && /@crew\./.test(user.email || '')) {
    const pe = await backend.get('people/' + S.ident.personId).catch(() => null);
    app.innerHTML = `<div class="card" style="margin-top:20px;max-width:520px"><h2>You’re signed in with your crew PIN</h2>
      <p>${pe && pe.name ? `<b>${esc(pe.name)}</b>, this` : 'This'} phone is signed in to the crew app with a PIN. HL Office needs your <b>office email and password</b>.</p>
      ${pe && pe.role === 'admin' ? '<p class="small muted">Once you sign in with your email, tap <b>Crew</b> at the top to use the crew app. You won’t need your PIN on this phone.</p>' : '<p class="small muted">If you should have office access, ask the office to set up an office login for you.</p>'}
      <p style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" id="toOff" type="button">Sign in to the office</button><a class="btn" href="index.html">Back to the crew app</a></p></div>`;
    $('#toOff').onclick = () => backend.signOut();
    return;
  }
  // Signed in, but this login isn't linked to an office admin. Show what an admin needs to link it; the owner's very first setup lives behind a fold.
  app.innerHTML = `<div class="card" style="margin-top:20px"><h2>This login isn’t linked to the office yet</h2>
    <p>You’re signed in as <b>${esc(user.email || '')}</b>, but this login isn’t set up as an office admin.</p>
    <p>Ask an office admin to open <b>People &amp; PINs → Link login</b> and paste this login ID:</p>
    <div class="pinshow" style="font-size:1rem;letter-spacing:0;word-break:break-all">${esc(user.uid)}</div>
    <p><button class="btn" id="out2" type="button">Sign out</button></p>
    <details><summary class="small muted">First-time setup (the owner only)</summary>
      <p class="small">Only for the owner login named in the security rules, right after publishing them.</p>
      <label class="f" for="nm">Your full name</label><input id="nm" value="">
      <div class="err" id="serr"></div><button class="btn primary" id="fin" type="button">Finish setup</button></details></div>`;
  $('#out2').onclick = () => backend.signOut();
  $('#fin').onclick = async () => {
    const name = $('#nm').value.trim() || 'Owner', id = slug(name.split(' ')[0]);
    try {
      await backend.batch([
        { op: 'set', path: 'people/' + id, data: { name, role: 'admin', active: true, emailUid: user.uid, email: user.email || '' }, merge: true },
        { op: 'set', path: 'uids/' + user.uid, data: { personId: id, role: 'admin', active: true } }
      ]);
      location.reload();
    } catch (e) { $('#serr').textContent = /permission/.test(e.code || '') ? 'This login isn’t the owner login in the security rules. Check the rules were published with this login’s ID.' : errText(e); }
  };
});

function loginView() {
  app.innerHTML = `<div class="login"><div class="brand"><img src="logo.png" alt="Heninger Landscaping" style="height:96px;width:auto;display:block;margin:0 auto 8px"><b>Office sign-in</b><span class="muted">Heninger Landscaping</span></div>
    <label class="f" for="em">Email</label><input id="em" type="email" autocomplete="username">
    <label class="f" for="pw">Password</label><input id="pw" type="password" autocomplete="current-password">
    <div class="err" id="err"></div><button class="btn primary full" id="go" type="button">Sign in</button>
    <p><button class="link" id="forgot" type="button">Forgot password?</button></p>
    <a class="btn full" href="index.html" style="margin-top:14px;font-size:1.05rem;padding:14px">🚜 Go to the crew app</a><p class="small muted" style="text-align:center">Crews sign in there with their name and PIN.</p></div>`;
  const go = async () => { try { try { localStorage.setItem('hl-fresh', String(Date.now())); } catch (x) {} await backend.signIn($('#em').value.trim(), $('#pw').value); } catch (e) { $('#err').textContent = errText(e).replace('name and PIN', 'email and password'); } };
  $('#forgot').onclick = async () => {
    const em = $('#em').value.trim();
    if (!/^\S+@\S+\.\S+$/.test(em)) { $('#err').textContent = 'Type your email above first, then tap Forgot password.'; return; }
    try { await backend.resetPassword(em); } catch (e) { /* same message either way, so emails can't be probed */ }
    $('#err').textContent = ''; toast('If that email has an office login, a reset link is on its way. Check junk mail too.');
  };
  $('#go').onclick = go; $('#pw').onkeydown = e => { if (e.key === 'Enter') go(); };
}

/* ---------- Data ---------- */
function start() {
  { const pe = (S.people || []).find(x => x.id === S.ident.personId); $('#who').innerHTML = whoHTML(pe ? pe.name : (S.user && S.user.email) || ''); if (!pe) setTimeout(() => { const q = (S.people || []).find(x => x.id === S.me); if (q) $('#who').innerHTML = whoHTML(q.name); }, 2500); }
  S.me = S.ident.personId; S.tab = 'my'; S.ohome = true; S.ohomeTab = 'my';   // every sign-in opens on the person's own My day
  backend.get('roster/public').then(r => { if (r && r.v !== 2) rebuildRoster().catch(() => {}); }).catch(() => {});   // older roster: add who has office access
  // Face ID unlock is for phones only: on a computer the office app keeps the normal sign-in.
  if (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820) S.unsubs.push(startLock({ personId: S.me, name: () => (meP() || {}).name || '', signOut: () => backend.signOut(), pinWord: 'password', app: 'office' }));
  const fail = e => toast(errText(e), 'bad');
  S.unsubs.push(startCrewSign({ backend, me: () => S.me, people: () => S.people || [] }));   // office people sign their own forms (orientation, safety meetings) here too, same as in the crew app
  S.wlists = []; S.unsubs.push(backend.watchList('worklists', [], ls => { S.wlists = ls.sort((a, b) => (a.at || 0) - (b.at || 0)); if (S.tab === 'wlist') draw(); }, () => {}));
  S.unsubs.push(backend.watchList('events', [], es => {
    S.events = es.sort((a, b) => (b.startMs || 0) - (a.startMs || 0));
    running().forEach(e => ensureVisits(e.id)); if (S.viewEventId) ensureVisits(S.viewEventId);
    draw();
  }, fail));
  S.unsubs.push(backend.watchList('routes', [], rs => { S.routes = rs.sort((a, b) => (a.order || 0) - (b.order || 0)); draw(); syncAllSiteRoutes(); }, fail));
  S.unsubs.push(backend.watchList('sites', [], ss => { S.sites = Object.fromEntries(ss.map(s => [s.id, s])); draw(); syncAllSiteRoutes(); }, fail));
  S.unsubs.push(backend.watchList('people', [], ps => { S.people = ps.sort((a, b) => a.name.localeCompare(b.name)); draw(); }, fail));
  // Client calls from the last 45 days, and this month's site visits (to count services per site for contracts with a monthly limit).
  S.unsubs.push(backend.watch('settings/company', d => { S.company = d || {}; if (S.tab === 'data') draw(); }));
  S.flhaRaw = null; S.flha = flhaCfg(null);
  S.unsubs.push(backend.watch('meta/flha', d => { S.flhaRaw = d; S.flha = flhaCfg(d); if (S.tab === 'flha') draw(); }, () => {}));
  const m0 = new Date(); m0.setDate(1); m0.setHours(0, 0, 0, 0);
  S.ctOn = null; S.unsubs.push(backend.watch('meta/crewtk', d => { S.ctOn = d; if (S.tab === 'events') draw(); }, () => {}));
  S.crewTk = []; S.unsubs.push(backend.watchList('visits', [['review', '==', 'new']], vs => { S.crewTk = vs.sort((a, b) => b.startMs - a.startMs); if (['my', 'events', 'dash'].includes(S.tab)) draw(); }, () => {}));
  S.unsubs.push(backend.watchList('visits', [['startMs', '>=', m0.getTime()]], vs => { S.monthVis = vs; if (S.tab === 'dash' || S.tab === 'reports') draw(); }, fail));
  S.gcfg = groupsCfg(null); S.gmeta = null; S.unsubs.push(backend.watch('meta/groups', d => { S.gmeta = d; S.gcfg = groupsCfg(d); draw(); }, () => {}));
  S.unsubs.push(startPO({ workFor: id => workFor(id), backend, app: 'office', me: () => S.me, people: () => S.people, sites: () => S.sites, pname, company: () => S.company || {}, draw, changed: draw, go: t => { S.tab = t; lsSet('dr-admin-tab', t); window.scrollTo(0, 0); drawNow(); } }));
  initCR({ backend, unsubs: S.unsubs, sites: () => S.sites || {}, me: () => S.me, tab: () => S.tab, pname, draw, dialog, cardsOk, matched: () => rcMatched() });
  initAcct({ backend, unsubs: S.unsubs, people: () => S.people || [], company: () => S.company || {}, sites: () => S.sites || {}, me: () => S.me, tab: () => S.tab, pname, draw, dialog, cardsOk, go: t => { S.tab = t; lsSet('dr-admin-tab', t); tabHome(baseTab(t)); window.scrollTo(0, 0); drawNowForce(); } });
  S.profiles = {}; S.unsubs.push(backend.watchList('profiles', [], l => { S.profiles = Object.fromEntries(l.map(d => [d.id, d])); }, () => {}));
  initMyDay({ isOwner: () => isOwner(meP()), urgent: () => incidentsHTML() + rrUrgentHTML(), alerts: () => (modOk('assets') ? rrAlertHTML() : '') + (modOk('po') && cardsOk() ? acctNewHTML() : '') + (modOk('dispatch') ? crewTkHTML() : '') + (modOk('po') ? poBackHTML() : ''), wireAlerts: r => { wireRR(r); wireIncidents(r); wireAcctNew(r); wirePoBack(r); wireCrewTk(r); }, backend, unsubs: S.unsubs, me: () => S.me, person: meP, officePeople: () => S.people.filter(x => x.active !== false && (x.role === 'admin' || isOwner(x))).sort((x, y) => x.name.localeCompare(y.name)), tab: () => S.tab, draw, dialog, pname, go: t => { S.tab = t; lsSet('dr-admin-tab', t); tabHome(baseTab(t)); window.scrollTo(0, 0); drawNowForce(); },
    tabs: () => navMods().filter(m => m.k !== 'my').flatMap(m => m.tabs.map(([k, l]) => [k, m.tabs.length > 1 ? `${m.label} · ${l}` : m.label])), defaultPins: myPins, flags: myFlags, dispatch: mySnow, calItems: myCal, workflow: workflowHTML, wireWorkflow });
  initWorkflow(wfCtx());
  initIncidents({ backend, unsubs: S.unsubs, people: () => S.people, me: () => S.me, tab: () => S.tab, draw, isOwner: () => isOwner(meP()), safetyLive: () => !!launchedOf(S.gmeta).sforms, canSafety: () => modOk('sforms'), printRec: printSfRec, openRec: openSfRec });
  S.unsubs.push(startAssets({ backend, me: () => S.me, people: () => S.people, pname, draw, pos: allPOs, changed: () => { if (S.tab === 'assets' || S.tab === 'wo') draw(); },
    wos: wosFor, shopHrs: assetShopHrs, fuel: fuelFor, openWO, newWO: newWOForm, report: reportForm, preuse: preuseForm, printBlank: a => printSheet(null, maintFor(a)), woHTML: woBlockHTML, woSheet: w => woSheetHTML(w), preSheet: r => preSheetHTML(r), company: () => S.company || {} }));
  S.unsubs.push(startNektar({ backend, sites: () => S.sites, dialog, tkHead: () => coHeaderHTML(), tkPrint, company: () => S.company || {}, owner: () => /^jody\b/i.test(((meP() || {}).name || '').trim()) }));
  S.unsubs.push(startContracts({ pos: () => allPOs(), poCost, canProj: () => projOk(), projectFromJob: (o, done) => projectFromJob(o, done), openProject: goProject, backend, isJody: () => canDeleteEvents(), people: () => S.people, pname, ticketNo: v => ticketNo(v), meltText: v => meltText(v), eventById: id => evById(id), routeById: id => routeById(id), sites: () => S.sites, routes: () => (S.routes || []).filter(r => !r.archived), dialog, draw, tab: () => S.tab, me: () => S.me,
    loadVisits: async (a, b) => (await loadVisits(a, b)).inRange, count: (id, kind, vis, oc) => svcInfo(id, null, kind, vis, oc).count,
    isCheck: (v, oc) => { const r = rFor(routeById(v.routeId), v.siteId); return !!r && (r.plan === 'checks' || r.plan === 'heavy' || (r.plan === 'quick' && qjSvcs(r).includes('checks') && (!r.bill || r.bill === 'contract' || (oc && r.bill === 'none')))); },
    openTickets: (vs, title) => openTickets(vs, title),
    // Sales & Invoicing → Reports: open a Reports Centre report set to that month.
    openReport: (type, mk) => { const [y, m] = mk.split('-').map(Number); RP.type = type; lsSet('dr-rp-type', type); RP.month = mk; RP.from = RP.dFrom = dateVal(new Date(y, m - 1, 1)); RP.to = RP.dTo = dateVal(new Date(y, m, 0)); RP.out = null; S.tab = 'reports'; lsSet('dr-admin-tab', 'reports'); tabHome('reports'); window.scrollTo(0, 0); drawNowForce(); },
    reportTypes: () => rtypes().map(r => [r[0], r[1], r[2]]),
    // What a completed visit was, for Month-end billing: the job's name, its services and how the dispatcher said to bill it.
    job: v => { const r = rFor(routeById(v.routeId), v.siteId); if (!r) return null; const q = r.plan === 'quick';
      return { name: q ? r.label || 'Quick job' : `${(PLANS[r.plan] || {}).label || r.plan}${r.label ? ' · ' + r.label : ''}`, quick: q, plan: r.plan, svcs: q ? qjSvcs(r) : ({ day: dayKinds(v.startMs), drivelanes: ['plow'], heavy: ['checks'] }[r.plan] || [r.plan]), lines: svcLines(r), bill: q ? r.bill || 'contract' : 'contract' }; } }));
  S.unsubs.push(startGift({ backend, me: () => S.me, people: () => S.people, sites: () => S.sites || {}, draw, dialog, view: () => S.tab }));
  S.unsubs.push(startOfficeDaily({ backend, me: () => S.me, people: () => S.people, sites: () => S.sites || {}, draw, dialog, view: () => S.tab, flhaCfg: () => S.flha, openTickets: (vs, title) => openTickets(vs, title), coHeader: () => coHeaderHTML(), tkCss: () => TK_CSS, go: t => { S.tab = t; lsSet('dr-admin-tab', t); window.scrollTo(0, 0); drawNow(); } }));
  S.unsubs.push(startProjects({ openJob: id => openOneOff(id), backend, app: 'office', me: () => S.me, people: () => S.people, pname, sites: () => S.sites || {}, pos: () => allPOs(), company: () => S.company || {}, draw, view: () => S.tab }));
  initEstimates({ canProj: () => projOk(), makeProject: o => createProject(o), openProject: goProject, backend, unsubs: S.unsubs, sites: () => S.sites || {}, me: () => S.me, pname, dialog, draw, company: () => S.company || {}, view: () => S.tab === 'contracts' ? contractsView() : '' });
  initWeather({ sites: () => S.sites || {} });
  S.unsubs.push(startMsgs({ backend, app: 'office', me: () => S.me, people: () => S.people, pname, gcfg: () => S.gcfg, redraw: () => { if (S.tab === 'msgs' || S.tab === 'my' || String(S.tab).startsWith('time')) draw(); } }));
  S.unsubs.push(startInv({ backend, app: 'office', me: () => S.me, pname, canDelete: () => true, owner: () => isOwner(meP()), redraw: () => { if (S.tab === 'inv' || S.tab === 'wo') draw(); } }));
  S.unsubs.push(startWO({ backend, app: 'office', me: () => S.me, people: () => S.people, pname, draw, changed: draw, openAsset, go: t => { if (t.includes('#')) { RP.type = t.split('#')[1]; lsSet('dr-rp-type', RP.type); RP.out = null; t = t.split('#')[0]; } S.tab = t; lsSet('dr-admin-tab', t); drawNowForce(); } }));
  openPendingScan(s => { if (s.u) { const a = assetList().find(x => (x.unit || '').toLowerCase() === String(s.u).toLowerCase()); if (!a) return false; openAsset(a.id); return true; } return s.inv ? openBin(s.inv) : true; });   // a QR label scanned with a phone camera
  S.unsubs.push(startTickets({ backend, me: () => S.me, people: () => S.people, pname, sites: () => S.sites || {} }));
  S.timeUsers = () => timeUsersList();
  initTime({ backend, unsubs: S.unsubs, editPerson: x => personForm(x), owner: () => /^jody\b/i.test(((meP() || {}).name || '').trim()),   // erase tool: Jody only
    sites: () => S.sites || {}, me: () => S.me, people: () => S.people, pname, dialog, draw, tab: () => S.tab, company: () => S.company || {} });
  const sctx = { pname, backend, unsubs: S.unsubs, people: () => S.people, me: () => S.me, sites: () => S.sites || {}, routes: () => (S.routes || []).filter(r => !r.archived), units: () => assetList().map(a => ({ unit: a.unit, label: assetLabel(a) })),
    dialog, draw, tab: () => S.tab, company: () => S.company || {}, owner: () => /^jody\b/i.test(((meP() || {}).name || '').trim()),
    flhaEditor: el => flhaTab(el), nektarBrowse: k => nektarBrowse(k).catch(e => toast(errText(e), 'bad')),   // FLHA lists, shown inside Safety forms
    go: t => { S.tab = t; lsSet('dr-admin-tab', t); drawNowForce(); },
    corData: async (from, to) => { const L = await loadVisits(dayMs(from), nextDay(to)), nl = await backend.list('nlog', [['day', '>=', from], ['day', '<=', to]]), pre = await backend.list('preuse', [['day', '>=', from], ['day', '<=', to]]), pun = await backend.list('punches', [['inMs', '>=', dayMs(from)], ['inMs', '<', nextDay(to)]]).catch(() => []), mi = await backend.list('minsp', [['at', '>=', dayMs(from)], ['at', '<', nextDay(to)]]).catch(() => []);
      const solo = await backend.list('flhas', [['at', '>=', dayMs(from)], ['at', '<', nextDay(to)]]).catch(() => []);
      const vs = L.inRange.filter(v => v.status === 'done'), crewOf = x => (x.crew || [x.startBy || x.by]).filter(Boolean).map(pname).join(', ');
      // open: how COR stats opens a record when its row is tapped in a number's list
      return { open: { visit: id => openTickets(vs.filter(v => v.id === id), 'Field ticket'), solo: id => printSoloFlha(solo.find(x => x.id === id)), preuse: id => { const r = pre.find(x => x.id === id); if (r) printInspection(r); }, minsp: id => { const r = mi.find(x => x.id === id); if (!r) return; if (inspLoaded(id)) viewInsp(id); else printInsp(r); },
          nk: id => { const L = nl.filter(x => x.id === id); if (L[0] && L[0].kind === 'jw') return import('./jwapp.js').then(m => m.printJW(L, false, '', S.company || {})); nkPrint(L); } },
        // Nektar records behind a COR number: each one in full, or one summary table
        nkPrint: (ids, list, sub) => { const s = new Set(ids), L = nl.filter(x => s.has(x.id)).sort((a, b) => a.day.localeCompare(b.day) || a.at - b.at); if (!L.length) return; if (L[0].kind === 'jw') return import('./jwapp.js').then(m => m.printJW(L, list, sub, S.company || {})); if (list) return nkPrintList(L, L[0].kind, sub); if (L.length > 300) return toast(`${L.length} is too many at once. Click one month’s number instead, or print the list.`, 'bad'); nkPrint(L); },
        solo: solo.map(x => ({ id: x.id, k: ymdOf(x.at), t: x.where || '', who: crewOf(x) })), visits: vs.map(v => ({ id: v.id, k: ymdOf(v.startMs), flha: flhaOk(v.flha), t: (S.sites[v.siteId] || {}).name || 'Site visit', who: crewOf(v) })), nlog: nl.map(x => ({ id: x.id, k: x.day, kind: x.kind, t: x.site || x.job || '', who: x.by || '' })), preuse: pre.map(x => { const w = x.woId && allWOs().find(y => y.id === x.woId); return { id: x.id, k: x.day, t: (x.unit || '') + ((x.fails || []).length ? ' · ' + x.fails.length + ' defect' + (x.fails.length === 1 ? '' : 's') : ''), who: pname(x.by), def: (x.fails || []).length > 0, fixed: !!(w && ['done', 'closed'].includes(w.status)) }; }), punch: pun.filter(x => x.outMs && x.outMs > x.inMs).map(x => ({ k: ymdOf(x.inMs), pid: x.personId, h: Math.min(24, (x.outMs - x.inMs) / 36e5) })),
        minsp: mi.filter(x => x.status === 'done').map(x => { const w = x.woId && allWOs().find(y => y.id === x.woId); return { id: x.id, t: (x.unit || '') + (x.woNo ? ' → ' + x.woNo : ''), who: pname(x.by), k: ymdOf(x.at), bad: inspItems(x).some(i => i.v === 'A' || i.v === 'B'), wo: !!x.woId, fixed: !!(w && ['done', 'closed'].includes(w.status)) }; }) }; } };
  sctx.fleetStats = async (from, to) => { const lo = dayMs(from), hi = nextDay(to), act = assetList().filter(a => a.active !== false && a.status !== 'Sold / retired'), ws = allWOs();
    const fin = ws.filter(w => w.work && w.work.at >= lo && w.work.at < hi);
    return { assets: act.length, withSvc: act.filter(a => a.svcNext || a.svcNextHrs || a.svcNextKm).length, done: fin.length, sched: fin.filter(w => w.kind === 'scheduled').length, open: ws.filter(w => !['done', 'closed', 'cancelled'].includes(w.status)).length }; };
  sctx.auditNote = auditNote;
  sctx.putFile = async f => { const fid = backend.newId('sfiles'), r = await putFile(backend, fid, f); return { fileId: fid, parts: r.parts, name: f.name || 'scan', ftype: f.type || 'application/pdf', at: Date.now() }; };
  sctx.delFile = f => delFile(backend, f.fileId, f.parts);
  sctx.openFile = f => openDoc({ title: f.name, fileId: f.fileId, ftype: f.ftype });
  sctx.facts = onbFacts; const onbApi = { viewing: onbViewing, render: onbRender, count: onbCount, dash: onbDash, start: x => startOnboard(x).catch(e => toast(errText(e), 'bad')) };
  // Onboarding holds HR items (contacts, property, payroll deductions): only people with Admin access see it inside Safety.
  Object.defineProperty(sctx, 'onb', { get: () => modOk('admin') ? onbApi : null, configurable: true });
  sctx.planNote = planNote; sctx.planStats = planStats; sctx.planCopies = auditCopies;
  sctx.safetyMeta = safetyMeta; sctx.safetyLive = () => !!launchedOf(S.gmeta).sforms; sctx.incidentNew = rec => notifyIncident({ people: () => S.people, me: () => S.me, safetyLive: sctx.safetyLive }, rec); initSafety(sctx); initDocs(sctx); initCtl(sctx); initAudit(sctx); initOnboard(sctx); initPlan(sctx);
  setInterval(() => { if (S.tab === 'dash' || S.tab.startsWith('time')) draw(); }, 60000);
}
const running = () => S.events.filter(e => e.active === true).sort((a, b) => (a.startMs || 0) - (b.startMs || 0));
function ensureVisits(eid) {
  if (!eid || S.watchers[eid]) return;
  S.watchers[eid] = backend.watchList('visits', [['eventId', '==', eid]], vs => { S.visitsBy[eid] = vs; if (S.tab === 'dash' || S.tab === 'reports' || S.tab === 'my' || S.tab === 'events') draw(); });
  // Only real sign-ons: the person who tapped Start route is on the crew they signed on (someone who only opened the route isn't).
  S.watchers[eid + '-crews'] = backend.watchList('crews', [['eventId', '==', eid]], cs => { S.crewsBy[eid] = Object.fromEntries(cs.filter(c => !c.by || (c.crew || []).includes(c.by)).map(c => [c.routeId, c])); if (S.tab === 'dash' || S.tab === 'events') draw(); });
}
const visitsOf = eid => S.visitsBy[eid] || [];
const pname = id => (S.people.find(p => p.id === id) || {}).name || id || '';
const first = id => pname(id).split(' ')[0];
// A route closed on its own while the rest of the event keeps going: ev.closedR[routeId] = { at, by }.
const rClosed = (ev, rid) => !!(ev && ev.closedR && ev.closedR[rid]);
const evRoutes = ev => !ev ? [] : S.routes.filter(r => (ev.routes ? ev.routes.includes(r.id) : [ev.plowPlan || 'plow', 'sidewalk', 'day'].includes(r.plan)) && (!r.archived || ev.routes));
const stopsOf = r => (r.stops || []).map((st, i) => ({ ...st, n: i + 1, site: S.sites[st.siteId] })).filter(s => s.site);
const evById = id => S.events.find(e => e.id === id) || null;
const fileSafe = t => String(t).replace(/[\\/:*?"<>|]/g, '-');

/* Crew start time: when the office wants a crew rolling. Set when sending work out, changeable per route on the dashboard.
   It is separate from the Start button crews tap at each site. ev.callMs = whole event; ev.callBy[routeId] = one route's own time.
   Crew for tonight: ev.assign[routeId] (office's pick for this event only; the route's usual crew doesn't change).
   A quick job's route belongs only to that job, so its crew is just the route's members. */
const LATE_MS = 15 * 60e3;
const callOf = (ev, rid) => { if (!ev) return null; const b = ev.callBy || {}; return rid in b ? b[rid] : ev.callMs || null; };
const crewOf = (ev, r) => (!r.temp && ev && ev.assign && ev.assign[r.id]) || r.members || [];
// The people on a route for an event: who did visits, then who signed on, else the usual crew.
const rteCrewIds = (ev, r) => { const did = visitsOf(ev.id).filter(v => v.routeId === r.id).flatMap(v => v.crew && v.crew.length ? v.crew : [v.startBy]).filter(Boolean);
  const on = ((S.crewsBy[ev.id] || {})[r.id] || {}).crew || []; const ids = [...new Set([...did, ...on])]; return ids.length ? ids : crewOf(ev, r); };
const rteCrew = (ev, r) => rteCrewIds(ev, r).map(id => pname(id).split(' ')[0]).filter(Boolean).join(' & ');
const whenTxt = ms => !ms ? '' : new Date(ms).toDateString() === new Date().toDateString() ? t12(ms) : dayTime(ms);
// Start times are on the hour or half hour only: a date box plus a list of times.
const HALF = Array.from({ length: 48 }, (_, i) => i * 30);
const hmTxt = m => `${(Math.floor(m / 60) + 11) % 12 + 1}:${m % 60 ? '30' : '00'} ${m < 720 ? 'AM' : 'PM'}`;
const dateVal = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const halfHour = (ms, up) => { const d = new Date(ms); d.setSeconds(0, 0); const m = d.getMinutes(); d.setMinutes((up ? Math.ceil(m / 30) : Math.round(m / 30)) * 30); return d.getTime(); };
const readWhen = id => {
  const d = document.getElementById(id + 'D'), t = document.getElementById(id + 'T'); if (!t || t.value === '') return null;
  const base = d && d.value ? new Date(d.value + 'T00:00') : new Date(); base.setHours(0, +t.value, 0, 0); return base.getTime();
};
function whenField(id, ms) {
  const d = ms ? new Date(halfHour(ms)) : null, mins = d ? d.getHours() * 60 + d.getMinutes() : null;
  return `<label class="f" for="${id}T">Crew start time <span class="muted small">(optional: when the crew should be rolling. Not the same as the Start button they tap at each site)</span></label>
    <div class="two"><div><input id="${id}D" type="date" value="${d ? dateVal(d) : ''}" aria-label="Start date"></div>
      <div><select id="${id}T" data-whent="${id}" aria-label="Start time"><option value="">No start time</option>${HALF.map(m => `<option value="${m}" ${m === mins ? 'selected' : ''}>${hmTxt(m)}</option>`).join('')}</select></div></div>
    <div class="row small" style="gap:10px;margin:4px 0 2px">${[['now', 'Next half hour'], ['h1', 'In 1 hr'], ['h2', 'In 2 hrs'], ['5', '5:00 AM'], ['20', '8:00 PM'], ['x', 'Clear']].map(([k, l]) => `<button class="link" type="button" data-when="${id}" data-k="${k}">${l}</button>`).join('')}</div>`;
}
function wireWhen(root) {
  const set = (id, ms) => {
    const d = document.getElementById(id + 'D'), t = document.getElementById(id + 'T'); if (!t) return;
    if (ms) { const x = new Date(ms); d.value = dateVal(x); t.value = String(x.getHours() * 60 + x.getMinutes()); } else { d.value = ''; t.value = ''; }
    t.dispatchEvent(new Event('change'));
  };
  $$('[data-when]', root || document).forEach(b => b.onclick = () => {
    const k = b.dataset.k, now = Date.now();
    let ms = null;
    if (k === 'now') ms = halfHour(now, true); else if (k === 'h1') ms = halfHour(now + 3600e3); else if (k === 'h2') ms = halfHour(now + 7200e3);
    else if (k !== 'x') { const d = new Date(); d.setHours(+k, 0, 0, 0); if (d.getTime() < now - 30 * 60e3) d.setDate(d.getDate() + 1); ms = d.getTime(); }   // next 5 AM / 8 PM
    set(b.dataset.when, ms);
  });
  // Picking a time with no date means today.
  $$('[data-whent]', root || document).forEach(t => t.addEventListener('change', () => { const d = document.getElementById(t.dataset.whent + 'D'); if (t.value !== '' && d && !d.value) d.value = dateVal(new Date()); }));
}
/* A start time for one route: a half-hour list beside the route. Blank = the same time as all routes.
   The date comes from the main start time; a time earlier than the main one is taken as the next day (e.g. main 8:00 PM, route 2:00 AM). */
const minsOf = ms => { const d = new Date(halfHour(ms)); return d.getHours() * 60 + d.getMinutes(); };
const routeTimeSel = (rid, ms) => `<select data-rcall="${esc(rid)}" data-orig="${ms || ''}" aria-label="Start time for this route" style="width:auto;min-width:165px"><option value="">⏰ Same as all routes</option>${HALF.map(m => `<option value="${m}" ${ms && minsOf(ms) === m ? 'selected' : ''}>⏰ ${hmTxt(m)}</option>`).join('')}</select>`;
function routeTimes(root, baseId) {
  const base = readWhen(baseId), dEl = document.getElementById(baseId + 'D'), baseMin = base ? minsOf(base) : null, out = {};
  const day0 = dEl && dEl.value ? new Date(dEl.value + 'T00:00') : new Date(new Date().setHours(0, 0, 0, 0));
  $$('select[data-rcall]', root).forEach(sel => {
    if (sel.value === '') return;
    const m = +sel.value, o = +sel.dataset.orig || 0;
    if (o && minsOf(o) === m) { out[sel.dataset.rcall] = o; return; }   // unchanged: keep its own date
    const d = new Date(day0); d.setHours(0, m + (baseMin != null && m < baseMin ? 1440 : 0), 0, 0); out[sel.dataset.rcall] = d.getTime();
  });
  return out;
}
function wireRouteTimes(root) { $$('[data-rcall-all]', root).forEach(b => b.onclick = () => { $$('select[data-rcall]', root).forEach(x => { x.value = ''; }); toast('Every route uses the main start time'); }); }
/* ---------- Shell ---------- */
// Which module each tab and report group belongs to. Modules not turned on for staff yet show only for the Owner (see groups.js).
const TAB_MOD = { daily: 'dispatch', gift: 'dispatch', proj: 'dispatch', wx: 'dispatch', addrs: 'addresses', wlist: 'addresses', dash: 'dispatch', events: 'dispatch', routes: 'dispatch', sites: 'dispatch', reports: 'reports', emprep: 'admin', people: 'admin', data: 'admin', sdocs: 'sforms', sctl: 'sforms', jhsc: 'sforms', sforms: 'sforms', sdash: 'sforms', scor: 'sforms', saudit: 'sforms', simp: 'sforms', speople: 'sforms', contracts: 'contracts', po: 'po', podash: 'po', poacct: 'po', pocard: 'po', pocode: 'po', pobills: 'po', porep: 'po', inv: 'po', assets: 'assets', fdash: 'assets', wo: 'assets', minsp: 'assets', pre: 'assets', flha: 'dispatch', time: 'time' };
// Report groups are named after the sidebar modules, so a report is in the same place in the Reports Centre and in its module's Reports tab.
const RP_MOD = { 'Fleet & Shop': 'assets', Purchasing: 'po', 'Time Clock': 'time', Safety: 'sforms' };
const RP_OLD = { 'Snow & sites': 'Dispatch & Field Tickets', Time: 'Time Clock', 'Fleet & shop': 'Fleet & Shop' };   // tab names saved before the rename
// Reports that also show under another module's Reports tab (not repeated in the Reports Centre): Safety gets field tickets, Dispatch keeps FLHAs.
const RP_ALSO = { event: ['Safety'], site: ['Safety'], day: ['Safety'], flha: ['Dispatch & Field Tickets'] };
const rpGrp = r => r[3] || 'Dispatch & Field Tickets';
const inRpGrp = (r, g) => rpGrp(r) === g || (RP_ALSO[r[0]] || []).includes(g);
// Which module a tab belongs to: a module's own Reports tab goes with that module (Dispatch & Field Tickets reports with Dispatch).
const tabMod = t => t.startsWith('rep:') ? (RP_MOD[t.slice(4)] || 'dispatch') : TAB_MOD[baseTab(t)];
const meP = () => S.people.find(p => p.id === S.me);
const realOk = mod => !mod || canUse(S.gmeta, S.gcfg || groupsCfg(null), meP(), mod, true);
const lvl = mod => mod ? levelOf(S.gmeta, S.gcfg || groupsCfg(null), meP(), mod) : '';
const viewLvl = mod => ['view', 'approve'].includes(lvl(mod));
// Approve level (Time tab): only the first-level OK on a timesheet saves (tsheets, never the final approval).
const approveOk = (k, a) => { const one = (path, data) => /^tsheets\//.test(path || '') && !(data && (data.fin || data.snap)); return k === 'batch' ? (a[0] || []).every(o => o.op !== 'delete' && one(o.path, o.data)) : k !== 'del' && one(a[0], a[1]); };
const modOk = mod => realOk(mod) || isPreview(S.gmeta, meP());
// Preview people see a module they don't have yet, but nothing they do there saves.
const viewOnly = () => { const m = tabMod(S.tab) || (S.tab === 'poacct' ? 'po' : ''); return !!m && viewLvl(m) || !!m && !realOk(m) && isPreview(S.gmeta, meP()) || (['poacct', 'pocode', 'pobills'].includes(S.tab) && isPreview(S.gmeta, meP()) && !groupOf(S.gcfg || groupsCfg(null), meP()).poBooks); };
['set', 'update', 'del', 'batch'].forEach(k => { const f = backend[k].bind(backend); backend[k] = (...a) => { if (S.ident && viewOnly() && !(lvl(tabMod(S.tab)) === 'approve' && approveOk(k, a))) { toast(lvl(tabMod(S.tab)) === 'approve' ? 'You can approve timesheets here, but not change hours or settings' : viewLvl(tabMod(S.tab)) ? 'View only: you can’t change things here' : 'View only for now: nothing here saves yet', 'bad'); const e = new Error('View only for now'); e.code = 'view-only'; return Promise.reject(e); } return f(...a); }; });
const tabList = () => TABS.filter(([k]) => modOk(TAB_MOD[k]));
// Side menu: one entry per module; the module's pages show as tabs across the top. The first page is the module's home.
// 'time:<view>' is a Time clock page; 'rep:<group>' is the Reports page showing just that group's reports.
const NAV = [
  { k: 'my', icon: '🏠', label: 'My day', tabs: [['my', 'My day'], ['cal', 'Calendar'], ['msgs', 'Messages']] },
  { k: 'snow', icon: '🗺️', label: 'Dispatch & Jobs', get tabs() { return [['dash', 'Live dashboard'], ['events', 'Dispatch'], ['routes', 'Routes'], ['sites', 'Addresses'], ['daily', '🗓️ Daily tasks'], ['wx', 'Weather history'], ['rep:Dispatch & Field Tickets', 'Reports'], ...(Date.now() < GIFT_END && !giftArchived() ? [['gift', '🎁 Gift run']] : [])]; } },
  { k: 'time', icon: '⏱️', label: 'Time Clock', mod: 'time', tabs: [...TIME_VIEWS.filter(([v]) => v !== 'settings').map(([v, l]) => [v === 'dash' ? 'time' : 'time:' + v, l]), ['rep:Time Clock', 'Reports'], ['time:settings', 'Settings']] },
  { k: 'contracts', icon: '💲', label: 'Sales & Invoicing', mod: 'contracts', tabs: [['contracts', 'Contracts & billing']] },
  { k: 'proj', icon: '🏗️', label: 'Project Management', tabs: [['proj', 'Projects']] },
  { k: 'po', icon: '🧾', label: 'Purchasing', mod: 'po', tabs: [['podash', 'Dashboard'], ['po', 'Purchase orders'], ['pocard', 'Card receipts'], ['pocode', 'Coding review'], ['poacct', 'Credit cards'], ['pobills', 'Bills'], ['inv', 'Inventory'], ['rep:Purchasing', 'Reports']] },
  { k: 'fleet', icon: '🔧', label: 'Fleet & Shop', mod: 'assets', tabs: [['fdash', 'Dashboard'], ['assets', 'Assets'], ['minsp', 'Maintenance inspections'], ['wo', 'Work orders'], ['pre', 'Pre-use inspections'], ['rep:Fleet & Shop', 'Reports']] },
  { k: 'safety', icon: '🦺', label: 'Safety', tabs: [['sdash', 'Dashboard'], ['sforms', 'Safety forms'], ['sdocs', 'Documents'], ['sctl', 'Document control'], ['jhsc', 'H&S committee'], ['scor', 'COR stats'], ['saudit', 'COR audit'], ['simp', 'Action plan'], ['speople', 'Employee profiles'], ['rep:Safety', 'Reports'], ['flha', 'FLHA lists']] },
  { k: 'addr', icon: '📍', label: 'Address Book', tabs: [['addrs', 'Address Book'], ['wlist', 'Work List']] },
  { k: 'reports', icon: '📈', label: 'Reports Centre', get tabs() { return [['reports', 'Reports Centre'], ['emprep', 'Employee list'], ...(giftArchived() ? [['gift', `🎁 Gift run ${giftYear()} (archived)`]] : [])]; } },
  { k: 'admin', icon: '⚙️', label: 'Admin', tabs: [['people', 'Employees & access'], ['data', 'Import & backup']] },
];
// Pages opened from a Reports tab that have no tab of their own: they show under that Reports tab.
const TAB_UNDER = { porep: 'rep:Purchasing' };
const baseTab = t => t.startsWith('time') ? 'time' : t.startsWith('rep:') ? 'reports' : t;
// Credit cards tab: only the Owner, CFO and Office Manager groups (and owners), whatever else a group can do.
const cardsOk = () => { const p = meP(); return !!p && (isOwner(p) || ['owner', 'cfo', 'office'].includes(groupOf(S.gcfg || groupsCfg(null), p).id)); };
// Projects: Jody (owner), Art, Ryan and Dianna, all with full access.
const PROJ_PEOPLE = ['jody', 'art', 'ryan', 'dianna'];
const projOk = () => { const p = meP(); return !!p && (isOwner(p) || PROJ_PEOPLE.includes(S.me)); };
const navMods = () => NAV.filter(m => modOk(m.mod) && (m.k !== 'proj' || projOk())).map(m => ({ ...m, tabs: m.tabs.filter(([t]) => (t !== 'poacct' || cardsOk()) && (t !== 'pocard' || cardsOk() || crCanAdd()) && (t !== 'flha' || !modOk('sforms')) && modOk(tabMod(t)) && (!t.startsWith('rep:') || rtypesAll().some(r => inRpGrp(r, t.slice(4))))) })).filter(m => m.tabs.length);
const modOfTab = t => navMods().find(m => m.tabs.some(([k]) => k === t)) || navMods()[0];
const badge = k => k === 'events' && OO_TO_DISPATCH && modOk('contracts') && oneOffsToSetUp().length ? ` <span class="tag amber" title="Approved jobs to set up">${oneOffsToSetUp().length}</span>` : k === 'msgs' && msgNewReplies() ? ` <span class="tag red" title="New replies">${msgNewReplies()} new</span>` : k === 'my' && newTaskCount() + newNoticeCount() ? ` <span class="tag red" title="New tasks and notices">${newTaskCount() + newNoticeCount()} new</span>` : (k === 'pocode' || k === 'pobills') && poCanBooks() && acctCounts()[k.slice(2)] ? ` <span class="tag amber">${acctCounts()[k.slice(2)]}</span>` : k === 'fdash' && fleetNews() ? ` <span class="tag green" title="${fleetNews()} back in service in the last 2 days">${fleetNews()}</span>` : k === 'sdash' && safetyAlerts() ? ` <span class="tag red">${safetyAlerts()}</span>` : k === 'sforms' && safetyOpenCount() ? ` <span class="tag amber">${safetyOpenCount()}</span>` : k === 'po' && poBadge() ? ` <span class="tag amber">${poBadge()}</span>` : k === 'wo' && allWOs().filter(w => w.status === 'new').length ? ` <span class="tag amber">${allWOs().filter(w => w.status === 'new').length}</span>` : '';
const rtypes = () => RTYPES.filter(r => modOk(RP_MOD[rpGrp(r)]) || (RP_ALSO[r[0]] || []).some(g => modOk(RP_MOD[g])));
const rtypesAll = rtypes;
const TABS = [['dash', 'Live dashboard'], ['events', 'Dispatch'], ['sites', 'Addresses'], ['reports', 'Reports Centre'], ['contracts', 'Contracts'], ['po', 'Purchasing'], ['assets', 'Assets'], ['wo', 'Work orders'], ['routes', 'Routes'], ['time', 'Time'], ['people', 'People & PINs'], ['flha', 'Safety'], ['data', 'Import & backup']];
let drawQueued = false;
function draw() { if (drawQueued) return; drawQueued = true; requestAnimationFrame(() => { drawQueued = false; drawNow(); }); }
function drawNowForce() { const ae = document.activeElement; if (ae && ae.blur) ae.blur(); drawNow(); }
const isPhone = () => window.matchMedia && matchMedia('(max-width: 700px)').matches;
const OSUB = { my: 'Tasks, calendar', snow: 'Live dashboard, dispatch, routes', time: 'Hours, timesheets, time off', contracts: 'Contracts & billing', po: 'Purchase orders, bills, inventory',
  fleet: 'Assets, work orders, pre-use', safety: 'Forms, documents, COR', addr: 'Find a site, open the map', reports: 'Reports, employee list', admin: 'Employees, access, backup' };
// Phone home: what needs doing first (big rows), quick starts, then the modules.
function drawOfficeHome(mods, y) {
  const me = meP() || {}, hr = new Date().getHours(), fl = myFlags();
  app.innerHTML = `<div class="ohome"><div class="chhead"><h2>Good ${hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening'}${me.name ? ', ' + esc(me.name.split(' ')[0]) : ''}</h2></div>${noticesNewHTML()}
        <div class="chgrid">${mods.map(m => { const b = [...new Set(m.tabs.map(([k]) => badge(baseTab(k))).filter(Boolean))].join('');
      return `<button type="button" class="chtile${m.k === 'snow' && running().length ? ' hot' : ''}" data-mod="${m.k}"><span class="chi">${m.icon}</span><b>${esc(m.label)}</b><span>${esc(OSUB[m.k] || '')}</span>${b ? `<span>${b}</span>` : ''}</button>`; }).join('')}</div>
    <section class="otodo" id="otodo" aria-label="To do now"><h3>To do now</h3>${fl.length ? fl.map(f => `<button type="button" class="otrow ${f.color || 'amber'}" data-go="${esc(f.go || '')}"><b>${esc(String(f.n))}</b><span>${esc(f.label)}</span><i aria-hidden="true">›</i></button>`).join('')
      : '<div class="otdone">✓ You’re all caught up</div>'}</section>
    <section class="oquick" aria-label="Start something">${newOpts().map(([k, ic, l]) => `<button type="button" class="oqbtn" data-new="${k}"><span aria-hidden="true">${ic}</span>${esc(l)}</button>`).join('')}</section>
</div>${botBar('home')}`;
  $$('[data-mod]', app).forEach(b => b.onclick = () => { const m = mods.find(x => x.k === b.dataset.mod); S.ohome = false; S.tab = m.tabs[0][0]; lsSet('dr-admin-tab', S.tab); tabHome(baseTab(S.tab)); window.scrollTo(0, 0); drawNow(); });
  $$('.otrow[data-go]', app).forEach(b => b.onclick = () => { const t = b.dataset.go; S.ohome = false; S.tab = t; lsSet('dr-admin-tab', t); window.scrollTo(0, 0); drawNow(); });
  wireNotices(app); wireBot(); window.scrollTo(0, y);
}
// ＋ New: the things people start most from a phone.
function newOpts() {
  return [...(modOk('po') ? [['po', '🧾', 'New PO']] : []), ...(modOk('po') && crCanAdd() ? [['crc', '💳', 'Card receipt']] : []), ...(modOk('assets') ? [['wo', '🔧', 'Work order']] : []), ['msg', '💬', 'Message'], ['task', '✅', 'Task']];
}
function startNew(k) {
  const go = t => { S.ohome = false; S.tab = t; lsSet('dr-admin-tab', t); drawNow(); };
  if (k === 'po') { go('po'); setTimeout(() => newPOForm(), 50); }
  else if (k === 'wo') { go('wo'); setTimeout(() => newWOForm(), 50); }
  else if (k === 'crc') { go('pocard'); setTimeout(() => cardReceiptForm(), 50); }
  else if (k === 'msg') { go('msgs'); setTimeout(() => newMessage(), 50); }
  else if (k === 'task') { go('my'); setTimeout(() => newTaskForm(), 50); }
}
// Phone bottom bar: Home (with how many things need you), ＋ New, Messages.
function botBar(on) {
  if (!isPhone()) return '';
  const n = myFlags().reduce((a, f) => a + (+f.n || 0), 0), m = msgNewReplies() || 0;
  return `<nav class="obot noprint" aria-label="Quick">
    <button type="button" data-bot="home" aria-current="${on === 'home'}"><span aria-hidden="true">🏠</span>Home${n ? `<em>${n > 99 ? '99+' : n}</em>` : ''}</button>
    <button type="button" data-bot="new"><span aria-hidden="true">＋</span>New</button>
    <button type="button" data-bot="msgs" aria-current="${on === 'msgs'}"><span aria-hidden="true">💬</span>Messages${m ? `<em>${m}</em>` : ''}</button></nav>`;
}
function wireBot() {
  document.body.classList.toggle('hasbot', !!$('.obot', app));
  $$('[data-new]', app).forEach(b => b.onclick = () => startNew(b.dataset.new));
  $$('[data-bot]', app).forEach(b => b.onclick = () => { const k = b.dataset.bot;
    if (k === 'home') { if (S.ohome && isPhone() && $('#otodo')) return $('#otodo').scrollIntoView({ behavior: 'smooth', block: 'start' }); S.ohome = true; S.ohomeTab = S.tab; window.scrollTo(0, 0); drawNow(); }
    else if (k === 'msgs') { S.ohome = false; S.tab = 'msgs'; lsSet('dr-admin-tab', 'msgs'); window.scrollTo(0, 0); drawNow(); }
    else { const d = dialog('Start something', `<div class="onewgrid">${newOpts().map(([k2, ic, l]) => `<button type="button" class="oqbtn" data-nw="${k2}"><span aria-hidden="true">${ic}</span>${esc(l)}</button>`).join('')}</div>`, [{ label: 'Cancel' }]);
      $$('[data-nw]', d).forEach(x => x.onclick = () => { d.close(); startNew(x.dataset.nw); }); } });
}
function drawNow() {
  if (!S.ident || S.busy) return;
  { const ae0 = document.activeElement; if (ae0 && /INPUT|SELECT|TEXTAREA/.test(ae0.tagName) && !/^(checkbox|radio|button|submit)$/.test(ae0.type || '') && app.contains(ae0) && S.tab !== 'dash') return; } // don't wipe a form being typed in (a ticked box doesn't count)
  const y = window.scrollY, ae = document.activeElement, keepId = ae && ae.id && app.contains(ae) ? ae.id : null, caret = keepId && ae.selectionStart != null ? ae.selectionStart : null;
  if (!modOk(tabMod(S.tab))) S.tab = 'my';
  const mods = navMods(); if (!mods.some(m => m.tabs.some(([k]) => k === (TAB_UNDER[S.tab] || S.tab)))) S.tab = 'my';
  const mod = modOfTab(TAB_UNDER[S.tab] || S.tab); setPv(isPreview(S.gmeta, meP()));
  // On a phone: big module buttons like the crew app, then ‹ Home inside a module. Any jump to another tab (a link, My day) leaves the home screen.
  const phone = isPhone(); if (S.ohome && S.tab !== S.ohomeTab) S.ohome = false;
  if (phone && S.ohome) return drawOfficeHome(mods, y);
  app.innerHTML = `<div class="oshell${phone ? ' ophone' : ''}"><nav class="oside noprint" aria-label="Modules">${mods.map(m => `<button type="button" data-mod="${m.k}" aria-current="${m.k === mod.k}"><span class="ic">${m.icon}</span><span>${esc(m.label)}</span>${m.tabs.map(([k]) => badge(baseTab(k))).join('')}</button>`).join('')}</nav>
    <div class="omain">${phone ? `<div class="ohomebar noprint"><button class="btn sm" type="button" data-ohome>‹ Home</button><b>${mod.icon} ${esc(mod.label)}</b></div>` : ''}<nav class="otabs noprint" role="tablist"${mod.tabs.length < 2 ? ' hidden' : ''}>${mod.tabs.map(([k, l]) => `<button role="tab" type="button" data-tab="${k}" aria-selected="${S.tab === k}">${esc(l)}${badge(k)}</button>`).join('')}</nav>${viewOnly() ? `<div class="banner warn noprint" style="margin:8px 0">👀 <b>${lvl(tabMod(S.tab)) === 'approve' ? 'Approve only.' : 'View only.'}</b> ${lvl(tabMod(S.tab)) === 'approve' ? 'You can see everything here and give your OK on timesheets, but not change hours, absences or settings.' : viewLvl(tabMod(S.tab)) ? 'You can see everything here, but not change it. Ask the Owner if you need to.' : 'You can look around this module, but nothing you change here will save yet.'}</div>` : ''}${S.backTo && S.backTo.tab !== S.tab ? `<div class="obackbar noprint"><button class="btn" type="button" data-oback>‹ Back to ${esc(S.backTo.label)}</button></div>` : ''}<div id="pane"></div></div></div>`;
  if (phone) { app.insertAdjacentHTML('beforeend', botBar(S.tab === 'msgs' ? 'msgs' : '')); wireBot(); }
  const oh = $('[data-ohome]'); if (oh) oh.onclick = () => { S.ohome = true; S.ohomeTab = S.tab; window.scrollTo(0, 0); drawNow(); };
  const ob = $('[data-oback]'); if (ob) ob.onclick = () => { const bt = S.backTo; S.backTo = null; S.tab = bt.tab; lsSet('dr-admin-tab', S.tab); if (bt.view !== undefined) S.viewEventId = bt.view; drawNow(); setTimeout(() => window.scrollTo(0, bt.y || 0), 30); };
  $$('[data-mod]').forEach(b => b.onclick = () => { S.backTo = null; const m = mods.find(x => x.k === b.dataset.mod); S.tab = m.tabs[0][0]; lsSet('dr-admin-tab', S.tab); tabHome(baseTab(S.tab)); window.scrollTo(0, 0); drawNow(); });
  $$('[data-tab]').forEach(b => b.onclick = () => { S.backTo = null; S.tab = b.dataset.tab; lsSet('dr-admin-tab', S.tab); tabHome(baseTab(S.tab)); window.scrollTo(0, 0); drawNow(); });
  const selTab = $('[data-tab][aria-selected="true"]'); if (selTab && selTab.scrollIntoView && innerWidth < 600) selTab.scrollIntoView({ block: 'nearest', inline: 'nearest' });   // keep the open tab in view on a phone
  const pane = $('#pane');
  if (S.tab.startsWith('time')) timeTab(pane, S.tab.split(':')[1] || 'dash');
  else if (S.tab.startsWith('rep:')) reports(pane, S.tab.slice(4));
  else ({ dash, events, sites: sitesTab, addrs: addrBook, wlist: wlTab, reports, routes: routesTab, people, po: poTab, podash: poDash, poacct: acctTab, pocard: crTab, pocode: codeTab, pobills: billsTab, porep: poReportTab, wx: wxTab, inv: invTab, emprep: empListTab, my: myDayTab, cal: calTab, msgs: msgTab, assets: assetsTab, wo: woTab, minsp: inspTab, contracts: contractsTab, proj: projectsTab, gift: giftTab, daily: dailyTab, flha: flhaTab, sforms: safetyTab, sdocs: docsTab, sctl: ctlTab, jhsc: jhscTab, pre: preTab, fdash: fleetDash, sdash: safetyDash, scor: corTab, saudit: auditTab, simp: planTab, speople: profilesTab, data }[S.tab] || dash)(pane);
  window.scrollTo(0, y);
  if (keepId) { const el = document.getElementById(keepId); if (el) { el.focus({ preventScroll: true }); if (caret != null && el.setSelectionRange) el.setSelectionRange(caret, caret); } }
}

/* ---------- FLHA tab: the lists crews pick from, and the usual hazards for each task ---------- */
const FL_LISTS = [['tasks', 'Tasks', 'Which task each kind of route starts with is set further down.'], ['hazards', 'Hazards', ''], ['controls', 'Controls', ''],
  ['sev', 'Severity', 'Start each with its number, e.g. “1 Minor”.'], ['like', 'Likelihood', 'Start each with its letter, e.g. “B Possible”. Rating shows as 1B Possible.'], ['ppe', 'PPE', 'Crews see this list and confirm all of it with one tap.']];
function flhaTab(p) {
  const c = S.flha;
  const plans = [['sidewalk', 'Sidewalk routes'], ['plow', 'Plow routes'], ['drivelanes', 'Plow Drive Lanes Only'], ['sanding', 'Sanding routes'], ['day', 'Day crew routes'], ['heavy', 'Heavy Snow Site Checks'], ['checks', 'Site checks']];
  const svcs = [['plow', 'Quick job: Plow'], ['sidewalk', 'Quick job: Sidewalk'], ['sanding', 'Quick job: Sanding'], ['melt', 'Quick job: Apply ice melt'], ['checks', 'Quick job: Site check']];
  const tsel = (id, val) => `<select id="${id}">${c.tasks.map(t => `<option ${t === val ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const g = c.general || {};
  p.innerHTML = `<div class="card"><h2>FLHA (field level hazard assessment)</h2>
      <p class="small muted">Crews fill one out at every site before they can complete it: what they’re doing there, the general questions (one tap confirms all PPE), at least ${FLHA_MIN} hazards with a control and a rating, and everyone on the crew signs with a finger.
      The night’s first FLHA starts blank, so the crew fills it all in. From the second site on, they can tap “No change: same FLHA”, or “Something changed” to start from the last site’s FLHA and sign again.
      Crews can also type their own hazard or control. Each visit’s FLHA prints on its field ticket.</p></div>
    <div class="card"><h2>Lists</h2><p class="small muted">One item per line. Changes reach crews’ phones right away.</p>
      <div class="two">${FL_LISTS.map(([k, l, h]) => `<div><label class="f">${l}</label><textarea id="fl_${k}" rows="${Math.min(12, Math.max(4, c[k].length + 1))}" style="width:100%">${esc(c[k].join('\n'))}</textarea>${h ? `<div class="small muted">${h}</div>` : ''}</div>`).join('')}</div>
      <p class="row"><button class="btn primary" id="flSaveLists" type="button">Save lists</button><button class="btn" id="flReset" type="button">Put back the standard lists</button></p></div>
    <div class="card"><h2>Controls and rating for each hazard</h2><p class="small muted">After a crew picks a hazard, they only see the controls ticked here (they can still tap “Show all controls” or type their own). When they pick the control, the severity and likelihood fill in from what’s set here (they can change them). A hazard with nothing ticked shows every control. On one FLHA, each hazard and each control can only be used once.</p>
      <div id="flHc"></div>
      <p class="row"><button class="btn primary" id="flSaveHc" type="button">Save controls and ratings</button></p></div>
    <div class="card" hidden><h2>General answers to start with</h2><div class="two">
      <div><label class="f">Working alone</label><select id="flAlone">${['No', 'Yes'].map(x => `<option ${g.alone === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
      <div><label class="f">Muster point</label><input id="flMuster" value="${esc(g.muster || '')}"></div>
      <div><label class="f">Emergency response plan discussed</label><select id="flErp">${['Yes', 'No'].map(x => `<option ${g.erp === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
    </div><p class="row"><button class="btn primary" id="flSaveGen" type="button">Save</button></p></div>
    <div class="card" hidden><h2>Which task each route starts with</h2><div class="two">
      ${plans.map(([k, l]) => `<div><label class="f">${l}</label>${tsel('flp_' + k, c.taskByPlan[k])}</div>`).join('')}
      ${svcs.map(([k, l]) => `<div><label class="f">${l}</label>${tsel('fls_' + k, c.taskBySvc[k])}</div>`).join('')}
    </div><p class="row"><button class="btn primary" id="flSaveMap" type="button">Save</button></p></div>
    <div class="card" hidden><h2>Usual hazards for each task</h2><p class="small muted">What a crew’s FLHA starts with the first time they do that task on a phone. They can change it on site.</p>
      <label class="f">Task</label><select id="flT">${c.tasks.map(t => `<option ${t === S.flT ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
      <div id="flRows"></div>
      <p class="row"><button class="btn" id="flAddRow" type="button">+ Add a hazard</button><button class="btn primary" id="flSaveRows" type="button">Save usual hazards</button></p></div>`;
  if (!c.tasks.includes(S.flT)) S.flT = c.tasks[0];
  let rows = JSON.parse(JSON.stringify((c.defaults || {})[S.flT] || []));
  const sel = (list, v, i, k) => `<select data-fr="${i}" data-fk="${k}"><option value="">Pick…</option>${[...list, ...(v && !list.includes(v) ? [v] : [])].map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
  const paint = () => {
    while (rows.length < FLHA_MIN) rows.push({ h: '', c: '', s: '', l: '' });
    $('#flRows').innerHTML = rows.map((r, i) => `<div class="card" style="padding:8px 10px;margin:8px 0"><div class="row" style="justify-content:space-between"><b>Hazard ${i + 1}</b>${rows.length > FLHA_MIN ? `<button class="link" type="button" data-frm="${i}">Remove</button>` : ''}</div>
      <div class="two"><div><label class="f">Hazard</label>${sel(c.hazards, r.h, i, 'h')}</div><div><label class="f">Control</label>${sel(c.controls, r.c, i, 'c')}</div>
      <div><label class="f">Severity</label>${sel(c.sev, r.s, i, 's')}</div><div><label class="f">Likelihood</label>${sel(c.like, r.l, i, 'l')}</div></div></div>`).join('');
    $$('[data-fr]').forEach(el => el.onchange = () => { rows[+el.dataset.fr][el.dataset.fk] = el.value; });
    $$('[data-frm]').forEach(b => b.onclick = () => { rows.splice(+b.dataset.frm, 1); paint(); });
  };
  paint();
  const save = async data => { try { await backend.set('meta/flha', data, { merge: true }); toast('Saved'); } catch (e) { toast(errText(e), 'bad'); } };
  $('#flT').onchange = e => { S.flT = e.target.value; rows = JSON.parse(JSON.stringify((c.defaults || {})[S.flT] || [])); paint(); };
  $('#flAddRow').onclick = () => { rows.push({ h: '', c: '', s: '', l: '' }); paint(); };
  $('#flSaveRows').onclick = () => { const ok = rows.filter(flhaRowOk); if (ok.length < FLHA_MIN) return toast(`Fill in at least ${FLHA_MIN} full hazards`, 'bad'); save({ defaults: { ...(c.defaults || {}), [S.flT]: ok } }); };
  $('#flSaveLists').onclick = () => { const d = {}; for (const [k, l] of FL_LISTS) { d[k] = $('#fl_' + k).value.split('\n').map(x => x.trim()).filter(Boolean); if (!d[k].length) return toast(l + ' can’t be empty', 'bad'); } save(d); };
  $('#flReset').onclick = () => { if (confirm('Put back the standard lists, general answers and usual hazards? Your changes here will be replaced.')) save(JSON.parse(JSON.stringify(FLHA_DEFAULT))); };
  // Working copy: ticked controls and the rating of each hazard + control.
  const HC = Object.fromEntries(c.hazards.map(h => [h, [...((c.hc || {})[h] || [])]])), HR = Object.fromEntries(c.hazards.map(h => [h, Object.fromEntries(c.controls.map(x => { const r = flhaRate(c, h, x); return [x, [r.s, r.l]]; }))]));
  const opt = (list, v) => list.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
  const hcPaint = () => { $('#flHc').innerHTML = c.hazards.map((h, i) => { const on = HC[h]; return `<div style="padding:10px 0;border-top:1px solid var(--line)"><b>${esc(h)}</b>
      <div class="chips" style="margin-top:6px">${c.controls.map(x => `<label class="chip ${on.includes(x) ? 'on' : ''}" style="cursor:pointer"><input type="checkbox" data-hc="${i}" value="${esc(x)}" ${on.includes(x) ? 'checked' : ''} style="width:auto;margin-right:4px">${esc(x)}</label>`).join('')}</div>
      ${on.length ? `<table class="tbl" style="margin-top:6px;max-width:640px"><thead><tr><th>With this control</th><th>Severity</th><th>Likelihood</th></tr></thead><tbody>${on.map(x => `<tr><td>${esc(x)}</td>
        <td><select data-hr="${i}" data-c="${esc(x)}" data-k="0" style="width:auto"><option value="">Crew picks</option>${opt(c.sev, HR[h][x][0])}</select></td><td><select data-hr="${i}" data-c="${esc(x)}" data-k="1" style="width:auto"><option value="">Crew picks</option>${opt(c.like, HR[h][x][1])}</select></td></tr>`).join('')}</tbody></table>` : '<div class="small muted">No controls ticked: crews see every control and pick the rating themselves.</div>'}</div>`; }).join('');
    $$('[data-hc]').forEach(x => x.onchange = () => { const h = c.hazards[+x.dataset.hc]; HC[h] = c.controls.filter(y => y === x.value ? x.checked : HC[h].includes(y)); hcPaint(); });
    $$('[data-hr]').forEach(x => x.onchange = () => { HR[c.hazards[+x.dataset.hr]][x.dataset.c][+x.dataset.k] = x.value; }); };
  hcPaint();
  $('#flSaveHc').onclick = () => { const hc = {}, hr = {}; for (const h of c.hazards) { if (HC[h].length) hc[h] = HC[h]; const p = {}; for (const x of HC[h]) p[x] = HR[h][x]; if (HC[h].length) hr[h] = p; }
    backend.update('meta/flha', { hc, hr }).catch(() => backend.set('meta/flha', { hc, hr }, { merge: true })).then(() => toast('Saved'), e => toast(errText(e), 'bad')); };
  $('#flSaveGen').onclick = () => save({ general: { alone: $('#flAlone').value, erp: $('#flErp').value, muster: $('#flMuster').value.trim() } });
  $('#flSaveMap').onclick = () => save({ taskByPlan: Object.fromEntries(plans.map(([k]) => [k, $('#flp_' + k).value])), taskBySvc: Object.fromEntries(svcs.map(([k]) => [k, $('#fls_' + k).value])) });
}
// One FLHA on its own page (safety copy), printed from the field ticket window.
const flhaNos = (vs, tno) => { const w = vs.filter(v => flhaOk(v.flha)), base = tno.replace(/^FT-/, 'FLHA-');
  return Object.fromEntries(w.map((v, i) => [v.id, w.length > 1 ? `${base}-${i + 1}` : base])); };
function flhaPageHTML(v, tno, fno) {
  const f = v.flha, site = S.sites[v.siteId] || { name: v.siteId }, r = routeById(v.routeId), cfg = S.flha;
  const sigs = (f.signed || []).length ? `<div class="sgs" data-sigfrom="${esc(f.sigFrom || '')}" data-signed="${esc((f.signed || []).join(','))}"><span class="m">Signed by: ${(f.signed || []).map(id => esc(pname(id))).join(', ')}</span></div>` : '<p class="m">No signatures recorded.</p>';
  return `<section class="tk flpage">
    ${coHeaderHTML()}
    <div class="ttl"><h1>Field level hazard assessment</h1><div><b>${esc(fno || tno.replace(/^FT-/, 'FLHA-'))}</b><br>${esc(new Date(v.startMs).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }))}</div></div>
    <table class="site"><tr><th>Site</th><td><b>${esc(site.name)}</b></td><th>Job code</th><td>${esc(site.jobCode || '')}</td></tr>
      <tr><th>Address</th><td>${addrList(site.addresses).map(esc).join('<br>')}</td><th>Route</th><td>${esc(r ? r.label : '')}</td></tr>
      <tr><th>Completed</th><td>${esc(t12(f.at || v.startMs))} <span class="m">(site started ${esc(t12(v.startMs))})</span></td><th>Weather</th><td>${v.weather ? esc(wxText(v.weather)) : ''}</td></tr></table>
    <div class="tasks"><span class="lb">Tasks</span>${(f.tasks && f.tasks.length ? f.tasks : [f.task]).map(t => `<span class="pill">${esc(t)}</span>`).join('')}</div>
    <h2>General</h2>
    <div class="gen"><div><span>Working alone?</span><b>${esc(f.alone)}</b></div><div><span>PPE</span><b>${f.ppeOk !== false ? '✓ Confirmed' : 'Not confirmed'}</b></div><div><span>Muster point</span><b>${esc(f.muster || '')}</b></div><div><span>Emergency plan discussed?</span><b>${esc(f.erp)}</b></div></div>
    <p class="m">PPE: ${esc((cfg.ppe || []).join(' · '))}</p>
    <h2>Hazards and controls</h2>
    <table class="svc"><thead><tr><th style="width:5%">#</th><th>Hazard</th><th>Control</th><th style="width:14%">Severity</th><th style="width:15%">Likelihood</th></tr></thead><tbody>
      ${(f.rows || []).filter(flhaRowOk).map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.h)}${(cfg.hazards || []).includes(x.h) ? '' : ' <span class="m">(added by crew)</span>'}</td><td>${esc(x.c)}${(cfg.controls || []).includes(x.c) ? '' : ' <span class="m">(added by crew)</span>'}</td><td>${esc(x.s)}</td><td>${esc(x.l)}</td></tr>`).join('')}
    </tbody></table>
    <h2>Crew signatures</h2>${sigs}
    <footer><div class="m">Filled out and signed on the crew’s phones at the site. Times recorded automatically. Linked to field ticket ${esc(tno)}.</div></footer>
  </section>`;
}
// An FLHA done outside a route (flhas/{id}), printed on its own.
function printSoloFlha(x) {
  if (!x) return; const f = x.flha || {}, cfg = S.flha, no = 'FLHA-' + new Date(x.at).toISOString().slice(2, 10).replace(/-/g, '') + '-' + x.id.slice(-4).toUpperCase();
  const html = `<section class="pg">${pkHeader('Field level hazard assessment', esc(no) + ' · ' + esc(new Date(x.at).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })) + ' ' + esc(t12(x.at)))}
    ${pkTable([['Where', x.where || ''], ['Job code', x.jobCode || ''], ['Route', 'Not on a route'], ['Crew', (x.crew || [x.by]).map(pname).join(', ')], ['Tasks', (f.tasks && f.tasks.length ? f.tasks : [f.task]).join(' + ')], ['Working alone?', f.alone || ''],
      ['PPE', f.ppeOk !== false ? '✓ Confirmed (' + (cfg.ppe || []).join(', ') + ')' : 'Not confirmed'], ['Muster point', f.muster || ''], ['Emergency plan discussed?', f.erp || '']])}
    <h2>Hazards and controls</h2><table class="t"><thead><tr><th>#</th><th>Hazard</th><th>Control</th><th>Severity</th><th>Likelihood</th></tr></thead><tbody>${(f.rows || []).filter(flhaRowOk).map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.h)}</td><td>${esc(r.c)}</td><td>${esc(r.s)}</td><td>${esc(r.l)}</td></tr>`).join('')}</tbody></table>
    <h2>Crew signatures</h2><div style="display:flex;flex-wrap:wrap;gap:18px">${(x.sigs || []).map(g => `<div><img src="${g.img}" alt="" style="height:50px;display:block"><div style="border-top:1px solid #999;font-size:11px">${esc(g.name)} · ${esc(t12(g.at))}</div></div>`).join('') || '<p>No signatures recorded.</p>'}</div>
    <p style="color:#666;font-size:10.5px;margin-top:14px">Filled out and signed on the crew’s phones. Not on a dispatched route. Times recorded automatically.</p></section>`;
  pkPrint(no, html);
}
// FLHA as text for reports, and as a block for field tickets.
const flhaText = f => !f ? '' : `${f.task}: ` + (f.rows || []).filter(flhaRowOk).map(r => `${r.h} (${r.c}, ${r.s}, ${r.l})`).join('; ');
function flhaTicketHTML(v, fno) {
  const f = v.flha; if (!f || !flhaOk(f)) return '';
  return `<div class="fl"><b>FLHA${fno ? ' ' + esc(fno) : ''}</b> · ${esc(f.task)} · ${esc(t12(f.at || v.startMs))}
    <div class="m">Working alone: ${esc(f.alone)} · PPE: ${f.ppeOk ? 'all confirmed' : esc((f.ppe || []).join(', ') || 'not confirmed')} · Muster point: ${esc(f.muster || '')} · Emergency plan discussed: ${esc(f.erp)}</div>
    <table class="flt"><thead><tr><th>Hazard</th><th>Control</th><th>Severity</th><th>Likelihood</th></tr></thead><tbody>${(f.rows || []).filter(flhaRowOk).map(r => `<tr><td>${esc(r.h)}</td><td>${esc(r.c)}</td><td>${esc(r.s)}</td><td>${esc(r.l)}</td></tr>`).join('')}</tbody></table>
    ${(f.signed || []).length ? `<div class="sgs" data-sigfrom="${esc(f.sigFrom || '')}" data-signed="${esc((f.signed || []).join(','))}"><span class="m">Signed by: ${(f.signed || []).map(id => esc(pname(id))).join(', ')}</span></div>` : ''}</div>`;
}
/* ---------- Dialog ---------- */
function dialog(title, body, buttons) {
  const d = $('#dlg'); $('#dlgH').textContent = title; $('#dlgB').innerHTML = body;
  { const x = document.createElement('button'); x.type = 'button'; x.className = 'dlgx'; x.setAttribute('aria-label', 'Close'); x.title = 'Close'; x.textContent = '✕'; x.onclick = () => d.close(); $('#dlgH').appendChild(x); } const f = $('#dlgF'); f.innerHTML = '';
  for (const b of buttons) {
    const el = document.createElement('button'); el.type = 'button'; el.className = 'btn ' + (b.cls || ''); el.textContent = b.label;
    if (b.two) twoTap(el, b.two, () => b.run(d)); else el.onclick = () => b.run ? b.run(d) : d.close();
    f.appendChild(el);
  }
  if (!d.open) d.showModal();
  return d;
}

/* ---------- Live dashboard ---------- */
function routeStats(r, vis, ev) {
  const list = evStops(ev, r, S.sites), stops = list.filter(s => !s.skip), vi = visitIndex(vis.filter(v => v.routeId === r.id));
  // A stop sent back to do again on this route (s.since) only counts visits from then; the earlier one shows as done earlier.
  const vOf = s => (vi[r.id + '|' + s.siteId] || []).filter(v => !s.since || (v.startMs || 0) >= s.since);
  const all = vis.filter(v => v.routeId === r.id && v.status !== 'cancelled');
  const open = all.find(v => v.status === 'open');
  const done = stops.filter(s => vOf(s).some(v => v.status === 'done'));
  const last = Math.max(0, ...all.map(v => Math.max(v.startMs || 0, v.endMs || 0)));
  const latest = all.slice().sort((a, b) => (b.startMs || 0) - (a.startMs || 0))[0];
  const flags = [];
  if (open && !open.pausedAt && onMs(open) > OPEN_FLAG_MS) flags.push(['red', `Open ${dur(onMs(open))}`]);
  if (open && open.pausedAt) flags.push(['amber', `⏸ Paused since ${t12(open.pausedAt)}`]);
  const short = all.filter(v => v.status === 'done' && onMs(v) < SHORT_MS).length; if (short) flags.push(['amber', `${short} under 5 min`]);
  const nogps = all.filter(v => v.status === 'done' && (!v.startGeo || !v.endGeo)).length; if (nogps) flags.push(['amber', `${nogps} no GPS`]);
  const far = all.filter(v => { const s = S.sites[v.siteId]; const d = metres(s, v.endGeo); return v.status === 'done' && d != null && d > FAR_M; }).length; if (far) flags.push(['amber', `${far} finished far from site`]);
  vis.filter(v => v.routeId === r.id && v.status === 'cancelled' && v.cancelWhy).forEach(v => flags.push(['red', `Cancelled at ${(S.sites[v.siteId] || {}).name || 'a site'}: ${v.cancelWhy}`]));
  const nextS = stops.find(s => !vOf(s).some(v => v.status === 'done') && !(open && open.siteId === s.siteId));
  return { list, stops, vOf, all, open, done, last, latest, flags, nextS };
}
/* Dispatch helpers: planned pace, shift length, monthly service count, client calls. */
const BEHIND_MS = 45 * 60e3, GAP_MS = 6 * 3600e3, SHIFT_WARN = 14 * 3600e3, SHIFT_MAX = 16 * 3600e3;
const FLEET = ['524P wheel loader', '344L wheel loader', 'F450 plow truck', 'GMC 3500 plow truck', 'Cat 262D', 'Cat 242D', 'John Deere 333E', 'John Deere 244L #1', 'John Deere 244L #2'];
const mid = s => s.lo == null || s.lo === '' ? null : (+s.lo + +(s.hi ?? s.lo)) / 2 * 3600e3;
// Planned pace: from sign-on (or first site), how far behind the planned hours the crew is, and when it should finish by plan.
function pace(st, ci) {
  if (!st.stops.length || st.stops.some(s => mid(s) == null) || st.done.length === st.stops.length) return null;
  // Start of the crew's current stretch on this route: back from now to the last 6-hour break.
  const ts = [ci && ci.at, ...st.all.flatMap(v => [v.startMs, v.endMs])].filter(Boolean).sort((a, b) => a - b); if (!ts.length) return null;
  let ref = ts[ts.length - 1]; for (let i = ts.length - 1; i > 0; i--) { if (ts[i] - ts[i - 1] > GAP_MS) break; ref = ts[i - 1]; }
  const doneIds = new Set(st.done.map(s => s.siteId)), openS = st.open && st.stops.find(s => s.siteId === st.open.siteId);
  const openPart = openS ? Math.min(Date.now() - st.open.startMs, mid(openS)) : 0;
  const doneMs = st.done.reduce((a, s) => a + mid(s), 0);
  const leftMs = st.stops.filter(s => !doneIds.has(s.siteId)).reduce((a, s) => a + mid(s), 0) - openPart;
  return { lag: Date.now() - ref - doneMs - openPart, eta: Date.now() + Math.max(0, leftMs) };
}
// When each person's current shift started: their sign-ons and site visits in running events, back to the last 6-hour break.
function shiftStarts() {
  const acts = {}, add = (id, t) => { if (id && t) (acts[id] = acts[id] || []).push(t); }, since = Date.now() - 36 * 3600e3, out = {};
  for (const e of running()) {
    for (const c of Object.values(S.crewsBy[e.id] || {})) for (const id of c.crew || []) add(id, c.at);
    for (const v of visitsOf(e.id)) if (v.status !== 'cancelled') for (const id of (v.crew || [v.startBy])) { add(id, v.startMs); add(id, v.endMs); }
  }
  for (const [id, ts] of Object.entries(acts)) {
    const t = ts.filter(x => x >= since).sort((a, b) => a - b); if (!t.length || Date.now() - t[t.length - 1] > GAP_MS) continue;
    let s0 = t[t.length - 1]; for (let i = t.length - 1; i > 0; i--) { if (t[i] - t[i - 1] > GAP_MS) break; s0 = t[i - 1]; }
    out[id] = s0;
  }
  return out;
}
// Services this month at a site, counted separately for plow, sidewalk and sanding (each contract has its own limit).
// Each snow event / quick job with a completed visit counts once per type. Day Crew 1D counts as plow, sidewalk and sanding; site checks don't count.
// Drive lanes only, then the full plow that cleans up after it, count as ONE plow service (more drive-lane passes before that full plow join it too).
const SVC = { plow: 'Plow', sidewalk: 'Sidewalk', sanding: 'Sanding' };
// Other quick-job types: shown on tickets and reports, but not counted toward the monthly plow/sidewalk/sanding services.
const QJ_EXTRA = { checks: 'Site check', melt: 'Apply ice melt' };
// Quick job: what the crew is doing (task) and how it's billed, picked separately.
const QJ_DESC = { plow: 'Parking lots and drive lanes', sidewalk: 'Walks, entrances and stairs', sanding: 'Sand / ice control on lots', melt: 'Ice melt on walks and entrances', checks: 'Inspect the site and report', other: 'Anything else' };
const QJ_TASKS = [['plow', 'Plowing'], ['sidewalk', 'Sidewalk clearing'], ['sanding', 'Sanding'], ['melt', 'Ice melt only'], ['checks', 'Site check'], ['other', 'Other work']];
const QJ_BILL = [['contract', 'Contract service: counts toward the monthly services'], ['extra', 'Extra billing: bill on top of the contract'], ['nocharge', 'No charge: call-back or warranty'], ['none', 'Not on a Contract - On Call Basis']];
const BILL_NOTE = { extra: 'Extra service: billed separately', nocharge: 'No charge' };
// A quick job can have more than one task (e.g. plow and sand): r.svcs, with r.svc = the first one for older screens.
const qjSvcs = r => r && r.svcs && r.svcs.length ? r.svcs : r && r.svc ? [r.svc] : [];
// oc: an on-call contract also counts quick jobs billed "Not on a contract – on call".
// A site added to a running quick job can be billed differently from the job (stop.bill). billOf/rFor give the billing for one site.
const billOf = (r, siteId) => { const st = r && r.plan === 'quick' && siteId && (r.stops || []).find(x => x.siteId === siteId); return (st && st.bill) || (r && r.bill) || ''; };
// A quick job site can have its own billing (stop.bill) and its own work (stop.svcs, e.g. sanding only): rFor gives the job as it applies to that site.
const sameSvcs = (a, b) => (a || []).slice().sort().join() === (b || []).slice().sort().join();
const rFor = (r, siteId) => { if (!r || r.plan !== 'quick' || !siteId) return r; const st = (r.stops || []).find(x => x.siteId === siteId); if (!st) return r;
  let o = r; if (st.bill && st.bill !== r.bill) o = { ...o, bill: st.bill }; if (st.svcs && st.svcs.length && !sameSvcs(st.svcs, qjSvcs(r))) o = { ...o, svcs: st.svcs, svc: st.svcs[0] }; return o; };
const mixedBill = r => !!r && r.plan === 'quick' && (r.stops || []).some(x => (x.bill && x.bill !== r.bill) || (x.svcs && x.svcs.length && !sameSvcs(x.svcs, qjSvcs(r))));
const svcDiff = (r, siteId) => { const st = r && r.plan === 'quick' && (r.stops || []).find(x => x.siteId === siteId); return st && st.svcs && st.svcs.length && !sameSvcs(st.svcs, qjSvcs(r)) ? st.svcs : null; };
const svcNames = ks => ks.map(k => (QJ_TASKS.find(t => t[0] === k) || [k, k])[1]).join(' + ');
const kindsOf = (r, oc, ms) => !r ? [] : r.svc !== undefined && r.plan === 'quick' ? (!r.bill || r.bill === 'contract' || (oc && r.bill === 'none') ? qjSvcs(r).filter(k => SVC[k]) : []) : ({ sidewalk: ['sidewalk'], plow: ['plow'], drivelanes: ['plow'], sanding: ['sanding'], day: dayKinds(ms) }[r.plan] || []);
const maxOf = (siteId, kind) => { const mm = (S.sites[siteId] || {}).monthMax; return mm && typeof mm === 'object' ? +mm[kind] || 0 : 0; };
function svcInfo(siteId, eid, kind, vis = S.monthVis, oc = false) {   // vis: that month's visits (reports pass older months)
  const evs = {};   // eventId -> { t: first completed visit, full: had more than drive lanes }
  for (const v of vis) {
    if (v.siteId !== siteId || v.status !== 'done' || !evById(v.eventId)) continue;
    const r = rFor(S.routes.find(x => x.id === v.routeId), v.siteId), ev0 = evById(v.eventId);
    // Site checks (follow-behind, or site checks & touch-ups on any route) count as a sanding service only when the crew said they sanded.
    const ks = ev0.touch || (r && r.plan === 'checks') ? [...kindsOf(r, oc, v.startMs).filter(k => k !== 'sanding'), ...(v.sanded ? ['sanding'] : [])] : kindsOf(r, oc, v.startMs);
    if (!ks.includes(kind)) continue;
    const e = evs[v.eventId] = evs[v.eventId] || { t: Infinity, full: false };
    e.t = Math.min(e.t, v.startMs || 0); if (kind !== 'plow' || r.plan !== 'drivelanes') e.full = true;
  }
  const nos = {}, dates = []; let n = 0, waiting = false;   // waiting: drive lanes done, full plow still to come
  for (const [id, e] of Object.entries(evs).sort((a, b) => a[1].t - b[1].t)) {
    if (!waiting) { n++; dates.push(e.t); }
    waiting = !e.full; nos[id] = n;
  }
  const max = maxOf(siteId, kind), no = nos[eid] ?? null;
  return { k: kind, no, count: n, max, extra: !!(max && no && no > max), dates };
}
// This visit's service number for each type its route does.
const svcFor = (siteId, eid, r, vis) => kindsOf(rFor(r, siteId), false, (evById(eid) || {}).startMs).map(k => svcInfo(siteId, eid, k, vis)).filter(x => x.no);
const svcText = x => `${SVC[x.k]} ${x.no} this month${x.max ? ` (${x.max} incl.)` : ''}`;
// Month so far for a site, all three types.
const svcSummary = siteId => Object.keys(SVC).map(k => svcInfo(siteId, null, k)).filter(x => x.count || x.max)
  .map(x => `${SVC[x.k]} ${x.count}${x.max ? ' of ' + x.max : ''}${x.max && x.count > x.max ? ` (<b style="color:var(--warn)">${x.count - x.max} extra</b>)` : ''}`).join(' · ') || 'no services yet';
const openCalls = siteId => S.calls.filter(c => c.open && (!siteId || c.siteId === siteId));

function dash(p) {
  const view = S.viewEventId ? evById(S.viewEventId) : null;
  const list = view ? [view] : running();
  S.shift = shiftStarts();
  const callsCard = '';   // client call logging was taken out (too slow for dispatch); a job's Reason covers call-backs and complaints
  if (!list.length) {
    const lastEv = S.events[0];
    p.innerHTML = giftDashHTML() + dailyDashHTML() + `<div class="card"><h2>No snow event running</h2><p>Start one on the <b>Dispatch</b> tab. Crews see their routes as soon as it starts.</p>
      ${lastEv ? `<p><button class="link" id="seeLast" type="button">See the last one: ${esc(lastEv.name)}</button></p>` : ''}</div>${callsCard}`;
    const sl = $('#seeLast'); if (sl) sl.onclick = () => { S.viewEventId = lastEv.id; ensureVisits(lastEv.id); drawNow(); };
    wireCalls(p); wireGiftDash(p);
    return;
  }
  const long = Object.entries(S.shift).map(([id, t]) => [id, Date.now() - t]).filter(([, ms]) => ms > SHIFT_WARN).sort((a, b) => b[1] - a[1]);
  p.innerHTML = (view ? '' : giftDashHTML() + dailyDashHTML()) + (view ? `<p class="noprint"><button class="link" id="backLive" type="button">← Back to the running snow events</button></p>` : '') +
    (view ? '' : coverHTML()) + (long.length && !view ? `<div class="banner warn" style="margin-bottom:10px">⚠ Long shifts: ${long.map(([id, ms]) => `<b>${esc(pname(id))}</b> ${dur(ms)}`).join(' · ')} <span class="small">(${dur(SHIFT_WARN)}+ since their last 6-hour break)</span></div>` : '') +
    `<div class="card noprint dashfind" style="padding:10px 12px"><div class="row" style="gap:8px;align-items:center"><input id="dashFind" style="flex:1" type="search" placeholder="🔍 Find a site: name, client or address" value="${esc(dashFind)}" autocomplete="off">${view ? '' : '<button class="btn" type="button" id="whereAll">👥 Where’s everyone</button>'}</div><div id="dashHits">${dashHits(list)}</div></div>` + (view ? '' : callsCard) + list.map(ev => {
    const rs = evRoutes(ev), vis = visitsOf(ev.id), live = ev.active === true, allNote = (ev.notes || {})['*'];
    const tot = rs.reduce((a, r) => { const st = routeStats(r, vis, ev); a.d += st.done.length; a.t += st.stops.length; a.o += st.open ? 1 : 0; return a; }, { d: 0, t: 0, o: 0 });
    return `<section style="margin-bottom:22px"><div class="row" style="justify-content:space-between;margin:6px 0"><div><h2 style="margin:0">${esc(ev.name || 'Snow event')}${reasonTag(ev)}</h2>${ev.reasonNote ? `<div class="small"><b>Customer said:</b> ${esc(ev.reasonNote)}</div>` : ''}
        <div class="muted small">${live ? '<b style="color:var(--ok)">● Running</b>' : 'Ended ' + esc(dayTime(ev.endMs))} · started ${esc(dayTime(ev.startMs))} by ${esc(first(ev.startedBy))} · ${rs.length} route${rs.length === 1 ? '' : 's'}${ev.callMs ? ` · <b>crews start ${esc(whenTxt(ev.callMs))}</b>` : ''}</div>
        ${ev.snowCm != null ? `<div class="small">❄ <b>${esc(ev.snowCm)} cm</b> snowfall</div>` : ''}
        ${allNote ? `<div class="small" style="margin-top:2px">📝 <b>Note to all crews:</b> ${esc(allNote.text)}</div>` : ''}</div>
        <div class="row" style="align-items:center"><div class="muted"><b>${tot.d} of ${tot.t}</b> ${ev.prio && !ev.prioAll ? '⭐ priority ' : ''}sites done · ${tot.o} crew${tot.o === 1 ? '' : 's'} on site now</div>${live ? `<button class="btn sm noprint" type="button" data-evd="${esc(ev.id)}">Event details</button>` : ''}</div></div>
      ${ev.prio && !ev.prioAll && live ? `<div class="pribar"><div><b>⭐ Priority pass:</b> crews have only the priority sites so far (${tot.d} of ${tot.t} done). The rest of each route waits until you send it.</div><div class="row" style="gap:6px"><button class="btn" type="button" data-priedit="${esc(ev.id)}">⭐ Change priority sites</button><button class="btn primary" type="button" data-prirest="${esc(ev.id)}">Send out the rest</button></div></div>`
        : ev.prio && ev.prioAll ? `<div class="small muted" style="margin:2px 0 6px">⭐ Priority sites went first · the rest was sent ${esc(dayTime(ev.prioAll))}</div>` : ''}
      ${['quick', 'plow', 'drivelanes', 'sanding', 'sidewalk', 'heavy', 'day', 'checks'].map(pl => { const l = rs.filter(r => r.plan === pl); if (!l.length) return '';
        return `<h3>${esc(PLANS[pl].label)}</h3><div class="grid">${l.map(r => routeCard(r, ev)).join('')}</div>`; }).join('')}</section>`;
  }).join('');
  const bl = $('#backLive'); if (bl) bl.onclick = () => { S.viewEventId = null; drawNow(); };
  const wa = $('#whereAll'); if (wa) wa.onclick = () => whereEveryone();
  const wire = () => {
    $$('[data-rd]', p).forEach(b => b.onclick = () => routeDetail(b.dataset.rd, b.dataset.ev));
    $$('[data-hcall]', p).forEach(b => b.onclick = () => callForm(b.dataset.hcall));
  };
  $$('[data-qadd]', p).forEach(b => b.onclick = () => addForm(S.routes.find(x => x.id === b.dataset.qadd), null, evById(b.dataset.ev)));
  $$('[data-crewf]', p).forEach(b => b.onclick = () => crewForm(b.dataset.crewf, b.dataset.ev));
  $$('[data-rclose]', p).forEach(b => { const ev = evById(b.dataset.ev), r = S.routes.find(x => x.id === b.dataset.rclose); if (!ev || !r) return;
    const op = visitsOf(ev.id).find(v => v.routeId === r.id && v.status === 'open');
    if (op) { b.onclick = () => toast(`${first(op.startBy)} is still on site at ${siteNm(op.siteId)}. Close the route when they finish (or close their visit in Details & fixes).`, 'bad'); return; }
    twoTap(b, `Tap again: close ${r.label} only`, async () => { try { await backend.update('events/' + ev.id, { closedR: { ...(ev.closedR || {}), [r.id]: { at: Date.now(), by: S.me } }, mods: modsData(ev.id, { [r.id]: m => logMod(m, 'close') }) });
      const left = evRoutes(ev).filter(x => x.id !== r.id && !rClosed(ev, x.id)).length; toast(left ? `${r.label} closed · ${left} route${left > 1 ? 's' : ''} still out` : `${r.label} closed · that was the last route: end the event on Dispatch when you’re ready`); } catch (e) { toast(errText(e), 'bad'); } }); });
  $$('[data-ropen]', p).forEach(b => b.onclick = async () => { const ev = evById(b.dataset.ev), rid = b.dataset.ropen, r = S.routes.find(x => x.id === rid); if (!ev) return;
    const other = running().find(e => e.id !== ev.id && evRoutes(e).some(x => x.id === rid) && !rClosed(e, rid)); if (other) return toast(`${r ? r.label : 'That route'} is out in ${other.name} now`, 'bad');
    const c = { ...(ev.closedR || {}) }; const was = c[rid]; delete c[rid]; try { await backend.update('events/' + ev.id, { closedR: c, mods: modsData(ev.id, { [rid]: m => logMod(m, 'reopen', null, was ? { closedAt: was.at, closedBy: was.by } : {}) }) }); toast(`${r ? r.label : 'Route'} reopened`); } catch (e) { toast(errText(e), 'bad'); } });
  $$('[data-sendhelp]', p).forEach(b => b.onclick = () => sendHelp(b.dataset.ev, b.dataset.sendhelp));
  $$('[data-dualfix]', p).forEach(b => b.onclick = () => dualFix(b.dataset.dualfix));
  $$('[data-mok]', p).forEach(b => b.onclick = () => { const [e, id] = b.dataset.mok.split('|'); missOkForm(e, id); });
  $$('[data-mokr]', p).forEach(b => b.onclick = () => { const [e, ids] = b.dataset.mokr.split('|'); missOkForm(e, null, ids.split(',')); });
  $$('[data-note]', p).forEach(b => b.onclick = () => noteForm(b.dataset.ev, b.dataset.note));
  $$('[data-evd]', p).forEach(b => b.onclick = () => eventForm(b.dataset.evd));
  $$('[data-priedit]', p).forEach(b => b.onclick = () => priEdit(b.dataset.priedit));
  $$('[data-prirest]', p).forEach(b => b.onclick = () => sendRest(b.dataset.prirest));
  const f = $('#dashFind'); f.oninput = () => { dashFind = f.value; $('#dashHits').innerHTML = dashHits(list); wire(); };
  wire(); wireCalls(p); wireGiftDash(p);
}
// Where is a site tonight? Status on every route it's on in the shown snow event(s), with who did it and when.
let dashFind = '';
function dashHits(list) {
  const words = dashFind.toLowerCase().split(/\s+/).filter(Boolean); if (!words.length) return '';
  const hits = Object.values(S.sites).filter(s => { const hay = [s.name, s.owner || '', s.jobCode || '', ...addrList(s.addresses)].join(' ').toLowerCase(); return words.every(w => hay.includes(w)); }).slice(0, 10);
  if (!hits.length) return '<p class="small muted" style="margin:8px 0 0">No site matches.</p>';
  return '<div style="margin-top:6px">' + hits.map(s => {
    const rows = list.flatMap(ev => evRoutes(ev).map(r => [r, evStops(ev, r, S.sites).find(x => x.siteId === s.id)]).filter(([, x]) => x).map(([r, x]) => {
      const vs = visitsOf(ev.id).filter(v => v.routeId === r.id && v.siteId === s.id && v.status !== 'cancelled').sort((a, b) => a.startMs - b.startMs);
      const open = vs.find(v => v.status === 'open'), done = vs.filter(v => v.status === 'done');
      const who = v => esc((v.crew || [v.startBy]).map(first).join(', '));
      const wx = v => v.weather ? ' · ' + esc(wxText(v.weather, true)) : '';
      const status = open ? `<b style="color:var(--accent)">On site</b> since ${t12(open.startMs)} (${dur(Date.now() - open.startMs)}) · ${who(open)}${wx(open)}`
        : done.length ? done.map((v, i) => `<b style="color:var(--ok)">✓ ${done.length > 1 ? 'Visit ' + (i + 1) : 'Done'}</b> ${t12(v.startMs)}–${t12(v.endMs)} · ${duronMs(v)} · ${who(v)}${wx(v)}`).join('<br>')
        : x.skip ? `<span class="muted">Skipped: ${esc(x.skip.why || '')}</span>` : '<span class="muted">Not started</span>';
      return `<div class="row" style="justify-content:space-between;gap:8px;border-left:5px solid ${esc(r.color || '#1d5fa8')};padding:4px 0 4px 8px;margin-top:4px">
        <div class="small"><b>${esc(r.label)}</b>${x.added ? ' <span class="flag green">added tonight</span>' : ''}${list.length > 1 ? ' <span class="muted">· ' + esc(ev.name || '') + '</span>' : ''}<br>${status}</div>
        <button class="btn sm" type="button" data-rd="${esc(r.id)}" data-ev="${esc(ev.id)}">Details & fixes</button></div>`;
    }));

    return `<div class="stoprow" style="display:block;padding:8px 0;border-bottom:1px solid var(--line)"><div class="row" style="justify-content:space-between"><div><b>${esc(s.name)}</b> <span class="muted small">${esc(s.owner || '')}${s.owner ? ' · ' : ''}${addrList(s.addresses).map(esc).join(' / ')}</span>
      <span class="small muted"> · This month: ${svcSummary(s.id)}</span></div></div>
      ${rows.length ? rows.join('') : `<div class="small muted">Not on ${list.length > 1 ? 'any running snow event’s' : 'this snow event’s'} routes.</div>`}</div>`;
  }).join('') + '</div>';
}
const siteNm = id => (S.sites[id] || {}).name || 'a site';
// Anyone listed on two open sites at once (two crews on one route, a wrong crew list): flag it on the Live dashboard.
/* ---------- Safety net: sites this storm hasn't covered yet ----------
   Checked by SITE across every running snow event and quick job (a site done anywhere since the storm started counts as done):
   - notSent: on a route of the same kind as tonight's routes (plow, sidewalk…) that wasn't sent out, and on no route that was
   - skipped: skipped on its route tonight (not moved to another route) and never done
   - behind:  sent out, still not done MISS_H hours after the event started
   "Not needed" (ev.missOk[siteId]) takes a site off the list for that event, with who and why. */
const MISS_H = 12;
function coverage() {
  const evs = running(); if (!evs.length) return null;
  const snow = evs.filter(e => !e.quick), t0 = Math.min(...evs.map(e => e.startMs || Date.now()));
  const ok = {}; evs.forEach(e => Object.entries(e.missOk || {}).forEach(([id, v]) => { ok[id] = { ...v, ev: e }; }));
  const done = new Set(evs.flatMap(e => visitsOf(e.id)).filter(v => v.status !== 'cancelled' && (v.startMs || 0) >= t0 - 3600e3).map(v => v.siteId));
  const planned = {}, skipped = {}, held = new Set();
  evs.forEach(ev => evRoutes(ev).forEach(r => {
    evStops(ev, r, S.sites).forEach(x => { if (x.skip) { if (!x.skip.to) (skipped[x.siteId] = skipped[x.siteId] || []).push({ ev, r, skip: x.skip }); } else (planned[x.siteId] = planned[x.siteId] || []).push({ ev, r }); });
    if (ev.prio && !ev.prioAll) evStops({ ...ev, prio: false }, r, S.sites).forEach(x => { if (!x.skip) held.add(x.siteId); });   // waiting for "send the rest": not missed
  }));
  const plans = new Set(snow.flatMap(e => evRoutes(e).map(r => r.plan)).filter(pl => !['quick', 'checks'].includes(pl)));
  const sent = new Set(evs.flatMap(e => evRoutes(e).map(r => r.id)));
  const notSent = {};
  S.routes.filter(r => plans.has(r.plan) && !r.archived && !r.temp && !sent.has(r.id)).forEach(r => evStops({ active: true }, r, S.sites).forEach(x => {
    const id = x.siteId; if (planned[id] || skipped[id] || held.has(id) || done.has(id) || ok[id]) return; (notSent[r.id] = notSent[r.id] || { r, ids: [] }).ids.push(id); }));
  const skip = Object.entries(skipped).filter(([id]) => !planned[id] && !done.has(id) && !ok[id]).map(([id, l]) => ({ id, ...l[l.length - 1] }));
  const late = Date.now() - t0 >= MISS_H * 3600e3;
  const behind = Object.entries(planned).filter(([id, l]) => !done.has(id) && !ok[id] && l.some(x => Date.now() - (x.ev.startMs || Date.now()) >= MISS_H * 3600e3)).map(([id, l]) => ({ id, ...l[0] }));
  const nNot = Object.values(notSent).reduce((a, x) => a + x.ids.length, 0);
  return { notSent: Object.values(notSent).sort((a, b) => b.ids.length - a.ids.length), skip, behind, n: nNot + skip.length + behind.length, late, t0, evs };
}
function coverHTML() {
  const c = coverage(); if (!c || !c.n) return '';
  const nm = id => esc(siteNm(id)), okBtn = (ev, id) => `<button class="link small" type="button" data-mok="${esc(ev.id)}|${esc(id)}">✓ Not needed</button>`;
  const sec = (t, sub, rows) => rows.length ? `<h4 style="margin:10px 0 4px">${t} <span class="small muted" style="font-weight:400">${sub}</span></h4><ul class="small" style="margin:0;padding-left:18px">${rows.join('')}</ul>` : '';
  const ev0 = c.evs.find(e => !e.quick) || c.evs[0];
  return `<div class="card noprint" style="border-left:5px solid #c62828;margin-bottom:12px"><h3 style="margin:0">🛟 ${c.n} site${c.n === 1 ? '' : 's'} not covered yet <span class="small muted" style="font-weight:400">since ${esc(dayTime(c.t0))}</span></h3>
    <p class="small muted" style="margin:2px 0 0">Every site on tonight’s kind of route that hasn’t been done anywhere yet (any route, any quick job). Tap ✓ Not needed for a site that doesn’t need it this storm.</p>
    ${sec('🚫 Routes not sent out', '(their sites aren’t on any route that went out)', c.notSent.map(x => `<li><b>${esc(x.r.label)}</b>: ${x.ids.slice(0, 8).map(nm).join(', ')}${x.ids.length > 8 ? ` +${x.ids.length - 8} more` : ''} ${ev0 ? `<button class="link small" type="button" data-evd="${esc(ev0.id)}">Add the route</button> · <button class="link small" type="button" data-mokr="${esc(ev0.id)}|${esc(x.ids.join(','))}">✓ Some not needed…</button>` : ''}</li>`))}
    ${sec('⏭ Skipped and never sent back', '', c.skip.map(x => `<li><b>${nm(x.id)}</b> · ${esc(x.r.label)} · skipped${x.skip.by ? ' by ' + esc(first(x.skip.by)) : ''}${x.skip.at ? ' ' + esc(dayTime(x.skip.at)) : ''}${x.skip.why ? ': ' + esc(x.skip.why) : ''} <button class="link small" type="button" data-rd="${esc(x.r.id)}" data-ev="${esc(x.ev.id)}">Open route</button> · ${okBtn(x.ev, x.id)}</li>`))}
    ${sec(`⏳ Sent out, not done after ${MISS_H} hours`, '', c.behind.map(x => `<li><b>${nm(x.id)}</b> · ${esc(x.r.label)}${x.ev.quick ? ' (quick job)' : ''} <button class="link small" type="button" data-rd="${esc(x.r.id)}" data-ev="${esc(x.ev.id)}">Open route</button> · ${okBtn(x.ev, x.id)}</li>`))}
    </div>`;
}
function missOkForm(eid, siteId, many) {
  const ev = evById(eid); if (!ev) return; const ids = many || [siteId];
  const d = dialog(many ? 'Not needed this storm' : `${siteNm(siteId)}: not needed this storm?`, `<p class="small" style="margin-top:0">${many ? 'Tick the sites that don’t need it.' : 'It comes off the “not covered” list.'} Kept on ${esc(ev.name || 'this event')} with your name.</p>
    ${many ? `<div style="max-height:40vh;overflow:auto">${ids.map(id => `<label class="chk" style="display:block"><input type="checkbox" data-mokc="${esc(id)}"> ${esc(siteNm(id))}</label>`).join('')}</div>` : ''}
    <label class="f" for="mokW">Why <span class="small muted">(needed)</span></label><input id="mokW" placeholder="e.g. site closed, client said no, done by the property">`,
    [{ label: 'Cancel' }, { label: 'Not needed', cls: 'primary', run: async dd => { const why = $('#mokW').value.trim(); if (!why) { toast('Type why', 'bad'); return $('#mokW').focus(); }
      const pick = many ? $$('[data-mokc]').filter(x => x.checked).map(x => x.dataset.mokc) : ids; if (!pick.length) return toast('Tick at least one site', 'bad');
      try { const at = Date.now(); await backend.update('events/' + eid, { missOk: { ...(ev.missOk || {}), ...Object.fromEntries(pick.map(id => [id, { by: S.me, at, why }])) } }); dd.close(); toast(pick.length === 1 ? 'Taken off the list' : `${pick.length} sites taken off the list`); } catch (e) { toast(errText(e), 'bad'); } } }]);
}
function dualOpen() { const by = {};
  for (const e of S.events.filter(x => x.active)) for (const v of visitsOf(e.id)) if (v.status === 'open' && !v.pausedAt) for (const id of new Set([v.startBy, ...(v.crew || [])].filter(Boolean))) (by[id] = by[id] || []).push({ ...v, ev: e });
  return Object.fromEntries(Object.entries(by).filter(([, l]) => l.length > 1)); }
// A visit with real work on it (photos, ticked addresses, an FLHA, ice melt): pause it rather than cancel it.
const dfWork = v => !!((v.photos && Object.keys(v.photos).length) || (v.addrTicks || []).some(Boolean) || v.flha || v.melt || v.sanded || v.nfMs);
function dualFix(pid) { const l = dualOpen()[pid] || []; if (!l.length) return toast('That’s already sorted');
  const d = dialog(`${pname(pid)} is on ${l.length} open sites`, `<p class="small muted" style="margin-top:0">One person can’t be on two sites at once. Pick where they really are: they come off the others.</p>
    ${l.map((v, i) => `<label class="chk" style="display:flex;gap:8px;align-items:flex-start;margin:6px 0"><input type="radio" name="dfx" value="${i}" ${v.startBy === pid ? 'checked' : ''} style="width:auto;margin-top:4px"><span><b>${esc(siteNm(v.siteId))}</b> · ${esc((routeById(v.routeId) || {}).label || '')}<br><span class="small muted">started ${esc((new Date(v.startMs).toDateString() !== new Date().toDateString() ? day(v.startMs) + ' ' : '') + t12(v.startMs))} by ${esc(pname(v.startBy))} · crew ${esc((v.crew || []).map(first).join(', '))}</span>${v.startBy === pid ? `<br><span class="small" data-dfo="${i}">They started this one. If it’s not where they are: <select data-dfa="${i}" style="width:auto;padding:2px 6px"><option value="cancel" ${dfWork(v) ? '' : 'selected'}>Cancel it (started by mistake${dfWork(v) ? '' : ', nothing done'})</option><option value="pause" ${dfWork(v) ? 'selected' : ''}>Pause it (they’ll come back)</option></select></span>` : ''}</span></label>`).join('')}`,
    [{ label: 'Cancel' }, { label: 'Take them off the others', cls: 'primary', run: async dd => { const k = +(($('[name=dfx]:checked', dd) || {}).value ?? -1); if (k < 0) return toast('Pick where they are', 'bad');
      try { const now = Date.now();
        for (const [i, v] of l.entries()) { if (i === k) continue;
          if (v.startBy !== pid) { await backend.update('visits/' + v.id, { crew: (v.crew || []).filter(x => x !== pid), editedBy: S.me, editedMs: now }); continue; }
          // One they started themselves: cancel it (kept, marked cancelled, so the history and numbering stay) or pause it.
          const how = (($(`[data-dfa="${i}"]`, dd) || {}).value) || 'cancel';
          if (how === 'pause') { if (!v.pausedAt) await backend.update('visits/' + v.id, { pausedAt: now, pauses: [...(v.pauses || []), { s: now, e: null }], editedBy: S.me, editedMs: now }); }
          else await backend.update('visits/' + v.id, { status: 'cancelled', endMs: now, endBy: S.me, cancelWhy: `Started by mistake: ${pname(pid)} was on ${siteNm(l[k].siteId)} (office fix)`, editedBy: S.me, editedMs: now }); }
        dd.close(); toast(`${first(pid)} fixed`); }
      catch (e) { toast(errText(e), 'bad'); } } }]); }
// Send a crew that's finished (or anyone) over to help another running route: they stay their own crew and work it from the bottom up.
function sendHelp(eid, rid) { const ev = evById(eid), r = routeById(rid); if (!ev || !r) return;
  const ci = (S.crewsBy[eid] || {})[rid], have = (ci && ci.crew) || rteCrewIds(ev, r) || [];
  const targets = S.events.filter(e => e.active).flatMap(e => (e.routes || []).map(id => ({ e, t: routeById(id) })).filter(x => x.t && !(x.e.id === eid && x.t.id === rid)));
  const left = x => { const st = routeStats(x.t, visitsOf(x.e.id), x.e); return st.stops.length - st.done.length; };
  const ppl = S.people.filter(p => p.active !== false).sort((a, b) => (have.includes(b.id) - have.includes(a.id)) || a.name.localeCompare(b.name));
  const d = dialog(`🤝 Send ${r.label}’s crew to help`, `<label class="f">Help which route?</label><select id="hlT">${targets.map((x, i) => `<option value="${i}">${esc(x.t.label)} · ${left(x)} sites left${x.e.id !== eid ? ' · ' + esc(x.e.name || '') : ''}</option>`).join('')}</select>
    <label class="f">Who’s going <span class="small muted">· they stay one crew and work from the bottom of the list up</span></label><div class="checks" style="max-height:240px;overflow:auto">${ppl.map(p => `<label><input type="checkbox" value="${esc(p.id)}" ${have.includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('')}</div>
    <p class="small muted">Their phones buzz with “You’ve been sent to help”. The crew already on the route keeps going from the top.</p>`,
    [{ label: 'Cancel' }, { label: 'Send them', cls: 'primary', run: async dd => { const x = targets[+$('#hlT', dd).value], crew = $$('.checks input:checked', dd).map(i => i.value);
      if (!x) return toast('Pick a route', 'bad'); if (!crew.length) return toast('Tick who’s going', 'bad');
      const m = { ...((x.e.mods || {})[x.t.id] || {}) }, help = [...(m.help || []).filter(h => !h.crew.some(id => crew.includes(id))), { crew, from: rid, fromEv: eid, by: S.me, byName: first(S.me), at: Date.now() }];
      try { await backend.update('events/' + x.e.id, { mods: { ...(x.e.mods || {}), [x.t.id]: { ...m, help } } }); dd.close(); toast(`${crew.map(first).join(', ')} sent to help ${x.t.label}`); } catch (e) { toast(errText(e), 'bad'); } } }]); }

function routeCard(r, ev) {
  const st = routeStats(r, visitsOf(ev.id), ev);
  const ci = (S.crewsBy[ev.id] || {})[r.id];
  // No sign-on yet: use the latest visit by one of this route's own crew (not someone helping from another route).
  const own = st.all.filter(v => (r.members || []).includes(v.startBy)).sort((a, b) => (b.startMs || 0) - (a.startMs || 0))[0];
  const tonight = ci ? ci.crew : own ? own.crew : null;
  const assigned = !r.temp && ev.assign && ev.assign[r.id];
  const crewLine = tonight && tonight.length
    ? `<b>Crew:</b> ${esc(tonight.map(pname).join(', '))}${ci ? ` <span class="muted">· signed on ${t12(ci.at)}${ci.by && ci.crew.length > 1 ? ' on ' + esc(first(ci.by)) + '’s phone' : ''}</span>` : ''}`
    : assigned && assigned.length ? `<b>Assigned:</b> ${esc(assigned.map(pname).join(', '))} <span class="muted">· not signed on yet</span>`
    : `<span class="muted">${r.temp ? 'Crew' : 'Usual crew'}: ${esc((r.members || []).map(pname).join(', ') || r.crewLabel || 'none set')}</span>`;
  const live = ev.active === true, started = !!ci || st.all.length > 0, call = callOf(ev, r.id), mach = machineOf(ev, r), ml = (ev.machines || {})[r.id];
  const callLine = call ? `<div class="small">⏰ Crew start <b>${esc(whenTxt(call))}</b>${live && !started && call > Date.now() ? ` <span class="muted">· in ${dur(call - Date.now())}</span>` : ''}</div>` : '';
  const flags = st.flags.slice();
  if (live && call && !started && Date.now() > call + LATE_MS) flags.unshift(['red', `Not signed on · ${dur(Date.now() - call)} past start`]);
  // Pace against the planned hours on each stop.
  const pc = live ? pace(st, ci) : null;
  if (pc && pc.lag > BEHIND_MS) flags.unshift([pc.lag > 2 * 3600e3 ? 'red' : 'amber', `~${dur(pc.lag)} behind plan`]);
  // Long shifts for anyone on this crew.
  if (live) for (const id of (tonight || [])) { const t = S.shift[id]; if (t && Date.now() - t > SHIFT_WARN) flags.unshift([Date.now() - t > SHIFT_MAX ? 'red' : 'amber', `${first(id)} ${dur(Date.now() - t)} on shift`]); }
  const extra = st.done.filter(s => svcFor(s.siteId, ev.id, r).some(x => x.extra)).length; if (extra) flags.push(['amber', `${extra} extra billing`]);
  const skipped = st.list.filter(s => s.skip).length, added = st.list.filter(s => s.added && !s.skip).length;
  const note = (ev.notes || {})[r.id];
  const helps = ((ev.mods || {})[r.id] || {}).help || [], dual = live ? dualOpen() : {};
  const duals = Object.keys(dual).filter(id => dual[id].some(v => v.ev.id === ev.id && v.routeId === r.id));
  const cl = ev.closedR && ev.closedR[r.id];
  return `<div class="rcard" style="--c:${esc(r.color || '#1d5fa8')}${cl ? ';opacity:.6' : ''}">${cl ? `<div class="small" style="background:#e7ecf0;color:#334;border-radius:6px;padding:4px 8px;margin-bottom:4px">🔒 <b>Route closed</b> ${esc(t12(cl.at))} by ${esc(first(cl.by))}: crews no longer see it. The rest of the event keeps going.</div>` : ''}<div class="row" style="justify-content:space-between"><h3>${esc(r.label)}${mixedBill(r) ? ' <span class="tag amber" title="Some sites on this quick job are billed differently from the job">💲 mixed billing</span>' : ''}</h3><b>${st.done.length}/${st.stops.length}</b></div>
    ${routeSvcText(r) ? `<div class="svcline">${esc(routeSvcText(r))}</div>` : ''}<div class="crew">${crewLine}${mach ? ` <span class="muted">· ${esc(mach)}${ml && ml.length > 1 ? ' (swapped)' : ''}</span>` : ''}</div>
    <div class="prog"><div class="bar"><b style="width:${st.stops.length ? st.done.length / st.stops.length * 100 : 0}%"></b></div></div>
    ${st.open && st.open.pausedAt ? `<div class="now" style="color:#b45309">⏸ Paused: ${esc(S.sites[st.open.siteId] ? S.sites[st.open.siteId].name : '')} since ${t12(st.open.pausedAt)} · ${dur(onMs(st.open))} on site so far</div>`
      : st.open ? `<div class="now" style="color:var(--accent)">On site: ${esc(S.sites[st.open.siteId] ? S.sites[st.open.siteId].name : '')} · ${dur(onMs(st.open))}</div>`
      : st.done.length === st.stops.length && st.stops.length ? `<div class="now" style="color:var(--ok)">✓ Route complete</div>`
      : st.all.length ? `<div class="now">Driving / between sites · next: ${esc(st.nextS ? st.nextS.site.name : '')}</div>` : `<div class="now muted">Not started</div>`}
    ${trigOf(ev, r.id) ? `<div class="small">❄ Trigger: <b>${esc(trigOf(ev, r.id))}</b></div>` : ''}${callLine}${pc ? `<div class="small">🏁 Done by about <b>${esc(whenTxt(pc.eta))}</b> <span class="muted">(planned hours left)</span></div>` : ''}
    ${skipped || added ? `<div class="small muted">${added ? `+${added} added tonight` : ''}${added && skipped ? ' · ' : ''}${skipped ? `${skipped} skipped/moved` : ''}</div>` : ''}
    ${note ? `<div class="small" style="margin-top:3px;padding:4px 7px;border-radius:6px;background:color-mix(in srgb, var(--accent) 12%, transparent)">📝 ${esc(note.text)}</div>` : ''}
    <div class="small muted">${st.last ? 'Last activity ' + t12(st.last) + ' (' + dur(Date.now() - st.last) + ' ago)' : ''}</div>
    ${helps.length ? `<div class="small" style="margin-top:3px">🤝 <b>Helping</b> (from the bottom up): ${helps.map(h => esc(h.crew.map(first).join(', '))).join(' · ')}</div>` : ''}
    ${duals.map(id => `<div class="dualflag">⚠ <b>${esc(first(id))}</b> is on ${dual[id].length} open sites (${esc(dual[id].map(v => siteNm(v.siteId)).join(', '))}) <button class="btn sm" type="button" data-dualfix="${esc(id)}">Fix</button></div>`).join('')}
    <div>${flags.map(([c, t]) => `<span class="flag ${c}">${esc(t)}</span>`).join('')}</div>
    <p style="margin:8px 0 0" class="row"><button class="btn sm" type="button" data-rd="${esc(r.id)}" data-ev="${esc(ev.id)}">Details & fixes</button>${live && !r.temp && evRoutes(ev).length > 1 ? (cl ? `<button class="btn sm" type="button" data-ropen="${esc(r.id)}" data-ev="${esc(ev.id)}">🔓 Reopen route</button>` : `<button class="btn sm" type="button" data-rclose="${esc(r.id)}" data-ev="${esc(ev.id)}">🔒 Close this route</button>`) : ''}${live && !cl ? `<button class="btn sm" type="button" data-crewf="${esc(r.id)}" data-ev="${esc(ev.id)}">👥 Edit crew</button><button class="btn sm" type="button" data-sendhelp="${esc(r.id)}" data-ev="${esc(ev.id)}">🤝 Send to help</button><button class="btn sm" type="button" data-qadd="${esc(r.id)}" data-ev="${esc(ev.id)}">+ Add a site</button><button class="btn sm" type="button" data-note="${esc(r.id)}" data-ev="${esc(ev.id)}">📝 ${note ? 'Edit note' : 'Note'}</button>` : ''}</p></div>`;
}
/* + Add crew on a running route: who's on it for this event, the machine, and its crew start time.
   Ticked people see the route at the top of their crew app. A normal route's usual crew doesn't change; a quick job's crew does. */
function crewForm(rid, eid) {
  const r = S.routes.find(x => x.id === rid), ev = evById(eid); if (!r || !ev) return;
  const ci = (S.crewsBy[eid] || {})[rid];
  const cur = new Set(ci ? ci.crew : crewOf(ev, r));
  const elsewhere = {};   // who's already on another running route
  for (const e of running()) for (const x of evRoutes(e)) {
    if (x.id === rid && e.id === eid) continue;
    const c = (S.crewsBy[e.id] || {})[x.id];
    for (const id of (c ? c.crew : crewOf(e, x))) elsewhere[id] = x.label;
  }
  const ppl = S.people.filter(x => x.active !== false).sort((a, b) => (cur.has(b.id) - cur.has(a.id)) || a.name.localeCompare(b.name));
  const mach = machineOf(ev, r), fleet = [...new Set([...FLEET, ...S.routes.map(x => x.machine).filter(Boolean)])];
  const body = `<p class="muted small">${esc(ev.name || '')}. Ticked people see this route at the top of their crew app.${r.temp ? '' : ' This is for this event only: the route’s usual crew stays the same.'}</p>
    ${(() => { // What the phones are actually using: each open site's crew, and each crew's last finished site on this route tonight.
      const vs = visitsOf(eid).filter(v => v.routeId === rid && v.status !== 'cancelled'), open = vs.filter(v => v.status === 'open');
      const lastBy = {}; vs.filter(v => v.status === 'done').forEach(v => { const k = v.startBy; if (!lastBy[k] || (v.endMs || 0) > (lastBy[k].endMs || 0)) lastBy[k] = v; });
      const nm = ids => (ids || []).map(id => esc(pname(id))).join(', '), sn = id => esc((S.sites[id] || {}).name || id);
      const rows = [...open.map(v => `<li><b>${esc(first(v.startBy))}’s phone</b> · on <b>${sn(v.siteId)}</b> since ${esc(t12(v.startMs))}: ${nm(v.crew || [v.startBy])}</li>`),
        ...Object.values(lastBy).filter(v => !open.some(o => o.startBy === v.startBy)).map(v => `<li><b>${esc(first(v.startBy))}’s phone</b> · last site <b>${sn(v.siteId)}</b>, done ${esc(t12(v.endMs))}: ${nm(v.crew || [v.startBy])}</li>`)];
      return `<div class="banner info small" style="margin:0 0 8px"><b>What the phones are using now</b>${rows.length ? `<ul class="tclist" style="margin:4px 0 0">${rows.join('')}</ul>` : '<div>No site started on this route yet.</div>'}${ci ? `<div style="margin-top:4px">Last sign-on: <b>${esc(first(ci.by))}</b> at ${esc(t12(ci.at))}${ci.officeAt ? ` · changed in the office by ${esc(first(ci.officeBy))} at ${esc(t12(ci.officeAt))}` : ''}. The ticks below start from that sign-on.</div>` : ''}</div>`; })()}
    ${ci ? `<p class="small">Signed on at ${t12(ci.at)} by ${esc(first(ci.by))}. Changes here go to the crew leader’s phone too: the next site, the site they’re on now (its ticket and FLHA sign-offs) use the new crew.</p>` : ''}
    <div class="checks" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:4px 8px">${ppl.map(x => `<label style="margin:0;padding:6px 8px;min-height:40px"><input type="checkbox" data-cfp value="${esc(x.id)}" ${cur.has(x.id) ? 'checked' : ''}>${esc(x.name)}${elsewhere[x.id] && !cur.has(x.id) ? ` <span class="small muted">(on ${esc(elsewhere[x.id])})</span>` : ''}${S.shift[x.id] && Date.now() - S.shift[x.id] > 10 * 3600e3 ? ` <span class="flag amber">${dur(Date.now() - S.shift[x.id])} on shift</span>` : ''}</label>`).join('')}</div>
    <div class="two"><div><label class="f" for="cfM">Machine</label><input id="cfM" list="cfFleet" value="${esc(mach)}"><datalist id="cfFleet">${fleet.map(m => `<option value="${esc(m)}">`).join('')}</datalist></div>
      <div><label class="f" for="cfMW">If you change it, why</label><select id="cfMW"><option>Planned</option><option>Breakdown</option><option>Needed a bigger machine</option><option>Other</option></select></div></div>
    ${(ev.machines || {})[rid] ? `<div class="small muted">Machine log: ${ev.machines[rid].map(x => `${esc(x.m)} ${x.at ? t12(x.at) : ''}${x.why ? ' (' + esc(x.why) + ')' : ''}`).join(' → ')}</div>` : ''}
    ${trigSelect('cfTr', trigOf(ev, rid), 'Trigger for this route')}
    ${whenField('cfCall', callOf(ev, rid))}<div class="err" id="cfErr"></div>`;
  const d = dialog(`Crew for ${r.label}`, body, [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async d => {
    const ids = $$('[data-cfp]:checked', d).map(x => x.value), call = readWhen('cfCall'), m = $('#cfM').value.trim();
    const data = { callBy: { ...(ev.callBy || {}), [rid]: call }, trig: { ...(ev.trig || {}), [rid]: readTrig('cfTr') } };
    if (!r.temp) data.assign = { ...(ev.assign || {}), [rid]: ids };
    if (m !== mach) {
      const log = ((ev.machines || {})[rid] || (mach ? [{ m: mach, at: ev.startMs, by: null, why: 'Usual' }] : [])).slice();
      log.push({ m, at: Date.now(), by: S.me, why: $('#cfMW').value }); data.machines = { ...(ev.machines || {}), [rid]: log };
    }
    const ops = [{ op: 'update', path: 'events/' + eid, data }];
    if (r.temp) ops.push({ op: 'update', path: 'routes/' + rid, data: { members: ids, crewLabel: crewText(ids) } });
    // The crew's phones follow this change (officeAt): the next site, the open site's ticket and its FLHA sign-offs use the new crew.
    if (ci && ids.length) ops.push({ op: 'update', path: 'crews/' + ci.id, data: { crew: ids, officeAt: Date.now(), officeBy: S.me } });
    try { await backend.batch(ops); d.close(); toast(`${r.label}: saved`); } catch (e) { $('#cfErr').textContent = errText(e); }
  } }]);
  wireWhen(d); wireTrig(d);
}
/* Note to crew: shows at the top of their route on the crew app until cleared. rid '*' = every crew in the event. */
function noteForm(eid, rid, after) {
  const ev = evById(eid), r = S.routes.find(x => x.id === rid); if (!ev || (rid !== '*' && !r)) return;
  const cur = (ev.notes || {})[rid];
  const save = async (d, text) => {
    const notes = { ...(ev.notes || {}) }; if (text) notes[rid] = { text, by: S.me, at: Date.now() }; else delete notes[rid];
    try { await backend.update('events/' + eid, { notes }); d.close(); toast(text ? 'Note sent: crews see it now' : 'Note cleared'); if (after) setTimeout(after, 50); } catch (e) { toast(errText(e), 'bad'); }
  };
  dialog(rid === '*' ? `Note to every crew · ${ev.name}` : `Note to ${r.label}`, `<p class="small muted">Shows at the top of their route on the crew app, and their phone buzzes. Stays until you clear it.${cur ? ` Last sent ${t12(cur.at)} by ${esc(first(cur.by))}.` : ''}</p>
    <textarea id="ntT" rows="4" placeholder="e.g. Do Fidelity first, client called. Salt only at Southland.">${esc(cur ? cur.text : '')}</textarea>`,
    [{ label: 'Cancel', run: d => { d.close(); if (after) after(); } }, ...(cur ? [{ label: 'Clear note', run: d => save(d, '') }] : []), { label: 'Send', cls: 'primary', run: d => save(d, $('#ntT').value.trim()) }]);
}
/* Event details: snowfall and trigger (for billing), note to every crew, crew start time. Any office admin. */
function eventForm(eid) {
  const ev = evById(eid); if (!ev) return;
  const allNote = (ev.notes || {})['*'];
  const ers = evRoutes(ev);
  const own = canDeleteEvents();   // renaming an event is for the owner login only (firestore.rules)
  const qr = ev.quick ? ers.find(r => r.plan === 'quick') || ers[0] : null, qst = qr && ev.active === true ? evStops(ev, qr, S.sites).filter(x => !x.skip) : [];
  const d = dialog('Event details', `${qr ? `<div class="banner info" style="margin:0 0 10px"><b>Sites on this quick job (${qst.length})</b><div class="small" style="margin:2px 0 6px">${qst.map(x => esc((S.sites[x.siteId] || {}).name || x.siteId) + (svcDiff(qr, x.siteId) ? ` <span class="muted">(${esc(svcNames(svcDiff(qr, x.siteId)))})</span>` : '')).join(' · ') || 'None yet'}</div>${ev.active === true ? '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn sm" type="button" id="edWork">🧰 Work & billing</button><button class="btn sm primary" type="button" id="edAddSite">+ Add a site</button><button class="btn sm" type="button" id="edPick">✎ Pick sites & order</button></div>' : '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center"><button class="btn sm" type="button" id="edWork">🧰 Work & billing</button><span class="small muted">This job has ended.</span></div>'}</div>` : ''}<label class="f" for="edN">Name${own ? '' : ' <span class="muted small">(only Jody can rename an event)</span>'}</label><input id="edN" value="${esc(ev.name || '')}" ${own ? '' : 'disabled'}>${snowFields(ev)}
    ${whenField('edCall', ev.callMs)}
    <label class="f">By route: trigger and start time <button class="link small" type="button" data-rcall-all>Use the main start time for every route</button></label>${ers.map((r, i) => `<div class="row" style="gap:8px;align-items:center;margin:3px 0;border-left:5px solid ${esc(r.color || '#1d5fa8')};padding-left:8px"><span class="small" style="min-width:140px"><b>${esc(r.label)}</b></span><div style="flex:1;min-width:200px">${trigSelect('edTr' + i, trigOf(ev, r.id), false)}</div>${routeTimeSel(r.id, (ev.callBy || {})[r.id] || null)}</div>`).join('')}
    <label class="f" for="edNote">Note to every crew <span class="muted small">(optional)</span></label><textarea id="edNote" rows="2">${esc(allNote ? allNote.text : '')}</textarea>
    <div class="err" id="edErr"></div>`,
    [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async d => {
      const notes = { ...(ev.notes || {}) }, t = $('#edNote').value.trim();
      if (t && (!allNote || allNote.text !== t)) notes['*'] = { text: t, by: S.me, at: Date.now() }; else if (!t) delete notes['*'];
      const trig = { ...(ev.trig || {}) }; ers.forEach((r, i) => { trig[r.id] = readTrig('edTr' + i); });
      const callBy = { ...(ev.callBy || {}) }, rt = routeTimes(d, 'edCall'); ers.forEach(r => { if (rt[r.id]) callBy[r.id] = rt[r.id]; else delete callBy[r.id]; });
      try { await backend.update('events/' + eid, { ...(own ? { name: $('#edN').value.trim() || ev.name } : {}), ...readSnow(), notes, callMs: readWhen('edCall'), callBy, trig }); d.close(); toast('Saved'); } catch (e) { $('#edErr').textContent = errText(e); }
    } }]);
  wireWhen(d); wireTrig(d); wireRouteTimes(d);
  const as = d.querySelector('#edAddSite'); if (as) as.onclick = () => { d.close(); addForm(qr, null, ev); };
  const pk = d.querySelector('#edPick'); if (pk) pk.onclick = () => { d.close(); pickTonight(qr.id, ev.id); };
  const wk = d.querySelector('#edWork'); if (wk) wk.onclick = () => { d.close(); qjWorkForm(qr.id, ev.id); };
}
// Trigger per route for this event (ev.trig[routeId]): what set it off for that route. Older events kept one trigger for the whole event.
const TRIGGERS = ['Trace', '1 cm', '2 cm', '3 cm', '4 cm', '5 cm', 'Thaw/Freeze'];
const trigOf = (ev, rid) => (ev && ev.trig && ev.trig[rid]) || (ev && ev.trigger) || '';
function trigSelect(id, val, label) {
  const custom = val && !TRIGGERS.includes(val);
  return `${label === false ? '' : `<label class="f" for="${id}">${label || 'Trigger'}</label>`}<div class="row" style="gap:6px;flex-wrap:nowrap"><select id="${id}" data-trig style="flex:1"><option value="">Not set</option>${TRIGGERS.map(t => `<option ${t === val ? 'selected' : ''}>${esc(t)}</option>`).join('')}<option value="__o" ${custom ? 'selected' : ''}>Other (type it)</option></select>
    <input id="${id}O" placeholder="Type the trigger" value="${custom ? esc(val) : ''}" ${custom ? '' : 'hidden'} style="flex:1"></div>`;
}
const readTrig = id => { const el = document.getElementById(id); if (!el) return ''; return el.value === '__o' ? document.getElementById(id + 'O').value.trim() : el.value; };
function wireTrig(root) { $$('select[data-trig]', root || document).forEach(sel => sel.addEventListener('change', () => { const o = document.getElementById(sel.id + 'O'); o.hidden = sel.value !== '__o'; if (!o.hidden) o.focus(); })); }
function snowFields(ev) {
  ev = ev || {};
  return `<div class="two"><div><label class="f" for="snCm">Snowfall (cm)</label><input id="snCm" inputmode="decimal" value="${ev.snowCm ?? ''}" placeholder="e.g. 6"></div><div></div></div>`;
}
const readSnow = () => { const c = $('#snCm').value.trim(); return { snowCm: c === '' || isNaN(+c) ? null : +c }; };

/* ---------- Client calls: who called about which site, sent on to the crew as a note if needed ---------- */
function callLine(c, withBtn) {
  const s = S.sites[c.siteId] || { name: c.siteId };
  return `<div class="row" style="justify-content:space-between;gap:8px;border-top:1px solid var(--line);padding:6px 0;margin-top:4px"><div class="small"><b>${esc(s.name)}</b> <span class="flag ${c.kind === 'Complaint' ? 'red' : 'amber'}">${esc(c.kind || 'Call')}</span> <span class="muted">${esc(dayTime(c.at))} · ${esc(c.who || 'caller not noted')} · taken by ${esc(first(c.by))}</span><br>${esc(c.text || '')}
    ${c.open ? '' : `<br><span class="muted">✓ Resolved ${esc(dayTime(c.doneAt))} by ${esc(first(c.doneBy))}${c.fix ? ': ' + esc(c.fix) : ''}</span>`}</div>
    ${withBtn && c.open ? `<button class="btn sm" type="button" data-callok="${esc(c.id)}">Resolved</button>` : ''}</div>`;
}
function wireCalls(root) {
  const lc = $('#logCall', root); if (lc) lc.onclick = () => callForm(null);
  $$('[data-callok]', root).forEach(b => b.onclick = () => resolveCall(b.dataset.callok));
}
function resolveCall(id, after) {
  dialog('Mark the call resolved', `<label class="f" for="rcF">What was done <span class="muted small">(optional)</span></label><input id="rcF" placeholder="e.g. Crew went back at 6:10 AM">`,
    [{ label: 'Cancel', run: d => { d.close(); if (after) after(); } }, { label: 'Resolved', cls: 'primary', run: async d => {
      try { await backend.update('calls/' + id, { open: false, doneBy: S.me, doneAt: Date.now(), fix: $('#rcF').value.trim() }); d.close(); toast('Call resolved'); if (after) setTimeout(after, 50); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
}
// Running routes a site is on tonight (not skipped).
const liveOn = siteId => running().flatMap(ev => evRoutes(ev).filter(r => evStops(ev, r, S.sites).some(x => x.siteId === siteId && !x.skip)).map(r => ({ ev, r })));
function callForm(siteId, after) {
  const opts = Object.values(S.sites).sort((a, b) => a.name.localeCompare(b.name));
  const body = `${siteId ? `<p style="margin:6px 0"><b>${esc(S.sites[siteId].name)}</b> <span class="muted small">${esc(S.sites[siteId].owner || '')}</span></p>`
      : `<label class="f">Which site</label><input id="clFind" type="search" placeholder="Type a name, client or address" autocomplete="off"><select id="clSite" style="margin-top:6px">${opts.map(s => `<option value="${esc(s.id)}">${esc(s.name)}${s.owner ? ' · ' + esc(s.owner) : ''}</option>`).join('')}</select>`}
    <div class="two"><div><label class="f" for="clWho">Who called</label><input id="clWho" placeholder="Name / company"></div>
      <div><label class="f" for="clK">Type</label><select id="clK"><option>Complaint</option><option>Request</option><option>Info</option></select></div></div>
    <label class="f" for="clT">What they said</label><textarea id="clT" rows="3"></textarea>
    <div id="clSendB"></div><div class="err" id="clErr"></div>`;
  const d = dialog('Log a client call', body, [{ label: 'Cancel', run: d => { d.close(); if (after) after(); } }, { label: 'Save call', cls: 'primary', run: async d => {
    const sid = siteId || $('#clSite').value, text = $('#clT').value.trim(), s = S.sites[sid];
    if (!sid || !text) { $('#clErr').textContent = 'Pick the site and type what they said.'; return; }
    const on = liveOn(sid), send = $('#clSend') && $('#clSend').checked, id = backend.newId('calls');
    const ops = [{ op: 'set', path: 'calls/' + id, data: { siteId: sid, at: Date.now(), by: S.me, who: $('#clWho').value.trim(), kind: $('#clK').value, text, open: true, eventId: on[0] ? on[0].ev.id : null, routeIds: on.map(x => x.r.id) } }];
    if (send) {
      const byEv = {}; for (const { ev, r } of on) (byEv[ev.id] = byEv[ev.id] || []).push(r.id);
      for (const [eid, rids] of Object.entries(byEv)) {
        const ev = evById(eid), notes = { ...(ev.notes || {}) };
        for (const rid of rids) { const old = notes[rid] ? notes[rid].text + '\n' : ''; notes[rid] = { text: `${old}${s.name}: client called. ${text}`, by: S.me, at: Date.now() }; }
        ops.push({ op: 'update', path: 'events/' + eid, data: { notes } });
      }
    }
    try { await backend.batch(ops); d.close(); toast(send ? 'Call saved and sent to the crew' : 'Call saved'); if (after) setTimeout(after, 50); } catch (e) { $('#clErr').textContent = errText(e); }
  } }]);
  const sendBox = () => { const sid = siteId || $('#clSite').value, on = sid ? liveOn(sid) : [];
    $('#clSendB').innerHTML = on.length ? `<label class="f"><input type="checkbox" id="clSend" checked style="width:auto"> Send it to the crew as a note (${on.map(x => esc(x.r.label)).join(', ')})</label>` : '<p class="small muted">This site isn’t on a running route, so it’s just logged.</p>'; };
  if (!siteId) {
    $('#clSite').value = ''; $('#clSite').onchange = sendBox;
    $('#clFind').oninput = () => {
      const w = $('#clFind').value.toLowerCase().split(/\s+/).filter(Boolean); let firstHit = null;
      $$('#clSite option').forEach(o => { const s = S.sites[o.value] || {}, hay = [o.textContent, ...addrList(s.addresses)].join(' ').toLowerCase(), hit = w.every(x => hay.includes(x)); o.hidden = !hit; if (hit && !firstHit) firstHit = o; });
      $('#clSite').value = firstHit ? firstHit.value : ''; sendBox();
    };
  }
  sendBox();
  return d;
}
/* Manual field ticket: a one-off job or a visit someone forgot to record, without dispatching a route.
   Saved as a finished visit (no route), with svc (the services, as words) and manual: { by, at, why }. It prints like any field ticket. */
const MT_SVC = ['Snow plowing', 'Sidewalk snow clearing', 'Sanding / ice control', 'Ice melt application', 'Snow removal (haul away)', 'Site inspection', 'Site check & touch-up'];
// Field tickets crews entered themselves (crew app → Field ticket): the office looks each over before it's billed.
function crewTkHTML() {
  const L = S.crewTk || []; if (!L.length) return '';
  return `<div class="card noprint ctbk"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><div><h3 style="margin:0">🧾 ${L.length === 1 ? 'A crew entered a field ticket' : L.length + ' field tickets entered by crews'} to check</h3>
    <p class="small muted" style="margin:2px 0 0">Work done off a route, or when the app was giving them trouble. Look each over, then mark it checked.</p></div><button class="btn" type="button" data-ctk="all">Check them</button></div></div>`;
}
function wireCrewTk(root) { $$('[data-ctk]', root).forEach(b => b.onclick = () => crewTkList());
  $$('[data-cton]', root).forEach(b => b.onclick = async () => { const k = b.dataset.cton, eod = new Date(); eod.setHours(23, 59, 59, 999);
    try { await backend.set('meta/crewtk', { on: k !== 'off', until: k === 'today' ? eod.getTime() : null, by: S.me, at: Date.now() }); toast(k === 'off' ? 'Crews can’t enter their own field tickets now' : k === 'today' ? 'Crews can enter field tickets until midnight' : 'Crews can enter field tickets until you turn it off'); } catch (e) { toast(errText(e), 'bad'); } }); }
// Is the crew app's Field ticket tile turned on? (Dispatch tab switch; "today" turns itself off at midnight.)
const ctLive = () => !!(S.ctOn && S.ctOn.on && (!S.ctOn.until || S.ctOn.until > Date.now()));
function ctSwitchHTML() {
  const on = ctLive(), c = S.ctOn || {};
  return `<div class="card noprint" style="padding:10px 14px"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center">
    <div><b>🧾 Crew field tickets: ${on ? '<span class="tag green">ON</span>' : '<span class="tag grey">OFF</span>'}</b>
      <div class="small muted">${on ? `Crews see a Field ticket button in their app${c.until ? ' until midnight tonight' : ' until you turn it off'}${c.by ? ' · turned on by ' + esc(first(c.by)) : ''}.` : 'Crews have to use their route. Turn this on if they’re off route or the app is giving them trouble.'}</div></div>
    <div class="row" style="gap:6px">${on ? '<button class="btn sm danger" type="button" data-cton="off">Turn off</button>' : '<button class="btn sm" type="button" data-cton="today">On for today</button><button class="btn sm" type="button" data-cton="on">On until I turn it off</button>'}</div></div></div>`;
}
function crewTkList() {
  const L = S.crewTk || []; if (!L.length) { $('#dlg').close(); return toast('All checked'); }
  const d = dialog('🧾 Field tickets entered by crews', `<p class="small muted" style="margin-top:0">FLHA and photos were optional on these. Open the ticket to look it over (✏️ Edit ticket in Dispatch fixes times or crew), then mark it checked.</p>
    ${L.map(v => { const site = S.sites[v.siteId] || { name: v.siteName || '' }, m = v.manual || {};
      return `<div class="ctrow"><div style="min-width:0"><b>${esc(site.name)}</b>${v.siteId ? '' : ' <span class="tag amber">Not in the Address Book</span>'} · ${esc(dayTime(v.startMs))}–${esc(t12(v.endMs))}
        <div class="small">${esc(v.svc || '')}${meltText(v) ? ' · ' + esc(meltText(v)) : ''} · ${esc((v.crew || [v.startBy]).map(pname).join(', '))}</div>
        <div class="small muted">Why: ${esc(m.why || '')}${v.tkNote ? ' · Note: ' + esc(v.tkNote) : ''}${v.startGeo ? ` · <a href="${esc(geoLink(v.startGeo))}" target="_blank" rel="noopener">where they sent it from</a>` : ''}</div></div>
        <div class="row" style="gap:6px;flex-wrap:nowrap"><button class="btn sm" type="button" data-cto="${esc(v.id)}">Open ticket</button><button class="btn sm primary" type="button" data-ctok="${esc(v.id)}">✓ Checked</button></div></div>`; }).join('')}`,
    [{ label: 'Close', cls: 'primary' }]);
  d.classList.add('wide');
  $$('[data-cto]', d).forEach(b => b.onclick = () => { const v = L.find(x => x.id === b.dataset.cto); if (v) openTickets([v], 'Field ticket'); });
  $$('[data-ctok]', d).forEach(b => b.onclick = async () => { b.disabled = true; try { await backend.update('visits/' + b.dataset.ctok, { review: 'ok', reviewBy: S.me, reviewAt: Date.now() }); S.crewTk = (S.crewTk || []).filter(x => x.id !== b.dataset.ctok); toast('Marked checked'); crewTkList(); draw(); } catch (e) { b.disabled = false; toast(errText(e), 'bad'); } });
}
// pre: { siteId, eventId, start } from closing out an event (My Day workflow): the site and event are filled in, even for an event already ended.
function manualTicket(pre = {}) {
  const sites = Object.values(S.sites).filter(x => x.name && !x.archived).sort((a, b) => a.name.localeCompare(b.name)), ppl = S.people.filter(p => p.active !== false && p.pinUid).sort((a, b) => a.name.localeCompare(b.name));
  const run = [...running(), ...(pre.eventId && !running().some(e => e.id === pre.eventId) && evById(pre.eventId) ? [evById(pre.eventId)] : [])], loc = ms => { const d = new Date(ms - new Date(ms).getTimezoneOffset() * 6e4); return d.toISOString().slice(0, 16); }, t0 = pre.start || Date.now() - 36e5;
  let svc = [], crew = [];
  const d = dialog('🧾 Manual field ticket', `<p class="small muted" style="margin-top:0">For a one-off job, or a visit the crew forgot to record. It prints like any other field ticket and shows in reports, marked as entered by the office.</p>
    <label>Site</label><input type="hidden" id="mtS" value=""><div id="mtPick"></div>
    <input id="mtN" placeholder="Site name and address" hidden style="margin-top:6px">
    ${run.length ? `<label>Part of a snow event?<select id="mtE"><option value="">No: a one-off job</option>${run.map(e => `<option value="${esc(e.id)}" ${pre.eventId === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select></label>` : ''}
    <div class="two"><label>Start<input type="datetime-local" id="mtA" value="${loc(t0)}"></label><label>Complete<input type="datetime-local" id="mtB" value="${loc(t0 + 30 * 6e4)}"></label></div>
    <label>Services done</label><div class="chips" id="mtSv">${MT_SVC.map(x => `<button type="button" class="chip" data-sv="${esc(x)}">${esc(x)}</button>`).join('')}</div><input id="mtO" placeholder="Something else (optional)" style="margin-top:6px">
    <label>Crew</label><div class="chips" id="mtC">${ppl.map(x => `<button type="button" class="chip" data-cw="${esc(x.id)}">${esc(x.name)}</button>`).join('')}</div>
    <div class="two"><label>Ice melt (bags)<input id="mtM" type="number" min="0" step="0.25" inputmode="decimal" placeholder="0"></label><label>Note on the ticket<input id="mtT" placeholder="The client sees this"></label></div>
    <label>Weather at start</label><div class="row" style="gap:8px;align-items:center;flex-wrap:nowrap"><div id="mtWx" class="small" style="flex:1">Pick the site and start time.</div><button type="button" class="btn sm" id="mtWxB">🌨 Look up (Environment Canada)</button></div>
    <label>Photos <span class="muted small">(optional, up to 4: they print on the ticket like the crew’s)</span></label>
    <div class="row" style="gap:8px;flex-wrap:wrap;align-items:center" id="mtPh"></div>
    <label>Why it’s entered by hand<input id="mtW" placeholder="e.g. One-off call from the property manager"></label>`,
    [{ label: 'Cancel' }, { label: 'Save and print', cls: 'primary', run: async dd => {
      const sv = $('#mtS').value, nm = $('#mtN').value.trim(), a = new Date($('#mtA').value).getTime(), b = new Date($('#mtB').value).getTime(), other = $('#mtO').value.trim(), why = $('#mtW').value.trim(), m = +$('#mtM').value || 0;
      const svcs = [...svc, ...(other ? [other] : [])];
      if (!sv) return toast('Pick the site', 'bad'); if (sv === '__new' && !nm) return toast('Type the site name', 'bad');
      if (!a || !b || b <= a) return toast('Check the start and complete times', 'bad'); if (b > Date.now() + 6e4) return toast('The complete time is in the future', 'bad');
      if (!svcs.length) return toast('Pick the services done', 'bad'); if (!crew.length) return toast('Pick who did it', 'bad'); if (!why) return toast('Say why it’s entered by hand', 'bad');
      const ev = $('#mtE') ? $('#mtE').value : '', id = backend.newId('visits');
      const v = { eventId: ev || null, routeId: null, siteId: sv === '__new' ? '' : sv, ...(sv === '__new' ? { siteName: nm } : {}), n: 1, status: 'done', crew, startMs: a, endMs: b, startBy: crew[0], endBy: crew[0], addrTicks: [], nfMs: null,
        svc: svcs.join(' + '), ...(wx.at === a && wx.w ? { weather: wx.w } : {}), melt: m ? { amt: m, unit: 'bags' } : null, tkNote: $('#mtT').value.trim(), oneoff: !ev, manual: { by: S.me, at: Date.now(), why }, editedBy: S.me, editedMs: Date.now(), edits: [{ by: S.me, at: Date.now(), why, what: ['field ticket entered by the office'] }] };
      try { await backend.set('visits/' + id, v);
        if (phs.length) { const base = { visitId: id, eventId: v.eventId, routeId: null, siteId: v.siteId, by: S.me }, flags = { eventId: v.eventId, routeId: null, siteId: v.siteId, by: S.me };
          const ops = phs.slice(0, PHOTO_SLOTS.length).map((img, i) => { flags[PHOTO_SLOTS[i][0]] = Date.now(); return { op: 'set', path: `photos/${id}~${PHOTO_SLOTS[i][0]}`, data: { ...base, slot: PHOTO_SLOTS[i][0], img, at: Date.now() } }; });
          ops.push({ op: 'set', path: 'photoflags/' + id, data: flags }); await backend.batch(ops); }
        dd.close(); toast(`Field ticket saved${phs.length ? ` with ${phs.length} photo${phs.length > 1 ? 's' : ''}` : ''}`); openTickets([{ id, ...v }], 'Field ticket'); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  // Photos: pick or take up to 4; shrunk and stamped with the site and start time like the crew's.
  const phs = [], phBox = $('#mtPh', d), phPaint = () => {
    phBox.innerHTML = phs.map((img, i) => `<span style="position:relative;display:inline-block"><img src="${img}" alt="Photo ${i + 1}" style="height:72px;border-radius:6px;display:block"><button type="button" class="btn sm" data-mtx="${i}" aria-label="Remove photo ${i + 1}" style="position:absolute;top:2px;right:2px;padding:0 6px">✕</button></span>`).join('')
      + (phs.length < PHOTO_SLOTS.length ? `<label class="btn sm" style="cursor:pointer">📷 Add photos<input type="file" accept="image/*" multiple id="mtPf" hidden></label>` : '');
    $$('[data-mtx]', phBox).forEach(b => b.onclick = () => { phs.splice(+b.dataset.mtx, 1); phPaint(); });
    const pf = $('#mtPf', phBox); if (pf) pf.onchange = async () => {
      const st = S.sites[sel.value], a = new Date($('#mtA').value).getTime(), stamp = `${st ? st.name : $('#mtN').value.trim()} · ${a ? new Date(a).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''}`;
      for (const file of [...pf.files].slice(0, PHOTO_SLOTS.length - phs.length)) { try { phs.push(await shrinkPhoto(file, stamp)); } catch (e) { toast(e.message || 'Couldn’t use that photo', 'bad'); } }
      phPaint(); };
  };
  phPaint();
  const sel = $('#mtS', d), pick = $('#mtPick', d); let sq = '';
  // Site: type part of the name or address, tap it in the list (works the same on phones and computers).
  const pickPaint = () => {
    const cur = S.sites[sel.value];
    if (cur || sel.value === '__new') { pick.innerHTML = `<div class="upsel"><div><b>${esc(cur ? cur.name : 'Not in the Address Book')}</b><div class="small">${esc(cur ? addrList(cur.addresses).join(' / ') : 'Type the name and address below')}</div></div><button type="button" class="btn sm" data-mtx>Change</button></div>`;
      $('[data-mtx]', pick).onclick = () => { sel.value = ''; $('#mtN', d).hidden = true; pickPaint(); }; return; }
    const w = sq.toLowerCase().split(/\s+/).filter(Boolean), hits = w.length ? sites.filter(x => w.every(t => [x.name, x.owner || '', x.jobCode || '', ...addrList(x.addresses)].join(' ').toLowerCase().includes(t))) : [];
    pick.innerHTML = `<input type="search" id="mtQ" placeholder="🔍 Type part of the site name or address" value="${esc(sq)}" autocomplete="off">
      <div class="uplist" style="margin-top:6px">${hits.slice(0, 25).map(x => `<button type="button" class="uprow" data-mts="${esc(x.id)}"><b style="min-width:0">${esc(x.name)}</b><span>${esc(addrList(x.addresses)[0] || '')}</span></button>`).join('')}
      ${w.length && !hits.length ? '<p class="small muted">No site matches.</p>' : ''}<button type="button" class="uprow" data-mts="__new"><b style="min-width:0">＋ Not in the Address Book</b><span>type the name and address</span></button></div>`;
    const qi = $('#mtQ', pick); qi.oninput = () => { sq = qi.value; pickPaint(); const n = $('#mtQ', pick); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
    $$('[data-mts]', pick).forEach(b => b.onclick = () => { sel.value = b.dataset.mts; $('#mtN', d).hidden = sel.value !== '__new'; if (sel.value === '__new') setTimeout(() => $('#mtN', d).focus(), 50); pickPaint(); wxSoon(); });
  };
  // Weather: looked up from Environment Canada's history for the site and start time, again whenever either changes.
  let wx = {}, wxT = null;
  const wxGo = async () => { const a = new Date($('#mtA', d).value).getTime(), st = S.sites[sel.value] || {}, box = $('#mtWx', d); if (!a || !sel.value) return;
    box.textContent = '⏳ Looking up Environment Canada…'; const key = sel.value + a; wx = { key };
    const r = await getPastWeather(st.lat, st.lon, a); if (wx.key !== key) return;
    wx = { key, at: a, w: r.wx || null }; box.innerHTML = r.wx ? `🌨 <b>${esc(wxText(r.wx))}</b><div class="muted">${esc(r.wx.place || '')} · ${esc(r.wx.src)}</div>` : `<span style="color:var(--warn)">${esc(r.why)}</span>`; };
  const wxSoon = () => { clearTimeout(wxT); wxT = setTimeout(wxGo, 700); };
  $('#mtWxB', d).onclick = wxGo; $('#mtA', d).onchange = wxSoon;
  if (pre.siteId && S.sites[pre.siteId]) { sel.value = pre.siteId; wxSoon(); }
  if (pre.why) $('#mtW', d).value = pre.why;
  pickPaint();
  $$('[data-sv]', d).forEach(b => b.onclick = () => { const x = b.dataset.sv; svc = svc.includes(x) ? svc.filter(y => y !== x) : [...svc, x]; b.classList.toggle('on', svc.includes(x)); b.setAttribute('aria-pressed', svc.includes(x)); });
  $$('[data-cw]', d).forEach(b => b.onclick = () => { const x = b.dataset.cw; crew = crew.includes(x) ? crew.filter(y => y !== x) : [...crew, x]; b.classList.toggle('on', crew.includes(x)); b.setAttribute('aria-pressed', crew.includes(x)); });
}
/* Details & fixes: every stop tonight, with visit fixes, skip / move / client calls, notes and the machine log. */
let weQ = '';
// 👥 Where's everyone: every running route at a glance (same view the crews have), live while it's open.
function whereEveryone() {
  const body = () => { const evs = running(); if (!evs.length) return '<p class="muted">No snow event running.</p>';
    const first = id => pname(id).split(' ')[0], sname = id => (S.sites[id] || {}).name || 'a site';
    return evs.map(ev => { const vis = visitsOf(ev.id);
      const rows = evRoutes(ev).map(r => { const stops = evStops(ev, r, S.sites).filter(s => !s.skip), vs = vis.filter(v => v.routeId === r.id && v.status !== 'cancelled');
        const opens = vs.filter(v => v.status === 'open'), done = vs.filter(v => v.status === 'done'), ds = new Set(done.map(v => v.siteId)), doneN = stops.filter(s => ds.has(s.siteId)).length;
        const last = done.sort((x, y) => (y.endMs || 0) - (x.endMs || 0))[0], next = stops.find(s => !ds.has(s.siteId) && !opens.some(o => o.siteId === s.siteId));
        const so = (S.crewsBy[ev.id] || {})[r.id], crew = (opens[0] && opens[0].crew) || (so && so.crew) || (last && last.crew) || [];
        const st = opens.length ? 0 : doneN && doneN >= stops.length ? 3 : doneN ? 1 : 2;
        return { r, stops, opens, last, next, doneN, crew, st }; }).filter(x => x.stops.length || x.opens.length).sort((x, y) => x.st - y.st || (x.r.order || 0) - (y.r.order || 0));
      const n = k => rows.filter(x => x.st === k).length;
      // Search: a crew member's name (anyone on the route or on a site now), a route, or a site.
      const q = weQ.trim().toLowerCase(), hit = x => !q || [x.r.label, x.r.crewLabel, ...x.crew.map(pname), ...x.opens.flatMap(o => [...(o.crew || []), o.startBy].map(pname)), ...x.opens.map(o => sname(o.siteId)), x.next && x.next.site.name].filter(Boolean).some(t => String(t).toLowerCase().includes(q));
      const shown = rows.filter(hit);
      return `<div class="small muted" style="margin:2px 0 8px"><b>${esc(ev.name || 'Snow event')}</b> · ${n(0)} on site · ${n(1)} between sites · ${n(2)} not started · ${n(3)} done${q ? ` · <b>${shown.length} match${shown.length === 1 ? '' : 'es'}</b>` : ''}</div>
        <div class="wegrid">${(shown.length ? shown : []).map(x => `<div class="werow" style="--c:${esc(x.r.color || '#1d5fa8')}"><div class="row" style="justify-content:space-between"><b>${esc(x.r.label)}</b><b class="small">${x.doneN}/${x.stops.length}</b></div>
          <div class="small muted">${x.crew.length ? esc(x.crew.map(first).join(', ')) : esc(x.r.crewLabel || 'No crew signed on')}</div>
          <div class="webar"><i style="width:${x.stops.length ? Math.round(x.doneN / x.stops.length * 100) : 0}%"></i></div>
          ${x.opens.length ? x.opens.map(o => `<div class="small" style="color:#1e7b45"><b>● ${x.opens.length > 1 ? esc((o.crew && o.crew.length ? o.crew : [o.startBy]).map(first).join(' & ')) + ' on ' : 'On site: '}${esc(sname(o.siteId))}</b> · ${esc(t12(o.startMs))} (${esc(dur(Date.now() - o.startMs))}) <a href="${esc(mapLink(S.sites[o.siteId] || {}))}" target="_blank" rel="noopener">map ↗</a></div>`).join('')
            : x.st === 3 ? `<div class="small" style="color:#1e7b45">✓ Route done${x.last ? ' · last site ' + esc(t12(x.last.endMs)) : ''}</div>`
            : x.last ? `<div class="small">Last: <b>${esc(sname(x.last.siteId))}</b> · finished ${esc(t12(x.last.endMs))} (${esc(dur(Date.now() - x.last.endMs))} ago)</div>` : '<div class="small muted">⏳ Not started yet</div>'}
          ${x.next && x.st !== 3 ? `<div class="small">Next: <b>${esc(x.next.site.name)}</b></div>` : ''}</div>`).join('')}</div>`; }).join('<hr>'); };
  weQ = '';
  const d = dialog('👥 Where’s everyone', '<input id="weFind" type="search" placeholder="🔍 Find a person, route or site" autocomplete="off" style="margin-bottom:8px"><div id="weBody"></div>', [{ label: 'Close' }]); d.classList.add('wide');
  const paint = () => { const el = d.querySelector('#weBody'); if (el && d.open) el.innerHTML = body() || ''; };
  d.querySelector('#weFind').oninput = e => { weQ = e.target.value; paint(); };
  paint(); const t = setInterval(() => { if (!d.isConnected || !d.open) return clearInterval(t); paint(); }, 15000);
}
let rsHideDone = false;   // route popup: "Hide done sites" stays ticked while the office has the page open
function routeDetail(rid, eid) {
  const r = S.routes.find(x => x.id === rid), ev = evById(eid); if (!r || !ev) return;
  const st = routeStats(r, visitsOf(eid), ev), live = ev.active === true, note = (ev.notes || {})[rid], ml = (ev.machines || {})[rid];
  const head = `<p class="muted small">${esc(ev.name || '')}. Times are when the crew tapped Start and Complete.</p>
    ${note ? `<div class="small" style="padding:5px 8px;border-radius:6px;background:color-mix(in srgb, var(--accent) 12%, transparent);margin-bottom:6px">📝 <b>Note to crew</b> (${t12(note.at)}): ${esc(note.text)}</div>` : ''}
    ${ml ? `<div class="small muted" style="margin-bottom:6px">🚜 Machine: ${ml.map(x => `${esc(x.m)} ${x.at ? t12(x.at) : ''}${x.why ? ' (' + esc(x.why) + ')' : ''}`).join(' → ')}</div>` : ''}`;
  const cnt = { done: 0, on: 0, todo: 0 }; st.list.forEach(s => { if (s.skip) return; const vs = st.vOf(s); if (vs.some(v => v.status === 'open')) cnt.on++; else if (vs.some(v => v.status === 'done')) cnt.done++; else cnt.todo++; });
  const sum = `<div class="rssum"><span class="rspill done">✓ ${cnt.done} done</span>${cnt.on ? `<span class="rspill on">● ${cnt.on} on site now</span>` : ''}<span class="rspill todo">${cnt.todo} not done</span>
    <label class="small" style="margin:0 0 0 auto;display:flex;gap:6px;align-items:center;white-space:nowrap;width:auto"><input type="checkbox" id="rsHide" data-native style="width:auto;margin:0" ${rsHideDone ? 'checked' : ''}> Hide done sites</label></div>`;
  const body = head + sum + `<div class="${rsHideDone ? 'rshide' : ''}" id="rsList">` + st.list.map(s => {
    const vs = st.vOf(s), svs = svcFor(s.siteId, eid, r), calls = S.calls.filter(c => c.siteId === s.siteId && (c.open || c.eventId === eid));
    const busy = vs.some(v => v.status === 'open' || v.status === 'done');
    const acts = live ? (s.skip
        ? `<button class="link" data-unskip="${esc(s.siteId)}" type="button">${s.skip.to ? 'Undo the move' : 'Undo skip'}</button>`
        : `${s.site.mapAt ? `<button class="link" data-smv="${esc(s.siteId)}" type="button">🗺 Site map</button> · ` : ''}${busy ? '' : `<button class="link" data-skip="${esc(s.siteId)}" type="button">Skip tonight</button> · <button class="link" data-move="${esc(s.siteId)}" type="button">Move to another route</button>${r.temp && !vs.length ? ` · <button class="link" data-qjrm="${esc(s.siteId)}" type="button">✕ Remove from this job</button>` : ''}`}${vs.some(v => v.status === 'done') && !vs.some(v => v.status === 'open') ? `<button class="link" data-again="${esc(s.siteId)}" type="button" title="Keeps this visit on record and puts the site back on this route, or on another route, as a new stop">↻ Do it again</button>` : ''}`).replace(/ · $/, '') : '';
    const vDone = vs.filter(v => v.status === 'done'), vOpen = vs.some(v => v.status === 'open');
    const stCls = s.skip ? 'rs-skip' : vOpen ? 'rs-on' : vDone.length ? 'rs-done' : 'rs-todo';
    const pill = s.skip ? '' : vOpen ? '<span class="rspill on">● ON SITE NOW</span>' : vDone.length ? `<span class="rspill done">✓ DONE ${t12(Math.max(...vDone.map(v => v.endMs || 0)))}</span>` : '<span class="rspill todo">NOT DONE</span>';
    return `<div class="stoprow rsrow ${stCls}" style="${s.skip ? 'opacity:.6' : ''}"><span class="n">${vDone.length && !vOpen ? '✓' : s.n ?? '–'}</span><div>${pill}${svcDiff(r, s.siteId) ? `<span class="tag amber" title="Different work from the rest of the job">🧰 ${esc(svcNames(svcDiff(r, s.siteId)))}</span> ` : ''}${r.plan === 'quick' && billOf(r, s.siteId) !== r.bill ? `<span class="tag amber" style="margin-right:4px">💲 ${esc((QJ_BILL.find(x => x[0] === billOf(r, s.siteId)) || ['', '?'])[1].split(/:\s*|\s+-\s+/)[0])}</span>` : ''}${ev.prio && isPriSite(ev, s.siteId, s.site) ? '<span class="pristar" title="Priority site">⭐</span> ' : ''}<b>${esc(s.site.name)}</b> <span class="muted small">${esc(hrs(s.lo, s.hi))}</span>
      ${s.since ? ` <span class="flag amber">↻ DO AGAIN${(() => { const e0 = visitsOf(eid).filter(v => v.routeId === rid && v.siteId === s.siteId && v.status === 'done' && (v.startMs || 0) < s.since).sort((a, b) => b.endMs - a.endMs)[0]; return e0 ? ': done earlier at ' + t12(e0.endMs) : ''; })()}</span>` : ''}${s.added && !(s.since && s.from === rid) ? ` <span class="flag green">${s.from ? 'moved here from ' + esc((S.routes.find(x => x.id === s.from) || {}).label || 'another route') : 'added tonight'}</span>` : ''}
      ${s.skip ? ` <span class="flag amber">${esc(s.skip.why || 'Skipped')}</span>` : ''}
      ${svs.map(sv => ` <span class="flag ${sv.extra ? 'red' : 'green'}">${esc(svcText(sv))}${sv.extra ? ': extra billing' : ''}</span>`).join('')}
      ${vs.length ? vs.map(v => `<div class="small">${v.status === 'done' ? '✓' : '●'} ${visitLine(v, s.site)}
        <span class="noprint">${v.status === 'done' ? `<button class="link" data-tk="${v.id}" type="button">🧾 Field ticket</button> · ` : ''}${v.status === 'open' ? `<button class="link" data-close="${v.id}" type="button">Close now</button> · ${v.pausedAt ? `<button class="link" data-oresume="${v.id}" type="button">▶ Resume</button> · ` : `<button class="link" data-opause="${v.id}" type="button">⏸ Pause</button> · `}` : ''}${v.status === 'done' ? (canEditTickets() ? `<button class="link" data-tke="${v.id}" type="button">✏️ Edit ticket</button>` : '') : `<button class="link" data-edit="${v.id}" type="button">Edit times</button>`} · <button class="link" data-del="${v.id}" type="button">Delete</button></span></div>`).join('')
        : `<div class="small muted">${s.skip ? 'Not needed tonight' : `Not visited${canEditTickets() ? ` · <button class="link noprint" data-addv="${esc(s.siteId)}" type="button">+ Add a missed visit</button>` : ''}`}</div>`}
      ${acts ? `<div class="small noprint" style="margin-top:3px">${acts}</div>` : ''}<div data-qcs="${esc(s.siteId)}"></div></div><span></span></div>`;
  }).join('') + '</div>';
  const again = () => routeDetail(rid, eid);
  const d = dialog(`${r.label} · ${st.done.length}/${st.stops.length} done${mixedBill(r) ? ' · 💲 mixed billing' : ''}`, body, [...(live && ev.quick ? [{ label: '✎ Rename', run: () => renameQuick(eid, again) }] : []), ...(live ? [{ label: '✎ Pick sites & order', run: () => pickTonight(rid, eid) }, { label: '+ Add a site', run: () => addForm(r, again, ev) }, { label: '📝 Note to crew', run: () => noteForm(eid, rid, again) }] : []), ...(st.done.length ? [{ label: '🧾 Field tickets / FLHAs', run: () => printChooser(visitsOf(eid).filter(v => v.routeId === rid), `Field tickets · ${r.label} · ${ev.name}`) }] : []), { label: 'Close', cls: 'primary' }]);
  const hb = d.querySelector('#rsHide'); if (hb) hb.onchange = () => { rsHideDone = hb.checked; d.querySelector('#rsList').classList.toggle('rshide', rsHideDone); };
  // 🔍 Supervisor quality checks on this route (internal): rating, what was missed, note, photo; Send crew back for ⚠ / ✗.
  backend.list('qchecks', [['eventId', '==', eid]]).then(cs => { cs.filter(c => c.routeId === rid).sort((a, b) => a.at - b.at).forEach(c => { const box = d.querySelector(`[data-qcs="${CSS.escape(c.siteId)}"]`); if (!box) return;
    box.insertAdjacentHTML('beforeend', `<div class="small" style="margin-top:3px;color:${QCR[c.rating][1]}">🔍 <b>${QCR[c.rating][0]}</b> · ${esc(pname(c.by))} ${t12(c.at)}${(c.miss || []).length ? ' · missed: ' + esc(c.miss.join(', ')) : ''}${c.note ? ' · “' + esc(c.note) + '”' : ''}${c.photo ? ` · <button class="link noprint" type="button" data-qcimg="${esc(c.id)}">📷 photo</button>` : ''}${c.rating !== 'good' && live ? ` · <button class="link noprint" type="button" data-qcback="${esc(c.siteId)}">↻ Send crew back</button>` : ''}</div>`); });
    $$('[data-qcimg]', d).forEach(b => b.onclick = () => qcPhoto(b.dataset.qcimg)); $$('[data-qcback]', d).forEach(b => b.onclick = () => moveSite(rid, eid, b.dataset.qcback, true)); }).catch(() => {});
  $$('[data-close]', d).forEach(b => twoTap(b, 'Tap again to close it now', () => upd(b.dataset.close, { status: 'done', endMs: Date.now(), endBy: S.me, editedBy: S.me, editedMs: Date.now() }, rid, eid)));
  // ⏸ Pause / ▶ Resume a crew's open site from the office (crew left to do another site and will come back). Paused time isn't counted.
  $$('[data-opause]', d).forEach(b => b.onclick = () => { const v = visitsOf(eid).find(x => x.id === b.dataset.opause); if (!v) return; const nm = (S.sites[v.siteId] || {}).name || 'site';
    const hm = ms => { const t = new Date(ms); return String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0'); };
    dialog(`⏸ Pause ${nm}`, `<p class="small">The crew left to do another site and will come back. The time paused isn’t counted. Their phone shows it as PAUSED with a Resume button.</p>
      <label class="f" for="opAt">Paused from</label><input id="opAt" type="time" value="${hm(Date.now())}"><p class="small muted">Started ${t12(v.startMs)}. Set an earlier time if they left a while ago.</p>`,
      [{ label: 'Cancel', run: again }, { label: 'Pause', cls: 'primary', run: async () => { const [h, m] = ($('#opAt').value || '').split(':').map(Number); const t = new Date(); t.setHours(h, m, 0, 0);
        let at = isNaN(t) ? Date.now() : t.getTime(); if (at > Date.now()) at -= 864e5; if (at < v.startMs) return toast('That’s before they started (' + t12(v.startMs) + ')', 'bad');
        try { await backend.update('visits/' + v.id, { pausedAt: at, pauses: [...(v.pauses || []), { s: at, e: null, by: S.me }], editedBy: S.me, editedMs: Date.now() }); toast(`⏸ ${nm} paused from ${t12(at)}`); again(); } catch (e) { toast(errText(e), 'bad'); } } }]); });
  $$('[data-oresume]', d).forEach(b => twoTap(b, 'Tap again to resume it now', async () => { const v = visitsOf(eid).find(x => x.id === b.dataset.oresume); if (!v || !v.pausedAt) return; const now = Date.now();
    const ps = (v.pauses || []).slice(); if (ps.length && !ps[ps.length - 1].e) ps[ps.length - 1] = { ...ps[ps.length - 1], e: now }; else ps.push({ s: v.pausedAt, e: now });
    try { await backend.update('visits/' + v.id, { pausedAt: null, pauses: ps, editedBy: S.me, editedMs: Date.now() }); toast('▶ Resumed: the clock is running again'); again(); } catch (e) { toast(errText(e), 'bad'); } }));
  $$('[data-del]', d).forEach(b => twoTap(b, 'Tap again to delete this visit', () => backend.del('visits/' + b.dataset.del).then(() => { toast('Visit deleted'); again(); }).catch(e => toast(errText(e), 'bad'))));
  $$('[data-edit]', d).forEach(b => b.onclick = () => editVisit(b.dataset.edit, rid, eid));
  $$('[data-addv]', d).forEach(b => b.onclick = () => { d.close(); const st = S.sites[b.dataset.addv] || {}; addMissedVisit({ eventId: eid, routeId: rid, siteId: b.dataset.addv, siteName: st.name, routeLabel: r.label, eventName: ev.name, dayMs: ev.startMs, crew: ((S.crewsBy[eid] || {})[rid] || {}).crew || crewOf(ev, r) }, () => routeDetail(rid, eid)); });
  $$('[data-tke]', d).forEach(b => b.onclick = () => { d.close(); editTicket(visitsOf(eid).find(v => v.id === b.dataset.tke), () => routeDetail(rid, eid)); });
  $$('[data-tk]', d).forEach(b => b.onclick = () => openTickets(visitsOf(eid).filter(v => v.id === b.dataset.tk)));
  $$('[data-smv]', d).forEach(b => b.onclick = () => openSiteMap(b.dataset.smv));
  $$('[data-skip]', d).forEach(b => b.onclick = () => skipForm(rid, eid, b.dataset.skip));
  $$('[data-unskip]', d).forEach(b => b.onclick = () => unskip(rid, eid, b.dataset.unskip));
  $$('[data-move]', d).forEach(b => b.onclick = () => moveSite(rid, eid, b.dataset.move));
  // Quick jobs: take a site off the job (only before anyone has started it there; nothing is deleted).
  $$('[data-qjrm]', d).forEach(b => twoTap(b, 'Tap again to remove it from this job', async () => { const id = b.dataset.qjrm, nm = (S.sites[id] || {}).name || 'site';
    if ((r.stops || []).length <= 1) return toast('It’s the only site on this job. End the job instead.', 'bad');
    const mods = modsData(eid, { [rid]: m => { if (m.order) m.order = m.order.filter(x => x !== id); dropAdd(m, id); if (m.skip) delete m.skip[id]; logMod(m, 'remove', id); } }, ev.mods);
    try { await backend.batch([{ op: 'update', path: 'routes/' + rid, data: { stops: (r.stops || []).filter(x => x.siteId !== id) } }, { op: 'update', path: 'events/' + eid, data: { mods } }]); toast(`${nm} removed from this job`); again(); } catch (e) { toast(errText(e), 'bad'); } }));
  $$('[data-again]', d).forEach(b => b.onclick = () => moveSite(rid, eid, b.dataset.again, true));
  $$('[data-scall]', d).forEach(b => b.onclick = () => callForm(b.dataset.scall, again));
  $$('[data-callok]', d).forEach(b => b.onclick = () => resolveCall(b.dataset.callok, again));
}
/* Rename a running quick job: the event and its route both carry the name (crews see it at the top of their app). */
function renameQuick(eid, after) {
  const ev = evById(eid); if (!ev) return; const rs = S.routes.filter(r => (ev.routes || []).includes(r.id) && r.temp);
  dialog('Rename quick job', `<label class="f" for="rqN">Name</label><input id="rqN" value="${esc(ev.name || '')}"><p class="small muted">Crews see the new name right away. Tickets and reports use it too.</p>`, [{ label: 'Cancel', run: after }, { label: 'Save', cls: 'primary', run: async d => {
    const name = $('#rqN').value.trim(); if (!name) return toast('Type a name', 'bad'); if (name === ev.name) { d.close(); return after && after(); }
    try { await backend.batch([{ op: 'update', path: 'events/' + eid, data: { name, renamed: { from: ev.name || '', by: S.me, at: Date.now() } } }, ...rs.map(r => ({ op: 'update', path: 'routes/' + r.id, data: { label: name } }))]); toast('Renamed'); d.close(); if (after) after(); else drawNow(); } catch (e) { toast(errText(e), 'bad'); } } }]);
  setTimeout(() => { const i = $('#rqN'); if (i) { i.focus(); i.select(); } }, 50);
}
/* Run only some of a route's sites, in a different order, for this event only (e.g. sanding: 20 of the 41 sites).
   Unticked sites are skipped with "Not on this run" (pick: true); the order is ev.mods[rid].order. The route itself never changes,
   so the next event goes back to the normal route. */
function pickTonight(rid, eid) {
  const r = S.routes.find(x => x.id === rid), ev = evById(eid); if (!r || !ev) return;
  const again = () => routeDetail(rid, eid), own = id => (r.stops || []).some(x => x.siteId === id);
  let rows = evStops(ev, r, S.sites).map(s => ({ id: s.siteId, name: s.site.name, addr: addrList(s.site.addresses)[0] || '', on: !s.skip, moved: !!(s.skip && s.skip.to), other: !!(s.skip && !s.skip.pick && !s.skip.to), added: !!s.added }));
  const vis = visitsOf(eid).filter(v => v.routeId === rid), started = id => vis.some(v => v.siteId === id);
  const d = dialog(`${r.label}: pick sites & order for ${ev.name || 'this event'}`, '<div id="ptBody"></div>', [{ label: 'Cancel', run: again },
    { label: 'Back to the normal route', two: 'Tap again: every site, usual order', run: async () => { const mods = modsData(eid, { [rid]: m => { delete m.order; const back = Object.entries(m.skip || {}).filter(([, v]) => v.pick).map(([k]) => k); for (const k of back) delete m.skip[k]; logMod(m, 'picknormal', null, { back }); } }, ev.mods);
      try { await backend.update('events/' + eid, { mods }); toast('Back to the normal route'); again(); } catch (e) { toast(errText(e), 'bad'); } } },
    { label: 'Save for this event', cls: 'primary', run: async () => {
      if (!rows.some(x => x.on)) return toast('Tick at least one site', 'bad');
      const mods = modsData(eid, { [rid]: m => { m.order = rows.map(x => x.id); m.skip = m.skip || {};
        for (const x of rows) { if (x.moved || x.other) continue;
          if (x.on) { if (m.skip[x.id] && m.skip[x.id].pick) delete m.skip[x.id]; }
          else if (own(x.id)) m.skip[x.id] = { why: 'Not on this run', pick: true, by: S.me, at: Date.now() }; else dropAdd(m, x.id); }
        logMod(m, 'pick', null, { off: rows.filter(x => !x.on && !x.moved && !x.other).map(x => x.id), on: rows.filter(x => x.on).map(x => x.id) }); } }, ev.mods);
      try { await backend.update('events/' + eid, { mods }); toast(`${rows.filter(x => x.on).length} sites on ${r.label} for this event`); again(); } catch (e) { toast(errText(e), 'bad'); } } }]);
  const paint = () => { const n = rows.length, on = rows.filter(x => x.on).length; let k = 0;
    $('#ptBody', d).innerHTML = `<p class="small muted" style="margin-top:0">Only this event changes: untick the sites the crew isn’t doing and use ▲ ▼ to set the order. The next time ${esc(r.label)} goes out it’s back to normal. Crews see the change right away.</p>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:6px"><b>${on} of ${n} sites</b><span style="flex:1"></span><button type="button" class="btn sm" id="ptAll">Tick all</button><button type="button" class="btn sm" id="ptNone">Untick all</button><button type="button" class="btn sm" id="ptUp">Ticked ones to the top</button></div>
      <div class="qjseq">${rows.map((x, i) => `<div class="qjrow" style="${x.on ? '' : 'opacity:.55'}"><label style="margin:0;display:flex;align-items:center;gap:8px;flex:1;min-width:0;cursor:pointer"><input type="checkbox" data-pton="${i}" ${x.on ? 'checked' : ''} ${x.moved || x.other || started(x.id) ? 'disabled' : ''} style="width:22px;height:22px">
        <span class="qjn" style="${x.on ? '' : 'background:#9ca3af'}">${x.on ? ++k : '–'}</span><span class="qjs"><b>${esc(x.name)}</b>${x.added ? ' <span class="flag green">added tonight</span>' : ''}${x.moved ? ' <span class="flag amber">moved to another route</span>' : x.other ? ' <span class="flag amber">skipped</span>' : started(x.id) ? ' <span class="flag green">started</span>' : ''}<div class="small muted">${esc(x.addr)}</div></span></label>
        <button class="btn sm" data-ptmv="${i}" data-d="-1" type="button" ${i === 0 ? 'disabled' : ''} aria-label="Move ${esc(x.name)} up">▲</button><button class="btn sm" data-ptmv="${i}" data-d="1" type="button" ${i === n - 1 ? 'disabled' : ''} aria-label="Move ${esc(x.name)} down">▼</button></div>`).join('')}</div>`;
    $$('[data-pton]', d).forEach(c => c.onchange = () => { rows[+c.dataset.pton].on = c.checked; paint(); });
    $$('[data-ptmv]', d).forEach(b => b.onclick = () => { const i = +b.dataset.ptmv, j = i + +b.dataset.d; [rows[i], rows[j]] = [rows[j], rows[i]]; paint(); const nb = $(`[data-ptmv="${j}"][data-d="${b.dataset.d}"]`, d); (nb && !nb.disabled ? nb : $(`[data-ptmv="${j}"]`, d))?.focus(); });
    const fix = x => x.moved || x.other || started(x.id);
    $('#ptAll', d).onclick = () => { rows.forEach(x => { if (!fix(x)) x.on = true; }); paint(); };
    $('#ptNone', d).onclick = () => { rows.forEach(x => { if (!fix(x)) x.on = false; }); paint(); };
    $('#ptUp', d).onclick = () => { rows = [...rows.filter(x => x.on), ...rows.filter(x => !x.on)]; paint(); }; };
  paint(); d.classList.add('wide');
}
/* Tonight-only route changes live on the event (ev.mods), never on the route itself. */
function modsData(eid, edits, base) {
  const mods = JSON.parse(JSON.stringify(base || (evById(eid) || {}).mods || {}));
  for (const [rid, fn] of Object.entries(edits)) { mods[rid] = mods[rid] || {}; fn(mods[rid]); }
  return mods;
}
// Audit trail for Site history: every skip, undo, move, pick and route close/reopen is kept in ev.mods[rid].log (the skip itself can be undone; the log stays).
const logMod = (m, k, siteId, x = {}) => { m.log = [...(m.log || []), { k, ...(siteId ? { siteId } : {}), ...x, by: S.me, at: Date.now() }].slice(-400); };
const dropAdd = (m, siteId) => { m.add = (m.add || []).filter(a => a.siteId !== siteId); };
const dropSkip = (m, siteId) => { if (m.skip) delete m.skip[siteId]; };
function skipForm(rid, eid, siteId) {
  const s = S.sites[siteId] || {}, again = () => routeDetail(rid, eid);
  // The same site on other routes that are out right now (this event or another running one), not done yet and not already skipped:
  // offered too (ticked), so skipping it on the day crew route doesn't leave it on the sanding route by mistake.
  const done = (e, r) => visitsOf(e.id).some(v => v.routeId === r.id && v.siteId === siteId && v.status === 'done');
  const others = running().flatMap(e => evRoutes(e).filter(r => !(e.id === eid && r.id === rid)).filter(r => evStops(e, r, S.sites).some(st => st.siteId === siteId && !st.skip) && !done(e, r)).map(r => ({ e, r })));
  dialog(`Skip ${s.name} tonight`, `<label class="f" for="skW">Why</label><select id="skW"><option>Site closed</option><option>Client cancelled</option><option>Not needed: not enough snow</option><option>Blocked / can’t get in</option><option value="">Other (type below)</option></select>
    <input id="skT" placeholder="Details (optional)" style="margin-top:6px">
    ${others.length ? `<label class="f">It’s on ${others.length === 1 ? 'another route' : others.length + ' other routes'} that ${others.length === 1 ? 'is' : 'are'} out now. Skip it there too?</label>
      <div class="checks"><label class="chk"><input type="checkbox" checked disabled> ${esc((S.routes.find(x => x.id === rid) || {}).label || 'This route')} <span class="small muted">(this one)</span></label>${others.map(({ e, r }, i) => `<label class="chk"><input type="checkbox" data-sko="${i}" ${r.temp ? '' : 'checked'}> ${esc(r.label)} <span class="small muted">· ${esc(e.name || 'Dispatch')}</span></label>`).join('')}</div>
      <p class="small" style="margin:4px 0"><button class="link small" type="button" id="skAll">All routes</button> · <button class="link small" type="button" id="skOne">Only this route</button></p>` : ''}
    <p class="small muted">The crew sees it greyed out with the reason and it drops out of their count. The report shows it as skipped, not missed. The route itself doesn’t change.</p>`,
    [{ label: 'Cancel', run: again }, { label: 'Skip it', cls: 'primary', run: async () => {
      const why = [$('#skW').value, $('#skT').value.trim()].filter(Boolean).join(': ') || 'Skipped';
      const picks = [{ e: evById(eid), r: S.routes.find(x => x.id === rid) }, ...others.filter((_, i) => { const c = $(`[data-sko="${i}"]`); return c && c.checked; })];
      // One update per event, with every route's skip in it. A site only added tonight just comes off again; a regular stop is marked skipped.
      const byEv = {}; picks.forEach(p => { (byEv[p.e.id] = byEv[p.e.id] || []).push(p.r); });
      const ops = Object.entries(byEv).map(([id, rs]) => ({ op: 'update', path: 'events/' + id, data: { mods: modsData(id, Object.fromEntries(rs.map(r => [r.id, m => { if ((r.stops || []).some(x => x.siteId === siteId)) { m.skip = m.skip || {}; m.skip[siteId] = { why, by: S.me, at: Date.now() }; } else dropAdd(m, siteId); logMod(m, 'skip', siteId, { why }); }]))) } }));
      try { await backend.batch(ops); toast(picks.length > 1 ? `Skipped on ${picks.length} routes for tonight` : 'Skipped for tonight'); again(); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  const all = $('#skAll'), one = $('#skOne'); if (all) all.onclick = () => $$('[data-sko]').forEach(c => { c.checked = true; }); if (one) one.onclick = () => $$('[data-sko]').forEach(c => { c.checked = false; });
}
async function unskip(rid, eid, siteId) {
  const ev = evById(eid), sk = (((ev.mods || {})[rid] || {}).skip || {})[siteId] || {};
  const ops = [];
  if (sk.to && sk.toEv && sk.toEv !== eid) {
    ops.push({ op: 'update', path: 'events/' + eid, data: { mods: modsData(eid, { [rid]: m => { dropSkip(m, siteId); logMod(m, 'unmove', siteId, { why: sk.why || '' }); } }) } });
    ops.push({ op: 'update', path: 'events/' + sk.toEv, data: { mods: modsData(sk.toEv, { [sk.to]: m => { dropAdd(m, siteId); logMod(m, 'takenback', siteId, { from: rid }); } }) } });
  } else {
    const edits = { [rid]: m => { dropSkip(m, siteId); logMod(m, sk.to ? 'unmove' : 'unskip', siteId, { why: sk.why || '' }); } }; if (sk.to) edits[sk.to] = m => { dropAdd(m, siteId); logMod(m, 'takenback', siteId, { from: rid }); };
    ops.push({ op: 'update', path: 'events/' + eid, data: { mods: modsData(eid, edits) } });
  }
  try { await backend.batch(ops); toast(sk.to ? 'Moved back' : 'Back on the route'); routeDetail(rid, eid); } catch (e) { toast(errText(e), 'bad'); }
}
/* Move a site to another running route for tonight: it comes off this one (marked "moved") and goes on theirs, at the end or as their next stop. */
// again: the site is already done on this route; send it to another route as a new stop (a second pass), keeping this visit.
function moveSite(rid, eid, siteId, again = false) {
  const s = S.sites[siteId] || {}, back = () => routeDetail(rid, eid), r = S.routes.find(x => x.id === rid);
  // Do it again: this same route can take it back (it goes on its list again as DO AGAIN), or another running route.
  const targets = [...(again && r ? [{ e: evById(eid), x: r, same: true }] : []), ...running().flatMap(e => evRoutes(e).filter(x => !(x.id === rid && e.id === eid)).map(x => ({ e, x })))];
  if (!targets.length) { toast('No other route is running', 'bad'); return; }
  dialog(again ? `Do it again: ${s.name}` : `Move ${s.name}`, `<label class="f" for="mvT">${again ? 'Which route goes' : 'To which route'}</label><select id="mvT">${targets.map((t, i) => { const { e, x } = t;
      const st = routeStats(x, visitsOf(e.id), e);
      return `<option value="${i}">${t.same ? `Same route: ${esc(x.label)} (the same crew goes back)` : `${esc(x.label)} · ${st.done.length}/${st.stops.length} done`}${running().length > 1 && !t.same ? ' · ' + esc(e.name || '') : ''}</option>`; }).join('')}</select>
    <label class="f" for="mvP">Where on their list</label><select id="mvP"><option value="next">Next up (right after the site they’re on)</option><option value="end">At the end</option></select>
    <p class="small muted">${again ? 'For tonight only. The finished visit stays as it is. The site goes back on the list as <b>DO AGAIN</b> (a new visit, FLHA and photos when they go), with no “already done” message.' : 'For tonight only. Both crews see the change right away; this route shows it as moved.'}</p><div class="err" id="mvErr"></div>`,
    [{ label: 'Cancel', run: back }, { label: again ? 'Send it' : 'Move it', cls: 'primary', run: async () => {
      const { e: te, x: tr, same } = targets[+$('#mvT').value], tst = routeStats(tr, visitsOf(te.id), te);
      if (same) {   // back on this route's own list, marked DO AGAIN; done again once a visit after now is finished
        let pos = null;
        if ($('#mvP').value === 'next') { const nx = tst.open ? tst.stops[tst.stops.findIndex(y => y.siteId === tst.open.siteId) + 1] : tst.nextS; pos = nx ? tst.list.findIndex(y => y.siteId === nx.siteId) : null; }
        const cur = tst.list.find(y => y.siteId === siteId) || {};
        const ed = m => { dropSkip(m, siteId); dropAdd(m, siteId); m.add = [...(m.add || []), { siteId, lo: cur.lo ?? null, hi: cur.hi ?? null, pos, from: rid, by: S.me, at: Date.now(), again: true }]; logMod(m, 'again', siteId); };
        try { await backend.update('events/' + eid, { mods: modsData(eid, { [rid]: ed }) }); toast(`Back on ${tr.label} to do again`); back(); } catch (err) { $('#mvErr').textContent = errText(err); }
        return;
      }
      const tItem = tst.list.find(y => y.siteId === siteId);
      if (tItem && !tItem.skip) { $('#mvErr').textContent = `${tr.label} already has this site.`; return; }
      if (again && visitsOf(te.id).some(v => v.routeId === tr.id && v.siteId === siteId && v.status !== 'cancelled')) { $('#mvErr').textContent = `${tr.label} already did this site tonight.`; return; }
      let pos = null;
      if ($('#mvP').value === 'next') { const nx = tst.open ? tst.stops[tst.stops.findIndex(y => y.siteId === tst.open.siteId) + 1] : tst.nextS; pos = nx ? tst.list.findIndex(y => y.siteId === nx.siteId) : null; }
      const src = evStops(evById(eid), r, S.sites).find(y => y.siteId === siteId) || {}, own = (r.stops || []).some(y => y.siteId === siteId);
      const srcEdit = m => { if (again) return; if (own) { m.skip = m.skip || {}; m.skip[siteId] = { why: 'Moved to ' + tr.label, to: tr.id, toEv: te.id, by: S.me, at: Date.now() }; } else dropAdd(m, siteId); logMod(m, 'moveout', siteId, { to: tr.id }); };
      const tgtEdit = m => { dropSkip(m, siteId); if (!tItem) { dropAdd(m, siteId); m.add = [...(m.add || []), { siteId, lo: src.lo ?? null, hi: src.hi ?? null, pos, from: rid, by: S.me, at: Date.now(), ...(again ? { again: true } : {}) }]; } logMod(m, again ? 'again' : 'movein', siteId, { from: rid }); };
      const ops = te.id === eid ? [{ op: 'update', path: 'events/' + eid, data: { mods: modsData(eid, { [rid]: srcEdit, [tr.id]: tgtEdit }) } }]
        : [{ op: 'update', path: 'events/' + eid, data: { mods: modsData(eid, { [rid]: srcEdit }) } }, { op: 'update', path: 'events/' + te.id, data: { mods: modsData(te.id, { [tr.id]: tgtEdit }) } }];
      try { await backend.batch(again ? ops.filter(o => !(o.path === 'events/' + eid && te.id !== eid)) : ops); toast(again ? `Sent to ${tr.label} to do again` : `Moved to ${tr.label}`); back(); } catch (err) { $('#mvErr').textContent = errText(err); }
    } }]);
}

function visitLine(v, site) {
  const fl = [];
  if (v.status === 'open') fl.push(`<span class="flag amber">open ${dur(Date.now() - v.startMs)}</span>`);
  if (v.status === 'done' && onMs(v) < SHORT_MS) fl.push('<span class="flag amber">under 5 min</span>');
  // Start is tapped when leaving the last site (the drive counts against this one), so only where Complete was tapped is checked.
  const d = v.status === 'done' ? metres(site, v.endGeo) : null; if (d != null && d > FAR_M) fl.push(`<span class="flag amber">finished ${d > 1500 ? (d / 1000).toFixed(1) + ' km' : d + ' m'} from site</span>`);
  if (v.editedBy) fl.push(`<span class="flag green">edited by ${esc(first(v.editedBy))}</span>`);
  if (v.sanded === true) fl.push('<span class="flag green">🚛 sanded</span>'); else if (v.sanded === false) fl.push('<span class="flag">not sanded</span>');
  return `${t12(v.startMs)}–${v.endMs ? t12(v.endMs) : '…'} ${v.endMs ? '· ' + dur(onMs(v)) : ''}${v.pausedAt && !v.endMs ? ' · <b class="flag amber">⏸ paused since ' + t12(v.pausedAt) + '</b>' : ''}${pausedMs(v) && (v.endMs || !v.pausedAt) ? ` · <span class="flag">⏸ paused ${esc(dur(pausedMs(v)))} (${esc(pauseTxt(v))})</span>` : ''} · ${esc((v.crew || [v.startBy]).map(first).join(', '))}
    ${v.weather ? ' · 🌡 ' + esc(wxText(v.weather)) : ''}${meltText(v) ? ' · 🧂 ' + esc(meltText(v)) : v.melt && +v.melt.amt === 0 ? ' · 🧂 no ice melt' : ''}${rsMins(v) ? ` · <b class="flag">🏠 ${esc(rsText(v))}</b>` : ''}${flhaOk(v.flha) ? ' · FLHA ✓' : ''} ${v.startGeo ? `· <a href="${geoLink(v.startGeo)}" target="_blank" rel="noopener">start GPS</a>` : ''} ${v.endGeo ? `<a href="${geoLink(v.endGeo)}" target="_blank" rel="noopener">end GPS</a>` : ''} ${fl.join('')}`;
}
function upd(id, data, rid, eid) { backend.update('visits/' + id, data).then(() => { toast('Saved'); if (rid) setTimeout(() => routeDetail(rid, eid), 50); }).catch(e => toast(errText(e), 'bad')); }
const toLocal = ms => { if (!ms) return ''; const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
function editVisit(id, rid, eid) {
  const v = visitsOf(eid).find(x => x.id === id); if (!v) return;
  dialog('Edit visit times', `<p class="muted small">${esc((S.sites[v.siteId] || {}).name || '')}. The report shows that you edited it.</p>
    <label class="f">Start</label><input type="datetime-local" id="vs" value="${toLocal(v.startMs)}">
    <label class="f">Complete</label><input type="datetime-local" id="ve" value="${toLocal(v.endMs)}">
`,
    [{ label: 'Cancel', run: () => routeDetail(rid, eid) }, { label: 'Save', cls: 'primary', run: () => {
      const s = new Date($('#vs').value).getTime(), e = $('#ve').value ? new Date($('#ve').value).getTime() : null;
      if (!s || (e && e < s)) return toast('Check the times', 'bad');
      upd(id, { startMs: s, endMs: e, status: e ? 'done' : 'open', editedBy: S.me, editedMs: Date.now() }, rid, eid);
    } }]);
}

/* Why a job went out: regular service, a customer call-back, or a complaint (with a short note). Saved on the event as reason / reasonNote. */
const REASONS = [['', 'Regular service'], ['callback', 'Customer call-back'], ['complaint', 'Complaint']];
const reasonLabel = ev => ev && ev.reason ? (REASONS.find(x => x[0] === ev.reason) || [, ''])[1] : '';
const reasonTag = ev => ev && ev.reason ? ` <span class="flag ${ev.reason === 'complaint' ? 'red' : 'amber'}">${esc(reasonLabel(ev))}</span>` : '';
const reasonFields = (id, val = '', note = '') => `<div class="two"><div><label class="f" for="${id}R">Reason</label><select id="${id}R">${REASONS.map(([k, l]) => `<option value="${k}" ${k === val ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
  <div><label class="f" for="${id}N">What the customer said <span class="muted small">(optional)</span></label><input id="${id}N" value="${esc(note)}" placeholder="e.g. Back entrance not cleared"></div></div>`;
const readReason = id => ({ reason: ($('#' + id + 'R') || {}).value || '', reasonNote: (($('#' + id + 'N') || {}).value || '').trim() });

/* Planned time for a route: its stop count and the total of the planned hours on the sites crews will see (contract dates counted). */
const fmtH = h => (Math.round(h * 4) / 4).toString().replace(/\.0+$/, '');
function routeTime(r) {
  const st = (r.stops || []).filter(x => siteInEffect(S.sites[x.siteId]));
  const timed = st.filter(x => x.lo != null && x.lo !== ''), lo = timed.reduce((a, x) => a + +x.lo, 0), hi = timed.reduce((a, x) => a + +(x.hi ?? x.lo), 0);
  return `${st.length} stop${st.length === 1 ? '' : 's'}${timed.length ? ` · <b>${fmtH(lo)}${hi !== lo ? '–' + fmtH(hi) : ''} hr${hi === 1 ? '' : 's'}</b>` : ''}${timed.length && timed.length < st.length ? ` <span title="Sites with no planned hours">(${st.length - timed.length} not timed)</span>` : ''}`;
}
// Route dispatch, site checks and quick jobs each have their own colour and icon, so they don't blend together.
const DKIND = { routes: ['🚚', 'Route dispatch', '#1d5fa8'], touch: ['🧹', 'Site checks & touch-ups', '#b8620e'], checks: ['👀', 'Follow-behind checks', '#0f8a7a'], quick: ['⚡', 'Quick job', '#7c3aed'] };
const kindOf = e => e.quick ? 'quick' : e.checks ? 'checks' : e.touch ? 'touch' : 'routes';
const kindTag = k => `<span class="dtag" style="--dc:${DKIND[k][2]}">${DKIND[k][0]} ${DKIND[k][1]}</span>`;
const dHead = (k, title, sub) => `<div class="dhead" style="--dc:${DKIND[k][2]}"><span class="dicon">${DKIND[k][0]}</span><div><h2>${title}</h2><div class="small">${sub}</div></div></div>`;

/* ---------- Dispatch (snow events and quick jobs) ---------- */
function events(p) {
  const run = running(), busy = {};
  for (const e of run) for (const r of evRoutes(e)) if (!rClosed(e, r.id)) busy[r.id] = e;
  const def = 'Snow event – ' + day(Date.now()) + ' ' + t12(Date.now());
  const plans = ['plow', 'drivelanes', 'sanding', 'sidewalk', 'heavy', 'day'].map(pl => [pl, S.routes.filter(r => r.plan === pl && !r.archived && !r.hidden)]).filter(x => x[1].length);
  const hiddenN = S.routes.filter(r => !r.archived && r.hidden).length;
  const pick = S.dpick || null, isTouch = pick === 'touch';
  const ACT = [['snow', '🚚', 'Snow event', 'Send routes out to clear, plow and sand', DKIND.routes[2]], ['touch', '🧹', 'Site checks & touch-ups', 'A day or two later: FLHA and photos at each site', DKIND.touch[2]],
    ...(S.routes.some(r => r.plan === 'heavy' && !r.archived && !r.hidden) ? [['heavy', '❄️', 'Heavy Snow Site Checks', 'Heavy 1 and Heavy 2: sidewalk crews with a skid steer', '#0b6e4f']] : []),
    ['quick', '⚡', 'Quick job', 'One or a few sites, one crew', DKIND.quick[2]], ...(canEditTickets() ? [['manual', '🧾', 'Manual field ticket', 'Record a visit after the fact', '#6b4fa8']] : [])];
  const prog = e => { let dn = 0, all = 0; for (const r of evRoutes(e)) { const st = routeStats(r, visitsOf(e.id), e); dn += st.done.length; all += st.stops.length; } return all ? `${dn} of ${all} sites done` : ''; };
  p.innerHTML = `${ooSetupHTML()}${crewTkHTML()}${run.length ? `<div class="card noprint" style="padding:10px 14px"><div class="small muted" style="margin-bottom:6px">Running now</div>${run.map(e => `<div class="drun" style="--dc:${DKIND[kindOf(e)][2]}"><div style="min-width:0"><b>${esc(e.name)}</b>${reasonTag(e)}
        <div class="muted small">${DKIND[kindOf(e)][0]} ${esc(DKIND[kindOf(e)][1])} · started ${esc(dayTime(e.startMs))}${e.callMs ? ' · crews start <b>' + esc(whenTxt(e.callMs)) + '</b>' : ''} · ${evRoutes(e).length} route${evRoutes(e).length === 1 ? '' : 's'}${prog(e) ? ' · <b>' + prog(e) + '</b>' : ''}</div></div>
        <div class="row" style="gap:6px;flex-wrap:nowrap">${e.quick ? `<button class="btn sm" data-qjren="${e.id}" type="button">✎ Rename</button>` : ''}<button class="btn sm" data-evd="${e.id}" type="button">Details</button><button class="btn sm danger" data-end="${e.id}" type="button">End</button></div></div>`).join('')}</div>` : ''}
    <div class="small muted" style="margin:10px 0 6px">Send something out</div>
    <div class="dacts noprint">${ACT.map(([k, ic, t, sub, c]) => `<button type="button" class="dact ${pick === k ? 'on' : ''}" data-dpick="${k}" style="--dc:${c}"><b>${ic} ${esc(t)}</b><span>${esc(sub)}</span></button>`).join('')}</div>
    <div class="card dcard" id="evCard" style="--dc:${DKIND[isTouch ? 'touch' : 'routes'][2]}" ${pick === 'snow' || pick === 'touch' || pick === 'heavy' ? '' : 'hidden'}><div class="row" style="justify-content:space-between;align-items:flex-start">${dHead(isTouch ? 'touch' : 'routes', isTouch ? 'Site checks & touch-ups' : 'Snow event', isTouch ? 'Send routes back out to check each site and touch up (FLHA and photos at every site)' : 'Send out whole routes for a snow event')}<button class="btn sm" type="button" data-dclose>✕</button></div>
      <p class="muted small">Tick the routes going out. You can run more than one snow event at once, for example sidewalks at 5 AM and plows at 8 PM. A route already in a running event can’t be added to another.</p>
      ${(soon => soon.length ? `<div class="banner info" style="margin:6px 0">📅 ${soon.map(x => `<b>${esc(x.name)}</b> ${Date.now() < x.startsOn ? 'starts' : 'started'} ${esc(day(x.startsOn))}${routesOfSite(x.id).length ? '' : ' <span class="small">(not on a route yet)</span>'}`).join(' · ')}</div>` : '')(Object.values(S.sites).filter(x => x.startsOn && x.startsOn > Date.now() - 3 * 864e5 && x.startsOn < Date.now() + 7 * 864e5))}
      <div hidden><div id="evKind">
        <label class="chk" style="border:1px solid var(--line);border-radius:8px;padding:8px 10px"><input type="radio" name="evK" value="snow" ${isTouch ? '' : 'checked'}> <b>Snow event</b> <span class="small muted">· clearing, plowing, sanding</span></label>
        <label class="chk" style="border:1px solid var(--line);border-radius:8px;padding:8px 10px"><input type="radio" name="evK" value="touch" ${isTouch ? 'checked' : ''}> <b>Site checks & touch-ups</b> <span class="small muted">· a day or two later: check each site, fix what’s needed</span></label></div>
      <p id="evKHelp">Crews do the FLHA and at least 2 photos at every site either way. With <b>Site checks & touch-ups</b> their screen and the field tickets say “Site check & touch-up”.</p>
      </div><label class="f" for="evn">Name <span class="small muted">· fills in by itself</span> <button type="button" class="link small" id="evnRn">✎ Rename</button><button type="button" class="link small" id="evnAu" hidden>↺ Automatic name</button></label><input id="evn" data-auto="1" value="${esc(evAuto([], isTouch, null))}" readonly class="autoname">
      ${reasonFields('evRs')}
      ${whenField('evCall', null)}
      <p class="small muted" style="margin-top:2px">This is the start time for all routes. To give a route its own time, pick it beside the route below. <button class="link" type="button" data-rcall-all>Use this time for every route</button></p>
      <label class="f" for="evNote">Note to every crew <span class="muted small">(optional: shows at the top of their route)</span></label><textarea id="evNote" rows="2" placeholder="e.g. Heavy drifting in Bearspaw: sand every entrance"></textarea>
      <label class="f">Routes going out</label>
      ${plans.map(([pl, rs]) => `<details class="dgrp" data-grp="${pl}"><summary><b>${esc(PLANS[pl].label)}</b> ${planSvcText(pl) ? `<span class="svctag">${esc(planSvcText(pl))}</span>` : ''} <span class="small muted">${rs.length} route${rs.length === 1 ? '' : 's'}</span> <span class="tag blue" data-gcount="${pl}" hidden></span></summary>
        <div style="text-align:right"><button class="link" data-all="${pl}" type="button">Select all</button></div><div class="checks">${rs.map(r => `<div class="row" style="gap:6px;align-items:center"><label style="flex:1 1 220px;${busy[r.id] ? 'opacity:.55' : ''}"><input type="checkbox" data-plan="${pl}" value="${r.id}" ${busy[r.id] ? 'disabled' : ''}>
          ${esc(r.label)}${r.crewLabel ? ' · ' + esc(r.crewLabel) : ''} <span class="small muted">· ${routeTime(r)}</span>${busy[r.id] ? ` <span class="small muted">(in ${esc(busy[r.id].name)})</span>` : ''}</label>${busy[r.id] ? '' : routeTimeSel(r.id, null)}</div>`).join('')}</div></details>`).join('')}
      <p class="small muted">Full plow routes and Plow Drive Lanes Only routes use the same machines, so usually tick one or the other.${hiddenN ? ` ${hiddenN} hidden route${hiddenN > 1 ? 's aren’t' : ' isn’t'} listed; show ${hiddenN > 1 ? 'them' : 'it'} on Routes.` : ''}</p>
      ${Object.values(S.sites).some(x => x.priority) ? `<label class="chk prisw"><input type="checkbox" id="evPri" style="width:auto"> ⭐ <b>Priority sites first</b> <span class="small muted" id="evPriN">· crews get only the ⭐ sites on their route, in the quickest order for just those sites (the saved route isn’t changed). Tap “Send out the rest” on the dashboard when they’re done.</span></label><div id="evPriPick" hidden></div>` : ''}
      <div class="err" id="everr"></div>
      <button class="btn go" id="startEv" type="button">${isTouch ? 'Send out site checks & touch-ups' : 'Start Job'}</button></div>
    ${pick === 'checks' ? `<div class="row noprint" style="justify-content:flex-end;margin:4px 0 -6px"><button class="btn sm" type="button" data-dclose>✕ Close</button></div>${checksCard(busy)}` : `<div hidden>${checksCard(busy)}</div>`}
    ${pick === 'quick' ? `<div class="row noprint" style="justify-content:flex-end;margin:4px 0 -6px"><button class="btn sm" type="button" data-dclose>✕ Close</button></div>${quickJobCard()}` : `<div hidden>${quickJobCard()}</div>`}
    <details class="card dgrp" id="pastEv" ${S.pastOpen ? 'open' : ''} style="margin-top:14px"><summary><b>Past events</b> <span class="small muted">· last ${Math.min(10, S.events.length)}${S.events.length > 10 ? ', search for older' : ''}</span></summary>
    <input id="pastQ" type="search" placeholder="🔍 Search past events by name or date" value="${esc(S.pastQ || '')}" style="margin:8px 0">
    ${pastEventsHTML()}</details>${ctSwitchHTML()}`;
  wireOoSetup(p);
  // Heavy Snow Site Checks tile: the snow event card with the heavy routes ticked and their group open (untick or add others as needed).
  if (pick === 'heavy') setTimeout(() => { const g = $('details.dgrp[data-grp="heavy"]', p); if (g) g.open = true;
    $$('input[data-plan="heavy"]:not(:disabled)', p).forEach(i => { if (!i.checked) { i.checked = true; i.dispatchEvent(new Event('change', { bubbles: true })); } });
    const c = $('#evCard', p); if (c) c.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 0);
  $$('[data-all]', p).forEach(b => b.onclick = () => { const bs = $$(`input[data-plan="${b.dataset.all}"]:not(:disabled)`, p); const on = bs.some(x => !x.checked); bs.forEach(x => { x.checked = on; }); b.textContent = on ? 'Clear' : 'Select all'; $$('[data-gcount]', p).forEach(t => { const n = $$(`input[data-plan="${t.dataset.gcount}"]:checked`, p).length; t.hidden = !n; t.textContent = n + ' picked'; }); });
  const defTouch = 'Site checks & touch-ups – ' + day(Date.now());
  // The name follows what's picked (routes, kind, crew start day) until someone types their own.
  const priRefresh = () => { const box = $('#evPriPick', p), sw = $('#evPri', p); if (!box || !sw) return; box.hidden = !sw.checked; if (!sw.checked) return;
    const keep = box.dataset.touched ? priPicked(box) : null; box.innerHTML = `<p class="small" style="margin:6px 0 2px"><b>Tonight’s priority sites</b> <span class="muted">· ⭐ ones are ticked. Untick or tick for tonight only.</span></p>` + priPickHTML($$('input[data-plan]:checked', p).map(i => i.value), keep); wirePriPick(box); box.onchange = () => { box.dataset.touched = '1'; }; };
  p.addEventListener('change', e => { if (e.target.matches('#evPri, input[data-plan]')) priRefresh(); });
  const evSync = () => { const n = $('#evn', p); if (!n || n.dataset.auto !== '1') return; const t = ($$('[name="evK"]', p).find(x => x.checked) || {}).value === 'touch';
    n.value = evAuto($$('input[data-plan]:checked', p).map(i => routeById(i.value)).filter(Boolean), t, readWhen('evCall'), !t && !!($('#evPri', p) && $('#evPri', p).checked)); };
  if ($('#evn', p)) { const n0 = $('#evn', p);
    $('#evnRn', p).onclick = () => { n0.readOnly = false; n0.dataset.auto = '0'; n0.classList.remove('autoname'); n0.focus(); n0.select(); $('#evnRn', p).hidden = true; $('#evnAu', p).hidden = false; };
    $('#evnAu', p).onclick = () => { n0.readOnly = true; n0.dataset.auto = '1'; n0.classList.add('autoname'); $('#evnRn', p).hidden = false; $('#evnAu', p).hidden = true; evSync(); };
    p.addEventListener('change', e => { if (e.target.matches('input[data-plan], [name="evK"], #evCallD, #evCallT, #evPri')) evSync(); }); p.addEventListener('click', e => { if (e.target.closest('[data-all]')) setTimeout(evSync, 0); }); evSync(); }
  $$('[name="evK"]', p).forEach(x => x.onchange = () => { const n = $('#evn', p), t = x.value === 'touch'; if (n.value === def || n.value === defTouch) n.value = t ? defTouch : def; $('#startEv', p).textContent = t ? 'Send out site checks & touch-ups' : 'Start Job'; });
  twoTap($('#startEv'), 'Tap again to start it', async () => {
    const routes = $$('input[data-plan]:checked', p).map(i => i.value), touch = ($$('[name="evK"]', p).find(x => x.checked) || {}).value === 'touch';
    if (!routes.length) { $('#everr').textContent = 'Tick at least one route.'; return; }
    const id = backend.newId('events');
    const callMs = readWhen('evCall'), rt = routeTimes(p, 'evCall'), callBy = {};
    for (const rid of routes) if (rt[rid]) callBy[rid] = rt[rid];
    const prio = !touch && !!($('#evPri') && $('#evPri').checked);
    const nt = $('#evNote').value.trim(), name = ($('#evn').dataset.auto === '0' && $('#evn').value.trim()) || evAuto(routes.map(routeById).filter(Boolean), touch, callMs, prio), rsn = readReason('evRs');
    const go = async (mods = {}) => {
      const prioSet = prio && $('#evPriPick', p) ? priPicked($('#evPriPick', p)) : null;
      if (prio) for (const rid of routes) { const o = priOrder(routeById(rid), prioSet); if (o.length > 1) { mods[rid] = mods[rid] || {}; mods[rid].order = o; } }
      try {
        await backend.set('events/' + id, { name, routes, startMs: Date.now(), startedBy: S.me, active: true, ...(touch ? { touch: true } : {}), ...(prio ? { prio: true, ...(prioSet ? { prioSet } : {}) } : {}), callMs, callBy, ...rsn, mods, notes: nt ? { '*': { text: nt, by: S.me, at: Date.now() } } : {} });
        ensureVisits(id); S.viewEventId = null; S.dpick = null; S.tab = 'dash'; lsSet('dr-admin-tab', 'dash'); toast(callMs ? 'Job started · crews start ' + whenTxt(callMs) : 'Job started'); drawNow();
      } catch (e) { toast(errText(e), 'bad'); }
    };
    // Sites on these routes already done for the same kind of work in the last DUP_H hours (e.g. a quick job got the priority lots first): offer to skip them.
    const dups = touch ? [] : dupsFor(routes.map(routeById).filter(Boolean), Date.now());
    if (!dups.length) return go();
    dupDialog(dups, mods => go(mods));
  });
  $$('[data-qjren]', p).forEach(b => b.onclick = () => renameQuick(b.dataset.qjren));
  $$('[data-end]', p).forEach(b => twoTap(b, 'Tap again to end it', async () => {
    const ev = evById(b.dataset.end);
    // A quick job's route is only for that job: put it away when the job ends (it stays in that event's report).
    const temp = S.routes.filter(r => r.temp && (ev.routes || []).includes(r.id)).map(r => ({ op: 'update', path: 'routes/' + r.id, data: { archived: true } }));
    try { await backend.batch([{ op: 'update', path: 'events/' + b.dataset.end, data: { active: false, endMs: Date.now(), endedBy: S.me } }, ...temp]); toast(ev.quick ? 'Quick job ended' : ev.checks ? 'Site checks ended' : 'Snow event ended'); } catch (e) { toast(errText(e), 'bad'); }
  }));
  wireQuickJob(p); wireChecks(p); wireWhen(p); wireTrig(p); wireRouteTimes(p);
  if ($('#mtNew', p)) $('#mtNew', p).onclick = () => manualTicket();
  wireCrewTk(p);
  $$('[data-dpick]', p).forEach(b => b.onclick = () => { const k = b.dataset.dpick; if (k === 'manual') return manualTicket(); S.dpick = S.dpick === k ? null : k; drawNow(); setTimeout(() => { const el = $('.dcard:not([hidden])', p); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50); });
  $$('[data-dclose]', p).forEach(b => b.onclick = () => { S.dpick = null; drawNow(); });
  { const pe = $('#pastEv', p); if (pe) pe.ontoggle = () => { S.pastOpen = pe.open; }; const pq = $('#pastQ', p); if (pq) pq.onchange = () => { S.pastQ = pq.value; S.pastOpen = true; drawNow(); }; }
  const gcount = () => $$('[data-gcount]', p).forEach(t => { const n = $$(`input[data-plan="${t.dataset.gcount}"]:checked`, p).length; t.hidden = !n; t.textContent = n + ' picked'; });
  $$('input[data-plan]', p).forEach(i => i.addEventListener('change', gcount));
  $$('[data-evd]', p).forEach(b => b.onclick = () => eventForm(b.dataset.evd));
  $$('[data-editev]', p).forEach(b => b.onclick = () => editEvent(b.dataset.editev));
  $$('[data-delev]', p).forEach(b => twoTap(b, 'Tap again to delete for good', () => deleteEvent(b.dataset.delev)));
  // Ended by mistake (or a crew is still out): put it back on the live dashboard and the crews' phones. Nothing done on it is lost.
  $$('[data-reopen]', p).forEach(b => twoTap(b, 'Tap again to reopen it', async () => {
    const ev = evById(b.dataset.reopen); if (!ev) return;
    const temp = S.routes.filter(r => r.temp && r.archived && (ev.routes || []).includes(r.id)).map(r => ({ op: 'update', path: 'routes/' + r.id, data: { archived: false } }));
    try { await backend.batch([{ op: 'update', path: 'events/' + ev.id, data: { active: true, endMs: null, endedBy: null } }, ...temp]); toast(`▶ ${ev.quick ? 'Quick job' : 'Snow event'} reopened. It’s back on the live dashboard and crews’ phones.`); } catch (e) { toast(errText(e), 'bad'); }
  }));
  const back = () => { S.backTo = { tab: 'events', label: 'Dispatch', y: window.scrollY, view: null }; S.pastOpen = true; };
  $$('[data-view]', p).forEach(b => b.onclick = () => { back(); S.viewEventId = b.dataset.view; ensureVisits(S.viewEventId); S.tab = 'dash'; window.scrollTo(0, 0); drawNow(); });
  $$('[data-rep]', p).forEach(b => b.onclick = () => { back(); S.repEventId = b.dataset.rep; ensureVisits(S.repEventId); S.tab = 'reports'; window.scrollTo(0, 0); drawNow(); });
}

/* Site checks go out on their own: during a snow event, after it, or with no snow event at all. Each run is its own event with its own report.
   "Follow crew routes" builds a check list for this run from the sites on the routes you pick (e.g. Sidewalk Crew 2 + Day Crew).
   Saved check routes (Routes → Site checks) can go out too. Whoever is ticked sees it first on their phone. */
function checksCard(busy) {
  const saved = S.routes.filter(r => r.plan === 'checks' && !r.temp && !r.archived);
  const crewRs = S.routes.filter(r => !r.archived && !r.hidden && !r.temp && PLANS[r.plan] && r.plan !== 'checks');
  const outNow = new Set(running().filter(e => !e.checks).flatMap(e => evRoutes(e).map(r => r.id)));
  const groups = ['plow', 'drivelanes', 'sanding', 'sidewalk', 'heavy', 'day'].map(pl => [pl, crewRs.filter(r => r.plan === pl)]).filter(g => g[1].length);
  const ppl = S.people.filter(x => x.active !== false).sort((a, b) => a.name.localeCompare(b.name));
  const lbl = r => `<label><input type="checkbox" data-ckf value="${esc(r.id)}">${esc(r.label)}${r.crewLabel ? ' · ' + esc(r.crewLabel) : ''} <span class="small muted">· ${routeTime(r)}</span>${outNow.has(r.id) ? ' <span class="flag green">Out now</span>' : ''}</label>`;
  return `<div class="card dcard" id="ckCard" style="--dc:${DKIND.checks[2]}">${dHead('checks', 'Follow behind the crews (same day)', 'See which sites the crews have finished so you can check them. No photos.')}
    <p class="muted small">Pick the crew routes to check behind. The checker gets all their sites in one list; on their phone, sites the crews have finished show as ready to check, in the order the crews finished them. Works with no snow event running too.</p>
    <label class="f" for="ckN">Name</label><input id="ckN" value="${esc('Follow-behind checks – ' + day(Date.now()))}">
    <h3 class="row" style="justify-content:space-between">Follow these crew routes ${outNow.size ? '<button class="link" id="ckOut" type="button">Tick the routes out now</button>' : ''}</h3>
    ${groups.map(([pl, rs]) => `<div class="small muted" style="margin-top:6px">${esc(PLANS[pl].label)}</div><div class="checks">${rs.map(lbl).join('')}</div>`).join('') || '<p class="small muted">No routes yet.</p>'}
    ${saved.length ? `<h3>Saved check routes</h3><div class="checks">${saved.map(r => `<label style="${busy[r.id] ? 'opacity:.55' : ''}"><input type="checkbox" data-ckr value="${esc(r.id)}" ${busy[r.id] ? 'disabled' : ''}>${esc(r.label)} <span class="small muted">· ${(r.stops || []).length} sites${busy[r.id] ? ` · out now in ${esc(busy[r.id].name)}` : ''}</span></label>`).join('')}</div>` : ''}
    <h3>Who’s checking</h3><div class="checks" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:4px 8px">${ppl.map(x => `<label style="margin:0;padding:6px 8px;min-height:40px"><input type="checkbox" data-ckp value="${esc(x.id)}">${esc(x.name)}</label>`).join('')}</div>
    <p class="small muted">They see it at the top of their list on the crew app. Anyone signed in can also pick it from “All routes running now”.</p>
    ${whenField('ckCall', null)}
    <div class="err" id="ckErr"></div><button class="btn go" id="ckGo" type="button">Send out follow-behind checks</button></div>`;
}
function wireChecks(p) {
  const go = $('#ckGo', p); if (!go) return;
  const outNow = new Set(running().filter(e => !e.checks).flatMap(e => evRoutes(e).map(r => r.id)));
  if ($('#ckOut', p)) $('#ckOut', p).onclick = () => $$('[data-ckf]', p).forEach(c => { c.checked = outNow.has(c.value); });
  $$('[data-ckr]', p).forEach(c => c.onchange = () => { const mem = new Set(S.routes.filter(r => $$('[data-ckr]:checked', p).some(x => x.value === r.id)).flatMap(r => r.members || [])); if (mem.size) $$('[data-ckp]', p).forEach(x => { x.checked = x.checked || mem.has(x.value); }); });
  twoTap(go, 'Tap again to send it out', async () => {
    const follow = $$('[data-ckf]:checked', p).map(x => x.value), saved = $$('[data-ckr]:checked', p).map(x => x.value), who = $$('[data-ckp]:checked', p).map(x => x.value);
    if (!follow.length && !saved.length) { $('#ckErr').textContent = 'Tick at least one route to check.'; return; }
    const name = $('#ckN').value.trim() || 'Follow-behind checks – ' + day(Date.now()), id = backend.newId('events'), ops = [], routes = [...saved];
    if (follow.length) {
      const fr = follow.map(rid => S.routes.find(r => r.id === rid)).filter(Boolean), seen = new Set(), stops = [];
      for (const r of fr) for (const st of r.stops || []) if (S.sites[st.siteId] && !seen.has(st.siteId)) { seen.add(st.siteId); stops.push({ siteId: st.siteId, lo: null, hi: null }); }
      const rid = backend.newId('routes');
      ops.push({ op: 'set', path: 'routes/' + rid, data: { plan: 'checks', temp: true, label: 'Checking: ' + fr.map(r => r.label).join(' + '), order: 0, color: '#0e8f6e', area: 'Site checks', follow,
        crewLabel: crewText(who), machine: '', members: who, stops, archived: false, hidden: false } });
      routes.unshift(rid);
    }
    if (who.length) saved.forEach(rid => ops.push({ op: 'update', path: 'routes/' + rid, data: { members: who, crewLabel: crewText(who) } }));
    ops.push({ op: 'set', path: 'events/' + id, data: { name, routes, startMs: Date.now(), startedBy: S.me, active: true, checks: true, callMs: readWhen('ckCall') } });
    try { await backend.batch(ops); ensureVisits(id); S.viewEventId = null; S.dpick = null; S.tab = 'dash'; lsSet('dr-admin-tab', 'dash'); toast('Follow-behind checks sent out'); drawNow(); } catch (e) { toast(errText(e), 'bad'); }
  });
}

/* Editing and deleting snow events is for Jody only.
   The app hides the button from everyone else; firestore.rules also limits deleting events to the owner login. */
function canDeleteEvents() {
  const me = S.people.find(x => x.id === S.me);
  return !!me && /^jody\b/i.test((me.name || '').trim());
}
async function deleteEvent(eid) {
  const ev = evById(eid);
  if (!ev || ev.active === true || !canDeleteEvents()) return;
  try {
    const [vs, cs] = await Promise.all([backend.list('visits', [['eventId', '==', eid]]), backend.list('crews', [['eventId', '==', eid]])]);
    // A quick job's route belongs only to that job, so it goes too.
    const temp = S.routes.filter(r => r.temp && (ev.routes || []).includes(r.id) && !S.events.some(e => e.id !== eid && (e.routes || []).includes(r.id)));
    const ops = [...vs.map(v => ({ op: 'delete', path: 'visits/' + v.id })), ...cs.map(c => ({ op: 'delete', path: 'crews/' + c.id })), ...temp.map(r => ({ op: 'delete', path: 'routes/' + r.id }))];
    for (let i = 0; i < ops.length; i += 400) await backend.batch(ops.slice(i, i + 400));
    await backend.del('events/' + eid);
    if (S.watchers[eid]) { try { S.watchers[eid](); } catch (e) {} delete S.watchers[eid]; }
    if (S.watchers[eid + '-crews']) { try { S.watchers[eid + '-crews'](); } catch (e) {} delete S.watchers[eid + '-crews']; }
    delete S.visitsBy[eid]; delete S.crewsBy[eid];
    if (S.viewEventId === eid) S.viewEventId = null;
    if (S.repEventId === eid) S.repEventId = null;
    toast(ev.quick ? 'Quick job deleted' : 'Snow event deleted');
  } catch (e) { toast(errText(e), 'bad'); }
}

/* Jody only: delete a route for good, with its visit history. Past snow events lose it from their route lists;
   a past quick job left with no route is deleted too. A route in a running snow event can't be deleted. */
async function deleteRoute(rid) {
  const r = S.routes.find(x => x.id === rid);
  if (!r || !canDeleteEvents()) return;
  if (running().some(e => (e.routes || []).includes(rid))) { toast('This route is in a running snow event. End that event first.', 'bad'); return; }
  try {
    const [vs, cs] = await Promise.all([backend.list('visits', [['routeId', '==', rid]]), backend.list('crews', [['routeId', '==', rid]])]);
    const evs = S.events.filter(e => (e.routes || []).includes(rid));
    const ops = [...vs.map(v => ({ op: 'delete', path: 'visits/' + v.id })), ...cs.map(c => ({ op: 'delete', path: 'crews/' + c.id })),
      ...evs.map(e => { const left = e.routes.filter(x => x !== rid); return left.length || !e.quick ? { op: 'update', path: 'events/' + e.id, data: { routes: left } } : { op: 'delete', path: 'events/' + e.id }; })];
    for (let i = 0; i < ops.length; i += 400) await backend.batch(ops.slice(i, i + 400));
    await backend.del('routes/' + rid);
    if (rsRoute === rid) { rsRoute = null; lsSet('dr-rs-route', null); }
    toast('Route deleted: ' + r.label);
  } catch (e) { toast(errText(e), 'bad'); }
}

/* Jody only: change a snow event's name, start and end times, and which routes are in it. */
function editEvent(eid) {
  const ev = evById(eid); if (!ev || !canDeleteEvents()) return;
  const cur = new Set(evRoutes(ev).map(r => r.id));
  const busy = {}; for (const e of running()) if (e.id !== eid) for (const r of evRoutes(e)) if (!rClosed(e, r.id)) busy[r.id] = e;
  const vis = visitsOf(eid);
  const plans = Object.keys(PLANS).map(pl => [pl, S.routes.filter(r => r.plan === pl && (cur.has(r.id) || (!r.archived && !r.hidden)))]).filter(x => x[1].length);
  const body = `<label class="f" for="eeN">Name</label><input id="eeN" value="${esc(ev.name || '')}">
    <label class="f" for="eeS">Started</label><input id="eeS" type="datetime-local" value="${toLocal(ev.startMs)}">
    ${whenField('eeCall', ev.callMs)}
    ${ev.active === true ? '<p class="small muted">Still running: end it from the Dispatch tab.</p>' : `<label class="f" for="eeE">Ended</label><input id="eeE" type="datetime-local" value="${toLocal(ev.endMs)}">`}
    ${plans.map(([pl, rs]) => `<h3>${esc(PLANS[pl].label)}</h3><div class="checks">${rs.map(r => {
      const n = vis.filter(v => v.routeId === r.id && v.status !== 'cancelled').length, dis = ev.active === true && busy[r.id] && !cur.has(r.id);
      return `<label style="${dis ? 'opacity:.55' : ''}"><input type="checkbox" data-eer value="${r.id}" ${cur.has(r.id) ? 'checked' : ''} ${dis ? 'disabled' : ''}>${esc(r.label)}${r.crewLabel ? ' · ' + esc(r.crewLabel) : ''}${n ? ` <span class="small muted">(${n} site visit${n > 1 ? 's' : ''} logged)</span>` : ''}</label>`; }).join('')}</div>`).join('')}
    <p class="small muted">Taking a route out hides its logged visits from this event’s dashboard and report. Ticking it again brings them back.</p><div class="err" id="eeErr"></div>`;
  dialog('Edit snow event', body, [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async d => {
    const routes = $$('input[data-eer]:checked', d).map(i => i.value);
    const sMs = $('#eeS').value ? new Date($('#eeS').value).getTime() : ev.startMs;
    const eMs = $('#eeE') && $('#eeE').value ? new Date($('#eeE').value).getTime() : ev.endMs;
    if (!routes.length) { $('#eeErr').textContent = 'Keep at least one route.'; return; }
    if (ev.active !== true && eMs && sMs && eMs < sMs) { $('#eeErr').textContent = 'The end time is before the start time.'; return; }
    const data = { name: $('#eeN').value.trim() || ev.name, startMs: sMs, routes, callMs: readWhen('eeCall') };
    if (ev.active !== true && eMs) data.endMs = eMs;
    try { await backend.update('events/' + eid, data); ensureVisits(eid); d.close(); toast('Snow event saved'); } catch (e) { $('#eeErr').textContent = errText(e); }
  } }]);
  wireWhen($('#dlg'));
}

/* ---------- Quick job: a one-off route with just the sites you pick, run as its own event ---------- */
const QJ = { name: '', auto: true, sites: [], crew: [], q: '', call: null, svcs: [], bill: '', reason: '', note: '' };
// Job names: built from what's picked and the day the crews go out (the crew start time), not the day it was set up.
// e.g. "Plow · Fidelity · Dave & Luke · Wed, Dec 16". They fill in by themselves until someone types their own name.
const jobDay = ms => new Date(ms || Date.now()).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' });
const firstNames = ids => { const n = ids.map(id => pname(id).split(' ')[0]).filter(Boolean); return n.length > 3 ? n.slice(0, 3).join(', ') + ' +' + (n.length - 3) : n.join(' & '); };
const qjDefault = (call = null) => 'Quick job · ' + jobDay(call);
const qjAuto = () => { const sv = QJ.svcs.map(k => SVC[k] || QJ_EXTRA[k] || (k === 'other' ? 'Other work' : k)).join(' + ');
  const site = QJ.sites.length === 1 ? (S.sites[QJ.sites[0]] || {}).name : '';
  return [sv || 'Quick job', site, firstNames(QJ.crew), jobDay(QJ.call)].filter(Boolean).join(' · '); };
const evAuto = (routes, touch, call, prio) => { const kinds = [...new Set(routes.map(r => (PLANS[r.plan] || {}).short || r.label))];
  return [touch ? 'Site checks' : 'Snow event', prio ? '⭐ Priority first' : '', kinds.length > 3 ? routes.length + ' routes' : kinds.join(', '), jobDay(call)].filter(Boolean).join(' · '); };
function quickJobCard() {
  const ppl = S.people.filter(x => x.active !== false).sort((a, b) => a.name.localeCompare(b.name));
  return `<div class="card dcard" id="qjCard" style="--dc:${DKIND.quick[2]}">${dHead('quick', 'Quick job', 'One-off work at the sites you pick')}
    <p class="muted small">For one-off work: only the sites you pick go out, as their own route and their own event, so the report shows just those sites. Crews see it at the top of their route list.</p>
    <label class="f" for="qjName">Name <span class="small muted">· fills in by itself</span> <button type="button" class="link small" id="qjRn" ${QJ.auto ? '' : 'hidden'}>✎ Rename</button><button type="button" class="link small" id="qjAu" ${QJ.auto ? 'hidden' : ''}>↺ Automatic name</button></label><input id="qjName" value="${esc(QJ.auto ? qjAuto() : QJ.name)}" ${QJ.auto ? 'readonly class="autoname"' : ''}>
    <label class="f" for="qjFind">Add sites</label><input id="qjFind" type="search" value="${esc(QJ.q)}" placeholder="Search a site name, client or address" autocomplete="off">
    <div id="qjHits"></div>
    <div class="row" style="gap:6px;align-items:center;margin:6px 0;flex-wrap:wrap"><label class="small" for="qjFrom" style="margin:0">Or load every site from a route:</label><select id="qjFrom" style="width:auto;flex:0 1 260px"><option value="">Pick a route…</option>${S.routes.filter(r => !r.temp && r.plan !== 'quick' && (r.stops || []).length).sort((a, b) => ((PLANS[a.plan] || {}).label || a.plan).localeCompare((PLANS[b.plan] || {}).label || b.plan) || (a.order || 0) - (b.order || 0)).map(r => `<option value="${esc(r.id)}">${esc(((PLANS[r.plan] || {}).label || r.plan) + ' · ' + (r.label || r.name || r.id))} (${(r.stops || []).length})</option>`).join('')}</select></div>
    <p class="small" style="margin:6px 0"><button class="link" id="qjNew" type="button">+ Site isn’t in the list: add a new site</button></p>
    <div id="qjList">${qjListHTML()}</div>
    <div style="margin-top:10px"><button type="button" class="btn" id="qjWho" aria-expanded="${QJ.whoOpen || QJ.crew.length ? 'true' : 'false'}">👥 Who’s going${QJ.crew.length ? ` (${QJ.crew.length})` : ''} ${QJ.whoOpen || QJ.crew.length ? '▴' : '▾'}</button>
      <span class="muted small">optional: it shows as their route at the top of the crew app</span></div>
    <div id="qjWhoBox" ${QJ.whoOpen || QJ.crew.length ? '' : 'hidden'} style="margin-top:6px">
      <div class="checks" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:4px 8px">${ppl.map(x => `<label style="margin:0;padding:6px 8px"><input type="checkbox" data-qjc="${esc(x.id)}" ${QJ.crew.includes(x.id) ? 'checked' : ''}>${esc(x.name)}</label>`).join('')}</div></div>
    <div class="qjsec"><div class="qjh">What they’re doing <span class="small muted">tick every task, e.g. Plowing and Sanding</span></div>
      <div class="qjbill" id="qjSvc">${QJ_TASKS.map(([k, l]) => `<label class="qjb${QJ.svcs.includes(k) ? ' on' : ''}"><input type="checkbox" data-qjt="${k}" ${QJ.svcs.includes(k) ? 'checked' : ''}><span><b>${esc(l)}</b><span class="small muted">${esc(QJ_DESC[k] || '')}</span></span></label>`).join('')}</div></div>
    <div class="qjsec"><div class="qjh">How it’s billed</div>
      <div class="qjbill" role="radiogroup" aria-label="How it’s billed">${QJ_BILL.map(([k, l]) => { const [t, sub] = l.split(/:\s*|\s+-\s+/); return `<label class="qjb${QJ.bill === k ? ' on' : ''}"><input type="radio" name="qjBill" value="${k}" ${QJ.bill === k ? 'checked' : ''}><span><b>${esc(t)}</b>${sub ? `<span class="small muted">${esc(sub)}</span>` : ''}</span></label>`; }).join('')}</div>
      <p class="small muted" style="margin:6px 0 0">Only plowing, sidewalk and sanding billed as a contract service count toward a site’s monthly services. Extra billing shows on the billing report.</p></div>
    <div class="qjsec"><div class="qjh">Why</div>${reasonFields('qjRs', QJ.reason, QJ.note)}</div>
    <div class="qjsec"><div class="qjh">When</div>${whenField('qjCall', QJ.call || null)}</div>
    <div class="err" id="qjErr"></div>
    <button class="btn go" id="qjGo" type="button" style="margin-top:12px;min-height:50px;font-size:1.05rem">⚡ Start quick job</button></div>`;
}
function qjListHTML() {
  if (!QJ.sites.length) return '<p class="small muted">No sites added yet.</p>';
  // The order here is the order the crew goes in: move a site with ▲ ▼.
  const n = QJ.sites.length;
  return `<div class="row" style="justify-content:space-between;align-items:center;gap:6px;margin:6px 0 2px"><p class="small muted" style="margin:0">The crew goes in this order. Use ▲ ▼ to change it${n >= 3 ? ', or put them in the best driving order from the shop' : ''}.</p>${n >= 3 ? '<button class="btn sm" type="button" id="qjBest">⚡ Best order</button>' : ''}</div><div class="qjseq">${QJ.sites.map((id, i) => { const s = S.sites[id] || { name: id };
    return `<div class="qjrow"><span class="qjn">${i + 1}</span><div class="qjs"><b>${esc(s.name)}</b><div class="small muted">${addrList(s.addresses).map(esc).join(' / ')}</div></div>
      <button class="btn sm" data-qjmv="${i}" data-d="-1" type="button" ${i === 0 ? 'disabled' : ''} aria-label="Move ${esc(s.name)} up">▲</button><button class="btn sm" data-qjmv="${i}" data-d="1" type="button" ${i === n - 1 ? 'disabled' : ''} aria-label="Move ${esc(s.name)} down">▼</button>
      <button class="btn sm danger" data-qjrm="${i}" type="button" aria-label="Remove ${esc(s.name)}">✕</button></div>`; }).join('')}</div>`;
}
function qjHitsHTML() {
  const words = QJ.q.toLowerCase().split(/\s+/).filter(Boolean); if (!words.length) return '';
  const hits = Object.values(S.sites).filter(s => { const hay = [s.name, s.owner || '', s.jobCode || '', ...addrList(s.addresses)].join(' ').toLowerCase(); return words.every(w => hay.includes(w)); }).slice(0, 8);
  if (!hits.length) return '<p class="small muted">No site matches. Use “add a new site” below.</p>';
  return hits.map(s => `<div class="row" style="justify-content:space-between;border-bottom:1px solid var(--line);padding:5px 0"><span class="small"><b>${esc(s.name)}</b> <span class="muted">${esc(s.owner || '')}${s.owner ? ' · ' : ''}${addrList(s.addresses).map(esc).join(' / ')}</span></span>
    ${QJ.sites.includes(s.id) ? '<span class="small muted">Added</span>' : `<button class="btn sm" data-qjadd="${esc(s.id)}" type="button">+ Add</button>`}</div>`).join('');
}
function wireQuickJob(p) {
  const who = $('#qjWho', p);
  if (who) who.onclick = () => { const box = $('#qjWhoBox', p); QJ.whoOpen = box.hidden; box.hidden = !box.hidden; who.setAttribute('aria-expanded', String(!box.hidden)); who.textContent = `👥 Who’s going${QJ.crew.length ? ` (${QJ.crew.length})` : ''} ${box.hidden ? '▾' : '▴'}`; };
  if (!$('#qjCard')) return;
  const refresh = () => {
    $('#qjHits').innerHTML = qjHitsHTML(); $('#qjList').innerHTML = qjListHTML(); { const i = $('#qjName', p); if (i && QJ.auto) i.value = qjAuto(); }
    $$('[data-qjadd]', p).forEach(b => b.onclick = () => { QJ.sites.push(b.dataset.qjadd); refresh(); });
    $$('[data-qjrm]', p).forEach(b => b.onclick = () => { QJ.sites.splice(+b.dataset.qjrm, 1); refresh(); });
    { const bb = $('#qjBest', p); if (bb) bb.onclick = () => { const pts = QJ.sites.map(id => ({ id, lat: (S.sites[id] || {}).lat, lon: (S.sites[id] || {}).lon })); const noPin = pts.filter(x => x.lat == null || x.lon == null).length;
      QJ.sites = giftBestOrder(pts).map(x => x.id); refresh(); toast(noPin ? `Best order from the shop. ${noPin} site${noPin > 1 ? 's have' : ' has'} no map pin, so ${noPin > 1 ? 'they stay' : 'it stays'} at the end.` : 'Put in the best driving order from the shop'); }; }
    $$('[data-qjmv]', p).forEach(b => b.onclick = () => { const i = +b.dataset.qjmv, j = i + +b.dataset.d; if (j < 0 || j >= QJ.sites.length) return; [QJ.sites[i], QJ.sites[j]] = [QJ.sites[j], QJ.sites[i]]; refresh(); const nb = $(`[data-qjmv="${j}"][data-d="${b.dataset.d}"]`, p); (nb && !nb.disabled ? nb : $(`[data-qjmv="${j}"]`, p))?.focus(); });
  };
  const syncQjName = () => { const i = $('#qjName', p); if (i && QJ.auto) i.value = qjAuto(); };
  $('#qjRn', p).onclick = () => { const i = $('#qjName', p); QJ.auto = false; QJ.name = i.value; i.readOnly = false; i.classList.remove('autoname'); i.focus(); i.select(); $('#qjRn', p).hidden = true; $('#qjAu', p).hidden = false; };
  $('#qjAu', p).onclick = () => { const i = $('#qjName', p); QJ.auto = true; QJ.name = ''; i.readOnly = true; i.classList.add('autoname'); $('#qjRn', p).hidden = false; $('#qjAu', p).hidden = true; syncQjName(); };
  $('#qjName', p).oninput = e => { if (!QJ.auto) QJ.name = e.target.value; };
  $$('[data-qjt]', p).forEach(b => b.onchange = () => { QJ.svcs = QJ_TASKS.map(t => t[0]).filter(x => $(`[data-qjt="${x}"]`, p).checked); b.closest('.qjb').classList.toggle('on', b.checked); syncQjName(); });
  $$('[name=qjBill]', p).forEach(r => r.onchange = () => { QJ.bill = r.value; $$('[role=radiogroup] .qjb', p).forEach(l => l.classList.toggle('on', l.contains(r))); });
  $('#qjRsR').onchange = e => { QJ.reason = e.target.value; }; $('#qjRsN').oninput = e => { QJ.note = e.target.value; };
  ['qjCallD', 'qjCallT'].forEach(i => $('#' + i).addEventListener('change', () => { QJ.call = readWhen('qjCall'); syncQjName(); }));
  $('#qjFind').oninput = e => { QJ.q = e.target.value; refresh(); };
  $('#qjFrom').onchange = e => { const r = routeById(e.target.value); e.target.value = ''; if (!r) return;
    const ids = (r.stops || []).map(st => st.siteId).filter(id => S.sites[id]), add = ids.filter(id => !QJ.sites.includes(id));
    QJ.sites.push(...add); refresh(); toast(add.length ? `Added ${add.length} site${add.length > 1 ? 's' : ''} from ${r.label || r.name || 'that route'}${add.length < ids.length ? ` (${ids.length - add.length} already on the list)` : ''}. Remove any you don’t need with ✕.` : 'Those sites are already on the list'); };
  $$('[data-qjc]', p).forEach(c => c.onchange = () => { QJ.crew = $$('[data-qjc]:checked', p).map(x => x.dataset.qjc); syncQjName(); const w = $('#qjWho', p); if (w) w.textContent = `👥 Who’s going${QJ.crew.length ? ` (${QJ.crew.length})` : ''} ▴`; });
  refresh();
  $('#qjNew').onclick = () => wirePinTools(dialog('New site for this quick job', siteFields({ name: QJ.q }, {}, true), [{ label: 'Cancel' }, { label: 'Add site', cls: 'primary', run: async d => {
    const v = readSite(null); if (!v) return;
    let id = slug(v.site.name) || 'site'; while (S.sites[id]) id += '-2';
    try { await backend.set('sites/' + id, v.site); S.sites[id] = { id, ...v.site }; QJ.sites.push(id); QJ.q = ''; d.close(); drawNow(); toast('Site added'); } catch (e) { toast(errText(e), 'bad'); }
  } }]));
  twoTap($('#qjGo'), 'Tap again to send it out', async () => {
    if (!QJ.sites.length) { $('#qjErr').textContent = 'Add at least one site.'; return; }
    if (!QJ.svcs.length) { $('#qjErr').textContent = 'Pick at least one task.'; return; }
    if (!QJ.bill) { $('#qjErr').textContent = 'Pick how it’s billed.'; return; }
    const nm = (!QJ.auto && QJ.name.trim()) || qjAuto(), args = [nm, QJ.sites.slice(), QJ.crew.slice(), readWhen('qjCall'), QJ.svcs.slice(), readReason('qjRs'), QJ.bill], wl = QJ.wl;
    const go = async off => { try {
      const eid = await sendQuickJob(...args); QJ.wl = null;
      if (wl && eid) await wlMarkSent(wl.list, args[1].filter(id => wl.ids.includes(id)), eid, nm).catch(e => toast(errText(e), 'bad'));
      if (off) for (const [id, ds] of off) await offThere(id, ds, 'Moved to ' + nm);
      QJ.name = ''; QJ.auto = true; QJ.sites = []; QJ.crew = []; QJ.q = ''; QJ.call = null; QJ.svcs = []; QJ.bill = ''; QJ.reason = ''; QJ.note = '';
    } catch (e) { toast(errText(e), 'bad'); } };
    // ⚠️ Already allocated: these sites are already out tonight with the same work.
    const dups = args[1].map(id => [id, dupOn(id, args[4])]).filter(([, ds]) => ds.length);
    if (!dups.length) return go(null);
    dialog('⚠️ Already allocated', `<p>${dups.length === 1 ? 'This site is' : 'These sites are'} already out tonight with the same work, not done yet:</p>
      <ul>${dups.map(([id, ds]) => `<li><b>${esc((S.sites[id] || {}).name || id)}</b> on ${ds.map(x => esc(dupLabel(x))).join(', ')}</li>`).join('')}</ul>
      <p class="small muted">Take ${dups.length === 1 ? 'it' : 'them'} off there, so the crews don’t both go? It shows there as skipped: “Moved to ${esc(nm)}”.</p>`,
      [{ label: 'Cancel' }, { label: 'Send, keep both', run: dd => { dd.close(); go(null); } }, { label: 'Send and take off there', cls: 'primary', run: dd => { dd.close(); go(dups); } }]);
  });
}
// Planned hours: copy from the site's regular route if it has one.
const qjStop = id => { const st = S.routes.filter(r => !r.archived && !r.temp).flatMap(r => r.stops || []).find(x => x.siteId === id) || {}; return { siteId: id, lo: st.lo ?? null, hi: st.hi ?? st.lo ?? null }; };
const crewText = ids => ids.map(first).join(ids.length > 2 ? ', ' : ' & ').replace(/, ([^,]*)$/, ' & $1');
async function sendQuickJob(name, siteIds, crew, callMs = null, svc = '', why = {}, bill = '', extra = {}) {
  const svcs = [].concat(svc || []).filter(Boolean); svc = svcs[0] || '';
  const rid = backend.newId('routes'), eid = backend.newId('events');
  await backend.batch([
    { op: 'set', path: 'routes/' + rid, data: { plan: 'quick', temp: true, label: name, order: 0, color: '#7c3aed', area: 'Quick job', crewLabel: crewText(crew), machine: '', members: crew, stops: siteIds.map(qjStop), archived: false, hidden: false, svc, svcs, ...(svcs.includes('sanding') && !svcs.includes('plow') && !svcs.includes('sidewalk') ? { base: 'sand' } : {}), bill: bill || null } },
    { op: 'set', path: 'events/' + eid, data: { name, routes: [rid], startMs: Date.now(), startedBy: S.me, active: true, quick: true, callMs, reason: why.reason || '', reasonNote: why.reasonNote || '', ...extra } }]);
  ensureVisits(eid); S.viewEventId = null; S.dpick = null; S.tab = 'dash'; lsSet('dr-admin-tab', 'dash'); toast(callMs ? 'Quick job sent out · crew starts ' + whenTxt(callMs) : 'Quick job sent out'); drawNow();
  return eid;
}

/* ---------- Work List (Address Book → Work List): every address, by quadrant, to tick off between snow events ----------
   One list for now: worklists/main = { done: { siteId: { at, by } }, sent: { siteId: { ev, at, as } }, notes: { siteId: text } }.
   Every site in the Address Book is on it (new ones too), grouped NW / NE / SW / SE and in driving order from the yard.
   Tap ✓ when a site is done: the row turns green and stays put. Tap again to undo it; Clear all starts the list over.
   Optional: tick the small box on some sites and Send as quick job; when the crew finishes a site it turns green by itself. */
const WL = { pick: new Set(), open: new Set(lsGet('dr-wl-open', ['NE', 'NW', 'SE', 'SW', 'OUT', '?'])), hide: false };
const wlKeepOpen = () => lsSet('dr-wl-open', [...WL.open]);
const CITY = { lat: 51.0486, lon: -114.0625 };   // Centre Street / Centre Avenue
const wlDoc = () => (S.wlists || []).find(l => l.id === 'main') || { id: 'main', done: {}, sent: {}, notes: {} };
// Quadrant from the address (Calgary addresses end in NW / NE / SW / SE); a site in another town goes in "Outside Calgary";
// no quadrant in the address: worked out from its map pin.
const wlArea = s => { if (!s) return '?'; const a = addrList(s.addresses).join(' ');
  const q = a.toUpperCase().match(/\b(NW|NE|SW|SE)\b/); if (q) return q[1];
  if (/,\s*(?!calgary)[a-z]/i.test(a) && !/calgary/i.test(a)) return 'OUT';
  return s.lat != null && s.lon != null ? (s.lat >= CITY.lat ? 'N' : 'S') + (s.lon >= CITY.lon ? 'E' : 'W') : '?'; };
const WL_AREAS = { NW: 'Northwest', NE: 'Northeast', SW: 'Southwest', SE: 'Southeast', OUT: 'Outside Calgary', '?': 'No address or map pin' };
// update() replaces each map as a whole (so an untick really goes away); set() makes the list the first time.
async function wlSet(patch) { const has = (S.wlists || []).some(l => l.id === 'main'), data = { ...patch, at: Date.now(), by: S.me };
  if (has) await backend.update('worklists/main', data); else await backend.set('worklists/main', { done: {}, sent: {}, notes: {}, ...data }); }
async function wlMarkSent(listId, ids, eid, nm) {
  const d = wlDoc(), sent = { ...(d.sent || {}) }, now = Date.now(); ids.forEach(id => { sent[id] = { ev: eid, at: now, as: nm }; });
  await wlSet({ sent }); toast(`${ids.length} site${ids.length > 1 ? 's' : ''} marked Sent on the Work List`);
}
// Sent sites turn green when the crew finished them on that quick job.
function wlSync(d) {
  const vis = [...(S.monthVis || []), ...S.events.flatMap(e => visitsOf(e.id))], done = { ...(d.done || {}) }, sent = { ...(d.sent || {}) }; let ch = false;
  Object.entries(sent).forEach(([id, x]) => { const v = vis.find(y => y.eventId === x.ev && y.siteId === id && y.status === 'done'); if (v) { if (!done[id]) done[id] = { at: v.endMs || Date.now(), by: 'crew' }; delete sent[id]; ch = true; } });
  if (ch) wlSet({ done, sent }).catch(() => {});
  return { done, sent };
}
function wlTab(p) {
  const d = wlDoc(), { done, sent } = wlSync(d), notes = d.notes || {}, sites = Object.values(S.sites).filter(x => !x.archived);
  const groups = {}; sites.forEach(x => { const a = wlArea(x); (groups[a] = groups[a] || []).push(x); });
  const order = a => giftBestOrder(groups[a].map(x => ({ id: x.id, lat: x.lat, lon: x.lon }))).map(o => S.sites[o.id]).filter(Boolean);
  const nDone = sites.filter(x => done[x.id]).length, nPick = [...WL.pick].filter(id => S.sites[id] && !done[id]).length;
  const row = x => { const dn = done[x.id], st = sent[x.id], a = addrList(x.addresses)[0] || '';
    if (WL.hide && dn) return '';
    return `<div class="stoprow wlrow" style="grid-template-columns:auto auto minmax(0,1fr) auto;align-items:center;gap:8px;${dn ? 'background:#e3f4e6;' : st ? 'background:#fff6e0;' : ''}">
      <button type="button" class="btn sm ${dn ? 'primary' : ''}" data-wlt="${esc(x.id)}" aria-pressed="${dn ? 'true' : 'false'}" title="${dn ? 'Done: tap to undo' : 'Mark done'}" style="min-width:44px;${dn ? 'background:#2f6b3a;border-color:#2f6b3a' : ''}">✓</button>
      ${dn ? '<span style="width:20px"></span>' : `<input type="checkbox" data-wlp="${esc(x.id)}" ${WL.pick.has(x.id) ? 'checked' : ''} aria-label="Pick ${esc(x.name)} to send" title="Pick to send as a quick job" style="width:20px;height:20px">`}
      <div style="min-width:0">${x.priority ? '<span title="Priority site" aria-label="Priority site">⭐</span> ' : ''}<b>${esc(x.name)}</b>${a ? ` <span class="small muted">· ${esc(a)}</span>` : ''}${notes[x.id] ? `<div class="small">${esc(notes[x.id])}</div>` : ''}
        <div class="small muted">${dn ? `Done ${esc(day(dn.at))}${dn.by === 'crew' ? ' by the crew' : ''}` : st ? `🚚 Sent ${esc(day(st.at))}${st.as ? ' on ' + esc(st.as) : ''}` : ''}</div></div>
      <div class="row" style="gap:4px;flex-wrap:nowrap"><a class="btn sm" href="${esc(mapLink(x))}" target="_blank" rel="noopener" title="Map">📍</a><button class="btn sm" type="button" data-wln="${esc(x.id)}" title="Note">✎</button></div></div>`; };
  p.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><div><h2 style="margin:0">🧹 Work List</h2><p class="small muted" style="margin:2px 0 0">Every address, by quadrant, in driving order from the yard. Tap ✓ when a site is done: it turns green. Tap ✓ again to undo.</p></div>
      <div class="row" style="gap:6px;align-items:center;flex-wrap:wrap"><b>${nDone} of ${sites.length} done</b><label class="small" style="display:flex;gap:4px;align-items:center"><input type="checkbox" id="wlHide" ${WL.hide ? 'checked' : ''} style="width:auto"> Hide done</label><button class="btn sm" type="button" id="wlFold">${Object.keys(WL_AREAS).some(a => WL.open.has(a)) ? '▴ Roll up all' : '▾ Open all'}</button><button class="btn sm danger" type="button" id="wlClear">Clear all</button></div></div></div>
    <div class="card" style="position:sticky;top:0;z-index:5;${nPick ? '' : 'display:none'}"><div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><b>${nPick} picked</b><div class="row" style="gap:6px"><button class="btn sm" type="button" id="wlDir">🗺 Directions</button><button class="btn sm" type="button" id="wlClr">Unpick</button><button class="btn sm primary" type="button" id="wlSend">🚚 Send as quick job</button></div></div></div>
    ${Object.keys(WL_AREAS).filter(a => groups[a]).map(a => { const L = order(a), n = L.filter(x => done[x.id]).length;
      return `<details class="card" ${WL.open.has(a) ? 'open' : ''} data-wlq="${a}" style="padding:0"><summary class="wlsum" style="cursor:pointer;padding:12px 14px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;list-style:none"><span class="wlchev" aria-hidden="true">${WL.open.has(a) ? '▾' : '▸'}</span><b style="font-size:1.05rem">${WL_AREAS[a]}</b> <span class="tag ${n === L.length ? 'green' : 'amber'}">${n} of ${L.length} done</span>${L.some(x => x.priority) ? ` <span class="small muted">⭐ ${L.filter(x => x.priority && !done[x.id]).length} priority left</span>` : ''} <button class="link small" type="button" data-wlg="${a}">Pick the ones not done</button></summary>${L.map(row).join('')}</details>`; }).join('')}`;
  $('#wlHide', p).onchange = e => { WL.hide = e.target.checked; drawNow(); };
  twoTap($('#wlClear', p), 'Tap again to clear every check mark', () => wlSet({ done: {}, sent: {}, cleared: { at: Date.now(), by: S.me, n: nDone } }).then(() => { WL.pick.clear(); toast('Work List cleared'); }).catch(e => toast(errText(e), 'bad')));
  $$('[data-wlt]', p).forEach(b => b.onclick = () => { const id = b.dataset.wlt, dn = { ...done }, sn = { ...sent }; if (dn[id]) delete dn[id]; else { dn[id] = { at: Date.now(), by: S.me }; delete sn[id]; WL.pick.delete(id); } wlSet({ done: dn, sent: sn }).catch(e => toast(errText(e), 'bad')); });
  $$('[data-wlp]', p).forEach(c => c.onchange = () => { c.checked ? WL.pick.add(c.dataset.wlp) : WL.pick.delete(c.dataset.wlp); drawNow(); });
  $$('[data-wlq]', p).forEach(x => x.ontoggle = () => { x.open ? WL.open.add(x.dataset.wlq) : WL.open.delete(x.dataset.wlq); wlKeepOpen(); const c = $('.wlchev', x); if (c) c.textContent = x.open ? '▾' : '▸';
    const f = $('#wlFold', p); if (f) f.textContent = $$('[data-wlq]', p).some(y => y.open) ? '▴ Roll up all' : '▾ Open all'; });
  $('#wlFold', p).onclick = () => { const anyOpen = $$('[data-wlq]', p).some(y => y.open); WL.open = new Set(anyOpen ? [] : Object.keys(WL_AREAS)); wlKeepOpen(); drawNow(); };
  $$('[data-wlg]', p).forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); (groups[b.dataset.wlg] || []).filter(x => !done[x.id]).forEach(x => WL.pick.add(x.id)); drawNow(); });
  $$('[data-wln]', p).forEach(b => b.onclick = () => { const id = b.dataset.wln;
    dialog('Note for ' + ((S.sites[id] || {}).name || ''), `<textarea id="wlNt" rows="3" placeholder="What to do there">${esc(notes[id] || '')}</textarea>`, [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: dd => { const v = $('#wlNt').value.trim(), n2 = { ...notes }; if (v) n2[id] = v; else delete n2[id]; dd.close(); wlSet({ notes: n2 }).catch(e => toast(errText(e), 'bad')); } }]); });
  const picked = () => giftBestOrder([...WL.pick].filter(id => S.sites[id] && !done[id]).map(id => ({ id, lat: S.sites[id].lat, lon: S.sites[id].lon }))).map(x => x.id);
  if ($('#wlClr', p)) $('#wlClr', p).onclick = () => { WL.pick.clear(); drawNow(); };
  if ($('#wlDir', p)) $('#wlDir', p).onclick = () => { const ids = picked().slice(0, 9); window.open(`https://www.google.com/maps/dir/${YARD.q}/${ids.map(id => siteQ(S.sites[id])).join('/')}`, '_blank', 'noopener'); };
  if ($('#wlSend', p)) $('#wlSend', p).onclick = () => { const ids = picked(); if (!ids.length) return;
    Object.assign(QJ, { sites: ids, name: '', auto: true, svcs: QJ.svcs.length ? QJ.svcs : ['other'], wl: { list: 'main', ids } });
    WL.pick.clear(); S.tab = 'events'; S.dpick = 'quick'; lsSet('dr-admin-tab', 'events'); drawNow(); window.scrollTo(0, 0);
    toast(`${ids.length} site${ids.length > 1 ? 's' : ''} in the quick job, in driving order. Pick the crew and send it.`); };
}

/* ---------- Addresses: browse every site, whether or not it's on a route ---------- */
let adOpen = false;   // Addresses on a phone: filters shown again while searching
let adFind = '', adPlan = lsGet('dr-ad-plan', ''), adSort = lsGet('dr-ad-sort', 'name'), adMax = 100;
const routesOfSite = id => S.routes.filter(r => !r.archived && !r.temp && PLANS[r.plan] && (r.stops || []).some(x => x.siteId === id)).sort((a, b) => (a.order || 0) - (b.order || 0));
const stopNo = (r, id) => (r.stops || []).filter(x => S.sites[x.siteId]).findIndex(x => x.siteId === id) + 1;
const runningQuick = () => running().filter(e => e.quick).map(e => ({ ev: e, r: S.routes.find(r => r.temp && (e.routes || []).includes(r.id)) })).filter(x => x.r);
// "Not on a route" leaves out on-call sites and ones whose contract hasn't started: they're meant to be off the routes.
const looseSite = s => !routesOfSite(s.id).length && !s.onCall && !(s.startsOn && Date.now() < s.startsOn);
// On a route but no site map for the crews (no picture/PDF uploaded and no map file).
const noMapSite = s => !s.mapAt && !s.mapFile && routesOfSite(s.id).length > 0;
function adList() {
  const words = adFind.toLowerCase().split(/\s+/).filter(Boolean);
  let list = Object.values(S.sites).filter(s => { const hay = [s.name, s.owner || '', s.billTo || '', s.jobCode || '', ...addrList(s.addresses)].join(' ').toLowerCase(); return words.every(w => hay.includes(w)); });
  if (adPlan === 'none') list = list.filter(s => looseSite(s));
  else if (adPlan === 'oncall') list = list.filter(s => s.onCall);
  else if (adPlan === 'later') list = list.filter(s => s.startsOn && Date.now() < s.startsOn);
  else if (adPlan === 'nopin') list = list.filter(s => s.lat == null || s.lon == null);
  else if (adPlan === 'nomap') list = list.filter(noMapSite);
  else if (adPlan === 'est') list = list.filter(s => s.lat != null && s.pinExact === false);
  else if (adPlan) list = list.filter(s => routesOfSite(s.id).some(r => r.plan === adPlan));
  const key = s => adSort === 'addr' ? (addrList(s.addresses)[0] || '~') : adSort === 'owner' ? (s.owner || '~') : (s.name || '');
  return list.sort((a, b) => key(a).localeCompare(key(b), undefined, { numeric: true, sensitivity: 'base' }));
}
function adRowsHTML() {
  const list = adList(), shown = list.slice(0, adMax);
  if (!list.length) return '<p class="muted" style="padding:12px">No addresses match.</p>';
  const onQuick = new Set(runningQuick().flatMap(x => (x.r.stops || []).map(y => y.siteId)));
  return `<p class="small muted" style="padding:8px 12px 0;margin:0">${list.length} address${list.length === 1 ? '' : 'es'}${list.length > shown.length ? ` · showing the first ${shown.length}` : ''}</p>` + shown.map(s => {
    const rs = routesOfSite(s.id);
    return `<div class="stoprow" style="grid-template-columns:minmax(0,1fr) auto">
      <div><button class="link" data-adsite="${esc(s.id)}" type="button" style="font-weight:800;font-size:1rem;color:inherit;text-decoration:none;padding:0;text-align:left">${esc(s.name)}</button>${s.owner ? ` <span class="muted small">· ${esc(s.owner)}</span>` : ''}${s.billTo ? ` <span class="flag amber">Bill to ${esc(s.billTo)}</span>` : ''}${s.lat == null ? ' <span class="flag red">No map pin</span>' : ''}${onQuick.has(s.id) ? ' <span class="flag green">On a quick job now</span>' : ''}
        <div class="small">${addrList(s.addresses).map(esc).join(' / ') || '<span class="muted">No address entered</span>'}${s.jobCode ? ` <span class="flag">${esc(s.jobCode)}</span>` : ''}${s.onCall ? ' <span class="flag green">On call</span>' : ''}${s.priority ? ' <span class="flag amber">⭐ Priority</span>' : ''}${noMapSite(s) ? ' <span class="flag red">No site map</span>' : ''}${contractTag(s) ? ` <span class="flag amber">${esc(contractTag(s))}</span>` : ''}</div>
        <div class="row" style="gap:4px;margin-top:4px">${rs.map(r => `<button class="btn sm" data-adroute="${esc(r.id)}" type="button" ${modOk('dispatch') ? '' : 'disabled'} title="Open this route" style="border-color:${esc(r.color || '#1d5fa8')};border-left-width:6px">${esc(PLANS[r.plan].short)} · ${esc(r.label)} · stop ${stopNo(r, s.id)}</button>`).join('') || '<span class="small muted">Not on any route</span>'}</div></div>
      <div class="row"><a class="btn sm" href="${esc(mapLink(s))}" target="_blank" rel="noopener" title="Open in Google Maps">📍 Maps</a><button class="btn sm" data-admap="${esc(s.id)}" type="button">Details</button>${lvl('dispatch') === 'edit' ? `<button class="btn sm ${s.priority ? 'pri-on' : ''}" data-adpri="${esc(s.id)}" type="button" title="${s.priority ? 'Priority site: tap to take it off' : 'Make this a priority site'}" aria-pressed="${!!s.priority}">⭐</button>` : ''}${lvl('dispatch') === 'edit' ? `<button class="btn sm primary" data-adqj="${esc(s.id)}" type="button">+ Quick job</button>` : ''}</div></div>`;
  }).join('') + (list.length > shown.length ? `<p style="padding:10px 12px;margin:0"><button class="btn sm" id="adMore" type="button">Show more</button></p>` : '');
}
// Clicking a tab always starts at that tab's main page: all routes, the full address list, the running jobs, a fresh report.
function tabHome(tab) {
  if (tab === 'routes') { rsRoute = null; lsSet('dr-rs-route', null); rsFind = ''; }
  else if (tab === 'dash') { S.viewEventId = null; dashFind = ''; }
  else if (tab === 'addrs') abFind = '';
  else if (tab === 'sites') { adFind = ''; adPlan = ''; lsSet('dr-ad-plan', ''); adMax = 100; }
  else if (tab === 'reports') { RP.out = null; }
}
function openRoute(rid) { rsRoute = rid; lsSet('dr-rs-route', rid); S.tab = 'routes'; lsSet('dr-admin-tab', 'routes'); window.scrollTo(0, 0); drawNow(); }
function wireAdRows(p) {
  $$('[data-adroute]', p).forEach(b => b.onclick = () => openRoute(b.dataset.adroute));
  $$('[data-adsite], [data-admap]', p).forEach(b => b.onclick = () => siteDetail(b.dataset.adsite || b.dataset.admap));
  $$('[data-adqj]', p).forEach(b => b.onclick = () => adQuickJob(b.dataset.adqj));
  $$('[data-adpri]', p).forEach(b => b.onclick = async () => { const s = S.sites[b.dataset.adpri]; if (!s) return; const on = !s.priority;
    try { await backend.update('sites/' + s.id, { priority: on }); s.priority = on; toast(on ? `⭐ ${s.name} is a priority site` : `${s.name} is no longer a priority site`); drawNow(); } catch (e) { toast(errText(e), 'bad'); } });
  const more = $('#adMore', p); if (more) more.onclick = () => { adMax += 100; $('#adRows').innerHTML = adRowsHTML(); wireAdRows(p); };
}
// Addresses module: just an address book. Search, then each site's address with a Google Maps link (no routes, no dispatching).
let abFind = '';
function addrBook(p) {
  const rows = () => { const w = abFind.toLowerCase().split(/\s+/).filter(Boolean), list = Object.values(S.sites).filter(s => !s.archived && w.every(x => [s.name, s.owner || '', s.jobCode || '', ...addrList(s.addresses)].join(' ').toLowerCase().includes(x))).sort((a, b) => a.name.localeCompare(b.name));
    return `<p class="small muted" style="padding:8px 12px 0;margin:0">${list.length} address${list.length === 1 ? '' : 'es'}</p>` + (list.slice(0, 300).map(s => `<div class="stoprow" style="grid-template-columns:minmax(0,1fr) auto;align-items:center">
      <div><b>${esc(s.name)}</b>${s.owner ? ` <span class="muted small">· ${esc(s.owner)}</span>` : ''}<div class="small">${addrList(s.addresses).map(esc).join(' / ') || '<span class="muted">No address entered</span>'}</div></div>
      <a class="btn sm" href="${esc(mapLink(s))}" target="_blank" rel="noopener">📍 Map</a></div>`).join('') || '<p class="muted" style="padding:12px">No addresses match.</p>'); };
  p.innerHTML = `<div class="card"><h2 style="margin:0 0 4px">Address Book</h2><p class="muted small" style="margin:0 0 8px">Search by site name, client or address. 📍 Map opens it in Google Maps for directions.</p>
    <input id="abFind" type="search" placeholder="🔍 Site name, client or address" value="${esc(abFind)}" autocomplete="off"></div><div class="card" style="padding:0" id="abRows">${rows()}</div>`;
  const f = $('#abFind', p); f.oninput = () => { abFind = f.value; $('#abRows', p).innerHTML = rows(); };
}
function sitesTab(p) {
  const plans = ['plow', 'drivelanes', 'sanding', 'sidewalk', 'heavy', 'day', 'checks'].filter(pl => S.routes.some(r => r.plan === pl && !r.archived));
  const total = Object.keys(S.sites).length, loose = Object.values(S.sites).filter(looseSite).length, nomap = Object.values(S.sites).filter(noMapSite).length, onCallN = Object.values(S.sites).filter(s => s.onCall).length, laterN = Object.values(S.sites).filter(s => s.startsOn && Date.now() < s.startsOn).length;
  const chip = (v, l) => `<button class="btn sm ${adPlan === v ? 'primary' : ''}" data-adplan="${v}" type="button">${esc(l)}</button>`;
  p.innerHTML = `<div class="card noprint"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Addresses</h2><span class="small">${total} sites · ${nomap ? `<button class="link" id="adNoMap" type="button" style="font-weight:700;color:#b42318">${nomap} on a route with no site map – show them</button> · ` : ''}${loose ? `<button class="link" id="adLoose" type="button" style="font-weight:700">${loose} not on a route – show them</button>` : '<span class="muted">all on a route</span>'}</span><button class="btn sm primary" id="adNew" type="button">+ Add an address</button></div>
      <p class="muted small">Every site in the app. Tap a site for its map, notes and routes, or send it out as a quick job.</p>
      <input id="adFind" type="search" placeholder="🔍 Site name, client or address" value="${esc(adFind)}" autocomplete="off">
      <button class="link small" type="button" id="adOptsBtn">⚙ Show filters</button><div id="adOpts">
      <div class="row" style="margin-top:8px;gap:6px">${chip('', 'All')}${plans.map(pl => chip(pl, PLANS[pl].label)).join('')}${chip('none', 'Not on a route')}${onCallN ? chip('oncall', `On call (${onCallN})`) : ''}${laterN ? chip('later', `Starting later (${laterN})`) : ''}${chip('nomap', `No site map (${nomap})`)}${chip('nopin', `No map pin (${Object.values(S.sites).filter(s => s.lat == null || s.lon == null).length})`)}${chip('est', `Pin estimated (${Object.values(S.sites).filter(s => s.lat != null && s.pinExact === false).length})`)}<button class="btn sm" id="adPinChk" type="button">🧭 Check pins that look wrong</button></div>
      <label class="row small" style="margin-top:8px;gap:6px">Sort by <select id="adSort" style="width:auto;padding:5px 8px"><option value="name" ${adSort === 'name' ? 'selected' : ''}>Site name</option><option value="addr" ${adSort === 'addr' ? 'selected' : ''}>Address</option><option value="owner" ${adSort === 'owner' ? 'selected' : ''}>Client</option></select></label></div></div>
    <div class="card" style="padding:0" id="adRows">${adRowsHTML()}</div>`;
  const f = $('#adFind'); f.oninput = () => { adFind = f.value; adMax = 100; $('#adRows').innerHTML = adRowsHTML(); wireAdRows(p); fold(); };
  // Phones: while searching, the filter buttons fold away so the matches sit right under the search box (above the keyboard).
  const card = f.closest('.card'), phone = () => matchMedia('(max-width: 760px)').matches;
  const fold = () => { card.classList.toggle('adfold', phone() && !adOpen && (document.activeElement === f || !!adFind.trim())); };
  f.onfocus = () => { fold(); if (phone()) setTimeout(() => { try { f.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {} }, 250); };
  f.onblur = () => setTimeout(fold, 150);
  $('#adOptsBtn', p).onclick = () => { adOpen = true; fold(); };
  fold();
  $('#adPinChk', p).onclick = pinCheckList;
  if ($('#adNoMap', p)) $('#adNoMap', p).onclick = () => { adPlan = 'nomap'; lsSet('dr-ad-plan', adPlan); adMax = 100; drawNow(); };
  $$('[data-adplan]', p).forEach(b => b.onclick = () => { adOpen = false; adPlan = b.dataset.adplan; lsSet('dr-ad-plan', adPlan); adMax = 100; drawNow(); });
  $('#adNew').onclick = () => newSite();
  if (viewLvl(tabMod(S.tab))) ['#adNew', '#adPinChk'].forEach(q => { const e = $(q, p); if (e) e.hidden = true; });
  if ($('#adLoose')) $('#adLoose').onclick = () => { adPlan = 'none'; adFind = ''; lsSet('dr-ad-plan', adPlan); adMax = 100; drawNow(); };
  $('#adSort').onchange = e => { adSort = e.target.value; lsSet('dr-ad-sort', adSort); e.target.blur(); drawNow(); };
  wireAdRows(p);
}
async function drawSiteMap(el, s) {
  let L; try { L = await loadLeafletOnce(); } catch (e) { el.innerHTML = '<p class="small muted" style="padding:12px">The map needs an internet connection to load.</p>'; return; }
  if (!el.isConnected) return;
  const map = L.map(el, { scrollWheelZoom: false });
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
  L.marker([s.lat, s.lon], { icon: L.divIcon({ className: 'rpin', html: '<span style="background:#c96a12">●</span>', iconSize: [28, 28], iconAnchor: [14, 14] }) }).addTo(map);
  map.setView([s.lat, s.lon], 16);
  setTimeout(() => map.invalidateSize(), 80);
}
/* Site history: every snow event and quick job in a date range, each route the site was on, and what happened to it there:
   done (who, when), open, skipped (who, why), moved, picked off the run, held back by the priority pass, route closed, or event ended with it not done.
   Skips that were undone and route closes that were reopened show from the audit log (kept from Dec 23, 2026). */
let SH = { range: 'month' };
async function siteHistory(siteId, back) {
  const s = S.sites[siteId] || {}, now = new Date();
  const ranges = { week: ['Last 7 days', Date.now() - 7 * 864e5], month: ['This month', new Date(now.getFullYear(), now.getMonth(), 1).getTime()], last: ['Last month', new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime(), new Date(now.getFullYear(), now.getMonth(), 1).getTime()],
    season: ['This winter (since Oct 1)', new Date(now.getMonth() >= 9 ? now.getFullYear() : now.getFullYear() - 1, 9, 1).getTime()] };
  const d = dialog(`📜 ${s.name || 'Site'}: history`, `<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px">${Object.entries(ranges).map(([k, v]) => `<button type="button" class="btn sm${SH.range === k ? ' primary' : ''}" data-shr="${k}">${esc(v[0])}</button>`).join('')}<span style="flex:1"></span><button type="button" class="btn sm" id="shPrint">🖨 Print</button></div><div id="shBody"><p class="small muted">Loading…</p></div>`,
    [{ label: 'Back', run: back }]); d.classList.add('wide');
  $$('[data-shr]', d).forEach(b => b.onclick = () => { SH.range = b.dataset.shr; d.close(); siteHistory(siteId, back); });
  const [, from, to = Date.now() + 864e5] = ranges[SH.range];
  let vs = [];
  try { vs = (await backend.list('visits', [['siteId', '==', siteId]])).filter(v => (v.startMs || 0) >= from - 864e5 && (v.startMs || 0) < to); }
  catch (e) { try { vs = (await loadVisits(from, to)).all.filter(v => v.siteId === siteId); } catch (e2) { $('#shBody', d).innerHTML = `<p class="bad">${esc(errText(e2))}</p>`; return; } }
  const byRef = new Map(); for (const v of vs) { const k = v.eventId + '|' + v.routeId; (byRef.get(k) || byRef.set(k, []).get(k)).push(v); }
  const evs = S.events.filter(e => (e.startMs || 0) >= from && (e.startMs || 0) < to).sort((a, b) => (a.startMs || 0) - (b.startMs || 0));
  const rlab = id => (S.routes.find(r => r.id === id) || {}).label || id, who = id => id ? pname(id) : 'someone', when = ms => ms ? `${jobDay(ms)} ${t12(ms)}` : '';
  const LOGT = { skip: x => `⏭ Skipped by ${who(x.by)}${x.why ? ': ' + x.why : ''}`, unskip: x => `↩ Skip undone by ${who(x.by)} (back on the route)`, unmove: x => `↩ Move undone by ${who(x.by)} (back on this route)`,
    takenback: x => `↩ Taken back off this route by ${who(x.by)} (back on ${rlab(x.from)})`, moveout: x => `➡ Moved to ${rlab(x.to)} by ${who(x.by)}`, movein: x => `⬅ Moved here from ${rlab(x.from)} by ${who(x.by)}`,
    again: x => `↻ Sent to do again by ${who(x.by)}`, remove: x => `✕ Removed from this job by ${who(x.by)}`, close: x => `🔒 Route closed by ${who(x.by)}`, reopen: x => `🔓 Route reopened by ${who(x.by)}`,
    pick: x => (x.off || []).includes(siteId) ? `✂ Taken off this run by ${who(x.by)} (Pick sites & order)` : (x.on || []).includes(siteId) ? `✎ Run re-ordered by ${who(x.by)} (site kept on, stop ${(x.on || []).indexOf(siteId) + 1})` : '',
    picknormal: x => (x.back || []).includes(siteId) ? `↩ Back to the normal route by ${who(x.by)} (site back on)` : '' };
  const rows = [];
  for (const ev of evs) {
    const out = [];
    const ids = new Set([...evRoutes(ev).map(r => r.id), ...[...byRef.keys()].filter(k => k.startsWith(ev.id + '|')).map(k => k.split('|')[1])]);
    for (const rid of ids) {
      const r = S.routes.find(x => x.id === rid); if (!r) continue;
      const m = (ev.mods || {})[rid] || {}, own = (r.stops || []).some(x => x.siteId === siteId), added = (m.add || []).filter(a => a.siteId === siteId);
      const logs = (m.log || []).filter(x => x.siteId === siteId || x.k === 'close' || x.k === 'reopen' || x.k === 'pick' || x.k === 'picknormal').map(x => ({ at: x.at, t: (LOGT[x.k] || (() => ''))(x) })).filter(x => x.t);
      const mv = byRef.get(ev.id + '|' + rid) || [];
      if (!own && !added.length && !mv.length && !logs.some(x => x.t.includes('Moved here') || x.t.includes('Taken back'))) continue;
      const lines = [], sk = (m.skip || {})[siteId], st = evStops(ev, r, S.sites).find(x => x.siteId === siteId), cl = ev.closedR && ev.closedR[rid];
      added.forEach(a => { if (!logs.length || !logs.some(x => Math.abs((x.at || 0) - (a.at || 0)) < 5000)) lines.push({ at: a.at, t: a.again ? `↻ Sent to do again by ${who(a.by)}` : a.from ? `⬅ Moved here from ${rlab(a.from)} by ${who(a.by)}` : `➕ Added for this event by ${who(a.by)}` }); });
      if (sk && !logs.some(x => Math.abs((x.at || 0) - (sk.at || 0)) < 5000)) lines.push({ at: sk.at, t: sk.to ? `➡ Moved to ${rlab(sk.to)} by ${who(sk.by)}` : sk.pick ? `✂ Taken off this run by ${who(sk.by)} (Pick sites & order)` : `⏭ Skipped by ${who(sk.by)}${sk.why ? ': ' + sk.why : ''}` });
      if (cl && !logs.some(x => Math.abs((x.at || 0) - (cl.at || 0)) < 5000)) lines.push({ at: cl.at, t: `🔒 Route closed by ${who(cl.by)}` });
      lines.push(...logs);
      for (const v of mv) lines.push({ at: v.startMs, v, t: v.status === 'cancelled' ? `✖ Visit cancelled${v.cancelWhy ? ': ' + v.cancelWhy : ''}${v.editedBy ? ' by ' + who(v.editedBy) : ''} (started ${t12(v.startMs)} by ${who(v.startBy)})`
        : v.status === 'open' ? `● On site now · started ${t12(v.startMs)} by ${who(v.startBy)}` : `✓ Done ${t12(v.startMs)}–${t12(v.endMs)} (${dur(onMs(v))}) · ${(v.crew && v.crew.length ? v.crew : [v.startBy]).map(first).join(', ')}${v.editedBy ? ' · edited by ' + first(v.editedBy) : ''}` });
      const done = mv.some(v => v.status === 'done'), open = mv.some(v => v.status === 'open');
      let res;
      if (done) res = ['done', '✓ Done']; else if (open) res = ['on', '● On site'];
      else if (sk) res = ['skip', sk.to ? `Moved to ${rlab(sk.to)}` : sk.pick ? 'Not on this run' : 'Skipped'];
      else if (!st && own) res = ['skip', ev.prio && !ev.prioAll ? 'Held back (priority sites only, rest never sent)' : 'Not in effect (site’s contract dates)'];
      else if (cl) res = ['todo', 'Not done: route closed'];
      else if (ev.active === true) res = ['todo', 'Not done yet'];
      else res = ['todo', 'Not done: event ended'];
      if (!done && !open && ev.active !== true && ev.endMs) lines.push({ at: ev.endMs, t: `■ ${ev.quick ? 'Quick job' : 'Event'} ended by ${who(ev.endedBy)}` });
      if (ev.prioAll && ev.prioAllBy && own) lines.push({ at: ev.prioAll === true ? ev.prioRestFrom : ev.prioAll, t: `⭐ Rest of the sites sent out by ${who(ev.prioAllBy)}` });
      lines.sort((a, b) => (a.at || 0) - (b.at || 0));
      out.push(`<div style="border-left:5px solid ${esc(r.color || '#1d5fa8')};padding:4px 0 6px 9px;margin:6px 0"><div class="row" style="justify-content:space-between;gap:6px"><b>${esc(r.label)}${r.plan !== 'quick' && PLANS[r.plan] ? ` <span class="small muted">· ${esc(PLANS[r.plan].short)}</span>` : ''}</b><span class="rspill ${res[0]}">${esc(res[1])}</span></div>
        ${lines.map(x => `<div class="small">${x.at ? `<span class="muted">${esc(when(x.at))}</span> · ` : ''}${esc(x.t)}${x.v && x.v.status === 'done' ? ` <button class="link noprint" type="button" data-shtk="${esc(x.v.id)}">🧾 ticket</button>` : ''}</div>`).join('') || '<div class="small muted">Nothing done or changed</div>'}</div>`);
    }
    // Routes the site is on now that this event didn't send out at all.
    const offR = routesOfSite(siteId).filter(r => !ids.has(r.id) && !ev.quick);
    if (out.length || offR.length) rows.push(`<div style="margin:10px 0 4px"><h3 style="margin:0">${esc(ev.name || (ev.quick ? 'Quick job' : 'Snow event'))}</h3><div class="small muted">${esc(when(ev.startMs))}${ev.endMs ? ' to ' + esc(when(ev.endMs)) : ev.active === true ? ' · running now' : ''}${ev.startedBy ? ' · started by ' + esc(who(ev.startedBy)) : ''}</div>
      ${out.join('') || '<div class="small muted">Not on any route that went out.</div>'}${offR.length ? `<div class="small muted" style="margin-top:2px">Not sent out this event: ${offR.map(r => esc(r.label + ' (' + PLANS[r.plan].short + ')')).join(', ')}</div>` : ''}</div>`);
  }
  const el = $('#shBody', d); if (!el) return;
  el.innerHTML = rows.length ? `<p class="small muted" style="margin-top:0">Times are when it happened. Undone skips and reopened routes are listed from Dec 23, 2026 on; before that only the final state shows.</p>${rows.reverse().join('<hr>')}` : '<p class="small muted">No snow events or quick jobs in this range.</p>';
  $$('[data-shtk]', d).forEach(b => b.onclick = () => openTickets(vs.filter(v => v.id === b.dataset.shtk), 'Field ticket'));
  $('#shPrint', d).onclick = () => { const w = docWin(); if (!w) return toast('Allow pop-ups for this page to print', 'bad'); const ttl = `${s.name || 'Site'}: site history · ${ranges[SH.range][0]}`;
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(ttl)}</title><style>${TK_CSS} .rspill{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;border:1px solid #999} .rspill.done{background:#1f9d55;color:#fff} .rspill.on{background:#f0a020;color:#fff} .rspill.skip{background:#fde7c2} .noprint{display:none} .row{display:flex;justify-content:space-between} .small{font-size:12px} .muted{color:#666} h3{font-size:15px;margin:12px 0 2px}</style></head><body><div class="bar"><b>${esc(ttl)}</b><button class="p" onclick="print()">Print / Save as PDF</button></div><section class="tk">${coHeaderHTML()}<div class="ttl"><h1>Site history</h1><div><b>${esc(s.name || '')}</b><br>${esc(ranges[SH.range][0])}</div></div>${el.innerHTML}</section></body></html>`); w.document.close(); };
}
function siteDetail(id) {
  const s = S.sites[id]; if (!s) return;
  const rs = routesOfSite(id), hasPin = s.lat != null && s.lon != null;
  const note = (l, v, red) => v ? `<div style="padding:6px 9px;border-radius:7px;margin-top:4px;background:${red ? 'var(--warn-bg);color:var(--warn);font-weight:800' : 'color-mix(in srgb, var(--line) 35%, transparent)'}"><b>${l}:</b> ${esc(v)}</div>` : '';
  const body = `${s.onCall || contractTag(s) || s.endsOn ? `<p style="margin:6px 0 2px">${s.onCall ? '<span class="flag green">On call: send it as a quick job</span> ' : ''}${contractTag(s) ? `<span class="flag amber">${esc(contractTag(s))}</span>` : s.endsOn ? `<span class="flag">Contract ends ${esc(day(s.endsOn))}</span>` : ''}</p>` : ''}${s.owner || s.jobCode ? `<p class="muted" style="margin:6px 0 2px">${esc(s.owner || '')}${s.jobCode ? `${s.owner ? ' · ' : ''}<b style="color:var(--ink, inherit)">Job ${esc(s.jobCode)}</b>` : ''}</p>` : ''}${s.billTo ? `<p style="margin:2px 0"><span class="flag amber">Bill to ${esc(s.billTo)}</span></p>` : ''}
    <div style="font-weight:700">${addrList(s.addresses).map(esc).join('<br>') || '<span class="muted">No address entered</span>'}</div>
    ${hasPin ? `<div id="smap" class="rmap" style="height:300px"></div>${s.pinExact === false ? '<p class="small muted" style="margin:4px 0 0"><span class="flag amber">Pin estimated</span> from the address; it may be a little off.</p>' : ''}`
      : '<p class="small muted">No map pin yet. Tap “Edit site”, then “Find the address on the map”. Google Maps below searches by the address.</p>'}
    <p class="row" style="margin:8px 0"><a class="btn sm" href="${esc(mapLink(s))}" target="_blank" rel="noopener">Open in Google Maps ↗</a>
      <a class="btn sm" href="https://www.google.com/maps/dir/${YARD.q}/${siteQ(s)}" target="_blank" rel="noopener">Directions from Yard 1 ↗</a></p>
    <h3 style="margin-bottom:4px">Site map</h3>
    ${s.mapAt ? `<div id="sdMaps" class="small muted" style="min-height:40px">Loading the map…</div><div class="small" style="margin-top:4px">${legendHTML()}</div>` : '<p class="small muted" style="margin:0">No site map yet.</p>'}
    <p class="row small" style="margin:6px 0"><label class="btn sm" style="cursor:pointer">${s.mapAt ? '+ Add another map' : '⬆ Upload map'}<input type="file" id="sdMapF" accept="image/*" multiple hidden></label></p>
    ${note('Deadline', s.deadline, true)}${note('Access', s.access)}${note('Snow piles', s.piles)}${note('Hazards', s.hazards)}${s.notes ? `<div class="notes" style="margin:4px 0 0"><div class="sitenote"><b>❗ Notes:</b> ${esc(s.notes)}</div></div>` : ''}
    <p class="small" style="margin:8px 0 0"><b>Services this month:</b> ${svcSummary(id)} · <button class="link" type="button" id="sdTk">🧾 This month’s field tickets</button> · <button class="link" type="button" id="sdHist">📜 Site history</button></p>
    <h3>Routes it’s on</h3>
    ${rs.map(r => { const st = (r.stops || []).find(x => x.siteId === id) || {};
      return `<div class="row" style="justify-content:space-between;border-left:5px solid ${esc(r.color || '#1d5fa8')};padding:4px 0 4px 8px;margin-top:4px">
        <div class="small"><b>${esc(r.label)}</b> <span class="muted">· ${esc(PLANS[r.plan].short)} · stop ${stopNo(r, id)} of ${stopsOf(r).length}${hrs(st.lo, st.hi) ? ' · ' + esc(hrs(st.lo, st.hi)) : ''}${(r.members || []).length ? ' · ' + esc(r.members.map(pname).join(', ')) : ''}</span></div>
        <button class="btn sm" data-sdroute="${esc(r.id)}" type="button">View route</button></div>`; }).join('') || '<p class="small muted">Not on any route.</p>'}`;
  const d = dialog(s.name, body, [{ label: 'Close' }, { label: 'Edit site', run: () => editSite(id) }, { label: 'Copy as new site', run: () => newSite(id) }, { label: '+ Quick job', cls: 'primary', run: () => adQuickJob(id) }]);
  $$('[data-sdroute]', d).forEach(b => b.onclick = () => { d.close(); openRoute(b.dataset.sdroute); });
  $$('[data-callok]', d).forEach(b => b.onclick = () => resolveCall(b.dataset.callok, () => siteDetail(id)));
  if (s.mapAt) getSiteMaps(id).then(list => {
    const el = $('#sdMaps', d); if (!el) return;
    if (!list.length) { el.textContent = 'Couldn’t load the map.'; return; }
    el.outerHTML = `<div id="sdMaps">${list.map((m, i) => `<div style="margin:6px 0">${list.length > 1 || m.label ? `<div class="small"><b>${esc(m.label || 'Map ' + (i + 1))}</b></div>` : ''}${m.note ? `<div class="small" style="background:#fff7d6;border-left:4px solid #f5b301;padding:4px 8px;margin:2px 0 4px">📝 ${esc(m.note)}</div>` : ''}
      <button type="button" data-smo style="border:0;padding:0;background:none;cursor:zoom-in;display:block"><img src="${m.img}" alt="Site map" style="max-width:100%;max-height:300px;border-radius:8px;display:block"></button>
      <button class="link small" type="button" data-smp="${i}">🖨 Print</button> · <button class="link small" type="button" data-smn="${i}">✎ Name and note</button> · <button class="link small" type="button" data-smx="${i}" style="color:var(--warn)">Remove this map</button></div>`).join('')}${list.length > 1 ? `<p style="margin:4px 0"><button class="btn sm" type="button" data-smp="all">🖨 Print all ${list.length} maps</button></p>` : ''}</div>`;
    $$('[data-smp]', d).forEach(b => b.onclick = () => printSiteMaps(id, b.dataset.smp === 'all' ? null : +b.dataset.smp));
    $$('[data-smn]', d).forEach(b => b.onclick = () => { d.close(); mapNameForm(id, +b.dataset.smn, () => siteDetail(id)); });
    $$('[data-smo]', d).forEach(b => b.onclick = () => openSiteMap(id));
    $$('[data-smx]', d).forEach(b => twoTap(b, 'Tap again to remove it', async () => { try { await dropSiteMap(id, +b.dataset.smx); toast('Map removed'); siteDetail(id); } catch (err) { toast(errText(err), 'bad'); } }));
  });
  $('#sdMapF', d).onchange = async e => {
    const fs = [...e.target.files]; if (!fs.length) return;
    try { let list = await getSiteMaps(id); for (const f of fs) list = [...list, { ...await shrinkMap(f), label: labelOf(f.name), file: f.name }]; await saveSiteMaps(id, list); toast(fs.length > 1 ? 'Maps saved' : 'Map saved'); siteDetail(id); } catch (err) { toast(errText(err), 'bad'); }
  };
  $('#sdHist', d).onclick = () => { d.close(); siteHistory(id, () => siteDetail(id)); };
  $('#sdTk', d).onclick = () => { const m = new Date(); m.setDate(1); m.setHours(0, 0, 0, 0); ticketsFor(id, m.getTime(), Date.now() + 1, s.name + ' field tickets'); };
  if (hasPin) drawSiteMap($('#smap', d), s);
}
/* Approved one-off jobs (Sales & Invoicing) waiting to be set up for a crew. Setting one up sends it out as a quick job
   at its site, with the job's description as a note to the crew, and moves the job to In Progress. */
// Hidden for now (Jody, Dec 10): set to true to show approved Jobs on Dispatch again.
const OO_TO_DISPATCH = false;
function ooSetupHTML() {
  if (!OO_TO_DISPATCH || !modOk('contracts')) return '';
  const L = oneOffsToSetUp(); if (!L.length) return '';
  return `<div class="card noprint" style="border-left:5px solid #b8620e"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><h3 style="margin:0">📋 Approved jobs to set up <span class="tag amber">${L.length}</span></h3><span class="small muted">From Sales &amp; Invoicing. Set each one up for a crew.</span></div>
    <div class="polist" style="margin-top:8px">${L.map(o => { const st = oneOffSite(o); return `<div class="porow" style="display:flex;gap:10px;justify-content:space-between;align-items:center;flex-wrap:wrap">
      <div style="min-width:0;flex:1 1 260px"><b>${esc(o.name)}</b> ${o.jobType ? `<span class="tag blue">${esc(o.jobType)}</span>` : ''}<div class="small">${esc(o.desc || '')}</div>
        <div class="small muted">${o.client ? esc(o.client) + ' · ' : ''}${st ? '📍 ' + esc(st.name) + (o.jobCode ? ' · ' + esc(o.jobCode) : '') : '<span class="tag red" style="margin-left:0">No site linked</span>'}${o.at ? ' · approved ' + esc(day(o.at)) : ''}</div></div>
      <div class="row" style="gap:6px"><button class="btn sm" type="button" data-oojob="${esc(o.id)}">Open job</button><button class="btn sm primary" type="button" data-oosetup="${esc(o.id)}">Set up for a crew</button></div></div>`; }).join('')}</div></div>`;
}
function wireOoSetup(p) {
  $$('[data-oojob]', p).forEach(b => b.onclick = () => openOneOff(b.dataset.oojob));
  $$('[data-oosetup]', p).forEach(b => b.onclick = () => setUpOneOff(oneOffsToSetUp().find(o => o.id === b.dataset.oosetup)));
}
function setUpOneOff(o) {
  if (!o) return; const st = oneOffSite(o);
  if (!st) return dialog('Set up job', `<p><b>${esc(o.name)}</b> has no site in the Address Book yet, so a crew can’t be sent to it.</p><p class="small muted">Open the job and pick its site (or add a new one), then set it up here.</p>`,
    [{ label: 'Cancel' }, { label: 'Open job', cls: 'primary', run: d => { d.close(); openOneOff(o.id); } }]);
  const snow = /snow/i.test(o.jobType || ''), svc0 = /construct/i.test(o.jobType || '') ? 'construction' : snow ? '' : 'landscape';
  const ppl = S.people.filter(x => x.active !== false).sort((a, b) => a.name.localeCompare(b.name)), hasCon = (S.routes || []).some(r => !r.temp && (r.stops || []).some(x => x.siteId === st.id));
  const note = [o.desc, o.notes].filter(Boolean).join('\n');
  const body = `<p style="margin:4px 0"><b>${esc(st.name)}</b> <span class="muted small">${addrList(st.addresses).map(esc).join(' / ')}</span>${o.jobCode ? ` · <b>Job ${esc(o.jobCode)}</b>` : ''}</p>
    <label class="f" for="osN">Job name (what the crew sees)</label><input id="osN" value="${esc((o.name + (o.desc ? ' – ' + o.desc : '')).slice(0, 70))}">
    <div class="two"><div><label class="f" for="osS">Task</label><select id="osS">${snow ? `<option value="">Pick the task…</option>${QJ_TASKS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}` : `<option value="${svc0}" selected>${svc0 === 'construction' ? 'Construction' : 'Landscape maintenance'}</option>`}</select></div>
      <div><label class="f" for="osB">Billing</label><select id="osB">${QJ_BILL.map(([k, l]) => `<option value="${k}" ${k === (hasCon ? 'extra' : 'none') ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
    ${whenField('osCall', null)}
    <label class="f" for="osNote">Note to the crew <span class="muted small">(shows at the top of their job)</span></label><textarea id="osNote" rows="3">${esc(note)}</textarea>
    <label class="f">Who’s doing it</label>
    <div class="checks" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:4px 8px">${ppl.map(x => `<label style="margin:0;padding:6px 8px;min-height:40px"><input type="checkbox" data-osc="${esc(x.id)}">${esc(x.name)}</label>`).join('')}</div>
    <p class="small muted">It goes to the top of their crew app right away as a quick job, with the start time and your note. The job moves to <b>In Progress</b> in Sales &amp; Invoicing.</p>
    <p class="small"><button class="link" type="button" id="osSkip">Don’t need Dispatch for this one (take it off the list)</button></p><div class="err" id="osErr"></div>`;
  const d = dialog('Set up job', body, [{ label: 'Cancel' }, { label: 'Send to crew', cls: 'go', run: async d => {
    const crew = $$('[data-osc]:checked', d).map(x => x.dataset.osc), svc = $('#osS').value, nt = $('#osNote').value.trim(), callMs = readWhen('osCall');
    if (!svc) return void ($('#osErr').textContent = 'Pick the task.');
    if (!crew.length) return void ($('#osErr').textContent = 'Tick who’s doing it.');
    try {
      const eid = await sendQuickJob($('#osN').value.trim() || o.name, [st.id], crew, callMs, svc, {}, $('#osB').value, { oneoffId: o.id, jobCode: o.jobCode || '', notes: nt ? { '*': { text: nt, by: S.me, at: Date.now() } } : {} });
      await oneOffSent(o, { eid, crew, callMs: callMs || null }); d.close();
    } catch (e) { $('#osErr').textContent = errText(e); }
  } }]);
  wireWhen(d);
  $('#osSkip', d).onclick = async () => { try { await oneOffSent(o, { skip: true }); d.close(); toast('Taken off the Dispatch list'); drawNow(); } catch (e) { $('#osErr').textContent = errText(e); } };
}
/* Put one address on a quick job: a new one sent out now, one that's running, or a new one you add more sites to first. */
function adQuickJob(id) {
  const s = S.sites[id]; if (!s) return;
  const rq = runningQuick(), ppl = S.people.filter(x => x.active !== false).sort((a, b) => a.name.localeCompare(b.name));
  const body = `<p style="margin:6px 0"><b>${esc(s.name)}</b> <span class="muted small">${addrList(s.addresses).map(esc).join(' / ')}</span></p>
    <label class="f" for="aqW">Quick job</label><select id="aqW"><option value="__new">New quick job: send it out now</option>
      ${rq.map(x => `<option value="${esc(x.r.id)}">Add to running quick job: ${esc(x.r.label)}${(x.r.stops || []).some(y => y.siteId === id) ? ' (already on it)' : ''}</option>`).join('')}
      <option value="__build">New quick job: add more sites first (opens Dispatch)</option></select>
    <div id="aqNB">${reasonFields('aqRs')}${whenField('aqCall', null)}</div>
    <label class="f">Assign to</label>
    <div class="checks" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:4px 8px">${ppl.map(x => `<label style="margin:0;padding:6px 8px;min-height:40px"><input type="checkbox" data-aqc="${esc(x.id)}">${esc(x.name)}</label>`).join('')}</div>
    <p class="small muted">The quick job shows at the top of their route list in the crew app.</p><div class="err" id="aqErr"></div>`;
  const d = dialog('Quick job', body, [{ label: 'Cancel' }, { label: 'Send out', cls: 'go', run: async d => {
    const which = $('#aqW').value, crew = $$('[data-aqc]:checked', d).map(x => x.dataset.aqc);
    try {
      if (which === '__new') { await sendQuickJob(['Quick job', (S.sites[id] || {}).name, firstNames(crew), jobDay(readWhen('aqCall'))].filter(Boolean).join(' · '), [id], crew, readWhen('aqCall'), '', readReason('aqRs')); d.close(); return; }
      if (which === '__build') {
        if (!QJ.sites.includes(id)) QJ.sites.push(id);
        QJ.crew = [...new Set([...QJ.crew, ...crew])];
        d.close(); S.tab = 'events'; lsSet('dr-admin-tab', 'events'); drawNow();
        const c = $('#qjCard'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' });
        toast('Added to the quick job. Add more sites, then tap Start quick job.'); return;
      }
      const r = S.routes.find(x => x.id === which); if (!r) return;
      const stops = (r.stops || []).some(y => y.siteId === id) ? r.stops : [...(r.stops || []), qjStop(id)];
      const members = [...new Set([...(r.members || []), ...crew])];
      await backend.update('routes/' + r.id, { stops, members, crewLabel: crewText(members) });
      d.close(); toast(`Added to ${r.label}: crews see it right away`);
    } catch (e) { $('#aqErr').textContent = errText(e); }
  } }]);
  const sync = () => {
    const w = $('#aqW').value, r = S.routes.find(x => x.id === w);
    $('#aqNB').hidden = !!r;
    $$('[data-aqc]', d).forEach(c => { c.checked = r ? (r.members || []).includes(c.dataset.aqc) : (w === '__build' ? QJ.crew.includes(c.dataset.aqc) : false); });
    $('#dlgF .btn.go').textContent = w === '__build' ? 'Add and open Dispatch' : r ? 'Add to this quick job' : 'Send out';
  };
  $('#aqW').onchange = sync; sync(); wireWhen(d);
}

/* ---------- Site maps: the property map for each site (green plow, yellow sidewalks, red snow piles) ----------
   Stored in sitemaps/{siteId} (picture as a data URL, shrunk to about 1600 px); the site gets mapAt so apps know it has one. */
const smapCache = {};
// All maps for a site, as [{ img, label }] (cached until the site's maps change).
const getSiteMaps = async id => { const st = S.sites[id]; if (!st || !st.mapAt) return []; const c = smapCache[id]; if (!c || c.at !== st.mapAt) smapCache[id] = { at: st.mapAt, list: await loadSiteMaps(p => backend.get(p), st) }; return smapCache[id].list; };
const labelOf = name => String(name || '').replace(/\.[a-z0-9]+$/i, '').replace(/[_]+/g, ' ').trim();
// Any picture (file or data URL) -> JPEG data URL, longest side 1600 px, kept under ~600 KB.
function shrinkMap(src) {
  return new Promise((ok, bad) => {
    const img = new Image(), url = typeof src === 'string' ? src : URL.createObjectURL(src);
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height)), cv = document.createElement('canvas');
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height);
      if (typeof src !== 'string') URL.revokeObjectURL(url);
      let q = 0.85, out = cv.toDataURL('image/jpeg', q);
      while (out.length > 600000 && q > 0.5) { q -= 0.07; out = cv.toDataURL('image/jpeg', q); }
      ok({ img: out, w: cv.width, h: cv.height });
    };
    img.onerror = () => bad(new Error('Couldn’t read that picture'));
    img.src = url;
  });
}
// Saves a site's whole list of maps, replacing what it had (an empty list removes them all).
async function saveSiteMaps(siteId, list) {
  const st = S.sites[siteId] || { id: siteId }, old = mapDocIds({ ...st, id: siteId }), at = Date.now(), did = i => i ? siteId + '~' + (i + 1) : siteId;
  const ops = list.map((m, i) => ({ op: 'set', path: 'sitemaps/' + did(i), data: { img: m.img, w: m.w || null, h: m.h || null, label: m.label || '', note: m.note || '', file: m.file || '', at, by: S.me } }));
  for (let i = list.length; i < old.length; i++) ops.push({ op: 'delete', path: 'sitemaps/' + did(i) });
  ops.push({ op: 'update', path: 'sites/' + siteId, data: list.length ? { mapAt: at, mapN: list.length, mapNames: list.map(m => m.label || '') } : { mapAt: null, mapN: 0, mapNames: [] } });
  await backend.batch(ops);
  smapCache[siteId] = { at, list: list.map(m => ({ img: m.img, w: m.w, h: m.h, file: m.file, label: m.label || '', note: m.note || '' })) };
}
const addSiteMap = async (siteId, m) => saveSiteMaps(siteId, [...await getSiteMaps(siteId), m]);
// Name and note for one map (e.g. "Building B: east lot", "Push snow to the north fence, not by the doors"): shown as the tab and a note strip on the crew's map.
function mapNameForm(siteId, i, back) {
  getSiteMaps(siteId).then(list => { const m = list[i]; if (!m) return;
    dialog(`Map ${i + 1}: name and note`, `<label class="f" for="mnL">Name (the tab the crew taps)</label><input id="mnL" value="${esc(m.label || '')}" placeholder="e.g. Building B / East lot / Walks only">
      <label class="f" for="mnN">Note for the crew on this map <span class="muted small">(optional)</span></label><textarea id="mnN" rows="3" placeholder="e.g. Piles go along the north fence. Don’t block the loading dock.">${esc(m.note || '')}</textarea>`,
      [{ label: 'Cancel', run: d => { d.close(); back(); } }, { label: 'Save', cls: 'primary', run: async d => {
        const nl = list.map((x, k) => k === i ? { ...x, label: $('#mnL').value.trim(), note: $('#mnN').value.trim() } : x);
        try { await saveSiteMaps(siteId, nl); toast('Map saved'); d.close(); back(); } catch (e) { toast(errText(e), 'bad'); } } }]); });
}
const dropSiteMap = async (siteId, i) => saveSiteMaps(siteId, (await getSiteMaps(siteId)).filter((x, k) => k !== i));
// Print a site map on one letter page, made to fit: landscape for a wide map, portrait for a tall one (each map its own page).
async function printSiteMaps(id, which) {
  const w = docWin(); if (!w) return toast('Allow pop-ups for this page to print', 'bad');
  w.document.write('<p style="font:14px system-ui;padding:20px">Getting the map ready…</p>');
  try {
    const s = S.sites[id] || {}, all = await getSiteMaps(id), maps = which == null ? all : [all[which]].filter(Boolean), co = S.company || {};
    if (!maps.length) { w.document.body.innerHTML = '<p style="font:14px system-ui;padding:20px">No map to print.</p>'; return; }
    const dims = await Promise.all(maps.map(m => new Promise(res => { const im = new Image(); im.onload = () => res([im.naturalWidth, im.naturalHeight]); im.onerror = () => res([4, 3]); im.src = m.img; })));
    const addr = addrList(s.addresses).join(' · '), logo = new URL('logo.png', location.href).href;
    const page = (m, [iw, ih], i) => { const land = iw >= ih, W = land ? 279.4 : 215.9, H = land ? 215.9 : 279.4, M = 9, head = 22 + (m.note ? 9 : 0) + 7;
      return `<section class="${land ? 'land' : 'port'}" style="width:${W - 2 * M}mm;height:${H - 2 * M}mm">
        <header><img src="${logo}" alt=""><div><h1>${esc(s.name || 'Site map')}${m.label ? ` <span>· ${esc(m.label)}</span>` : ''}</h1><div class="sub">${esc(addr)}</div></div><div class="co"><b>${esc(co.name || 'Heninger Landscaping')}</b>${esc(co.phone || '403-453-1466')}</div></header>
        ${m.note ? `<div class="note">📝 ${esc(m.note)}</div>` : ''}<div class="leg">${legendHTML()}${maps.length > 1 ? `<span class="pn">Map ${i + 1} of ${maps.length}</span>` : ''}</div>
        <div class="img" style="height:${H - 2 * M - head}mm"><img src="${m.img}" alt=""></div></section>`; };
    w.document.open();
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(s.name || 'Site map')}: site map</title><style>
      @page land{size:letter landscape;margin:9mm}@page port{size:letter portrait;margin:9mm}@page{size:letter;margin:9mm}
      *{box-sizing:border-box}body{margin:0;font:11px system-ui,Segoe UI,Arial;color:#14202b;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      section{display:flex;flex-direction:column;overflow:hidden;break-after:page;page-break-after:always;margin:0 auto}section:last-child{break-after:auto;page-break-after:auto}
      section.land{page:land}section.port{page:port}
      header{display:flex;gap:10px;align-items:center;border-bottom:2px solid #2f6b3a;padding-bottom:4px;height:20mm;flex:none}header img{height:15mm}
      h1{margin:0;font-size:17px}h1 span{font-weight:400;color:#4a5a68}.sub{color:#4a5a68;margin-top:1px}.co{margin-left:auto;text-align:right;color:#4a5a68}.co b{display:block;color:#14202b;font-size:12px}
      .note{flex:none;background:#fff7d6;border-left:4px solid #f5b301;padding:3px 8px;margin-top:4px;max-height:8mm;overflow:hidden}
      .leg{flex:none;margin:4px 0 2px;display:flex;align-items:center}.pn{margin-left:auto;color:#6b7a87}
      .img{flex:none;display:flex;align-items:center;justify-content:center;min-height:0}.img img{max-width:100%;max-height:100%;object-fit:contain;display:block}
      @media screen{body{background:#e5e7eb;padding:12px}section{background:#fff;padding:9mm;box-shadow:0 2px 10px rgba(0,0,0,.2);margin-bottom:14px;box-sizing:content-box}}
    </style></head><body>${maps.map((m, i) => page(m, dims[i], i)).join('')}<script>window.onload=()=>setTimeout(()=>print(),400)<\/script></body></html>`);
    w.document.close();
  } catch (e) { try { w.document.body.innerHTML = '<p style="font:14px system-ui;padding:20px">Couldn’t load the map.</p>'; } catch (x) {} toast(errText(e), 'bad'); }
}
const openSiteMap = id => mapViewer((S.sites[id] || {}).name || 'Site map', () => getSiteMaps(id));

/* Matching a map to a site from its file name and any address read off the map: numbers count most. */
const normWords = t => String(t || '').toLowerCase().replace(/(\d+)(st|nd|rd|th)\b/g, '$1').replace(/\bstreet\b/g, 'st').replace(/\bavenue\b/g, 'ave').replace(/\broad\b/g, 'rd').replace(/[^a-z0-9]+/g, ' ').split(' ').filter(Boolean);
const SKIP_W = new Set(['map', 'winter', 'st', 'ave', 'rd', 'se', 'sw', 'ne', 'nw', 'the', 'and', 'png', 'jpg', 'jpeg']);
const codeIn = t => (String(t || '').toUpperCase().match(/\b[A-Z]{3}-\d{3,4}\b/) || [])[0] || '';
const siteByCode = code => code ? Object.values(S.sites).find(s => String(s.jobCode || '').toUpperCase().split(/[,\s]+/).includes(code.toUpperCase())) : null;
function matchSite(label, addr, code) {
  const bc = siteByCode(code || codeIn(label));
  if (bc) return { id: bc.id, score: 99, sure: true, byCode: true };
  const want = [...new Set(normWords(label + ' ' + addr))].filter(w => !SKIP_W.has(w));
  if (!want.length) return { id: '', score: 0 };
  const scored = Object.values(S.sites).map(s => {
    const have = new Set(normWords([s.name, s.owner, ...addrList(s.addresses)].join(' ')));
    let sc = 0; for (const w of want) if (have.has(w)) sc += /^\d{3,}$/.test(w) ? 3 : 1;   // building numbers count; short ones (4 St, 17 Ave) barely do
    if (normWords(s.name).join(' ') === normWords(label).join(' ')) sc += 4;
    return { id: s.id, score: sc };
  }).sort((a, b) => b.score - a.score);
  const best = scored[0] || { id: '', score: 0 }, second = scored[1] || { score: 0 };
  return { id: best.score >= 3 ? best.id : '', score: best.score, sure: best.score >= 4 && best.score > second.score };
}
/* Several maps at once: picture files (named after their sites) or the map file Claude prepared. Shows a check list before saving. */
async function importMaps(files) {
  const items = [];
  for (const f of files) {
    if (/\.json$/i.test(f.name) || f.type === 'application/json') {
      const j = JSON.parse(await f.text()); if (j.kind !== 'heninger-site-maps') { toast('That file isn’t a site maps file', 'bad'); continue; }
      for (const m of j.maps) items.push({ file: m.file, label: m.label, addr: m.addr || '', code: m.code || '', src: m.img });
    } else if (/^image\//.test(f.type)) items.push({ file: f.name, label: f.name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' '), addr: '', src: f });
  }
  if (!items.length) return;
  for (const it of items) Object.assign(it, matchSite(it.label, it.addr, it.code));
  const opts = Object.values(S.sites).sort((a, b) => a.name.localeCompare(b.name));
  const preview = it => typeof it.src === 'string' ? it.src : (it.url = it.url || URL.createObjectURL(it.src));
  const siteSel = (i, n, val) => `<select data-mi="${i}" data-mn="${n}" style="margin-top:4px"><option value="">${n ? '— Pick the other site —' : '— Don’t add —'}</option>${opts.map(s => `<option value="${esc(s.id)}" ${s.id === val ? 'selected' : ''}>${esc(s.name)}${addrList(s.addresses)[0] ? ' · ' + esc(addrList(s.addresses)[0]) : ''}${s.mapAt ? ' (has a map)' : ''}</option>`).join('')}</select>`;
  const body = `<p class="small muted">Check each map is on the right site. Change any that are wrong, or pick “Don’t add” to leave it out.
      One map that covers two sites: tap <b>+ also use for another site</b>. Two maps for one site (e.g. two buildings): pick the same site for both and it keeps both.
      A site in this list gets these maps in place of any it had.</p>
    ${items.map((it, i) => `<div class="row" style="gap:10px;align-items:center;border-bottom:1px solid var(--line);padding:6px 0;flex-wrap:nowrap">
      <img src="${esc(preview(it))}" alt="" style="width:70px;height:70px;object-fit:cover;border-radius:6px;flex:none">
      <div style="flex:1;min-width:0"><div class="small"><b>${esc(it.label)}</b>${it.code ? ` <span class="flag">${esc(it.code)}</span>` : ''}${it.addr && it.addr !== it.label ? ` <span class="muted">· ${esc(it.addr)}</span>` : ''}</div>
        ${siteSel(i, 0, it.id)}<div data-mx="${i}" hidden>${siteSel(i, 1, '')}</div>
        <button class="link small" type="button" data-mxb="${i}">+ also use for another site</button>
        <div class="small" style="margin-top:2px">${it.id ? (it.sure ? (it.byCode ? '<span class="flag green">Matched by job code</span>' : '<span class="flag green">Matched</span>') : '<span class="flag amber">Best guess: please check</span>') : '<span class="flag red">No match: pick the site</span>'}</div></div></div>`).join('')}
    <div class="err" id="miErr"></div>`;
  dialog(`Site maps (${items.length})`, body, [{ label: 'Cancel' }, { label: 'Save maps', cls: 'primary', run: async d => {
    const pick = $$('[data-mi]', d).filter(sel => sel.value && !(+sel.dataset.mn && sel.parentElement.hidden)).map(sel => ({ it: items[+sel.dataset.mi], id: sel.value }));
    const left = items.filter(it => !pick.some(x => x.it === it));
    if (!pick.length) { d.close(); if (left.length) mapsSummary([], left, 0); return; }
    const bySite = {}; for (const x of pick) { const l = bySite[x.id] = bySite[x.id] || []; if (!l.includes(x.it)) l.push(x.it); }
    $('#dlgF .btn.primary').disabled = true; let n = 0; const ids = Object.keys(bySite);
    try {
      for (const id of ids) {
        const list = [];
        for (const it of bySite[id].sort((x, y) => x.label.localeCompare(y.label, undefined, { numeric: true }))) { it.m = it.m || await shrinkMap(it.src); list.push({ ...it.m, label: labelOf(it.label), file: it.file }); }
        await saveSiteMaps(id, list); n++; $('#miErr').textContent = `Saved ${n} of ${ids.length} sites…`;
      }
      mapsSummary(ids, left, pick.length);
    } catch (e) { $('#miErr').textContent = errText(e) + ` (${n} saved before this)`; $('#dlgF .btn.primary').disabled = false; }
  } }]);
  $$('[data-mxb]').forEach(b => b.onclick = () => { const box = $(`[data-mx="${b.dataset.mxb}"]`); box.hidden = !box.hidden; b.textContent = box.hidden ? '+ also use for another site' : '− just one site'; });
}
// After an import: what was saved, and which pictures weren't added (no site picked), so they can be renamed and tried again.
function mapsSummary(savedIds, left, nPics) {
  const names = left.map(it => it.file);
  dialog('Site maps saved', `<p><b>${savedIds.length}</b> site${savedIds.length === 1 ? '' : 's'} now ${savedIds.length === 1 ? 'has its' : 'have their'} map${nPics > savedIds.length ? 's' : ''} (${nPics} picture${nPics === 1 ? '' : 's'} used).</p>
    ${left.length ? `<p style="margin-bottom:4px"><b>${left.length} not added</b> <span class="small muted">(no site picked). Rename these after their site as it’s spelled in the app, or add each one from Addresses → the site → Upload map.</span></p>
      <ol class="small" style="margin-top:4px">${names.map(f => `<li>${esc(f)}</li>`).join('')}</ol>` : '<p class="small muted">Every picture was matched to a site.</p>'}`,
    [...(left.length ? [{ label: 'Copy list', run: () => { navigator.clipboard.writeText(names.join('\n')).then(() => toast('List copied'), () => toast('Couldn’t copy: select the list and copy it', 'bad')); } },
      { label: 'Save list for Excel', run: () => csvSave('Site maps not added', [['Picture not added'], ...names.map(f => [f])]) }] : []), { label: 'Done', cls: 'primary' }]);
}
// Sites with no map yet: the ones on a route first, as those are the ones crews need.
function noMapList() {
  const onRoute = new Set(S.routes.filter(r => !r.archived && !r.temp).flatMap(r => (r.stops || []).map(x => x.siteId)));
  const l = Object.values(S.sites).filter(s => !s.mapAt).sort((a, b) => (onRoute.has(b.id) - onRoute.has(a.id)) || a.name.localeCompare(b.name));
  dialog(`Sites with no map (${l.length})`, l.length ? `<p class="small muted">Sites on a route are listed first. Tap a site to upload its map.</p>
    ${l.map(s => `<div class="row" style="justify-content:space-between;border-bottom:1px solid var(--line);padding:5px 0"><span class="small"><b>${esc(s.name)}</b> <span class="muted">${esc(addrList(s.addresses)[0] || '')}</span>${onRoute.has(s.id) ? '' : ' <span class="flag">not on a route</span>'}</span><button class="btn sm" type="button" data-nm="${esc(s.id)}">Open</button></div>`).join('')}` : '<p>Every site has a map.</p>',
    [...(l.length ? [{ label: 'Save list for Excel', run: () => csvSave('Sites with no map', [['Site', 'Client', 'Address', 'On a route'], ...l.map(s => [s.name, s.owner || '', addrList(s.addresses).join(' / '), onRoute.has(s.id) ? 'Yes' : 'No'])]) }] : []), { label: 'Close', cls: 'primary' }]);
  $$('[data-nm]').forEach(b => b.onclick = () => siteDetail(b.dataset.nm));
}
function csvSave(name, rows) {
  const q = x => `"${String(x ?? '').replace(/"/g, '""')}"`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' }));
  a.download = fileSafe(name) + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function siteMapsCard() {
  const withMap = Object.values(S.sites).filter(s => s.mapAt).length;
  return `<div class="card"><h2>Site maps</h2><p>The property map for each site: ${legendHTML()}</p>
    <p class="small muted">${withMap} of ${Object.keys(S.sites).length} sites have a map (<button class="link" type="button" id="smNone">see which sites don’t</button>). Crews see a <b>🗺 Site map</b> button on those stops, and it prints on the field ticket.
      Pick several pictures at once (named after their sites, e.g. “506 Medical.png”), or the site maps file Claude prepared. You check the matches before anything is saved.</p>
    <input type="file" id="smImp" multiple accept="image/*,.json,application/json"></div>`;
}

/* ---------- Job codes from Nektar: load the Assets list (.csv) Nektar exports, match each row to a site, check, save ---------- */
function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}
async function importJobCodes(file) {
  const rows = parseCSV((await file.text()).replace(/^﻿/, '')), head = (rows[0] || []).map(h => h.trim().toLowerCase());
  const col = n => head.indexOf(n), iCode = col('job code'), iName = col('job name'), iAddr = col('job address'), iCust = col('customer'), iAct = col('active');
  if (iCode < 0 || iName < 0) { toast('That isn’t the Nektar assets list (it needs Job Code and Job Name columns)', 'bad'); return; }
  const seen = new Set(), items = [];
  for (const r of rows.slice(1)) {
    const code = (r[iCode] || '').trim().toUpperCase(), name = (r[iName] || '').trim(), addr = (r[iAddr] || '').replace(/\s+/g, ' ').trim(), cust = iCust >= 0 ? (r[iCust] || '').trim() : '';
    if (!code || /nektar test/i.test(name) || (iAct >= 0 && /^false$/i.test(r[iAct] || ''))) continue;
    if (seen.has(code + '|' + addr.toLowerCase())) continue; seen.add(code + '|' + addr.toLowerCase());
    items.push({ code, name, addr, cust, file: `${code} · ${name}` });
  }
  for (const it of items) {
    const have = siteByCode(it.code);
    Object.assign(it, have ? { id: have.id, sure: true, already: true } : matchSite(it.name, it.addr + ' ' + it.cust));
  }
  const opts = Object.values(S.sites).sort((a, b) => a.name.localeCompare(b.name));
  const dupCodes = new Set(items.map(x => x.code).filter((c, i, a) => a.indexOf(c) !== i));
  const body = `<p class="small muted">${items.length} job codes in the file. Check each is on the right site; change any that are wrong, or pick “Don’t add”. A site picked for two codes keeps both (e.g. two contracts at one mall).</p>
    ${items.map((it, i) => `<div style="border-bottom:1px solid var(--line);padding:6px 0">
      <div class="small"><span class="flag">${esc(it.code)}</span> <b>${esc(it.name)}</b> <span class="muted">· ${esc(it.cust)}${it.addr ? ' · ' + esc(it.addr) : ''}</span>${dupCodes.has(it.code) ? ' <span class="flag amber">same code twice in Nektar</span>' : ''}</div>
      <select data-ji="${i}" style="margin-top:4px"><option value="">— Don’t add —</option>${opts.map(s => `<option value="${esc(s.id)}" ${s.id === it.id ? 'selected' : ''}>${esc(s.name)}${addrList(s.addresses)[0] ? ' · ' + esc(addrList(s.addresses)[0]) : ''}${s.jobCode ? ' (' + esc(s.jobCode) + ')' : ''}</option>`).join('')}</select>
      <div class="small" style="margin-top:2px">${it.already ? '<span class="flag green">Already has this code</span>' : it.id ? (it.sure ? '<span class="flag green">Matched</span>' : '<span class="flag amber">Best guess: please check</span>') : '<span class="flag red">No match: pick the site</span>'}</div></div>`).join('')}
    <div class="err" id="jiErr"></div>`;
  dialog(`Job codes from Nektar (${items.length})`, body, [{ label: 'Cancel' }, { label: 'Save job codes', cls: 'primary', run: async d => {
    const pick = $$('[data-ji]', d).filter(sel => sel.value).map(sel => ({ it: items[+sel.dataset.ji], id: sel.value }));
    const left = items.filter(it => !pick.some(x => x.it === it));
    const bySite = {}; for (const x of pick) { const l = bySite[x.id] = bySite[x.id] || []; if (!l.includes(x.it.code)) l.push(x.it.code); }
    // A site no longer picked for its old code keeps it; a site picked here gets exactly the codes picked for it.
    const ops = Object.entries(bySite).map(([id, codes]) => ({ op: 'update', path: 'sites/' + id, data: { jobCode: codes.sort().join(', ') } }));
    try {
      for (let i = 0; i < ops.length; i += 400) await backend.batch(ops.slice(i, i + 400));
      const sitesNoCode = Object.values(S.sites).filter(s => !bySite[s.id] && !s.jobCode);
      const names = left.map(it => `${it.code} · ${it.name}${it.addr ? ' · ' + it.addr : ''}`);
      dialog('Job codes saved', `<p><b>${ops.length}</b> site${ops.length === 1 ? '' : 's'} now ${ops.length === 1 ? 'has its' : 'have their'} job code.</p>
        ${left.length ? `<p style="margin-bottom:4px"><b>${left.length} Nektar job${left.length === 1 ? '' : 's'} not added</b> <span class="small muted">(no site picked: not in this app yet, or the name and address didn’t match)</span></p><ol class="small">${names.map(n => `<li>${esc(n)}</li>`).join('')}</ol>` : ''}
        ${sitesNoCode.length ? `<p style="margin-bottom:4px"><b>${sitesNoCode.length} site${sitesNoCode.length === 1 ? '' : 's'} in the app with no job code</b></p><ol class="small">${sitesNoCode.map(s => `<li>${esc(s.name)} <span class="muted">${esc(addrList(s.addresses)[0] || '')}</span></li>`).join('')}</ol>` : ''}`,
        [...(left.length || sitesNoCode.length ? [{ label: 'Save lists for Excel', run: () => csvSave('Job codes to check', [['Nektar job not added', 'App site with no job code'], ...Array.from({ length: Math.max(left.length, sitesNoCode.length) }, (_, i) => [names[i] || '', sitesNoCode[i] ? sitesNoCode[i].name + ' · ' + (addrList(sitesNoCode[i].addresses)[0] || '') : ''])]) }] : []), { label: 'Done', cls: 'primary' }]);
    } catch (e) { $('#jiErr').textContent = errText(e); }
  } }]);
}
// Sites with no job code yet: the ones on a route first, then on-call, then the rest.
function noCodeList() {
  const onRoute = new Set(S.routes.filter(r => !r.archived && !r.temp).flatMap(r => (r.stops || []).map(x => x.siteId)));
  const rank = s => onRoute.has(s.id) ? 0 : s.onCall ? 1 : 2;
  const l = Object.values(S.sites).filter(s => !s.jobCode).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  dialog(`Sites with no job code (${l.length})`, l.length ? `<p class="small muted">Sites on a route are listed first. Tap Open, then Edit site, to type the code (e.g. RIV-0009).</p>
    ${l.map(s => `<div class="row" style="justify-content:space-between;border-bottom:1px solid var(--line);padding:5px 0"><span class="small"><b>${esc(s.name)}</b> <span class="muted">${esc(s.owner || '')}${s.owner ? ' · ' : ''}${esc(addrList(s.addresses)[0] || '')}</span>${onRoute.has(s.id) ? '' : s.onCall ? ' <span class="flag green">On call</span>' : ' <span class="flag">not on a route</span>'}</span><button class="btn sm" type="button" data-nc="${esc(s.id)}">Open</button></div>`).join('')}` : '<p>Every site has a job code.</p>',
    [...(l.length ? [{ label: 'Save list for Excel', run: () => csvSave('Sites with no job code', [['Site', 'Client', 'Address', 'On a route', 'On call'], ...l.map(s => [s.name, s.owner || '', addrList(s.addresses).join(' / '), onRoute.has(s.id) ? 'Yes' : 'No', s.onCall ? 'Yes' : 'No'])]) }] : []), { label: 'Close', cls: 'primary' }]);
  $$('[data-nc]').forEach(b => b.onclick = () => siteDetail(b.dataset.nc));
}
/* ---------- Possible duplicate sites ----------
   Sites that share a job code, an address, a name, or map pins within 30 m. Some are on purpose (two customers or contracts at one
   address): "separate on purpose" saves that on the sites (dupOkWith) so the group stops showing, unless a new site joins it. */
const DUP_M = 30;
const normAddr = a => normWords(String(a || '').toLowerCase().replace(/\b(calgary|alberta|ab|canada|rocky view county|wheatland county)\b/g, ' ').replace(/\b[a-z]\d[a-z]\s?\d[a-z]\d\b/g, ' ')).join(' ');
function findDupes() {
  const sites = Object.values(S.sites), why = {}, parent = {};
  const root = x => parent[x] === x ? x : (parent[x] = root(parent[x]));
  sites.forEach(x => { parent[x.id] = x.id; });
  const okPair = (a, b) => (a.dupOkWith || []).includes(b.id) || (b.dupOkWith || []).includes(a.id);
  const link = (a, b, reason) => { if (a.id === b.id || okPair(a, b)) return; parent[root(a.id)] = root(b.id); const k = [a.id, b.id].sort().join('|'); (why[k] = why[k] || new Set()).add(reason); };
  const bucket = (keyFn, reason) => { const m = {}; for (const x of sites) for (const k of keyFn(x)) if (k) (m[k] = m[k] || []).push(x); for (const l of Object.values(m)) for (let i = 1; i < l.length; i++) for (let j = 0; j < i; j++) link(l[i], l[j], reason); };
  bucket(x => String(x.jobCode || '').toUpperCase().split(/[,\s]+/).filter(Boolean), 'Same job code');
  bucket(x => addrList(x.addresses).map(normAddr).filter(a => a.length > 4), 'Same address');
  bucket(x => [normWords(x.name).join(' ')], 'Same name');
  for (let i = 1; i < sites.length; i++) for (let j = 0; j < i; j++) { const d = metres(sites[i], sites[j]); if (d != null && d <= DUP_M) link(sites[i], sites[j], `Pins ${d} m apart`); }
  const groups = {};
  for (const x of sites) { const r = root(x.id); (groups[r] = groups[r] || []).push(x); }
  return Object.values(groups).filter(g => g.length > 1).map(g => {
    const reasons = new Set(); for (let i = 1; i < g.length; i++) for (let j = 0; j < i; j++) for (const r of why[[g[i].id, g[j].id].sort().join('|')] || []) reasons.add(r);
    return { sites: g.sort((a, b) => a.name.localeCompare(b.name)), reasons: [...reasons] };
  }).sort((a, b) => a.sites[0].name.localeCompare(b.sites[0].name));
}
/* ---------- Map pin check ----------
   Calgary addresses follow the street grid: on "7121 107 Ave SE" the 7121 means near 71 St, and on "11004 48 St SE" the 11004
   means near 110 Ave. We fit that grid to your own pins, then flag pins that sit far from where their address says they should be.
   Addresses on named roads (Fairmount Dr, Macleod Tr…) and outside Calgary can't be checked this way. */
const NOT_CALGARY = /cochrane|strathmore|airdrie|chestermere|okotoks|bearspaw|rocky ?view|high river|langdon|balzac|springbank|de winton/i;
function gridOf(s) {
  if (NOT_CALGARY.test((s.addresses || []).join(' ') + ' ' + (s.name || ''))) return null;
  for (const a of addrList(s.addresses)) {
    const m = a.match(/\b(\d{2,5})(?:\s*[-–&\/]\s*\d{2,5})*\s*[-–]?\s*\b(\d{1,3})(?:st|nd|rd|th)?\s+(street|st|avenue|ave|av)\b\.?,?\s*(NE|NW|SE|SW)\b/i);
    if (!m) continue;
    const blk = Math.floor(+m[1] / 100), n = +m[2], q = m[4].toUpperCase(), isSt = /^st/i.test(m[3]);
    const st = isSt ? n : blk, av = isSt ? blk : n;
    return { x: q[1] === 'E' ? st : -st, y: q[0] === 'N' ? av : -av, st, av, q, isSt };
  }
  return null;
}
const KM_LON = 70.06, KM_LAT = 111.2;                     // km per degree at Calgary
function fitGrid(pts) {                                     // pts: [{x, y, lat, lon}] -> {a, b, c, d}
  let g = { a: -114.0626, b: 0.00222, c: 51.0478, d: 0.00093 };
  const off = (p, g) => Math.hypot((g.a + g.b * p.x - p.lon) * KM_LON, (g.c + g.d * p.y - p.lat) * KM_LAT);
  const lsq = (xs, ys) => { const n = xs.length, mx = xs.reduce((t, v) => t + v, 0) / n, my = ys.reduce((t, v) => t + v, 0) / n;
    let sxy = 0, sxx = 0; xs.forEach((v, i) => { sxy += (v - mx) * (ys[i] - my); sxx += (v - mx) ** 2; }); const k = sxx ? sxy / sxx : 0; return [my - k * mx, k]; };
  for (const lim of [3, 1.5, 1]) {
    const use = pts.filter(p => off(p, g) <= lim);
    if (use.length < 8) break;
    const xs = new Set(use.map(p => p.x)), ys = new Set(use.map(p => p.y));
    const [a, b] = xs.size >= 4 ? lsq(use.map(p => p.x), use.map(p => p.lon)) : [g.a, g.b];
    const [c, d] = ys.size >= 4 ? lsq(use.map(p => p.y), use.map(p => p.lat)) : [g.c, g.d];
    if (b > 0.0015 && b < 0.003 && d > 0.0006 && d < 0.0013) g = { a, b, c, d };
  }
  return g;
}
const PIN_OFF_KM = 1;
function pinProblems() {
  const all = Object.values(S.sites).filter(s => hasPin(s));
  const pts = all.map(s => ({ s, g: gridOf(s) })).filter(p => p.g).map(p => ({ ...p, x: p.g.x, y: p.g.y, lat: p.s.lat, lon: p.s.lon }));
  const g = fitGrid(pts), out = [];
  // The grid isn't evenly spaced (blocks get longer south of Glenmore), so each axis is predicted from the pins of other sites
  // on nearby streets/avenues (middle value, so one bad pin can't throw it off), falling back to the city-wide fit.
  const anchors = [{ x: 0, y: -9, lat: 51.0447, lon: -114.0626 }, { x: 0, y: -17, lat: 51.0379, lon: -114.0626 }, { x: 1, y: -46, lat: YARD.lat, lon: YARD.lon }];
  const near = (p, key, val, slope, fb) => {
    const v = [...pts, ...anchors].filter(q => q !== p && q.s !== p.s && Math.abs(q[key] - p[key]) <= 25).sort((a, b) => Math.abs(a[key] - p[key]) - Math.abs(b[key] - p[key])).slice(0, 7)
      .map(q => q[val] + slope * (p[key] - q[key])).sort((a, b) => a - b);
    return v.length >= 3 ? v[Math.floor(v.length / 2)] : fb;
  };
  for (const p of pts) {
    if (p.s.pinOkAt === `${p.s.lat},${p.s.lon}`) continue;
    const want = { lat: near(p, 'y', 'lat', g.d, g.c + g.d * p.y), lon: near(p, 'x', 'lon', g.b, g.a + g.b * p.x) };
    const ex = (p.s.lon - want.lon) * KM_LON, ny = (p.s.lat - want.lat) * KM_LAT, km = Math.hypot(ex, ny);
    if (km < PIN_OFF_KM) continue;
    const dir = [Math.abs(ny) >= 0.6 ? (ny > 0 ? 'north' : 'south') : '', Math.abs(ex) >= 0.6 ? (ex > 0 ? 'east' : 'west') : ''].join('-').replace(/^-|-$/g, '');
    out.push({ s: p.s, km, dir, want, near: `${p.g.st} St & ${p.g.av} Ave ${p.g.q}` });
  }
  const unchecked = Object.values(S.sites).filter(s => hasPin(s) && !gridOf(s)).length;
  return { list: out.sort((a, b) => b.km - a.km), checked: pts.length, unchecked };
}
const addrMapLink = s => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((addrList(s.addresses)[0] || s.name) + ', Calgary, AB')}`;
function pinCheckList() {
  const r = pinProblems();
  const d = dialog(`Map pins that look wrong (${r.list.length})`, `<p class="small muted" style="margin-top:0">Checked ${r.checked} pins against the Calgary street grid in their address
      (e.g. 7121 107 Ave SE should be near 71 St SE). ${r.unchecked ? `${r.unchecked} pins on named roads or outside Calgary can’t be checked this way.` : ''}
      To fix one: tap <b>Google Maps</b>, right-click (or press and hold) the right building, tap the numbers at the top to copy them, paste them in the box, and tap <b>Save pin</b>.</p>
    ${r.list.map((x, i) => `<div class="card" style="padding:8px 10px;margin:8px 0"><b>${esc(x.s.name)}</b>${x.s.jobCode ? ` <span class="flag">${esc(x.s.jobCode)}</span>` : ''}
        <div class="small muted">${esc(addrList(x.s.addresses).join(' / '))}</div>
        <div class="small"><span class="flag ${x.km > 3 ? 'red' : 'amber'}">${kmTxt(x.km)} off</span> The pin is ${x.dir ? 'about ' + kmTxt(x.km) + ' ' + x.dir + ' of' : 'away from'} where the address should be (near ${esc(x.near)}).
          ${x.s.pinExact === false ? 'It was estimated from the address.' : ''}</div>
        <div class="row" style="margin-top:6px;gap:6px"><a class="btn sm" href="${addrMapLink(x.s)}" target="_blank" rel="noopener">Google Maps ↗</a>
          <input data-pcin="${i}" placeholder="Paste the numbers, e.g. 50.9661, -113.9601" style="flex:1 1 200px">
          <button class="btn sm primary" type="button" data-pcsave="${i}">Save pin</button>
          <button class="btn sm" type="button" data-pcok="${i}">Pin is right</button></div></div>`).join('') || '<p>✓ No pins look out of place.</p>'}`,
    [...(r.list.length ? [{ label: 'Save list for Excel', run: () => csvSave('Map pins to check', [['Site', 'Job code', 'Address', 'Km off', 'Direction', 'Should be near', 'Current pin'], ...r.list.map(x => [x.s.name, x.s.jobCode || '', addrList(x.s.addresses).join(' / '), x.km.toFixed(1), x.dir, x.near, `${x.s.lat}, ${x.s.lon}`])]) }] : []), { label: 'Close', cls: 'primary' }]);
  $$('[data-pcsave]', d).forEach(b => b.onclick = async () => {
    const x = r.list[+b.dataset.pcsave], ll = parseLatLon($(`[data-pcin="${b.dataset.pcsave}"]`, d).value);
    if (!ll) return toast('Couldn’t read that. In Google Maps, right-click the spot and copy the numbers at the top.', 'bad');
    try { await backend.update('sites/' + x.s.id, { lat: ll.lat, lon: ll.lon, q: null, pinExact: true }); toast('Pin saved: ' + x.s.name); setTimeout(pinCheckList, 300); } catch (e) { toast(errText(e), 'bad'); }
  });
  $$('[data-pcok]', d).forEach(b => b.onclick = async () => {
    const x = r.list[+b.dataset.pcok];
    try { await backend.update('sites/' + x.s.id, { pinOkAt: `${x.s.lat},${x.s.lon}` }); toast('Marked as right'); setTimeout(pinCheckList, 300); } catch (e) { toast(errText(e), 'bad'); }
  });
}
function dupList() {
  const gs = findDupes();
  const row = x => `<div class="row" style="justify-content:space-between;padding:4px 0"><span class="small"><b>${esc(x.name)}</b>${x.jobCode ? ` <span class="flag">${esc(x.jobCode)}</span>` : ''} <span class="muted">${esc(x.owner || '')}${x.owner ? ' · ' : ''}${esc(addrList(x.addresses).join(' / '))}</span>
      <br><span class="muted">${routesOfSite(x.id).map(r => esc(r.label)).join(', ') || 'Not on a route'}${x.mapAt ? ' · has a map' : ''}${x.onCall ? ' · on call' : ''}</span></span><button class="btn sm" type="button" data-dpo="${esc(x.id)}">Open</button></div>`;
  dialog(`Possible duplicate sites (${gs.length})`, gs.length ? `<p class="small muted">Each group shares a job code, an address, a name, or map pins within ${DUP_M} m. If they’re really one site, keep one: move its routes and map to the one you keep, then delete the other (deleting a site also deletes its visit history, so keep the one with the history).
      If they’re separate on purpose (two customers or contracts at one address), tap <b>Separate on purpose</b> and the group won’t show again.</p>
    ${gs.map((g, i) => `<div class="card" style="padding:8px 10px;margin:8px 0">${g.reasons.map(r => `<span class="flag ${/job code|name/i.test(r) ? 'red' : 'amber'}">${esc(r)}</span>`).join(' ')}
      ${g.sites.map(row).join('<div style="border-top:1px solid var(--line)"></div>')}
      <p style="margin:6px 0 0"><button class="btn sm" type="button" data-dpok="${i}">✓ Separate on purpose</button></p></div>`).join('')}` : '<p>No possible duplicates found.</p>',
    [...(gs.length ? [{ label: 'Save list for Excel', run: () => csvSave('Possible duplicate sites', [['Group', 'Why', 'Site', 'Job code', 'Client', 'Address', 'Routes'], ...gs.flatMap((g, i) => g.sites.map(x => [i + 1, g.reasons.join('; '), x.name, x.jobCode || '', x.owner || '', addrList(x.addresses).join(' / '), routesOfSite(x.id).map(r => r.label).join(', ')]))]) }] : []), { label: 'Close', cls: 'primary' }]);
  $$('[data-dpo]').forEach(b => b.onclick = () => siteDetail(b.dataset.dpo));
  $$('[data-dpok]').forEach(b => b.onclick = async () => {
    const g = gs[+b.dataset.dpok], ids = g.sites.map(x => x.id);
    try { await backend.batch(g.sites.map(x => ({ op: 'update', path: 'sites/' + x.id, data: { dupOkWith: [...new Set([...(x.dupOkWith || []), ...ids.filter(id => id !== x.id)])] } }))); toast('Marked as separate sites'); setTimeout(dupList, 300); }
    catch (e) { toast(errText(e), 'bad'); }
  });
}
function jobCodesCard() {
  const n = Object.values(S.sites).filter(s => s.jobCode).length;
  return `<div class="card"><h2>Job codes</h2><p class="small muted">${n} of ${Object.keys(S.sites).length} sites have a job code (<button class="link" type="button" id="jcNone">see which sites don’t</button>). The code shows on the crew’s stop, the field ticket and in reports.
    Load the assets list exported from Nektar (.csv); you check the matches before anything is saved. You can also type a code on any site with Edit site.</p>
    <input type="file" id="jcImp" accept=".csv,text/csv"></div>
  <div class="card"><h2>Possible duplicate sites</h2><p class="small muted">Finds sites that share a job code, an address, a name, or map pins within ${DUP_M} m. Some are fine (two customers or contracts at one address); you can mark those as separate on purpose.</p>
    <button class="btn" type="button" id="dupGo">Check for duplicates</button></div>
  <div class="card"><h2>Map pins that look wrong</h2><p class="small muted">Checks each pin against the Calgary street grid in its address, so a site pinned on the wrong side of Stoney Trail shows up. Fix them right from the list.</p>
    <button class="btn" type="button" id="pinGo">Check map pins</button></div>`;
}

/* ---------- Field tickets: one page per site per visit, as proof of service (insurance, customers, with invoices) ----------
   Company name, address and logo come from Import & backup → Company details (settings/company). */
const SVC_LONG = { landscape: 'Landscape maintenance', construction: 'Construction', touch: 'Site check & touch-up', plow: 'Snow plowing', drivelanes: 'Snow plowing (drive lanes)', sidewalk: 'Sidewalk snow clearing', sanding: 'Sanding / ice control', checks: 'Site inspection', melt: 'Ice melt application', other: 'Other work' };
const svcLines = (r, ms) => !r ? [] : r.plan === 'drivelanes' ? [SVC_LONG.drivelanes] : r.plan === 'checks' ? [SVC_LONG.checks] : r.plan === 'heavy' ? ['Heavy snow site check'] : r.plan === 'day' ? dayKinds(ms).map(k => SVC_LONG[k])
  : r.plan === 'quick' ? (qjSvcs(r).length ? qjSvcs(r).map(k => SVC_LONG[k] || k) : ['Snow & ice service']) : [SVC_LONG[r.plan] || PLANS[r.plan] && PLANS[r.plan].label || 'Snow & ice service'];
/* One ticket per site per day. Ticket number: FT-date-site code, e.g. FT-261129-K7Q2 = field ticket, Nov 29 2026, that site.
   The site code is made from the site’s ID, so the same site always gets the same code, and the number is the same every time it’s printed. */
const siteCode = id => { let h = 7; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h.toString(36).toUpperCase().padStart(4, '0').slice(-4); };
const ymd = ms => { const d = new Date(ms); return `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; };
// With a job code: FT-261129-RIV-0009 (date + the site's Nektar job code). Without one: a code made from the site.
const ticketNo = v => { const jc = String((S.sites[v.siteId] || {}).jobCode || '').split(/[,\s]+/).filter(Boolean)[0]; return `FT-${ymd(v.startMs)}-${jc || siteCode(v.siteId)}`; };
const CO_DEFAULT = { name: 'Heninger Landscaping', address: '4605 1st Street SE, Calgary, AB', phone: '403-453-1466', email: 'admin@heningerlandscaping.com' };
const LOGO_URL = () => new URL('logo.png', location.href).href;
// Logo on the left, company name and contact lines on the right (field tickets and timesheets).
function coHeaderHTML() {
  const c = S.company || {}, logo = c.logo || LOGO_URL(), contact = [c.address || CO_DEFAULT.address, c.phone || CO_DEFAULT.phone, c.email || CO_DEFAULT.email, c.web].filter(Boolean);
  return `<header><div class="logo"><img src="${esc(logo)}" alt=""></div><div class="co"><b>${esc(c.name || CO_DEFAULT.name)}</b>${contact.map(x => `<div>${esc(x)}</div>`).join('')}</div></header>`;
}
// Was this field changed by the office? Visits edited before `orig` was kept count as changed times.
// Tickets entered by the office (manual / missed visits) print exactly like the crew's: no “adjusted” marks.
const tkCh = (v, k) => { if (!v.editedBy || v.manual) return false; if (!v.orig) return k !== 'melt'; return k === 'melt' ? meltBags(v.orig.melt) !== meltBags(v.melt) : (v.orig[k] || null) !== (v[k] || null); };
const TK_CSS = `
      @page { size: letter portrait; margin: 0.5in }
      body { font: 12px/1.35 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #111; margin: 0; background: #e9edf1 }
      .bar { position: sticky; top: 0; background: #1f2a36; color: #fff; padding: 10px 16px; display: flex; gap: 12px; align-items: center; z-index: 2 }
      .bar button { font: inherit; font-size: 14px; padding: 7px 14px; border-radius: 8px; border: 0; cursor: pointer } .bar .p { background: #2f6b2a; color: #fff; font-weight: 700 }
      .tk { background: #fff; width: 8.5in; min-height: 11in; margin: 16px auto; padding: 0.5in; box-sizing: border-box; page-break-after: always; break-after: page; border: 1px solid #c9d1d9; display: flex; flex-direction: column }
      .tk footer { margin-top: auto; padding-top: 6px }
      body.two .tk { min-height: 5.5in; padding: 0.3in 0.5in; font-size: 10.5px } body.two .tk:nth-of-type(odd) { page-break-after: auto; break-after: auto; margin-bottom: 0.3in }
      header { display: flex; justify-content: space-between; gap: 16px; align-items: center; border-bottom: 3px solid #2f5a1f; padding-bottom: 8px }
      .logo img { height: 100px; max-width: 2.4in; display: block } body.two .logo img { height: 72px }
      .co { text-align: right; height: 100px; display: flex; flex-direction: column; justify-content: flex-end; font-size: 13px; line-height: 1.35 } .co b { font-size: 19px; line-height: 1.3; color: #2f5a1f }
      body.two .co { height: 72px; font-size: 11px } body.two .co b { font-size: 16px }
      .ttl { display: flex; justify-content: space-between; align-items: flex-end; margin: 10px 0 8px } .ttl h1 { font-size: 18px; margin: 0; text-transform: uppercase; letter-spacing: .04em; color: #2f5a1f } .ttl div { text-align: right }
      body.two .ttl h1 { font-size: 14px }
      h2 { font-size: 10px; text-transform: uppercase; letter-spacing: .06em; color: #4a5866; margin: 12px 0 4px }
      table { border-collapse: collapse; width: 100% }
      .site th { text-align: left; vertical-align: top; color: #4a5866; font-weight: 600; width: 12%; padding: 4px 6px 4px 0 } .site td { vertical-align: top; padding: 4px 10px 4px 0; width: 38% }
      .site { border-top: 1px solid #c9d1d9; border-bottom: 1px solid #c9d1d9 }
      .svc th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: .04em; color: #4a5866; border-bottom: 1.5px solid #2f5a1f; padding: 4px 6px 4px 0 }
      .svc td { vertical-align: top; padding: 6px 6px 6px 0; border-bottom: 1px solid #dde3e8 } .svc tr { break-inside: avoid; page-break-inside: avoid }
      .m { color: #5b6773; font-size: 10px; margin-top: 2px }
      .fl { margin: 4px 0 8px; break-inside: avoid } .sgg { display: flex; flex-wrap: wrap; gap: 4px 18px; margin-top: 4px } .sgg figure { margin: 0 } .sgg img { height: .42in; max-width: 1.8in; object-fit: contain; display: block; border-bottom: 1px solid #8a96a3 } .sgg figcaption { font-size: 9.5px; color: #4a5866 } .flt th { text-align: left; font-size: 9.5px; text-transform: uppercase; color: #4a5866; border-bottom: 1px solid #2f5a1f; padding: 3px 6px 3px 0 } .flt td { padding: 3px 6px 3px 0; border-bottom: 1px solid #e5e9ed; font-size: 10.5px }
      .phg { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px } .phg figure { margin: 0; break-inside: avoid } .phg img { width: 100%; height: 2.6in; object-fit: contain; background: #f2f4f6; border: 1px solid #c9d1d9; display: block }
      .phg figcaption { font-size: 10px; color: #4a5866; margin-top: 2px } body.two .phg { grid-template-columns: repeat(4, 1fr) } body.two .phg img { height: 1.1in } #phNote { font-size: 13px; opacity: .85 }
      footer { margin-top: 12px; border-top: 1px solid #c9d1d9; padding-top: 6px }
      .flnote { margin: 6px 0 0; font-size: 11px; color: #2f5a1f; font-weight: 600 }
      .tasks { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; margin: 10px 0 2px } .tasks .lb { font-size: 10px; text-transform: uppercase; letter-spacing: .06em; color: #4a5866; font-weight: 700; margin-right: 4px } .pill { border: 1.5px solid #2f5a1f; border-radius: 999px; padding: 2px 10px; font-weight: 600 }
      .gen { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px } .gen div { border: 1px solid #c9d1d9; padding: 6px 8px } .gen span { display: block; font-size: 10px; color: #4a5866 } .gen b { font-size: 13px }
      .bar select { font: inherit; font-size: 14px; padding: 6px 8px; border-radius: 8px }
      body.m-client .cst, body.m-client .flpage, body.m-client .flhasec,
      body.m-tickets .flpage, body.m-tickets .flhasec, body.m-separate .flhasec, body.m-combined .flpage, body.m-combined .flnote { display: none }
      body.m-flha .tk:not(.flpage) { display: none } body.nophotos .pho { display: none }
      @media print { body { background: #fff } .bar { display: none } .tk { margin: 0; border: 0; width: auto; min-height: 10in; padding: 0 } body.two .tk { min-height: 4.75in; padding: 0 } body.two .tk:nth-of-type(odd) { margin-bottom: 0.5in } }
      body.three .tk { min-height: 0; height: 3.45in; overflow: hidden; padding: 0.2in 0.5in; font-size: 9.5px; page-break-after: auto; break-after: auto; margin-bottom: 0; border-bottom: 1px dashed #9aa5ae }
      body.three .tk:nth-of-type(3n) { page-break-after: always; break-after: page; border-bottom: 0 } body.three .logo img { height: 46px } body.three .co { height: 46px; font-size: 9px } body.three .co b { font-size: 12px }
      body.three .ttl { margin: 4px 0 3px } body.three .ttl h1 { font-size: 12px } body.three h2 { margin: 5px 0 2px; font-size: 9px } body.three .site th, body.three .site td, body.three .svc td { padding-top: 2px; padding-bottom: 2px } body.three .m { font-size: 8.5px }
      body.three .clamp { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden }
      .nkt { display: inline-block; padding: 0 6px; border: 1.5px solid #b5651d; border-radius: 8px; color: #8a4a10; font-size: 9px; font-weight: 700; letter-spacing: .03em; vertical-align: 1px }
      @media print { body.three .tk { height: 3.3in; min-height: 0; padding: 0.06in 0 } }`;
// Field tickets made elsewhere (Nektar daily logs) printed in this same window and style. lay: one | two | three per page.
function tkPrint(title, sections, n, lay = 'one') {
  const w = docWin(); if (!w) return toast('Allow pop-ups for this page to print', 'bad');
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${TK_CSS}</style></head><body class="${lay === 'one' ? '' : lay}"><div class="bar"><b>${n} field ticket${n === 1 ? '' : 's'}</b>
    <select aria-label="Layout" onchange="document.body.classList.remove('two','three'); if (this.value !== 'one') document.body.classList.add(this.value); try { localStorage.setItem('hl-nk-lay', this.value) } catch (e) {}">${[['one', 'One per page'], ['two', 'Two per page'], ['three', 'Three per page']].map(([k, l]) => `<option value="${k}" ${lay === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <button class="p" onclick="print()">Print / Save as PDF</button></div>${sections}</body></html>`);
  w.document.close();
}
function ticketHTML(vs) {
  const v0 = vs[0], site = S.sites[v0.siteId] || { name: v0.siteName || v0.siteId || '' }, c = S.company || {}, logo = c.logo || LOGO_URL();
  const contact = [c.address || CO_DEFAULT.address, c.phone || CO_DEFAULT.phone, c.email || CO_DEFAULT.email, c.web].filter(Boolean);
  const edited = vs.some(v => v.editedBy), fnos = flhaNos(vs, ticketNo(v0));
  return `<section class="tk">
    ${coHeaderHTML()}
    <div class="ttl"><h1>Field ticket</h1><div><b>${esc(ticketNo(v0))}</b><br>${esc(new Date(v0.startMs).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }))}</div></div>
    <table class="site"><tr><th>Site</th><td><b>${esc(site.name)}</b></td><th>Client</th><td>${esc(site.owner || '')}</td></tr>
      <tr><th>Address</th><td>${addrList(site.addresses).map(esc).join('<br>')}</td><th>Bill to</th><td>${esc(site.billTo || site.owner || '')}</td></tr>
      ${site.jobCode ? `<tr><th>Job code</th><td><b>${esc(site.jobCode)}</b></td><th></th><td></td></tr>` : ''}</table>
    <h2>Services</h2>
    <table class="svc"><thead><tr><th style="width:27%">Service</th><th class="cst" style="width:12%">Start</th><th style="width:12%">Complete</th><th style="width:26%">Crew</th><th>Weather at start</th></tr></thead><tbody>
      ${vs.map(v => { const ev = evById(v.eventId), r = rFor(routeById(v.routeId), v.siteId), trig = ev && r ? trigOf(ev, r.id) : '';
        return `<tr><td><b>${(ev && ev.touch ? [SVC_LONG.touch] : r ? svcLines(r, v.startMs) : (v.svc ? v.svc.split(' + ') : ['Snow & ice service'])).map(esc).join('<br>')}</b>${r && BILL_NOTE[billOf(r, v.siteId)] ? `<div class="m">${esc(BILL_NOTE[billOf(r, v.siteId)])}</div>` : ''}${trig || (ev && ev.snowCm != null) ? `<div class="m">${[trig ? 'Trigger: ' + esc(trig) : '', ev && ev.snowCm != null ? esc(ev.snowCm + ' cm snowfall') : ''].filter(Boolean).join(' · ')}</div>` : ''}${meltText(v) ? `<div class="m">Ice melt applied: ${esc(meltText(v))}${tkCh(v, 'melt') ? '*' : ''}</div>` : ''}${v.tkNote ? `<div class="m">Note: ${esc(v.tkNote)}</div>` : ''}${flhaOk(v.flha) || v.nfMs ? '<div class="m">Hazard assessment (FLHA) done</div>' : ''}</td>
          <td class="cst">${esc(t12(v.startMs))}${tkCh(v, 'startMs') ? '*' : ''}${pausedMs(v) ? `<div class="m">Paused ${esc(pauseTxt(v))}</div>` : ''}</td><td>${v.endMs ? esc(day(v.endMs) === day(v.startMs) ? t12(v.endMs) : dayTime(v.endMs)) + (tkCh(v, 'endMs') ? '*' : '') : ''}</td>
          <td>${(v.crew || [v.startBy]).map(id => esc(pname(id))).join('<br>')}</td><td>${v.weather ? esc(wxText(v.weather)) : ''}</td></tr>${rsMins(v) ? `
          <tr><td><b>Roof slide cleanup</b><div class="m">Snow that slid off the roof · billed hourly, extra to the contract</div></td><td class="cst"></td><td><b>${esc(rsHrs(rsMins(v)))}</b></td><td>${(v.crew || [v.startBy]).map(id => esc(pname(id))).join('<br>')}</td><td></td></tr>` : ''}`; }).join('')}
    </tbody></table>
    ${vs.some(v => tkCh(v, 'startMs') || tkCh(v, 'endMs') || tkCh(v, 'melt')) ? '<p class="m">* Adjusted by the office.</p>' : ''}
    ${vs.some(v => flhaOk(v.flha)) ? `<div class="flnote">✓ A field level hazard assessment (FLHA) was completed and signed by the crew at ${vs.length > 1 ? 'each visit' : 'this visit'}.</div>
      <div class="flhasec"><h2>Hazard assessment (FLHA)</h2>${vs.map(v => flhaTicketHTML(v, fnos[v.id])).join('')}</div>` : ''}
    <div class="pho" data-vids="${vs.map(v => esc(v.id)).join(',')}"></div>
    ${c.footer ? `<footer><div>${esc(c.footer)}</div></footer>` : ''}</section>` + vs.filter(v => flhaOk(v.flha)).map(v => flhaPageHTML(v, ticketNo(v0), fnos[v.id])).join('');
}
// Opens tickets in a new tab, ready to print or save as PDF. src: visits (or a promise of them); every site-and-day they touch gets
// one ticket listing ALL completed services at that site that day (site checks left out).
// "What do you want to print?" before opening the tickets window (the window can still switch).
const TK_MODES = [['tickets', 'Field tickets', 'For clients and invoices. Says an FLHA was done, without the details.'], ['client', 'Client copy (no start times)', 'Field tickets for clients without the Start column: shows when each service was completed.'], ['flha', 'FLHAs', 'Safety records: one page per site visit, with hazards and signatures.'],
  ['combined', 'Both, on one page', 'The field ticket with the FLHA on it, for insurance claims or disputes.'], ['separate', 'Both, separate pages', 'Each field ticket followed by its FLHA page.']];
function printChooser(src, title, mode, opts) {
  let m = mode || lsGet('dr-tk-mode', 'tickets'); if (!TK_MODES.some(x => x[0] === m)) m = 'tickets';
  const photos = lsGet('dr-tk-photos', true) !== false;
  const d = dialog('What do you want to print?', `${TK_MODES.map(([k, l, h]) => `<label class="pick" style="display:flex;gap:10px;align-items:flex-start;border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:8px 0;cursor:pointer">
      <input type="radio" name="tkm" value="${k}" ${m === k ? 'checked' : ''} style="width:auto;margin-top:3px"><span><b>${l}</b><br><span class="small muted">${h}</span></span></label>`).join('')}
    <label style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" id="tkPho" ${photos ? 'checked' : ''} style="width:auto"> Include photos <span class="small muted">(untick for field tickets without photos)</span></label>`,
    [{ label: 'Cancel' }, { label: 'Open for printing', cls: 'primary', run: dd => {
      const pick = (dd.querySelector('input[name=tkm]:checked') || {}).value || 'tickets';
      lsSet('dr-tk-mode', pick); lsSet('dr-tk-photos', !!dd.querySelector('#tkPho').checked); dd.close();
      openTickets(src, (title || '').replace(/^Field tickets/, TK_MODES.find(x => x[0] === pick)[1]), opts);
    } }]);
  return d;
}
// opts.only: print just these visits (a report for one person): no other crews' work at the same site that day.
async function openTickets(src, title, opts = {}) {
  const w = docWin(); if (!w) { toast('Allow pop-ups for this page to open the tickets', 'bad'); return; }
  w.document.write('<p style="font:16px system-ui;padding:20px">Making field tickets…</p>');
  try {
    const want = (await src).filter(v => v && v.status === 'done');
    if (!want.length) { w.document.body.innerHTML = '<p style="font:16px system-ui;padding:20px">No completed visits to make tickets for.</p>'; return; }
    const key = v => v.siteId + '|' + day(v.startMs), keys = [];
    for (const v of want) if (!keys.includes(key(v))) keys.push(key(v));   // keeps the order they came in (e.g. by client in billing)
    const t0 = Math.min(...want.map(v => v.startMs)), t1 = Math.max(...want.map(v => v.startMs));
    const a = new Date(t0); a.setHours(0, 0, 0, 0); const b = new Date(t1); b.setHours(24, 0, 0, 0);
    const L = await loadVisits(a.getTime(), b.getTime()), groups = {};
    if (!opts.only) for (const v of L.inRange) if (v.status === 'done' && keys.includes(key(v)) && (routeById(v.routeId) || {}).plan !== 'checks') (groups[key(v)] = groups[key(v)] || []).push(v);
    for (const v of want) if (!groups[key(v)]) groups[key(v)] = [v]; else if (opts.only && !groups[key(v)].some(x => x.id === v.id)) groups[key(v)].push(v);   // just made, not loaded yet / only these
    const list = keys.map(k => groups[k].sort((x, y) => x.startMs - y.startMs));
    const two = lsGet('dr-tk-two', false), photos = lsGet('dr-tk-photos', true) !== false;
    let mode = lsGet('dr-tk-mode', 'tickets'); if (!TK_MODES.some(x => x[0] === mode)) mode = 'tickets';
    w.document.open();
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title || 'Field tickets')}</title><style>${TK_CSS}
    </style></head><body class="${two ? 'two' : ''} m-${mode}${photos ? '' : ' nophotos'}"><div class="bar"><b>${list.length} site visit${list.length > 1 ? 's' : ''}</b>
      <select id="mode" aria-label="What to print" onchange="document.body.className = document.body.className.replace(/\\bm-\\w+/, 'm-' + this.value); try { localStorage.setItem('${window.__TEST_COPY ? 'test:' : ''}dr-tk-mode', JSON.stringify(this.value)) } catch (e) {}">
        ${[['tickets', 'Field tickets'], ['client', 'Client copy (no start times)'], ['flha', 'FLHAs'], ['combined', 'Field ticket + FLHA on one page'], ['separate', 'Field ticket, then its FLHA page']].map(([k, l]) => `<option value="${k}" ${mode === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <label><input type="checkbox" id="pho" ${photos ? 'checked' : ''} onchange="document.body.classList.toggle('nophotos', !this.checked); try { localStorage.setItem('${window.__TEST_COPY ? 'test:' : ''}dr-tk-photos', this.checked) } catch (e) {}"> Photos</label>
      <button class="p" onclick="print()">Print / Save as PDF</button><span id="phNote">Loading photos…</span>
      <label><input type="checkbox" id="two" ${two ? 'checked' : ''} onchange="document.body.classList.toggle('two', this.checked); try { localStorage.setItem('${window.__TEST_COPY ? 'test:' : ''}dr-tk-two', this.checked) } catch (e) {}"> Two per page</label></div>
      ${list.map(g => ticketHTML(g)).join('')}</body></html>`);
    w.document.close();
    // Photos load after the tickets show, so a big batch opens quickly; wait for "Photos loaded" before printing.
    const doc = w.document, note = doc.getElementById('phNote'), byId = {}, got = {};
    list.flat().forEach(v => { byId[v.id] = v; });
    const ids = Object.keys(byId);
    try {
      for (let i = 0; i < ids.length; i += 30) {
        for (const ph of await backend.list('photos', [['visitId', 'in', ids.slice(i, i + 30)]])) got[ph.id] = ph;
        if (note) note.textContent = `Loading photos… ${Math.min(ids.length, i + 30)} of ${ids.length} visits`;
      }
      let n = 0;
      doc.querySelectorAll('.pho').forEach(el => {
        const vids = el.dataset.vids.split(','), items = [];
        for (const vid of vids) for (const [k, t] of PHOTO_SLOTS) { const ph = got[vid + '~' + k]; if (!ph || !ph.img) continue; n++;
          items.push(`<figure><img src="${ph.img}" alt="${t}"><figcaption>${t}${vids.length > 1 && byId[vid] ? ' · ' + esc(t12(byId[vid].startMs)) : ''}</figcaption></figure>`); }
        if (items.length) el.innerHTML = `<h2>Photos</h2><div class="phg">${items.join('')}</div>`;
      });
      // FLHA signatures
      const sigCache = {};
      for (const el of doc.querySelectorAll('.sgs[data-sigfrom]')) {
        const from = el.dataset.sigfrom; if (!from) continue;
        if (!(from in sigCache)) { sigCache[from] = []; let id = from;
          for (let hop = 0; id && hop < 20; hop++) { const sd = await backend.get('sigs/' + id).catch(() => null); if (!sd) break; for (const x of sd.list || []) if (!sigCache[from].some(y => y.id === x.id)) sigCache[from].push(x); id = sd.keep; } }
        const want = el.dataset.signed.split(','), got = sigCache[from].filter(x => want.includes(x.id));
        if (got.length) el.innerHTML = `<div class="sgg">${got.map(x => `<figure><img src="${x.img}" alt=""><figcaption>${esc(x.name || pname(x.id))} · ${esc(t12(x.at))}</figcaption></figure>`).join('')}</div>`;
      }
      if (note) note.textContent = n ? `✓ ${n} photo${n > 1 ? 's' : ''} loaded` : 'No photos on these visits';
    } catch (e) { if (note) note.textContent = 'Photos couldn’t load: ' + errText(e); }
  } catch (e) { w.document.body.innerHTML = '<p style="padding:20px">Couldn’t make the tickets: ' + esc(errText(e)) + '</p>'; }
}
/* Crew hours timesheets: one page per person, with the logo, their shifts, sites worked (with job codes), totals and sign-off lines. */
function openTimesheets(o) {
  const w = docWin(); if (!w) { toast('Allow pop-ups for this page to open the timesheets', 'bad'); return; }
  const fmt = ms => new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }), period = `${fmt(o.period[0])} – ${fmt(o.period[1])}`;
  const page = sh => `<section class="tk">${coHeaderHTML()}
    <div class="ttl"><h1>Crew hours</h1><div><b style="font-size:15px">${esc(sh.name)}</b><br>${esc(period)}</div></div>
    <table class="hrs"><thead><tr><th>Date</th><th>Signed on</th><th>First site</th><th>Last site done</th><th class="n">Shift hrs</th><th class="n">On site</th><th>Routes · sites worked (job codes)</th></tr></thead><tbody>
      ${sh.shifts.map(x => `<tr><td><b>${esc(x.date)}</b></td><td>${esc(x.signOn || '—')}</td><td>${esc(x.first || '—')}</td><td>${esc(x.last || '—')}</td><td class="n"><b>${esc(x.shift)}</b></td><td class="n">${esc(x.on)}</td>
        <td><div>${esc(x.routes)}</div><div class="m">${x.worked.map(esc).join(' · ') || '—'}</div>${x.check ? `<div class="chk">${esc(x.check)}</div>` : ''}</td></tr>`).join('')}
      <tr class="tot"><td colspan="4">Total · ${sh.shifts.length} shift${sh.shifts.length === 1 ? '' : 's'}</td><td class="n">${esc(sh.tot)}</td><td class="n">${esc(sh.on)}</td><td></td></tr></tbody></table>
    <p class="m" style="margin-top:8px">From the route app: a shift runs from sign-on (or the first site) to the last site completed. The drive back to the yard isn’t included, and a new shift starts after a 6-hour break.</p>
    <div class="sign"><div><span></span>Employee signature · date</div><div><span></span>Supervisor approval · date</div></div>
    <footer><div class="m">Printed ${esc(dayTime(Date.now()))}.</div></footer></section>`;
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc('Crew hours · ' + period)}</title><style>
    @page { size: letter portrait; margin: 0.5in }
    body { font: 12px/1.35 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #111; margin: 0; background: #e9edf1 }
    .bar { position: sticky; top: 0; background: #1f2a36; color: #fff; padding: 10px 16px; display: flex; gap: 12px; align-items: center; z-index: 2 }
    .bar button { font: inherit; font-size: 14px; padding: 7px 14px; border-radius: 8px; border: 0; cursor: pointer; background: #2f6b2a; color: #fff; font-weight: 700 }
    .tk { background: #fff; width: 8.5in; min-height: 11in; margin: 16px auto; padding: 0.5in; box-sizing: border-box; page-break-after: always; break-after: page; border: 1px solid #c9d1d9; display: flex; flex-direction: column }
    header { display: flex; justify-content: space-between; gap: 16px; align-items: center; border-bottom: 3px solid #2f5a1f; padding-bottom: 8px }
    .logo img { height: 100px; max-width: 2.4in; display: block }
    .co { text-align: right; height: 100px; display: flex; flex-direction: column; justify-content: flex-end; font-size: 13px; line-height: 1.35 } .co b { font-size: 19px; line-height: 1.3; color: #2f5a1f }
    .ttl { display: flex; justify-content: space-between; align-items: flex-end; margin: 10px 0 10px } .ttl h1 { font-size: 18px; margin: 0; text-transform: uppercase; letter-spacing: .04em; color: #2f5a1f } .ttl div { text-align: right }
    table.hrs { border-collapse: collapse; width: 100% } .hrs th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: .04em; color: #4a5866; border-bottom: 1.5px solid #2f5a1f; padding: 4px 6px 4px 0 }
    .hrs td { vertical-align: top; padding: 6px 6px 6px 0; border-bottom: 1px solid #dde3e8 } .hrs tr { break-inside: avoid } .hrs .n { text-align: right; white-space: nowrap }
    .hrs tr.tot td { font-weight: 800; border-top: 2px solid #2f5a1f; border-bottom: 0; padding-top: 8px; font-size: 13px }
    .m { color: #5b6773; font-size: 10px; margin-top: 2px } .chk { color: #b4232a; font-size: 10px; font-weight: 700; margin-top: 2px }
    .sign { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 36px; font-size: 11px; color: #4a5866 } .sign span { display: block; border-bottom: 1px solid #111; height: 28px; margin-bottom: 4px }
    footer { margin-top: auto; border-top: 1px solid #c9d1d9; padding-top: 6px }
    @media print { body { background: #fff } .bar { display: none } .tk { margin: 0; border: 0; width: auto; min-height: 10in; padding: 0 } }
  </style></head><body><div class="bar"><b>${o.sheets.length} timesheet${o.sheets.length === 1 ? '' : 's'}</b><button onclick="print()">Print / Save as PDF</button></div>${o.sheets.map(page).join('')}</body></html>`);
  w.document.close();
}
const ticketsFor = (siteId, from, to, title) => openTickets(loadVisits(from, to).then(L => L.inRange.filter(v => !siteId || v.siteId === siteId)), title);

/* Company details for the tickets: name, contact lines, GST number, footer note and logo (shrunk to fit, stored with the details). */
function companyCard() {
  const c = S.company || {};
  return `<div class="card"><h2>Company details for field tickets</h2><p class="small muted">Shows at the top of every field ticket, beside the logo.</p>
    <label class="f" for="coN">Company name <span class="muted small">(prints above the address)</span></label><input id="coN" value="${esc(c.name || '')}" placeholder="Heninger Landscaping">
    <label class="f" for="coA">Address</label><input id="coA" value="${esc(c.address || '')}" placeholder="${esc(CO_DEFAULT.address)}">
    <div class="two"><div><label class="f" for="coP">Phone</label><input id="coP" value="${esc(c.phone || '')}" placeholder="${esc(CO_DEFAULT.phone)}"></div><div><label class="f" for="coE">Email</label><input id="coE" value="${esc(c.email || '')}" placeholder="${esc(CO_DEFAULT.email)}"></div></div>
    <label class="f" for="coW">Website</label><input id="coW" value="${esc(c.web || '')}">
    <label class="f" for="coF">Footer note <span class="muted small">(optional, e.g. “Questions about this service? Call the office.”)</span></label><input id="coF" value="${esc(c.footer || '')}">
    <label class="f">Logo</label><div class="row" style="align-items:center;gap:12px"><img src="${esc(c.logo || 'logo.png')}" alt="Logo" style="max-height:70px;max-width:220px;background:#fff;padding:4px;border-radius:6px">${c.logo ? '' : '<span class="small muted">The Heninger logo built into the app. Upload a different one to replace it.</span>'}
      <input type="file" id="coL" accept="image/png,image/jpeg,image/webp,image/svg+xml" style="width:auto">${c.logo ? '<button class="link" id="coLx" type="button">Go back to the built-in logo</button>' : ''}</div>
    <p class="small muted">PNG with a clear background looks best. It’s shrunk to fit automatically.</p>
    <p class="row"><button class="btn primary" id="coSave" type="button">Save company details</button><button class="btn" id="coTest" type="button">Preview a ticket</button></p></div>`;
}
function wireCompany() {
  const save = async data => { try { await backend.set('settings/company', { ...(S.company || {}), ...data }, { merge: true }); toast('Saved'); } catch (e) { toast(errText(e), 'bad'); } };
  $('#coSave').onclick = () => save({ name: $('#coN').value.trim(), address: $('#coA').value.trim(), phone: $('#coP').value.trim(), email: $('#coE').value.trim(), web: $('#coW').value.trim(), footer: $('#coF').value.trim() });
  if ($('#coLx')) $('#coLx').onclick = () => save({ logo: '' });
  if ($('#coTest')) $('#coTest').onclick = () => { const v = S.events.flatMap(e => visitsOf(e.id)).concat(S.monthVis).find(x => x.status === 'done'); if (v) openTickets([v], 'Sample ticket'); else toast('No completed visit yet to preview', 'bad'); };
  $('#coL').onchange = () => {
    const f = $('#coL').files[0]; if (!f) return;
    const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => {
      const k = Math.min(1, 600 / img.width, 240 / img.height), cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k));
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
      const png = cv.toDataURL('image/png'), jpg = /jpe?g/.test(f.type) ? cv.toDataURL('image/jpeg', 0.9) : null;
      save({ logo: jpg && jpg.length < png.length ? jpg : png });
    };
    img.onerror = () => toast('Couldn’t read that image', 'bad');
    img.src = url;
  };
}

/* ---------- Reports ----------
   Pick a report, set its filters, Run. Every report shows as a table and saves for Excel (.csv) or prints.
   Visits are loaded for whole months around the dates asked for, so service numbers (and extra billing) are right for that month. */
const RTYPES = [
  ['event', 'By snow event', 'Every site on every route in one event: done, not done or skipped.'],
  ['site', 'By site', 'Every visit to one site, or to all sites grouped by site, over a date range, with services by type and client calls.'],
  ['day', 'By day', 'Everything done on a day or a range of days, across all events, route by route.'],
  ['billing', 'Billing by client', 'One month, for one client or all clients: services per site by type, what the contract includes, and extra billing.'],
  ['hours', 'Crew hours', 'Shifts by person (everyone or one person) over a date or range: sign-on, first and last site, time on site, totals. To check against time cards.'],
  ['problems', 'Problems', 'Complaints and customer call-backs, missed sites, still-open visits, under 5 min, no GPS, finished far from site, edited times.'],
  ['timing', 'Route timing', 'Planned hours against actual for each route in each event, to rebalance routes.'],
  ['flha', 'FLHAs', 'Every completed site visit over a date range with its hazard assessment: tasks, hazards and controls, who signed, and any visit missing one. Print the FLHAs from here.', 'Safety'],
  ['summary', 'Dispatch summary', 'Every site visited over a date range (a month, say): each visit by date with its services, crew and ice melt, then a count for the site. Filter by client and route type, sort, then print with the logo.'],
  ['tickets', 'Field tickets by person', 'Every completed site visit for one person (or everyone) over a date range, optionally at one site. Open or print the field tickets from here.'],
  ['photos', 'Site photos', 'See site photos without printing a field ticket. Search by date, site and person, tap a photo to see it full size, or print them with the logo.'],
  ['shifts', 'Shifts & sites', 'Each person’s clock-in to clock-out, with the field tickets they were on inside that shift: time on site vs travel and other, and any tickets outside a clocked shift.', 'Time Clock'],
  ['acards', 'Asset cards', 'One page per unit, with its photo and details: pick a category or one unit, and add its full history or insurance and registration if you want. Also the asset list with notes.', 'Fleet & Shop'],
  ['fleet', 'Fleet status', 'Every unit now: status, hours or km, last pre-use, open work orders, next service and registration, grouped by category.', 'Fleet & Shop'],
  ['maint', 'Maintenance cost', 'Per unit over a date range: work orders, mechanic hours, parts spend (POs linked to the unit) and fuel, with category totals.', 'Fleet & Shop'],
  ['wolog', 'Work orders', 'Every work order opened in a date range: unit, problem, where it came from, status, days to finish, tech hours, parts and mechanic.', 'Fleet & Shop'],
  ['repreq', 'Repair requests', 'Every repair request crews sent over a date range: who sent it, when, the unit, field or shop repair, the location pin, who it went to and who saw it, and what happened with the work order.', 'Fleet & Shop'],
  ['minsp', 'Maintenance inspections', 'Every maintenance inspection over a date range (all units or one category or unit): what needed work, the work order it became, and who did it. Print them with the logo, with their work orders if you want.', 'Fleet & Shop'],
  ['preuse', 'Pre-use inspections', 'Pre-use inspections by unit or by person, or every inspection that found a defect.', 'Fleet & Shop'],
  ['fuel', 'Fuel', 'Fuel by unit: fills, litres, km driven and L/100 km.', 'Fleet & Shop'],
  ['po', 'Purchasing', 'Spend by vendor, category, unit, person, job or month, or the full PO list, with what’s waiting for approval or QuickBooks.', 'Purchasing'],
  ['safety', 'Safety by person', 'Per person: site visits and how many had an FLHA, Nektar FLHAs, pre-use inspections, toolbox meetings and daily logs.', 'Safety'],
  ['qc', 'Quality checks', 'Supervisor checks of the crews’ work (internal, not billed): each site checked, the result, what was missed, notes and photos.'],
  ['mtgmin', 'Safety meeting minutes', 'Every safety meeting in a date range: date, place, facilitator, topics and who signed. Print the minutes (with logo and signatures) for one meeting or all of them.', 'Safety']];
const d0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const RP = { type: lsGet('dr-rp-type', 'event'), eventId: null, routeId: '', siteId: '', siteQ: '', from: dateVal(new Date(d0().setDate(1))), to: dateVal(d0()), day: dateVal(d0()), dFrom: dateVal(d0()), dTo: dateVal(d0()), person: '', month: dateVal(d0()).slice(0, 7), client: '', out: null, busy: false };
const dayMs = v => new Date(v + 'T00:00').getTime();
const nextDay = v => { const d = new Date(v + 'T00:00'); d.setDate(d.getDate() + 1); return d.getTime(); };
const mKey = ms => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
const mRange = key => { const [y, m] = key.split('-').map(Number); return [new Date(y, m - 1, 1).getTime(), new Date(y, m, 1).getTime()]; };
const mName = key => { const [y, m] = key.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }); };
const routeById = id => S.routes.find(x => x.id === id);
const hrsTxt = ms => ms == null ? '' : (ms / 3600e3).toFixed(2);
async function loadVisits(from, to) {
  const a = mRange(mKey(from))[0], b = mRange(mKey(to - 1))[1];
  const vs = (await backend.list('visits', [['startMs', '>=', a], ['startMs', '<', b]])).filter(v => v.startMs >= a && v.startMs < b && v.status !== 'cancelled');
  const byM = {}; for (const v of vs) (byM[mKey(v.startMs)] = byM[mKey(v.startMs)] || []).push(v);
  return { all: vs, inRange: vs.filter(v => v.startMs >= from && v.startMs < to), month: ms => byM[mKey(ms)] || [] };
}
const stopOf = (ev, r, siteId) => (ev && r ? evStops(ev, r, S.sites).find(x => x.siteId === siteId) : null) || {};
function vFlags(v, site, stop, svcs) {
  const f = [];
  if (stop.added) f.push(stop.from ? 'Moved here from ' + ((routeById(stop.from) || {}).label || 'another route') : 'Added for this event');
  if (v.status === 'open') f.push('Still open');
  if (v.status === 'done' && onMs(v) < SHORT_MS) f.push('Under 5 min');
  if (!v.startGeo || (v.status === 'done' && !v.endGeo)) f.push('No GPS');
  const d = v.status === 'done' ? metres(site, v.endGeo) : null; if (d != null && d > FAR_M) f.push(`Finished ${d} m from site`);
  if (v.editedBy) f.push('Edited by ' + first(v.editedBy));
  if (v.crewTk) f.push(v.review === 'new' ? 'Entered by crew: not checked yet' : 'Entered by crew');
  for (const sv of svcs || []) f.push(svcText(sv) + (sv.extra ? ': EXTRA BILLING' : ''));
  return f.join('; ');
}
const gpsCell = v => !v || !v.startGeo ? '' : { t: v.endGeo ? 'start · end' : 'start', href: geoLink(v.startGeo), csv: `${v.startGeo.lat},${v.startGeo.lon}${v.endGeo ? ' | ' + v.endGeo.lat + ',' + v.endGeo.lon : ''}` };
const qtrTxt = n => { const w = Math.floor(n + 1e-9), f = Math.round((n - w) * 4); return (w ? String(w) : '') + ['', '¼', '½', '¾'][f] || '0'; };
// Roof slide cleanup (snow off the roof): minutes the crew logged on a visit, billed hourly on top of the contract.
const rsMins = v => +((v && v.roofslide && v.roofslide.min) || 0);
const rsHrs = n => n >= 60 ? `${Math.floor(n / 60)} h${n % 60 ? ' ' + (n % 60) + ' min' : ''}` : n + ' min';
const rsText = v => rsMins(v) ? `Roof slide cleanup ${rsHrs(rsMins(v))} (hourly extra)` : '';
const meltText = v => { const m = v && v.melt; if (!m || m.amt == null || +m.amt === 0) return '';   // 0 = crew said none used: nothing on tickets
  // Ice melt is billed by the kg: the crew's bags (50 lb each) are shown in kg too.
  const kg = b => `${(Math.round(b * meltBagKg() * 10) / 10).toLocaleString('en-CA')} kg`;
  if (m.unit === 'bags') return `${qtrTxt(m.amt)} bag${m.amt > 1 ? 's' : ''} (${kg(m.amt)})`;
  if (m.unit === 'bins') return `${qtrTxt(m.amt)} bin${m.amt > 1 ? 's' : ''} = ${qtrTxt(m.amt * 3)} bags (${kg(m.amt * 3)}, spreader)`;
  if (m.unit === 'bin') return `${m.amt}% of a bin (${kg(m.amt / 100 * 3)})`;
  return m.unit === 'bin' ? `${m.amt}% of a bin` : `${m.amt} kg`; };
const VCOLS = ['Date', 'Event', 'Route', 'Trigger', '#', 'Site', 'Job code', 'Client', 'Bill to', 'Address(es)', 'Visit', 'Start', 'Complete', 'Min on site', 'Planned', 'Weather at start', 'Crew', 'Machine', 'Ice melt', 'FLHA', 'GPS', 'Flags', 'Field ticket'];
// One row for a visit (or for a stop with no visit when v is null).
function vRow(v, ev, r, stop, site, svcs, other = null) {
  const at = v ? v.startMs : ev ? ev.startMs : null;
  const flags = [reasonLabel(ev) ? reasonLabel(ev) + (ev.reasonNote ? ': ' + ev.reasonNote : '') : '', v ? vFlags(v, site, stop, svcs) : stop.skip ? 'Skipped: ' + (stop.skip.why || '') : other ? 'Done on ' + dupWho(other) : 'NOT DONE'].filter(Boolean).join('; ');
  return { v, other, bad: !v && !stop.skip && !other, c: [at ? day(at) : '', ev ? ev.name : '', r ? r.label : '', ev && r ? trigOf(ev, r.id) : '', stop.n ?? (stop.skip ? '–' : ''), { t: site.name, b: true }, site.jobCode || '', site.owner || '', site.billTo || site.owner || '', addrList(site.addresses).join(' / '),
    v ? v.n || 1 : '', v ? t12(v.startMs) : '', v && v.endMs ? (day(v.endMs) === day(v.startMs) ? t12(v.endMs) : dayTime(v.endMs)) : '', v && v.endMs ? Math.round(onMs(v) / 60000) : '', hrs(stop.lo, stop.hi),
    v && v.weather ? wxText(v.weather) : '', v ? (v.crew || [v.startBy]).map(pname).join(', ') : '', ev && r ? machineOf(ev, r) : '', v ? meltText(v) : '', v && flhaOk(v.flha) ? flhaText(v.flha) : '', gpsCell(v), flags, v && v.status === 'done' ? { t: ticketNo(v), vid: v.id } : ''] };
}
function wxLine(vs) {
  const ws = vs.map(v => v && v.weather).filter(w => w && w.t != null);
  if (!ws.length) return '';
  const ts = ws.map(w => w.t), ch = ws.map(w => w.chill).filter(x => x != null), conds = [...new Set(ws.map(w => w.cond).filter(Boolean))];
  const lo = Math.round(Math.min(...ts)), hi = Math.round(Math.max(...ts));
  return `Weather at site starts: ${lo === hi ? lo : lo + ' to ' + hi}°C${ch.length ? ` · wind chill down to ${Math.round(Math.min(...ch))}` : ''}${conds.length ? ' · ' + conds.join(', ') : ''}`;
}

/* ----- the eight reports: each returns { title, notes: [lines], cols, rows, extra? } ----- */
async function rpEvent() {
  const ev = evById(RP.eventId) || running()[0] || S.events[0]; if (!ev) return { title: 'No snow events yet', cols: [], rows: [] };
  const end = (ev.endMs || Date.now()) + 1, L = await loadVisits(ev.startMs - DUP_H * 36e5, end), vs = L.all.filter(v => v.eventId === ev.id), rows = [], pool = L.all.filter(v => v.startMs <= end);
  for (const r of evRoutes(ev).filter(r => !RP.routeId || r.id === RP.routeId)) {
    for (const st of evStops(ev, r, S.sites)) {
      const mine = vs.filter(v => v.routeId === r.id && v.siteId === st.siteId).sort((a, b) => a.startMs - b.startMs);
      // Not visited on this route, but done for the same kind of work on another route / quick job: not a miss.
      if (!mine.length) { const o = st.skip ? null : doneElsewhere(st.siteId, r, ev.startMs, pool, routeById); rows.push(vRow(null, ev, r, st, st.site, [], o)); }
      for (const v of mine) { const row = vRow(v, ev, r, st, st.site, v.status === 'done' ? svcFor(v.siteId, ev.id, r, L.month(v.startMs)) : []);
        const o = v.status === 'done' ? doneElsewhere(v.siteId, r, v.startMs, pool.filter(x => (x.endMs || x.startMs) <= v.startMs), routeById) : null;
        if (o) { row.second = o; row.c[21] = [row.c[21], 'Second visit: also done on ' + dupWho(o)].filter(Boolean).join('; '); }
        rows.push(row); }
    }
  }
  const done = vs.filter(v => v.status === 'done').length, missed = rows.filter(x => x.bad).length, skipped = rows.filter(x => !x.bad && !x.other && /Skipped/.test(x.c[21])).length, elsewhere = rows.filter(x => x.other).length, twice = rows.filter(x => x.second).length;
  return { title: ev.name + (RP.routeId ? ' · ' + ((routeById(RP.routeId) || {}).label || '') : ''), file: ev.name,
    notes: [`Started ${dayTime(ev.startMs)}${ev.endMs ? ' · ended ' + dayTime(ev.endMs) : ' · still running'}${ev.snowCm != null ? ` · ${ev.snowCm} cm snowfall` : ''}`,
      `${done} completed visits · ${missed} sites not done${skipped ? ` · ${skipped} skipped` : ''}${elsewhere ? ` · ${elsewhere} already done on another route` : ''}${twice ? ` · ⚠ ${twice} done twice` : ''}`, wxLine(vs)], cols: VCOLS, rows };
}
async function rpSite() {
  const site = S.sites[RP.siteId]; if (!site) return rpAllSites();
  const from = dayMs(RP.from), to = nextDay(RP.to), L = await loadVisits(from, to);
  const vs = L.inRange.filter(v => v.siteId === site.id).sort((a, b) => a.startMs - b.startMs);
  const rows = vs.map(v => { const ev = evById(v.eventId), r = routeById(v.routeId); return vRow(v, ev, r, stopOf(ev, r, site.id), site, v.status === 'done' ? svcFor(site.id, v.eventId, r, L.month(v.startMs)) : []); });
  const months = [...new Set(L.all.filter(v => v.siteId === site.id).map(v => mKey(v.startMs)))].sort();
  const notes = [`${site.owner || ''}${site.billTo ? ' · bill to ' + site.billTo : ''} · ${addrList(site.addresses).join(' / ')}`, `${RP.from} to ${RP.to} · ${vs.filter(v => v.status === 'done').length} completed visits`];
  for (const m of months) notes.push(`${mName(m)}: ` + Object.keys(SVC).map(k => svcInfo(site.id, null, k, L.month(mRange(m)[0]))).filter(x => x.count || x.max)
    .map(x => `${SVC[x.k]} ${x.count}${x.max ? ' of ' + x.max + ' included' : ''}${x.max && x.count > x.max ? ` (${x.count - x.max} EXTRA)` : ''}`).join(' · '));
  return { title: site.name, file: site.name + ' ' + RP.from + ' to ' + RP.to, notes, cols: VCOLS, rows,
  };
}
// Every site over the date range, grouped by site (a heading row per site, then its visits).
async function rpAllSites() {
  const from = dayMs(RP.from), to = nextDay(RP.to), L = await loadVisits(from, to), by = {};
  for (const v of L.inRange) if (S.sites[v.siteId]) (by[v.siteId] = by[v.siteId] || []).push(v);
  const ids = Object.keys(by).sort((a, b) => S.sites[a].name.localeCompare(S.sites[b].name, undefined, { numeric: true })), rows = [], blank = VCOLS.map(() => '');
  for (const id of ids) {
    const site = S.sites[id], vs = by[id].sort((a, b) => a.startMs - b.startMs), done = vs.filter(v => v.status === 'done').length;
    rows.push({ sub: true, c: [{ t: site.name, b: true }, ...blank.slice(1, 5), site.jobCode || '', `${done} completed visit${done === 1 ? '' : 's'}`, ...blank.slice(7)] });
    for (const v of vs) { const ev = evById(v.eventId), r = routeById(v.routeId); rows.push(vRow(v, ev, r, stopOf(ev, r, id), site, v.status === 'done' ? svcFor(id, v.eventId, r, L.month(v.startMs)) : [])); }
  }
  const noVisit = Object.values(S.sites).filter(x => !by[x.id] && !x.onCall && siteInEffect(x, from) && routesOfSite(x.id).length).length;
  return { title: 'All sites · ' + RP.from + ' to ' + RP.to, file: 'All sites ' + RP.from + ' to ' + RP.to, cols: VCOLS, rows,
    notes: [`${ids.length} sites visited · ${L.inRange.filter(v => v.status === 'done').length} completed visits${noVisit ? ` · ${noVisit} sites on a route had no visit` : ''}`],
  };
}
async function rpFlha() {
  if (RP.dTo < RP.dFrom) RP.dTo = RP.dFrom;
  const from = dayMs(RP.dFrom), to = nextDay(RP.dTo), L = await loadVisits(from, to);
  let vs = L.inRange.filter(v => v.status === 'done' && (routeById(v.routeId) || {}).plan !== 'checks').sort((a, b) => a.startMs - b.startMs);   // follow-behind checks don't need an FLHA
  if (RP.person) vs = vs.filter(v => (v.crew || [v.startBy]).includes(RP.person));
  const missing = vs.filter(v => !flhaOk(v.flha));
  if (RP.missOnly) vs = missing;
  const rows = vs.map(v => { const f = v.flha, ok = flhaOk(f), site = S.sites[v.siteId] || { name: v.siteId }, r = routeById(v.routeId);
    return { v, bad: !ok, c: [day(v.startMs), t12(v.startMs), { t: site.name, b: true }, site.jobCode || '', r ? r.label : '', (v.crew || [v.startBy]).map(pname).join(', '),
      ok ? (f.tasks && f.tasks.length ? f.tasks : [f.task]).join(' + ') : { t: 'No FLHA', b: true },
      ok ? (f.rows || []).filter(flhaRowOk).map(x => `${x.h} → ${x.c} (${x.s}, ${x.l})`).join('; ') : '',
      ok ? `${f.alone === 'Yes' ? 'Working alone · ' : ''}PPE ${f.ppeOk !== false ? '✓' : '✗'} · Muster: ${f.muster || ''} · ERP ${f.erp}` : '',
      ok ? (f.signed || []).map(pname).join(', ') : '', ok ? { t: 'FLHA', vid: v.id, csv: 'Yes' } : ''] }; });
 // FLHAs done outside a route (crew app → Safety → Fill out an FLHA).
  let solo = RP.missOnly ? [] : await backend.list('flhas', [['at', '>=', from], ['at', '<', to]]).catch(() => []);
  if (RP.person) solo = solo.filter(x => (x.crew || [x.by]).includes(RP.person));
  S.soloFlha = Object.fromEntries(solo.map(x => [x.id, x]));
  solo.sort((a, b) => a.at - b.at).forEach(x => { const f = x.flha || {};
    rows.push({ c: [day(x.at), t12(x.at), { t: x.where || '', b: true }, x.jobCode || '', 'Not on a route', (x.crew || [x.by]).map(pname).join(', '), (f.tasks && f.tasks.length ? f.tasks : [f.task]).join(' + '),
      (f.rows || []).filter(flhaRowOk).map(r => `${r.h} → ${r.c} (${r.s}, ${r.l})`).join('; '), `${f.alone === 'Yes' ? 'Working alone · ' : ''}PPE ${f.ppeOk !== false ? '✓' : '✗'} · Muster: ${f.muster || ''} · ERP ${f.erp}`,
      (x.sigs || []).map(g => g.name).join(', '), { t: 'FLHA', solo: x.id, csv: 'Yes' }] }); });
  const people = new Set([...vs.flatMap(v => v.crew || [v.startBy]), ...solo.flatMap(x => x.crew || [x.by])]);
  return { title: `FLHAs · ${day(from)}${RP.dTo !== RP.dFrom ? ' to ' + day(to - 1) : ''}${RP.person ? ' · ' + pname(RP.person) : ''}`, file: `FLHAs ${RP.dFrom} to ${RP.dTo}`, flhaPrint: true,
    notes: [`${solo.length ? `${solo.length} FLHA${solo.length === 1 ? '' : 's'} not on a route (at the bottom) · ` : ''}${vs.length - (RP.missOnly ? vs.length : missing.length)} of ${RP.missOnly ? missing.length + ' missing' : vs.length} visits have an FLHA${missing.length && !RP.missOnly ? ` · ${missing.length} missing (marked)` : ''} · ${people.size} crew member${people.size === 1 ? '' : 's'}`,
      'Visits from before the FLHA was added to the app won’t have one.'],
    cols: ['Date', 'Time', 'Site', 'Job code', 'Route', 'Crew', 'Tasks', 'Hazards → controls (severity, likelihood)', 'General', 'Signed by', 'Print'], rows, visits: vs.filter(v => flhaOk(v.flha)) };
}
async function rpDay() {
  if (RP.dTo < RP.dFrom) RP.dTo = RP.dFrom;
  const from = dayMs(RP.dFrom), to = nextDay(RP.dTo), L = await loadVisits(from, to), many = RP.dTo !== RP.dFrom;
  const vs = L.inRange.sort((a, b) => day(a.startMs) === day(b.startMs) ? (((routeById(a.routeId) || {}).order || 0) - ((routeById(b.routeId) || {}).order || 0) || a.routeId.localeCompare(b.routeId) || a.startMs - b.startMs) : a.startMs - b.startMs);
  const rows = [], blank = VCOLS.map(() => ''); let curDay = null;
  for (const v of vs) {
    if (many && day(v.startMs) !== curDay) { curDay = day(v.startMs); const n = vs.filter(x => day(x.startMs) === curDay && x.status === 'done').length; rows.push({ sub: true, c: [{ t: curDay, b: true }, `${n} completed visit${n === 1 ? '' : 's'}`, ...blank.slice(2)] }); }
    const ev = evById(v.eventId), r = routeById(v.routeId), site = S.sites[v.siteId] || { name: v.siteId };
    rows.push(vRow(v, ev, r, stopOf(ev, r, v.siteId), site, v.status === 'done' ? svcFor(v.siteId, v.eventId, r, L.month(v.startMs)) : []));
  }
  const evs = S.events.filter(e => e.startMs < to && (e.active === true || (e.endMs || 0) >= from));
  const byRoute = {}; for (const v of vs) if (v.status === 'done') byRoute[v.routeId] = (byRoute[v.routeId] || 0) + 1;
  return { title: many ? `Days · ${day(from)} to ${day(to - 1)}` : 'Day report · ' + day(from), file: many ? `Days ${RP.dFrom} to ${RP.dTo}` : 'Day ' + RP.dFrom, cols: VCOLS, rows,
    notes: [`Events: ${evs.map(e => e.name + (e.snowCm != null ? ` (${e.snowCm} cm)` : '')).join(', ') || 'none'}`, `${vs.filter(v => v.status === 'done').length} completed visits · ` + Object.entries(byRoute).map(([rid, n]) => `${(routeById(rid) || {}).label || rid} ${n}`).join(' · '), wxLine(vs)] };
}
async function rpBilling() {
  const [a, b] = mRange(RP.month), L = await loadVisits(a, b), mv = L.all, cl = RP.client.toLowerCase();
  const ids = [...new Set(mv.filter(v => v.status === 'done').map(v => v.siteId))].filter(id => S.sites[id]);
  const bill = s => s.billTo || s.owner || '(no client)';
  const sites = ids.map(id => S.sites[id]).filter(s => !cl || bill(s).toLowerCase() === cl).sort((x, y) => bill(x).localeCompare(bill(y)) || x.name.localeCompare(y.name));
  const rows = []; let cur = null, sub = null, grand = 0, ejAll = 0, rsAll = 0;
  const tot = { plow: 0, sidewalk: 0, sanding: 0, plowX: 0, sidewalkX: 0, sandingX: 0 };
  const subRow = () => { if (sub) for (const k in tot) tot[k] += sub[k]; if (sub && sub.n > 1) rows.push({ sub: true, c: [{ t: cur + ' total', b: true }, '', '', '', '', sub.plow, '', sub.plowX || '', sub.sidewalk, '', sub.sidewalkX || '', sub.sanding, '', sub.sandingX || '', sub.x || '', sub.ej || '', sub.rs ? String(Math.round(sub.rs / 6) / 10) : '', ''] }); };
  for (const s of sites) {
    if (bill(s) !== cur) { subRow(); cur = bill(s); sub = { plow: 0, sidewalk: 0, sanding: 0, plowX: 0, sidewalkX: 0, sandingX: 0, x: 0, ej: 0, rs: 0, n: 0 }; }
    sub.n++;
    const k = Object.fromEntries(Object.keys(SVC).map(t => [t, svcInfo(s.id, null, t, mv)]));
    const x = t => k[t].max && k[t].count > k[t].max ? k[t].count - k[t].max : 0, tx = x('plow') + x('sidewalk') + x('sanding');
    for (const t of Object.keys(SVC)) { sub[t] += k[t].count; sub[t + 'X'] += x(t); }
    sub.x += tx; grand += tx;
    const ejv = mv.filter(v => v.status === 'done' && v.siteId === s.id && billOf(routeById(v.routeId), v.siteId) === 'extra'), ej = ejv.length;   // quick jobs marked Extra billing
    const rsv = mv.filter(v => v.status === 'done' && v.siteId === s.id && rsMins(v)), rsm = rsv.reduce((a, v) => a + rsMins(v), 0); rsAll += rsm; sub.rs += rsm;   // roof slide cleanup, hourly
    sub.ej += ej; ejAll += ej;
    const dates = Object.keys(SVC).filter(t => k[t].dates.length).map(t => `${SVC[t]}: ${k[t].dates.map(ms => new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })).join(', ')}`).join(' | ');
    rows.push({ c: [bill(s), { t: s.name, b: true }, s.jobCode || '', s.owner || '', addrList(s.addresses).join(' / '), k.plow.count, k.plow.max || '', x('plow') ? { t: String(x('plow')), b: true } : '', k.sidewalk.count, k.sidewalk.max || '', x('sidewalk') ? { t: String(x('sidewalk')), b: true } : '', k.sanding.count, k.sanding.max || '', x('sanding') ? { t: String(x('sanding')), b: true } : '', tx ? { t: String(tx), b: true } : '', ej ? { t: String(ej), b: true } : '', rsm ? { t: String(Math.round(rsm / 6) / 10), b: true } : '', dates + (rsm ? `${dates ? ' | ' : ''}Roof slide cleanup: ${rsv.map(v => new Date(v.startMs).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' + rsHrs(rsMins(v))).join(', ')}` : '') + (ej ? `${dates ? ' | ' : ''}Extra billing: ${ejv.map(v => `${new Date(v.startMs).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} ${svcLines(routeById(v.routeId)).join(', ')}`).join(', ')}` : '')] });
  }
  subRow();
  if (sites.length > 1) rows.push({ sub: true, c: [{ t: 'All clients total', b: true }, '', '', '', '', tot.plow, '', tot.plowX || '', tot.sidewalk, '', tot.sidewalkX || '', tot.sanding, '', tot.sandingX || '', grand || '', ejAll || '', rsAll ? String(Math.round(rsAll / 6) / 10) : '', ''] });
  const evs = S.events.filter(e => e.startMs >= a && e.startMs < b && !e.checks).sort((x, y) => x.startMs - y.startMs);
  const ids2 = new Set(sites.map(s => s.id));
  const visits = mv.filter(v => v.status === 'done' && ids2.has(v.siteId) && (kindsOf(rFor(routeById(v.routeId), v.siteId)).length || billOf(routeById(v.routeId), v.siteId) === 'extra' || rsMins(v))).sort((x, y) => (bill(S.sites[x.siteId]).localeCompare(bill(S.sites[y.siteId]))) || x.siteId.localeCompare(y.siteId) || x.startMs - y.startMs);
  return { visits, title: 'Billing · ' + mName(RP.month) + (RP.client ? ' · ' + RP.client : ''), file: 'Billing ' + RP.month + (RP.client ? ' ' + RP.client : ''),
    notes: [`${sites.length} sites serviced · ${grand} extra service${grand === 1 ? '' : 's'} over the contract · ${ejAll} extra billing job${ejAll === 1 ? '' : 's'}${rsAll ? ` · ${Math.round(rsAll / 6) / 10} h roof slide cleanup (hourly extra)` : ''}`, 'Drive lanes then the full plow after them count as one plow service. Day Crew 1D counts as plow, sidewalk and sanding. Blank “incl.” = no limit set on the site.',
      'Events: ' + (evs.map(e => `${day(e.startMs)} ${e.name}${e.snowCm != null ? ` (${e.snowCm} cm)` : ''}`).join(' · ') || 'none')],
    cols: ['Bill to', 'Site', 'Job code', 'Client', 'Address(es)', 'Plow', 'Plow incl.', 'Plow extra', 'Sidewalk', 'Sidewalk incl.', 'Sidewalk extra', 'Sanding', 'Sanding incl.', 'Sanding extra', 'Extra total', 'Extra billing jobs', 'Roof slide cleanup (hrs)', 'Service dates'], rows };
}
async function rpHours() {
  const from = dayMs(RP.from), to = nextDay(RP.to), L = await loadVisits(from - 864e5, to + 864e5);
  const crews = (await backend.list('crews', [['at', '>=', from - 864e5], ['at', '<', to + 864e5]])).filter(c => c.at >= from - 864e5 && c.at < to + 864e5 && (!c.by || (c.crew || []).includes(c.by)));
  const acts = {}, add = (id, o) => { (acts[id] = acts[id] || []).push(o); };
  for (const c of crews) for (const id of c.crew || []) add(id, { t: c.at, signOn: true, routeId: c.routeId });
  for (const v of L.all.filter(v => v.startMs >= from - 864e5 && v.startMs < to + 864e5)) for (const id of (v.crew || [v.startBy])) add(id, { t: v.startMs, end: v.endMs || null, v });
  const rows = [], sheets = [];
  const siteTxt = id => { const x = S.sites[id] || { name: id }; return x.name + (x.jobCode ? ` (${x.jobCode})` : ''); };
  for (const id of Object.keys(acts).filter(id => !RP.person || id === RP.person).sort((a, b) => pname(a).localeCompare(pname(b)))) {
    const sheet = { id, name: pname(id), shifts: [] };
    const list = acts[id].sort((a, b) => a.t - b.t), shifts = []; let cur = null, last = 0;
    for (const a of list) { if (!cur || a.t - last > GAP_MS) { cur = []; shifts.push(cur); } cur.push(a); last = Math.max(last, a.end || a.t, a.t); }
    let tot = 0, totOn = 0, n = 0;
    for (const sh of shifts) {
      const st = sh[0].t; if (st < from || st >= to) continue;
      const vs = sh.filter(a => a.v), sign = sh.find(a => a.signOn), end = Math.max(...sh.map(a => a.end || a.t)), on = vs.reduce((x, a) => x + (a.end ? a.end - a.t : 0), 0);
      const routes = [...new Set(sh.map(a => a.v ? a.v.routeId : a.routeId))].map(r => (routeById(r) || {}).label || r);
      tot += end - st; totOn += on; n++;
      const worked = [...new Set(vs.filter(a => a.v.status === 'done').map(a => a.v.siteId))].map(siteTxt), check = sh.some(a => a.v && a.v.status === 'open') ? 'Visit still open' : !sign ? 'No sign-on' : '';
      const row = { date: day(st), signOn: sign ? t12(sign.t) : '', first: vs.length ? t12(vs[0].t) : '', last: end ? (day(end) === day(st) ? t12(end) : dayTime(end)) : '', shift: hrsTxt(end - st), on: hrsTxt(on), n: vs.filter(a => a.v.status === 'done').length, routes: routes.join(', '), worked, check };
      sheet.shifts.push(row);
      rows.push({ c: [row.date, { t: pname(id), b: true }, row.signOn, row.first, row.last, row.shift, row.on, row.n, row.routes, worked.join(', '), check] });
    }
    if (n) { rows.push({ sub: true, c: [{ t: pname(id) + ' total', b: true }, '', '', '', '', hrsTxt(tot), hrsTxt(totOn), '', `${n} shift${n > 1 ? 's' : ''}`, '', ''] }); sheet.tot = hrsTxt(tot); sheet.on = hrsTxt(totOn); sheets.push(sheet); }
  }
  return { sheets, period: [from, to - 1], title: `Crew hours · ${RP.person ? pname(RP.person) + ' · ' : ''}${RP.from} to ${RP.to}`, file: 'Crew hours ' + RP.from + ' to ' + RP.to,
    notes: ['From the route app only: a shift runs from sign-on (or first site) to the last site completed, so the drive back to the yard isn’t included. A new shift starts after a 6-hour gap. Use it to check time cards, not as the time card.'],
    cols: ['Date', 'Person', 'Signed on', 'First site', 'Last site done', 'Shift hrs', 'Hrs on site', 'Sites done', 'Routes', 'Sites worked (job codes)', 'Check'], rows };
}
async function rpProblems() {
  const from = dayMs(RP.from), to = nextDay(RP.to), L = await loadVisits(from, to), rows = [];
  for (const v of L.inRange) {
    const site = S.sites[v.siteId] || { name: v.siteId }, ev = evById(v.eventId), r = routeById(v.routeId), who = (v.crew || [v.startBy]).map(pname).join(', ');
    const add = (p, d) => rows.push({ t: v.startMs, c: [dayTime(v.startMs), ev ? ev.name : '', r ? r.label : '', { t: site.name + (site.jobCode ? ` (${site.jobCode})` : ''), b: true }, p, d, who] });
    if (v.status === 'open') add('Still open', `Started ${t12(v.startMs)}, never completed`);
    if (v.status === 'done' && onMs(v) < SHORT_MS) add('Under 5 min', `${Math.round(onMs(v) / 60000)} min on site`);
    if (!v.startGeo || (v.status === 'done' && !v.endGeo)) add('No GPS', !v.startGeo ? 'No location at Start' : 'No location at Complete');
    const d = v.status === 'done' ? metres(site, v.endGeo) : null; if (d != null && d > FAR_M) add('Finished far from site', `${d > 1500 ? (d / 1000).toFixed(1) + ' km' : d + ' m'} away`);
    if (v.editedBy) add('Times edited', `By ${pname(v.editedBy)}${v.editedMs ? ' on ' + dayTime(v.editedMs) : ''}`);
  }
  for (const ev of S.events.filter(e => e.startMs >= from && e.startMs < to)) {
    const evs = L.all.filter(v => v.eventId === ev.id);
    if (ev.reason) rows.push({ t: ev.startMs, bad: ev.reason === 'complaint', c: [dayTime(ev.startMs), ev.name, evRoutes(ev).map(r => r.label).join(', '), { t: [...new Set(evRoutes(ev).flatMap(r => evStops(ev, r, S.sites).map(x => x.site.name)))].join(', '), b: true }, reasonLabel(ev), ev.reasonNote || '', pname(ev.startedBy)] });
    for (const r of evRoutes(ev)) for (const st of evStops(ev, r, S.sites)) {
      if (evs.some(v => v.routeId === r.id && v.siteId === st.siteId && v.status === 'done')) continue;
      rows.push({ t: ev.startMs, bad: !st.skip, c: [dayTime(ev.startMs), ev.name, r.label, { t: st.site.name + (st.site.jobCode ? ` (${st.site.jobCode})` : ''), b: true }, st.skip ? (st.skip.to ? 'Moved' : 'Skipped') : ev.active === true ? 'Not done yet' : 'Missed', st.skip ? st.skip.why || '' : ev.active === true ? 'Event still running' : 'Event ended with no completed visit', crewOf(ev, r).map(pname).join(', ')] });
    }
  }
  rows.sort((a, b) => a.t - b.t);
  const count = p => rows.filter(x => x.c[4] === p).length;
  return { title: `Problems · ${RP.from} to ${RP.to}`, file: 'Problems ' + RP.from + ' to ' + RP.to,
    notes: [['Complaint', 'Customer call-back', 'Missed', 'Not done yet', 'Still open', 'Under 5 min', 'No GPS', 'Finished far from site', 'Times edited', 'Skipped', 'Moved'].map(p => [p, count(p)]).filter(x => x[1]).map(([p, n]) => `${p}: ${n}`).join(' · ') || 'Nothing flagged'],
    cols: ['When', 'Event', 'Route', 'Site', 'Problem', 'Detail', 'Crew'], rows };
}
async function rpCalls() {
  const from = dayMs(RP.from), to = nextDay(RP.to);
  const cs = (await backend.list('calls', [['at', '>=', from], ['at', '<', to]])).filter(c => c.at >= from && c.at < to).sort((a, b) => a.at - b.at);
  const rows = cs.map(c => { const s = S.sites[c.siteId] || { name: c.siteId };
    return { bad: c.open, c: [dayTime(c.at), { t: s.name, b: true }, s.billTo || s.owner || '', c.who || '', c.kind || '', c.text || '', pname(c.by), c.open ? 'OPEN' : 'Resolved', c.open ? '' : dayTime(c.doneAt), c.fix || '', c.open ? '' : hrsTxt(c.doneAt - c.at)] }; });
  const closed = cs.filter(c => !c.open), avg = closed.length ? closed.reduce((a, c) => a + (c.doneAt - c.at), 0) / closed.length : null;
  return { title: `Client calls · ${RP.from} to ${RP.to}`, file: 'Client calls ' + RP.from + ' to ' + RP.to,
    notes: [`${cs.length} calls · ${cs.filter(c => c.kind === 'Complaint').length} complaints · ${cs.filter(c => c.open).length} still open${avg != null ? ` · resolved in ${hrsTxt(avg)} hrs on average` : ''}`],
    cols: ['When', 'Site', 'Bill to', 'Caller', 'Type', 'What they said', 'Taken by', 'Status', 'Resolved', 'What was done', 'Hrs to resolve'], rows };
}
async function rpTiming() {
  const from = dayMs(RP.from), to = nextDay(RP.to), evs = S.events.filter(e => e.startMs >= from && e.startMs < to && !e.checks).sort((a, b) => a.startMs - b.startMs);
  const L = await loadVisits(from, to + 3 * 864e5), rows = [];
  for (const ev of evs) for (const r of evRoutes(ev)) {
    const stops = evStops(ev, r, S.sites).filter(s => !s.skip), vs = L.all.filter(v => v.eventId === ev.id && v.routeId === r.id && v.status === 'done');
    if (!vs.length && ev.active === true) continue;
    const plan = stops.every(s => mid(s) != null) ? stops.reduce((a, s) => a + mid(s), 0) : null;
    const st = vs.length ? Math.min(...vs.map(v => v.startMs)) : null, en = vs.length ? Math.max(...vs.map(v => v.endMs || v.startMs)) : null, on = vs.reduce((a, v) => a + onMs(v), 0);
    const doneN = new Set(vs.map(v => v.siteId)).size, diff = plan != null && st ? en - st - plan : null;
    rows.push({ bad: doneN < stops.length, c: [day(ev.startMs), ev.name, { t: r.label, b: true }, trigOf(ev, r.id), `${doneN}/${stops.length}`, plan != null ? hrsTxt(plan) : 'not set', st ? hrsTxt(en - st) : '', hrsTxt(on), diff == null ? '' : (diff > 0 ? '+' : '') + hrsTxt(diff), st ? t12(st) : '', en ? t12(en) : '', [...new Set(vs.flatMap(v => v.crew || []))].map(first).join(', '), machineOf(ev, r)] });
  }
  return { title: `Route timing · ${RP.from} to ${RP.to}`, file: 'Route timing ' + RP.from + ' to ' + RP.to,
    notes: ['Actual = first site start to last site complete (no drive out from or back to the yard). Planned = the planned hours on the route’s stops (middle of any range). + means it took longer than planned.'],
    cols: ['Date', 'Event', 'Route', 'Trigger', 'Sites done', 'Planned hrs', 'Actual hrs', 'Hrs on site', 'Over / under', 'First start', 'Last done', 'Crew', 'Machine'], rows };
}
/* ---------- Fleet, shop, purchasing and safety reports ---------- */
const money$ = n => '$' + (Math.round((n || 0) * 100) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const n1 = n => n == null ? '' : (Math.round(n * 10) / 10).toLocaleString();
const ymdOf = ms => dateVal(new Date(ms));
const inR = ms => ms >= dayMs(RP.from) && ms < nextDay(RP.to);
const rangeTxt = () => `${day(dayMs(RP.from))}${RP.to !== RP.from ? ' to ' + day(dayMs(RP.to)) : ''}`;
const poAmt = p => +(p.recv ? p.recv.amount : p.total) || 0;
const spent = p => ['approved', 'received', 'closed'].includes(p.status);
const aById = () => Object.fromEntries(assetList().map(a => [a.id, a]));
const nm = id => pname(id) || id || '';
const bars = (title, items, fmt = n1) => ({ title, items: items.filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 12), fmt });

async function rpFleet() {
  const list = assetList().filter(a => a.active !== false && (!RP.cat || a.cat === RP.cat)), wos = allWOs();
  const pre = await backend.list('preuse', [['day', '>=', ymdOf(Date.now() - 60 * 864e5)]]), lastPre = {};
  pre.forEach(p => { if (!lastPre[p.assetId] || p.at > lastPre[p.assetId].at) lastPre[p.assetId] = p; });
  const rows = [], st = {};
  for (const c of CATS) {
    const g = list.filter(a => a.cat === c); if (!g.length) continue;
    rows.push({ sub: true, c: [{ t: `${c} (${g.length})`, b: true }, '', '', '', '', '', '', '', ''] });
    for (const a of g) {
      st[a.status || 'No status'] = (st[a.status || 'No status'] || 0) + 1;
      const open = wos.filter(w => w.assetId === a.id && !['closed', 'cancelled'].includes(w.status)), al = alertsOf(a).filter(x => /^(Registration|Service)/.test(x[1])), lp = lastPre[a.id];
      if (RP.flagOnly && !al.length && !open.length && (a.status || 'Operational') === 'Operational') continue;
      rows.push({ bad: a.status === 'Non Operational', c: [{ t: a.unit, b: true }, assetLabel(a), a.status || '', [a.hours != null ? a.hours + ' h' : '', a.odo != null ? Number(a.odo).toLocaleString() + ' km' : ''].filter(Boolean).join(' · '),
        lp ? day(lp.at) + (lp.status !== 'Operational' ? ' ⚠' : '') : '', open.map(w => w.no).join(', '), a.svcNext ? day(dayMs(a.svcNext)) : a.svcNextHrs ? a.svcNextHrs + ' h' : '', a.regExp ? day(dayMs(a.regExp)) : '', al.map(x => x[1]).join('; ')] });
    }
  }
  return { title: `Fleet status${RP.cat ? ' · ' + RP.cat : ''} · ${day(Date.now())}`, file: 'Fleet status ' + ymdOf(Date.now()),
    notes: [`${list.length} units: ` + Object.entries(st).map(([k, v]) => `${v} ${k}`).join(', '), 'Last pre-use: the most recent pre-use inspection in the last 60 days (⚠ = with defects).'],
    cols: ['Unit', 'Asset', 'Status', 'Hours / km', 'Last pre-use', 'Open work orders', 'Next service', 'Registration', 'Due'], rows, bars: bars('Units by status', Object.entries(st)) };
}
async function rpMaint() {
  const A = aById(), wos = allWOs().filter(w => inR(w.work ? w.work.at : w.at) && w.status !== 'cancelled'), pos = allPOs().filter(p => spent(p) && inR(p.at) && (p.assetId || p.unit));
  const fuel = (await backend.list('fuel')).filter(f => inR(f.at)), by = {};
  const row = id => by[id] = by[id] || { wos: 0, tech: 0, parts: 0, fuel: 0, fills: 0 };
  const idOfUnit = u => (assetList().find(a => a.unit === String(u || '').toUpperCase()) || {}).id;
  wos.forEach(w => { const r = row(w.assetId); r.wos++; r.tech += +(w.work && w.work.tech) || 0; });
  pos.forEach(p => { const id = p.assetId || idOfUnit(p.unit); if (id) row(id).parts += poAmt(p); });
  fuel.forEach(f => { const r = row(f.assetId); r.fuel += +f.litres || 0; r.fills++; });
  const rows = [], tot = { wos: 0, tech: 0, parts: 0, fuel: 0 };
  for (const c of CATS) {
    const ids = Object.keys(by).filter(id => A[id] && A[id].cat === c && (!RP.cat || c === RP.cat)); if (!ids.length) continue;
    const s = ids.reduce((t, id) => ({ wos: t.wos + by[id].wos, tech: t.tech + by[id].tech, parts: t.parts + by[id].parts, fuel: t.fuel + by[id].fuel }), { wos: 0, tech: 0, parts: 0, fuel: 0 });
    rows.push({ sub: true, c: [{ t: c, b: true }, '', { t: String(s.wos), b: true }, { t: n1(s.tech), b: true }, { t: money$(s.parts), b: true, csv: s.parts.toFixed(2) }, { t: n1(s.fuel), b: true }] });
    ids.sort((a, b) => by[b].parts - by[a].parts || by[b].tech - by[a].tech).forEach(id => { const r = by[id]; rows.push({ c: [{ t: A[id].unit, b: true }, assetLabel(A[id]), String(r.wos), n1(r.tech), { t: money$(r.parts), csv: r.parts.toFixed(2) }, r.fills ? `${n1(r.fuel)} (${r.fills} fills)` : ''] }); });
    Object.keys(tot).forEach(k => tot[k] += s[k]);
  }
  return { title: `Maintenance cost by unit · ${rangeTxt()}`, file: `Maintenance cost ${RP.from} to ${RP.to}`,
    notes: [`${tot.wos} work orders · ${n1(tot.tech)} tech hours · parts ${money$(tot.parts)} (approved and received POs linked to a unit) · ${n1(tot.fuel)} L fuel`, 'Parts come from purchase orders that name the unit; tech hours from each work order’s record of work.'],
    cols: ['Unit', 'Asset', 'Work orders', 'Tech hours', 'Parts', 'Fuel (L)'], rows,
    bars: bars('Parts spend by unit', Object.entries(by).map(([id, r]) => [A[id] ? A[id].unit : id, r.parts]), money$) };
}
async function rpWolog() {
  const A = aById(), pos = allPOs();
  let wos = allWOs().filter(w => inR(w.at));
  if (RP.wst === 'open') wos = wos.filter(w => !['closed', 'cancelled'].includes(w.status)); if (RP.wst === 'closed') wos = wos.filter(w => w.status === 'closed' || w.status === 'done');
  if (RP.wsrc) wos = wos.filter(w => w.src === RP.wsrc);
  wos.sort((a, b) => a.at - b.at);
  const SRCN = { report: 'Crew report', preuse: 'Pre-use', schedule: 'Service due', shop: 'Shop / office' }, STN = { new: 'New', progress: 'In progress', parts: 'Waiting for parts', done: 'Done (to check)', closed: 'Closed', cancelled: 'Cancelled' };
  const days = w => w.work ? Math.max(0, Math.round((w.work.at - w.at) / 864e5)) : Math.round((Date.now() - w.at) / 864e5);
  const rows = wos.map(w => { const p = pos.filter(x => x.woId === w.id && spent(x)).reduce((s, x) => s + poAmt(x), 0), a = A[w.assetId];
    return { bad: w.pri === 'urgent' && !w.work, c: [{ t: w.no, b: true }, day(w.at), { t: w.unit, b: true }, a ? a.cat : '', w.title || '', SRCN[w.src] || w.src || '', STN[w.status] || w.status, w.work ? day(w.work.at) : '', String(days(w)) + (w.work ? '' : ' (open)'),
      n1(w.work && w.work.tech), p ? { t: money$(p), csv: p.toFixed(2) } : '', w.work ? nm(w.work.by) : nm(w.tech)] }; });
  const closed = wos.filter(w => w.work), avg = closed.length ? closed.reduce((s, w) => s + days(w), 0) / closed.length : 0, bySrc = {};
  wos.forEach(w => bySrc[SRCN[w.src] || 'Other'] = (bySrc[SRCN[w.src] || 'Other'] || 0) + 1);
  return { title: `Work order log · ${rangeTxt()}`, file: `Work orders ${RP.from} to ${RP.to}`,
    notes: [`${wos.length} opened · ${closed.length} with work recorded · average ${n1(avg)} days from opened to done · ${wos.filter(w => !w.work && !['closed', 'cancelled'].includes(w.status)).length} still open`, Object.entries(bySrc).map(([k, v]) => `${k}: ${v}`).join(' · ')],
    cols: ['WO #', 'Opened', 'Unit', 'Category', 'Problem / work', 'From', 'Status', 'Done', 'Days', 'Tech hrs', 'Parts', 'Mechanic'], rows, bars: bars('Work orders by where they came from', Object.entries(bySrc), x => String(x)) };
}
async function rpRepreq() {
  const A = aById(), ago = ms => { const m = Math.round(ms / 6e4); return m < 60 ? m + ' min' : m < 1440 ? (m / 60).toFixed(1) + ' h' : (m / 1440).toFixed(1) + ' d'; };
  const L = (await backend.list('wos', [['at', '>=', dayMs(RP.from)], ['at', '<', nextDay(RP.to)]])).filter(w => w.src === 'report' && (!RP.rrW || (RP.rrW === 'field' ? w.where === 'field' : w.where !== 'field')) && (!RP.cat || (A[w.assetId] || {}).cat === RP.cat)).sort((a, b) => a.at - b.at);
  const nm = id => pname(id) || id || '';
  const rows = L.map(w => { const seen = Object.entries(w.seenBy || {}).sort((a, b) => a[1] - b[1]), first = (w.log || []).find(l => l.by !== w.by), team = teamOf(w).map(t => nm(t.pid));
    return { bad: w.where === 'field' && !w.loc, c: [{ t: w.no || '', b: true }, `${day(w.at)} ${t12(w.at)}`, { t: nm(w.by), b: true }, { t: w.unit || '', b: true }, A[w.assetId] ? assetLabel(A[w.assetId]) : '', w.where === 'field' ? 'Field repair' : 'Shop repair',
      (w.desc || w.title || '').split('\n')[0].slice(0, 120), w.where === 'field' ? (w.loc ? { t: '📍 Yes', href: `https://www.google.com/maps/search/?api=1&query=${w.loc.lat},${w.loc.lon}` } : { t: 'No pin', b: true }) : '', (w.notify || []).map(nm).join(', '),
      seen.map(([id, ms]) => `${nm(id)} (${ago(ms - w.at)})`).join(', '), first ? `${nm(first.by)}: ${first.what} (${ago(first.at - w.at)})` : '', team.join(', '), (WO_ST[w.status] || [w.status])[0]] }; });
  const by = {}; L.forEach(w => { by[w.by] = (by[w.by] || 0) + 1; });
  return { title: `Repair requests · ${rangeTxt()}`, file: `Repair requests ${RP.from} to ${RP.to}`,
    notes: [`${L.length} request${L.length === 1 ? '' : 's'} · ${L.filter(w => w.where === 'field').length} field repair · ${L.filter(w => w.where !== 'field').length} shop repair${L.some(w => w.where === 'field' && !w.loc) ? ` · ${L.filter(w => w.where === 'field' && !w.loc).length} field repair with no location pin (red)` : ''}`],
    bars: { title: 'Requests by who sent them', items: Object.entries(by).map(([id, n]) => [nm(id), n]).sort((a, b) => b[1] - a[1]), fmt: v => String(v) },
    cols: ['WO #', 'Sent', 'Sent by', 'Unit', 'Asset', 'Type', 'Problem', 'Location pin', 'Sent to', 'Seen (Got it)', 'First action', 'Assigned to', 'Status'], rows };
}
async function rpMinsp() {
  const A = aById(), L = (await backend.list('minsp', [['at', '>=', dayMs(RP.from)], ['at', '<', nextDay(RP.to)]])).filter(x => (!RP.cat || (A[x.assetId] || {}).cat === RP.cat) && (!RP.au || x.assetId === RP.au)).sort((a, b) => a.at - b.at);
  const wos = allWOs(), bad = x => inspItems(x).filter(i => i.v === 'A' || i.v === 'B');
  RP.inspList = L; RP.inspWos = wos;
  const rows = L.map(x => { const b = bad(x), w = x.woId && wos.find(y => y.id === x.woId);
    return { bad: b.some(i => i.v === 'A') && !w, c: [{ t: inspNoOf(x), b: true }, day(x.at), { t: x.unit, b: true }, A[x.assetId] ? assetLabel(A[x.assetId]) : '', nm(x.by), x.status === 'done' ? 'Finished' : 'Not finished',
      b.length ? { t: `${b.filter(i => i.v === 'A').length} A · ${b.filter(i => i.v === 'B').length} B`, b: b.some(i => i.v === 'A') } : 'All OK', b.map(i => i.t).slice(0, 6).join(', ') + (b.length > 6 ? '…' : ''), x.woNo ? `${x.woNo}${w ? ' · ' + ({ new: 'New', progress: 'In progress', parts: 'Waiting for parts', done: 'Done', closed: 'Closed', cancelled: 'Cancelled' }[w.status] || w.status) : ''}` : (b.length ? 'No work order yet' : '')] }; });
  const nb = L.filter(x => bad(x).length).length;
  return { title: `Maintenance inspections · ${rangeTxt()}`, file: `Maintenance inspections ${RP.from} to ${RP.to}`,
    notes: [`${L.length} inspection${L.length === 1 ? "" : "s"} · ${new Set(L.map(x => x.unit)).size} unit${new Set(L.map(x => x.unit)).size === 1 ? "" : "s"} · ${nb} needed work · ${L.filter(x => bad(x).length && !x.woId).length} with no work order yet`],
    cols: ['Inspection #', 'Date', 'Unit', 'Asset', 'Inspected by', 'Status', 'Needs work', 'Items', 'Work order'], rows,
    extra: L.length ? `<p class="noprint" style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn primary" id="miPrint" type="button">🖨 Print ${L.length === 1 ? 'the inspection' : 'all ' + L.length + ' inspections'}</button><label class="chk" style="margin:0"><input type="checkbox" id="miWo" style="width:auto" ${RP.miWo ? 'checked' : ''}> with their work orders</label></p>` : '' };
}
async function rpPreuse() {
  const A = aById(), pre = (await backend.list('preuse', [['day', '>=', RP.from], ['day', '<=', RP.to]])).sort((a, b) => a.at - b.at);
  const bad = p => p.status !== 'Operational' || (p.fails && p.fails.length) || (p.defects && p.defects.trim());
  const g = RP.pgroup || 'unit';
  if (g === 'defects') {
    const list = pre.filter(bad);
    return { title: `Pre-use defects · ${rangeTxt()}`, file: `Pre-use defects ${RP.from} to ${RP.to}`, notes: [`${list.length} of ${pre.length} inspections found a defect or the unit not fully operational.`],
      cols: ['Date', 'Unit', 'Asset', 'By', 'Status', 'Items', 'Defects', 'Work order'], rows: list.map(p => ({ bad: p.status === 'Non Operational', c: [day(p.at), { t: p.unit, b: true }, A[p.assetId] ? assetLabel(A[p.assetId]) : '', nm(p.by), p.status, (p.fails || []).join(', '), p.defects || '', p.woNo || ''] })) };
  }
  const key = p => g === 'person' ? nm(p.by) : p.unit, m = {};
  pre.forEach(p => { const k = key(p), r = m[k] = m[k] || { n: 0, days: new Set(), bad: 0, units: new Set(), people: new Set(), last: 0 }; r.n++; r.days.add(p.day); if (bad(p)) r.bad++; r.units.add(p.unit); r.people.add(nm(p.by)); r.last = Math.max(r.last, p.at); });
  const nDays = Math.round((nextDay(RP.to) - dayMs(RP.from)) / 864e5);
  const rows = Object.entries(m).sort((a, b) => b[1].n - a[1].n).map(([k, r]) => ({ c: [{ t: k, b: true }, g === 'unit' ? (A[pre.find(p => p.unit === k).assetId] ? assetLabel(A[pre.find(p => p.unit === k).assetId]) : '') : String(r.units.size),
    String(r.n), String(r.days.size), r.bad ? { t: String(r.bad), b: true } : '0', day(r.last), g === 'unit' ? [...r.people].slice(0, 4).join(', ') : [...r.units].slice(0, 6).join(', ')] }));
  return { title: `Pre-use inspections by ${g} · ${rangeTxt()}`, file: `Pre-use by ${g} ${RP.from} to ${RP.to}`,
    notes: [`${pre.length} inspections over ${nDays} days · ${new Set(pre.map(p => p.unit)).size} units · ${new Set(pre.map(p => nm(p.by))).size} people · ${pre.filter(bad).length} with defects`],
    cols: g === 'unit' ? ['Unit', 'Asset', 'Inspections', 'Days inspected', 'With defects', 'Last', 'By'] : ['Person', 'Units', 'Inspections', 'Days', 'With defects', 'Last', 'Units inspected'], rows,
    bars: bars(`Inspections by ${g}`, Object.entries(m).map(([k, r]) => [k, r.n]), x => String(x)) };
}
async function rpFuel() {
  const A = aById(), fuel = (await backend.list('fuel')).filter(f => inR(f.at)).sort((a, b) => a.at - b.at), m = {};
  fuel.forEach(f => { const r = m[f.assetId] = m[f.assetId] || { L: 0, n: 0, odo: [], hrs: [], people: new Set() }; r.L += +f.litres || 0; r.n++; if (f.odo != null) r.odo.push(+f.odo); if (f.hours != null) r.hrs.push(+f.hours); r.people.add(nm(f.by)); });
  const rows = Object.entries(m).sort((a, b) => b[1].L - a[1].L).map(([id, r]) => { const km = r.odo.length > 1 ? Math.max(...r.odo) - Math.min(...r.odo) : null, h = r.hrs.length > 1 ? Math.max(...r.hrs) - Math.min(...r.hrs) : null;
    return { c: [{ t: A[id] ? A[id].unit : id, b: true }, A[id] ? assetLabel(A[id]) : '', String(r.n), n1(r.L), km ? km.toLocaleString() : '', km ? n1(r.L / km * 100) : '', h ? n1(h) : '', [...r.people].join(', ')] }; });
  const L = fuel.reduce((s, f) => s + (+f.litres || 0), 0);
  return { title: `Fuel · ${rangeTxt()}`, file: `Fuel ${RP.from} to ${RP.to}`, notes: [`${fuel.length} fills · ${n1(L)} litres · ${Object.keys(m).length} units`, 'L/100 km uses the lowest and highest odometer in the range (needs 2 or more fills with km). Odometer readings that go backwards make this unreliable.'],
    cols: ['Unit', 'Asset', 'Fills', 'Litres', 'Km in range', 'L/100 km', 'Hours in range', 'Filled by'], rows, bars: bars('Litres by unit', Object.entries(m).map(([id, r]) => [A[id] ? A[id].unit : id, r.L])) };
}
async function rpPO() {
  const pos = allPOs().filter(p => inR(p.at) && !['rejected', 'cancelled'].includes(p.status)), g = RP.pogroup || 'vendor';
  if (g === 'list') return { title: `Purchase orders · ${rangeTxt()}`, file: `POs ${RP.from} to ${RP.to}`, notes: [`${pos.length} POs · ${money$(pos.reduce((s, p) => s + poAmt(p), 0))}`],
    cols: ['PO #', 'Date', 'Vendor', 'Requested by', 'Category', 'Unit', 'Work order', 'Job', 'Amount', 'Status'], rows: pos.sort((a, b) => a.at - b.at).map(p => ({ c: [{ t: p.no, b: true }, day(p.at), p.vendor, nm(p.by), p.cat || '', p.unit || '', p.woNo || '', p.job || '', { t: money$(poAmt(p)), csv: poAmt(p).toFixed(2) }, (PO_ST[p.status] || [p.status])[0]] })) };
  const key = p => g === 'vendor' ? p.vendor : g === 'category' ? p.cat || 'Other' : g === 'unit' ? p.unit || '(no unit)' : g === 'person' ? nm(p.by) : g === 'job' ? p.job || '(no job)' : mName(mKey(p.at)), m = {};
  pos.forEach(p => { const r = m[key(p)] = m[key(p)] || { n: 0, spent: 0, open: 0, books: 0 }; r.n++; if (p.status === 'pending') r.open += poAmt(p); else r.spent += poAmt(p); if (p.status === 'received') r.books++; });
  const rows = Object.entries(m).sort((a, b) => b[1].spent - a[1].spent).map(([k, r]) => ({ c: [{ t: k, b: true }, String(r.n), { t: money$(r.spent), csv: r.spent.toFixed(2) }, r.open ? { t: money$(r.open), csv: r.open.toFixed(2) } : '', r.books ? String(r.books) : ''] }));
  const sp = pos.filter(p => p.status !== 'pending').reduce((s, p) => s + poAmt(p), 0);
  return { title: `Purchasing by ${g} · ${rangeTxt()}`, file: `Purchasing by ${g} ${RP.from} to ${RP.to}`,
    notes: [`${pos.length} POs · ${money$(sp)} approved or received · ${money$(pos.filter(p => p.status === 'pending').reduce((s, p) => s + poAmt(p), 0))} waiting for approval · ${pos.filter(p => p.status === 'received').length} received, not yet entered in QuickBooks`],
    cols: [{ vendor: 'Vendor', category: 'Category', unit: 'Unit', person: 'Requested by', job: 'Job / site', month: 'Month' }[g], 'POs', 'Spent', 'Waiting for approval', 'To enter in QB'], rows,
    bars: bars(`Spend by ${g}`, Object.entries(m).map(([k, r]) => [k, r.spent]), money$) };
}
async function rpSafety() {
  const from = dayMs(RP.from), to = nextDay(RP.to), L = await loadVisits(from, to), vs = L.inRange.filter(v => v.status === 'done' && (routeById(v.routeId) || {}).plan !== 'checks');
  const nl = await backend.list('nlog', [['day', '>=', RP.from], ['day', '<=', RP.to]]), pre = await backend.list('preuse', [['day', '>=', RP.from], ['day', '<=', RP.to]]);
  const m = {}, row = n => m[n] = m[n] || { visits: 0, flha: 0, nflha: 0, tb: 0, daily: 0, pre: 0 };
  vs.forEach(v => (v.crew || [v.startBy]).forEach(id => { const r = row(nm(id)); r.visits++; if (flhaOk(v.flha)) r.flha++; }));
  nl.forEach(x => { if (x.kind === 'flha') (x.d.crew && x.d.crew.length ? x.d.crew : [x.by]).forEach(n => row(n).nflha++); if (x.kind === 'toolbox') row(x.by).tb++; if (x.kind === 'daily') row(x.by).daily++; });
  pre.forEach(p => row(nm(p.by)).pre++);
  const rows = Object.entries(m).sort((a, b) => a[0].localeCompare(b[0])).map(([k, r]) => ({ bad: r.visits && r.flha < r.visits, c: [{ t: k, b: true }, String(r.visits), r.visits ? `${r.flha} (${Math.round(r.flha / r.visits * 100)}%)` : '', String(r.nflha || ''), String(r.pre || ''), String(r.tb || ''), String(r.daily || '')] }));
  const tb = nl.filter(x => x.kind === 'toolbox');
  return { title: `Safety & compliance by person · ${rangeTxt()}`, file: `Safety ${RP.from} to ${RP.to}`,
    notes: [`HL: ${vs.length} site visits, ${vs.filter(v => flhaOk(v.flha)).length} with an FLHA · Nektar: ${nl.filter(x => x.kind === 'flha').length} FLHAs, ${nl.filter(x => x.kind === 'daily').length} daily logs, ${tb.length} toolbox meetings · ${pre.length} pre-use inspections`,
      tb.length ? 'Toolbox topics: ' + [...new Set(tb.flatMap(x => x.d.topics))].slice(0, 8).join('; ') : '', 'Rows in red: site visits in HL without a completed FLHA. Nektar FLHAs count each crew member listed on them.'],
    cols: ['Person', 'HL site visits', 'HL visits with FLHA', 'Nektar FLHAs', 'Pre-use inspections', 'Toolbox meetings led', 'Nektar daily logs'], rows };
}
// Shifts & sites: each clock-in to clock-out, with the field tickets the person was on inside that shift (no time coding by the crew).
// Paid time is allocated to job codes: time on site goes to that site's job code, and travel / other time in the shift is shared out
// in proportion to the time on site. A shift with no field tickets goes to "Shop / no site".
const NOJOB = 'Shop / no site';
async function rpShifts() {
  const from = dayMs(RP.from), to = nextDay(RP.to), hm = ms => { const m = Math.max(0, Math.round(ms / 60000)); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; }, hrs = ms => Math.round(ms / 36e3) / 100;
  const punches = (await backend.list('punches', [['inMs', '>=', from - 864e5], ['inMs', '<', to]])).filter(p => p.status !== 'deleted' && p.inMs >= from && p.inMs < to && (!RP.person || p.personId === RP.person) && !(p.req && p.req.ok === false));
  const L = await loadVisits(from - 864e5, to + 864e5), done = L.all.filter(v => v.status === 'done' && v.endMs);
  const rates = Object.fromEntries((await backend.list('payrates').catch(() => [])).map(r => [r.id, +r.rate || 0]));
  const pin = p => p.payIn || p.inMs, pout = p => p.outMs || Date.now(), jobOf = v => (S.sites[v.siteId] || {}).jobCode || '(site has no job code)';
  const mine = id => done.filter(v => (v.crew && v.crew.length ? v.crew : [v.startBy]).includes(id));
  const rows = [], used = new Set(), J = {}; let tShift = 0, tSite = 0, nShift = 0;
  const addJ = (job, pid, direct, share) => { const j = J[job] = J[job] || { direct: 0, share: 0, cost: 0, people: new Set(), sites: new Set() }; j.direct += direct; j.share += share; j.cost += (direct + share) / 36e5 * (rates[pid] || 0); j.people.add(pid); };
  punches.sort((a, b) => pname(a.personId).localeCompare(pname(b.personId)) || a.inMs - b.inMs);
  for (const p of punches) {
    const a = pin(p), b = pout(p), vs = mine(p.personId).filter(v => v.startMs < b + 10 * 60e3 && v.endMs > a - 10 * 60e3).sort((x, y) => x.startMs - y.startMs);
    vs.forEach(v => used.add(p.personId + '|' + v.id));
    const site = vs.reduce((s, v) => s + onMs(v), 0), shift = b - a, other = Math.max(0, shift - site); tShift += shift; tSite += site; nShift++;
    const byJob = {}; vs.forEach(v => { byJob[jobOf(v)] = (byJob[jobOf(v)] || 0) + onMs(v); (J[jobOf(v)] = J[jobOf(v)] || { direct: 0, share: 0, cost: 0, people: new Set(), sites: new Set() }).sites.add((S.sites[v.siteId] || {}).name || v.siteId); });
    if (site) Object.entries(byJob).forEach(([job, ms]) => addJ(job, p.personId, ms, other * ms / site)); else addJ(NOJOB, p.personId, 0, shift);
    rows.push({ sub: true, c: [{ t: pname(p.personId), b: true }, day(a), { t: t12(a) + (p.payIn ? ' (paid from)' : ''), b: true }, { t: p.outMs ? t12(b) + (dateVal(new Date(b)) !== dateVal(new Date(a)) ? ' next day' : '') : 'on the clock', b: true },
      { t: hm(shift), b: true }, `${vs.length} site${vs.length === 1 ? '' : 's'}`, Object.keys(byJob).length ? Object.entries(byJob).map(([j, ms]) => `${j} ${hm(ms + (site ? other * ms / site : 0))}`).join(', ') : NOJOB, hm(site), hm(other), shift ? Math.round(site / shift * 100) + '%' : '',
      [p.inAt ? 'In: ' + p.inAt : p.src === 'office' ? 'Added by office' : '', p.outAt ? 'Out: ' + p.outAt : '', (p.edits || []).length ? 'Edited' : ''].filter(Boolean).join(' · ')] });
    let prev = a;
    for (const v of vs) {
      const s = S.sites[v.siteId] || {}, r = routeById(v.routeId) || {}, out = v.startMs < a ? 'Started before clock-in' : v.endMs > b ? 'Ended after clock-out' : '';
      rows.push({ v, bad: !!out, c: ['', '', t12(v.startMs), t12(v.endMs), '', { t: s.name || v.siteId, b: true }, s.jobCode || '', hmonMs(v), v.startMs > prev ? hm(v.startMs - prev) + ' before' : '', '', [out, r.label || ''].filter(Boolean).join(' · ')] });
      prev = Math.max(prev, v.endMs);
    }
    if (vs.length && b > prev) rows.push({ c: ['', '', '', '', '', { t: 'After last site', i: true }, '', '', hm(b - prev), '', 'Back to the shop, unloading, end of shift'] });
  }
  const loose = done.filter(v => v.startMs >= from && v.startMs < to).flatMap(v => (v.crew && v.crew.length ? v.crew : [v.startBy]).filter(id => (!RP.person || id === RP.person) && !used.has(id + '|' + v.id)).map(id => ({ id, v })));
  if (loose.length) {
    rows.push({ sub: true, c: [{ t: 'Field tickets outside any clocked shift', b: true }, '', '', '', '', String(loose.length), '', '', '', '', 'Forgot to clock in? Check the timesheet. Not allocated to job codes.'] });
    loose.sort((x, y) => x.v.startMs - y.v.startMs).forEach(({ id, v }) => rows.push({ bad: true, v, c: [pname(id), day(v.startMs), t12(v.startMs), t12(v.endMs), '', (S.sites[v.siteId] || {}).name || v.siteId, jobOf(v), hmonMs(v), '', '', (routeById(v.routeId) || {}).label || ''] }));
  }
  // Labour by job code.
  const jobs = Object.entries(J).sort((a, b) => (b[1].direct + b[1].share) - (a[1].direct + a[1].share)), anyRate = Object.values(rates).some(r => r > 0);
  rows.push({ sub: true, c: [{ t: 'Labour by job code', b: true }, '', '', '', { t: 'Paid hrs', b: true }, { t: 'Sites', b: true }, { t: 'Job code', b: true }, { t: 'On site', b: true }, { t: 'Travel / other', b: true }, '', { t: anyRate ? 'Labour $ (base wage)' : 'People', b: true }] });
  for (const [job, j] of jobs) rows.push({ c: ['', '', '', '', { t: String(hrs(j.direct + j.share)), b: true, csv: hrs(j.direct + j.share).toFixed(2) }, [...j.sites].join(', '), { t: job, b: true }, hm(j.direct), hm(j.share), '', anyRate ? { t: '$' + j.cost.toFixed(2), csv: j.cost.toFixed(2) } : [...j.people].map(pname).join(', ')] });
  const noRate = [...new Set(punches.map(p => p.personId))].filter(id => !rates[id]);
  return { title: `Shifts & sites · ${RP.person ? pname(RP.person) + ' · ' : ''}${day(from)}${RP.to !== RP.from ? ' to ' + day(to - 1) : ''}`, file: `Shifts and sites ${RP.from} to ${RP.to}`,
    notes: [`${nShift} shifts · ${hm(tShift)} paid (clock in to clock out) · ${hm(tSite)} on site (field tickets) · ${hm(tShift - tSite)} travel, loading and other · ${tShift ? Math.round(tSite / tShift * 100) : 0}% of paid time on site`,
      'Job codes: time on site goes to that site’s job code; travel and other time in the shift is shared out in proportion to time on site. A shift with no field tickets goes to “' + NOJOB + '”.',
      anyRate ? `Labour $ = allocated hours × each person’s base wage (Time tab → People). Overtime premium isn’t included.${noRate.length ? ' No wage set for: ' + noRate.map(pname).join(', ') + '.' : ''}` : 'Set wages in Time tab → People (office only) to see labour dollars by job code.'],
    cols: ['Person', 'Date', 'In / site start', 'Out / site end', 'Paid', 'Site', 'Job code', 'On site', 'Travel / gap', 'On site %', 'Route / notes'], rows,
    bars: { title: 'Paid hours by job code', items: jobs.slice(0, 12).map(([job, j]) => [job, hrs(j.direct + j.share)]), fmt: n => n.toFixed(2) + ' h' } };
}
// Dispatch summary: one block per site, each visit by date, then the site's counts.
const SVC_SHORT = { 'Snow plowing': 'Plow', 'Snow plowing (drive lanes)': 'Drive lanes', 'Sidewalk snow clearing': 'Sidewalks', 'Sanding / ice control': 'Sanding', 'Site inspection': 'Site checks', 'Site check & touch-up': 'Touch-ups', 'Ice melt application': 'Ice melt', 'Snow & ice service': 'Snow & ice' };
const visitSvcs = v => { const ev = evById(v.eventId), r = rFor(routeById(v.routeId), v.siteId); return (ev && ev.touch ? [SVC_LONG.touch] : r ? svcLines(r, v.startMs) : (v.svc ? v.svc.split(' + ') : ['Snow & ice service'])).map(x => SVC_SHORT[x] || x); };
async function rpSummary() {
  if (RP.dTo < RP.dFrom) RP.dTo = RP.dFrom;
  const from = dayMs(RP.dFrom), to = nextDay(RP.dTo), L = await loadVisits(from, to), q = (RP.sq || '').toLowerCase().split(/\s+/).filter(Boolean);
  const siteOf = v => S.sites[v.siteId] || { id: v.siteId || 'x-' + (v.siteName || ''), name: v.siteName || 'Unknown site' }, clientOf = st => st.billTo || st.owner || '';
  let vs = L.inRange.filter(v => v.status === 'done');
  if (RP.plan) vs = vs.filter(v => { const ev = evById(v.eventId), r = routeById(v.routeId); return RP.plan === '__touch' ? !!(ev && ev.touch) : RP.plan === '__manual' ? !r : r && r.plan === RP.plan && !(ev && ev.touch); });
  if (RP.client) vs = vs.filter(v => clientOf(siteOf(v)) === RP.client);
  if (q.length) vs = vs.filter(v => { const st = siteOf(v); return q.every(w => [st.name, clientOf(st), st.jobCode].join(' ').toLowerCase().includes(w)); });
  const by = {}; vs.forEach(v => { const st = siteOf(v); (by[st.id] = by[st.id] || { st, vs: [] }).vs.push(v); });
  let groups = Object.values(by);
  const srt = { name: (a, b) => a.st.name.localeCompare(b.st.name), most: (a, b) => b.vs.length - a.vs.length || a.st.name.localeCompare(b.st.name), client: (a, b) => clientOf(a.st).localeCompare(clientOf(b.st)) || a.st.name.localeCompare(b.st.name), job: (a, b) => String(a.st.jobCode || 'zzz').localeCompare(String(b.st.jobCode || 'zzz'), undefined, { numeric: true }) }[RP.sort || 'name'];
  groups.sort(RP.gclient ? (a, b) => (clientOf(a.st) || 'zzz').localeCompare(clientOf(b.st) || 'zzz') || srt(a, b) : srt);
  // Ice melt is billed by the kg, so the per-site totals are in kg (bags × the bag weight set in Contract billing).
  const cnt = list => { const c = {}; let bags = 0, min = 0; list.forEach(v => { visitSvcs(v).forEach(x => { c[x] = (c[x] || 0) + 1; }); bags += meltBags(v.melt); if (v.endMs) min += onMs(v) / 6e4; }); return { c, bags, kg: Math.round(bags * meltBagKg() * 10) / 10, hrs: min / 60, n: list.length }; };
  const cntTxt = k => `${k.n} visit${k.n === 1 ? '' : 's'}${Object.keys(k.c).length ? ' · ' + Object.entries(k.c).map(([x, n]) => `${x} ${n}`).join(' · ') : ''}${k.kg ? ` · ice melt ${k.kg.toLocaleString('en-CA')} kg` : ''}`;
  const rows = []; let lastClient = null;
  for (const g of groups) {
    g.vs.sort((a, b) => a.startMs - b.startMs);
    if (RP.gclient && clientOf(g.st) !== lastClient) { lastClient = clientOf(g.st); rows.push({ sub: true, c: [{ t: lastClient || 'No client', b: true }, '', '', '', '', ''] }); }
    rows.push({ sub: true, c: [{ t: g.st.name + (g.st.jobCode ? ` (${g.st.jobCode})` : ''), b: true }, clientOf(g.st), '', '', '', ''] });
    g.vs.forEach(v => { const ev = evById(v.eventId), r = routeById(v.routeId);
      rows.push({ v, c: [day(v.startMs), [ev ? ev.name : '', r ? r.label : v.daily ? '🗓️ Daily task' : v.crewTk ? 'Crew field ticket' : 'Manual ticket'].filter(Boolean).join(' · '), visitSvcs(v).join(', '), (v.crew || [v.startBy]).map(pname).join(', '), meltText(v), { t: ticketNo(v), vid: v.id }] }); });
    rows.push({ c: [{ t: 'Count', b: true }, '', { t: cntTxt(cnt(g.vs)), b: true }, '', '', ''] });
  }
  const all = cnt(vs);
  RP.sumData = { groups, cnt, cntTxt, clientOf, all };
  return { title: `Dispatch summary · ${day(from)}${RP.dTo !== RP.dFrom ? ' to ' + day(to - 1) : ''}${RP.client ? ' · ' + RP.client : ''}`, file: `Dispatch summary ${RP.dFrom} to ${RP.dTo}`,
    notes: [`${groups.length} site${groups.length === 1 ? '' : 's'} · ${cntTxt(all)}`],
    extra: groups.length ? '<p class="noprint" style="margin-top:8px"><button class="btn primary" id="smPrint" type="button">🖨 Print summary (with logo)</button></p>' : '',
    cols: ['Date', 'Event · route', 'Services', 'Crew', 'Ice melt', 'Field ticket'], rows, visits: vs };
}
// The printed dispatch summary: a cover band with the totals, a one-line-per-site summary table, then each site's visits by date with its count.
const SUM_CSS = `<style>
  .sm-band{display:flex;gap:0;border:1px solid #c9d3cb;border-radius:6px;overflow:hidden;margin:10px 0 4px}.sm-band div{flex:1;padding:8px 10px;border-left:1px solid #c9d3cb}.sm-band div:first-child{border-left:0;background:#20412a;color:#fff}
  .sm-band b{display:block;font-size:20px;line-height:1.1}.sm-band span{font-size:9.5px;text-transform:uppercase;letter-spacing:.06em;opacity:.8}
  .sm-filt{font-size:10px;color:#5b6a77;margin:0 0 6px}
  .sm-t{width:100%;border-collapse:collapse;font-size:10.5px}.sm-t th{background:#eef3ef;border-bottom:2px solid #2f6b3a;text-align:left;padding:4px 6px;font-size:9.5px;text-transform:uppercase;letter-spacing:.04em;color:#20412a}
  .sm-t td{padding:4px 6px;border-bottom:1px solid #e3e8ec;vertical-align:top}.sm-t tr:nth-child(even) td{background:#fafbfa}.sm-t .n{text-align:right;font-variant-numeric:tabular-nums}
  .sm-t tfoot td{border-top:2px solid #2f6b3a;font-weight:700;background:#eef3ef}
  .sm-cl{margin:14px 0 4px;padding:5px 10px;background:#20412a;color:#fff;font-weight:700;font-size:12px;border-radius:4px;break-after:avoid}
  .sm-site{break-inside:avoid;margin:10px 0 12px;border:1px solid #c9d3cb;border-radius:6px;overflow:hidden}
  .sm-sh{display:flex;justify-content:space-between;gap:10px;padding:6px 10px;background:#eef3ef;border-bottom:2px solid #2f6b3a}.sm-sh b{font-size:12.5px;color:#20412a}.sm-sh .m{font-size:10px;color:#4a5a68;text-align:right}
  .sm-site .sm-t th{background:#fff;border-bottom:1px solid #c9d3cb}
  .sm-site .sm-t tfoot td,.sm-t tr.sm-tot td{border-top:2px solid #2f6b3a;border-bottom:0;font-weight:700;color:#20412a;background:#eef3ef;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .sm-cnt{display:flex;flex-wrap:wrap;gap:5px;align-items:center;padding:6px 10px;background:#f6f8f7;border-top:1px solid #c9d3cb;font-size:10.5px}
  .sm-cnt .lb{font-weight:700;color:#20412a;margin-right:4px}.sm-pill{display:inline-block;padding:1px 8px;border-radius:9px;background:#fff;border:1px solid #9fc5a8;color:#20412a;font-weight:600}
  .sm-pill.k{background:#20412a;border-color:#20412a;color:#fff}
  h2.sm-h{font-size:13px;margin:16px 0 6px;padding:3px 8px;background:#eef3ef;color:#20412a;border-left:4px solid #2f6b3a}
</style>`;
function summaryPrint(o) {
  const D = RP.sumData; if (!D || !o) return;
  const svcKeys = Object.entries(D.all.c).sort((a, b) => b[1] - a[1]).map(x => x[0]), shown = svcKeys.slice(0, 5);
  const evs = new Set(D.groups.flatMap(g => g.vs.map(v => v.eventId)).filter(Boolean)).size;
  const hrs = h => h.toFixed(1), bags = b => b ? (Math.round(b * meltBagKg() * 10) / 10).toLocaleString('en-CA') + ' kg' : '–';
  const filt = [RP.client ? 'Client: ' + RP.client : 'All clients', RP.plan ? 'Route type: ' + (RP.plan === '__touch' ? 'Site checks & touch-ups' : RP.plan === '__manual' ? 'Manual / crew field tickets' : (PLANS[RP.plan] || {}).label || RP.plan) : 'All route types',
    'Sorted by ' + ({ name: 'site name', most: 'most visits', client: 'client', job: 'job code' }[RP.sort || 'name']), RP.gclient ? 'grouped by client' : '', RP.sq ? `search “${RP.sq}”` : ''].filter(Boolean).join(' · ');
  const period = o.title.replace(/^Dispatch summary · /, '').replace(/ · .*$/, '');
  // One line per site
  let lastC = null;
  const sumRows = D.groups.map((g, i) => { const k = D.cnt(g.vs), c = D.clientOf(g.st);
    const head = RP.gclient && c !== lastC ? (lastC = c, `<tr><td colspan="${4 + shown.length}" style="background:#20412a;color:#fff;font-weight:700">${esc(c || 'No client')}</td></tr>`) : '';
    return head + `<tr><td><b>${esc(g.st.name)}</b></td>${RP.gclient ? '' : `<td>${esc(c)}</td>`}<td>${esc(g.st.jobCode || '')}</td><td class="n"><b>${k.n}</b></td>${shown.map(x => `<td class="n">${k.c[x] || ''}</td>`).join('')}<td class="n">${bags(k.bags)}</td></tr>`; }).join('');
  const cols = RP.gclient ? 4 : 5;
  const site = g => { const k = D.cnt(g.vs), c = D.clientOf(g.st), ad = addrList(g.st.addresses || []);
    return `<div class="sm-site"><div class="sm-sh"><div><b>${esc(g.st.name)}</b>${g.st.jobCode ? ` <span style="color:#4a5a68">· Job ${esc(g.st.jobCode)}</span>` : ''}<div style="font-size:10px;color:#4a5a68">${esc(ad.join(' / '))}</div></div><div class="m">${esc(c)}${g.st.billTo && g.st.billTo !== g.st.owner ? '<br>Bill to: ' + esc(g.st.billTo) : ''}</div></div>
      <table class="sm-t"><thead><tr><th style="width:15%">Date</th><th style="width:24%">Event · route</th><th>Services</th><th style="width:17%">Crew</th><th style="width:10%">Ice melt</th><th style="width:14%">Ticket</th></tr></thead><tbody>
      ${g.vs.map(v => { const ev = evById(v.eventId), r = routeById(v.routeId); return `<tr><td>${esc(day(v.startMs))}</td><td>${esc([ev ? ev.name : '', r ? r.label : v.daily ? '🗓️ Daily task' : v.crewTk ? 'Crew field ticket' : 'Manual ticket'].filter(Boolean).join(' · '))}</td><td>${esc(visitSvcs(v).join(', '))}</td><td>${esc((v.crew || [v.startBy]).map(pname).join(', '))}</td><td>${esc(meltText(v))}</td><td style="white-space:nowrap;font-size:9.5px">${esc(ticketNo(v))}</td></tr>`; }).join('')}</tbody>
</table>
      <div class="sm-cnt"><span class="lb">Summary for ${esc(g.st.name)}:</span><span class="sm-pill k">${k.n} visit${k.n === 1 ? '' : 's'}</span>${Object.entries(k.c).map(([x, n]) => `<span class="sm-pill">${esc(x)} ${n}</span>`).join('')}<span class="sm-pill${k.kg ? ' k' : ''}">Ice melt ${k.kg ? k.kg.toLocaleString('en-CA') + ' kg' : 'none'}</span></div></div>`; };
  let lc = null;
  const detail = D.groups.map(g => { const c = D.clientOf(g.st); const h = RP.gclient && c !== lc ? (lc = c, `<div class="sm-cl">${esc(c || 'No client')}</div>`) : ''; return h + site(g); }).join('');
  pkPrint(o.title, SUM_CSS + `<section class="pg">${pkHeader('Dispatch summary', esc(period))}
    <p class="sm-filt">${esc(filt)}</p>
    <h2 class="sm-h">Visits by site</h2>${detail}
    <p class="foot">Completed visits recorded in the HL app, ${esc(period)}. Counts are per site for the period. Ice melt in kg (one ${esc(String(meltBagKg()))} kg bag = 50 lb). Printed ${esc(day(Date.now()))}.</p></section>`);
}
// Visits in the From–To days, for one person and/or one site.
async function pickVisits(doneOnly) {
  if (RP.dTo < RP.dFrom) RP.dTo = RP.dFrom;
  const from = dayMs(RP.dFrom), to = nextDay(RP.dTo), L = await loadVisits(from, to);
  let vs = L.inRange.filter(v => !doneOnly || v.status === 'done');
  if (RP.person) vs = vs.filter(v => (v.crew || [v.startBy]).includes(RP.person));
  if (RP.siteId) vs = vs.filter(v => v.siteId === RP.siteId);
  const sub = `${day(from)}${RP.dTo !== RP.dFrom ? ' to ' + day(to - 1) : ''}${RP.person ? ' · ' + pname(RP.person) : ''}${RP.siteId ? ' · ' + ((S.sites[RP.siteId] || {}).name || '') : ''}`;
  return { vs: vs.sort((a, b) => a.startMs - b.startMs), sub, from, to };
}
async function rpTickets() {
  const { vs, sub } = await pickVisits(true), per = {};
  vs.forEach(v => (v.crew || [v.startBy]).forEach(id => { per[id] = (per[id] || 0) + 1; }));
  const rows = vs.map(v => { const site = S.sites[v.siteId] || { name: v.siteName || v.siteId }, r = routeById(v.routeId), ev = evById(v.eventId);
    return { v, c: [day(v.startMs), t12(v.startMs), { t: site.name, b: true }, site.jobCode || '', [ev ? ev.name : '', r ? r.label : v.daily ? '🗓️ Daily task' : v.manual ? 'Manual ticket' : ''].filter(Boolean).join(' · '), (v.crew || [v.startBy]).map(pname).join(', '),
      v.endMs ? Math.round(onMs(v) / 60000) : '', flhaOk(v.flha) ? 'Yes' : (r || {}).plan === 'checks' ? 'Not needed' : { t: 'No', b: true }, { t: ticketNo(v), vid: v.id }] }; });
  const sites = new Set(vs.map(v => v.siteId));
  return { title: 'Field tickets · ' + sub, file: `Field tickets ${RP.dFrom} to ${RP.dTo}`,
    notes: [`${vs.length} field ticket${vs.length === 1 ? '' : 's'} at ${sites.size} site${sites.size === 1 ? '' : 's'}`, !RP.person && Object.keys(per).length ? 'By person: ' + Object.entries(per).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${pname(id)} ${n}`).join(' · ') : ''],
    cols: ['Date', 'Start', 'Site', 'Job code', 'Event · route', 'Crew', 'Min on site', 'FLHA', 'Field ticket'], rows, visits: vs };
}
// Site photos: photos/{visitId}~{slot}, looked up 30 visits at a time.
const PH_MAX = 300;
async function rpPhotos() {
  const { vs: all, sub } = await pickVisits(false), vs = all.slice(-PH_MAX), got = {};
  for (let i = 0; i < vs.length; i += 30) for (const ph of await backend.list('photos', [['visitId', 'in', vs.slice(i, i + 30).map(v => v.id)]])) if (ph.img) got[ph.id] = ph;
  const items = vs.map(v => ({ v, ph: PHOTO_SLOTS.map(([k, t]) => got[v.id + '~' + k] && { ...got[v.id + '~' + k], t }).filter(Boolean) })).filter(x => x.ph.length).reverse();
  S.phOut = { items, sub };
  const n = items.reduce((a, x) => a + x.ph.length, 0);
  const byDay = {}; items.forEach(x => (byDay[day(x.v.startMs)] = byDay[day(x.v.startMs)] || []).push(x));
  const extra = !items.length ? '<p class="muted">No photos found for these filters.</p>' : `<p class="noprint" style="margin:6px 0 10px"><button class="btn" id="phPrint" type="button">🖨 Print these photos (${n})</button></p>`
    + Object.entries(byDay).map(([d, xs]) => `<h3 style="margin:14px 0 6px">${esc(d)}</h3><div class="phgal">${xs.map(x => { const site = S.sites[x.v.siteId] || { name: x.v.siteName || '' }, i = items.indexOf(x);
      return `<div class="phcard"><div class="small"><b>${esc(site.name)}</b> · ${esc(t12(x.v.startMs))}${x.v.status === 'done' ? ` · <button class="link" type="button" data-tk="${esc(x.v.id)}">${esc(ticketNo(x.v))}</button>` : ''}<br><span class="muted">${esc((x.v.crew || [x.v.startBy]).map(pname).join(', '))}</span></div>
        <div class="phthumbs">${x.ph.map((p, j) => `<button type="button" data-phbig="${i}.${j}" title="${esc(p.t)}"><img src="${p.img}" alt="${esc(p.t)}" loading="lazy"></button>`).join('')}</div></div>`; }).join('')}</div>`).join('');
  return { title: 'Site photos · ' + sub, notes: [`${n} photo${n === 1 ? '' : 's'} from ${items.length} site visit${items.length === 1 ? '' : 's'}`, all.length > PH_MAX ? `Showing the latest ${PH_MAX} visits: pick fewer days, a site or a person to see older ones.` : ''],
    cols: [], rows: [], visits: items.map(x => x.v).filter(v => v.status === 'done'), extra };
}
function phBig(i, j) {
  const P = S.phOut; if (!P) return; const flat = P.items.flatMap((x, a) => x.ph.map((p, b) => [a, b])), k = flat.findIndex(([a, b]) => a === i && b === j);
  const x = P.items[i], p = x.ph[j], site = S.sites[x.v.siteId] || { name: x.v.siteName || '' };
  const d = dialog(`${site.name} · ${p.t}`, `<img src="${p.img}" alt="" style="width:100%;max-height:70vh;object-fit:contain;background:#000;border-radius:6px"><p class="small muted">${esc(dayTime(x.v.startMs))} · ${esc((x.v.crew || [x.v.startBy]).map(pname).join(', '))} · photo ${k + 1} of ${flat.length}</p>`,
    [...(k > 0 ? [{ label: '← Previous', run: () => phBig(...flat[k - 1]) }] : []), ...(k < flat.length - 1 ? [{ label: 'Next →', run: () => phBig(...flat[k + 1]) }] : []), { label: 'Close', cls: 'primary' }]);
  return d;
}
function phPrint() {
  const P = S.phOut; if (!P || !P.items.length) return;
  pkPrint('Site photos', `<section class="pg">${pkHeader('Site photos', esc(P.sub))}<style>.pv{break-inside:avoid;margin:10px 0 14px}.pv h3{font-size:12px;margin:0 0 4px}.pv .g{display:grid;grid-template-columns:1fr 1fr;gap:6px}.pv figure{margin:0}.pv img{width:100%;height:230px;object-fit:cover;border:1px solid #c9d3cb;border-radius:3px}.pv figcaption{font-size:9.5px;color:#5b6a77}</style>
    ${P.items.map(x => { const site = S.sites[x.v.siteId] || { name: x.v.siteName || '' };
      return `<div class="pv"><h3>${esc(site.name)}${site.jobCode ? ' (' + esc(site.jobCode) + ')' : ''} · ${esc(dayTime(x.v.startMs))} · ${esc((x.v.crew || [x.v.startBy]).map(pname).join(', '))}${x.v.status === 'done' ? ' · ' + esc(ticketNo(x.v)) : ''}</h3>
        <div class="g">${x.ph.map(p => `<figure><img src="${p.img}" alt=""><figcaption>${esc(p.t)}</figcaption></figure>`).join('')}</div></div>`; }).join('')}</section>`);
}
const PRE_OPTS = [[0, 'Don’t print them in full'], [30, 'Last 30 days'], [90, 'Last 3 months'], [365, 'Last 12 months'], [-1, 'All of them']];
async function rpAcards() {
  const L = assetList().filter(a => a.unit && (RP.au ? a.id === RP.au : !RP.cat || a.cat === RP.cat)).sort((a, b) => String(a.unit).localeCompare(String(b.unit), undefined, { numeric: true }));
  RP.acList = L;
  return { title: `Asset cards · ${RP.au && L[0] ? L[0].unit : RP.cat || 'All units'}`, file: 'Asset cards',
    notes: [`${L.length} unit${L.length === 1 ? '' : 's'}${RP.ah ? ' · with full history' : ''}${RP.ad ? ' · with insurance and registration' : ''}${RP.pkg ? ' · every work order in full' : ''}${RP.pre ? ' · pre-use inspections in full (' + (PRE_OPTS.find(x => String(x[0]) === String(RP.pre)) || [0, ''])[1].toLowerCase() + ')' : ''}`],
    extra: L.length ? `<p class="noprint" style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" id="acPrint" type="button">🖨 Print ${L.length === 1 ? 'asset card' : L.length + ' asset cards'}</button>${RP.au ? '' : '<button class="btn" id="acNotes" type="button">🖨 Asset list with notes</button>'}</p>` : '',
    cols: ['Unit', 'Category', 'Year / make / model', 'Serial / VIN', 'Plate', 'Status'], rows: L.map(a => ({ c: [{ t: a.unit, b: true }, a.cat || '', assetLabel(a), a.vin || '', a.plate || '', a.status || ''] })) };
}
// Safety meeting minutes: the meetings in the range, each with a Print link; Print the minutes prints them all.
async function rpMtgMin() {
  const ms = await meetingsIn(RP.dFrom, RP.dTo); S.mtgRecs = Object.fromEntries(ms.map(m => [m.r.id, m.r]));
  return { title: `Safety meeting minutes · ${day(new Date(RP.dFrom + 'T12:00').getTime())}${RP.dTo !== RP.dFrom ? ' to ' + day(new Date(RP.dTo + 'T12:00').getTime()) : ''}`, file: `Safety meetings ${RP.dFrom} to ${RP.dTo}`, mtgs: ms.map(m => m.r.id),
    notes: [ms.length ? `${ms.length} meeting${ms.length === 1 ? '' : 's'} · ${ms.filter(m => m.signed < m.att).length} still waiting on signatures` : 'No safety meetings in this range.'],
    cols: ['Date', 'Location', 'Facilitator', 'Attended', 'Signed', 'Topics covered', 'Action items', ''],
    rows: ms.map(m => ({ bad: m.signed < m.att, c: [day(new Date(m.date + 'T12:00').getTime()), m.loc, m.fac, String(m.att), m.signed < m.att ? { t: `${m.signed} of ${m.att}`, b: true } : `All ${m.att}`, m.topics.join('; '), String(m.acts || ''), { t: '🖨 Minutes', mtg: m.r.id, csv: '' }] })) };
}
const QCR = { good: ['✓ Good', '#1e7b45'], touch: ['⚠ Touch-up needed', '#b45309'], redo: ['✗ Redo', '#b42318'] };
async function qcPhoto(id) { try { const x = await backend.get('qcimg/' + id); if (x && x.img) { const w = docWin(); if (w) { w.document.write(`<title>Quality check photo</title><img src="${x.img}" style="max-width:100%">`); w.document.close(); } } else toast('No photo saved', 'bad'); } catch (e) { toast(errText(e), 'bad'); } }
// Quality checks report: every supervisor check in a date range, by site and crew.
async function rpQc() {
  const from = new Date(RP.dFrom + 'T00:00').getTime(), to = new Date(RP.dTo + 'T00:00').getTime() + 864e5;
  const cs = (await backend.list('qchecks', [['at', '>=', from], ['at', '<', to]])).sort((a, b) => a.at - b.at); S.qcRows = cs;
  const n = k => cs.filter(c => c.rating === k).length;
  return { title: `Quality checks · ${day(from)}${RP.dTo !== RP.dFrom ? ' to ' + day(to - 1) : ''}`, file: `Quality checks ${RP.dFrom} to ${RP.dTo}`,
    notes: [cs.length ? `${cs.length} check${cs.length === 1 ? '' : 's'} · ✓ ${n('good')} good · ⚠ ${n('touch')} touch-up · ✗ ${n('redo')} redo` : 'No quality checks in this range.', 'Internal only: not on field tickets or invoices.'],
    cols: ['Date', 'Checked', 'Site', 'Route', 'Crew', 'Done at', 'Checked by', 'Result', 'Missed', 'Note', 'Photo'],
    rows: cs.map(c => ({ bad: c.rating !== 'good', c: [day(c.at), t12(c.at), { t: (S.sites[c.siteId] || {}).name || c.siteId, b: true }, c.routeLabel || '', (c.crew || []).map(pname).join(', '), c.doneAt ? t12(c.doneAt) : 'not done', pname(c.by),
      c.rating === 'good' ? '✓ Good' : { t: QCR[c.rating][0], b: true }, (c.miss || []).join(', '), c.note || '', c.photo ? { t: '📷', qcimg: c.id, csv: 'Yes' } : ''] })) };
}
const RUN = { qc: rpQc, mtgmin: rpMtgMin, acards: rpAcards, summary: rpSummary, tickets: rpTickets, photos: rpPhotos, event: rpEvent, site: rpSite, day: rpDay, billing: rpBilling, hours: rpHours, problems: rpProblems, calls: rpCalls, timing: rpTiming, flha: rpFlha,
  repreq: rpRepreq, minsp: rpMinsp, fleet: rpFleet, maint: rpMaint, wolog: rpWolog, preuse: rpPreuse, fuel: rpFuel, po: rpPO, safety: rpSafety, shifts: rpShifts };

function rpFilters() {
  // From / To with quick picks. Pick the same date in both for one day.
  const rangeOf = (fk, tk, lbl) => `<div class="row" style="gap:8px;align-items:flex-end"><label>${lbl ? lbl + ' from' : 'From'}<input type="date" data-rk="${fk}" value="${RP[fk]}"></label><label>To<input type="date" data-rk="${tk}" value="${RP[tk]}"></label>
      <span class="small row" style="gap:10px;padding-bottom:10px">${[['td', 'Today'], ['yd', 'Yesterday'], ['wk', 'Last 7 days'], ['tm', 'This month'], ['lm', 'Last month']].map(([k, l]) => `<button class="link" type="button" data-rq="${k}" data-rf="${fk}" data-rt="${tk}">${l}</button>`).join('')}</span></div>`;
  const t = RP.type, range = rangeOf('from', 'to');
  if (t === 'event') {
    const ev = evById(RP.eventId) || running()[0] || S.events[0];
    return `<div class="row"><label class="grow">Snow event<select id="rpEv">${S.events.map(e => `<option value="${e.id}" ${ev && e.id === ev.id ? 'selected' : ''}>${esc(e.name)}${e.active === true ? ' (running)' : ''}</option>`).join('')}</select></label>
      <label class="grow">Route<select id="rpRt"><option value="">All routes</option>${evRoutes(ev).map(r => `<option value="${r.id}" ${RP.routeId === r.id ? 'selected' : ''}>${esc(PLANS[r.plan] ? PLANS[r.plan].short : '')} · ${esc(r.label)}</option>`).join('')}</select></label></div>`;
  }
  if (t === 'site') {
    const opts = Object.values(S.sites).sort((a, b) => a.name.localeCompare(b.name));
    return `<label class="f" style="margin-top:0">Site</label><input id="rpSq" type="search" placeholder="Type a name, client or address" value="${esc(RP.siteQ)}" autocomplete="off">
      <select id="rpSite" style="margin-top:6px"><option value="">All sites</option>${opts.map(s => `<option value="${esc(s.id)}" ${RP.siteId === s.id ? 'selected' : ''}>${esc(s.name)}${s.owner ? ' · ' + esc(s.owner) : ''}</option>`).join('')}</select>${range}`;
  }
  if (t === 'day') return rangeOf('dFrom', 'dTo') + '<p class="small muted" style="margin:4px 0 0">For one day, pick the same date in both (or tap Today / Yesterday).</p>';
  if (t === 'qc') return `<p class="small" style="margin:0 0 4px"><b>Pick the dates</b>, then Run report.</p>` + rangeOf('dFrom', 'dTo');
  if (t === 'mtgmin') return `<p class="small" style="margin:0 0 4px"><b>Pick the dates</b> (or tap This month, This year…), then Run report.</p>` + rangeOf('dFrom', 'dTo');
  if (t === 'flha') return `<p class="small" style="margin:0 0 4px"><b>Pick the dates</b> (or tap Today, Last 7 days, This month…), then Run report.</p>` + rangeOf('dFrom', 'dTo') + `<div class="row" style="margin-top:6px"><label class="grow">Crew member<select id="rpPerson"><option value="">Everyone</option>${S.people.slice().sort((a, b) => a.name.localeCompare(b.name)).map(x => `<option value="${esc(x.id)}" ${RP.person === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
    <label style="display:flex;gap:6px;align-items:center;padding-top:18px"><input type="checkbox" id="rpMiss" ${RP.missOnly ? 'checked' : ''} style="width:auto"> Only visits missing an FLHA</label></div>`;
  if (t === 'summary') {
    const clients = [...new Set(Object.values(S.sites).map(s => s.billTo || s.owner).filter(Boolean))].sort();
    return rangeOf('dFrom', 'dTo') + `<div class="row" style="margin-top:6px;gap:8px;flex-wrap:wrap">
      <label class="grow">Client<select id="rpCl"><option value="">All clients</option>${clients.map(c => `<option ${RP.client === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
      <label class="grow">Route type<select id="rpPlan"><option value="">All</option>${Object.entries(PLANS).map(([k, v]) => `<option value="${k}" ${RP.plan === k ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}<option value="__touch" ${RP.plan === '__touch' ? 'selected' : ''}>Site checks &amp; touch-ups</option><option value="__manual" ${RP.plan === '__manual' ? 'selected' : ''}>Manual / crew field tickets</option></select></label>
      <label class="grow">Sort sites by<select id="rpSort">${[['name', 'Site name'], ['most', 'Most visits'], ['client', 'Client'], ['job', 'Job code']].map(([k, l]) => `<option value="${k}" ${(RP.sort || 'name') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
      <div class="row" style="margin-top:6px;gap:8px;flex-wrap:wrap;align-items:center"><input id="rpSq2" type="search" placeholder="Search site, client or job code" value="${esc(RP.sq || '')}" style="flex:1 1 220px">
      <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="rpGc" ${RP.gclient ? 'checked' : ''} style="width:auto"> Group by client</label></div>`;
  }
  if (t === 'tickets' || t === 'photos') {
    const opts = Object.values(S.sites).sort((a, b) => a.name.localeCompare(b.name));
    return rangeOf('dFrom', 'dTo') + `<div class="row" style="margin-top:6px;gap:8px;flex-wrap:wrap"><label class="grow">Person<select id="rpPerson"><option value="">Everyone</option>${S.people.slice().sort((a, b) => a.name.localeCompare(b.name)).map(x => `<option value="${esc(x.id)}" ${RP.person === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
      <label class="grow">Site<input id="rpSq" type="search" placeholder="Type a name, client or address" value="${esc(RP.siteQ)}" autocomplete="off"><select id="rpSite" style="margin-top:6px"><option value="">All sites</option>${opts.map(s => `<option value="${esc(s.id)}" ${RP.siteId === s.id ? 'selected' : ''}>${esc(s.name)}${s.owner ? ' · ' + esc(s.owner) : ''}</option>`).join('')}</select></label></div>`;
  }
  if (t === 'shifts') return range + `<div class="row" style="margin-top:6px"><label class="grow">Person<select id="rpPerson"><option value="">Everyone</option>${S.people.slice().sort((a, b) => a.name.localeCompare(b.name)).map(x => `<option value="${esc(x.id)}" ${RP.person === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label></div>`;
  if (t === 'hours') return `<label class="f" style="margin-top:0">Person</label><select id="rpPerson"><option value="">Everyone</option>${S.people.slice().sort((a, b) => a.name.localeCompare(b.name)).map(x => `<option value="${esc(x.id)}" ${RP.person === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>${range}`;
  if (t === 'billing') {
    const ms = Array.from({ length: 13 }, (_, i) => { const d = d0(); d.setDate(1); d.setMonth(d.getMonth() - i); return mKey(d.getTime()); });
    const clients = [...new Set(Object.values(S.sites).map(s => s.billTo || s.owner).filter(Boolean))].sort();
    return `<div class="row"><label class="grow">Month<select id="rpMon">${ms.map(m => `<option value="${m}" ${RP.month === m ? 'selected' : ''}>${mName(m)}</option>`).join('')}</select></label>
      <label class="grow">Client (bill to)<select id="rpCl"><option value="">All clients</option>${clients.map(c => `<option ${RP.client === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label></div>`;
  }
  const catSel = `<label class="grow">Category<select id="rpCat"><option value="">All categories</option>${CATS.map(c => `<option ${RP.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>`;
  if (t === 'fleet') return `<div class="row">${catSel}<label style="display:flex;gap:6px;align-items:center;padding-top:18px"><input type="checkbox" id="rpFlag" ${RP.flagOnly ? 'checked' : ''} style="width:auto"> Only units needing attention</label></div>`;
  if (t === 'maint') return range + `<div class="row" style="margin-top:6px">${catSel}</div>`;
  if (t === 'repreq') return range + `<div class="row" style="margin-top:6px"><label class="grow">Type<select id="rpRrW"><option value="">Field and shop repairs</option><option value="field" ${RP.rrW === 'field' ? 'selected' : ''}>Field repairs only</option><option value="shop" ${RP.rrW === 'shop' ? 'selected' : ''}>Shop repairs only</option></select></label>${catSel}</div>`;
  if (t === 'minsp') { const us = assetList().filter(a => a.unit && (!RP.cat || a.cat === RP.cat)).sort((a, b) => String(a.unit).localeCompare(String(b.unit), undefined, { numeric: true }));
    return range + `<div class="row" style="margin-top:6px">${catSel}<label class="grow">Unit<select id="rpMiu"><option value="">All units</option>${us.map(a => `<option value="${esc(a.id)}" ${RP.au === a.id ? 'selected' : ''}>${esc(a.unit)} · ${esc(assetLabel(a))}</option>`).join('')}</select></label></div>`; }
  if (t === 'acards') { const us = assetList().filter(a => a.unit && (!RP.cat || a.cat === RP.cat)).sort((a, b) => String(a.unit).localeCompare(String(b.unit), undefined, { numeric: true }));
    return `<div class="row">${catSel}<label class="grow">Unit<select id="rpAu"><option value="">All units${RP.cat ? ' in ' + esc(RP.cat) : ''}</option>${us.map(a => `<option value="${esc(a.id)}" ${RP.au === a.id ? 'selected' : ''}>${esc(a.unit)} · ${esc(assetLabel(a))}</option>`).join('')}</select></label></div>
      <label class="chk"><input type="checkbox" id="rpAh" ${RP.ah ? 'checked' : ''} style="width:auto"> Include full history (work orders, pre-use inspections, fuel, purchase orders, changes)</label>
      <label class="chk"><input type="checkbox" id="rpAd" ${RP.ad ? 'checked' : ''} style="width:auto"> Include the insurance pink card and registration</label>
      <label class="chk"><input type="checkbox" id="rpPkg" ${RP.pkg ? 'checked' : ''} style="width:auto"> Auditor package: print every work order in full (repair request, work done, parts, sign-off), one per page</label>
      <div class="row" style="margin-top:4px"><label class="grow">Pre-use inspections in full (one per page)<select id="rpPre">${PRE_OPTS.map(([k, l]) => `<option value="${k}" ${String(RP.pre || 0) === String(k) ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>`; }
  if (t === 'wolog') return range + `<div class="row" style="margin-top:6px"><label class="grow">Status<select id="rpWst">${[['', 'All'], ['open', 'Still open'], ['closed', 'Done or closed']].map(([k, l]) => `<option value="${k}" ${(RP.wst || '') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="grow">From<select id="rpWsrc">${[['', 'Anywhere'], ['report', 'Crew reports'], ['preuse', 'Pre-use defects'], ['schedule', 'Service due'], ['shop', 'Shop / office']].map(([k, l]) => `<option value="${k}" ${(RP.wsrc || '') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>`;
  if (t === 'preuse') return range + `<div class="row" style="margin-top:6px"><label class="grow">Show<select id="rpPg">${[['unit', 'By unit'], ['person', 'By person'], ['defects', 'Defects only']].map(([k, l]) => `<option value="${k}" ${(RP.pgroup || 'unit') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>`;
  if (t === 'po') return range + `<div class="row" style="margin-top:6px"><label class="grow">Group by<select id="rpPog">${[['vendor', 'Vendor'], ['category', 'Category'], ['unit', 'Unit'], ['person', 'Requested by'], ['job', 'Job / site'], ['month', 'Month'], ['list', 'No grouping: every PO']].map(([k, l]) => `<option value="${k}" ${(RP.pogroup || 'vendor') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>`;
  return range;
}
const cellHTML = x => x == null ? '' : typeof x === 'object' ? (x.qcimg ? `<button class="link" type="button" data-qcimg="${esc(x.qcimg)}">${esc(x.t)}</button>` : x.mtg ? `<button class="link" type="button" data-mtgp="${esc(x.mtg)}">${esc(x.t)}</button>` : x.solo ? `<button class="link" type="button" data-soloflha="${esc(x.solo)}">${esc(x.t)}</button>` : x.vid ? `<button class="link" type="button" data-tk="${esc(x.vid)}">${esc(x.t)}</button>` : x.href ? `<a href="${esc(x.href)}" target="_blank" rel="noopener">${esc(x.t)}</a>` : x.b ? `<b>${esc(x.t)}</b>` : esc(x.t)) : esc(String(x));
function rpOutHTML(o) {
  if (!o) return '<p class="muted">Set the filters and tap <b>Run report</b>.</p>';
  const mx = o.bars && o.bars.items.length ? Math.max(...o.bars.items.map(x => x[1])) : 0;
  const barHTML = mx ? `<div class="rpbars"><div class="small muted">${esc(o.bars.title)}</div>${o.bars.items.map(([l, v]) => `<div class="rpbar"><span>${esc(l)}</span><i style="width:${Math.max(2, v / mx * 100)}%"></i><b>${esc(o.bars.fmt(v))}</b></div>`).join('')}</div>` : '';
  const cards = o.cols === VCOLS && o.rows.length && lsGet('rp-view', 'cards') === 'cards';
  return `<h2>${esc(o.title)}</h2>${(o.notes || []).filter(Boolean).map(n => `<p class="muted" style="margin:2px 0">${esc(n)}</p>`).join('')}${barHTML}
    ${o.cols === VCOLS && o.rows.length ? `<div class="rpview noprint"><button type="button" data-rpview="cards" aria-pressed="${cards}">▦ Cards</button><button type="button" data-rpview="table" aria-pressed="${!cards}">☰ Full table</button></div>` : ''}
    ${cards ? visitCardsHTML(o.rows) : o.cols.length ? `<div class="tscroll" style="margin-top:8px"><table class="t"><thead><tr>${o.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>
    ${o.rows.map(r => `<tr style="${r.bad ? 'background:var(--warn-bg)' : ''}${r.sub ? 'background:color-mix(in srgb, var(--line) 45%, transparent)' : ''}">${r.c.map(x => `<td>${cellHTML(x)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${o.cols.length}" class="muted">Nothing found for these filters.</td></tr>`}</tbody></table></div>` : ''}${o.extra || ''}`;
}
// Any report's table printed the company way: logo header, title, notes, then the table (portrait; smaller type past 6 columns, landscape only past 10). Link and button columns are left off.
function rpPrintPro(o) {
  if (!o || !o.cols.length) return window.print();
  const skip = o.cols.map(c => /^(print|open)$/i.test(String(c).trim())), co = S.company || {};
  const txt = x => x == null ? '' : typeof x === 'object' ? (x.b ? `<b>${esc(x.t ?? '')}</b>` : esc(x.t ?? '')) : esc(String(x));
  const mx = o.bars && o.bars.items.length ? Math.max(...o.bars.items.map(x => x[1])) : 0;
  const bars = mx ? `<h2>${esc(o.bars.title)}</h2><table><tbody>${o.bars.items.slice(0, 20).map(([l, v]) => `<tr><td style="width:30%">${esc(l)}</td><td><div style="height:9px;background:#2f6b3a;border-radius:2px;width:${Math.max(2, v / mx * 100)}%"></div></td><td class="n" style="width:12%">${esc(o.bars.fmt(v))}</td></tr>`).join('')}</tbody></table>` : '';
  const sub = (o.notes || []).filter(Boolean).map(esc).join('<br>');
  const table = `<table><thead><tr>${o.cols.map((c, i) => skip[i] ? '' : `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${o.rows.map(r => `<tr style="${r.bad ? 'background:#fdf1f0' : r.sub ? 'background:#eef3ef;font-weight:700' : ''}">${r.c.map((x, i) => { if (skip[i]) return ''; const raw = String(x == null ? '' : typeof x === 'object' ? x.t ?? '' : x); return `<td${raw.length <= 12 && !/\s/.test(raw) ? ' style="white-space:nowrap"' : ''}>${txt(x)}</td>`; }).join('')}</tr>`).join('') || `<tr><td colspan="${o.cols.length}">Nothing found for these filters.</td></tr>`}</tbody></table>`;
  pkPrint(o.title, `<section class="pg${o.cols.filter((c, i) => !skip[i]).length > 6 ? ' tight' : ''}">${pkHeader(o.title, sub, co)}${bars}${table}<p class="foot">Printed ${esc(day(Date.now()))} ${esc(t12(Date.now()))} by ${esc(nm(S.me))}</p></section>`, { landscape: o.cols.filter((c, i) => !skip[i]).length > 10 });
}
function rpCSV(o) {
  const q = x => { const v = x == null ? '' : typeof x === 'object' ? (x.csv ?? x.t) : x; return `"${String(v).replace(/"/g, '""')}"`; };
  const out = [[o.title], ...(o.notes || []).filter(Boolean).map(n => [n]), [], o.cols, ...o.rows.map(r => r.c)].map(r => r.map(q).join(','));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + out.join('\r\n')], { type: 'text/csv' }));
  a.download = fileSafe(o.file || o.title) + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function rpRun() {
  RP.busy = true; $('#rbody').innerHTML = '<p class="muted">Loading…</p>';
  if (['flha', 'tickets', 'photos'].includes(RP.type)) lsSet('dr-rp-rg-' + RP.type, { f: RP.dFrom, t: RP.dTo });
  try { RP.out = await RUN[RP.type](); if (RP.out && !RP.out.visits && !RP.out.sheets) RP.out.visits = (RP.out.rows || []).map(r => r.v).filter(v => v && v.status === 'done'); } catch (e) { RP.out = null; toast(errText(e), 'bad'); }
  RP.busy = false; if (S.tab === 'reports' || S.tab.startsWith('rep:')) drawNow();
}
function reports(p, grp) {
  const rtypes = grp ? () => rtypesAll().filter(r => inRpGrp(r, grp)) : rtypesAll;
  if (!rtypes().some(x => x[0] === RP.type)) { RP.type = (rtypes()[0] || ['event'])[0]; RP.out = null; }
  // FLHAs, field tickets and photos open on the dates last used for them (you pick the range; it's kept on this computer).
  if (['flha', 'tickets', 'photos'].includes(RP.type) && RP.rgFor !== RP.type) { RP.rgFor = RP.type; const g = lsGet('dr-rp-rg-' + RP.type, null); if (g && g.f && g.t) { RP.dFrom = g.f; RP.dTo = g.t; } }
  if (S.repEventId) { RP.type = 'event'; RP.eventId = S.repEventId; RP.routeId = ''; S.repEventId = null; RP.out = null; setTimeout(rpRun, 0); }
  const meta = rtypes().find(x => x[0] === RP.type) || RTYPES[0];
  const RP_ORDER = ['Dispatch & Field Tickets', 'Time Clock', 'Sales & Invoicing', 'Purchasing', 'Fleet & Shop', 'Safety', 'Admin'];
  // Report pages that live inside a module: listed in the Reports Centre under that module and on the module's own Reports tab.
  const links = g => ({ 'Dispatch & Field Tickets': giftArchived() ? [['gift', `🎁 Gift run ${giftYear()} (archived)`]] : [], 'Time Clock': modOk('time') ? [['time:checks', 'Clock-in checks']] : [], Purchasing: modOk('po') ? [['porep', 'PO print-out by vendor, job or unit']] : [], Admin: modOk('admin') ? [['emprep', 'Employee list']] : [] }[g] || []);
  const rgOf = x => grp || rpGrp(x), groups = [...new Set([...rtypes().map(rgOf), ...(grp ? [grp] : RP_ORDER.filter(g => links(g).length))])].sort((a, b) => RP_ORDER.indexOf(a) - RP_ORDER.indexOf(b));
  p.innerHTML = `<div class="card noprint">${groups.map(g => `<div class="rpgroup"><span class="small muted">${esc(g)}</span><div class="row" style="gap:6px">${rtypes().filter(x => rgOf(x) === g).map(([k, l]) => `<button class="btn sm ${RP.type === k ? 'primary' : ''}" type="button" data-rpt="${k}">${l}</button>`).join('')}${links(g).map(([t, l]) => `<button class="btn sm" type="button" data-rpgo="${esc(t)}" title="Opens in its own page">${esc(l)} ↗</button>`).join('')}</div></div>`).join('')}
      <p class="small muted" style="margin:8px 0">${esc(meta[2])}</p>${rpFilters()}
      <p class="row" style="margin-top:10px"><button class="btn go" id="rpGo" type="button">Run report</button>${RP.out && RP.out.cols.length ? '<button class="btn" id="rcsv" type="button">Save for Excel (.csv)</button><button class="btn" id="rprint" type="button">Print</button>' : ''}${RP.out && RP.out.visits && RP.out.visits.length ? `<button class="btn ${RP.out.flhaPrint ? 'primary' : ''}" id="rtk" type="button">${RP.out.flhaPrint ? '🦺 Print the FLHAs (no field tickets)' : '🧾 Field tickets / FLHAs'} (${RP.out.visits.length})</button>` : ''}${RP.out && RP.out.sheets && RP.out.sheets.length ? `<button class="btn" id="rts" type="button">🕒 Timesheets (${RP.out.sheets.length})</button>` : ''}${RP.out && RP.out.mtgs && RP.out.mtgs.length ? `<button class="btn primary" id="rmtg" type="button">🖨 Print the minutes (${RP.out.mtgs.length})</button>` : ''}</p></div>
    <div id="rbody">${RP.busy ? '<p class="muted">Loading…</p>' : rpOutHTML(RP.out)}</div>
    ${!grp || grp === 'Safety' || grp === 'Dispatch & Field Tickets' ? `<div class="card noprint"><h3 style="margin-top:0">📚 Nektar records</h3><p class="small muted" style="margin-top:0">Records brought over from Nektar. Search by date, site or person, then print one or all.</p>
      <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn" type="button" data-nkr="daily">🧾 Daily logs (print as field tickets)</button><button class="btn" type="button" data-nkr="flha">FLHAs</button><button class="btn" type="button" data-nkr="toolbox">Toolbox meetings</button></div></div>` : ''}`;
  $$('[data-nkr]', p).forEach(b => b.onclick = () => nektarBrowse(b.dataset.nkr).catch(e => toast(errText(e), 'bad')));
  $$('[data-rpgo]', p).forEach(b => b.onclick = () => { S.tab = b.dataset.rpgo; lsSet('dr-admin-tab', S.tab); tabHome(baseTab(S.tab)); window.scrollTo(0, 0); drawNowForce(); });
  const set = (k, v, rerun) => { RP[k] = v; if (rerun) { RP.out = null; drawNowForce(); } };
  $$('[data-rpt]', p).forEach(b => b.onclick = () => { RP.type = b.dataset.rpt; lsSet('dr-rp-type', RP.type); RP.out = null; drawNow(); });
  $('#rpGo').onclick = rpRun;
  if ($('#rcsv')) $('#rcsv').onclick = () => rpCSV(RP.out);
  $$('[data-rpview]', p).forEach(b => b.onclick = () => { lsSet('rp-view', b.dataset.rpview); drawNowForce(); });
  if ($('#rprint')) $('#rprint').onclick = () => RP.type === 'summary' && RP.out && RP.sumData ? summaryPrint(RP.out) : RP.type === 'acards' && $('#acPrint') ? $('#acPrint').click() : rpPrintPro(RP.out);
  if ($('#rtk')) $('#rtk').onclick = () => { const only = { only: !!RP.person }; if (!RP.out.flhaPrint) return printChooser(RP.out.visits, 'Field tickets · ' + RP.out.title, null, only); lsSet('dr-tk-mode', 'flha'); openTickets(RP.out.visits, RP.out.title, only); };
  if ($('#rts')) $('#rts').onclick = () => openTimesheets(RP.out);
  $$('[data-soloflha]', p).forEach(b => b.onclick = () => printSoloFlha((S.soloFlha || {})[b.dataset.soloflha]));
  $$('[data-mtgp]', p).forEach(b => b.onclick = () => { const r = (S.mtgRecs || {})[b.dataset.mtgp]; if (r) printMeetings([r]); });
  $$('[data-qcimg]', p).forEach(b => b.onclick = () => qcPhoto(b.dataset.qcimg));
  if ($('#rmtg')) $('#rmtg').onclick = () => printMeetings((RP.out.mtgs || []).map(id => (S.mtgRecs || {})[id]).filter(Boolean));
  $$('[data-phbig]', p).forEach(b => b.onclick = () => phBig(...b.dataset.phbig.split('.').map(Number)));
  if ($('#phPrint')) $('#phPrint').onclick = phPrint;
  $$('[data-tk]', p).forEach(b => b.onclick = () => { if (RP.out && RP.out.flhaPrint) lsSet('dr-tk-mode', 'flha'); openTickets((RP.out.visits || []).filter(v => v.id === b.dataset.tk), RP.out && RP.out.flhaPrint ? 'FLHA' : 'Field ticket', { only: !!RP.person }); });
  const on = (id, k, ev = 'change', rerun) => { const el = $('#' + id); if (el) el.addEventListener(ev, () => set(k, el.value, rerun)); };
  if ($('#rpEv')) $('#rpEv').addEventListener('change', () => { RP.routeId = ''; });
  on('rpEv', 'eventId', 'change', true); on('rpRt', 'routeId'); on('rpMon', 'month'); on('rpCl', 'client'); on('rpSite', 'siteId'); on('rpPerson', 'person');
  if ($('#rpMiss')) $('#rpMiss').onchange = e => { RP.missOnly = e.target.checked; };
  on('rpPlan', 'plan'); on('rpSort', 'sort'); on('rpAu', 'au');
  if (RP.type === 'acards' && $('#rpCat')) $('#rpCat').addEventListener('change', e => { RP.cat = e.target.value; RP.au = ''; RP.out = null; drawNowForce(); });
  if ($('#rpAh')) $('#rpAh').onchange = e => { RP.ah = e.target.checked; }; if ($('#rpAd')) $('#rpAd').onchange = e => { RP.ad = e.target.checked; }; if ($('#rpPkg')) $('#rpPkg').onchange = e => { RP.pkg = e.target.checked; }; if ($('#rpPre')) $('#rpPre').onchange = e => { RP.pre = +e.target.value; };
  if ($('#acPrint')) $('#acPrint').onclick = async () => { const b = $('#acPrint'), L = RP.acList || []; b.disabled = true; b.textContent = 'Getting it ready…'; try { await printAssetCards(L, !!(RP.ah || RP.pkg || RP.pre), !!RP.ad, !!RP.pkg, +RP.pre || 0); } catch (e) { toast(errText(e), 'bad'); } b.disabled = false; b.textContent = `🖨 Print ${L.length === 1 ? 'asset card' : L.length + ' asset cards'}`; };
  if ($('#acNotes')) $('#acNotes').onclick = () => printAssetNotes(RP.acList || [], RP.cat || ''); if ($('#rpGc')) $('#rpGc').onchange = e => { RP.gclient = e.target.checked; }; if ($('#rpSq2')) $('#rpSq2').oninput = e => { RP.sq = e.target.value; };
  if ($('#smPrint')) $('#smPrint').onclick = () => summaryPrint(RP.out);
  if ($('#rpMiu')) $('#rpMiu').onchange = e => { RP.au = e.target.value; };
  if ($('#rpRrW')) $('#rpRrW').onchange = e => { RP.rrW = e.target.value; };
  if ($('#miWo')) $('#miWo').onchange = e => { RP.miWo = e.target.checked; };
  if ($('#miPrint')) $('#miPrint').onclick = () => printInspList(RP.inspList || [], !!RP.miWo, RP.inspWos || []);
  on('rpCat', 'cat'); on('rpWst', 'wst'); on('rpWsrc', 'wsrc'); on('rpPg', 'pgroup'); on('rpPog', 'pogroup');
  if ($('#rpFlag')) $('#rpFlag').onchange = e => { RP.flagOnly = e.target.checked; };
  $$('[data-rk]', p).forEach(el => el.addEventListener('change', () => { RP[el.dataset.rk] = el.value; }));
  $$('[data-rq]', p).forEach(b => b.onclick = () => {
    const t = d0(); let f = new Date(t), e = new Date(t), k = b.dataset.rq;
    if (k === 'yd') { f.setDate(f.getDate() - 1); e = new Date(f); }
    else if (k === 'wk') f.setDate(f.getDate() - 6);
    else if (k === 'tm') f.setDate(1);
    else if (k === 'lm') { f = new Date(t.getFullYear(), t.getMonth() - 1, 1); e = new Date(t.getFullYear(), t.getMonth(), 0); }
    RP[b.dataset.rf] = dateVal(f); RP[b.dataset.rt] = dateVal(e);
    $(`[data-rk="${b.dataset.rf}"]`, p).value = RP[b.dataset.rf]; $(`[data-rk="${b.dataset.rt}"]`, p).value = RP[b.dataset.rt];
  });
  const sq = $('#rpSq');
  if (sq) sq.oninput = () => {
    RP.siteQ = sq.value; const w = sq.value.toLowerCase().split(/\s+/).filter(Boolean); let hit = null;
    $$('#rpSite option').forEach(o => { if (!o.value) return; const s = S.sites[o.value] || {}, h = w.every(x => [o.textContent, ...addrList(s.addresses)].join(' ').toLowerCase().includes(x)); o.hidden = !h; if (h && !hit) hit = o; });
    if (hit) { $('#rpSite').value = hit.value; RP.siteId = hit.value; } else if (!w.length) { $('#rpSite').value = ''; RP.siteId = ''; }
  };
}

/* ---------- Routes ---------- */
let rsPlan = lsGet('dr-rs-plan', 'sidewalk'), rsRoute = null, rsFind = '';   // opening the app starts at all routes too
function routeOverviewCard(r) {
  const stops = stopsOf(r);
  const lo = stops.reduce((a, s) => a + (s.lo || 0), 0), hi = stops.reduce((a, s) => a + (s.hi ?? s.lo ?? 0), 0);
  const noHrs = stops.filter(s => s.lo == null).length, est = stops.filter(s => s.site.pinExact === false).length, dl = stops.filter(s => s.site.deadline).length;
  const crew = (r.members || []).map(pname).join(', ');
  return `<div class="rcard" style="--c:${esc(r.color || '#1d5fa8')};${r.hidden ? 'opacity:.6' : ''}"><div class="row" style="justify-content:space-between"><h3>${esc(r.label)}${r.hidden ? ' <span class="flag amber">Hidden</span>' : ''}</h3><b>${stops.length} stops</b></div>
    <div class="crew">${crew ? esc(crew) : `<span class="muted">${esc(r.crewLabel || 'No usual crew set')}</span>`}${r.machine ? ` <span class="muted">· ${esc(r.machine)}</span>` : ''}</div>
    <div class="small muted" style="margin-top:4px">${esc(r.area || '')}</div>
    ${r.plan !== 'drivelanes' && lo ? `<div class="small" style="margin-top:4px">Planned: <b>${lo === hi ? lo : lo + '–' + hi} hrs</b> on site</div>` : ''}
    <div>${dl ? `<span class="flag red">${dl} deadline${dl > 1 ? 's' : ''}</span>` : ''}${est ? `<span class="flag amber">${est} pin${est > 1 ? 's' : ''} estimated</span>` : ''}${r.plan !== 'drivelanes' && noHrs ? `<span class="flag amber">${noHrs} without hours</span>` : ''}</div>
    <p class="row" style="margin:8px 0 0"><button class="btn sm" type="button" data-open="${esc(r.id)}">Open route</button><button class="btn sm" type="button" data-hide="${esc(r.id)}">${r.hidden ? 'Show to crews' : 'Hide'}</button></p></div>`;
}
/* ---------- All-routes map on Routes: every route's sites in its route colour, filtered by type ---------- */
const MAP_PLANS = ['plow', 'drivelanes', 'sanding', 'sidewalk', 'heavy', 'day', 'checks'];
let allMapView = null;
function allMapHTML() {
  const cur = lsGet('dr-allmap-plan', 'plow'), open = lsGet('dr-allmap-open', true);
  const plans = MAP_PLANS.filter(pl => S.routes.some(x => x.plan === pl && !x.archived));
  return `<details class="mapbox card noprint" id="allMap" ${open ? 'open' : ''}><summary>Map of all routes and sites</summary>
    <div class="row" style="margin:6px 0;flex-wrap:wrap">${plans.map(pl => `<button class="btn sm ${pl === cur ? 'primary' : ''}" data-mapplan="${pl}" type="button">${esc(PLANS[pl].label)}</button>`).join('')}</div>
    <div id="allRmap" class="rmap" style="height:480px"></div>
    <div id="allMapKey" class="maplegend"></div>
    <p class="small muted" style="margin:4px 0 0">Each colour is one route; numbers are the stop order. Tap a pin for the site, or a route name below the map to open it.</p></details>`;
}
function loadLeafletOnce() {
  if (window.L) return Promise.resolve(window.L);
  return new Promise((ok, bad) => {
    if (!document.querySelector('link[href*="leaflet.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(l); }
    const sc = document.createElement('script'); sc.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'; sc.onload = () => ok(window.L); sc.onerror = bad; document.head.appendChild(sc);
  });
}
async function drawAllMap() {
  const el = $('#allRmap'); if (!el) return;
  const plan = lsGet('dr-allmap-plan', 'plow');
  const routes = S.routes.filter(x => x.plan === plan && !x.archived).sort((a, b) => (a.order || 0) - (b.order || 0));
  let L; try { L = await loadLeafletOnce(); } catch (e) { el.innerHTML = '<p class="small muted" style="padding:12px">The map needs an internet connection to load.</p>'; return; }
  if (!el.isConnected) return;
  if (el._map) { el._map.remove(); el._map = null; }
  const map = L.map(el, { scrollWheelZoom: false }); el._map = map;
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
  const yard = [YARD.lat, YARD.lon], all = [yard];
  const pin = (label, bg) => L.divIcon({ className: 'rpin', html: `<span style="background:${bg}">${label}</span>`, iconSize: [26, 26], iconAnchor: [13, 13], popupAnchor: [0, -12] });
  L.marker(yard, { icon: pin('Y', '#1f2a36'), zIndexOffset: 2000 }).addTo(map).bindPopup(`<b>${esc(YARD.name)}</b><br>${esc(YARD.address)}`);
  for (const r of routes) {
    const color = r.color || '#1d5fa8';
    const pts = stopsOf(r).filter(s => s.site.lat != null && s.site.lon != null);
    if (!pts.length) continue;
    const line = [yard, ...pts.map(s => [s.site.lat, s.site.lon])];
    L.polyline(line, { color, weight: 3, opacity: 0.7, dashArray: '6 6' }).addTo(map);
    for (const s of pts) {
      all.push([s.site.lat, s.site.lon]);
      L.marker([s.site.lat, s.site.lon], { icon: pin(s.n, color) }).addTo(map)
        .bindPopup(`<b>${esc(r.label)} · stop ${s.n}</b><br>${esc(s.site.name)}${s.site.owner ? '<br>' + esc(s.site.owner) : ''}<br>${addrList(s.site.addresses).map(esc).join('<br>')}`);
    }
  }
  if (allMapView && allMapView.plan === plan) map.setView(allMapView.c, allMapView.z); else map.fitBounds(L.latLngBounds(all), { padding: [24, 24] });
  map.on('moveend', () => { allMapView = { plan, c: map.getCenter(), z: map.getZoom() }; });
  setTimeout(() => map.invalidateSize(), 50);
  const key = $('#allMapKey');
  if (key) {
    key.innerHTML = routes.map(r => `<button class="link" data-open="${esc(r.id)}" type="button" style="color:inherit;text-decoration:none"><i style="background:${esc(r.color || '#1d5fa8')}"></i>${esc(r.label)}${r.crewLabel ? ' · ' + esc(r.crewLabel) : ''}</button>`).join('');
    $$('[data-open]', key).forEach(b => b.onclick = () => { rsRoute = b.dataset.open; lsSet('dr-rs-route', rsRoute); window.scrollTo(0, 0); drawNow(); });
  }
}
function wireAllMap(p) {
  const box = $('#allMap', p); if (!box) return;
  let was = box.open;
  box.addEventListener('toggle', () => { if (box.open === was) return; was = box.open; lsSet('dr-allmap-open', box.open); if (box.open) drawAllMap(); });
  $$('[data-mapplan]', box).forEach(b => b.onclick = () => { lsSet('dr-allmap-plan', b.dataset.mapplan); $$('[data-mapplan]', box).forEach(x => x.classList.toggle('primary', x === b)); drawAllMap(); });
  if (box.open) drawAllMap();
}

/* ---- "All sites" check routes ----
   A site-check route marked allSites keeps itself filled with every site that's on a regular route, except on-call sites.
   The office app keeps it up to date: new sites are added at the end, sites taken off every route (or set to on call) drop off. */
function allSitesWanted() {
  const seen = new Set(), out = [];
  for (const r of S.routes) if (!r.archived && !r.temp && r.plan !== 'checks' && PLANS[r.plan])
    for (const st of r.stops || []) { const s = S.sites[st.siteId]; if (s && !s.onCall && !seen.has(s.id)) { seen.add(s.id); out.push(s.id); } }
  return out;
}
// New sites go into the spot that adds the least driving (sites with no map pin go at the end).
function allSitesStops(r, fresh) {
  const want = allSitesWanted(), wset = new Set(want), have = new Set();
  const out = fresh ? [] : (r.stops || []).filter(st => wset.has(st.siteId) && (have.add(st.siteId), true));
  const base = baseOf(r), at = st => S.sites[st.siteId];
  for (const id of want.filter(id => !have.has(id))) {
    const st = { siteId: id, lo: null, hi: null }, s = S.sites[id];
    if (!hasPin(s)) { out.push(st); continue; }
    let best = out.length, cost = Infinity;
    for (let i = 0; i <= out.length; i++) {
      let a = base; for (let j = i - 1; j >= 0; j--) if (hasPin(at(out[j]))) { a = at(out[j]); break; }
      let b = base; for (let j = i; j < out.length; j++) if (hasPin(at(out[j]))) { b = at(out[j]); break; }
      const c = kmBetween(a, s) + kmBetween(s, b) - kmBetween(a, b); if (c < cost) { cost = c; best = i; }
    }
    out.splice(best, 0, st);
  }
  if (fresh) { const tmp = { ...r, stops: out }; const c = routeCheck(tmp, 0); return c.ns; }   // then tidy the whole order
  return out;
}
let allSyncT = null;
function syncAllSiteRoutes() {
  clearTimeout(allSyncT);
  allSyncT = setTimeout(() => {
    // only once routes and sites have both loaded, so a half-loaded list never empties the route
    if (!Object.keys(S.sites).length || !S.routes.some(r => r.plan !== 'checks' && (r.stops || []).length)) return;
    for (const r of S.routes.filter(x => x.allSites && !x.archived)) {
      const next = allSitesStops(r), old = r.stops || [];
      if (next.length !== old.length || next.some((st, i) => st.siteId !== old[i].siteId)) backend.update('routes/' + r.id, { stops: next }).catch(() => {});
    }
  }, 1500);
}
async function newAllSitesRoute() {
  const id = 'checks-all-sites' + (S.routes.some(r => r.id === 'checks-all-sites') ? '-' + Date.now().toString(36) : '');
  const r = { label: 'All sites (not on call)', plan: 'checks', area: 'Every site on a route', color: '#0f8a7a', members: [], crewLabel: '', allSites: true, order: Math.max(0, ...S.routes.map(x => x.order || 0)) + 1 };
  try { await backend.set('routes/' + id, { ...r, stops: allSitesStops(r, true) }); rsPlan = 'checks'; lsSet('dr-rs-plan', 'checks'); rsRoute = id; lsSet('dr-rs-route', id); toast(`Route made with ${allSitesWanted().length} sites`); }
  catch (e) { toast(errText(e), 'bad'); }
}
/* ---- Route order check ----
   Distance is straight-line km from Yard 1, around the stops in order, and back to the yard. Roads add roughly a third,
   but the comparison between two orders still holds. Sites with no map pin stay exactly where they are. */
const hasPin = s => !!s && s.lat != null && s.lon != null;
const kmBetween = (a, b) => metres(a, b) / 1000;
// base: where the route starts and ends. per: lots per load; the truck goes back to the base to fill up after that many.
function tourKm(pts, base = YARD, per = 0) {
  let k = 0, prev = base;
  pts.forEach((q, i) => { if (per && i && i % per === 0) { k += kmBetween(prev, base); prev = base; } k += kmBetween(prev, q); prev = q; });
  return k + kmBetween(prev, base);
}
function bestOrder(pts, lock, base = YARD, per = 0) {            // returns indexes into pts; the first `lock` stay put
  const n = pts.length; if (n - lock < 2) return pts.map((_, i) => i);
  let ord = [...Array(lock).keys()], cur = lock ? pts[lock - 1] : base;
  const left = new Set([...Array(n).keys()].slice(lock));
  while (left.size) { let bi = -1, bd = Infinity; for (const j of left) { const d = kmBetween(cur, pts[j]); if (d < bd) { bd = d; bi = j; } } ord.push(bi); left.delete(bi); cur = pts[bi]; }
  const len = o => tourKm(o.map(k => pts[k]), base, per);
  let best = len(ord), better = true, guard = 0;
  while (better && guard++ < 60) {
    better = false;
    for (let i = lock; i < n - 1; i++) for (let j = i + 1; j < n; j++) {        // flip a stretch of the route
      const t = [...ord.slice(0, i), ...ord.slice(i, j + 1).reverse(), ...ord.slice(j + 1)], k = len(t);
      if (k < best - 1e-6) { ord = t; best = k; better = true; }
    }
    for (let i = lock; i < n; i++) for (let j = lock; j < n; j++) {            // move one stop somewhere else
      if (i === j) continue; const t = ord.slice(), [x] = t.splice(i, 1); t.splice(j, 0, x); const k = len(t);
      if (k < best - 1e-6) { ord = t; best = k; better = true; }
    }
  }
  return ord;
}
function routeCheck(r, lock, firstIds) {
  const base = baseOf(r), per = perLoadOf(r);
  const orig = (r.stops || []).filter(st => S.sites[st.siteId]);
  let raw = orig;
  if (lock === -2) {                                          // the office picked the first stops, in order
    const pick = (firstIds || []).map(id => orig.find(st => st.siteId === id)).filter(Boolean);
    raw = [...pick, ...orig.filter(st => !pick.includes(st))]; lock = pick.length;
  }
  if (lock === -1) {                                          // start at the stop farthest from the yard, then work back
    let f = -1, fk = -1; orig.forEach((st, i) => { const s = S.sites[st.siteId]; if (hasPin(s)) { const k = kmBetween(base, s); if (k > fk) { fk = k; f = i; } } });
    raw = f < 0 ? orig : [orig[f], ...orig.filter((_, i) => i !== f)]; lock = f < 0 ? 0 : 1;
  }
  const pinnedIdx = raw.map((_, i) => i).filter(i => hasPin(S.sites[raw[i].siteId]));
  const pts = pinnedIdx.map(i => S.sites[raw[i].siteId]);
  const ord = bestOrder(pts, pinnedIdx.filter(i => i < (lock || 0)).length, base, per);
  const now = tourKm(orig.map(st => S.sites[st.siteId]).filter(hasPin), base, per), best = tourKm(ord.map(k => pts[k]), base, per);
  const ns = raw.slice(); ord.forEach((k, slot) => { ns[pinnedIdx[slot]] = raw[pinnedIdx[k]]; });
  const differs = ns.some((x, i) => x !== orig[i]);
  const changed = differs && (raw !== orig || best < now - 0.05);
  return { raw: orig, ns: changed ? ns : orig, now, best: changed ? best : now, changed, nopin: orig.filter(st => !hasPin(S.sites[st.siteId])).map(st => S.sites[st.siteId]) };
}
/* Stops that sit much closer to another route of the same kind than to anything on their own route. */
function routeStrays(r) {
  const mine = (r.stops || []).map(x => S.sites[x.siteId]).filter(hasPin);
  const others = S.routes.filter(x => x.id !== r.id && x.plan === r.plan && !x.archived && !x.temp);
  const out = [];
  for (const s of mine) {
    let dIn = Infinity; for (const o of mine) if (o !== s) dIn = Math.min(dIn, kmBetween(s, o));
    let dOut = Infinity, near = null;
    for (const x of others) for (const st of x.stops || []) { const o = S.sites[st.siteId]; if (hasPin(o) && o.id !== s.id) { const d = kmBetween(s, o); if (d < dOut) { dOut = d; near = x; } } }
    if (near && isFinite(dIn) && dOut < dIn / 2 && dIn - dOut > 1.5) out.push({ s, dIn, dOut, near });
  }
  return out;
}
const kmTxt = k => k < 10 ? k.toFixed(1) + ' km' : Math.round(k) + ' km';
const driveMin = k => Math.round(k * 1.3 / 35 * 60);      // rough: roads ≈ 1.3× straight line, ≈ 35 km/h in town at night
function checkRouteForm(r) {
  const stops = (r.stops || []).filter(st => S.sites[st.siteId]);
  let lock = 0, res, first = [];
  const out = r.id && running().some(e => evRoutes(e).some(x => x.id === r.id));
  const body = () => {
    res = routeCheck(r, lock, first);
    const strays = routeStrays(r), was = new Map(res.raw.map((st, i) => [st, i + 1]));
    const save = res.now - res.best;
    const base = baseOf(r), per = perLoadOf(r);
    return `<p class="small muted" style="margin-top:0">Distance is straight-line from ${esc(base.name)}, around the stops and back${per ? `, with a trip back to fill up after every ${per} lots` : ''}. Real roads are longer, but it’s a fair way to compare two orders.</p>
      <label class="f">Where to start <span class="muted small">(keep sites with a deadline first, or start far away and work back)</span></label>
      <select id="ckLock"><option value="-1" ${lock === -1 ? 'selected' : ''}>Start at the farthest stop and work back toward the yard</option><option value="-2" ${lock === -2 ? 'selected' : ''}>Pick the first sites myself, then shortest for the rest</option>${[...Array(Math.min(stops.length, 20) + 1).keys()].map(n => `<option value="${n}" ${n === lock ? 'selected' : ''}>${n ? (n === 1 ? 'Keep stop 1 first' : `Keep stops 1–${n}`) : 'No, any order'}</option>`).join('')}</select>
      ${lock === -2 ? `<p class="small" style="margin:8px 0 4px">Tap the sites to do first, in order. Tap again to take one out.</p>
        <div class="row" style="gap:6px">${stops.map(st => { const k = first.indexOf(st.siteId); return `<button class="btn sm ${k >= 0 ? 'primary' : ''}" type="button" data-fst="${esc(st.siteId)}">${k >= 0 ? (k + 1) + '. ' : ''}${esc(S.sites[st.siteId].name)}</button>`; }).join('')}</div>` : ''}
      <div class="card" style="margin-top:12px">${res.changed
        ? `<b>Now: ${kmTxt(res.now)} · Suggested: ${kmTxt(res.best)}</b><br><span class="small">${save > 0.05 ? `Saves about ${kmTxt(save)} (${Math.round(save / res.now * 100)}%), roughly ${driveMin(save)} min less driving per trip.` : save < -0.05 ? `About ${kmTxt(-save)} more driving than now, because of the stops you asked to keep first.` : 'About the same distance.'}</span>`
        : `<b>✓ This order already looks good (${kmTxt(res.now)}).</b> <span class="small muted">I couldn’t find a shorter one.</span>`}</div>
      ${res.changed ? `<p class="f" style="margin-bottom:4px"><b>Suggested order</b></p>${res.ns.map((st, i) => { const s = S.sites[st.siteId], w = was.get(st);
        return `<div class="small" style="padding:3px 0;${w !== i + 1 ? 'font-weight:600' : 'color:var(--muted,#667)'}">${i + 1}. ${esc(s.name)} <span class="muted">${w !== i + 1 ? `(was ${w})` : '(same)'}</span>${hasPin(s) ? '' : ' <span class="flag amber">no pin, left in place</span>'}</div>`; }).join('')}` : ''}
      ${res.nopin.length ? `<p class="small" style="margin-top:10px"><span class="flag amber">No map pin</span> ${res.nopin.map(s => esc(s.name)).join(', ')}: left where they are. Add a pin to include them.</p>` : ''}
      ${strays.length ? `<p class="f" style="margin-bottom:4px"><b>Might fit better on another route</b></p>${strays.map(x => `<div class="small" style="padding:3px 0">${esc(x.s.name)}: nearest stop on this route is ${kmTxt(x.dIn)} away, but <b>${esc(x.near.label)}</b> has one ${kmTxt(x.dOut)} away.</div>`).join('')}
        <p class="small muted">Use Move on the stop to switch it, if the crew and hours work.</p>` : ''}
      ${res.changed && out ? '<p class="small"><span class="flag amber">Out right now</span> This route is in a running snow event, so the crew will see the new order straight away.</p>' : ''}`;
  };
  const d = dialog('Check stop order: ' + r.label, `<div id="ckBody">${body()}</div>`, [{ label: 'Close' }, { label: 'Use this order', cls: 'primary', run: async dd => {
    if (!res.changed) return toast('Nothing to change', 'bad');
    try { await backend.update('routes/' + r.id, { stops: res.ns }); dd.close(); toast('New stop order saved'); } catch (e) { toast(errText(e), 'bad'); }
  } }]);
  const useBtn = [...$$('#dlgF button')].find(x => x.textContent === 'Use this order');
  const wire = () => { if (useBtn) useBtn.disabled = !res.changed; const sel = $('#ckLock', d); if (sel) sel.onchange = () => { lock = +sel.value; $('#ckBody', d).innerHTML = body(); wire(); };
    $$('[data-fst]', d).forEach(b => b.onclick = () => { const id = b.dataset.fst, k = first.indexOf(id); if (k >= 0) first.splice(k, 1); else first.push(id); $('#ckBody', d).innerHTML = body(); wire(); }); };
  wire();
}
function checkAllRoutes() {
  const rows = S.routes.filter(x => !x.archived && !x.temp && PLANS[x.plan] && (x.stops || []).length > 1).map(r => {
    const c = routeCheck(r, 0); return { r, c, save: c.now - c.best, strays: routeStrays(r).length };
  }).sort((a, b) => b.save - a.save);
  const tot = rows.reduce((t, x) => t + x.save, 0);
  const d = dialog('Route order check', `<p class="small muted" style="margin-top:0">Straight-line km from Yard 1 (sanding routes: the Manchester sand yard, with fill-ups), around each route and back. Tap a route to see the suggested order and choose whether to use it.</p>
    <div class="card"><b>${rows.filter(x => x.c.changed).length} of ${rows.length} routes could be shorter</b>${tot > 0.05 ? `<br><span class="small">About ${kmTxt(tot)} less in total, roughly ${driveMin(tot)} min of driving per full callout.</span>` : ''}</div>
    ${rows.map(x => `<div class="stoprow" style="grid-template-columns:minmax(0,1fr) auto"><div><b>${esc(x.r.label)}</b> <span class="muted small">${esc(PLANS[x.r.plan].short)} · ${(x.r.stops || []).length} stops · ${kmTxt(x.c.now)}</span><br>
        ${x.c.changed ? `<span class="flag amber">Could save ${kmTxt(x.save)}</span>` : '<span class="flag green">Order looks good</span>'}${x.strays ? `<span class="flag amber">${x.strays} might fit another route</span>` : ''}${x.c.nopin.length ? `<span class="flag red">${x.c.nopin.length} no map pin</span>` : ''}</div>
      <div class="row"><button class="btn sm" data-ck="${esc(x.r.id)}" type="button">Check</button></div></div>`).join('') || '<p class="muted">No routes with 2 or more stops.</p>'}`, [{ label: 'Close' }]);
  $$('[data-ck]', d).forEach(b => b.onclick = () => { const r = S.routes.find(x => x.id === b.dataset.ck); d.close(); checkRouteForm(r); });
}
function routesTab(p) {
  const r = rsRoute ? S.routes.find(x => x.id === rsRoute && !x.archived) : null;
  if (!r) {
    // Overview: every route as a card, grouped by plan, plus a site finder.
    const q = rsFind.trim().toLowerCase();
    const hits = q ? Object.values(S.sites).filter(s => (s.name + ' ' + (s.owner || '') + ' ' + (s.addresses || []).join(' ')).toLowerCase().includes(q)).slice(0, 12) : [];
    p.innerHTML = `<div class="card noprint"><label class="f" for="rsFind" style="margin-top:0">Find a site</label>
        <input id="rsFind" placeholder="Site name, client or address" value="${esc(rsFind)}" autocomplete="off">
        <div id="rsHits">${q ? (hits.map(s => `<div class="stoprow" style="display:block;padding:8px 0"><div><b>${esc(s.name)}</b> <span class="muted small">${s.owner ? esc(s.owner) + ' · ' : ''}${addrList(s.addresses).map(esc).join(' / ')}</span></div>
          <div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px">${S.routes.filter(x => !x.archived && (x.stops || []).some(y => y.siteId === s.id)).map(x => `<button class="btn sm" data-open="${esc(x.id)}" type="button" style="border-color:${esc(x.color || '#1d5fa8')}">${esc(PLANS[x.plan].short)} · ${esc(x.label)}</button>`).join('') || '<span class="small muted">Not on any route</span>'}</div></div>`).join('') || '<p class="small muted">No sites match.</p>') : ''}</div>
        <p class="row" style="margin:10px 0 0"><button class="btn sm" id="rsCheckAll" type="button">🧭 Check stop order on all routes</button><button class="btn sm" id="rsOpenAll" type="button">Open all sections</button><button class="btn sm" id="rsShutAll" type="button">Roll up all sections</button></p></div>` + allMapHTML() +
      ['plow', 'drivelanes', 'sanding', 'sidewalk', 'heavy', 'day', 'checks'].map(pl => {
        const list = S.routes.filter(x => x.plan === pl && !x.archived);
        const allHidden = list.length && list.every(x => x.hidden);
        // Each section rolls up (remembered per section) so the page isn't one long scroll; a section with a search hit stays as it was.
        const op = lsGet('dr-rs-open-' + pl, '') === '1', nSt = list.filter(x => !x.hidden).reduce((t, x) => t + (x.stops || []).length, 0);
        const gc = { plow: '#1d5fa8', drivelanes: '#0f7f8c', sanding: '#a8551a', sidewalk: '#6b4fa8', heavy: '#0b6e4f', day: '#c96a12', touch: '#b8620e', checks: '#0f8a7a' }[pl] || '#5b6b78';
        return `<details class="rsgrp" data-rsg="${pl}" ${op ? 'open' : ''} style="margin-top:12px;border:1px solid var(--line);border-left:8px solid ${gc};border-radius:12px;padding:6px 12px;background:color-mix(in srgb, ${gc} 7%, var(--card))"><summary style="cursor:pointer;list-style:revert;padding:6px 0"><h2 style="margin:0;display:inline;color:${gc}">${esc(PLANS[pl].label)}</h2> <span class="small muted">${list.length} route${list.length === 1 ? '' : 's'}${list.length ? ` · ${nSt} stops` : ''}</span> <span style="display:inline-flex;gap:3px;vertical-align:middle;margin-left:4px">${list.filter(x => !x.hidden).map(x => `<i title="${esc(x.label)}" style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${esc(x.color || gc)}"></i>`).join('')}</span>${allHidden ? ' <span class="flag amber">Hidden from crews</span>' : ''}</summary>
          <div class="row" style="justify-content:flex-end">${list.length ? `<button class="btn sm" data-hideall="${pl}" data-to="${allHidden ? 'show' : 'hide'}" type="button">${allHidden ? 'Show all' : 'Hide all'}</button>` : ''}${pl !== 'checks' && list.length && /^jody\b/i.test(((meP() || {}).name || '').trim()) ? `<button class="btn sm" data-bal="${pl}" type="button">⚖️ Balance routes</button>` : ''}${pl === 'checks' && !list.some(x => x.allSites) ? '<button class="btn sm" id="rsAllSites" type="button">+ All sites (not on call)</button>' : ''}<button class="btn sm" data-new="${pl}" type="button">+ New route</button></div></div>
          <div class="grid" style="margin-top:8px;margin-bottom:8px">${list.map(routeOverviewCard).join('') || '<p class="muted">No routes yet.</p>'}</div></details>`;
      }).join('') + archivedHTML();
    $$('details.rsgrp', p).forEach(d => d.addEventListener('toggle', () => lsSet('dr-rs-open-' + d.dataset.rsg, d.open ? '1' : '')));
    const allSec = o => { $$('details.rsgrp', p).forEach(d => { d.open = o; lsSet('dr-rs-open-' + d.dataset.rsg, o ? '1' : ''); }); const m = $('#allMap', p); if (m && !o) { m.open = false; lsSet('dr-allmap-open', false); } };
    if ($('#rsOpenAll', p)) $('#rsOpenAll', p).onclick = () => allSec(true); if ($('#rsShutAll', p)) $('#rsShutAll', p).onclick = () => allSec(false);
    const f = $('#rsFind');
    f.oninput = () => { rsFind = f.value; const pos = f.selectionStart; drawNowForce(); const g = $('#rsFind'); if (g) { g.focus(); g.setSelectionRange(pos, pos); } };
    $$('[data-open]', p).forEach(b => b.onclick = () => { rsRoute = b.dataset.open; lsSet('dr-rs-route', rsRoute); window.scrollTo(0, 0); drawNow(); });
    $$('[data-new]', p).forEach(b => b.onclick = () => { rsPlan = b.dataset.new; lsSet('dr-rs-plan', rsPlan); routeForm(null); });
    if ($('#rsAllSites', p)) $('#rsAllSites', p).onclick = newAllSitesRoute;
    const busy = new Set(running().flatMap(e => evRoutes(e).map(x => x.id)));
    const setHidden = async (ids, hide) => {
      if (hide && ids.some(id => busy.has(id))) return toast('A route in a running snow event can’t be hidden. End that event first.', 'bad');
      try { await backend.batch(ids.map(id => ({ op: 'update', path: 'routes/' + id, data: { hidden: hide } }))); toast(hide ? 'Hidden from crews' : 'Showing to crews'); } catch (e) { toast(errText(e), 'bad'); }
    };
    $$('[data-hide]', p).forEach(b => b.onclick = () => { const x = S.routes.find(y => y.id === b.dataset.hide); setHidden([x.id], !x.hidden); });
    $$('[data-hideall]', p).forEach(b => twoTap(b, b.dataset.to === 'hide' ? 'Tap again to hide all' : 'Tap again to show all', () =>
      setHidden(S.routes.filter(x => x.plan === b.dataset.hideall && !x.archived).map(x => x.id), b.dataset.to === 'hide')));
    $$('[data-unarch]', p).forEach(b => b.onclick = () => backend.update('routes/' + b.dataset.unarch, { archived: false, hidden: true }).then(() => toast('Route restored (hidden from crews until you show it)')).catch(e => toast(errText(e), 'bad')));
    $$('[data-delrt]', p).forEach(b => twoTap(b, 'Tap again: deletes it and its visits', () => deleteRoute(b.dataset.delrt)));
    $('#rsCheckAll').onclick = checkAllRoutes;
    $$('[data-bal]', p).forEach(b => b.onclick = () => openBalance({ S, backend, dialog, bestOrder, tourKm, running, evRoutes, drawNow }, b.dataset.bal));
    wireAllMap(p);
    return;
  }
  rsPlan = r.plan;
  p.innerHTML = `<p class="noprint"><button class="link" id="rsBack" type="button">← All routes</button> <span class="muted small">· ${esc(PLANS[r.plan].label)}</span></p><div id="rsBody"></div>`;
  $('#rsBack').onclick = () => { rsRoute = null; lsSet('dr-rs-route', null); drawNow(); };
  const stops = stopsOf(r), crewNames = (r.members || []).map(pname).join(', ');
  $('#rsBody').innerHTML = `<div class="card rhead" style="--c:${esc(r.color || '#1d5fa8')}"><div class="row" style="justify-content:space-between"><div><h2>${esc(r.label)}</h2>
      <div class="muted small">${esc(r.area || '')}${r.machine ? ' · ' + esc(r.machine) : ''} · Crew: ${esc(crewNames || r.crewLabel || 'none set')}</div></div>
      <button class="btn sm" id="editRoute" type="button">Route settings & crew</button></div>
      <details class="mapbox" ${lsGet('dr-admin-map', true) ? 'open' : ''}><summary>Route map</summary><div id="rmap" class="rmap"></div><p class="small muted" style="margin:4px 0 0">Numbers follow the stop order below. Dashed line: the driving order from ${esc(baseOf(r).name)} and back (straight lines, not roads).</p></details></div>
    <div class="card" style="padding:0">${stops.map((s, i) => `<div class="stoprow"><span class="n">${s.n}</span>
      <div><b>${esc(s.site.name)}</b> <span class="muted small">${esc(s.site.owner || '')} · ${addrList(s.site.addresses).map(esc).join(' / ')} ${hrs(s.lo, s.hi) ? '· ' + esc(hrs(s.lo, s.hi)) : ''}</span>
        ${s.site.deadline ? `<span class="flag red">${esc(s.site.deadline)}</span>` : ''}${s.site.pinExact === false ? '<span class="flag amber">pin estimated</span>' : ''}${contractTag(s.site) ? `<span class="flag amber">${esc(contractTag(s.site))}: crews don’t see it yet</span>`.replace('yet', /^Ended/.test(contractTag(s.site)) ? 'any more' : 'yet') : ''}</div>
      <div class="row"><button class="btn sm" data-up="${i}" ${i ? '' : 'disabled'} aria-label="Move up">↑</button><button class="btn sm" data-dn="${i}" ${i < stops.length - 1 ? '' : 'disabled'} aria-label="Move down">↓</button>
        <button class="btn sm" data-ed="${i}" type="button">Edit</button><button class="btn sm" data-mv="${i}" type="button">Move</button><button class="btn sm danger" data-rm="${i}" type="button">Remove</button></div></div>`).join('') || '<p class="muted" style="padding:12px">No stops yet.</p>'}</div>
    <p class="row">${r.allSites ? '<span class="small muted" style="flex-basis:100%">This route fills itself with every site on a route, except on-call sites. New sites are slotted in where they add the least driving. Check stop order now and then to tidy the whole loop.</span>' : ''}<button class="btn primary" id="addStop" type="button">+ Add a site to this route</button>${stops.length > 2 ? '<button class="btn" id="ckOrder" type="button">🧭 Check stop order</button>' : ''}</p>`;
  const setStops = (ns, msg) => backend.update('routes/' + r.id, { stops: ns }).then(() => toast(msg || 'Saved')).catch(e => toast(errText(e), 'bad'));
  const raw = (r.stops || []).filter(st => S.sites[st.siteId]);
  $$('[data-up]').forEach(b => b.onclick = () => { const i = +b.dataset.up, ns = raw.slice(); [ns[i - 1], ns[i]] = [ns[i], ns[i - 1]]; setStops(ns, 'Moved up'); });
  $$('[data-dn]').forEach(b => b.onclick = () => { const i = +b.dataset.dn, ns = raw.slice(); [ns[i + 1], ns[i]] = [ns[i], ns[i + 1]]; setStops(ns, 'Moved down'); });
  $$('[data-rm]').forEach(b => twoTap(b, 'Tap again', () => { const ns = raw.slice(); ns.splice(+b.dataset.rm, 1); setStops(ns, 'Removed from this route'); }));
  $$('[data-ed]').forEach(b => b.onclick = () => siteForm(r, +b.dataset.ed));
  $$('[data-mv]').forEach(b => b.onclick = () => moveForm(r, +b.dataset.mv));
  $('#addStop').onclick = () => addForm(r);
  if ($('#ckOrder')) $('#ckOrder').onclick = () => checkRouteForm(r);
  $('#editRoute').onclick = () => routeForm(r);
  const box = $('#rsBody .mapbox'), draw = () => drawRouteMap($('#rmap'), stops, { key: 'office-' + r.id, color: r.color, base: baseOf(r) });
  let was = box.open;
  box.addEventListener('toggle', () => { if (box.open === was) return; was = box.open; lsSet('dr-admin-map', box.open); if (box.open) draw(); });
  if (box.open) draw();
}
function archivedHTML() {
  const arch = S.routes.filter(x => x.archived && !x.temp && PLANS[x.plan]).sort((a, b) => a.label.localeCompare(b.label));
  if (!arch.length) return '';
  return `<details class="card noprint" style="margin-top:18px"><summary><b>Archived routes</b> <span class="muted small">(${arch.length}: crews don’t see these)</span></summary>
    ${arch.map(x => `<div class="stoprow" style="grid-template-columns:minmax(0,1fr) auto"><div><b>${esc(x.label)}</b> <span class="muted small">${esc(PLANS[x.plan].short)} · ${(x.stops || []).length} stops</span></div>
      <div class="row"><button class="btn sm" data-unarch="${esc(x.id)}" type="button">Restore</button>${canDeleteEvents() ? `<button class="btn sm danger" data-delrt="${esc(x.id)}" type="button">Delete for good</button>` : ''}</div></div>`).join('')}</details>`;
}
function siteFields(s, st, noHours) {
  s = s || {}; st = st || {};
  return `<label class="f">Site name</label><input id="sName" value="${esc(s.name || '')}">
    <label class="f">Job code <span class="muted small">(from Nektar, e.g. RIV-0009)</span></label><input id="sJob" value="${esc(s.jobCode || '')}" placeholder="e.g. RIV-0009">
    <label class="f">Client / property owner</label><input id="sOwner" value="${esc(s.owner || '')}">
    <label class="f">Bill to <span class="muted small">(leave blank if it’s the client above)</span></label><input id="sBill" value="${esc(s.billTo || '')}" placeholder="e.g. Gorilla Property Services">
    <label class="f">How it’s serviced</label><select id="sKind"><option value="">On a route (regular)</option><option value="oncall" ${s.onCall ? 'selected' : ''}>On call: sent out as a quick job when the client calls</option></select>
    <label class="chk" style="margin-top:6px"><input type="checkbox" id="sPri" ${s.priority ? 'checked' : ''} style="width:auto"> ⭐ <b>Priority site</b> <span class="small muted">· done first when a snow event starts with “Priority sites first”</span></label>
    <div class="two"><div><label class="f">Contract starts <span class="muted small">(optional)</span></label><input type="date" id="sFrom" value="${s.startsOn ? dateVal(new Date(s.startsOn)) : ''}"></div>
      <div><label class="f">Contract ends <span class="muted small">(optional)</span></label><input type="date" id="sTo" value="${s.endsOn ? dateVal(new Date(s.endsOn)) : ''}"></div></div>
    <p class="small muted" style="margin-top:2px">Before the start date or after the end date the site stays on its routes here, but crews don’t see it and it isn’t in snow events.</p>
    <label class="f">Address(es), one per line</label><textarea id="sAddr" rows="2">${esc((s.addresses || []).join('\n'))}</textarea>
    <label class="f">Map pin</label>
    <p class="row" style="margin:0 0 6px"><button class="btn sm" id="sFind" type="button">📍 Find the address on the map</button><button class="btn sm" id="sShow" type="button">${s.lat != null ? 'Show / move the pin' : 'Drop a pin myself'}</button></p>
    <div id="sMapPrev" class="rmap" style="height:260px" hidden></div><div class="small muted" id="sMapHelp" hidden>Drag the pin, or tap the map, to put it on the exact spot (the entrance crews use).</div>
    <input id="sPin" placeholder="Or paste a Google Maps link, or “lat, lon”" value="${s.lat != null ? `${s.lat}, ${s.lon}` : ''}" style="margin-top:6px">
    <div class="small muted">Easiest: in Google Maps, <b>right-click the spot</b> (or press and hold on a phone) and tap the numbers at the top to copy them, then paste here.
      Long Google Maps links work too. Short “maps.app.goo.gl” share links can’t be read: open the link, then copy the long address from the browser bar. Or tap 📍 Find the address on the map.</div>
    ${noHours ? '' : `<div class="two"><div><label class="f">Planned hrs (this route)</label><input id="sLo" inputmode="decimal" value="${st.lo ?? ''}"></div><div><label class="f">Up to hrs (if a range)</label><input id="sHi" inputmode="decimal" value="${st.hi ?? ''}"></div></div>`}
    <label class="f">Services included per month <span class="muted small">(from the contract; leave blank if unlimited. Visits past this are flagged extra billing)</span></label>
    ${(mm => `<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">${Object.entries(SVC).map(([k, l]) => `<div><label class="small" for="sMax-${k}">${l}</label><input id="sMax-${k}" inputmode="numeric" value="${mm[k] ?? ''}" placeholder="—"></div>`).join('')}</div>`)(s.monthMax && typeof s.monthMax === 'object' ? s.monthMax : {})}
    <label class="f">Deadline (shows in red)</label><input id="sDead" value="${esc(s.deadline || '')}" placeholder="e.g. Must be done by 5:00 AM">
    <label class="f">Access: keys, gate or lockbox codes, who to call</label><input id="sAcc" value="${esc(s.access || '')}">
    <label class="f">Snow piles: where to put them, where never to pile</label><input id="sPile" value="${esc(s.piles || '')}">
    <label class="f">Hazards</label><input id="sHaz" value="${esc(s.hazards || '')}">
    <label class="f">Other notes</label><input id="sNote" value="${esc(s.notes || '')}">
    <label class="f">Site map file name (in the maps folder on GitHub)</label><input id="sMap" value="${esc(s.mapFile || '')}" placeholder="e.g. fidelity.pdf">`;
}
function readSite(old) {
  const pin = $('#sPin').value.trim(), ll = pin ? parseLatLon(pin) : null;
  if (pin && !ll) { toast(/goo\.gl|maps\.app/i.test(pin) ? 'Short share links can’t be read: open it, copy the long link from the browser bar, or right-click the spot in Google Maps and copy the numbers.' : 'Couldn’t read that map pin. In Google Maps, right-click the spot and copy the numbers at the top, then paste them here.', 'bad'); return null; }
  const name = $('#sName').value.trim(); if (!name) { toast('Site name is needed', 'bad'); return null; }
  const dms = id => $(id) && $(id).value ? new Date($(id).value + 'T00:00').getTime() : null, from = dms('#sFrom'), to = dms('#sTo');
  if (from && to && to < from) { toast('The contract end date is before the start date', 'bad'); return null; }
  const num = id => { const v = $(id) ? $(id).value.trim() : ''; return v === '' ? null : +v; };
  const moved = ll && (!old || old.lat !== ll.lat || old.lon !== ll.lon);
  const est = $('#sPin').dataset.est === '1';   // pin came from the address search and wasn't moved by hand
  return { site: { name, priority: $('#sPri') ? $('#sPri').checked : !!(old && old.priority), owner: $('#sOwner').value.trim(), billTo: $('#sBill').value.trim(), addresses: $('#sAddr').value.split('\n').map(x => x.trim()).filter(Boolean),
      lat: ll ? ll.lat : (old ? old.lat ?? null : null), lon: ll ? ll.lon : (old ? old.lon ?? null : null), q: moved ? `${ll.lat},${ll.lon}` : (old ? old.q || null : null),
      pinExact: moved ? !est : (old ? old.pinExact !== false : false), deadline: $('#sDead').value.trim(), access: $('#sAcc').value.trim(), piles: $('#sPile').value.trim(),
      hazards: $('#sHaz').value.trim(), notes: $('#sNote').value.trim(), mapFile: $('#sMap').value.trim(), jobCode: $('#sJob') ? $('#sJob').value.trim().toUpperCase() : (old ? old.jobCode || '' : ''), monthMax: { plow: num('#sMax-plow'), sidewalk: num('#sMax-sidewalk'), sanding: num('#sMax-sanding') }, onCall: $('#sKind') ? $('#sKind').value === 'oncall' : false, startsOn: from, endsOn: to },
    lo: num('#sLo'), hi: num('#sHi') };
}
/* Map pin tools inside any site form: look the address up (OpenStreetMap), then drag the pin to the exact spot. */
const CAL = { lat: 51.045, lon: -114.06 };
async function geocode(addr) {
  const q = encodeURIComponent(/alberta|\bab\b/i.test(addr) ? addr : addr + ', Alberta');
  const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=ca&viewbox=-115.2,51.6,-112.8,50.5&q=${q}`, { headers: { 'Accept-Language': 'en' } });
  if (!res.ok) throw new Error('lookup');
  const r = (await res.json())[0];
  return r ? { lat: +(+r.lat).toFixed(6), lon: +(+r.lon).toFixed(6) } : null;
}
function wirePinTools(d) {
  const pinIn = $('#sPin', d); if (!pinIn) return;
  let map = null, mk = null;
  const setPin = (ll, est) => { pinIn.value = `${ll.lat}, ${ll.lon}`; pinIn.dataset.est = est ? '1' : ''; };
  const show = async (ll, zoom) => {
    let L; try { L = await loadLeafletOnce(); } catch (e) { toast('The map needs an internet connection', 'bad'); return; }
    const box = $('#sMapPrev', d); box.hidden = false; $('#sMapHelp', d).hidden = false;
    if (!map) {
      map = L.map(box, { scrollWheelZoom: false });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
      map.on('click', e => { const p = { lat: +e.latlng.lat.toFixed(6), lon: +e.latlng.lng.toFixed(6) }; place(p); setPin(p, false); });
    }
    map.setView([ll.lat, ll.lon], zoom); setTimeout(() => map.invalidateSize(), 60);
  };
  const place = ll => {
    if (mk) mk.setLatLng([ll.lat, ll.lon]);
    else { mk = window.L.marker([ll.lat, ll.lon], { draggable: true }).addTo(map); mk.on('dragend', () => { const p = mk.getLatLng(); setPin({ lat: +p.lat.toFixed(6), lon: +p.lng.toFixed(6) }, false); }); }
  };
  $('#sFind', d).onclick = async () => {
    const addr = ($('#sAddr', d).value.split('\n').map(x => x.trim()).filter(Boolean)[0]) || '';
    if (!addr) { toast('Type the address first', 'bad'); return; }
    const b = $('#sFind', d); b.disabled = true; b.textContent = 'Looking it up…';
    try {
      const ll = await geocode(addr);
      if (!ll) { toast('Couldn’t find that address. Tap the map to drop the pin yourself.', 'bad'); await show(CAL, 11); return; }
      setPin(ll, true); await show(ll, 17); place(ll);
      toast('Found it. Check the pin and drag it if it’s off.');
    } catch (e) { toast('Address lookup isn’t reachable right now. Paste a Google Maps link instead.', 'bad'); }
    finally { b.disabled = false; b.textContent = '📍 Find the address on the map'; }
  };
  $('#sShow', d).onclick = async () => { const ll = parseLatLon(pinIn.value); await show(ll || CAL, ll ? 17 : 11); if (ll) place(ll); };
}
/* Jody only: delete a site (e.g. a duplicate). It comes off every route; its past visits are deleted too.
   Not allowed while a crew is on site there. */
async function deleteSite(id) {
  const s = S.sites[id]; if (!s || !canDeleteEvents()) return;
  try {
    const vs = await backend.list('visits', [['siteId', '==', id]]);
    if (vs.some(v => v.status === 'open')) { toast('A crew is on site there right now. Try again once they finish.', 'bad'); return; }
    const ops = [...S.routes.filter(r => (r.stops || []).some(x => x.siteId === id)).map(r => ({ op: 'update', path: 'routes/' + r.id, data: { stops: r.stops.filter(x => x.siteId !== id) } })),
      ...vs.map(v => ({ op: 'delete', path: 'visits/' + v.id })), ...mapDocIds(s).map(m => ({ op: 'delete', path: 'sitemaps/' + m })), { op: 'delete', path: 'sites/' + id }];
    for (let i = 0; i < ops.length; i += 400) await backend.batch(ops.slice(i, i + 400));
    QJ.sites = QJ.sites.filter(x => x !== id);
    toast('Deleted: ' + s.name);
  } catch (e) { toast(errText(e), 'bad'); }
}
/* Edit a site's details from anywhere (Addresses tab): everything except route hours. */
function editSite(id) {
  const s = S.sites[id]; if (!s) return;
  const on = routesOfSite(id).map(x => PLANS[x.plan].short + ' ' + x.label);
  const d = dialog('Edit site', `${on.length ? `<p class="small muted">Changes show on: ${esc(on.join(', '))}. Planned hours are set on each route.</p>` : ''}${modOk('sforms') ? inspectHTML(id) : ''}${siteFields(s, null, true)}
    ${canDeleteEvents() ? '<p class="small muted">“Delete site” removes it from every route and deletes its visit history. For a duplicate, check the copy you’re keeping first.</p>' : ''}`,
    [{ label: 'Cancel' }, ...(canDeleteEvents() ? [{ label: 'Delete site', cls: 'danger', two: 'Tap again to delete it for good', run: async d => { d.close(); await deleteSite(id); } }] : []), { label: 'Save', cls: 'primary', run: async d => {
      const v = readSite(s); if (!v) return;
      try { await backend.set('sites/' + id, v.site, { merge: true }); d.close(); toast('Site saved'); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  wirePinTools(d); if (modOk('sforms')) wireInspect(d, () => d.close());
}
/* Add an address that isn't on a route yet (or copy one, e.g. the same mall billed to someone else), optionally putting it on a route. */
function newSite(copyOf) {
  const c = copyOf ? { ...S.sites[copyOf], name: S.sites[copyOf].name + ' – ', billTo: '' } : null;
  const rs = S.routes.filter(r => !r.archived && !r.temp && PLANS[r.plan]).sort((a, b) => (a.order || 0) - (b.order || 0));
  const d = dialog(copyOf ? 'Copy as a new site' : 'Add an address',
    `${copyOf ? '<p class="small muted">Same address, pin and notes, kept as its own site so its visits and billing stay separate. Give it a name you’ll tell apart (e.g. add who it’s billed to) and fill in Bill to.</p>' : ''}${siteFields(c, null, true)}
    <label class="f">Put it on a route <span class="muted small">(optional)</span></label><select id="nsRoute"><option value="">Not on a route for now</option>${rs.map(r => `<option value="${esc(r.id)}">${esc(PLANS[r.plan].short)} · ${esc(r.label)}</option>`).join('')}</select>
    <div class="two" id="nsHrs" hidden><div><label class="f">Planned hrs</label><input id="sLo" inputmode="decimal"></div><div><label class="f">Up to hrs</label><input id="sHi" inputmode="decimal"></div></div>
    <p class="small muted">It goes at the end of the route; reorder it on Routes.</p>`,
    [{ label: 'Cancel' }, { label: copyOf ? 'Save copy' : 'Add address', cls: 'primary', run: async d => {
      const v = readSite(null); if (!v) return;
      if (copyOf) Object.assign(v.site, { mapFile: v.site.mapFile || S.sites[copyOf].mapFile || '' });
      if (v.site.lat == null && c && c.lat != null) Object.assign(v.site, { lat: c.lat, lon: c.lon, q: c.q || null, pinExact: c.pinExact });
      let id = slug(v.site.name) || 'site'; while (S.sites[id]) id += '-2';
      const ops = [{ op: 'set', path: 'sites/' + id, data: v.site }], rid = $('#nsRoute').value, r = S.routes.find(x => x.id === rid);
      if (r) ops.push({ op: 'update', path: 'routes/' + r.id, data: { stops: [...(r.stops || []), { siteId: id, lo: v.lo, hi: v.hi ?? v.lo }] } });
      try { await backend.batch(ops); d.close(); toast(r ? `Added to ${r.label}` : 'Address added'); adFind = v.site.name; if (S.tab === 'sites' || S.tab === 'addrs') drawNow(); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  $('#nsRoute').onchange = () => { $('#nsHrs').hidden = !$('#nsRoute').value; };
  wirePinTools(d);
}
function siteForm(r, i) {
  const st = r.stops[i], s = S.sites[st.siteId];
  const other = S.routes.filter(x => x.id !== r.id && (x.stops || []).some(y => y.siteId === st.siteId)).map(x => PLANS[x.plan].short + ' ' + x.label);
  const sd = dialog('Edit site', `${other.length ? `<p class="small muted">Name, address, pin and notes also change on: ${esc(other.join(', '))}. Hours are for this route only.</p>` : ''}${siteFields(s, st)}`,
    [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async d => {
      const v = readSite(s); if (!v) return;
      const ns = r.stops.slice(); ns[i] = { ...st, lo: v.lo, hi: v.hi ?? v.lo };
      try { await backend.batch([{ op: 'set', path: 'sites/' + st.siteId, data: v.site, merge: true }, { op: 'update', path: 'routes/' + r.id, data: { stops: ns } }]); d.close(); toast('Site saved'); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  wirePinTools(sd);
}
/* Add a site to a route. From the Live dashboard (ev given) a regular route can take it for this event only, or for good. */
// Change a quick job's work and billing after it started: the job's own, and any site that's different. Tickets and the monthly counts
// are worked out from the route, so finished visits follow the change too.
function qjWorkForm(rid, eid) {
  const r = S.routes.find(x => x.id === rid); if (!r) return;
  const ev = evById(eid), stops = ev ? evStops(ev, r, S.sites).filter(x => !x.skip) : (r.stops || []), job = qjSvcs(r);
  const sv = (name, cur) => QJ_TASKS.map(([k, l]) => `<label class="chk" style="display:inline-flex;margin:2px 10px 2px 0"><input type="checkbox" data-${name}="${k}" ${cur.includes(k) ? 'checked' : ''}> ${esc(l)}</label>`).join('');
  const bl = (id, cur, same) => `<select id="${id}">${same ? `<option value="">Same as the job</option>` : ''}${QJ_BILL.map(([k, l]) => `<option value="${k}" ${cur === k ? 'selected' : ''}>${esc(l.split(':')[0])}</option>`).join('')}</select>`;
  const d = dialog(`🧰 Work & billing: ${r.label}`, `<p class="small muted" style="margin-top:0">Fix the work or billing on this quick job. Finished visits’ field tickets and the monthly counts follow the change.</p>
    <label class="f">Work on the job</label><div>${sv('jw', job)}</div>
    <label class="f" for="jwB">Billing for the job</label>${bl('jwB', r.bill || 'contract', false)}
    <h3 style="margin:14px 0 4px">Sites</h3><p class="small muted" style="margin:0 0 6px">Leave a site on “Same as the job” unless it’s different.</p>
    ${stops.map((x, i) => { const st = (r.stops || []).find(y => y.siteId === x.siteId) || {}, own = st.svcs && st.svcs.length && !sameSvcs(st.svcs, job);
      return `<div style="border-top:1px solid var(--line);padding:8px 0"><b>${esc((S.sites[x.siteId] || {}).name || x.siteId)}</b>
        <div class="row" style="gap:8px;flex-wrap:wrap;align-items:center;margin-top:4px"><label class="small">Work <select data-sw="${i}"><option value="">Same as the job</option><option value="own" ${own ? 'selected' : ''}>Different…</option></select></label>
        <label class="small">Billing ${bl('sb' + i, st.bill && st.bill !== r.bill ? st.bill : '', true)}</label></div>
        <div data-swbox="${i}" style="${own ? '' : 'display:none'};margin-top:4px">${sv('s' + i, own ? st.svcs : job)}</div></div>`; }).join('') || '<p class="muted">No sites yet.</p>'}`,
    [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async d => {
      const nj = $$('[data-jw]', d).filter(c => c.checked).map(c => c.dataset.jw); if (!nj.length) return toast('Pick the work on the job', 'bad');
      const bill = $('#jwB', d).value, siteSet = {};
      stops.forEach((x, i) => { const own = d.querySelector(`[data-sw="${i}"]`).value === 'own', ks = $$(`[data-s${i}]`, d).filter(c => c.checked).map(c => c.dataset['s' + i]), b = $('#sb' + i, d).value;
        siteSet[x.siteId] = { svcs: own && ks.length && !sameSvcs(ks, nj) ? ks : null, bill: b && b !== bill ? b : null }; });
      const ns = (r.stops || []).map(st => { const o = { ...st }, z = siteSet[st.siteId]; if (!z) return o; delete o.svcs; delete o.bill; if (z.svcs) o.svcs = z.svcs; if (z.bill) o.bill = z.bill; return o; });
      try { await backend.update('routes/' + rid, { svcs: nj, svc: nj[0], bill, stops: ns, editedBy: S.me, editedMs: Date.now() }); toast('Work & billing saved'); d.close(); }
      catch (e) { toast(errText(e), 'bad'); } } }]);
  $$('[data-sw]', d).forEach(sel => sel.onchange = () => { d.querySelector(`[data-swbox="${sel.dataset.sw}"]`).style.display = sel.value === 'own' ? '' : 'none'; });
}
// Is this site already out tonight on another route or quick job with the same work (and not done there yet)?
const PLAN_WORK = { plow: ['plow', 'drivelanes'], drivelanes: ['plow', 'drivelanes'], sidewalk: ['sidewalk'], day: ['plow', 'drivelanes', 'sidewalk'], sanding: ['sanding'], checks: ['checks'], heavy: ['checks'], touch: ['checks'] };
const workAt = (r, siteId) => { if (r.plan !== 'quick') return PLAN_WORK[r.plan] || []; const st = (r.stops || []).find(x => x.siteId === siteId); const k = st && st.svcs && st.svcs.length ? st.svcs : qjSvcs(r); return k.flatMap(x => x === 'plow' || x === 'drivelanes' ? ['plow', 'drivelanes'] : [x]); };
function dupOn(siteId, work, not = {}) {
  const want = new Set(work.flatMap(x => x === 'plow' || x === 'drivelanes' ? ['plow', 'drivelanes'] : [x]));
  return running().flatMap(e => evRoutes(e).filter(r => !(e.id === not.eid && r.id === not.rid) && !(e.closedR && e.closedR[r.id]))
    .filter(r => evStops(e, r, S.sites).some(x => x.siteId === siteId && !x.skip) && !visitsOf(e.id).some(v => v.routeId === r.id && v.siteId === siteId && v.status === 'done'))
    .filter(r => !want.size || workAt(r, siteId).some(k => want.has(k))).map(r => ({ e, r })));
}
const dupLabel = ({ e, r }) => `${r.label}${r.plan !== 'quick' && PLANS[r.plan] ? ' (' + PLANS[r.plan].short + ')' : ''}${e.quick || r.temp ? '' : ' · ' + (e.name || 'snow event')}`;
// Take the site off those routes for tonight (a skip that says where it went), with the audit log entry.
async function offThere(siteId, dups, why) {
  for (const { e, r } of dups) {
    const fresh = await backend.get('events/' + e.id); const mods = JSON.parse(JSON.stringify((fresh && fresh.mods) || {})); const m = mods[r.id] = mods[r.id] || {};
    if ((r.stops || []).some(x => x.siteId === siteId)) { m.skip = m.skip || {}; m.skip[siteId] = { why, by: S.me, at: Date.now() }; } else dropAdd(m, siteId);
    logMod(m, 'skip', siteId, { why });
    await backend.update('events/' + e.id, { mods });
  }
}
function addForm(r, after, ev) {
  const tonight = !!(ev && !r.temp && ev.active === true);
  const used = new Set((tonight ? evStops(ev, r, S.sites).filter(x => !x.skip) : (r.stops || [])).map(s => s.siteId));
  const opts = Object.values(S.sites).filter(s => !used.has(s.id)).sort((a, b) => a.name.localeCompare(b.name));
  const d = dialog(`Add a site to ${r.label}`, `<label class="f">Find a site</label><input id="aFind" type="search" placeholder="Type a name or address to narrow the list" autocomplete="off"><select id="aPick" style="margin-top:6px"><option value="__new">+ A new site</option>${opts.map(s => `<option value="${s.id}">${esc(s.name)} – ${esc(addrList(s.addresses)[0] || '')}</option>`).join('')}</select>
    ${tonight ? `<label class="f">Add it</label><div class="checks"><label><input type="radio" name="aWhen" value="ev" checked> For this event only <span class="small muted">(the route stays as it is)</span></label><label><input type="radio" name="aWhen" value="route"> To the route for good</label></div>` : ''}
    ${r.plan === 'quick' ? `<label class="f" for="aBill">Billing for this site</label><select id="aBill"><option value="">Same as the job (${esc((QJ_BILL.find(x => x[0] === r.bill) || ['', 'not set'])[1].split(/:\s*|\s+-\s+/)[0])})</option>${QJ_BILL.filter(x => x[0] !== r.bill).map(([k, l]) => `<option value="${k}">${esc(l.split(/:\s*|\s+-\s+/)[0])}</option>`).join('')}</select><p class="small muted" style="margin:2px 0 0">Its field ticket and the monthly service counts use this billing.</p>
      <label class="f">Work at this site <span class="small muted">(the job is: ${esc(svcNames(qjSvcs(r)) || 'not set')})</span></label><div class="chips" id="aSvc">${QJ_TASKS.map(([k, l]) => `<label class="chk" style="display:inline-flex;margin:2px 10px 2px 0"><input type="checkbox" data-asv="${k}" ${qjSvcs(r).includes(k) ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</div><p class="small muted" style="margin:2px 0 0">Leave it as the job if it’s the same work. Change it if this site gets something different (e.g. sanding only).</p>` : ''}
    <div id="aDup"></div>
    <label class="f">Put it at stop number</label><input id="aPos" inputmode="numeric" value="${(tonight ? evStops(ev, r, S.sites).length : (r.stops || []).length) + 1}">
    <div id="aNew">${siteFields(null, null)}</div><div id="aOld" hidden><div class="two"><div><label class="f">Planned hrs</label><input id="oLo" inputmode="decimal"></div><div><label class="f">Up to hrs</label><input id="oHi" inputmode="decimal"></div></div></div>`,
    [{ label: 'Cancel' }, { label: 'Add', cls: 'primary', run: async d => {
      const evOnly = tonight && ($('input[name=aWhen]:checked') || {}).value === 'ev';
      const pos = Math.max(1, Math.min((evOnly ? evStops(ev, r, S.sites).length : (r.stops || []).length) + 1, parseInt($('#aPos').value, 10) || 1)) - 1, ns = (r.stops || []).slice(), ops = [];
      if ($('#aPick').value === '__new') {
        const v = readSite(null); if (!v) return;
        let id = slug(v.site.name); while (S.sites[id]) id += '-2';
        ops.push({ op: 'set', path: 'sites/' + id, data: v.site }); ns.splice(pos, 0, { siteId: id, lo: v.lo, hi: v.hi ?? v.lo });
      } else {
        const lo = $('#oLo').value.trim() === '' ? null : +$('#oLo').value, hi = $('#oHi').value.trim() === '' ? lo : +$('#oHi').value;
        ns.splice(pos, 0, { siteId: $('#aPick').value, lo, hi });
      }
      if (r.plan === 'quick' && $('#aBill') && $('#aBill').value) ns[pos] = { ...ns[pos], bill: $('#aBill').value };
      if (r.plan === 'quick' && $('#aSvc')) { const ks = $$('[data-asv]').filter(c => c.checked).map(c => c.dataset.asv); if (!ks.length) { toast('Pick the work at this site', 'bad'); return; } if (!sameSvcs(ks, qjSvcs(r))) ns[pos] = { ...ns[pos], svcs: ks }; }
      if (evOnly) {
        // Tonight only: goes on the event, at that spot in tonight's list. A skipped stop just comes back.
        const add = ns[pos], cur = evStops(ev, r, S.sites).find(x => x.siteId === add.siteId);
        const mods = modsData(ev.id, { [r.id]: m => { if (cur && cur.skip) dropSkip(m, add.siteId); else { dropAdd(m, add.siteId); m.add = [...(m.add || []), { ...add, pos, by: S.me, at: Date.now() }]; } } }, ev.mods);
        ops.push({ op: 'update', path: 'events/' + ev.id, data: { mods } });
      } else ops.push({ op: 'update', path: 'routes/' + r.id, data: { stops: ns } });
      const dups = curDups(), off = dups.length && ($('input[name=aDupW]:checked') || {}).value === 'off', added = $('#aPick').value;
      try { await backend.batch(ops); if (off) await offThere(added, dups, 'Moved to ' + r.label); d.close();
        toast(off ? `Site added, and taken off ${dups.length === 1 ? dupLabel(dups[0]) : dups.length + ' other routes'} for tonight` : evOnly || r.temp || ev ? 'Site added: the crew sees it right away' : 'Site added'); if (after) setTimeout(after, 50); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  // ⚠️ Already allocated: the same site with the same work is out on another route or quick job right now.
  const curDups = () => { const id = $('#aPick').value; if (!id || id === '__new' || !(ev && ev.active === true) && !r.temp) return [];
    const work = r.plan === 'quick' ? ($('#aSvc') ? $$('[data-asv]').filter(c => c.checked).map(c => c.dataset.asv) : qjSvcs(r)) : PLAN_WORK[r.plan] || [];
    return dupOn(id, work, { eid: ev && ev.id, rid: r.id }); };
  const showDup = () => { const dups = curDups(), nm = (S.sites[$('#aPick').value] || {}).name || 'This site';
    $('#aDup').innerHTML = dups.length ? `<div class="banner warn" style="margin:10px 0"><b>⚠️ Already allocated.</b> ${esc(nm)} is already out tonight on ${dups.map(x => '<b>' + esc(dupLabel(x)) + '</b>').join(', ')}, with the same work, not done yet.
      <div class="checks" style="margin-top:6px"><label><input type="radio" name="aDupW" value="off" checked> Take it off there <span class="small muted">(skipped there: “Moved to ${esc(r.label)}”)</span></label><label><input type="radio" name="aDupW" value="both"> Keep it on both</label></div></div>` : ''; };
  d.addEventListener('change', e => { if (e.target && (e.target.id === 'aPick' || e.target.dataset.asv !== undefined)) showDup(); });
  $('#aPick').onchange = () => { const n = $('#aPick').value === '__new'; $('#aNew').hidden = !n; $('#aOld').hidden = n; showDup(); };
  wirePinTools(d);
  $('#aFind').oninput = () => {
    const w = $('#aFind').value.toLowerCase().split(/\s+/).filter(Boolean); let firstHit = null;
    $$('#aPick option').forEach(o => { if (o.value === '__new') return; const hit = w.every(x => o.textContent.toLowerCase().includes(x)); o.hidden = !hit; if (hit && !firstHit) firstHit = o; });
    $('#aPick').value = w.length && firstHit ? firstHit.value : '__new'; $('#aPick').onchange();
  };
}
function moveForm(r, i) {
  const st = r.stops[i], others = S.routes.filter(x => x.plan === r.plan && x.id !== r.id);
  dialog(`Move ${S.sites[st.siteId].name}`, `<label class="f">To route</label><select id="mTo">${others.map(x => `<option value="${x.id}">${esc(x.label)}${x.crewLabel ? ' · ' + esc(x.crewLabel) : ''}</option>`).join('')}</select>
    <label class="f">At stop number (blank = last)</label><input id="mPos" inputmode="numeric">`,
    [{ label: 'Cancel' }, { label: 'Move', cls: 'primary', run: async d => {
      const to = S.routes.find(x => x.id === $('#mTo').value); if (!to) return;
      const from = r.stops.slice(); from.splice(i, 1);
      const dest = (to.stops || []).filter(x => x.siteId !== st.siteId), pos = parseInt($('#mPos').value, 10);
      dest.splice(pos ? Math.max(0, Math.min(dest.length, pos - 1)) : dest.length, 0, st);
      try { await backend.batch([{ op: 'update', path: 'routes/' + r.id, data: { stops: from } }, { op: 'update', path: 'routes/' + to.id, data: { stops: dest } }]); d.close(); toast('Moved to ' + to.label); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
}
function routeForm(r) {
  const isNew = !r; r = r || { plan: rsPlan, label: '', area: '', crewLabel: '', machine: '', color: '#1d5fa8', members: [] };
  const crew = S.people.filter(p => p.active !== false);
  dialog(isNew ? 'New route' : 'Route settings & crew', `<label class="f">Route name</label><input id="rL" value="${esc(r.label)}" placeholder="e.g. Sidewalk Crew 5">
    <label class="f">Route type <span class="muted small">(which section it’s listed under)</span></label><select id="rP">${Object.keys(PLANS).filter(pl => pl !== 'quick').map(pl => `<option value="${pl}" ${r.plan === pl ? 'selected' : ''}>${esc(PLANS[pl].label)}</option>`).join('')}</select>
    <label class="f">Area</label><input id="rA" value="${esc(r.area || '')}">
    <div class="two"><div><label class="f">Machine (optional)</label><input id="rM" value="${esc(r.machine || '')}"></div><div><label class="f">Colour</label><input id="rC" type="color" value="${esc(r.color || '#1d5fa8')}" style="height:44px"></div></div>
    <div class="two"><div><label class="f">Starts from</label><select id="rB"><option value="">Automatic (sanding: sand yard, others: Yard 1)</option><option value="yard" ${r.base === 'yard' ? 'selected' : ''}>${esc(YARD.name)}</option><option value="sand" ${r.base === 'sand' ? 'selected' : ''}>${esc(SAND_YARD.name)}</option></select></div>
      <div><label class="f">Lots per load <span class="muted small">(sand yard only)</span></label><input id="rPer" type="number" min="1" max="20" inputmode="numeric" value="${esc(r.perLoad || '')}" placeholder="4"></div></div>
    <p class="small muted" style="margin-top:2px">Used for the crew’s directions and the stop-order check. Crews decide when to fill up; it isn’t added to their stops.</p>
    <div id="rAllW" ${r.plan === 'checks' ? '' : 'hidden'}><label class="f">Sites on this route</label><select id="rAll"><option value="">I pick the sites</option><option value="1" ${r.allSites ? 'selected' : ''}>Every site on a route, except on-call (kept up to date)</option></select></div>
    <label class="f">Usual crew (they see this route first)</label><div class="checks">${crew.map(p => `<label><input type="checkbox" value="${p.id}" ${(r.members || []).includes(p.id) ? 'checked' : ''}>${esc(p.name)}</label>`).join('')}</div>
    ${isNew ? '' : `<p class="small muted">To retire a route, use “Archive route”: it disappears for crews but stays in old reports.${canDeleteEvents() ? ' “Delete route” removes it for good, including its visits in old reports.' : ''}</p>`}`,
    [{ label: 'Cancel' }, ...(isNew ? [] : [{ label: 'Archive route', cls: 'danger', two: 'Tap again to archive', run: async d => { await backend.update('routes/' + r.id, { archived: true }).catch(e => toast(errText(e), 'bad')); d.close(); rsRoute = null; lsSet('dr-rs-route', null); } }]),
      ...(!isNew && canDeleteEvents() ? [{ label: 'Delete route', cls: 'danger', two: 'Tap again: deletes it and its visit history', run: async d => { d.close(); await deleteRoute(r.id); } }] : []),
      { label: 'Save', cls: 'primary', run: async d => {
        const label = $('#rL').value.trim(); if (!label) return toast('Route name is needed', 'bad');
        const members = $$('#dlgB .checks input:checked').map(i => i.value);
        const crewLabel = members.map(id => first(id)).join(members.length > 2 ? ', ' : ' & ').replace(/, ([^,]*)$/, ' & $1');
        const data = { label, area: $('#rA').value.trim(), machine: $('#rM').value.trim(), color: $('#rC').value, members, crewLabel, plan: $('#rP').value, base: $('#rB').value, perLoad: +$('#rPer').value || null, allSites: $('#rP').value === 'checks' && $('#rAll').value === '1' };
        if (!isNew && data.plan !== r.plan && running().some(e => (e.routes || []).includes(r.id))) return toast('This route is in a running snow event. End it (or take the route out) before changing its type.', 'bad');
        try {
          if (isNew) { const id = data.plan + '-' + slug(label); await backend.set('routes/' + id, { ...data, order: Math.max(0, ...S.routes.map(x => x.order || 0)) + 1, stops: [] }); rsRoute = id; lsSet('dr-rs-route', id); }
          else await backend.update('routes/' + r.id, data);
          if (!isNew && data.plan !== r.plan) { rsPlan = data.plan; lsSet('dr-rs-plan', rsPlan); }
          d.close(); toast(!isNew && data.plan !== r.plan ? `Route moved to ${PLANS[data.plan].label}` : 'Route saved');
        } catch (e) { toast(errText(e), 'bad'); }
      } }]);
  $('#rP').addEventListener('change', () => { $('#rAllW').hidden = $('#rP').value !== 'checks'; });
}

/* ---------- People & PINs ---------- */
async function rebuildRoster() {
  const people = (await backend.list('people')).filter(p => p.active !== false && p.pinUid);
  // off: has office access, so the crew sign-in sends them to their office email login (one login each, then the Crew switch).
  await backend.set('roster/public', { v: 2, people: people.map(p => ({ id: p.id, name: p.name, gen: p.gen || 1, pv: p.pinV || 1, len: p.pinLen || 6, ...(p.role === 'admin' ? { off: 1 } : {}) })).sort((a, b) => a.name.localeCompare(b.name)) });
}
// Admin → an employee's whole file in one place: work details, app access, pay & time, personal and emergency contacts (from onboarding), and their safety record.
// The Safety module's Employee profiles show only the safety part, so the safety person never sees the rest.
// Reports → Employee list: tick what to show, then print with the logo or save for Excel. Needs Admin access (it holds personal details).
const EL = { st: 'active', grp: '', sort: 'name', lay: 'table', pre: 'contact', f: { position: true, phone: true, email: true } };
// Every detail that can go on the list. Grouped for the picker; safety ones only for people who have Safety.
const EL_F = [['Work', [['group', 'Group'], ['position', 'Position'], ['phone', 'Work phone'], ['email', 'Work email'], ['hired', 'Hire date'], ['yrs', 'Years of service'], ['pay', 'Hourly / salary'], ['status', 'Status']]],
  ['App access', [['pin', 'Crew app PIN'], ['office', 'Office login'], ['clock', 'Uses time clock']]],
  ['Personal (from onboarding)', [['home', 'Home address'], ['pphone', 'Personal phone'], ['alt', 'Other phone'], ['pemail', 'Personal email'], ['emerg', 'Emergency contact (first)'], ['emergAll', 'All emergency contacts'], ['onb', 'Onboarding']]],
  ['Safety', [['orient', 'Safety orientation'], ['certs', 'Tickets & certificates'], ['certx', 'Tickets expired / expiring'], ['hsc', 'Health & safety role']]]];
const EL_ALL = EL_F.flatMap(([, l]) => l), EL_SAFE = ['orient', 'certs', 'certx', 'hsc'];
const EL_PRE = [['contact', 'Contact list', ['position', 'phone', 'email']], ['phone', 'Phone list', ['phone'], 'cols'], ['emerg', 'Emergency contacts', ['phone', 'pphone', 'emergAll']],
  ['home', 'Home addresses', ['home', 'pphone']], ['access', 'App access', ['group', 'pin', 'office', 'clock']], ['senior', 'Seniority', ['position', 'hired', 'yrs']],
  ['safety', 'Safety tickets', ['position', 'orient', 'certs', 'certx']], ['onb', 'Onboarding', ['hired', 'onb']], ['all', 'Everything', EL_ALL.map(x => x[0])]];
function empRows() {
  return S.people.filter(x => (EL.st === 'all' || (EL.st === 'active' ? x.active !== false : x.active === false)) && (!EL.grp || groupOf(S.gcfg, x).id === EL.grp))
    .sort((a, b) => EL.sort === 'group' ? groupOf(S.gcfg, a).name.localeCompare(groupOf(S.gcfg, b).name) || a.name.localeCompare(b.name) : EL.sort === 'hired' ? ((a.time || {}).hired || '9').localeCompare((b.time || {}).hired || '9') : a.name.localeCompare(b.name));
}
// An employee's own contact details: from onboarding, or from My profile in the crew app (profiles/{pid}), whichever was saved last.
function empOf(pid) { const a = ((onbOf(pid) || {}).emp) || null, b = ((S.profiles || {})[pid] || {}).emp || null; return !a ? b || {} : !b ? a : ((b.at || 0) > (a.at || 0) ? b : a); }
function empCell(x, k) { const t = x.time || {}, em = empOf(x.id), ems = em.emerg || [], e1 = ems[0], ec = e => [e.name, e.rel ? `(${e.rel})` : '', e.phone].filter(Boolean).join(' ');
  if (EL_SAFE.includes(k)) { const f = safetyFacts(x); return k === 'orient' ? (f.orient ? day(new Date(f.orient + 'T12:00').getTime()) : 'None') : k === 'certs' ? f.certs.map(c => c.kind).join(', ') : k === 'hsc' ? f.hsc : [f.expired ? f.expired + ' expired' : '', f.expiring ? f.expiring + ' expiring' : ''].filter(Boolean).join(', '); }
  const yrs = t.hired ? (Date.now() - new Date(t.hired + 'T12:00').getTime()) / (365.25 * 864e5) : null;
  return ({ group: groupOf(S.gcfg, x).name, position: x.position || '', phone: x.phone || '', email: x.contactEmail || x.email || '', hired: t.hired ? day(new Date(t.hired + 'T12:00').getTime()) : '', yrs: yrs == null ? '' : yrs < 1 ? Math.max(0, Math.floor(yrs * 12)) + ' mo' : (Math.floor(yrs * 10) / 10) + ' yr',
    pay: t.pay === 'salary' ? 'Salary' : 'Hourly', status: x.active === false ? 'Turned off' : 'Active', pin: x.pinUid ? 'Yes' : 'No', office: x.emailUid ? 'Yes' : 'No', clock: S.timeUsers && S.timeUsers().includes(x.id) ? 'Yes' : 'No',
    home: [em.addr, em.city].filter(Boolean).join(', '), pphone: em.phone || '', alt: em.alt || '', pemail: em.email || '', emerg: e1 ? ec(e1) : '', emergAll: ems.map(ec).join('\n'),
    onb: (c => !c ? '' : c.done ? 'Done' : `${c.total - c.left}/${c.total}`)(onbCount(x.id)) })[k] ?? ''; }
const elSaved = () => (S.empLists || []);
function empListTab(p) {
  const sfOk = modOk('sforms'), avail = EL_ALL.filter(([k]) => sfOk || !EL_SAFE.includes(k)), cols = avail.filter(([k]) => EL.f[k]), rows = empRows();
  if (S.empListsW !== S.unsubs) { S.empListsW = S.unsubs; S.unsubs.push(backend.watch('meta/emplists', d => { S.empLists = (d && d.lists) || []; if (S.tab === 'emprep') draw(); }, () => {})); }
  const pick = pre => { EL.pre = pre[0]; EL.f = Object.fromEntries(pre[2].map(k => [k, true])); EL.lay = pre[3] || 'table'; drawNowForce(); };
  const cellH = (x, k) => esc(empCell(x, k)).replace(/\n/g, '<br>');
  p.innerHTML = `<div class="card"><h2 style="margin-top:0">Employee list</h2><p class="small muted" style="margin-top:0">Start from a ready-made list, or tick any details you want. Print it with the logo (or save as PDF), or save it for Excel. Personal details come from each person’s onboarding.</p>
    <div class="seg2" style="margin-bottom:6px">${EL_PRE.map(pr => `<button type="button" data-elp="${pr[0]}" aria-pressed="${EL.pre === pr[0]}">${esc(pr[1])}</button>`).join('')}${elSaved().map((s2, i) => `<button type="button" data-els="${i}" aria-pressed="${EL.pre === 's' + i}">⭐ ${esc(s2.name)}</button>`).join('')}</div>
    <div class="row" style="gap:10px;flex-wrap:wrap;margin-top:6px"><label>Who<select id="elSt" style="width:auto"><option value="active" ${EL.st === 'active' ? 'selected' : ''}>Active</option><option value="all" ${EL.st === 'all' ? 'selected' : ''}>Everyone</option><option value="off" ${EL.st === 'off' ? 'selected' : ''}>Turned off</option></select></label>
      <label>Group<select id="elG" style="width:auto"><option value="">All groups</option>${S.gcfg.map(g => `<option value="${g.id}" ${EL.grp === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></label>
      <label>Sort by<select id="elS" style="width:auto">${[['name', 'Name'], ['group', 'Group'], ['hired', 'Hire date']].map(([v, l]) => `<option value="${v}" ${EL.sort === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>Layout<select id="elL" style="width:auto"><option value="table" ${EL.lay === 'table' ? 'selected' : ''}>Table</option><option value="cols" ${EL.lay === 'cols' ? 'selected' : ''}>Compact list (2 across)</option><option value="cards" ${EL.lay === 'cards' ? 'selected' : ''}>One block per person</option></select></label></div>
    <details style="margin-top:10px" ${EL.open ? 'open' : ''} id="elD"><summary><b>Details on the list (${cols.length})</b> <span class="small muted">tick any</span></summary>
      ${EL_F.map(([h, l]) => (l2 => l2.length ? `<div style="margin-top:6px"><span class="small muted">${esc(h)}</span><div class="row" style="gap:4px 16px;flex-wrap:wrap">${l2.map(([k, lb]) => `<label class="chk"><input type="checkbox" data-elf="${k}" ${EL.f[k] ? 'checked' : ''}> ${lb}</label>`).join('')}</div></div>` : '')(l.filter(([k]) => sfOk || !EL_SAFE.includes(k)))).join('')}</details>
    <div class="row" style="gap:6px;margin-top:12px;flex-wrap:wrap"><button class="btn primary" type="button" id="elPr" ${rows.length ? '' : 'disabled'}>🖨 Print (${rows.length})</button><button class="btn" type="button" id="elCsv" ${rows.length ? '' : 'disabled'}>Save for Excel (.csv)</button>
      <button class="btn" type="button" id="elSave">⭐ Save as my list</button>${EL.pre.startsWith('s') ? '<button class="link small" type="button" id="elDel" style="color:#b8323a">Remove this saved list</button>' : ''}</div></div>
    <div class="card"><div class="tscroll"><table class="t small"><thead><tr><th>Name</th>${cols.map(([, l]) => `<th>${esc(l)}</th>`).join('')}</tr></thead><tbody>${rows.map(x => `<tr><td><b>${esc(x.name)}</b></td>${cols.map(([k]) => `<td>${cellH(x, k)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length + 1}" class="muted">Nobody matches.</td></tr>`}</tbody></table></div></div>`;
  $$('[data-elp]', p).forEach(b => b.onclick = () => pick(EL_PRE.find(x => x[0] === b.dataset.elp)));
  $$('[data-els]', p).forEach(b => b.onclick = () => { const s2 = elSaved()[+b.dataset.els]; Object.assign(EL, { f: { ...s2.f }, lay: s2.lay || 'table', st: s2.st || 'active', grp: s2.grp || '', sort: s2.sort || 'name', pre: 's' + b.dataset.els }); drawNowForce(); });
  $('#elD', p).ontoggle = e => { EL.open = e.target.open; };
  $('#elSt', p).onchange = e => { EL.st = e.target.value; drawNowForce(); }; $('#elG', p).onchange = e => { EL.grp = e.target.value; drawNowForce(); }; $('#elS', p).onchange = e => { EL.sort = e.target.value; drawNowForce(); }; $('#elL', p).onchange = e => { EL.lay = e.target.value; drawNowForce(); };
  $$('[data-elf]', p).forEach(c => c.onchange = () => { EL.f[c.dataset.elf] = c.checked; EL.pre = ''; drawNowForce(); });
  $('#elSave', p).onclick = () => dialog('Save this list', '<label class="f" for="elN">Name it</label><input id="elN" placeholder="e.g. Shop phone list">', [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async d => { const name = $('#elN').value.trim(); if (!name) return toast('Give it a name', 'bad');
    const lists = [...elSaved().filter(x => x.name !== name), { name, f: { ...EL.f }, lay: EL.lay, st: EL.st, grp: EL.grp, sort: EL.sort }]; try { await backend.set('meta/emplists', { lists }); d.close(); EL.pre = 's' + (lists.length - 1); toast('Saved: it’s a button at the top now, for everyone with Admin'); } catch (e) { toast(errText(e), 'bad'); } } }]);
  const del = $('#elDel', p); if (del) twoTap(del, 'Tap again to remove', async () => { const i = +EL.pre.slice(1); try { await backend.set('meta/emplists', { lists: elSaved().filter((_, j) => j !== i) }); EL.pre = ''; } catch (e) { toast(errText(e), 'bad'); } });
  $('#elCsv', p).onclick = () => { const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`, a2 = document.createElement('a');
    a2.href = URL.createObjectURL(new Blob([[['Name', ...cols.map(c => c[1])].map(q).join(','), ...rows.map(x => [x.name, ...cols.map(([k]) => empCell(x, k))].map(q).join(','))].join('\r\n')], { type: 'text/csv' })); a2.download = `employees-${new Date().toISOString().slice(0, 10)}.csv`; a2.click(); };
  $('#elPr', p).onclick = () => { const title = (EL_PRE.find(x => x[0] === EL.pre) || (EL.pre.startsWith('s') ? [0, (elSaved()[+EL.pre.slice(1)] || {}).name] : 0) || [0, 'Employee list'])[1] || 'Employee list';
    const sub = `${EL.st === 'active' ? 'Active employees' : EL.st === 'off' ? 'Turned off' : 'Everyone'}${EL.grp ? ' · ' + esc((S.gcfg.find(g => g.id === EL.grp) || {}).name || '') : ''} · ${rows.length} · ${esc(new Date().toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' }))}`;
    const personal = cols.some(([k]) => ['home', 'pphone', 'alt', 'pemail', 'emerg', 'emergAll'].includes(k));
    const body = EL.lay === 'table' ? `<table><thead><tr><th>Name</th>${cols.map(([, l]) => `<th>${esc(l)}</th>`).join('')}</tr></thead><tbody>${rows.map(x => `<tr><td><b>${esc(x.name)}</b></td>${cols.map(([k]) => `<td>${cellH(x, k)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
      : `<div style="display:grid;grid-template-columns:${EL.lay === 'cols' ? '1fr 1fr' : '1fr 1fr'};gap:${EL.lay === 'cols' ? '0 24px' : '10px 18px'}">${rows.map(x => EL.lay === 'cols' ? `<div style="display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid #dde3e8;padding:4px 0;break-inside:avoid"><b>${esc(x.name)}</b><span style="text-align:right">${cols.map(([k]) => cellH(x, k)).filter(Boolean).join(' · ')}</span></div>`
        : `<div style="border:1px solid #c9d3cc;border-radius:6px;padding:8px 10px;break-inside:avoid"><b style="font-size:13px">${esc(x.name)}</b>${cols.map(([k, l]) => `<div><span style="color:#4a5a68">${esc(l)}:</span> ${cellH(x, k) || '–'}</div>`).join('')}</div>`).join('')}</div>`;
    pkPrint(title, `<section class="pg">${pkHeader(title, sub, S.company || {})}${body}${personal ? '<div class="foot">Confidential: contains personal information.</div>' : ''}</section>`, { landscape: EL.lay === 'table' && cols.length > 5 }); };
}
function empProfile(x) {
  const g = groupOf(S.gcfg, x), t = x.time || {}, o = onbOf(x.id) || {}, em = empOf(x.id), ob = onbCount(x.id), clock = S.timeUsers && S.timeUsers().includes(x.id), sfOk = modOk('sforms');
  const kv = l => `<div class="kvx">${l.filter(([, v]) => v !== undefined).map(([k, v]) => `<div><span>${esc(k)}</span>${v === '' || v == null ? '<span class="muted">–</span>' : v}</div>`).join('')}</div>`;
  const d = dialog(x.name, `<div class="small muted" style="margin-top:-4px">${esc([x.position, g.name, x.active === false ? 'Turned off' : 'Active'].filter(Boolean).join(' · '))}</div>
    ${(Array.isArray(x.actLog) && x.actLog.length) || x.active === false ? `<h4 class="esec">Turned off / on</h4>${(Array.isArray(x.actLog) && x.actLog.length ? x.actLog : [{ on: false }]).slice().reverse().map(a => `<div class="small">${a.on ? '🟢 Turned on' : '⛔ Turned off'}${a.by ? ` by <b>${esc(pName(a.by))}</b>` : ''}${a.at ? ' ' + esc(day(a.at)) + ' ' + esc(new Date(a.at).toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit' })) : ' (before this was recorded: who and when not kept)'}${a.why ? `: ${esc(a.why)}` : ''}</div>`).join('')}` : ''}
    <h4 class="esec">Work</h4>${kv([['Position', esc(x.position || '')], ['Group', esc(g.name)], ['Work phone', x.phone ? `<a href="tel:${esc(x.phone)}">${esc(x.phone)}</a>` : ''], ['Email', esc(x.contactEmail || x.email || '')], ['Hire date', t.hired ? esc(day(new Date(t.hired + 'T12:00').getTime())) : ''], ['Pay', t.pay === 'salary' ? 'Salary' : 'Hourly']])}
    <h4 class="esec">App access</h4>${kv([['Crew app', x.pinUid ? 'PIN set ' + esc(day(x.pinSetMs)) : 'No PIN'], ['Office app', x.emailUid ? esc(x.email || 'Yes') : g.office ? 'No login yet' : 'No'], ['Time clock', clock ? 'Uses it' : 'No']])}
    <h4 class="esec">Personal & emergency contacts</h4>${em.at || em.phone || (em.emerg || []).length ? kv([['Home address', esc([em.addr, em.city].filter(Boolean).join(', '))], ['Personal phone', esc(em.phone || '')], ['Other phone', esc(em.alt || '')], ['Personal email', esc(em.email || '')]]) +
      `<table class="t small" style="margin-top:6px"><thead><tr><th>Emergency contact</th><th>Relationship</th><th>Phone</th><th>Email</th></tr></thead><tbody>${(em.emerg || []).map(e => `<tr><td>${esc(e.name || '')}</td><td>${esc(e.rel || '')}</td><td>${esc(e.phone || '')}</td><td>${esc(e.email || '')}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">None</td></tr>'}</tbody></table><div class="small muted">From their phone ${em.at ? esc(day(em.at)) : ''}</div>`
      : '<p class="small muted">Not filled in yet. They add these on their phone (crew app → My profile).</p>'}
    ${ob ? `<h4 class="esec">Onboarding</h4><p class="small">${ob.done ? '<span class="tag green">Done</span>' : `<span class="tag amber">${ob.total - ob.left} of ${ob.total} done</span>`}</p>` : ''}
    ${sfOk ? `<h4 class="esec">Safety</h4>${safetySummaryHTML(x)}` : ''}`,
    [{ label: 'Close' }, ...(sfOk ? [{ label: '🦺 Safety profile', run: dd => { dd.close(); openSafetyProfile(x.id); } }] : []), { label: 'Edit', cls: 'primary', run: dd => { dd.close(); personForm(x); } }]);
  d.classList.add('wide'); d.addEventListener('close', () => d.classList.remove('wide'), { once: true });
}
function people(p) {
  const pRow = x => `<tr data-pq="${esc((x.name + ' ' + groupOf(S.gcfg, x).name).toLowerCase())}" style="${x.active === false ? 'opacity:.55' : ''}"><td><b>${esc(x.name)}</b></td><td>${esc(groupOf(S.gcfg, x).name)}${(x.extra || {}).shop ? ' <span class="tag" title="Work orders & shop time">🔧 Shop</span>' : ''}<div class="small muted">${x.role === 'admin' ? 'Office app' + (x.pinUid ? ' + crew app' : '') : 'Crew app'}</div></td>
      <td data-l="Crew PIN">${x.pinUid ? (x.pinLen ? x.pinLen + ' digits · ' : '') + 'set ' + esc(day(x.pinSetMs)) : '<span class="muted">No PIN yet</span>'}</td><td data-l="Office login">${x.emailUid ? esc(x.email || 'Yes') : '<span class="muted">none</span>'}</td><td data-l="Status">${x.active === false ? 'Turned off' + (x.offBy ? `<div class="small muted">by ${esc(pName(x.offBy))} ${esc(day(x.offAt))}</div>` : '') : 'Active'}</td>
      <td class="row"><button class="btn sm" data-pin="${x.id}" type="button" ${x.active === false ? 'disabled' : ''}>${x.pinUid ? 'Change PIN' : 'Set PIN'}</button>
        ${x.role === 'admin' && !x.emailUid ? `<button class="btn sm" data-office="${x.id}" type="button">Office login</button>` : ''}
        ${x.emailUid && x.email ? `<button class="btn sm" data-pw="${x.id}" type="button">Office password</button>` : ''}
        <button class="btn sm primary" data-prf="${x.id}" type="button">Profile</button><button class="btn sm" data-pe="${x.id}" type="button">Edit</button>${x.active === false ? '' : `<button class="btn sm" data-send="${x.id}" type="button" title="Text or email them the app link and how to sign in">📲 Send app link</button>${x.welcome && x.welcome.at ? ` <span class="small" style="color:var(--ok,#1e7b45)">✓ sent ${esc(day(x.welcome.at))}</span>` : ''}`}
        ${x.id === S.me || !canOffOn() || (isOwner(x) && !isOwner(S.people.find(p => p.id === S.me))) ? '' : `<button class="btn sm ${x.active === false ? '' : 'danger'}" data-act="${x.id}" type="button">${x.active === false ? 'Turn on' : 'Turn off'}</button>`}</td></tr>`;
  const offP = S.people.filter(x => x.active === false);
  p.innerHTML = `<div class="row" style="justify-content:space-between"><h2>People</h2><div class="row"><button class="btn" id="linkL" type="button">Link login</button><button class="btn primary" id="addP" type="button">+ New employee</button></div></div>
    <p class="muted small">Crew sign in on the crew app with their name and PIN (the last 4 digits of their phone). Office admins sign in on the office page with an email and password, and can also have a PIN to log sites in the crew app, for example when they go out on equipment.</p>
    ${S.people.length > 6 ? '<input id="pplQ" type="search" placeholder="🔍 Find a person" style="margin:6px 0" autocomplete="off">' : ''}
    <div class="tscroll pplw"><table class="t pplt"><thead><tr><th>Name</th><th>Group</th><th>Crew PIN</th><th>Office login</th><th>Status</th><th></th></tr></thead><tbody>
    ${S.people.filter(x => x.active !== false).map(pRow).join('') || '<tr><td colspan="6" class="muted">No people yet. Add them here or import the starting data.</td></tr>'}</tbody></table></div>
    ${offP.length ? `<details class="card" id="pplOff" style="margin-top:10px"><summary><b>Turned off (${offP.length})</b> <span class="muted small">· people who have left or aren’t working now. Turn them back on here.</span></summary><div class="tscroll pplw"><table class="t pplt"><thead><tr><th>Name</th><th>Group</th><th>Crew PIN</th><th>Office login</th><th>Status</th><th></th></tr></thead><tbody>${offP.map(pRow).join('')}</tbody></table></div></details>` : ''}`;
  p.insertAdjacentHTML('beforeend', groupsCard());
  wireGroups(p);
  $('#addP').onclick = () => personForm(null);
  const pq = $('#pplQ', p); if (pq) pq.oninput = () => { const w = pq.value.toLowerCase().split(/\s+/).filter(Boolean); $$('[data-pq]', p).forEach(tr => { tr.hidden = !w.every(t => tr.dataset.pq.includes(t)); }); const off = $('#pplOff', p); if (off && w.length && $$('#pplOff [data-pq]', p).some(tr => !tr.hidden)) off.open = true; };
  $$('[data-pe]').forEach(b => b.onclick = () => personForm(S.people.find(x => x.id === b.dataset.pe)));
  $$('[data-prf]').forEach(b => b.onclick = () => empProfile(S.people.find(x => x.id === b.dataset.prf)));
  $$('[data-send]').forEach(b => b.onclick = () => sendWelcome(S.people.find(x => x.id === b.dataset.send)));
  $$('[data-pin]').forEach(b => b.onclick = () => pinForm(S.people.find(x => x.id === b.dataset.pin)));
  $('#linkL').onclick = () => linkForm();
  $$('[data-office]').forEach(b => b.onclick = () => officeLogin(S.people.find(x => x.id === b.dataset.office)));
  $$('[data-pw]').forEach(b => b.onclick = () => officePassword(S.people.find(x => x.id === b.dataset.pw)));
  $$('[data-act]').forEach(b => b.onclick = () => setActive(S.people.find(x => x.id === b.dataset.act)));
}
// Employee setup: everything about a person in one place: who they are, app access, pay & time, time off allowances.
// No SIN and no rate of pay are kept.
function personForm(x) {
  const isNew = !x; x = x || { name: '', role: 'crew', time: {} };
  const d0 = dialog(isNew ? 'New employee' : `Employee setup: ${x.name}`, `<h4 class="esec" style="margin-top:0">Employee</h4>
    <div class="two"><div><label class="f" for="pN">Full name <span class="muted small">(shown on the sign-in list)</span></label><input id="pN" value="${esc(x.name)}"></div>
      <div><label class="f" for="pPos">Position</label><input id="pPos" value="${esc(x.position || '')}" placeholder="e.g. Equipment operator"></div></div>
    <div class="two"><div><label class="f" for="pPh">Work phone</label><input id="pPh" type="tel" value="${esc(x.phone || '')}"></div>
      <div><label class="f" for="pEm">Email</label><input id="pEm" type="email" value="${esc(x.contactEmail || x.email || '')}"></div></div>
    <h4 class="esec">App access</h4>
    <label class="f" for="pR">Group <span class="muted small">(what they can see and do)</span></label><select id="pR">${S.gcfg.map(g => `<option value="${g.id}" ${groupId(x) === g.id ? 'selected' : ''}>${esc(g.name)}${g.office ? ' (office app)' : ''}</option>`).join('')}</select>
    <label class="chk" style="margin-top:8px"><input type="checkbox" id="pXq" ${(x.extra || {}).qc ? 'checked' : ''}> 🔍 <b>Quality checks</b> <span class="small muted">supervisor: follow routes and check the crews’ work in the crew app (just for us, not billed)</span></label>
    <label class="chk" style="margin-top:8px"><input type="checkbox" id="pXs" ${(x.extra || {}).shop ? 'checked' : ''}> 🔧 <b>Work orders & shop time</b> <span class="small muted">in the crew app, on top of their group (e.g. a crew member who’s also a mechanic)</span></label>
    ${isNew ? '<p class="small muted">Set their crew app PIN (and office login if they need one) from the People list after saving.</p>' : `<p class="small" style="margin:6px 0 0">Crew app: ${x.pinUid ? `PIN set ${esc(day(x.pinSetMs))}` : '<span class="muted">no PIN yet</span>'} <button class="link small" type="button" id="pPin">${x.pinUid ? 'Change PIN' : 'Set PIN'}</button>
      <button class="link small" type="button" id="pSend">📲 Send app link</button>${x.welcome && x.welcome.at ? ` <span class="small" style="color:var(--ok,#1e7b45)">✓ sent ${esc(day(x.welcome.at))}</span>` : ''} · Office app: ${x.emailUid ? esc(x.email || 'login linked') : groupOf(S.gcfg, x).office ? '<span class="muted">no login yet</span>' : '<span class="muted">not in this group</span>'}</p>`}
    ${modOk('time') ? empTimeHTML(x) : ''}`,
    [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async d => {
      const name = $('#pN').value.trim(), group = $('#pR').value, role = (S.gcfg.find(g => g.id === group) || {}).office ? 'admin' : 'crew'; if (!name) return toast('Name is needed', 'bad');
      if (x.id === S.me && role !== 'admin') return toast('That group has no office app: you’d lock yourself out', 'bad');
      const info = { position: $('#pPos').value.trim(), phone: fmtPhone($('#pPh').value), contactEmail: $('#pEm').value.trim(), extra: { ...(x.extra || {}), shop: $('#pXs').checked, qc: $('#pXq').checked } }, tr = modOk('time') ? empTimeRead() : null;
      try {
        let id = x.id;
        if (isNew) { id = slug(name.split(' ')[0]); if (S.people.some(p => p.id === id)) id = slug(name); while (S.people.some(p => p.id === id)) id += '-2'; await backend.set('people/' + id, { name, role, group, active: true, ...info }); }
        else {
          const ops = [{ op: 'update', path: 'people/' + x.id, data: { name, role, group, ...info } }];
          for (const u of [x.pinUid, x.emailUid].filter(Boolean)) ops.push({ op: 'set', path: 'uids/' + u, data: { personId: x.id, role: u === x.pinUid && role === 'admin' ? 'crew' : role, active: x.active !== false } });
          await backend.batch(ops); if (x.pinUid) await rebuildRoster();
        }
        if (tr) await empTimeSave(id, tr);
        d.close(); toast(isNew ? `${name.split(' ')[0]} added. Set their PIN next.` : 'Saved');
      } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  d0.classList.add('wide'); if (!d0._pfw) { d0._pfw = true; d0.addEventListener('close', () => d0.classList.remove('wide')); }
  if (modOk('time')) empTimeWire(x);
  if ($('#pPin')) $('#pPin').onclick = () => pinForm(x);
  if ($('#pSend')) $('#pSend').onclick = () => sendWelcome(x);
}
/* ---------- Welcome message with the app link ----------
   The app has no mail or text service of its own, so this opens your own Messages or email app with the message filled in
   (or copies it, or uses the phone's Share sheet). Nothing private goes in it: the PIN is the last 4 digits of their phone. */
function sendWelcome(x) {
  const co = S.company || {}, first = (x.name || '').split(' ')[0], crewUrl = new URL('index.html', location.href).href, offUrl = new URL('admin.html', location.href).href;
  const office = groupOf(S.gcfg, x).office, clock = ((x.time || {}).clock || (x.time || {}).pay !== 'salary') && S.timeUsers && S.timeUsers().includes(x.id);
  const msg = [`Hi ${first}, welcome to ${co.name || 'Heninger Landscaping'}'s HL app.`, '',
    `Open it on your phone: ${crewUrl}`,
    `Sign in: pick your name (${x.name}), then enter your PIN${x.pinUid ? '' : ' (the office will let you know when it’s set up)'}: the last 4 digits of your phone number.`,
    'Put it on your home screen so it opens like an app: on iPhone tap Share, then Add to Home Screen. On Android tap the ⋮ menu, then Install app (or Add to Home screen).',
    ...(clock ? ['', 'You’ll clock in and out in the app. The first time, it asks to use Face ID or your fingerprint, and to use your location (so it knows you’re at the shop or a job site).'] : []),
    ...(office ? ['', `Office app (on a computer): ${offUrl}${x.email ? ` · sign in with ${x.email}` : ''}`] : []),
    '', `Questions? Call the office at ${co.phone || '403-453-1466'}.`].join('\n');
  const ios = /iphone|ipad|mac/i.test(navigator.userAgent), phone = String(x.phone || '').replace(/[^0-9+]/g, ''), mail = x.contactEmail || x.email || '';
  const sentTxt = w => w && w.at ? `✓ Sent ${esc(dayTime(w.at))}${w.by ? ' by ' + esc(pname(w.by)) : ''}${w.how ? ' (' + esc(w.how) + ')' : ''}` : 'Not sent yet';
  dialog(`Send the app link: ${x.name}`, `<p class="small" id="swLast" style="margin:0 0 6px;font-weight:700;color:${x.welcome && x.welcome.at ? 'var(--ok,#1e7b45)' : 'var(--muted,#667)'}">${sentTxt(x.welcome)}</p>
    <p class="small muted">Opens your own Messages or email app with this filled in. You can edit it first.</p>
    <textarea id="swM" rows="12" style="width:100%">${esc(msg)}</textarea>
    <div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap">
      <a class="btn primary" id="swT" href="#">💬 Text${phone ? ' ' + esc(x.phone) : ''}${/android|iphone|ipad|ipod/i.test(navigator.userAgent) ? '' : ' <span class="small" style="font-weight:400">(phone only)</span>'}</a>
      <a class="btn" id="swE" href="#">✉️ Email${mail ? ' ' + esc(mail) : ''}</a>
      <button class="btn" id="swC" type="button">Copy</button>
      ${navigator.share ? '<button class="btn" id="swS" type="button">Share…</button>' : ''}</div>
    ${!phone && !mail ? '<p class="small muted">Add their work phone or email in Employee setup to fill those in.</p>' : ''}
    <p class="small muted">Texting works from a phone (or a Mac with Messages). On a Windows computer, use Email or Copy.</p>
    <div id="swWarn" class="banner warn" hidden style="margin-top:8px"></div>
    <div id="swAsk" class="banner info" hidden style="margin-top:8px"><b>Did it send?</b> <span class="small">The app can’t see your Messages or email, so tap Yes once it’s gone.</span>
      <div class="row" style="gap:6px;margin-top:6px"><button class="btn primary" id="swYes" type="button">✓ Yes, it’s sent</button><button class="btn" id="swNo" type="button">Not yet</button></div></div>`, [{ label: 'Close' }]);
  const body = () => $('#swM').value;
  // The app can't tell if a text or email actually went: ask, and keep who sent it and when on their record.
  let how = '';
  const ask = h => { how = h; const a = $('#swAsk'); if (a) { a.hidden = false; setTimeout(() => a.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50); } };
  $('#swYes').onclick = async () => { const w = { at: Date.now(), by: S.me || '', how };
    try { await backend.update('people/' + x.id, { welcome: w }); x.welcome = w; $('#swAsk').hidden = true; const l = $('#swLast'); l.innerHTML = sentTxt(w); l.style.color = 'var(--ok,#1e7b45)'; toast(`✓ Marked sent to ${first || x.name}`); } catch (e) { toast(errText(e), 'bad'); } };
  $('#swNo').onclick = () => { $('#swAsk').hidden = true; };
  // On a computer: texting can't work (Windows has no Messages), and email only opens if an email program is set up.
  const mobile = /android|iphone|ipad|ipod/i.test(navigator.userAgent) || (/mac/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const mac = /mac/i.test(navigator.userAgent) && !mobile;
  const warn = (html, then) => { const a = $('#swWarn'); a.innerHTML = html; a.hidden = false; const c = a.querySelector('[data-wc]'); if (c) c.onclick = () => $('#swC').click(); const g = a.querySelector('[data-wgo]'); if (g) g.onclick = () => { a.hidden = true; then(); }; setTimeout(() => a.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50); };
  const doText = () => { ask('text'); location.href = `sms:${phone}${ios ? '&' : '?'}body=${encodeURIComponent(body())}`; };
  const doMail = () => { ask('email'); location.href = `mailto:${encodeURIComponent(mail)}?subject=${encodeURIComponent(`Your HL app: ${co.name || 'Heninger Landscaping'}`)}&body=${encodeURIComponent(body())}`; };
  $('#swT').onclick = e => { e.preventDefault();
    if (mobile) return doText();
    if (mac) return warn('<b>📱 Texting from a Mac only works if Messages is set up with your iPhone.</b> Otherwise open HL Office on your phone and send it from there, or Copy it.<div class="row" style="gap:6px;margin-top:6px"><button class="btn sm primary" type="button" data-wgo>Open Messages anyway</button><button class="btn sm" type="button" data-wc>Copy instead</button></div>', doText);
    warn('<b>📱 Texting only works from a phone.</b> This computer can’t send texts. Open HL Office on your phone and tap Send app link → Text there, or Copy the message and text it yourself.<div class="row" style="gap:6px;margin-top:6px"><button class="btn sm primary" type="button" data-wc>Copy the message</button></div>'); };
  $('#swE').onclick = e => { e.preventDefault();
    if (mobile) return doMail();
    warn('<b>✉️ Email opens this computer’s email program</b> (like Outlook or Mail). If nothing opens, there isn’t one set up: Copy the message and paste it into a new email in Gmail or Outlook on the web.<div class="row" style="gap:6px;margin-top:6px"><button class="btn sm primary" type="button" data-wgo>Open my email program</button><button class="btn sm" type="button" data-wc>Copy instead</button></div>', doMail); };
  $('#swC').onclick = async () => { try { await navigator.clipboard.writeText(body()); toast('Copied. Paste it into a text or email.'); ask('copied'); } catch (e) { $('#swM').select(); toast('Select all and copy', 'bad'); } };
  if ($('#swS')) $('#swS').onclick = () => navigator.share({ title: 'HL app', text: body() }).then(() => ask('shared')).catch(() => {});
}
function pinForm(x) {
  dialog(`${x.pinUid ? 'Change' : 'Set'} PIN`, `<label class="f" for="fN">Full name (shown on the crew sign-in list)</label><input id="fN" value="${esc(x.name)}">
    <label class="f" for="fP">PIN: last 4 digits of their phone number</label><input id="fP" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="e.g. 4567">
    ${x.pinUid ? '<p class="small muted">Their old PIN stops working as soon as you save.</p>' : ''}`,
    [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async d => {
      const name = $('#fN').value.trim(), pin = $('#fP').value.trim();
      if (!name) return toast('Name is needed', 'bad');
      if (!/^\d{4,6}$/.test(pin)) return toast('Enter 4 digits (or up to 6)', 'bad');
      try { await setPin({ ...x, name }, pin); d.close(); toast(`PIN set for ${name.split(' ')[0]}`); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
}
async function setPin(x, pin) {
  let gen = (x.gen || 0) + 1, uid = null;
  for (let tries = 0; !uid; tries++) {   // a login name already taken (by anyone) is skipped, never reused
    try { uid = await backend.createLogin(crewEmail(x.id, gen), pinPassword(pin, 2)); }
    catch (e) { if (/email-already-in-use/.test(e.code || '') && tries < 8) gen++; else throw e; }
  }
  const ops = [{ op: 'set', path: 'uids/' + uid, data: { personId: x.id, role: 'crew', active: true } },
    { op: 'update', path: 'people/' + x.id, data: { name: x.name, gen, pinUid: uid, pinSetMs: Date.now(), pinV: 2, pinLen: pin.length } }];
  if (x.pinUid) ops.push({ op: 'delete', path: 'uids/' + x.pinUid });   // old PIN stops working
  if (x.emailUid) ops.push({ op: 'set', path: 'uids/' + x.emailUid, data: { personId: x.id, role: x.role === 'admin' ? 'admin' : 'crew', active: x.active !== false } });
  await backend.batch(ops); await rebuildRoster();
}
function linkForm() {
  dialog('Link an office login', `<p class="small">Use this when someone can sign in to the office page but sees “This login isn’t linked to the office yet”. That screen shows their login ID; paste it here.</p>
    <label class="f" for="lP">Person</label><select id="lP">${S.people.filter(p => p.active !== false).map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select>
    <label class="f" for="lU">Login ID</label><input id="lU" autocomplete="off" placeholder="e.g. gquk4cVmnWS6KicVrVbSEDtl2l12">
    <label class="f" for="lE">Their email (optional, for your records)</label><input id="lE" type="email">`,
    [{ label: 'Cancel' }, { label: 'Link as office admin', cls: 'primary', run: async d => {
      const uid = $('#lU').value.trim(), x = S.people.find(p => p.id === $('#lP').value);
      if (!/^[A-Za-z0-9]{6,128}$/.test(uid)) return toast('That doesn’t look like a login ID', 'bad');
      try {
        await backend.batch([{ op: 'set', path: 'uids/' + uid, data: { personId: x.id, role: 'admin', active: true } },
          { op: 'update', path: 'people/' + x.id, data: { role: 'admin', emailUid: uid, ...($('#lE').value.trim() ? { email: $('#lE').value.trim() } : {}) } }]);
        d.close(); toast(`Linked to ${x.name}. They can refresh the office page now.`);
      } catch (e) { toast(errText(e), 'bad'); }
    } }]);
}
function accountDialog() {
  const dd = dialog('Your office login', `<p class="small muted">Signed in as ${esc((S.user && S.user.email) || '')}.</p>
    <button class="btn danger full" type="button" id="acOut" style="margin-bottom:10px">Sign out</button>
    <label class="f" for="n1">New password (8+ characters)</label><input id="n1" type="password" autocomplete="new-password">
    <label class="f" for="n2">Type it again</label><input id="n2" type="password" autocomplete="new-password">`,
    [{ label: 'Close' }, { label: 'Change password', cls: 'primary', run: async d => {
      const a = $('#n1').value, b = $('#n2').value;
      if (a.length < 8) return toast('Use at least 8 characters', 'bad');
      if (a !== b) return toast('The two passwords don’t match', 'bad');
      try { await backend.changePassword(a); d.close(); toast('Password changed'); }
      catch (e) { toast(/recent-login/.test(e.code || '') ? 'For security, sign out and back in, then change it right away.' : errText(e), 'bad'); }
    } }]);
  $('#acOut', dd).onclick = () => { dd.close(); $('#outBtn').click(); };
}
function officeLogin(x) {
  dialog(`Office login for ${x.name}`, `<label class="f">Their email</label><input id="oE" type="email">
    <label class="f">Temporary password (8+ characters)</label><input id="oP" value="${randPin()}${randPin().slice(0, 2)}">
    <p class="small muted">They sign in on the office page with this email and password. Share the password privately.</p>`,
    [{ label: 'Cancel' }, { label: 'Create login', cls: 'primary', run: async d => {
      const email = $('#oE').value.trim(), pw = $('#oP').value;
      if (!/^\S+@\S+\.\S+$/.test(email) || pw.length < 8) return toast('Enter an email and a password of 8+ characters', 'bad');
      try { const uid = await backend.createLogin(email, pw);
        await backend.batch([{ op: 'set', path: 'uids/' + uid, data: { personId: x.id, role: 'admin', active: true } }, { op: 'update', path: 'people/' + x.id, data: { emailUid: uid, email } }]);
        d.close(); toast('Office login created'); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
}
// Firebase's free plan can't change someone else's password directly, so there are two ways:
// email them a reset link, or (after the old login is deleted in the Firebase console) make a new login with a password you choose.
const USERS_URL = 'https://console.firebase.google.com/project/dispatch-routes-a9a58/authentication/users';
function officePassword(x) {
  const self = x.id === S.me;
  dialog(`Office password for ${x.name}`, `<p class="small">Their office login: <b>${esc(x.email)}</b></p>
    <h3 style="margin:14px 0 4px">Send a reset email</h3>
    <p class="small muted">Firebase emails them a link to choose a new password. Ask them to check junk mail if it doesn't show up in a few minutes.</p>
    <button class="btn primary" id="pwMail" type="button">Email a reset link to ${esc(x.email)}</button>
    ${self ? `<p class="small muted" style="margin-top:14px">To change your own password right now, use <b>Account</b> at the top of the page.</p>` : `
    <details style="margin-top:16px"><summary><b>Or set a password for them</b></summary>
      <ol class="small">
        <li>Open <a href="${USERS_URL}" target="_blank" rel="noopener">Firebase → Authentication → Users ↗</a>, find <b>${esc(x.email)}</b>, tap its <b>⋮</b> menu and choose <b>Delete account</b>.</li>
        <li>Come back here, type the new password and tap <b>Set password</b>.</li>
      </ol>
      <label class="f" for="pwNew">New password (8+ characters)</label><input id="pwNew" autocomplete="off" value="${randPin()}${randPin().slice(0, 2)}">
      <p class="small muted">Share it with them privately. They can change it later from <b>Account</b>.</p>
      <button class="btn" id="pwSet" type="button">Set password</button>
    </details>`}`, [{ label: 'Close' }]);
  $('#pwMail').onclick = async () => {
    const b = $('#pwMail'); b.disabled = true; b.textContent = 'Sending…';
    try { await backend.resetPassword(x.email); b.textContent = 'Reset email sent'; toast(`Reset email sent to ${x.email}`); }
    catch (e) { b.disabled = false; b.textContent = `Email a reset link to ${x.email}`; toast(/user-not-found/.test(e.code || '') ? 'There’s no login for that email any more. Use “Set a password” below.' : errText(e), 'bad'); }
  };
  const set = $('#pwSet'); if (!set) return;
  set.onclick = async () => {
    const pw = $('#pwNew').value;
    if (pw.length < 8) return toast('Use at least 8 characters', 'bad');
    set.disabled = true; set.textContent = 'Setting…';
    try {
      const uid = await backend.createLogin(x.email, pw);
      const ops = [{ op: 'set', path: 'uids/' + uid, data: { personId: x.id, role: x.role === 'admin' ? 'admin' : 'crew', active: x.active !== false } },
        { op: 'update', path: 'people/' + x.id, data: { emailUid: uid } }];
      if (x.emailUid && x.emailUid !== uid) ops.push({ op: 'delete', path: 'uids/' + x.emailUid });
      await backend.batch(ops);
      $('#dlg').close(); toast(`New password set for ${x.name.split(' ')[0]}`);
    } catch (e) {
      set.disabled = false; set.textContent = 'Set password';
      toast(/email-already-in-use/.test(e.code || '') ? `${x.email} still has a login. Delete it in Firebase first (step 1), then try again.` : errText(e), 'bad');
    }
  };
}
// Who may turn people off / on: their group's "Turn people off / on" switch (Owner and CFO to start). Only the Owner can turn off an Owner.
// Every off / on is kept on the person: who, when and why (offBy/offAt/offWhy, and the full list in actLog).
const pName = id => ((S.people || []).find(p => p.id === id) || {}).name || id || '';
const canOffOn = () => !!groupOf(S.gcfg, S.people.find(p => p.id === S.me)).offOn;
function setActive(x) {
  if (!x) return; if (!canOffOn()) return toast('Your group can’t turn people off or on. Ask the Owner.', 'bad');
  const on = x.active === false;
  dialog(on ? `Turn ${x.name} back on?` : `Turn off ${x.name}?`, `<p class="small" style="margin-top:0">${on ? 'They’ll be able to sign in again and show on the lists.' : 'They won’t be able to sign in, and they drop off crew lists and routes pickers. Nothing they did is deleted.'}</p>
    <label class="f" for="offWhy">Reason <span class="muted small">(needed, kept on their record)</span></label><input id="offWhy" placeholder="${on ? 'e.g. back for the season' : 'e.g. quit, laid off for the season, on leave'}">
    ${on ? '' : `<label class="f" for="offName" style="margin-top:8px">To be sure, type their first name: <b>${esc(x.name.split(' ')[0])}</b></label><input id="offName" autocomplete="off" autocapitalize="words">`}`,
    [{ label: 'Cancel' }, { label: on ? 'Turn on' : 'Turn off', cls: on ? 'primary' : 'danger', run: async d => {
      const why = $('#offWhy').value.trim(); if (!why) { toast('Type the reason', 'bad'); return $('#offWhy').focus(); }
      if (!on && $('#offName').value.trim().toLowerCase() !== x.name.split(' ')[0].toLowerCase()) { toast(`Type ${x.name.split(' ')[0]} to turn them off`, 'bad'); return $('#offName').focus(); }
      const at = Date.now(), log = [...(Array.isArray(x.actLog) ? x.actLog : []), { on, by: S.me, at, why }].slice(-50);
      const data = on ? { active: true, onBy: S.me, onAt: at, onWhy: why, actLog: log } : { active: false, offBy: S.me, offAt: at, offWhy: why, actLog: log };
      const ops = [{ op: 'update', path: 'people/' + x.id, data }];
      for (const u of [x.pinUid, x.emailUid].filter(Boolean)) ops.push({ op: 'update', path: 'uids/' + u, data: { active: on } });
      try { await backend.batch(ops); d.close(); await rebuildRoster(); toast(on ? 'Turned on' : 'Turned off: they can’t sign in'); } catch (e) { toast(errText(e), 'bad'); } } }]);
}

/* ---------- User groups: what each group can do (Owner edits) ---------- */
function groupsCard() {
  const meP = S.people.find(p => p.id === S.me), can = groupOf(S.gcfg, meP).manage || !S.people.some(p => p.group === 'owner');
  const gfCell = (g, k) => `${LEVEL_MODS.includes(k) ? `<select data-gf="${g.id}|${k}" ${can && g.id !== 'owner' ? '' : 'disabled'} style="width:auto;padding:4px 6px;font-size:.85rem${g[k] === 'view' ? ';border-color:#c78a00' : ''}"><option value="" ${!g[k] ? 'selected' : ''}>Off</option><option value="view" ${g[k] === 'view' ? 'selected' : ''}>View</option>${k === 'time' ? `<option value="approve" ${g[k] === 'approve' ? 'selected' : ''}>Approve</option>` : ''}<option value="edit" ${g[k] && g[k] !== 'view' && g[k] !== 'approve' ? 'selected' : ''}>Edit</option></select>` : `<input type="checkbox" data-gf="${g.id}|${k}" ${g[k] ? 'checked' : ''} ${can && !(g.id === 'owner' && (k === 'manage' || k === 'office' || k === 'crew' || k === 'admin')) ? '' : 'disabled'} style="width:auto">`}`;
  const lim = g => can ? `<input data-glim="${g.id}" type="number" min="0" step="50" value="${g.limit == null ? '' : g.limit}" placeholder="No limit" style="width:110px">` : esc(limitTxt(g.limit));
  // Phones: one fold-out card per group, each setting on its own line (same inputs, so Save works the same).
  const phoneGroups = () => S.gcfg.map(g => { const ppl = S.people.filter(p => p.active !== false && groupId(p) === g.id).map(p => p.name.split(' ')[0]);
    return `<details class="gcard"><summary><b>${esc(g.name)}</b> <span class="small muted">${ppl.length ? esc(ppl.join(', ')) : 'nobody'}</span></summary>
      <div class="grow"><span>PO approval limit ($)</span>${lim(g)}</div>${GROUP_FLAGS.map(([k, l]) => `<div class="grow"><span>${esc(l)}</span>${gfCell(g, k)}</div>`).join('')}</details>`; }).join('');
  return `<div class="card"><h2>Groups</h2><p class="small muted">What each group can do. Purchase orders at or under the requester’s own limit are approved straight away; bigger ones go to someone whose limit covers them. ${can ? '' : 'Only the Owner can change these.'}</p>
    ${isPhone() ? `<div class="gcards">${phoneGroups()}</div>` : `<div class="tscroll"><table class="t"><thead><tr><th>Group</th><th>PO approval limit ($)</th>${GROUP_FLAGS.map(([, l]) => `<th>${esc(l)}</th>`).join('')}<th>People</th></tr></thead><tbody>
    ${S.gcfg.map(g => `<tr><td><b>${esc(g.name)}</b></td><td>${can ? `<input data-glim="${g.id}" type="number" min="0" step="50" value="${g.limit == null ? '' : g.limit}" placeholder="No limit" style="width:110px">` : esc(limitTxt(g.limit))}</td>
      ${GROUP_FLAGS.map(([k]) => `<td style="text-align:center">${gfCell(g, k)}</td>`).join('')}
      <td class="small">${esc(S.people.filter(p => p.active !== false && groupId(p) === g.id).map(p => p.name.split(' ')[0]).join(', '))}</td></tr>`).join('')}</tbody></table></div>`}
    <p class="small muted"><b>Off / View / Edit</b> for a module: View shows everything in it but nothing can be changed or saved there (a “view only” banner shows). The Time tab also has <b>Approve</b>: see everything and give the first-level OK on timesheets (pick who in Time Clock → Settings), but not change hours. Limit: blank = no limit, 0 = can’t approve. Changing “Office app” for a group takes effect when you next save each person in it.</p>
    ${can ? '<button class="btn primary" id="gSave" type="button">Save groups</button>' : ''}</div>
    <div class="card"><h2>Modules turned on for staff</h2><p class="small muted">A module that’s off is only visible to the Owner, so you can try it on real data first. Turn it on and each group’s settings above decide who sees it.</p>
    ${MODULES.map(([k, l]) => `<label class="chk" style="display:flex"><input type="checkbox" data-mod="${k}" ${launchedOf(S.gmeta)[k] ? 'checked' : ''} ${isOwner(meP) ? '' : 'disabled'}> ${esc(l)} ${launchedOf(S.gmeta)[k] ? '<span class="tag green">on</span>' : '<span class="tag grey">Owner only</span>'}</label>`).join('')}
    <p class="small muted">The time clock in the crew app is switched on person by person in Time → Time clock settings.</p>
    <h3 style="margin-bottom:4px">Preview, view only</h3><p class="small muted" style="margin-top:0">These people see every module in the office app, but can’t change anything in a module they don’t have yet (a “view only” banner shows). Modules they already have work as normal.</p>
    <div class="row" style="gap:4px 14px;flex-wrap:wrap">${S.people.filter(p => p.active !== false && !isOwner(p) && (p.admin || p.office || p.role === 'admin' || isPreview(S.gmeta, p))).sort((x, y) => x.name.localeCompare(y.name)).map(p => `<label class="chk"><input type="checkbox" data-pv="${p.id}" ${isPreview(S.gmeta, p) ? 'checked' : ''} ${isOwner(meP) ? '' : 'disabled'}> ${esc(p.name)}</label>`).join('')}</div>
    ${isOwner(meP) ? '<button class="btn primary" id="mSave" type="button">Save modules</button>' : ''}</div>
    <div class="card"><h2>Repair requests: who crews can send them to</h2><p class="small muted">When someone sends a repair request from the crew app, these are the only people they can pick to let know (they get it on My day and a text). The request always goes on the shop’s work order list either way.</p>
    <div class="row" style="gap:4px 14px;flex-wrap:wrap">${(rr => S.people.filter(p => p.active !== false).sort((x, y) => x.name.localeCompare(y.name))
      .map(p => `<label class="chk"><input type="checkbox" data-rrw="${p.id}" ${(rr ? rr.includes(p.id) : rrDefault(S.gcfg, p)) ? 'checked' : ''} ${can ? '' : 'disabled'}> ${esc(p.name)} <span class="small muted">${esc(groupOf(S.gcfg, p).name)}</span></label>`).join(''))(Array.isArray((S.gmeta || {}).rrWho) ? S.gmeta.rrWho : null)}</div>
    ${can ? '<button class="btn primary" id="rrSave" type="button" style="margin-top:8px">Save</button>' : ''}${Array.isArray((S.gmeta || {}).rrWho) ? '' : '<p class="small muted">Not saved yet: the Shop Foreman and Operations Manager are ticked to start.</p>'}</div>`;
}
function wireGroups(p) {
  const b = $('#gSave', p); if (!b) return;
  b.onclick = async () => {
    const groups = {};
    for (const g of GROUPS) {
      const v = $(`[data-glim="${g.id}"]`, p).value.trim(), o = { limit: v === '' ? null : Math.max(0, +v) };
      for (const [k] of GROUP_FLAGS) { const el = $(`[data-gf="${g.id}|${k}"]`, p); o[k] = el.tagName === 'SELECT' ? (el.value === 'view' || el.value === 'approve' ? el.value : el.value === 'edit') : el.checked; }
      groups[g.id] = o;
    }
    try { await backend.set('meta/groups', { groups }, { merge: true }); toast('Groups saved'); } catch (e) { toast(errText(e), 'bad'); }
  };
  const rb = $('#rrSave', p); if (rb) rb.onclick = async () => { const rrWho = $$('[data-rrw]', p).filter(x => x.checked).map(x => x.dataset.rrw);
    if (!rrWho.length) return toast('Tick at least one person', 'bad');
    try { await backend.set('meta/groups', { rrWho }, { merge: true }); toast('Saved: repair requests can go to ' + rrWho.length + (rrWho.length === 1 ? ' person' : ' people')); } catch (e) { toast(errText(e), 'bad'); } };
  const m = $('#mSave', p); if (m) m.onclick = async () => {
    const launched = {}; $$('[data-mod]', p).forEach(x => { launched[x.dataset.mod] = x.checked; }); const preview = $$('[data-pv]', p).filter(x => x.checked).map(x => x.dataset.pv);
    try { await backend.set('meta/groups', { launched, preview }, { merge: true }); toast('Modules saved'); } catch (e) { toast(errText(e), 'bad'); }
  };
}

/* ---------- Import & backup ---------- */
function data(p) {
  p.innerHTML = `${modOk('assets') ? historyCard() : ''}${companyCard()}${jobCodesCard()}${siteMapsCard()}<div class="card"><h2>Import starting data</h2><p>Loads sites, routes and people from the file Claude prepared. Existing sites and routes with the same names are replaced; snow events and visits are not touched.</p>
      <input type="file" id="imp" accept=".json,application/json"><div class="err" id="ierr"></div></div>
    <div class="card"><h2>Import people &amp; PINs</h2><p>Loads the people file Claude prepared from your employee list: updates each person’s full name and sets their PIN (last 4 digits of their phone). New people are added as crew. It takes a few seconds per person; keep this page open until it says done.</p>
      <input type="file" id="impP" accept=".json,application/json"><div id="impPlog" class="small" style="white-space:pre-line;margin-top:8px">${esc(S.impLog || '')}</div></div>
    <div class="card"><h2>Backup</h2><p>Saves everything (sites, routes, people, snow events and visits) as one file you can keep.</p><button class="btn" id="bak" type="button">Save backup file</button></div>`;
  wireCompany(); if (modOk('assets')) wireHistory(p);
  $('#smNone').onclick = noMapList;
  $('#jcNone').onclick = noCodeList;
  $('#dupGo').onclick = dupList;
  $('#pinGo').onclick = pinCheckList;
  $('#jcImp').onchange = () => { const f = $('#jcImp').files[0]; $('#jcImp').value = ''; if (f) importJobCodes(f).catch(e => toast(errText(e), 'bad')); };
  $('#smImp').onchange = () => { const fs = [...$('#smImp').files]; $('#smImp').value = ''; importMaps(fs).catch(e => toast(errText(e), 'bad')); };
  $('#imp').onchange = async () => {
    const f = $('#imp').files[0]; if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!j.sites || !j.routes) throw new Error('This isn’t a starting data file.');
      const ops = [
        ...j.sites.map(s => { const { id, ...d } = s; return { op: 'set', path: 'sites/' + id, data: d }; }),
        ...j.routes.map(r => { const { id, ...d } = r; return { op: 'set', path: 'routes/' + id, data: d }; }),
        ...(j.people || []).filter(x => !S.people.some(p => p.id === x.id)).map(x => ({ op: 'set', path: 'people/' + x.id, data: { name: x.name, role: x.role || 'crew', active: true } }))
      ];
      for (let i = 0; i < ops.length; i += 400) await backend.batch(ops.slice(i, i + 400));
      $('#ierr').textContent = ''; toast(`Imported ${j.sites.length} sites, ${j.routes.length} routes${j.people ? ', ' + j.people.length + ' people' : ''}`);
    } catch (e) { $('#ierr').textContent = e.message || errText(e); }
  };
  $('#impP').onchange = async () => {
    const f = $('#impP').files[0], out = $('#impPlog'); if (!f) return;
    let j; try { j = JSON.parse(await f.text()); } catch (e) { out.textContent = 'That file isn’t a people file.'; return; }
    const list = j.people || []; if (!list.length || !list.every(x => x.id && x.name)) { out.textContent = 'That file isn’t a people file.'; return; }
    $('#impP').disabled = true; S.busy = true; let ok = 0; const lines = [];
    for (const x of list) {
      try {
        let cur = (await backend.get('people/' + x.id));
        if (!cur) { await backend.set('people/' + x.id, { name: x.name, role: x.role || 'crew', active: true }); cur = { id: x.id, name: x.name, role: x.role || 'crew', active: true }; }
        if (x.pin && /^\d{4,6}$/.test(String(x.pin))) await setPin({ ...cur, id: x.id, name: x.name }, String(x.pin));
        else await backend.update('people/' + x.id, { name: x.name });
        ok++; lines.push('✓ ' + x.name);
      } catch (e) { lines.push('✗ ' + x.name + ': ' + errText(e)); }
      out.textContent = `${ok} of ${list.length} done…\n` + lines.slice(-6).join('\n');
    }
    S.impLog = `Done: ${ok} of ${list.length} people updated.\n` + lines.filter(l => l.startsWith('✗')).join('\n');
    out.textContent = S.impLog; S.busy = false;
    $('#impP').disabled = false; toast(`People updated: ${ok} of ${list.length}`); draw();
  };
  $('#bak').onclick = async () => {
    const all = {}; for (const c of ['sites', 'routes', 'people', 'events', 'visits', 'meta']) all[c] = await backend.list(c);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(all, null, 1)], { type: 'application/json' }));
    a.download = `dispatch-routes-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  };
}

/* ---------- My day: what each module needs from this person ---------- */
function myPins() {
  const g = groupOf(S.gcfg || groupsCfg(null), meP()).id, all = navMods().flatMap(m => m.tabs.map(([k]) => k));
  const want = { ops: ['dash', 'events', 'time', 'wo', 'fdash'], office: ['time', 'contracts', 'podash', 'sdash', 'people'], cfo: ['podash', 'poacct', 'contracts'], owner: ['dash', 'podash', 'fdash', 'sdash', 'time'], shop: ['wo', 'fdash', 'po'] }[g] || ['dash', 'events'];
  return want.filter(k => all.includes(k));
}
// My Day workflows (workflow.js): what the app can see, and where each item's "Open" goes.
function wfCtx() {
  const mk = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }, lastMk = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const cnt = (n, what) => ({ done: !n, txt: `${n} ${what}` });
  const H = {
    events: () => { const n = running().filter(e => (e.startMs || 0) < Date.now() - 12 * 36e5).length; return { done: !n, txt: `${n} still running from before` }; },
    crewtk: () => cnt((S.crewTk || []).length, 'to check'), time: () => cnt((timeFlags() || {}).review || 0, 'to review'), wo: () => cnt(allWOs().filter(w => w.status === 'new').length, 'new'),
    msgs: () => cnt(msgNewReplies() || 0, 'new replies'), poapp: () => cnt(poBadge() || 0, 'waiting'), code: () => cnt(acctCounts().code, 'waiting'), bills: () => cnt(acctCounts().bills, 'to enter'),
    ready: () => cnt(oneOffReady(), 'ready'), cbinv: () => { const s2 = contractInvState(mk()); if (!s2.n) return null; return { done: s2.n > 0 && s2.d >= s2.n, txt: `${s2.d} of ${s2.n} invoiced` }; },
    fuel: () => { const v = fuelAvgOf(lastMk()); return v != null ? { done: true } : { done: false, txt: 'not entered' }; },
    ccup: () => { const a = lastStmtAt(), d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return a >= d.getTime() ? { done: true } : { done: false, txt: 'none uploaded this month' }; } };
  // Dispatches to close out: everything still running, and anything started in the last 3 days. Missed = stops with no completed visit.
  // Back to the start of the workflows (Thu Dec 10, 2026); closed-out ones are skipped before their visits are loaded.
  const WF_FROM = new Date(2026, 11, 10).getTime();
  const events = (skip = () => false) => S.events.filter(e => !skip(e.id) && (e.active === true || (e.startMs || 0) >= Math.min(WF_FROM, Date.now() - 3 * 864e5))).sort((a, b) => (b.startMs || 0) - (a.startMs || 0)).map(e => {
    ensureVisits(e.id); const loaded = !!S.visitsBy[e.id], done = new Set(visitsOf(e.id).filter(v => v.status === 'done').map(v => v.siteId)), seen = new Set(), missed = [];
    // A site done for the same kind of work on another route / quick job (within DUP_H hours) isn't a miss.
    const pool = loaded ? visitPool().filter(v => v.startMs <= (e.endMs || Date.now())) : [], elsewhere = [];
    if (loaded) (e.routes || []).forEach(rid => { const r = routeById(rid); if (!r) return; evStops(e, r, S.sites).filter(st => !st.skip && st.siteId && !done.has(st.siteId) && !seen.has(st.siteId)).forEach(st => { seen.add(st.siteId);
      const o = doneElsewhere(st.siteId, r, e.startMs || 0, pool, routeById); (o ? elsewhere : missed).push({ siteId: st.siteId, name: (S.sites[st.siteId] || {}).name || 'Site', route: r.temp ? '' : r.label, crew: rteCrew(e, r) }); }); });
    // Who was out on it (people remember crews better than route names): everyone who worked a site or signed on, else the usual crew.
    const crewAll = [...new Set((e.routes || []).flatMap(rid => { const r = routeById(rid); return r ? rteCrewIds(e, r) : []; }))].map(id => pname(id).split(' ')[0]).filter(Boolean);
    return { id: e.id, name: e.name || 'Dispatch', active: e.active === true, startMs: e.startMs || 0, endMs: e.endMs || 0, quick: !!e.quick, touch: !!e.touch, loaded, missed, elsewhere, crew: crewAll, none: loaded && !visitsOf(e.id).length, by: e.startedBy || '' }; });
  return { backend, unsubs: S.unsubs, me: () => S.me, people: () => S.people, tab: () => S.tab, draw, dialog, isOwner: () => isOwner(meP()), seesTeam: () => ['office', 'ops'].includes(groupId(meP() || {})), period: ms => periodOf(ms, payAnchor()), events, ticket: pre => manualTicket(pre), canDel: () => canDeleteEvents(), canAddOwn: () => (meP() || {}).role === 'admin', delEvent: id => deleteEvent(id), allEvents: () => S.events,
    viewEvent: id => { S.viewEventId = id; ensureVisits(id); S.tab = 'dash'; lsSet('dr-admin-tab', 'dash'); window.scrollTo(0, 0); drawNowForce(); },
    reportEvent: id => { S.repEventId = id; ensureVisits(id); S.tab = 'reports'; lsSet('dr-admin-tab', 'reports'); window.scrollTo(0, 0); drawNowForce(); },
    hint: k => H[k] ? H[k]() : null,
    goTo: g => { const [t, v, f] = g.split(':'); if (t === 'contracts' && v) setContractsView(v, f); S.tab = t; lsSet('dr-admin-tab', t); tabHome(baseTab(t)); window.scrollTo(0, 0); drawNowForce(); },
    screens: () => [['my', 'My day'], ['dash', 'Dispatch: live dashboard'], ['events', 'Dispatch: events & field tickets'], ['time', 'Time Clock'], ['wo', 'Work orders'], ['fdash', 'Fleet dashboard'], ['msgs', 'Messages'], ['cal', 'Calendar'], ['po', 'Purchase orders'], ['pocode', 'PO coding review'], ['pobills', 'Bills'], ['poacct', 'Credit cards'],
      ['contracts:oneoff', 'Jobs'], ['contracts:bill', 'Contract billing'], ['contracts:mend', 'Month-end billing'], ['contracts:est', 'Estimates'], ['contracts:cust', 'Customers'], ['contracts:rep', 'Billing reports'], ['reports', 'Reports Centre'], ['sdash', 'Safety dashboard'], ['sforms', 'Safety forms'], ['sctl', 'Document control'], ['jhsc', 'H&S committee'], ['scor', 'COR stats'], ['speople', 'Employee profiles'], ['flha', 'FLHA lists'], ['minsp', 'Maintenance inspections'], ['sites', 'Address Book']],
    units: () => assetList().filter(a => a.active !== false).map(a => ({ id: a.id, name: [a.unit, assetLabel(a)].filter(Boolean).join(' · '), oos: /non operational/i.test(a.status || ''), note: a.statusNote || '' })),
    canGo: g => { const t = g.split(':')[0]; return navMods().some(m => m.tabs.some(([k]) => k === t)); }, safetyLive: () => !!launchedOf(S.gmeta).sforms };
}
function myFlags() {
  const out = [], add = (n, label, go, color) => { if (n) out.push({ n, label, go, color }); };
  add(newNoticeCount(), 'New notice' + (newNoticeCount() > 1 ? 's' : '') + ' for everyone', 'my', 'red');
  add(msgNewReplies(), 'New replies to your messages', 'msgs', 'blue');
  if (modOk('dispatch')) add((S.crewTk || []).length, 'Crew field tickets to check', 'events', 'amber');
  if (running().length) add(running().length, `Snow event${running().length > 1 ? 's' : ''} running`, 'dash', 'blue');
  if (modOk('dispatch') && running().length) { const c = coverage(); if (c) add(c.n, 'Sites not covered yet this storm', 'dash', 'red'); }
  if (modOk('time')) { const t = timeFlags(); if (t) { add(t.review, 'Time clock items to review', 'time', 'amber'); add(t.lreq, 'Time-off requests', 'time:off', 'amber'); add(t.stale, 'Clocked in over 14 hours', 'time', 'red'); } }
  if (modOk('po')) { add(poBadge(), 'POs waiting for your approval', 'po', 'amber'); add(poBackMine(), 'POs accounting sent back to you', 'po', 'red'); if (poCanBooks()) { const c = acctCounts(); add(c.code, 'POs waiting for coding review', 'pocode', 'amber'); add(c.bills, 'Bills to enter in QuickBooks', 'pobills', 'amber'); } const g = groupOf(S.gcfg || groupsCfg(null), meP());
    if (g.poBooks) add(allPOs().filter(p => p.status === 'received' && p.pay !== 'card').length, 'Bills to enter in QuickBooks', cardsOk() ? 'poacct' : 'pobills', 'amber'); }
  if (modOk('assets')) { if (groupId(meP() || {}) === 'shop') add(allWOs().filter(w => w.status === 'new' && w.src === 'report' && w.where !== 'field').length, 'Shop repair requests', 'wo', 'amber');   // field repairs: the red alert at the top
    add(allWOs().filter(w => w.status === 'new').length, 'New work orders', 'wo', 'amber');
    add(woToClose(), 'Work orders to check & close', 'wo', 'amber');
    if (isOwner(meP()) || groupId(meP() || {}) === 'shop') add(allWOs().filter(w => w.ready && !['done', 'closed', 'cancelled'].includes(w.status)).length, 'Work orders ready for you to finish', 'wo', 'amber');
    if (isOwner(meP()) || ['ops', 'shop'].includes(groupId(meP() || {}))) add(assetList().filter(a => a.active !== false && /non operational/i.test(a.status || '')).length, 'Units out of service', 'fdash', 'red'); }
  if (modOk('sforms')) { add(safetyAlerts(), 'Safety items overdue or due', 'sdash', 'red'); const dc = ctlAlerts(), jh = jhscAlerts(); add(dc.over, 'Safety documents overdue for review', 'sctl', 'red'); add(jh.meetDue ? 1 : 0, 'H&S committee meeting due', 'jhsc', 'amber'); add(jh.over, 'H&S committee actions overdue', 'jhsc', 'red'); add(jh.resp, 'H&S recommendations waiting on an answer', 'jhsc', 'amber'); }
  return out;
}
function mySnow() {
  const r = running(); if (!r.length) return '';
  return `<div class="card" style="border-left:5px solid #1d5fa8"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><b>❄️ ${r.map(e => esc(e.name || 'Snow event')).join(', ')}</b><div class="small muted">running since ${esc(day(r[0].startMs))} ${esc(t12(r[0].startMs))}</div></div><button class="btn primary" type="button" data-go="dash">Live dashboard ›</button></div></div>`;
}
function myCal(from, to) {
  const out = [], inR = k => k && k >= from && k <= to, pn2 = id => pname(id) || '';
  const ymdK = v => !v ? '' : typeof v === 'number' ? new Date(v).toISOString().slice(0, 10) : String(v).slice(0, 10);
  if (modOk('time')) { const { leave, lreq } = timeLeaveAll();
    leave.filter(l => inR(l.day)).forEach(l => out.push({ date: l.day, title: `${pn2(l.personId)}: ${leaveName(l.kind)}${l.note ? ' · ' + l.note : ''}`, src: l.kind === 'sick' ? 'sick' : 'off', go: 'time', open: () => showLeave(l.personId, l.day) }));   // tap: their timesheet on that day
    lreq.filter(r => r.status === 'pending').forEach(r => { for (let k = r.from; k && k <= (r.to || r.from); ) { if (inR(k)) out.push({ date: k, title: `${pn2(r.personId)}: asked for time off`, src: 'off', go: 'time:off' }); const d = new Date(k + 'T12:00'); d.setDate(d.getDate() + 1); k = d.toISOString().slice(0, 10); if (out.length > 2000) break; } }); }
  [...new Set([from.slice(0, 4), to.slice(0, 4)])].flatMap(y => hols(+y)).filter(h => inR(h.k)).forEach(h => out.push({ date: h.k, title: h.name, src: 'hol' }));
  if (modOk('sforms')) { safetyDue().filter(x => !x.done && inR(x.date)).forEach(x => out.push({ date: x.date, title: x.title, src: 'safety', go: 'sdash' }));
    const a = auditDates(); if (a) for (let k = a.start; k <= a.end; ) { if (inR(k)) out.push({ date: k, title: 'COR audit', src: 'audit', go: 'saudit' }); const d = new Date(k + 'T12:00'); d.setDate(d.getDate() + 1); k = d.toISOString().slice(0, 10); }
    certExpiries().filter(c => inR(c.date)).forEach(c => out.push({ date: c.date, title: `${pn2(c.pid)}: ${c.kind} expires`, src: 'tickets', go: 'speople' }));
    onbFirstDays().filter(o => inR(o.date)).forEach(o => out.push({ date: o.date, title: `First day: ${pn2(o.pid)}`, src: 'hire', go: 'speople' })); }
  if (modOk('assets')) assetList().filter(a => a.active !== false).forEach(a => { [['insExp', 'insurance expires'], ['regExp', 'registration expires'], ['svcNext', 'service due']].forEach(([f, l]) => { const k = ymdK(a[f]); if (inR(k)) out.push({ date: k, title: `${a.unit}: ${l}`, src: 'fleet', go: 'fdash' }); }); });
  return out;
}

// Past events as a list: icon + colour by type, the crew on it (so Art knows which one to open), how it went (missed / still open / all done), and View / Report.
function pastEventsHTML() {
  const q = (S.pastQ || '').toLowerCase().trim(), list = S.events.filter(e => !q || (e.name + ' ' + dayTime(e.startMs)).toLowerCase().includes(q)).slice(0, q ? 60 : 10);
  if (!list.length) return `<p class="muted">${q ? 'No events match.' : 'None yet'}</p>`;
  const dk = ms => new Date(ms).toLocaleDateString('en-CA', { weekday: 'long', month: 'short', day: 'numeric' });
  const rel = ms => { const t = new Date(); t.setHours(0, 0, 0, 0); const d = new Date(ms); d.setHours(0, 0, 0, 0); const n = Math.round((t - d) / 864e5); return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : dk(ms); };
  const kind = e => e.touch || e.checks ? ['🧹', 'touch'] : e.quick ? ['⚡', 'quick'] : ['❄️', 'snow'];
  const how = e => { const vs = S.visitsBy[e.id]; if (!vs) return '<span class="pevst muted">…</span>';
    let todo = 0, total = 0; const open = vs.filter(v => v.status !== 'done').length;
    const end = e.endMs || Date.now(), pool = visitPool().filter(v => v.startMs <= end);
    for (const r of evRoutes(e)) for (const st of evStops(e, r, S.sites)) { if (st.skip) continue; total++; if (!vs.some(v => v.routeId === r.id && v.siteId === st.siteId && v.status === 'done') && !doneElsewhere(st.siteId, r, e.startMs, pool, routeById)) todo++; }
    const run = e.active === true, bits = [];
    if (open) bits.push(`<span class="pevst amber">● ${open} on site</span>`);
    if (todo) bits.push(run ? `<span class="pevst grey">${todo} of ${total} left</span>` : `<span class="pevst red">🔴 ${todo} missed</span>`);
    if (!todo && !open && total) bits.push('<span class="pevst green">✓ All done</span>');
    return bits.join(''); };
  const crewOfEv = e => { const ids = new Set(); for (const c of Object.values(S.crewsBy[e.id] || {})) (c.crew || []).forEach(id => ids.add(id)); for (const v of S.visitsBy[e.id] || []) (v.crew || [v.startBy]).forEach(id => id && ids.add(id));
    return [...ids].map(pname).filter(Boolean).sort().join(', '); };
  let last = '', out = '';
  for (const e of list) {
    ensureVisits(e.id);
    const g = rel(e.startMs); if (g !== last) { out += `<div class="pevday">${esc(g)}</div>`; last = g; }
    const [ic, kc] = kind(e), run = e.active === true, crew = crewOfEv(e);
    out += `<div class="pev ${run ? 'run' : ''} k-${kc}"><div class="pevic">${ic}</div><div class="pevb">
      <div class="pevt"><b>${esc(e.name)}</b>${run ? '<span class="tag green">● Running</span>' : ''}</div>
      <div class="pevcrew">${crew ? '👷 ' + esc(crew) : '<span class="muted">No crew signed on</span>'}</div></div>
      <div class="pevhow">${how(e)}</div>
      <div class="pevbtn"><button class="btn sm" data-view="${e.id}" type="button">🗺 View</button><button class="btn sm" data-rep="${e.id}" type="button">📊 Report</button>${run ? '' : `<button class="btn sm" data-reopen="${e.id}" type="button" title="Ended by mistake, or crews still out? Put it back on the live dashboard and crews’ phones">▶ Reopen</button>`}
        ${canDeleteEvents() ? `<button class="link small" data-editev="${e.id}" type="button">Edit</button>` : ''}${canDeleteEvents() && !run ? `<button class="link small" data-delev="${e.id}" type="button" style="color:var(--warn)">Delete</button>` : ''}</div></div>`;
  }
  return `<div class="pevlist">${out}</div>`;
}

// Visit reports (event, site, day…) as cards instead of a 23-column table: one card per route (or date / site), each site a row coloured by how it went.
// Tap a site to see every detail that the full table has. The table is still one tap away, and Excel export / print are unchanged.
function visitCardsHTML(rows) {
  const st = r => r.bad ? ['miss', '🔴 Not done'] : !r.v && r.other ? ['else', '✓ Done on another route'] : !r.v && /Skipped/.test(r.c[21]) ? ['skip', '⏭ Skipped'] : r.v && r.v.status !== 'done' ? ['open', '● In progress'] : r.second ? ['twice', '⚠ Done twice'] : ['done', '✓ Done'];
  const groups = []; let g = null;
  const multiEv = new Set(rows.filter(r => !r.sub).map(r => r.c[1])).size > 1, hasSub = rows.some(r => r.sub);
  for (const r of rows) {
    if (r.sub) { g = { title: r.c[0] && r.c[0].t ? r.c[0].t : String(r.c[0]), sub: r.c[6] || '', rows: [] }; groups.push(g); continue; }
    const key = hasSub ? null : multiEv ? `${r.c[0]} · ${r.c[1]}` : (r.c[2] || 'Visits');
    if (!hasSub && (!g || g.title !== key)) { g = { title: key, rows: [] }; groups.push(g); }
    if (!g) { g = { title: 'Visits', rows: [] }; groups.push(g); }
    g.rows.push(r);
  }
  const all = rows.filter(r => !r.sub), n = k => all.filter(r => st(r)[0] === k).length;
  const tiles = `<div class="vctiles"><div class="vct done"><b>${n('done') + n('twice')}</b><span>Done</span></div><div class="vct miss"><b>${n('miss')}</b><span>Not done</span></div>${n('skip') ? `<div class="vct skip"><b>${n('skip')}</b><span>Skipped</span></div>` : ''}${n('else') ? `<div class="vct skip"><b>${n('else')}</b><span>Done on another route</span></div>` : ''}${n('twice') ? `<div class="vct open"><b>${n('twice')}</b><span>Done twice</span></div>` : ''}${n('open') ? `<div class="vct open"><b>${n('open')}</b><span>In progress</span></div>` : ''}</div>`;
  const detail = r => VCOLS.map((c, i) => [c, r.c[i]]).filter(([c, x]) => x !== '' && x != null && !['Event', 'Route', 'Site', '#'].includes(c)).map(([c, x]) => `<div><span>${esc(c)}</span><b>${cellHTML(x)}</b></div>`).join('');
  const row = r => { const [k, lab] = st(r), v = r.v, crew = r.c[16], melt = r.c[18], flags = String(r.c[21] || '').replace(/(^|;\s*)NOT DONE/, '').replace(/(^|;\s*)Skipped:?\s*/, '$1').replace(/^;\s*/, '');
    const when = v ? `${r.c[11]}${r.c[12] ? ' → ' + r.c[12] : ''}${r.c[13] !== '' ? ` · ${r.c[13]} min` : ''}` : '';
    return `<details class="vcrow ${k}"><summary><span class="vcn">${esc(String(r.c[4] ?? ''))}</span><span class="vcb"><span class="vcl1"><b>${esc(r.c[5] && r.c[5].t ? r.c[5].t : String(r.c[5]))}</b><span class="vcst">${esc(lab)}</span></span>
      <span class="vcl2">${[hasSub || multiEv ? esc(r.c[0]) : '', when && esc(when), crew && '👷 ' + esc(crew), melt && '🧂 ' + esc(melt), v && v.sanded ? '🚛 sanded' : '', flags && `<em>${esc(flags)}</em>`].filter(Boolean).join(' · ')}</span></span>
      ${r.c[22] && r.c[22].vid ? `<span class="vctk">${cellHTML(r.c[22])}</span>` : ''}</summary><div class="vcdet">${detail(r)}</div></details>`; };
  return tiles + groups.map(gr => { const d = gr.rows.filter(r => ['done', 'skip', 'else', 'twice'].includes(st(r)[0])).length, t = gr.rows.length, crews = [...new Set(gr.rows.flatMap(r => String(r.c[16] || '').split(', ').filter(Boolean)))];
    return `<div class="vcgrp"><div class="vchead"><div><b>${esc(gr.title)}</b>${crews.length && !hasSub ? `<div class="small muted">👷 ${esc(crews.join(', '))}</div>` : gr.sub ? `<div class="small muted">${esc(gr.sub)}</div>` : ''}</div>
      <div class="vcprog"><span>${d} of ${t}</span><i><u style="width:${t ? Math.round(d / t * 100) : 0}%"></u></i></div></div>${gr.rows.map(row).join('')}</div>`; }).join('');
}

// ---- Already done for this kind of work (same service twice) ----
// Every visit the office app has loaded: this month's, plus each event it's watching.
const visitPool = () => { const m = new Map(); for (const v of S.monthVis || []) m.set(v.id, v); for (const vs of Object.values(S.visitsBy || {})) for (const v of vs || []) m.set(v.id, v); return [...m.values()]; };
const dupWho = v => { const ev = evById(v.eventId), r = routeById(v.routeId); return `${ev ? ev.name : r ? r.label : 'another route'}${v.endMs ? ', ' + (day(v.endMs) === day(Date.now()) ? '' : day(v.endMs) + ' ') + t12(v.endMs) : ''}${(v.crew || [v.startBy]).length ? ' (' + (v.crew || [v.startBy]).map(id => pname(id).split(' ')[0]).join(', ') + ')' : ''}`; };
function dupsFor(rs, atMs) {
  const pool = visitPool(), out = [];
  for (const r of rs) for (const st of (r.stops || [])) { const v = doneElsewhere(st.siteId, r, atMs, pool, routeById); if (v) out.push({ r, siteId: st.siteId, v }); }
  return out;
}
function dupDialog(dups, done) {
  const d = dialog(`⚠ ${dups.length} site${dups.length === 1 ? ' was' : 's were'} already done`, `<p class="small muted" style="margin-top:0">These sites are on the routes you picked, but they were already done for the same kind of work in the last ${DUP_H} hours. Ticked ones are skipped on the new routes so crews aren’t sent back. Untick any that need another pass.</p>
    <div class="implist">${dups.map((x, i) => `<label class="impr"><input type="checkbox" data-dup="${i}" checked style="width:auto"><span><b>${esc((S.sites[x.siteId] || {}).name || x.siteId)}</b> <span class="muted small">on ${esc(x.r.label)}</span><div class="small">✓ Done on ${esc(dupWho(x.v))}</div></span></label>`).join('')}</div>`,
    [{ label: 'Cancel' }, { label: 'Keep them all on', run: dd => { dd.close(); done({}); } },
     { label: 'Skip the ticked ones', cls: 'primary', run: dd => { const mods = {};
       $$('[data-dup]', dd).filter(c => c.checked).forEach(c => { const x = dups[+c.dataset.dup]; const m = mods[x.r.id] = mods[x.r.id] || {}; m.skip = m.skip || {};
         m.skip[x.siteId] = { why: 'Already done on ' + dupWho(x.v), by: S.me, at: Date.now(), dup: x.v.id }; });
       dd.close(); done(mods); } }]);
  return d;
}

// Priority pass: the quickest order through just the ⭐ sites of a route (for tonight only: the saved route isn't touched).
// Starts at the route's first ⭐ site, then always the nearest ⭐ site not done yet. Sites without a map pin keep their route order at the end.
// Priority pass → "Send out the rest": the rest of each route can start from where that crew is now (their last site),
// from the yard (they're back), or keep the route's saved order. Tonight only (mods[rid].order); the saved route never changes.
function restPath(start, pts) {
  const d = (a, b) => { const R = 6371, dl = (b.lat - a.lat) * Math.PI / 180, dn = (b.lon - a.lon) * Math.PI / 180, h = Math.sin(dl / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  const P = [start, ...pts], len = t => t.reduce((x, k, i) => i ? x + d(P[t[i - 1]], P[k]) : x, 0);
  let t = [0]; const left = new Set(pts.map((_, i) => i + 1));
  while (left.size) { const last = P[t[t.length - 1]]; let best = null; for (const k of left) if (best == null || d(last, P[k]) < d(last, P[best])) best = k; t.push(best); left.delete(best); }
  for (let imp = true; imp;) { imp = false; for (let i = 1; i < t.length - 1; i++) for (let k = i + 1; k < t.length; k++) { const nt = [...t.slice(0, i), ...t.slice(i, k + 1).reverse(), ...t.slice(k + 1)]; if (len(nt) < len(t) - 1e-9) { t = nt; imp = true; } } }
  return t.slice(1).map(k => P[k]);
}
function restOrder(ev, r, from) {
  const all = evStops({ ...ev, prioAll: 1 }, r, S.sites).filter(x => !x.skip), vis = visitsOf(ev.id).filter(v => v.routeId === r.id);
  const when = id => Math.min(...vis.filter(v => v.siteId === id).map(v => v.startMs || 0));
  const done = all.filter(x => vis.some(v => v.siteId === x.siteId)).sort((a, b) => when(a.siteId) - when(b.siteId)), rest = all.filter(x => !done.includes(x));
  const lastV = vis.slice().sort((a, b) => (b.startMs || 0) - (a.startMs || 0))[0], lastS = lastV && S.sites[lastV.siteId];
  const start = from === 'here' && lastS && lastS.lat != null ? lastS : baseOf(r);
  const pinned = rest.filter(x => x.site.lat != null && x.site.lon != null).map(x => ({ id: x.siteId, lat: x.site.lat, lon: x.site.lon })), noPin = rest.filter(x => x.site.lat == null || x.site.lon == null).map(x => x.siteId);
  return { order: [...done.map(x => x.siteId), ...restPath(start, pinned).map(x => x.id), ...noPin], from: start === baseOf(r) ? baseOf(r).short : lastS.name, n: rest.length };
}
function sendRest(eid) {
  const ev = evById(eid); if (!ev) return;
  const rs = (ev.routes || []).map(routeById).filter(Boolean), anyOut = rs.some(r => visitsOf(eid).some(v => v.routeId === r.id));
  dialog('Send out the rest of the routes', `<p style="margin-top:0">Each crew gets the rest of their route after their ⭐ priority sites. Where should the rest start from?</p>
    <div class="qjbill" role="radiogroup">
      <label class="qjb on"><input type="radio" name="rsFrom" value="here" checked><span><b>From where each crew is now</b><span class="small muted">The best order from their last site. Use this when they’re still out.</span></span></label>
      <label class="qjb"><input type="radio" name="rsFrom" value="shop"><span><b>From the shop</b><span class="small muted">They’re already back at the yard: the best order from there.</span></span></label>
      <label class="qjb"><input type="radio" name="rsFrom" value="keep"><span><b>Keep the normal route order</b><span class="small muted">The saved route order, skipping what’s already done.</span></span></label></div>
    ${anyOut ? '' : '<p class="small muted">No crew has done a site yet, so “where they are now” starts from the yard.</p>'}
    <p class="small muted">Tonight only: your saved routes don’t change. Crews see the new order on their route right away.</p>`,
    [{ label: 'Cancel' }, { label: 'Send out the rest', cls: 'primary', run: async d => {
      const from = ($('[name=rsFrom]:checked', d) || {}).value || 'here', mods = { ...(ev.mods || {}) }, notes = [];
      for (const r of rs) { const m = { ...(mods[r.id] || {}) };
        if (from === 'keep') { const done = new Set(visitsOf(eid).filter(v => v.routeId === r.id).map(v => v.siteId)), all = evStops({ ...ev, prioAll: 1, mods: { ...mods, [r.id]: { ...m, order: [] } } }, r, S.sites).filter(x => !x.skip).map(x => x.siteId);
          m.order = [...all.filter(id => done.has(id)), ...all.filter(id => !done.has(id))]; }
        else { const o = restOrder(ev, r, from); m.order = o.order; if (o.n) notes.push(`${r.label || r.name || r.id}: from ${o.from}`); }
        mods[r.id] = m; }
      try { await backend.update('events/' + eid, { prioAll: Date.now(), prioAllBy: S.me, prioRestFrom: from, mods }); d.close(); toast('The rest of the routes are out' + (from === 'keep' ? '' : ' in the best order')); } catch (e) { toast(errText(e), 'bad'); }
    } }]);
  $$('[name=rsFrom]').forEach(x => x.onchange = () => $$('#dlg .qjb').forEach(l => l.classList.toggle('on', l.contains($('[name=rsFrom]:checked')))));
}
function priOrder(r, set = null) {
  if (!r) return [];
  const pts = (r.stops || []).map(st => S.sites[st.siteId]).filter(x => x && (set ? set.includes(x.id) : x.priority));
  const pinned = pts.filter(x => x.lat != null && x.lon != null), rest = pts.filter(x => x.lat == null || x.lon == null);
  if (pinned.length < 3) return [];   // 1–2 sites: route order is already the best
  const d = (a, b) => { const R = 6371, dl = (b.lat - a.lat) * Math.PI / 180, dn = (b.lon - a.lon) * Math.PI / 180, h = Math.sin(dl / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  const out = [pinned[0]], left = pinned.slice(1);
  while (left.length) { const last = out[out.length - 1]; let bi = 0; left.forEach((x, i) => { if (d(last, x) < d(last, left[bi])) bi = i; }); out.push(left.splice(bi, 1)[0]); }
  return [...out, ...rest].map(x => x.id);
}

// Pick tonight's priority sites: every stop on the routes, ⭐ ones ticked to start with. Untick one that doesn't matter tonight, tick one that does.
function priPickHTML(rids, set) {
  const rs = rids.map(routeById).filter(Boolean);
  if (!rs.length) return '<p class="small muted" style="margin:4px 0">Tick a route above to pick its priority sites.</p>';
  return rs.map(r => { const st = (r.stops || []).filter(x => S.sites[x.siteId]);
    return `<details class="pripick" ${st.some(x => set ? set.includes(x.siteId) : S.sites[x.siteId].priority) ? 'open' : ''}><summary><b>${esc(r.label)}</b> <span class="small muted">· <span data-pcnt="${esc(r.id)}">${st.filter(x => set ? set.includes(x.siteId) : S.sites[x.siteId].priority).length}</span> priority</span></summary>
      <div class="pripl">${st.map(x => `<label class="chk"><input type="checkbox" data-psite="${esc(x.siteId)}" data-proute="${esc(r.id)}" ${(set ? set.includes(x.siteId) : S.sites[x.siteId].priority) ? 'checked' : ''} style="width:auto"> ${esc(S.sites[x.siteId].name)}${S.sites[x.siteId].priority ? ' <span class="small">⭐</span>' : ''}</label>`).join('')}</div></details>`; }).join('');
}
const priPicked = el => [...new Set($$('[data-psite]', el).filter(c => c.checked).map(c => c.dataset.psite))];
function wirePriPick(el) { $$('[data-psite]', el).forEach(c => c.onchange = () => { $$(`[data-psite="${c.dataset.psite}"]`, el).forEach(o => { o.checked = c.checked; });
  $$('[data-pcnt]', el).forEach(n => { n.textContent = $$(`[data-proute="${n.dataset.pcnt}"]`, el).filter(x => x.checked).length; }); }); }
// While a priority pass runs: change tonight's priority sites; each route's quick order is worked out again.
function priEdit(eid) {
  const ev = evById(eid); if (!ev) return;
  const d = dialog('⭐ Tonight’s priority sites', `<p class="small muted" style="margin-top:0">Crews see the change right away. ⭐ marks the usual priority sites; this changes tonight only.</p><div id="ppk">${priPickHTML(ev.routes || [], ev.prioSet || null)}</div>`,
    [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async dd => { const set = priPicked(dd), mods = { ...(ev.mods || {}) };
      for (const rid of ev.routes || []) { const o = priOrder(routeById(rid), set), m = { ...(mods[rid] || {}) }; if (o.length > 1) m.order = o; else delete m.order; mods[rid] = m; }
      try { await backend.update('events/' + ev.id, { prioSet: set, mods }); dd.close(); toast('Priority sites updated'); } catch (e) { toast(errText(e), 'bad'); } } }]);
  wirePriPick(d);
}
