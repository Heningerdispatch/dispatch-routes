// 7-day forecast pinned to My Day: Environment Canada's official city forecast (free open data, the same as weather.gc.ca).
// Pairs each day with its night, pulls out snowfall amounts and wind chill, and shows any warnings or special statements.
import { $, $$, esc, lsGet, lsSet } from './common.js';

const URL = 'https://api.weather.gc.ca/collections/citypageweather-realtime/items';
export const WX_CITIES = [['Calgary', 51.05, -114.06], ['Cochrane', 51.19, -114.47], ['Airdrie', 51.29, -114.01], ['Strathmore', 51.04, -113.4], ['Okotoks', 50.73, -113.98], ['Chestermere', 51.05, -113.82]];
const F = { city: lsGet('wx-city', 'Calgary'), data: {}, at: {}, busy: {}, tried: {}, open: null };
const v = x => { for (let i = 0; i < 4 && x && typeof x === 'object'; i++) x = 'value' in x ? x.value : 'en' in x ? x.en : x; return x == null || typeof x === 'object' || x === '' ? null : x; };
const snowOf = t => { const m = String(t || '').match(/(?:local\s+)?amounts?\s+(?:(\d+)\s+to\s+)?(\d+)\s*cm/i); return m && /snow|flurr/i.test(t) ? (m[1] ? `${m[1]}–${m[2]} cm` : `${m[2]} cm`) : /snow|flurr/i.test(t) ? 'snow' : ''; };
const chillOf = t => { const m = String(t || '').match(/wind chill (?:near |minus |-)?(-?\d+)/i); if (!m) return null; const n = +m[1]; return /minus/i.test(m[0]) || n > 0 ? -Math.abs(n) : n; };

function parse(p) {
  const fc = ((p.forecastGroup || {}).forecasts || []).map(f => {
    const name = v((f.period || {}).textForecastName) || '', day = v((f.period || {}).value) || name, text = v(f.textSummary) || '';
    const t = (((f.temperatures || {}).temperature) || [])[0], ab = f.abbreviatedForecast || {}, pop = v(ab.pop) ?? v(f.pop);
    return { name, day, night: /night/i.test(name), text, short: v(ab.textSummary) || '', icon: (ab.icon || {}).url || '', temp: t ? v(t.value) : null, cls: t ? v(t.class) : '', pop, snow: snowOf(text), chill: chillOf(text) };
  });
  const days = []; fc.forEach(f => { if (f.night && days.length && days[days.length - 1].d && !days[days.length - 1].n) days[days.length - 1].n = f; else if (f.night) days.push({ d: null, n: f }); else days.push({ d: f, n: null }); });
  const cc = p.currentConditions || {};
  return {
    place: v(p.name) || '', url: v(p.url) || 'https://weather.gc.ca', issued: v((p.forecastGroup || {}).timestamp) || '',
    now: cc.temperature ? { t: v(cc.temperature), cond: v(cc.condition) || '', chill: v(cc.windChill) } : null,
    warn: (p.warnings || []).map(w => ({ type: v(w.type) || '', text: v(w.description) || '', url: v(w.url) || '' })).filter(w => w.text),
    days: days.slice(0, 7)
  };
}
async function load(city, force) {
  const c = WX_CITIES.find(x => x[0] === city) || WX_CITIES[0];
  if (F.busy[city] || (!force && F.data[city] && Date.now() - F.at[city] < 30 * 60e3)) return false;
  if (Date.now() - (F.tried[city] || 0) < 60e3) return false; F.busy[city] = true; F.tried[city] = Date.now();
  try {
    const [, lat, lon] = c, bbox = [lon - 0.25, lat - 0.2, lon + 0.25, lat + 0.2].map(n => n.toFixed(3)).join(',');
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 9000);
    const j = await (await fetch(`${URL}?f=json&lang=en&limit=10&bbox=${bbox}`, { signal: ctl.signal })).json(); clearTimeout(tm);
    const feats = (j.features || []).filter(f => f.properties && f.properties.forecastGroup);
    const dist = f => { const g = (f.geometry || {}).coordinates || [999, 999]; return (g[0] - lon) ** 2 + (g[1] - lat) ** 2; };
    const f = feats.find(x => v(x.properties.name) === city) || feats.sort((a, b) => dist(a) - dist(b))[0];
    F.err = false; if (f) { F.data[city] = parse(f.properties); F.at[city] = Date.now(); lsSet('wx-fc-' + city, { at: F.at[city], d: F.data[city] }); }
  } catch (e) { F.err = true; } finally { F.busy[city] = false; }
  return true;
}
function dayTile(x, i) {
  const d = x.d || x.n, hi = x.d && x.d.temp, lo = x.n && x.n.temp, snow = [x.d && x.d.snow, x.n && x.n.snow].filter(Boolean), chill = Math.min(...[x.d, x.n].filter(y => y && y.chill != null).map(y => y.chill), 99);
  const label = i === 0 ? (x.d ? 'Today' : 'Tonight') : d.day.replace(/ night$/i, '').slice(0, 3);
  const cm = snow.filter(s => /cm/.test(s)).map(s => s.replace(' cm', '')), snowTxt = cm.length ? cm.join(' + ') + ' cm' : snow.length ? 'Snow' : '';
  return `<button type="button" class="wxday${F.open === i ? ' on' : ''}${snow.length ? ' snow' : ''}" data-wxd="${i}" title="${esc(d.short)}">
    <span class="wxdn">${esc(label)}</span>${d.icon ? `<img src="${esc(d.icon)}" alt="" width="40" height="34" loading="lazy">` : ''}
    <span class="wxhl">${hi != null ? `<b>${Math.round(hi)}°</b>` : ''}${lo != null ? ` <span class="muted">${Math.round(lo)}°</span>` : ''}</span>
    <span class="wxsh">${esc(d.short)}</span>${snowTxt ? `<span class="tag blue">❄ ${esc(snowTxt)}</span>` : ''}${chill < 99 && chill <= -20 ? `<span class="tag red">WC ${chill}</span>` : ''}</button>`;
}
export function forecastHTML() {
  const city = F.city; if (!F.data[city]) { const c = lsGet('wx-fc-' + city, null); if (c) { F.data[city] = c.d; F.at[city] = c.at - 25 * 60e3; } }
  const d = F.data[city], old = d && Date.now() - F.at[city] > 3 * 3600e3;
  const sel = `<select id="wxCity" aria-label="Forecast for" style="width:auto;padding:2px 6px">${WX_CITIES.map(([n]) => `<option ${n === city ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
  const det = d && F.open != null && d.days[F.open] ? d.days[F.open] : null;
  return `<div class="card mdwx" id="mdWx"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><h3 style="margin:0">🌤 7-day forecast · ${sel}</h3>
    <span class="small muted">${d && d.now ? `Now ${Math.round(d.now.t)}°C ${esc(d.now.cond)}${d.now.chill != null ? ` · wind chill ${Math.round(d.now.chill)}` : ''} · ` : ''}${d ? `<a href="${esc(d.url)}" target="_blank" rel="noopener">Environment Canada</a> · <a href="https://www.theweathernetwork.com/en/city/ca/alberta/${city.toLowerCase()}/current" target="_blank" rel="noopener">The Weather Network</a>${old ? ' · <b>offline copy</b>' : ''}` : ''}</span></div>
    ${d && d.warn.length ? d.warn.map(w => `<div class="banner ${/warning/i.test(w.type + w.text) ? 'bad' : /watch/i.test(w.type + w.text) ? 'warn' : 'info'}" style="margin:8px 0 0">⚠️ <b>${esc(w.text)}</b> for ${esc(d.place)} · <a href="${esc(w.url || d.url)}" target="_blank" rel="noopener">read it</a></div>`).join('') : ''}
    ${d ? `<div class="wxstrip">${d.days.map(dayTile).join('')}</div>${det ? `<div class="wxdet">${det.d ? `<p><b>${esc(det.d.name)}:</b> ${esc(det.d.text)}</p>` : ''}${det.n ? `<p><b>${esc(det.n.name)}:</b> ${esc(det.n.text)}</p>` : ''}</div>` : '<p class="small muted" style="margin:6px 0 0">Tap a day for the full forecast.</p>'}`
      : `<p class="small muted" style="margin:8px 0 0">${F.err ? 'Couldn’t reach Environment Canada right now. It will try again shortly.' : 'Loading the forecast…'}</p>`}</div>`;
}
// Fill or refresh the card in place (no full redraw).
export function wireForecast(root) {
  const el = $('#mdWx', root); if (!el) return;
  const redo = () => { const n = $('#mdWx', root); if (n) { n.outerHTML = forecastHTML(); wireForecast(root); } };
  const s = $('#wxCity', el); if (s) s.onchange = () => { F.city = s.value; F.open = null; lsSet('wx-city', F.city); redo(); load(F.city).then(did => did && redo()); };
  $$('[data-wxd]', el).forEach(b => b.onclick = () => { const i = +b.dataset.wxd; F.open = F.open === i ? null : i; redo(); });
  if (!F.data[F.city] || Date.now() - F.at[F.city] >= 30 * 60e3) load(F.city).then(did => did && redo());
}
