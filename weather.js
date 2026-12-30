// Weather history from Environment Canada (the National Climate Archive at api.weather.gc.ca), made simple:
// pick a site (or the yard / Calgary airport) and dates → one line per day (high, low, snow, rain, snow on ground, gusts),
// tap a day for hour by hour. Prints with the logo for a client or an insurance question.
import { $, $$, esc, toast, YARD, parseLatLon } from './common.js';
import { header as pkHeader, printDoc as pkPrint, printWin } from './printkit.js';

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

const OM_FREE = 'https://archive-api.open-meteo.com/v1/archive', OM_PAID = 'https://customer-archive-api.open-meteo.com/v1/archive';
const LS = (k, d) => { try { const v = localStorage.getItem('hl-wx-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const SV = (k, v) => { try { localStorage.setItem('hl-wx-' + k, JSON.stringify(v)); } catch (e) { } };
// The columns you can show and print. Picked ones are remembered on this computer.
const MET = [['hi', 'High', '°C', 1], ['lo', 'Low', '°C', 1], ['snow', 'New snow', 'cm', 1], ['rain', 'Rain', 'mm', 1], ['pcp', 'Total precip', 'mm', 1], ['gust', 'Max gust', 'km/h', 0]];
const SRC = { ec: 'Environment Canada', om: 'Open-Meteo' }, SRCS = { ec: 'EC', om: 'Open-Meteo' };
const DIFF = 2;   // flag a day when the two sources' snow differs by this many cm or more
Object.assign(W, { custom: LS('custom', null), cq: '', src: LS('src', 'ec'), cols: LS('cols', ['hi', 'lo', 'snow', 'rain', 'gust']), omKey: LS('omkey', ''), ec: null, om: null, errEC: '', errOM: '' });
const useEC = () => W.src !== 'om', useOM = () => W.src !== 'ec';

async function get(u, who = 'Environment Canada') { const c = new AbortController(), t = setTimeout(() => c.abort(), 20000); try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) { let why = ''; try { why = (await r.json()).reason || ''; } catch (e) { } throw new Error(`${who} didn’t answer (${r.status})${why ? ': ' + why : ''}`); } return await r.json(); } catch (e) { throw new Error(e.name === 'AbortError' ? who + ' took too long to answer.' : e.message || 'Couldn’t reach ' + who + '.'); } finally { clearTimeout(t); } }

function places() {
  const sites = Object.values(W.ctx.sites() || {}).filter(s => s.lat != null && s.lon != null && s.active !== false).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const cu = W.custom ? [{ id: 'custom', name: W.custom.name, lat: W.custom.lat, lon: W.custom.lon }] : [];
  return [...cu, { id: 'yard', name: `${YARD.name} (the shop)`, lat: YARD.lat, lon: YARD.lon }, { id: 'yyc', name: 'Calgary airport', lat: 51.1139, lon: -114.0203 }, ...sites.map(s => ({ id: s.id, name: s.name, lat: +s.lat, lon: +s.lon }))];
}
const here = () => places().find(p => p.id === W.where) || places().find(p => p.id === 'yard');
// A place that isn't in the Address Book: an address (looked up on OpenStreetMap), a "51.05, -114.07" pin, or a Google Maps link.
async function findPlace(q) {
  const pin = parseLatLon(q); if (pin) return { name: `Pin ${pin.lat.toFixed(4)}, ${pin.lon.toFixed(4)}`, ...pin };
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=ca&viewbox=-115.2,51.6,-112.8,50.5&q=${encodeURIComponent(q)}`, { headers: { 'Accept-Language': 'en' } }).catch(() => null);
  const j = r && r.ok ? await r.json() : null, h = j && j[0];
  if (!h) throw new Error('Couldn’t find that address. Try adding the city, or paste a pin like 51.05, -114.07 or a Google Maps link.');
  return { name: String(h.display_name || q).split(',').slice(0, 3).join(',').trim(), lat: +(+h.lat).toFixed(5), lon: +(+h.lon).toFixed(5) };
}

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
// Open-Meteo: modelled weather at the site's own map pin (not a measured station). Snow on ground = the 7 AM depth.
async function loadOM(pl) {
  const q = `latitude=${pl.lat.toFixed(4)}&longitude=${pl.lon.toFixed(4)}&start_date=${W.from}&end_date=${W.to}&timezone=America%2FEdmonton`
    + '&daily=temperature_2m_max,temperature_2m_min,snowfall_sum,rain_sum,precipitation_sum,wind_gusts_10m_max&hourly=snow_depth';
  const j = await get(W.omKey ? `${OM_PAID}?${q}&apikey=${encodeURIComponent(W.omKey)}` : `${OM_FREE}?${q}`, 'Open-Meteo');
  const d = j.daily || {}, h = j.hourly || {}, ht = h.time || [], hs = h.snow_depth || [];
  return (d.time || []).map((k, i) => { const at = ht.indexOf(k + 'T07:00'), sd = at < 0 ? null : num(hs[at]);
    return { k, hi: num((d.temperature_2m_max || [])[i]), lo: num((d.temperature_2m_min || [])[i]), snow: num((d.snowfall_sum || [])[i]), rain: num((d.rain_sum || [])[i]), pcp: num((d.precipitation_sum || [])[i]), sog: sd == null ? null : sd * 100, gust: num((d.wind_gusts_10m_max || [])[i]) }; })
    .filter(r => r.hi != null || r.snow != null);   // days the model hasn't filled in yet come back empty
}
async function runEC(pl) {
  W.stns = await findStations(pl);
  if (!W.stns.length) throw new Error('No Environment Canada station near there has records for those dates.');
  if (!W.stns.some(s => s.id === W.stn)) W.stn = W.stns[0].id;
  let d = await loadDaily(W.stn);
  if (!d.length && W.stns.length > 1)   // nearest station has nothing posted: try the next ones
    for (const s of W.stns.filter(s => s.id !== W.stn).slice(0, 3)) { const x = await loadDaily(s.id); if (x.length) { W.stn = s.id; d = x; break; } }
  return d;
}
async function run(p) {
  if (W.where === 'new') return toast('Find the address or pin first', 'bad');
  if (!W.from || !W.to || W.from > W.to) return toast('Pick the dates', 'bad');
  if ((new Date(W.to) - new Date(W.from)) / 864e5 > 186) return toast('Pick 6 months or less at a time', 'bad');
  if (!navigator.onLine) return toast('No internet connection', 'bad');
  W.busy = true; W.errEC = W.errOM = ''; W.ec = W.om = null; W.hourly = {}; wxTab(p);
  const pl = here();
  await Promise.all([
    useEC() ? runEC(pl).then(d => { W.ec = d; }, e => { W.errEC = e.message; }) : null,
    useOM() ? loadOM(pl).then(d => { W.om = d; }, e => { W.errOM = e.message; }) : null]);
  W.busy = false; wxTab(p);
}
const stnOf = () => (W.stns || []).find(s => s.id === W.stn);
// One line per day with each source's numbers side by side.
function rows() {
  const m = {};
  if (useEC()) (W.ec || []).forEach(r => (m[r.k] = m[r.k] || { k: r.k }).ec = r);
  if (useOM()) (W.om || []).forEach(r => (m[r.k] = m[r.k] || { k: r.k }).om = r);
  return Object.values(m).sort((a, b) => a.k.localeCompare(b.k)).map(r => ({ ...r, diff: r.ec && r.om && r.ec.snow != null && r.om.snow != null && Math.abs(r.ec.snow - r.om.snow) >= DIFF }));
}
function summary(D) {
  D = (D || []).filter(Boolean);
  const has = k => D.filter(r => r[k] != null), snowD = D.filter(r => (r.snow || 0) >= W.snowMin);
  const big = has('snow').sort((a, b) => b.snow - a.snow)[0], cold = has('lo').sort((a, b) => a.lo - b.lo)[0], warm = has('hi').sort((a, b) => b.hi - a.hi)[0];
  return { n: D.length, snowTot: has('snow').reduce((s, r) => s + r.snow, 0), rainTot: has('rain').reduce((s, r) => s + r.rain, 0), snowD, big, cold, warm, est: D.some(r => r.est) };
}
const srcList = () => ['ec', 'om'].filter(x => x === 'ec' ? useEC() && W.ec && W.ec.length : useOM() && W.om && W.om.length);
const isSnow = r => ['ec', 'om'].some(x => r[x] && (r[x].snow || 0) >= W.snowMin);
const cols = () => MET.filter(m => W.cols.includes(m[0]));
// Summary tiles: totals per source, then the extremes from the first source shown.
function tiles(R) {
  const L = srcList(); if (!L.length) return [];
  const two = L.length > 1, out = [];
  L.forEach(x => { const S = summary(R.map(r => r[x])); out.push([fx(S.snowTot) + ' cm', 'Total snow' + (two ? ' · ' + SRCS[x] : ''), 'blue'], [S.snowD.length, `Snow days (${W.snowMin} cm+)` + (two ? ' · ' + SRCS[x] : ''), 'blue']); });
  const S = summary(R.map(r => r[L[0]])), d = s => dLong(s).slice(0, -6);
  out.push([S.big ? fx(S.big.snow) + ' cm' : '–', S.big ? 'Most in a day · ' + d(S.big.k) : 'Most in a day'], [fx(S.rainTot) + ' mm', 'Total rain' + (two ? ' · ' + SRCS[L[0]] : '')]);
  if (two) out.push([R.filter(r => r.diff).length, `Days they differ by ${DIFF} cm+`, 'amber']);
  out.push([S.cold ? fx(S.cold.lo) + '°' : '–', S.cold ? 'Coldest · ' + d(S.cold.k) : 'Coldest'], [S.warm ? fx(S.warm.hi) + '°' : '–', S.warm ? 'Warmest · ' + d(S.warm.k) : 'Warmest']);
  return out;
}
const cell = (v, m, scr) => v == null ? '–' : scr ? fx(v, m[3]) + (m[2] === '°C' ? '°' : ' ' + m[2]) : fx(v, m[3]);
function srcNote(pl, st) {
  const L = srcList(), o = [];
  if (L.includes('ec')) o.push(`Environment and Climate Change Canada historical climate data, measured at station ${st ? `${st.name} (climate ID ${st.id}), ${fx(st.km, 0)} km from ${pl.name}` : ''}`);
  if (L.includes('om')) o.push(`Weather data by Open-Meteo.com (CC BY 4.0), modelled for the site’s map pin (${pl.lat.toFixed(4)}, ${pl.lon.toFixed(4)}) rather than measured`);
  return o.join('. ') + '.';
}

export function initWeather(ctx) { W.ctx = ctx; if (!W.from) { const y = addD(ymd(new Date()), -1); W.to = y; W.from = addD(y, -13); } }
export function wxTab(p) {
  const pl = here(), R = (W.ec || W.om) ? rows() : null, st = stnOf(), C = cols(), L = R ? srcList() : [], two = L.length > 1, T = R ? tiles(R) : [];
  const quick = [['y', 'Yesterday'], ['7', 'Last 7 days'], ['14', 'Last 14 days'], ['m', 'This month'], ['lm', 'Last month'], ['w', 'This winter']];
  const ncol = 2 + C.length * (two ? 2 : 1);
  p.innerHTML = `<div class="card"><h2 style="margin:0">Weather history</h2><p class="small muted" style="margin:2px 0 8px">Environment Canada is measured at the nearest weather station and posts a day or two later. Open-Meteo is a computer estimate for the site’s own map pin. Pick one or compare both.</p>
    <div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end">
      <div style="flex:1 1 220px"><label class="f" for="wxW">Where</label><select id="wxW">${places().map(x => `<option value="${esc(x.id)}" ${x.id === W.where ? 'selected' : ''}>${x.id === 'custom' ? '📍 ' : ''}${esc(x.name)}</option>`).join('')}<option value="new" ${W.where === 'new' ? 'selected' : ''}>➕ Custom address or pin…</option></select></div>
      <div><label class="f" for="wxF">From</label><input id="wxF" type="date" value="${W.from}" max="${ymd(new Date())}"></div>
      <div><label class="f" for="wxT">To</label><input id="wxT" type="date" value="${W.to}" max="${ymd(new Date())}"></div>
      <div><label class="f" for="wxSrc">Source</label><select id="wxSrc">${[['ec', 'Environment Canada'], ['om', 'Open-Meteo'], ['both', 'Both, side by side']].map(([k, l]) => `<option value="${k}" ${W.src === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <button class="btn primary" id="wxGo" type="button" ${W.busy ? 'disabled' : ''}>${W.busy ? 'Getting it…' : 'Show weather'}</button></div>
    ${W.where === 'new' ? `<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap"><input id="wxCq" style="flex:1 1 260px" placeholder="Address, or a pin like 51.05, -114.07, or a Google Maps link" value="${esc(W.cq)}"><button class="btn" id="wxCf" type="button">Find it</button></div>` : ''}
    ${W.where === 'custom' && W.custom ? `<p class="small muted" style="margin:6px 0 0">📍 ${esc(W.custom.name)} · pin ${W.custom.lat}, ${W.custom.lon} · <a href="https://www.google.com/maps?q=${W.custom.lat},${W.custom.lon}" target="_blank" rel="noopener">check on the map</a> · <button class="link small" id="wxCn" type="button">change</button></p>` : ''}
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">${quick.map(([k, l]) => `<button class="btn sm" data-wq="${k}" type="button">${l}</button>`).join('')}</div>
    ${useOM() ? `<details style="margin-top:8px"><summary class="small muted">Open-Meteo plan key ${W.omKey ? '· <b>saved</b>' : '· none (free, non-commercial use)'}</summary>
      <div class="row" style="gap:6px;margin-top:6px"><input id="wxK" type="password" autocomplete="off" placeholder="Paste the API key from your Open-Meteo plan" value="${esc(W.omKey)}" style="flex:1"><button class="btn sm" id="wxKs" type="button">Save</button></div>
      <p class="small muted" style="margin:4px 0 0">Open-Meteo’s free service is for non-commercial use. With a paid plan’s key, this computer uses the paid service instead.</p></details>` : ''}</div>
    ${W.errEC ? `<div class="banner warn">${esc(W.errEC)}</div>` : ''}${W.errOM ? `<div class="banner warn">${esc(W.errOM)}</div>` : ''}
    ${R ? `<div class="card">
      <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><b>${esc(pl.name)}</b> · ${esc(dLong(W.from))} to ${esc(dLong(W.to))}
        ${L.includes('ec') ? `<div class="small muted">EC station: ${st ? `${esc(st.name)}, ${fx(st.km, 0)} km away` : ''} ${(W.stns || []).length > 1 ? `<select id="wxS" style="width:auto;margin-left:6px">${W.stns.map(s => `<option value="${esc(s.id)}" ${s.id === W.stn ? 'selected' : ''}>${esc(s.name)} (${fx(s.km, 0)} km)</option>`).join('')}</select>` : ''}</div>` : ''}
        ${L.includes('om') ? '<div class="small muted">Open-Meteo: estimate at the site’s map pin</div>' : ''}</div>
        <div class="row" style="gap:6px;flex-wrap:wrap"><label class="small">Snow day = <select id="wxM" style="width:auto">${[0.2, 1, 2, 5].map(v => `<option ${v === W.snowMin ? 'selected' : ''} value="${v}">${v} cm+</option>`).join('')}</select></label><button class="btn" id="wxP" type="button" ${R.length ? '' : 'disabled'}>🖨 Print</button><button class="btn" id="wxPH" type="button" ${R.length ? '' : 'disabled'} title="One page per day, hour by hour">🖨 Hour by hour</button>${R.some(isSnow) ? `<button class="btn" id="wxPHS" type="button" title="Hour by hour, only the snow days">🖨 Snow days by hour</button>` : ''}</div></div>
      <details class="wxcols" style="margin:8px 0"><summary class="small"><b>Columns</b> · ${C.map(m => m[1]).join(', ') || 'none picked'}</summary><div class="row" style="gap:10px;flex-wrap:wrap;margin-top:6px">
        ${MET.map(m => `<label class="small" style="display:flex;gap:4px;align-items:center"><input type="checkbox" data-wc="${m[0]}" ${W.cols.includes(m[0]) ? 'checked' : ''}> ${m[1]}</label>`).join('')}</div><p class="small muted" style="margin:4px 0 0">What you tick shows here and on the printout.</p></details>
      ${T.length ? `<div class="astiles" style="margin:10px 0">${T.map(([n, l, c]) => `<div class="astile ${c === 'blue' ? 'st-bl' : c === 'amber' ? 'st-am' : ''}"><b>${n}</b><span>${esc(l)}</span></div>`).join('')}</div>` : ''}
      ${R.length ? `<div class="tscroll"><table class="t wxt"><thead>${two
        ? `<tr><th rowspan="2">Day</th>${C.map(m => `<th class="n" colspan="2" style="text-align:center">${m[1]}</th>`).join('')}<th rowspan="2"></th></tr><tr>${C.map(() => '<th class="n small">EC</th><th class="n small">O-M</th>').join('')}</tr>`
        : `<tr><th>Day</th>${C.map(m => `<th class="n">${m[1]}</th>`).join('')}<th></th></tr>`}</thead><tbody>
        ${R.map(r => `<tr class="${isSnow(r) ? 'snowday' : ''}"><td><b>${esc(dLong(r.k).slice(0, -6))}</b>${r.diff ? ' <span class="tag amber" title="The two sources differ by ' + DIFF + ' cm or more of snow">⚑ differ</span>' : ''}</td>
          ${C.map(m => L.map(x => { const v = r[x] && r[x][m[0]], c = cell(v, m, true);
            return `<td class="n">${m[0] === 'snow' && v != null ? `<b>${c}</b>${r[x].est ? '<sup title="Estimated from precipitation">est</sup>' : ''}` : m[0] === 'gust' && x === 'ec' && v != null && r[x].gdir != null ? c + ' ' + DIRS[Math.round(r[x].gdir * 10 / 22.5) % 16] : c}</td>`; }).join('')).join('')}
          <td><button class="link small" type="button" data-wh="${r.k}">by hour</button></td></tr>
          ${W.hourly[r.k] ? `<tr><td colspan="${ncol}">${W.hourly[r.k]}<div style="margin-top:4px"><button class="btn sm" type="button" data-whp="${r.k}">🖨 Print this day by hour</button></div></td></tr>` : ''}`).join('')}</tbody></table></div>
        ${(W.ec || []).some(r => r.est) && L.includes('ec') ? '<p class="small muted"><sup>est</sup> = the station didn’t measure snow that day, so it’s estimated from the precipitation (1 mm of water ≈ 1 cm of snow).</p>' : ''}
        ${two ? `<p class="small muted">⚑ = Environment Canada and Open-Meteo differ by ${DIFF} cm or more of snow that day. EC is measured at a station that can be several km away; Open-Meteo is a model estimate for the exact spot.</p>` : ''}`
        : '<p class="muted">Nothing has been posted for those dates yet. Try dates a few days back' + (L.includes('ec') || useEC() ? ', or another station' : '') + '.</p>'}
    </div>` : W.busy ? '<div class="card"><p class="muted">Getting the weather…</p></div>' : ''}`;
  const reset = () => { W.ec = W.om = null; W.errEC = W.errOM = ''; W.hourly = {}; };
  $('#wxW', p).onchange = e => { W.where = e.target.value; W.stn = ''; reset(); wxTab(p); if (W.where === 'new') $('#wxCq', p).focus(); };
  if ($('#wxCn', p)) $('#wxCn', p).onclick = () => { W.where = 'new'; W.cq = ''; reset(); wxTab(p); $('#wxCq', p).focus(); };
  if ($('#wxCq', p)) { const go = async () => { W.cq = $('#wxCq', p).value.trim(); if (!W.cq) return toast('Type an address or paste a pin', 'bad');
      $('#wxCf', p).disabled = true; try { W.custom = await findPlace(W.cq); SV('custom', W.custom); W.where = 'custom'; W.stn = ''; reset(); wxTab(p); toast('Found: ' + W.custom.name); } catch (e) { toast(e.message, 'bad'); $('#wxCf', p).disabled = false; } };
    $('#wxCf', p).onclick = go; $('#wxCq', p).onkeydown = e => { if (e.key === 'Enter') go(); }; }
  $('#wxF', p).onchange = e => { W.from = e.target.value; }; $('#wxT', p).onchange = e => { W.to = e.target.value; };
  $('#wxSrc', p).onchange = e => { W.src = e.target.value; SV('src', W.src); reset(); wxTab(p); };
  if ($('#wxKs', p)) $('#wxKs', p).onclick = () => { W.omKey = $('#wxK', p).value.trim(); SV('omkey', W.omKey); toast(W.omKey ? 'Key saved on this computer' : 'Key removed'); wxTab(p); };
  $('#wxGo', p).onclick = () => run(p);
  $$('[data-wq]', p).forEach(b => b.onclick = () => { const t = ymd(new Date()), y = addD(t, -1), k = b.dataset.wq, now = new Date();
    if (k === 'y') { W.from = W.to = y; } else if (k === '7' || k === '14') { W.to = y; W.from = addD(y, -(+k - 1)); }
    else if (k === 'm') { W.from = t.slice(0, 8) + '01'; W.to = t; } else if (k === 'lm') { const d = new Date(now.getFullYear(), now.getMonth() - 1, 1); W.from = ymd(d); W.to = ymd(new Date(now.getFullYear(), now.getMonth(), 0)); }
    else { const yr = now.getMonth() >= 9 ? now.getFullYear() : now.getFullYear() - 1; W.from = `${yr}-10-01`; W.to = t; }
    run(p); });
  $$('[data-wc]', p).forEach(c => c.onchange = () => { const k = c.dataset.wc; W.cols = c.checked ? MET.map(m => m[0]).filter(x => x === k || W.cols.includes(x)) : W.cols.filter(x => x !== k); SV('cols', W.cols); wxTab(p); const d = $('.wxcols', p); if (d) d.open = true; });
  if ($('#wxS', p)) $('#wxS', p).onchange = async e => { W.stn = e.target.value; W.busy = true; wxTab(p); try { W.ec = await loadDaily(W.stn); W.errEC = ''; } catch (x) { W.errEC = x.message; } W.busy = false; W.hourly = {}; wxTab(p); };
  if ($('#wxM', p)) $('#wxM', p).onchange = e => { W.snowMin = +e.target.value; wxTab(p); };
  if ($('#wxP', p)) $('#wxP', p).onclick = () => printWx();
  if ($('#wxPH', p)) $('#wxPH', p).onclick = () => printHourly(rows().map(r => r.k));
  if ($('#wxPHS', p)) $('#wxPHS', p).onclick = () => printHourly(rows().filter(isSnow).map(r => r.k));
  $$('[data-whp]', p).forEach(b => b.onclick = () => printHourly([b.dataset.whp]));
  $$('[data-wh]', p).forEach(b => b.onclick = async () => { const k = b.dataset.wh; if (W.hourly[k]) { delete W.hourly[k]; return wxTab(p); } W.hourly[k] = '<span class="muted small">Getting the hours…</span>'; wxTab(p); W.hourly[k] = await hourlyHTML(k); wxTab(p); });
}
// Hour by hour for one day: Environment Canada's hourly record (nearest station with hourly data, often the airport) for temperature,
// weather, wind and visibility, with Open-Meteo's snowfall for the site's pin (EC doesn't report snow by the hour).
async function ecHours(k) {
  const cand = [stnOf(), ...(W.stns || [])].filter(Boolean).filter((s, i, a) => a.indexOf(s) === i && (!s.hLast || s.hLast >= k));
  for (const s of cand.slice(0, 4)) {
    const rows = ((await get(`${GEO}climate-hourly/items?f=json&lang=en&limit=30&CLIMATE_IDENTIFIER=${encodeURIComponent(s.id)}&LOCAL_YEAR=${+k.slice(0, 4)}&LOCAL_MONTH=${+k.slice(5, 7)}&LOCAL_DAY=${+k.slice(8, 10)}`)).features || []).map(f => f.properties || {})
      .filter(r => r.TEMP != null || r.WEATHER_ENG_DESC);
    if (rows.length) return { s, rows };
  }
  return null;
}
async function omHours(k, pl) {
  const q = `latitude=${pl.lat.toFixed(4)}&longitude=${pl.lon.toFixed(4)}&start_date=${k}&end_date=${k}&timezone=America%2FEdmonton&hourly=temperature_2m,snowfall,wind_speed_10m,wind_direction_10m`;
  const j = await get(W.omKey ? `${OM_PAID}?${q}&apikey=${encodeURIComponent(W.omKey)}` : `${OM_FREE}?${q}`, 'Open-Meteo'), h = j.hourly || {};
  return (h.time || []).map((t, i) => ({ h: +t.slice(11, 13), t: num((h.temperature_2m || [])[i]), sn: num((h.snowfall || [])[i]), ws: num((h.wind_speed_10m || [])[i]), wd: num((h.wind_direction_10m || [])[i]) }));
}
async function hourlyHTML(k) {
  try {
    const pl = here();
    if (!W.stns && useEC()) W.stns = await findStations(pl).catch(() => []);
    const [ec, om] = await Promise.all([ecHours(k).catch(() => null), omHours(k, pl).catch(() => null)]);
    if (!ec && !(om && om.length)) return '<span class="small muted">No hourly records near there for that day yet.</span>';
    const byH = {}; (ec ? ec.rows : []).forEach(r => { byH[+r.LOCAL_HOUR || 0] = r; });
    const omH = {}; (om || []).forEach(x => { omH[x.h] = x; });
    const hr = h => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`, dir = d => d == null ? '' : DIRS[Math.round(d / 22.5) % 16] + ' ';   // d is in degrees here (EC's tens of degrees are ×10 above)
    const snowTot = (om || []).reduce((a, x) => a + (x.sn || 0), 0), hasOM = om && om.length;
    const rows = Array.from({ length: 24 }, (_, h) => h).filter(h => byH[h] || omH[h]).map(h => { const r = byH[h] || {}, o = omH[h] || {}, desc = r.WEATHER_ENG_DESC && !/^NA$/i.test(r.WEATHER_ENG_DESC) ? r.WEATHER_ENG_DESC : '';
      const t = r.TEMP != null ? +r.TEMP : o.t, ws = r.WIND_SPEED != null ? +r.WIND_SPEED : o.ws, wd = r.WIND_SPEED != null ? (r.WIND_DIRECTION != null ? +r.WIND_DIRECTION * 10 : null) : o.wd;
      return `<tr class="${(o.sn || 0) > 0 || /snow/i.test(desc) ? 'snowday' : ''}"><td>${hr(h)}</td><td class="n">${t == null ? '–' : fx(t) + '°'}</td><td>${esc(desc)}</td>
        <td class="n">${ws == null ? '–' : `${ws ? dir(wd) : ''}${fx(ws, 0)} km/h`}</td><td class="n">${r.WINDCHILL == null ? '' : fx(+r.WINDCHILL, 0)}</td>
        <td class="n">${o.sn == null ? '–' : (o.sn > 0 ? `<b>${fx(o.sn)} cm</b>` : '0')}</td><td class="n">${r.VISIBILITY == null ? '' : fx(+r.VISIBILITY) + ' km'}</td></tr>`; }).join('');
    return `<div class="small muted" style="margin:2px 0 4px">Hour by hour · ${ec ? `temperature, weather, wind and visibility from ${esc(ec.s.name)} (${fx(ec.s.km, 0)} km away)` : 'Environment Canada has no hourly record near there for that day, so temperature and wind are Open-Meteo’s'}${hasOM ? ` · snow is Open-Meteo’s estimate for ${esc(pl.name)}${snowTot ? ` (<b>${fx(snowTot)} cm</b> that day)` : ''}` : ''}</div>
      <div class="tscroll"><table class="t" style="font-size:.85rem"><thead><tr><th>Time</th><th class="n">Temp</th><th>Weather</th><th class="n">Wind</th><th class="n">Wind chill</th><th class="n">Snow</th><th class="n">Visibility</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  } catch (e) { return `<span class="small" style="color:var(--st-rd)">${esc(e.message)}</span>`; }
}
// Hour by hour, printed: one page per day (temperature, weather, wind, wind chill, snow, visibility), with the day's totals on top.
async function printHourly(keys) {
  if (!keys.length) return;
  if (keys.length > 31) { toast('That’s more than 31 days: pick a shorter range (or Snow days by hour)', 'bad'); return; }
  const pl = here(), w = printWin(`Getting ${keys.length === 1 ? 'the hour by hour weather' : 'hour by hour weather for ' + keys.length + ' days'}…`); if (!w) return;
  try {
    const R = rows(), L = srcList(), out = [];
    for (let i = 0; i < keys.length; i += 4) out.push(...await Promise.all(keys.slice(i, i + 4).map(async k => [k, await hourlyHTML(k)])));
    const day = k => { const r = R.find(x => x.k === k) || {}, d = r[L[0]] || {}; return [['High', d.hi, '°C'], ['Low', d.lo, '°C'], ['New snow', d.snow, 'cm'], ['Rain', d.rain, 'mm'], ['Max gust', d.gust, 'km/h']].filter(x => x[1] != null).map(([l, v, u]) => `<div class="kpi"><b>${fx(v, u === 'km/h' ? 0 : 1)} ${u}</b><span>${l}</span></div>`).join(''); };
    printDocWin(w, `Weather by the hour · ${pl.name}`, out.map(([k, h]) => `<section class="pg page">${pkHeader('Weather by the hour', `${esc(pl.name)} · ${esc(dLong(k))}`)}
      ${day(k) ? `<div class="kpis" style="grid-template-columns:repeat(5,1fr)">${day(k)}</div>` : ''}${h.replace(/class="tscroll"/g, '').replace(/<table class="t"[^>]*>/g, '<table>')}</section>`).join(''));
  } catch (e) { try { w.document.body.innerHTML = '<p style="font:14px system-ui;padding:20px">Couldn’t get the weather: ' + esc(e.message) + '</p>'; } catch (x) {} }
}
const printDocWin = (w, title, html) => pkPrint(title, html, { win: w });
function printWx() {
  const R = rows(), L = srcList(), two = L.length > 1, C = cols(), T = tiles(R), st = stnOf(), pl = here();
  if (!C.length) return toast('Tick at least one column to print', 'bad');
  const cls = c => c === 'blue' ? ' blue' : c === 'amber' ? ' amber' : '';
  pkPrint('Weather history', `<section class="pg">${pkHeader('Weather history', `${esc(pl.name)} · ${esc(dLong(W.from))} to ${esc(dLong(W.to))} · ${two ? 'Environment Canada vs Open-Meteo' : esc(SRC[L[0]] || '')}`)}
    <div class="kpis" style="grid-template-columns:repeat(${Math.min(T.length, 9)},1fr)">${T.map(([n, l, c]) => `<div class="kpi${cls(c)}"><b>${n}</b><span>${esc(l)}</span></div>`).join('')}</div>
    <table><thead>${two
      ? `<tr><th rowspan="2">Day</th>${C.map(m => `<th class="n" colspan="2" style="text-align:center">${m[1]} ${m[2]}</th>`).join('')}</tr><tr>${C.map(() => '<th class="n">EC</th><th class="n">O-M</th>').join('')}</tr>`
      : `<tr><th>Day</th>${C.map(m => `<th class="n">${m[1]} ${m[2]}</th>`).join('')}</tr>`}</thead><tbody>
      ${R.map(r => `<tr${isSnow(r) ? ' style="background:#e1ecf9"' : ''}><td>${esc(dLong(r.k))}${r.diff ? ' ⚑' : ''}</td>${C.map(m => L.map(x => { const v = r[x] && r[x][m[0]];
        return `<td class="n">${m[0] === 'snow' ? `<b>${cell(v, m)}</b>${v != null && r[x].est ? ' est' : ''}` : cell(v, m)}</td>`; }).join('')).join('')}</tr>`).join('')}</tbody></table>
    <p style="color:#5b6a77;font-size:10px;margin-top:8px">Source: ${esc(srcNote(pl, st))} Shaded rows are snow days (${W.snowMin} cm or more${two ? ' in either source' : ''}).${two ? ` ⚑ = the two sources differ by ${DIFF} cm or more of snow.` : ''}${L.includes('ec') && (W.ec || []).some(r => r.est) ? ' “est” = snow estimated from precipitation (1 mm of water ≈ 1 cm of snow).' : ''}</p></section>`);
}
