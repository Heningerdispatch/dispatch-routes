// Weather history from Environment Canada (the National Climate Archive at api.weather.gc.ca), made simple:
// pick a site (or the yard / Calgary airport) and dates → one line per day (high, low, snow, rain, snow on ground, gusts),
// tap a day for hour by hour. Prints with the logo for a client or an insurance question.
import { $, $$, esc, toast, YARD } from './common.js';
import { header as pkHeader, printDoc as pkPrint } from './printkit.js';

const GEO = 'https://api.weather.gc.ca/collections/';
const DIRS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const W = { ctx: null, where: 'yard', stn: '', from: '', to: '', days: null, stns: null, err: '', busy: false, snowMin: 1, hourly: {} };
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addD = (s, n) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return ymd(d); };
const nice = s => String(s || '').toLowerCase().replace(/\b\w/g, c => c.toUpperCase()).replace(/\bIntl\b/, 'Int’l').replace(/\bA\b$/, '').replace(/\bCs\b/, 'CS').trim();
const dLong = s => new Date(s + 'T12:00').toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
const num = v => v == null || v === '' || isNaN(+v) ? null : +v;
const fx = (v, d = 1) => v == null ? '–' : (Math.round(v * 10 ** d) / 10 ** d).toString();
const km = (a, b) => { const R = 6371, r = x => x * Math.PI / 180, dLa = r(b.lat - a.lat), dLo = r(b.lon - a.lon); return 2 * R * Math.asin(Math.sqrt(Math.sin(dLa / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLo / 2) ** 2)); };

async function get(u) { const c = new AbortController(), t = setTimeout(() => c.abort(), 20000); try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw new Error('Environment Canada didn’t answer (' + r.status + ')'); return await r.json(); } catch (e) { throw new Error(e.name === 'AbortError' ? 'Environment Canada took too long to answer.' : e.message || 'Couldn’t reach Environment Canada.'); } finally { clearTimeout(t); } }

function places() {
  const sites = Object.values(W.ctx.sites() || {}).filter(s => s.lat != null && s.lon != null && s.active !== false).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  return [{ id: 'yard', name: `${YARD.name} (the shop)`, lat: YARD.lat, lon: YARD.lon }, { id: 'yyc', name: 'Calgary airport', lat: 51.1139, lon: -114.0203 }, ...sites.map(s => ({ id: s.id, name: s.name, lat: +s.lat, lon: +s.lon }))];
}
const here = () => places().find(p => p.id === W.where) || places()[0];

// Climate stations near the place that have daily records for the dates asked; nearest first.
async function findStations(pl) {
  const bbox = [pl.lon - 0.8, pl.lat - 0.5, pl.lon + 0.8, pl.lat + 0.5].map(n => n.toFixed(3)).join(',');
  const fs = (await get(`${GEO}climate-stations/items?f=json&lang=en&limit=80&bbox=${bbox}`)).features || [];
  return fs.map(f => { const p = f.properties || {}, c = (f.geometry || {}).coordinates || [0, 0]; return { id: p.CLIMATE_IDENTIFIER, name: nice(p.STATION_NAME), km: km(pl, { lat: c[1], lon: c[0] }), dFirst: String(p.DLY_FIRST_DATE || '').slice(0, 10), dLast: String(p.DLY_LAST_DATE || '').slice(0, 10), hLast: String(p.HLY_LAST_DATE || '').slice(0, 10), hFirst: String(p.HLY_FIRST_DATE || '').slice(0, 10) }; })
    .filter(s => s.id && s.dLast && s.dLast >= W.from && (!s.dFirst || s.dFirst <= W.to)).sort((a, b) => a.km - b.km).slice(0, 8);
}
async function loadDaily(id) {
  const months = []; for (let d = W.from.slice(0, 7); d <= W.to.slice(0, 7); d = addD(d + '-28', 5).slice(0, 7)) months.push(d);
  let rows = [];
  for (const m of months) rows = rows.concat(((await get(`${GEO}climate-daily/items?f=json&lang=en&limit=40&CLIMATE_IDENTIFIER=${encodeURIComponent(id)}&LOCAL_YEAR=${+m.slice(0, 4)}&LOCAL_MONTH=${+m.slice(5, 7)}`)).features || []).map(f => f.properties || {}));
  return rows.map(r => ({ k: String(r.LOCAL_DATE || '').slice(0, 10), hi: num(r.MAX_TEMPERATURE), lo: num(r.MIN_TEMPERATURE), mean: num(r.MEAN_TEMPERATURE), snow: num(r.TOTAL_SNOW), rain: num(r.TOTAL_RAIN), pcp: num(r.TOTAL_PRECIPITATION),
      sog: num(r.SNOW_ON_GROUND), gust: num(r.SPEED_MAX_GUST), gdir: num(r.DIRECTION_MAX_GUST) }))
    .filter(r => r.k >= W.from && r.k <= W.to).sort((a, b) => a.k.localeCompare(b.k))
    // No snow measured but precipitation on a cold day: show an estimate (10 cm of snow ≈ 10 mm of water), marked as such.
    .map(r => r.snow == null && r.pcp != null && r.hi != null && r.hi <= 1 && r.pcp > 0 ? { ...r, snow: r.pcp, est: true } : r);
}
async function run(p) {
  if (!W.from || !W.to || W.from > W.to) return toast('Pick the dates', 'bad');
  if ((new Date(W.to) - new Date(W.from)) / 864e5 > 186) return toast('Pick 6 months or less at a time', 'bad');
  if (!navigator.onLine) return toast('No internet connection', 'bad');
  W.busy = true; W.err = ''; W.days = null; W.hourly = {}; wxTab(p);
  try {
    const pl = here(); W.stns = await findStations(pl);
    if (!W.stns.length) throw new Error('No Environment Canada station near there has records for those dates.');
    if (!W.stns.some(s => s.id === W.stn)) W.stn = W.stns[0].id;
    W.days = await loadDaily(W.stn);
    if (!W.days.length && W.stns.length > 1) {   // nearest station has nothing posted: try the next ones
      for (const s of W.stns.filter(s => s.id !== W.stn).slice(0, 3)) { const d = await loadDaily(s.id); if (d.length) { W.stn = s.id; W.days = d; break; } }
    }
  } catch (e) { W.err = e.message; }
  W.busy = false; wxTab(p);
}
const stnOf = () => (W.stns || []).find(s => s.id === W.stn);
function summary(D) {
  const has = k => D.filter(r => r[k] != null), snowD = D.filter(r => (r.snow || 0) >= W.snowMin);
  const big = has('snow').sort((a, b) => b.snow - a.snow)[0], cold = has('lo').sort((a, b) => a.lo - b.lo)[0], warm = has('hi').sort((a, b) => b.hi - a.hi)[0];
  return { snowTot: has('snow').reduce((s, r) => s + r.snow, 0), rainTot: has('rain').reduce((s, r) => s + r.rain, 0), snowD, big, cold, warm, est: D.some(r => r.est) };
}

export function initWeather(ctx) { W.ctx = ctx; if (!W.from) { const y = addD(ymd(new Date()), -1); W.to = y; W.from = addD(y, -13); } }
export function wxTab(p) {
  const pl = here(), D = W.days, S = D && D.length ? summary(D) : null, st = stnOf();
  const quick = [['y', 'Yesterday'], ['7', 'Last 7 days'], ['14', 'Last 14 days'], ['m', 'This month'], ['lm', 'Last month'], ['w', 'This winter']];
  p.innerHTML = `<div class="card"><h2 style="margin:0">Weather history</h2><p class="small muted" style="margin:2px 0 8px">From Environment Canada’s climate records, at the nearest weather station to the site. They post each day a day or two later.</p>
    <div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end">
      <div style="flex:1 1 220px"><label class="f" for="wxW">Where</label><select id="wxW">${places().map(x => `<option value="${esc(x.id)}" ${x.id === W.where ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
      <div><label class="f" for="wxF">From</label><input id="wxF" type="date" value="${W.from}" max="${ymd(new Date())}"></div>
      <div><label class="f" for="wxT">To</label><input id="wxT" type="date" value="${W.to}" max="${ymd(new Date())}"></div>
      <button class="btn primary" id="wxGo" type="button" ${W.busy ? 'disabled' : ''}>${W.busy ? 'Getting it…' : 'Show weather'}</button></div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">${quick.map(([k, l]) => `<button class="btn sm" data-wq="${k}" type="button">${l}</button>`).join('')}</div></div>
    ${W.err ? `<div class="banner warn">${esc(W.err)}</div>` : ''}
    ${D ? `<div class="card">
      <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><b>${esc(pl.name)}</b> · ${esc(dLong(W.from))} to ${esc(dLong(W.to))}
        <div class="small muted">Station: ${st ? `${esc(st.name)}, ${fx(st.km, 0)} km away` : ''} ${(W.stns || []).length > 1 ? `<select id="wxS" style="width:auto;margin-left:6px">${W.stns.map(s => `<option value="${esc(s.id)}" ${s.id === W.stn ? 'selected' : ''}>${esc(s.name)} (${fx(s.km, 0)} km)</option>`).join('')}</select>` : ''}</div></div>
        <div class="row" style="gap:6px"><label class="small">Snow day = <select id="wxM" style="width:auto">${[0.2, 1, 2, 5].map(v => `<option ${v === W.snowMin ? 'selected' : ''} value="${v}">${v} cm+</option>`).join('')}</select></label><button class="btn" id="wxP" type="button" ${D.length ? '' : 'disabled'}>🖨 Print</button></div></div>
      ${S ? `<div class="astiles" style="margin:10px 0">${[[fx(S.snowTot) + ' cm', 'Total snow', 'blue'], [S.snowD.length, `Snow days (${W.snowMin} cm+)`, 'blue'], [S.big ? fx(S.big.snow) + ' cm' : '–', S.big ? 'Most in a day · ' + dLong(S.big.k).slice(0, -6) : 'Most in a day'], [fx(S.rainTot) + ' mm', 'Total rain'], [S.cold ? fx(S.cold.lo) + '°' : '–', S.cold ? 'Coldest · ' + dLong(S.cold.k).slice(0, -6) : 'Coldest'], [S.warm ? fx(S.warm.hi) + '°' : '–', S.warm ? 'Warmest · ' + dLong(S.warm.k).slice(0, -6) : 'Warmest']]
        .map(([n, l, c]) => `<div class="astile ${c ? 'st-bl' : ''}"><b>${n}</b><span>${esc(l)}</span></div>`).join('')}</div>` : ''}
      ${D.length ? `<div class="tscroll"><table class="t wxt"><thead><tr><th>Day</th><th class="n">High</th><th class="n">Low</th><th class="n">Snow</th><th class="n">Rain</th><th class="n">Snow on ground</th><th class="n">Max gust</th><th></th></tr></thead><tbody>
        ${D.map(r => `<tr class="${(r.snow || 0) >= W.snowMin ? 'snowday' : ''}"><td><b>${esc(dLong(r.k).slice(0, -6))}</b></td><td class="n">${r.hi == null ? '–' : fx(r.hi) + '°'}</td><td class="n">${r.lo == null ? '–' : fx(r.lo) + '°'}</td>
          <td class="n">${r.snow == null ? '–' : `<b>${fx(r.snow)} cm</b>${r.est ? '<sup title="Estimated from precipitation">est</sup>' : ''}`}</td><td class="n">${r.rain == null ? '–' : fx(r.rain) + ' mm'}</td><td class="n">${r.sog == null ? '–' : fx(r.sog, 0) + ' cm'}</td>
          <td class="n">${r.gust == null ? '–' : `${fx(r.gust, 0)} km/h${r.gdir != null ? ' ' + DIRS[Math.round(r.gdir * 10 / 22.5) % 16] : ''}`}</td><td><button class="link small" type="button" data-wh="${r.k}">by hour</button></td></tr>
          ${W.hourly[r.k] ? `<tr><td colspan="8">${W.hourly[r.k]}</td></tr>` : ''}`).join('')}</tbody></table></div>
        ${S && S.est ? '<p class="small muted"><sup>est</sup> = this station didn’t measure snow that day, so it’s estimated from the precipitation (1 mm of water ≈ 1 cm of snow).</p>' : ''}` : '<p class="muted">Environment Canada hasn’t posted anything for those dates at this station yet. Try the station list above, or dates a few days back.</p>'}
    </div>` : W.busy ? '<div class="card"><p class="muted">Asking Environment Canada…</p></div>' : ''}`;
  $('#wxW', p).onchange = e => { W.where = e.target.value; W.stn = ''; W.days = null; wxTab(p); };
  $('#wxF', p).onchange = e => { W.from = e.target.value; }; $('#wxT', p).onchange = e => { W.to = e.target.value; };
  $('#wxGo', p).onclick = () => run(p);
  $$('[data-wq]', p).forEach(b => b.onclick = () => { const t = ymd(new Date()), y = addD(t, -1), k = b.dataset.wq, now = new Date();
    if (k === 'y') { W.from = W.to = y; } else if (k === '7' || k === '14') { W.to = y; W.from = addD(y, -(+k - 1)); }
    else if (k === 'm') { W.from = t.slice(0, 8) + '01'; W.to = t; } else if (k === 'lm') { const d = new Date(now.getFullYear(), now.getMonth() - 1, 1); W.from = ymd(d); W.to = ymd(new Date(now.getFullYear(), now.getMonth(), 0)); }
    else { const yr = now.getMonth() >= 9 ? now.getFullYear() : now.getFullYear() - 1; W.from = `${yr}-10-01`; W.to = t; }
    run(p); });
  if ($('#wxS', p)) $('#wxS', p).onchange = async e => { W.stn = e.target.value; W.busy = true; wxTab(p); try { W.days = await loadDaily(W.stn); W.err = ''; } catch (x) { W.err = x.message; } W.busy = false; W.hourly = {}; wxTab(p); };
  if ($('#wxM', p)) $('#wxM', p).onchange = e => { W.snowMin = +e.target.value; wxTab(p); };
  if ($('#wxP', p)) $('#wxP', p).onclick = () => printWx();
  $$('[data-wh]', p).forEach(b => b.onclick = async () => { const k = b.dataset.wh; if (W.hourly[k]) { delete W.hourly[k]; return wxTab(p); } W.hourly[k] = '<span class="muted small">Getting the hours…</span>'; wxTab(p); W.hourly[k] = await hourlyHTML(k); wxTab(p); });
}
// Hour by hour for one day, from the nearest station with hourly records (often the airport: hourly stations are fewer).
async function hourlyHTML(k) {
  try {
    const pl = here(), cand = [stnOf(), ...(W.stns || [])].filter(Boolean).filter((s, i, a) => a.indexOf(s) === i && (!s.hLast || s.hLast >= k));
    for (const s of cand.slice(0, 4)) {
      const rows = ((await get(`${GEO}climate-hourly/items?f=json&lang=en&limit=30&CLIMATE_IDENTIFIER=${encodeURIComponent(s.id)}&LOCAL_YEAR=${+k.slice(0, 4)}&LOCAL_MONTH=${+k.slice(5, 7)}&LOCAL_DAY=${+k.slice(8, 10)}`)).features || []).map(f => f.properties || {})
        .filter(r => r.TEMP != null || r.WEATHER_ENG_DESC).sort((a, b) => (+a.LOCAL_HOUR || 0) - (+b.LOCAL_HOUR || 0));
      if (!rows.length) continue;
      const hr = h => { h = +h || 0; return `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`; };
      return `<div class="small muted" style="margin:2px 0 4px">Hour by hour at ${esc(s.name)} (${fx(s.km, 0)} km from ${esc(pl.name)})</div><div class="tscroll"><table class="t" style="font-size:.85rem"><thead><tr><th>Time</th><th class="n">Temp</th><th>Weather</th><th class="n">Wind</th><th class="n">Wind chill</th><th class="n">Precip</th><th class="n">Visibility</th></tr></thead><tbody>
        ${rows.map(r => `<tr class="${/snow/i.test(r.WEATHER_ENG_DESC || '') ? 'snowday' : ''}"><td>${hr(r.LOCAL_HOUR)}</td><td class="n">${r.TEMP == null ? '–' : fx(+r.TEMP) + '°'}</td><td>${esc(r.WEATHER_ENG_DESC && !/^NA$/i.test(r.WEATHER_ENG_DESC) ? r.WEATHER_ENG_DESC : '')}</td>
          <td class="n">${r.WIND_SPEED == null ? '–' : `${r.WIND_DIRECTION != null && +r.WIND_SPEED ? DIRS[Math.round(+r.WIND_DIRECTION * 10 / 22.5) % 16] + ' ' : ''}${+r.WIND_SPEED} km/h`}</td><td class="n">${r.WINDCHILL == null ? '' : fx(+r.WINDCHILL, 0)}</td><td class="n">${r.PRECIP_AMOUNT == null ? '' : fx(+r.PRECIP_AMOUNT) + ' mm'}</td><td class="n">${r.VISIBILITY == null ? '' : fx(+r.VISIBILITY) + ' km'}</td></tr>`).join('')}</tbody></table></div>`;
    }
    return '<span class="small muted">No hourly records near there for that day yet.</span>';
  } catch (e) { return `<span class="small" style="color:var(--st-rd)">${esc(e.message)}</span>`; }
}
function printWx() {
  const D = W.days || [], S = summary(D), st = stnOf(), pl = here();
  pkPrint('Weather history', `<section class="pg">${pkHeader('Weather history', `${esc(pl.name)} · ${esc(dLong(W.from))} to ${esc(dLong(W.to))}`)}
    <div class="kpis" style="grid-template-columns:repeat(6,1fr)"><div class="kpi blue"><b>${fx(S.snowTot)} cm</b><span>Total snow</span></div><div class="kpi blue"><b>${S.snowD.length}</b><span>Snow days (${W.snowMin} cm+)</span></div><div class="kpi"><b>${S.big ? fx(S.big.snow) + ' cm' : '–'}</b><span>Most in a day${S.big ? ' · ' + esc(dLong(S.big.k).slice(0, -6)) : ''}</span></div>
      <div class="kpi"><b>${fx(S.rainTot)} mm</b><span>Total rain</span></div><div class="kpi"><b>${S.cold ? fx(S.cold.lo) + '°' : '–'}</b><span>Coldest</span></div><div class="kpi"><b>${S.warm ? fx(S.warm.hi) + '°' : '–'}</b><span>Warmest</span></div></div>
    <table><thead><tr><th>Day</th><th class="n">High °C</th><th class="n">Low °C</th><th class="n">Snow cm</th><th class="n">Rain mm</th><th class="n">Snow on ground cm</th><th class="n">Max gust km/h</th></tr></thead><tbody>
      ${D.map(r => `<tr${(r.snow || 0) >= W.snowMin ? ' style="background:#e1ecf9"' : ''}><td>${esc(dLong(r.k))}</td><td class="n">${fx(r.hi)}</td><td class="n">${fx(r.lo)}</td><td class="n"><b>${fx(r.snow)}</b>${r.est ? ' est' : ''}</td><td class="n">${fx(r.rain)}</td><td class="n">${fx(r.sog, 0)}</td><td class="n">${fx(r.gust, 0)}</td></tr>`).join('')}</tbody></table>
    <p style="color:#5b6a77;font-size:10px;margin-top:8px">Source: Environment and Climate Change Canada, historical climate data, station ${esc(st ? `${st.name} (climate ID ${st.id}), ${fx(st.km, 0)} km from ${pl.name}` : '')}. Shaded rows are snow days (${W.snowMin} cm or more).${S.est ? ' “est” = snow estimated from precipitation (1 mm of water ≈ 1 cm of snow).' : ''}</p></section>`);
}
