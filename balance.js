/* ⚖️ Balance routes (Routes page, Jody only for now).
   Pick routes of one kind (e.g. Sanding 1–3), add new ones if needed, and choose "same number of sites" or "same driving time".
   It works out the split and the best order of each route, shows it on a map, and lets you move a site to another route by hand
   (moved sites stay where you put them when you re-balance). Nothing is saved until you tap Save routes.
   Distances are straight-line × 1.3 for roads, 35 km/h, like the stop-order check, so they're for comparing, not exact times. */
import { esc, metres, PLANS, YARD, baseOf, perLoadOf, loadLeaflet, toast, errText, twoTap } from './common.js';

let B = null;
const COLORS = ['#1d5fa8', '#b8620e', '#0e8f6e', '#7c3aed', '#b91c1c', '#9a6a12', '#0f766e', '#be185d'];
const km = (a, b) => (metres(a, b) || 0) / 1000;
const hasPin = s => !!s && s.lat != null && s.lon != null;
const ROAD = 1.3, SPD = 35;
const driveMin = k => k * ROAD / SPD * 60;

/* ctx: { S, backend, dialog, bestOrder, tourKm, running, evRoutes, drawNow } */
export function openBalance(ctx, plan) {
  const { S } = ctx;
  const rs = S.routes.filter(r => r.plan === plan && !r.archived && !r.temp).sort((a, b) => (a.order || 0) - (b.order || 0));
  B = { ctx, plan, pick: new Set(rs.filter(r => !r.hidden).map(r => r.id)), add: 0, mode: 'count', per: 7, res: null, lock: {} };
  const d = ctx.dialog('⚖️ Balance routes · ' + PLANS[plan].label, '<div id="balBody"></div>', [{ label: 'Close' }]);
  d.classList.add('wide'); draw(d);
}

function routesOf() { return B.ctx.S.routes.filter(r => r.plan === B.plan && !r.archived && !r.temp).sort((a, b) => (a.order || 0) - (b.order || 0)); }

function draw(d) {
  const { S } = B.ctx, rs = routesOf(), busy = new Set(B.ctx.running().flatMap(e => B.ctx.evRoutes(e).map(x => x.id)));
  const picked = rs.filter(r => B.pick.has(r.id)), sites = new Set(picked.flatMap(r => (r.stops || []).map(s => s.siteId)).filter(id => S.sites[id]));
  const out = picked.filter(r => busy.has(r.id));
  const el = d.querySelector('#balBody');
  el.innerHTML = `<p class="small muted" style="margin-top:0">Works out a new split of the sites on the routes you pick, and the best order on each. Nothing changes until you tap <b>Save routes</b>.</p>
    <label class="f">Routes to balance</label><div class="checks">${rs.map(r => `<label><input type="checkbox" data-bpick value="${esc(r.id)}" ${B.pick.has(r.id) ? 'checked' : ''}><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${esc(r.color || '#1d5fa8')};margin-right:4px"></span>${esc(r.label)}${r.crewLabel ? ' · ' + esc(r.crewLabel) : ''} <span class="small muted">· ${(r.stops || []).length} sites${r.hidden ? ' · hidden' : ''}${busy.has(r.id) ? ' · out now' : ''}</span></label>`).join('')}</div>
    <div class="row" style="gap:14px;flex-wrap:wrap;align-items:flex-end">
      <div><label class="f" for="bAdd">Add new routes</label><select id="bAdd">${[0, 1, 2, 3].map(n => `<option value="${n}" ${B.add === n ? 'selected' : ''}>${n ? '+' + n : 'None'}</option>`).join('')}</select></div>
      <div><label class="f">Balance by</label><div class="row" style="gap:10px"><label class="chk"><input type="radio" name="bMode" value="count" ${B.mode === 'count' ? 'checked' : ''}> Same number of sites</label><label class="chk"><input type="radio" name="bMode" value="time" ${B.mode === 'time' ? 'checked' : ''}> Same time</label></div></div>
      <div ${B.mode === 'time' ? '' : 'hidden'}><label class="f" for="bPer">Minutes at each site</label><input id="bPer" type="number" min="1" max="60" value="${B.per}" style="width:80px"></div>
    </div>
    <p class="small muted">${sites.size} sites on ${picked.length} route${picked.length === 1 ? '' : 's'}${B.add ? ` → ${picked.length + B.add} routes` : ''}.${Object.keys(B.lock).length ? ` ${Object.keys(B.lock).length} site${Object.keys(B.lock).length > 1 ? 's' : ''} you moved stay put. <button class="link" type="button" id="bUnlock">Let them move again</button>` : ''}</p>
    ${out.length ? `<div class="banner warn">${out.map(r => esc(r.label)).join(', ')} ${out.length > 1 ? 'are' : 'is'} out in a running event. You can work out a split, but end that event before saving.</div>` : ''}
    <button class="btn primary" type="button" id="bGo" ${picked.length + B.add < 2 || !sites.size ? 'disabled' : ''}>${B.res ? 'Re-balance' : 'Work it out'}</button>
    <div id="bRes">${B.res ? resHTML() : ''}</div>`;
  el.querySelectorAll('[data-bpick]').forEach(c => c.onchange = () => { c.checked ? B.pick.add(c.value) : B.pick.delete(c.value); B.res = null; B.lock = {}; draw(d); });
  el.querySelector('#bAdd').onchange = e => { B.add = +e.target.value; B.res = null; B.lock = {}; draw(d); };
  el.querySelectorAll('[name="bMode"]').forEach(x => x.onchange = () => { B.mode = x.value; draw(d); });
  const per = el.querySelector('#bPer'); if (per) per.onchange = () => { B.per = Math.max(1, +per.value || 7); };
  if (el.querySelector('#bUnlock')) el.querySelector('#bUnlock').onclick = () => { B.lock = {}; draw(d); };
  el.querySelector('#bGo').onclick = () => { const b = el.querySelector('#bGo'); b.disabled = true; b.textContent = 'Working it out…'; setTimeout(() => { solve(); draw(d); }, 30); };
  if (B.res) wireRes(d);
}

/* ---------- the maths ---------- */
function solve() {
  const { S } = B.ctx, rs = routesOf().filter(r => B.pick.has(r.id));
  const base = baseOf(rs[0]), per = perLoadOf(rs[0]);
  const K = rs.length + B.add;
  const keys = [...rs.map(r => r.id), ...Array.from({ length: B.add }, (_, i) => '__new' + i)];
  const all = [...new Set(rs.flatMap(r => (r.stops || []).map(s => s.siteId)))].filter(id => S.sites[id]);
  const ids = all.filter(id => hasPin(S.sites[id])), nopin = all.filter(id => !hasPin(S.sites[id]));
  const P = [base, ...ids.map(id => S.sites[id])], N = ids.length;
  const M = P.map(a => P.map(b => km(a, b)));
  const near = []; for (let i = 1; i <= N; i++) for (let j = i + 1; j <= N; j++) if (M[i][j] < 0.4) near.push([i, j]);
  const lockK = {}; ids.forEach((id, i) => { if (B.lock[id] != null) { const k = keys.indexOf(B.lock[id]); if (k >= 0) lockK[i + 1] = k; } });
  const tourLen = g => {           // nearest neighbour + 2-opt, from and back to the base
    if (!g.length) return 0;
    const left = new Set(g), t = []; let c = 0;
    while (left.size) { let bj = -1, bd = Infinity; for (const j of left) if (M[c][j] < bd) { bd = M[c][j]; bj = j; } t.push(bj); left.delete(bj); c = bj; }
    const r = [0, ...t, 0]; let imp = true, guard = 0;
    while (imp && guard++ < 30) { imp = false;
      for (let i = 1; i < r.length - 2; i++) for (let j = i + 1; j < r.length - 1; j++) {
        const dlt = M[r[i - 1]][r[j]] + M[r[i]][r[j + 1]] - M[r[i - 1]][r[i]] - M[r[j]][r[j + 1]];
        if (dlt < -1e-9) { let a = i, b = j; while (a < b) { [r[a], r[b]] = [r[b], r[a]]; a++; b--; } imp = true; }
      } }
    let L = 0; for (let i = 0; i < r.length - 1; i++) L += M[r[i]][r[i + 1]]; return L;
  };
  const cost = groups => {
    const w = {}; groups.forEach((g, k) => g.forEach(x => { w[x] = k; }));
    let split = 0; for (const [i, j] of near) if (w[i] !== w[j]) split++;
    const L = groups.map(tourLen);
    if (B.mode === 'count') { const n = groups.map(g => g.length), bal = Math.max(...n) - Math.min(...n);
      return L.reduce((a, b) => a + b, 0) + 8 * split + (bal > 1 ? 500 * bal : 0); }
    const mins = groups.map((g, k) => driveMin(L[k]) + B.per * g.length);
    return Math.max(...mins) + 0.15 * mins.reduce((a, b) => a + b, 0) + 8 * split;
  };
  const free = []; for (let i = 1; i <= N; i++) if (lockK[i] == null) free.push(i);
  let best = null, seed = 1;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const tries = N > 60 ? 8 : 12, iters = Math.min(4000, 40 * N);
  for (let t = 0; t < tries; t++) {
    const off = t * 2 * Math.PI / tries;
    const ang = free.slice().sort((a, b) => ((Math.atan2(P[a].lat - base.lat, (P[a].lon - base.lon) * 0.63) + off + 2 * Math.PI) % (2 * Math.PI)) - ((Math.atan2(P[b].lat - base.lat, (P[b].lon - base.lon) * 0.63) + off + 2 * Math.PI) % (2 * Math.PI)));
    let g = Array.from({ length: K }, () => []);
    Object.entries(lockK).forEach(([i, k]) => g[k].push(+i));
    const target = Math.ceil(N / K); let k = 0;
    for (const x of ang) { while (g[k].length >= target && k < K - 1) k++; g[k].push(x); }
    let c = cost(g);
    for (let it = 0; it < iters; it++) {
      const a = Math.floor(rnd() * K), b = Math.floor(rnd() * K); if (a === b) continue;
      const ma = g[a].filter(x => lockK[x] == null); if (!ma.length) continue;
      const x = ma[Math.floor(rnd() * ma.length)], ng = g.map(z => z.slice());
      ng[a].splice(ng[a].indexOf(x), 1); ng[b].push(x);
      const mb = g[b].filter(y => lockK[y] == null);
      if (rnd() < 0.35 && mb.length) { const y = mb[Math.floor(rnd() * mb.length)]; ng[b].splice(ng[b].indexOf(y), 1); ng[a].push(y); }
      const nc = cost(ng), T = Math.max(0.01, 3 * (1 - it / iters));
      if (nc < c || rnd() < Math.exp((c - nc) / T)) { g = ng; c = nc; }
    }
    if (!best || c < best.c) best = { c, g };
  }
  // final order for each route with the app's own stop-order check (counts trips back to fill up on sanding routes)
  const routes = best.g.map((g, k) => {
    const pts = g.map(i => S.sites[ids[i - 1]]), ord = pts.length > 1 ? B.ctx.bestOrder(pts, 0, base, per) : pts.map((_, i) => i);
    const order = ord.map(i => pts[i].id), keep = nopin.filter(id => (rs[k] && (rs[k].stops || []).some(s => s.siteId === id)));
    return { key: keys[k], sites: [...order, ...keep], km: B.ctx.tourKm(ord.map(i => pts[i]), base, per) };
  });
  // a site with no map pin and no old route to stay on (only happens if its route was dropped) goes on the first route
  nopin.filter(id => !routes.some(r => r.sites.includes(id))).forEach(id => routes[0].sites.push(id));
  const before = rs.map(r => ({ id: r.id, n: (r.stops || []).length, km: B.ctx.tourKm((r.stops || []).map(s => S.sites[s.siteId]).filter(hasPin), base, per) }));
  B.res = { routes, base, per, before, nopin };
}

function resHTML() {
  const { S } = B.ctx, rs = routesOf(), R = B.res;
  const lab = (key, k) => { const r = rs.find(x => x.id === key); return r ? r.label : `${PLANS[B.plan].short} ${rs.length + 1 + (+key.slice(5))} (new)`; };
  const col = (key, k) => { const r = rs.find(x => x.id === key); return r ? r.color || COLORS[k % COLORS.length] : COLORS[(rs.length + k) % COLORS.length]; };
  const mins = r => Math.round(driveMin(r.km) + (B.mode === 'time' ? B.per * r.sites.length : 0));
  const bk = R.before.reduce((a, b) => a + b.km, 0), ak = R.routes.reduce((a, b) => a + b.km, 0);
  const opts = (cur) => R.routes.map((r, k) => `<option value="${esc(r.key)}" ${r.key === cur ? 'selected' : ''}>${esc(lab(r.key, k))}</option>`).join('');
  return `<h3 style="margin-bottom:4px">Proposed split</h3>
    <p class="small muted" style="margin-top:0">Before: ${R.before.map(b => `${esc(lab(b.id))} ${b.n}`).join(' · ')} — about ${Math.round(bk)} km in all. After: about ${Math.round(ak)} km in all. Straight-line km × road factor, for comparing only.${R.per ? ` Includes a trip back to fill up every ${R.per} sites.` : ''}</p>
    <div class="mapbox" style="height:320px;border-radius:10px;overflow:hidden;margin:6px 0" id="bMap"></div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px">${R.routes.map((r, k) => `<div class="rcard" style="--c:${esc(col(r.key, k))}">
      <div class="row" style="justify-content:space-between"><h3 style="margin:0">${esc(lab(r.key, k))}</h3><b>${r.sites.length} sites</b></div>
      <div class="small muted">about ${Math.round(r.km * ROAD)} km of road · ${mins(r)} min${B.mode === 'time' ? ' incl. time at sites' : ' driving'}</div>
      <ol class="small" style="padding-left:20px;margin:6px 0 0">${r.sites.map(id => { const s = S.sites[id] || {}; return `<li style="margin:2px 0">${esc(s.name || id)}${hasPin(s) ? '' : ' <span class="flag red">no map pin</span>'}${B.lock[id] ? ' <span class="flag blue">moved</span>' : ''}
        <select data-bmove="${esc(id)}" style="font-size:.8rem;padding:1px 4px;margin-left:4px;width:auto">${opts(r.key)}</select></li>`; }).join('')}</ol></div>`).join('')}</div>
    <p class="small muted">Move a site with its drop-down, then tap <b>Re-balance</b> to tidy the rest around it. Crews and colours stay with each route${B.add ? '; new routes start with no crew' : ''}.</p>
    <button class="btn go" type="button" id="bSave">Save routes</button> <span class="small muted" id="bErr"></span>`;
}

function wireRes(d) {
  const { S, backend } = B.ctx, R = B.res, rs = routesOf();
  d.querySelectorAll('[data-bmove]').forEach(s => s.onchange = () => {
    const id = s.dataset.bmove, to = s.value; B.lock[id] = to;
    R.routes.forEach(r => { r.sites = r.sites.filter(x => x !== id); }); R.routes.find(r => r.key === to).sites.push(id);
    R.routes.forEach(r => { const pts = r.sites.map(x => S.sites[x]).filter(hasPin); r.km = B.ctx.tourKm(pts, R.base, R.per); });
    draw(d);
  });
  drawMap(d.querySelector('#bMap'));
  const save = d.querySelector('#bSave');
  twoTap(save, 'Tap again to save these routes', async () => {
    const busy = new Set(B.ctx.running().flatMap(e => B.ctx.evRoutes(e).map(x => x.id)));
    if (R.routes.some(r => busy.has(r.key))) { d.querySelector('#bErr').textContent = 'A route here is out in a running event. End it first.'; return; }
    const ops = [], maxOrder = Math.max(0, ...rs.map(r => r.order || 0)), first = rs.find(r => B.pick.has(r.id));
    R.routes.forEach((r, k) => {
      const stops = r.sites.map(siteId => { const old = rs.flatMap(x => x.stops || []).find(s => s.siteId === siteId); return { siteId, lo: old ? old.lo ?? null : null, hi: old ? old.hi ?? null : null }; });
      if (!r.key.startsWith('__new')) ops.push({ op: 'update', path: 'routes/' + r.key, data: { stops } });
      else { const n = rs.length + 1 + (+r.key.slice(5)), id = backend.newId('routes');
        ops.push({ op: 'set', path: 'routes/' + id, data: { plan: B.plan, label: `${PLANS[B.plan].short} ${n}`, order: maxOrder + 1 + (+r.key.slice(5)), color: COLORS[(rs.length + k) % COLORS.length], area: '', crewLabel: '', machine: '', members: [], stops, archived: false, hidden: false, ...(first && first.base ? { base: first.base } : {}), ...(first && first.perLoad ? { perLoad: first.perLoad } : {}) } }); }
    });
    try { await backend.batch(ops); toast('Routes saved'); d.close(); B.ctx.drawNow(); } catch (e) { d.querySelector('#bErr').textContent = errText(e); }
  });
}

async function drawMap(el) {
  if (!el) return; let L; try { L = await loadLeaflet(); } catch (e) { el.innerHTML = '<p class="small muted" style="padding:12px">The map needs signal to load.</p>'; return; }
  if (!el.isConnected) return;
  const { S } = B.ctx, R = B.res, rs = routesOf();
  const map = L.map(el, { scrollWheelZoom: false }); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
  const all = [[R.base.lat, R.base.lon]];
  R.routes.forEach((r, k) => {
    const ro = rs.find(x => x.id === r.key), c = ro ? ro.color || COLORS[k % COLORS.length] : COLORS[(rs.length + k) % COLORS.length];
    const pts = r.sites.map(id => S.sites[id]).filter(hasPin).map(s => [s.lat, s.lon]);
    L.polyline([[R.base.lat, R.base.lon], ...pts, [R.base.lat, R.base.lon]], { color: c, weight: 3, opacity: .8 }).addTo(map);
    r.sites.map(id => S.sites[id]).filter(hasPin).forEach((s, i) => { L.circleMarker([s.lat, s.lon], { radius: 6, color: '#fff', weight: 1.5, fillColor: c, fillOpacity: 1 }).addTo(map).bindTooltip(`${i + 1}. ${s.name}`); all.push([s.lat, s.lon]); });
  });
  L.circleMarker([R.base.lat, R.base.lon], { radius: 8, color: '#fff', weight: 2, fillColor: '#1f2a36', fillOpacity: 1 }).addTo(map).bindTooltip(R.base.name);
  map.fitBounds(all, { padding: [20, 20] });
}
