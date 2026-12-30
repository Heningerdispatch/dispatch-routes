// Shared helpers for the crew app and the office pages.
export const YARD = { name: 'Heninger Yard 1', short: 'Yard', address: '4605 1st Street SE, Calgary', lat: 51.01185, lon: -114.06036, q: '4605%201%20St%20SE%2C%20Calgary%2C%20AB' };
// Sanding trucks load at the City of Calgary Manchester yard (about 3–4 lots per load). Pin is approximate; directions use the address.
export const SAND_YARD = { name: 'Manchester sand yard (City of Calgary)', short: 'Sand yard', address: '651 25 Ave SE, Calgary', lat: 51.0318, lon: -114.0486, q: '651%2025%20Ave%20SE%2C%20Calgary%2C%20AB' };
// Where a route starts: its own setting, else sanding routes start at the sand yard and the rest at Yard 1.
export const baseOf = r => r && (r.base === 'sand' || (!r.base && r.plan === 'sanding')) ? SAND_YARD : YARD;
export const perLoadOf = r => r && baseOf(r) === SAND_YARD ? (+r.perLoad || 4) : 0;
export const PLANS = {
  plow: { label: 'Full plow routes', short: 'Plow' },
  drivelanes: { label: 'Plow Drive Lanes Only', short: 'Drive lanes' },
  sidewalk: { label: 'Sidewalk crews', short: 'Sidewalks' },
  day: { label: 'Day crew', short: 'Day crew' },
  sanding: { label: 'Sanding', short: 'Sanding' },
  quick: { label: 'Quick jobs', short: 'Quick job' },
  checks: { label: 'Site checks', short: 'Site check' },
  heavy: { label: 'Heavy Snow Site Checks', short: 'Heavy snow check' }
};
// Same service done twice: what kind of work a route does (plow / sidewalk / sanding). A site already done on another route
// within DUP_H hours by work that covers everything this route does (plow covers plow; a day crew covers all three) is flagged.
// Site checks and touch-ups never count: they go back on purpose.
export const DUP_H = 12;
export const svcKinds = r => { if (!r) return []; if (r.plan === 'quick') { const k = (r.svcs && r.svcs.length ? r.svcs : r.svc ? [r.svc] : []).map(x => x === 'melt' ? 'sidewalk' : x); return [...new Set(k.filter(x => ['plow', 'sidewalk', 'sanding'].includes(x)))]; }
  return ({ plow: ['plow'], drivelanes: ['plow'], sidewalk: ['sidewalk'], sanding: ['sanding'], day: ['plow', 'sidewalk'] })[r.plan] || []; };
export const covers = (had, need) => need.length > 0 && need.every(k => had.includes(k));
// The visit (if any) that already did this site for this route's kind of work: done on another route, within DUP_H hours before `atMs` (or since).
export function doneElsewhere(siteId, r, atMs, pool, routeOf) {
  const need = svcKinds(r); if (!need.length || !pool) return null;
  const from = atMs - DUP_H * 36e5;
  return pool.filter(v => v.siteId === siteId && v.status === 'done' && v.routeId && v.routeId !== r.id && (v.endMs || v.startMs) >= from && covers(svcKinds(routeOf(v.routeId)), need))
    .sort((a, b) => (b.endMs || 0) - (a.endMs || 0))[0] || null;
}
export const CREW_DOMAIN = 'crew.dispatch-routes-a9a58.firebaseapp.com';
export const crewEmail = (personId, gen) => `${personId}.${gen || 1}@${CREW_DOMAIN}`;
/* PINs set from v2 on can be 4 digits; Firebase needs 6+ characters, so the stored password wraps the PIN. */
export const pinPassword = (pin, v) => v === 2 ? `dr-${pin}-pin` : pin;

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const slug = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'x';
/* ---------- Alberta Time everywhere ----------
   Alberta stopped changing clocks on Nov 1, 2026: Alberta Time is UTC-6 all year. Phones that haven't had the update still think
   Calgary is UTC-7 in winter and show every time an hour early. So every date and time the apps show is fixed at UTC-6, using
   Saskatchewan's zone (UTC-6 all year, known to every phone), whatever the phone or computer is set to. */
export const TZ = 'America/Regina';
// The calendar day (YYYY-MM-DD) of a moment in Alberta Time: used for timesheet days, so a late-night punch lands on the right day.
const YMDF = (() => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }); } catch (e) { return null; } })();
export const abDay = ms => { const d = new Date(ms); if (YMDF) return YMDF.format(d); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
if (typeof Date !== 'undefined' && !Date.prototype.__hlTZ) {
  Date.prototype.__hlTZ = true;
  for (const f of ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString']) { const orig = Date.prototype[f];
    Date.prototype[f] = function (loc, opt) { return orig.call(this, loc, opt && opt.timeZone ? opt : { ...(opt || {}), timeZone: TZ }); }; }
}
const T12F = (() => { try { return new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true }); } catch (e) { return null; } })();
export function t12(ms) { if (!ms) return ''; if (T12F) return T12F.format(new Date(ms)).replace(/\u202f|\s/g, ' '); const d = new Date(ms); let h = d.getHours(); const m = d.getMinutes(), ap = h < 12 ? 'AM' : 'PM'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${ap}`; }
export const day = ms => ms ? new Date(ms).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : '';
export const dayTime = ms => ms ? `${day(ms)} ${t12(ms)}` : '';
// Paused visits (crew left to do another site and came back): time on site leaves out the pauses.
export const pausedMs = v => (v && v.pauses || []).reduce((a, p) => a + Math.max(0, (p.e || (v.endMs || Date.now())) - (p.s || 0)), 0);
export const onMs = v => Math.max(0, ((v && v.endMs) || Date.now()) - ((v && v.startMs) || 0) - pausedMs(v));
export const pauseTxt = v => (v && v.pauses || []).filter(p => p.s).map(p => `${new Date(p.s).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}–${p.e ? new Date(p.e).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '…'}`).join(', ');
export function dur(ms) { if (ms == null || ms < 0) return ''; const m = Math.round(ms / 60000); if (m < 60) return `${m} min`; const h = Math.floor(m / 60); return `${h} h ${String(m % 60).padStart(2, '0')} min`; }
export const hrs = (lo, hi) => lo == null ? '' : (hi != null && hi !== lo ? `${lo}–${hi} hrs` : `${lo} hr${lo === 1 ? '' : 's'}`);
export const randPin = () => String(Math.floor(Math.random() * 1e6)).padStart(6, '0');

/* "6115 & 6143 4 St SE" -> two addresses; ranges like "324 – 328 39th Ave" stay one building. */
export function addrList(addresses) {
  const out = [];
  for (const a of addresses || []) {
    const m = String(a).match(/^\s*(\d+)\s*&\s*(\d+)\s+(.+)$/);
    if (m) out.push(`${m[1]} ${m[3]}`, `${m[2]} ${m[3]}`); else if (String(a).trim()) out.push(String(a).trim());
  }
  return out;
}
export const siteQ = s => s.q || ((s.lat != null && s.lon != null) ? `${s.lat},${s.lon}` : encodeURIComponent((addrList(s.addresses)[0] || s.name) + ', AB'));
export const mapLink = s => `https://www.google.com/maps/search/?api=1&query=${siteQ(s)}`;
// Driving directions from wherever the phone is right now (Google Maps uses the phone's location as the start).
export const driveLink = s => `https://www.google.com/maps/dir/?api=1&destination=${siteQ(s)}&travelmode=driving`;
/* Google Maps directions in legs of up to 10 points: yard -> stops -> (last leg back to yard is left out). */
export function legs(stops, base = YARD) {
  const pts = [base.q, ...stops.map(siteQ)], out = [];
  for (let a = 0; a < pts.length - 1;) { const b = Math.min(a + 9, pts.length - 1); out.push({ from: a, to: b, url: 'https://www.google.com/maps/dir/' + pts.slice(a, b + 1).join('/') }); a = b; }
  return out;
}
/* Read a Google Maps link or "lat, lon" text and return coordinates, or null. Short maps.app.goo.gl links can't be read here. */
// Reads a map pin from almost anything Google Maps gives you: a long link (…@51.04,-114.07…, …!3d…!4d…, ?q=…, /search/…, /place/…),
// "lat, lon" or "lat lon", or degrees/minutes/seconds (51°02'40.9"N 114°04'18.8"W). Alberta only, so a missing minus on the longitude is fixed.
export function parseLatLon(text) {
  let s = String(text || '').trim();
  try { s = decodeURIComponent(s.replace(/\+/g, ' ')); } catch (e) {}
  const ok = (lat, lon) => { lat = +lat; lon = +lon; if (lon > 100 && lon < 125) lon = -lon; return (lat > 40 && lat < 60 && lon < -100 && lon > -125) ? { lat: +lat.toFixed(6), lon: +lon.toFixed(6) } : null; };
  // degrees, minutes, seconds
  const dms = s.match(/(\d{2})°\s*(\d{1,2})['′]\s*([\d.]+)?["″]?\s*([NS])[\s,]+(\d{2,3})°\s*(\d{1,2})['′]\s*([\d.]+)?["″]?\s*([EW])/i);
  if (dms) { const v = (d, m, x, h) => (+d + +m / 60 + (+x || 0) / 3600) * (/[SW]/i.test(h) ? -1 : 1); return ok(v(dms[1], dms[2], dms[3], dms[4]), v(dms[5], dms[6], dms[7], dms[8])); }
  const pats = [/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, /@(-?\d+\.\d+),\s*(-?\d+\.\d+)/, /[?&](?:query|q|ll|center|destination|daddr)=(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/,
    /\/(?:search|place|dir)\/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/, /^\s*(-?\d{2}\.\d+)\s*[,;\s]\s*(-?\d{2,3}\.\d+)\s*$/];
  for (const re of pats) { const m = s.match(re); if (m) { const r = ok(m[1], m[2]); if (r) return r; } }
  // last try: the first pair of decimal numbers that looks like a spot in Alberta
  const nums = s.match(/-?\d{2,3}\.\d{3,}/g) || [];
  for (let i = 0; i < nums.length - 1; i++) { const r = ok(nums[i], nums[i + 1]); if (r) return r; }
  return null;
}

/* Weather stamp from Environment Canada (free, open data): current conditions at the nearest reporting city
   (Calgary, Cochrane, Strathmore, Airdrie…). Never blocks the crew: resolves an object or null within ~7 s. */
const WX_URL = 'https://api.weather.gc.ca/collections/citypageweather-realtime/items';
let wxCache = null;   // { at, lat, lon, wx } – one lookup covers about 10 minutes nearby
const wxVal = x => { for (let i = 0; i < 4 && x && typeof x === 'object'; i++) x = 'value' in x ? x.value : 'en' in x ? x.en : x; return x == null || typeof x === 'object' || x === '' ? null : x; };
const wxNum = x => { const v = wxVal(x); return v == null || isNaN(+v) ? null : +v; };
export async function getWeather(lat, lon) {
  if (lat == null || lon == null || !navigator.onLine) return null;
  if (wxCache && Date.now() - wxCache.at < 10 * 60e3 && Math.abs(wxCache.lat - lat) < 0.1 && Math.abs(wxCache.lon - lon) < 0.1) return wxCache.wx;
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 7000);
  try {
    const bbox = [lon - 0.8, lat - 0.5, lon + 0.8, lat + 0.5].map(n => n.toFixed(3)).join(',');
    const res = await fetch(`${WX_URL}?f=json&lang=en&limit=20&bbox=${bbox}`, { signal: ctl.signal });
    if (!res.ok) return null;
    const feats = ((await res.json()).features || []).filter(f => f.properties && f.properties.currentConditions && wxNum(f.properties.currentConditions.temperature) != null);
    if (!feats.length) return null;
    const dist = f => { const c = (f.geometry || {}).coordinates || [999, 999]; return (c[0] - lon) ** 2 + (c[1] - lat) ** 2; };
    const f = feats.sort((a, b) => dist(a) - dist(b))[0], p = f.properties, cc = p.currentConditions, w = cc.wind || {};
    const wx = {
      t: wxNum(cc.temperature), cond: wxVal(cc.condition) || '', chill: wxNum(cc.windChill), hum: wxNum(cc.relativeHumidity),
      wind: wxNum(w.speed), gust: wxNum(w.gust), dir: wxVal(w.direction) || '',
      place: wxVal(p.name) || '', obs: wxVal(cc.timestamp) || '', src: 'Environment Canada'
    };
    Object.keys(wx).forEach(k => { if (wx[k] == null || wx[k] === '') delete wx[k]; });
    wxCache = { at: Date.now(), lat, lon, wx };
    return wx;
  } catch (e) { return null; } finally { clearTimeout(t); }
}
/* "-8°C · Light Snow · wind chill -15 · wind NW 20 km/h (gusts 35)". short: just temperature and condition. */
/* Weather for a past date and time, from Environment Canada's historical hourly climate data (the National Climate Archive),
   at the nearest station with hourly records. Resolves { wx } or { why } (why: a plain sentence when nothing is posted yet). */
const GEO = 'https://api.weather.gc.ca/collections/';
const DIRS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
export async function getPastWeather(lat, lon, ms) {
  if (lat == null || lon == null) { lat = YARD.lat; lon = YARD.lon; }
  if (!navigator.onLine) return { why: 'No internet connection.' };
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000), get = async u => { const r = await fetch(u, { signal: ctl.signal }); if (!r.ok) throw new Error('Environment Canada didn’t answer (' + r.status + ')'); return r.json(); };
  try {
    const bbox = [lon - 0.7, lat - 0.45, lon + 0.7, lat + 0.45].map(n => n.toFixed(3)).join(',');
    const st = ((await get(`${GEO}climate-stations/items?f=json&lang=en&limit=60&HAS_HOURLY_DATA=Y&bbox=${bbox}`)).features || [])
      .filter(f => f.properties && f.properties.CLIMATE_IDENTIFIER && (!f.properties.HLY_FIRST_DATE || new Date(String(f.properties.HLY_FIRST_DATE).replace(' ', 'T')).getTime() <= ms))
      .map(f => { const c = (f.geometry || {}).coordinates || [999, 999]; return { id: f.properties.CLIMATE_IDENTIFIER, name: f.properties.STATION_NAME, last: f.properties.HLY_LAST_DATE, d: (c[0] - lon) ** 2 + (c[1] - lat) ** 2 }; })
      .sort((a, b) => a.d - b.d);
    if (!st.length) st.push({ id: '3031093', name: 'CALGARY INTL A' });
    const d = new Date(ms), days = [d]; const h = d.getUTCHours(); if (h < 2) days.push(new Date(ms - 864e5)); if (h > 21) days.push(new Date(ms + 864e5));
    for (const s of st.slice(0, 3)) {
      let rows = [];
      for (const x of days) rows = rows.concat(((await get(`${GEO}climate-hourly/items?f=json&lang=en&limit=30&CLIMATE_IDENTIFIER=${encodeURIComponent(s.id)}&UTC_YEAR=${x.getUTCFullYear()}&UTC_MONTH=${x.getUTCMonth() + 1}&UTC_DAY=${x.getUTCDate()}`)).features || []).map(f => f.properties));
      rows = rows.filter(r => r && r.UTC_DATE && r.TEMP != null).map(r => ({ r, dt: Math.abs(new Date(String(r.UTC_DATE).replace(' ', 'T').replace(/Z?$/, 'Z')).getTime() - ms) })).sort((a, b) => a.dt - b.dt);
      if (!rows.length || rows[0].dt > 90 * 60e3) continue;
      const r = rows[0].r, place = String(s.name || r.STATION_NAME || '').toLowerCase().replace(/\b\w/g, c => c.toUpperCase()).replace(/\bIntl\b/, 'Int’l').replace(/\bA\b$/, '').trim();
      const wx = { t: +r.TEMP, cond: r.WEATHER_ENG_DESC && !/^NA$/i.test(r.WEATHER_ENG_DESC) ? String(r.WEATHER_ENG_DESC) : '', chill: r.WINDCHILL != null ? +r.WINDCHILL : null, hum: r.RELATIVE_HUMIDITY != null ? +r.RELATIVE_HUMIDITY : null,
        wind: r.WIND_SPEED != null ? +r.WIND_SPEED : null, dir: r.WIND_DIRECTION != null && +r.WIND_SPEED ? DIRS[Math.round((+r.WIND_DIRECTION * 10) / 22.5) % 16] : '', precip: r.PRECIP_AMOUNT != null ? +r.PRECIP_AMOUNT : null,
        place, obs: String(r.LOCAL_DATE || r.UTC_DATE), src: 'Environment Canada (historical)' };
      Object.keys(wx).forEach(k => { if (wx[k] == null || wx[k] === '') delete wx[k]; });
      return { wx };
    }
    return { why: Date.now() - ms < 3 * 864e5 ? 'Environment Canada hasn’t posted that hour yet (it can take a day or two). Try again later.' : 'No Environment Canada record near that site for that hour.' };
  } catch (e) { return { why: e.name === 'AbortError' ? 'Environment Canada took too long to answer.' : (e.message || 'Couldn’t reach Environment Canada.') }; } finally { clearTimeout(timer); }
}
export function wxText(w, short) {
  if (!w || w.t == null) return '';
  const parts = [`${Math.round(w.t)}°C`]; if (w.cond) parts.push(w.cond);
  if (short) return parts.join(' ');
  if (w.chill != null) parts.push(`wind chill ${Math.round(w.chill)}`);
  if (w.wind != null) parts.push(`wind ${w.dir ? w.dir + ' ' : ''}${w.wind} km/h${w.gust ? ` (gusts ${w.gust})` : ''}`);
  if (w.hum != null) parts.push(`humidity ${w.hum}%`);
  return parts.join(' · ');
}

/* GPS: never blocks the crew. Resolves {lat, lon, acc} or null within ~8 s. */
export function getGeo() {
  return new Promise(res => {
    if (!navigator.geolocation) return res(null);
    let done = false; const fin = v => { if (!done) { done = true; res(v); } };
    setTimeout(() => fin(null), 9000);
    try {
      navigator.geolocation.getCurrentPosition(p => fin({ lat: +p.coords.latitude.toFixed(6), lon: +p.coords.longitude.toFixed(6), acc: Math.round(p.coords.accuracy) }),
        () => fin(null), { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 });
    } catch (e) { fin(null); }
  });
}
export const geoLink = g => g ? `https://www.google.com/maps/search/?api=1&query=${g.lat},${g.lon}` : '';
export function metres(a, b) {   // straight-line distance between two {lat, lon}
  if (!a || !b || a.lat == null || b.lat == null) return null;
  const R = 6371000, r = x => x * Math.PI / 180, dLa = r(b.lat - a.lat), dLo = r(b.lon - a.lon);
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLo / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

/* Two-tap button: first tap arms it (shows `armed` text), second tap within 4 s runs `action`. */
export function twoTap(btn, armed, action) {
  btn.addEventListener('click', e => {
    e.stopPropagation();
    if (btn.disabled) return;
    if (!btn.classList.contains('arm')) {
      const was = btn.innerHTML; btn.classList.add('arm'); btn.textContent = armed;
      clearTimeout(btn._t); btn._t = setTimeout(() => { if (btn.isConnected) { btn.classList.remove('arm'); btn.innerHTML = was; } }, 4000);
      return;
    }
    clearTimeout(btn._t); btn.classList.remove('arm'); action();
  });
}

let toastT;
export function toast(msg, kind) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  // A message shown while a pop-up is open has to sit inside it, or the pop-up hides it (that's how a crew's "Send" could look like it did nothing).
  { const host = [...document.querySelectorAll('dialog[open]')].pop() || document.body; if (t.parentNode !== host) host.appendChild(t); }
  t.textContent = msg; t.className = 'show' + (kind ? ' ' + kind : '');
  clearTimeout(toastT); toastT = setTimeout(() => { t.className = ''; }, 3500);
}
export const errText = e => {
  const c = (e && (e.code || e.message)) || '';
  if (/invalid-credential|wrong-password|user-not-found|invalid-email|invalid-login/.test(c)) return 'That name and PIN don’t match. Try again.';
  if (/too-many-requests/.test(c)) return 'Too many tries. Wait a few minutes and try again.';
  if (/network/.test(c)) return 'No connection. Sign-in needs signal the first time.';
  if (/permission-denied/.test(c)) return 'Not allowed. Ask the office to check your login.';
  if (/email-already-in-use/.test(c)) return 'That login already exists.';
  if (/weak-password/.test(c)) return 'Password must be at least 6 characters.';
  return 'Something went wrong (' + c + ').';
};
// The test copy shares the browser with the real app, so it keeps its phone settings under its own names.
const LSP = typeof window !== 'undefined' && window.__TEST_COPY ? 'test:' : '';
export const lsGet = (k, d) => { try { const v = localStorage.getItem(LSP + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
export const lsSet = (k, v) => { try { localStorage.setItem(LSP + k, JSON.stringify(v)); } catch (e) {} };

/* Visits for one event -> per route/site summary. */
export function visitIndex(visits) {
  const by = {};
  for (const v of visits) {
    if (v.status === 'cancelled') continue;
    const k = v.routeId + '|' + v.siteId; (by[k] = by[k] || []).push(v);
  }
  for (const k in by) by[k].sort((a, b) => (a.startMs || 0) - (b.startMs || 0));
  return by;
}
// Header (both apps): logo, "Heninger Landscaping", the person's name with initials, and an Office | Crew switch for people who use both.
// The side you're on is lit; office is navy, crew is deep green.
export function appLook(kind) {
  document.body.classList.add('app-' + kind); refreshBtn(); themeBtn();
  const h1 = document.querySelector('header.top h1'); if (h1) { h1.textContent = 'Heninger Landscaping'; h1.classList.add('hdwm'); }
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = kind === 'office' ? '#17324f' : '#1f3d2b';
  const ac = document.getElementById('acctBtn'); if (ac && window.matchMedia('(max-width: 600px)').matches) { ac.setAttribute('aria-label', 'Account'); ac.title = 'Account'; ac.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>'; }
}
// 🌙 in the header: Auto (follows the phone) → Night → Day. Remembered on this device, for both apps.
const THEMES = [['', '🌓', 'Auto: follows your phone'], ['dark', '🌙', 'Night mode'], ['light', '☀️', 'Day mode']];
export function setTheme(t) { const el = document.documentElement; if (t) el.dataset.theme = t; else delete el.dataset.theme; try { t ? localStorage.setItem('hl-theme', t) : localStorage.removeItem('hl-theme'); } catch (e) {} }
const curTheme = () => document.documentElement.dataset.theme || '';
function themeBtn() {
  const row = document.querySelector('header.top .row'); if (!row || document.getElementById('thBtn')) return;
  const b = document.createElement('button'); b.type = 'button'; b.id = 'thBtn';
  const paint = () => { const t = THEMES.find(x => x[0] === curTheme()) || THEMES[0]; b.textContent = t[1]; b.title = t[2] + ' (tap to change)'; b.setAttribute('aria-label', t[2] + '. Tap to change.'); };
  b.onclick = () => { const i = THEMES.findIndex(x => x[0] === curTheme()), n = THEMES[(i + 1) % THEMES.length]; setTheme(n[0]); paint(); toast(n[2]); };
  paint(); const anchor = document.getElementById('rfBtn') || document.getElementById('acctBtn'); anchor ? row.insertBefore(b, anchor) : row.appendChild(b);
}
// ⟳ in the header: gets the newest version of the app and fresh data (same as closing and reopening the app).
function refreshBtn() {
  const row = document.querySelector('header.top .row'); if (!row || document.getElementById('rfBtn')) return;
  const b = document.createElement('button'); b.type = 'button'; b.id = 'rfBtn'; b.title = 'Refresh: get the newest version'; b.setAttribute('aria-label', 'Refresh the app');
  b.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>';
  const anchor = document.getElementById('acctBtn'); anchor ? row.insertBefore(b, anchor) : row.appendChild(b);
  let armed = 0;
  b.onclick = async () => {
    const busy = !!document.querySelector('dialog[open], .remov') || !!(document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName) && document.activeElement.value);
    if (busy && Date.now() - armed > 4000) { armed = Date.now(); toast('You have something open. Tap ⟳ again to refresh anyway (unsaved typing is lost).'); return; }
    if (!navigator.onLine) return toast('No internet right now. Refresh when you have signal.', 'bad');
    b.classList.add('spin'); toast('Getting the newest version…');
    try { const r = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (r) { await r.update(); const w = r.installing || r.waiting; if (w) await new Promise(res => { const t = setTimeout(res, 6000); w.addEventListener('statechange', () => { if (w.state === 'activated') { clearTimeout(t); res(); } }); }); } } catch (e) {}
    location.reload();
  };
}
// The Office | Crew switch, put in place of the old single button (keeps its id so showing / hiding it works the same).
export function appSwitch(el, kind) {
  if (!el || el.classList.contains('hdseg')) return el;
  const d = document.createElement('div'); d.id = el.id; d.className = 'hdseg'; d.hidden = el.hidden; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Switch app');
  d.innerHTML = kind === 'office' ? '<span class="on" aria-current="page">Office</span><a href="index.html">Crew</a>' : '<a href="admin.html">Office</a><span class="on" aria-current="page">Crew</span>';
  d.querySelectorAll('a').forEach(a => a.addEventListener('click', () => { try { if (/index\.html/.test(a.getAttribute('href'))) sessionStorage.setItem('hl-crew', '1'); else sessionStorage.removeItem('hl-crew'); } catch (e) {} }));
  el.replaceWith(d); return d;
}
// Name with an initials circle (initials only on phones).
export function whoHTML(name) { const n = String(name || '').trim(); if (!n) return ''; const ini = n.split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();
  return `<span class="hdav">${esc(ini)}</span><span class="hdnm">${esc(n)}</span>`; }
export function registerSW() {
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
  keepFresh();
}
// Phones keep the app open in the background for days, and the live connection can quietly stop. Coming back after 5 minutes away,
// the app reloads itself (newest version, fresh data), unless someone is in the middle of a form or dialog. A new version also loads itself when idle.
let freshOn = false;
export function keepFresh() {
  if (freshOn) return; freshOn = true;
  const busy = () => !!document.querySelector('dialog[open], .pdfv, .remov, .applock, .docov') || !!(document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && document.activeElement.value);
  let hidAt = 0, want = false;
  const reload = () => { if (busy()) { want = true; return; } location.reload(); };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hidAt = Date.now(); return; }
    if (want || (hidAt && Date.now() - hidAt > 5 * 60e3)) return reload();
    if (navigator.serviceWorker) navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {});
  });
  if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => reload());
  setInterval(() => { if (want && !document.hidden && !busy()) location.reload(); }, 15e3);
}

/* ---------- Route map (Leaflet + OpenStreetMap, loaded only when someone opens a map) ---------- */
const LEAFLET = 'https://unpkg.com/leaflet@1.9.4/dist/';
let leafletP = null;
export function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (!leafletP) leafletP = new Promise((ok, bad) => {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = LEAFLET + 'leaflet.css'; document.head.appendChild(l);
    const s = document.createElement('script'); s.src = LEAFLET + 'leaflet.js';
    s.onload = () => ok(window.L); s.onerror = () => { leafletP = null; bad(new Error('no map')); };
    document.head.appendChild(s);
  });
  return leafletP;
}
const mapViews = {};   // keeps each map's zoom when the screen redraws
// stops: [{ n, site, state: 'done' | 'onsite' | 'next' | '' }]. Draws numbered pins in route order, from the yard and back.
export async function drawRouteMap(el, stops, { key, color = '#1d5fa8', base = YARD } = {}) {
  if (!el) return null;
  let L;
  try { L = await loadLeaflet(); } catch (e) { el.innerHTML = '<p class="small muted" style="padding:12px">The map needs signal to load. Use the Directions buttons instead.</p>'; return null; }
  if (!el.isConnected || el._map) return el._map || null;
  const map = L.map(el, { scrollWheelZoom: false });
  el._map = map;
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
  const pts = stops.filter(s => s.site && s.site.lat != null && s.site.lon != null);
  const yard = [base.lat, base.lon], line = [yard, ...pts.map(s => [s.site.lat, s.site.lon]), yard];
  L.polyline(line, { color, weight: 3, opacity: 0.75, dashArray: '6 6' }).addTo(map);
  const pin = (label, bg, ring) => L.divIcon({ className: 'rpin', html: `<span style="background:${bg}${ring ? ';box-shadow:0 0 0 4px ' + ring : ''}">${label}</span>`, iconSize: [28, 28], iconAnchor: [14, 14], popupAnchor: [0, -12] });
  L.marker(yard, { icon: pin(base === YARD ? 'Y' : 'S', '#1f2a36') }).addTo(map).bindPopup(`<b>${esc(base.name)}</b><br>${esc(base.address)}`);
  pts.forEach(s => {
    const bg = s.state === 'done' ? '#1e7b45' : s.state === 'onsite' ? '#1d5fa8' : s.state === 'wait' ? '#8a96a3' : color;
    L.marker([s.site.lat, s.site.lon], { icon: pin(s.state === 'done' ? '✓' : s.n, bg, s.state === 'next' ? '#f5b301' : ''), zIndexOffset: s.state === 'next' || s.state === 'onsite' ? 1000 : 0 })
      .addTo(map).bindPopup(`<b>${s.n}. ${esc(s.site.name)}</b>${s.site.owner ? '<br>' + esc(s.site.owner) : ''}<br>${addrList(s.site.addresses).map(esc).join('<br>')}<br><a href="${esc(mapLink(s.site))}" target="_blank" rel="noopener">Open in Maps ↗</a>`);
  });
  const v = key && mapViews[key];
  if (v) map.setView(v.c, v.z); else map.fitBounds(L.latLngBounds(line), { padding: [24, 24] });
  if (key) map.on('moveend', () => { mapViews[key] = { c: map.getCenter(), z: map.getZoom() }; });
  setTimeout(() => map.invalidateSize(), 50);
  return map;
}

/* ---------- Tonight's version of a route (dispatch changes for one event) ----------
   ev.mods[routeId] = { add: [{ siteId, lo, hi, pos, from?, by, at }], skip: { siteId: { why, to?, toEv?, by, at } } }
   Sites added for this event go in at the stop number picked; skipped and moved-away sites keep their place but get no number. */
/* Contract dates on a site (startsOn / endsOn, local midnight). Before the start or after the end the site stays on its routes
   in the office, but drops off for crews and from snow events. */
export const siteInEffect = (site, t = Date.now()) => !!site && (!site.startsOn || t >= site.startsOn) && (!site.endsOn || t < site.endsOn + 864e5);
export const contractTag = (site, t = Date.now()) => !site ? '' : site.startsOn && t < site.startsOn ? 'Starts ' + day(site.startsOn) : site.endsOn && t >= site.endsOn + 864e5 ? 'Ended ' + day(site.endsOn) : '';
// Priority site for this event: the office can pick tonight's priority sites (ev.prioSet) when starting or while it runs; otherwise the site's ⭐.
export const isPriSite = (ev, siteId, site) => ev && ev.prioSet ? ev.prioSet.includes(siteId) : !!(site && site.priority);
export function evStops(ev, r, sites) {
  const t = ev && ev.active !== true && ev.startMs ? ev.startMs : Date.now();   // a past event: the dates as they were then
  const m = (ev && r && ev.mods && ev.mods[r.id]) || {}, skip = m.skip || {};
  const list = ((r && r.stops) || []).map(st => ({ ...st }));
  const have = new Set(list.map(x => x.siteId));
  for (const a of m.add || []) {
    // "Do it again" on the same route: the stop moves to the spot picked and counts from now (since), so it's to do again; the earlier visit stays.
    if (have.has(a.siteId)) { if (a.again) { const j = list.findIndex(x => x.siteId === a.siteId); if (j >= 0) { const [st] = list.splice(j, 1); const i = a.pos == null ? list.length : Math.max(0, Math.min(list.length, a.pos)); list.splice(i, 0, { ...st, ...a, added: true, since: a.at }); } } continue; }
    have.add(a.siteId);
    const i = a.pos == null ? list.length : Math.max(0, Math.min(list.length, a.pos));
    list.splice(i, 0, { ...a, added: true });
  }
  // This event's own order (the office re-sequenced the route for tonight only); stops not in it keep their place after the ordered ones.
  if (m.order && m.order.length) { const ix = new Map(m.order.map((id, i) => [id, i])); list.forEach((x, i) => { x._o = ix.has(x.siteId) ? ix.get(x.siteId) : 1e6 + i; }); list.sort((a, b) => a._o - b._o); list.forEach(x => delete x._o); }
  let n = 0;
  // Priority pass: until the office sends out the rest, crews get only the ⭐ priority sites (plus any added tonight), in the route's own order.
  const pri = !!(ev && ev.prio && !ev.prioAll);
  return list.map(st => ({ ...st, site: sites[st.siteId], skip: skip[st.siteId] || null })).filter(s => s.site && (s.added || siteInEffect(s.site, t)) && (!pri || s.added || isPriSite(ev, s.siteId, s.site))).map(s => ({ ...s, n: s.skip ? null : ++n }));
}
// Machine on a route for this event: the last one the office logged (breakdown swaps), else the route's usual machine.
export const machineOf = (ev, r) => { const l = ev && ev.machines && ev.machines[r.id]; return l && l.length ? l[l.length - 1].m : (r && r.machine) || ''; };

/* ---------- Site map viewer (the property map showing where to plow, do sidewalks and sand) ----------
   Maps live in sitemaps/{siteId} as a picture; a site with one has mapAt set. Full screen, with zoom. */
export const MAP_LEGEND = [['#3cc84a', 'Plow'], ['#e8d630', 'Sidewalks'], ['#c0392b', 'Snow piles']];
export const legendHTML = () => MAP_LEGEND.map(([c, l]) => `<span style="display:inline-flex;align-items:center;gap:5px;margin-right:12px"><i style="width:14px;height:14px;border-radius:3px;background:${c};display:inline-block;border:1px solid rgba(0,0,0,.25)"></i>${l}</span>`).join('');
// A site can have several maps: sitemaps/{siteId}, then {siteId}~2, {siteId}~3 … (site.mapN says how many).
export const mapDocIds = site => Array.from({ length: site.mapN || (site.mapAt ? 1 : 0) }, (_, i) => i ? site.id + '~' + (i + 1) : site.id);
export const loadSiteMaps = (get, site) => Promise.all(mapDocIds(site).map(id => get('sitemaps/' + id)))
  .then(ds => ds.map((d, i) => d && { img: d.img, label: d.label || (site.mapNames || [])[i] || '', note: d.note || '' }).filter(Boolean));
export async function mapViewer(title, load) {
  let ov = document.getElementById('smapView'); if (ov) ov.remove();
  ov = document.createElement('div'); ov.id = 'smapView';
  // Full-screen, padded clear of the notch/status bar so Close is always tappable; browser pinch-zoom is
  // blocked here (touch-action) and handled on the map itself, so the whole screen never blows up.
  ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#111;color:#fff;display:flex;flex-direction:column;touch-action:pan-x pan-y;overscroll-behavior:contain';
  const btn = 'font-size:1.3rem;min-width:48px;min-height:44px;border-radius:10px;border:2px solid #fff;font-weight:800;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.45)';
  const zbtn = btn + ';background:#1d5fa8;color:#fff;font-size:1.6rem;line-height:1';
  ov.innerHTML = `<div style="display:flex;align-items:center;gap:8px;padding:10px 12px;padding-top:max(10px,env(safe-area-inset-top));padding-left:max(12px,env(safe-area-inset-left));padding-right:max(12px,env(safe-area-inset-right));background:#1f2a36">
      <button type="button" data-x aria-label="Back to the route" style="${btn};font-size:1.05rem;padding:0 16px;background:#f5b301;color:#111;border-color:#111">‹ Back</button>
      <b style="flex:1;font-size:1.05rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">🗺 ${esc(title)}</b>
      <button type="button" data-z="-1" aria-label="Zoom out" style="${zbtn}">−</button>
      <button type="button" data-z="1" aria-label="Zoom in" style="${zbtn}">+</button></div>
    <div style="padding:6px 12px;background:#1f2a36;font-size:.9rem;border-top:1px solid #33404d">${legendHTML()}</div>
    <div id="smapBox" style="flex:1;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain"><p style="padding:20px">Loading the map…</p></div>
    <button type="button" data-x style="position:absolute;right:max(14px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));${btn};padding:0 20px;font-size:1.1rem;background:#f5b301;color:#111;border-color:#111;box-shadow:0 3px 12px rgba(0,0,0,.6)">✕ Close map</button>`;
  document.body.appendChild(ov);
  const noGesture = e => e.preventDefault();   // iPhone: stop Safari's own page zoom while the map is open
  document.addEventListener('gesturestart', noGesture);
  const onKey = e => { if (e.key === 'Escape') shut(); };
  const close = () => { ov.remove(); window.removeEventListener('popstate', close); document.removeEventListener('gesturestart', noGesture); document.removeEventListener('keydown', onKey); window.removeEventListener('resize', size); };
  const shut = () => { if (history.state && history.state.smap) history.back(); else close(); };
  ov.querySelectorAll('[data-x]').forEach(b => b.onclick = shut);
  document.addEventListener('keydown', onKey);
  history.pushState({ smap: true }, ''); window.addEventListener('popstate', close);   // phone back button closes the map
  const box = ov.querySelector('#smapBox');
  let z = 1, cur = 0, list = [];
  // z = 1 fits the whole map on screen; zooming makes it larger than the screen and scrollable
  const size = () => {
    const img = box.querySelector('img'); if (!img || !img.naturalWidth) return;
    const fit = Math.min(box.clientWidth / img.naturalWidth, box.clientHeight / img.naturalHeight);
    img.style.width = Math.round(img.naturalWidth * fit * z) + 'px'; img.style.height = 'auto';
    img.style.margin = z === 1 ? '0 auto' : '0';
  };
  const zoomTo = (nz, cx, cy) => {   // keep the point under the finger/centre in place
    nz = Math.max(1, Math.min(5, nz)); if (nz === z) return;
    cx = cx ?? box.clientWidth / 2; cy = cy ?? box.clientHeight / 2;
    const fx = (box.scrollLeft + cx) / Math.max(1, box.scrollWidth), fy = (box.scrollTop + cy) / Math.max(1, box.scrollHeight);
    z = nz; size();
    box.scrollLeft = fx * box.scrollWidth - cx; box.scrollTop = fy * box.scrollHeight - cy;
  };
  ov.querySelectorAll('[data-z]').forEach(b => b.onclick = () => zoomTo(z * (+b.dataset.z > 0 ? 1.5 : 1 / 1.5)));
  // Two-finger pinch zooms just the map
  let pinch = null;
  const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  box.addEventListener('touchstart', e => { if (e.touches.length === 2) { const r = box.getBoundingClientRect(); pinch = { d: dist(e.touches), z, cx: (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, cy: (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top }; } }, { passive: true });
  box.addEventListener('touchmove', e => { if (pinch && e.touches.length === 2) { e.preventDefault(); zoomTo(pinch.z * dist(e.touches) / pinch.d, pinch.cx, pinch.cy); } }, { passive: false });
  box.addEventListener('touchend', e => { if (e.touches.length < 2) pinch = null; });
  let lastTap = 0;   // double-tap: zoom in, or back to fit
  box.addEventListener('click', e => { const now = Date.now(); if (now - lastTap < 300) { const r = box.getBoundingClientRect(); z > 1 ? (z = 1, size()) : zoomTo(2.5, e.clientX - r.left, e.clientY - r.top); lastTap = 0; } else lastTap = now; });
  window.addEventListener('resize', size);
  const show = i => {
    cur = i; z = 1;
    box.innerHTML = `<img src="${list[i].img}" alt="Site map" style="display:block;max-width:none;user-select:none;-webkit-user-select:none">`;
    const img = box.querySelector('img'); img.onload = size; if (img.complete) size();
    ov.querySelectorAll('[data-mt]').forEach(b => { const on = +b.dataset.mt === i; b.style.background = on ? '#f5b301' : '#e9edf1'; b.style.color = '#111'; });
    // the office's note for this map (where piles go, what to avoid)
    let nb = ov.querySelector('[data-mnote]'); if (!nb) { nb = document.createElement('div'); nb.setAttribute('data-mnote', ''); nb.style.cssText = 'background:#fff7d6;color:#111;padding:8px 12px;font-size:1rem;line-height:1.35;border-top:1px solid #33404d'; box.before(nb); }
    nb.textContent = list[i].note ? '📝 ' + list[i].note : ''; nb.style.display = list[i].note ? '' : 'none';
  };
  try {
    const got = await load(); list = Array.isArray(got) ? got : got ? [{ img: got, label: '' }] : [];
    if (!ov.isConnected) return;
    if (!list.length) { box.innerHTML = '<p style="padding:20px">No map for this site yet.</p>'; return; }
    if (list.length > 1) {   // tabs for each map, e.g. one per building
      const tabs = document.createElement('div'); tabs.style.cssText = 'display:flex;gap:6px;padding:8px 12px;background:#1f2a36;overflow-x:auto;border-top:1px solid #33404d';
      tabs.innerHTML = list.map((m, i) => `<button type="button" data-mt="${i}" style="min-height:38px;padding:0 12px;border-radius:8px;border:0;white-space:nowrap;font-weight:700">${esc(m.label || 'Map ' + (i + 1))}</button>`).join('');
      box.before(tabs);
    }
    ov.querySelectorAll('[data-mt]').forEach(b => b.onclick = () => show(+b.dataset.mt));
    show(0);
  } catch (e) { if (ov.isConnected) box.innerHTML = '<p style="padding:20px;line-height:1.5"><b>Couldn’t load the map: weak or no signal.</b><br>Tap ‹ Back and try again when you have signal. Once a map has opened with signal, it opens without signal after that. The app also fetches the next stops’ maps ahead while you have signal.</p>'; }
}

/* ---------- Site photos ----------
   Two per visit (before / after). Shrunk to a small JPEG on the phone (about 100–250 KB) and stamped with the site and time,
   so they fit in the database without a paid storage plan. */
export const PHOTO_SLOTS = [['before', 'Photo 1'], ['after', 'Photo 2'], ['p3', 'Photo 3'], ['p4', 'Photo 4']];   // four photo spots per site visit (the first two keep their old before/after names)
export const PHOTO_MIN = 2;   // photos needed before a site can be completed (any 2 of the 4 spots)
export async function shrinkPhoto(file, stamp) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('That file isn’t a photo the phone can open.')); i.src = url; });
    let out = '';
    for (const [max, q] of [[1280, 0.62], [1100, 0.52], [900, 0.45], [700, 0.4]]) {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h);
      if (stamp) {
        const fs = Math.max(13, Math.round(Math.min(w, h) / 28)), pad = Math.round(fs * 0.45), bh = fs + pad * 2;
        x.fillStyle = 'rgba(0,0,0,.62)'; x.fillRect(0, h - bh, w, bh);
        x.fillStyle = '#fff'; x.font = `600 ${fs}px system-ui, -apple-system, sans-serif`; x.textBaseline = 'middle';
        x.fillText(stamp, pad, h - bh / 2, w - pad * 2);
      }
      out = c.toDataURL('image/jpeg', q);
      if (out.length < 330000) break;
    }
    return out;
  } finally { URL.revokeObjectURL(url); }
}

/* ---------- FLHA (field level hazard assessment) ----------
   One per site visit. The office edits the lists in the office app (FLHA tab, saved in meta/flha); these are the starting lists.
   A visit's FLHA: { task, alone, ppe: [], muster, erp, rows: [{ h, c, s, l }], same, at, by }. At least 3 hazard rows are required. */
export const FLHA_DEFAULT = {
  tasks: ['Sidewalk Clear', 'Plowing', 'Sanding', 'Ice Melt Only', 'Site Check'],
  taskByPlan: { sidewalk: 'Sidewalk Clear', plow: 'Plowing', drivelanes: 'Plowing', sanding: 'Sanding', day: 'Plowing', checks: 'Site Check', heavy: 'Site Check' },
  taskBySvc: { sidewalk: 'Sidewalk Clear', plow: 'Plowing', sanding: 'Sanding', melt: 'Ice Melt Only', checks: 'Site Check' },
  hazards: ['1. Slip, Trips, & Falls', '2. Extreme Weather', '3. Traffic & Pedestrian Hazards', '4. Pinch Points, Rotating, Flying Debris', '5. Crushing & Entanglement',
    '6. Lifting and Repetitive Motion', '7. Handling Materials - De-Icer', '8. Loading & Unloading Equipment', '9. Working Alone'],
  controls: ['3-Point Contact', 'Barricades, Alarms, & Mirrors', 'Equipment Operating Procedures', 'High Visibility Clothing', 'Personal Protective Equipment',
    'Safe Driving Management', 'Safe Lifting Procedures', 'Situational Awareness', 'Working Alone Procedures'],
  // Which controls go with each hazard: crews see these first after picking the hazard. The office edits them on the FLHA tab.
  hc: {
    '1. Slip, Trips, & Falls': ['3-Point Contact', 'Personal Protective Equipment', 'Situational Awareness'],
    '2. Extreme Weather': ['Personal Protective Equipment', 'Safe Driving Management', 'Situational Awareness', 'Working Alone Procedures'],
    '3. Traffic & Pedestrian Hazards': ['Barricades, Alarms, & Mirrors', 'High Visibility Clothing', 'Safe Driving Management', 'Situational Awareness'],
    '4. Pinch Points, Rotating, Flying Debris': ['Equipment Operating Procedures', 'Personal Protective Equipment', 'Situational Awareness'],
    '5. Crushing & Entanglement': ['Barricades, Alarms, & Mirrors', 'Equipment Operating Procedures', 'Personal Protective Equipment', 'Situational Awareness'],
    '6. Lifting and Repetitive Motion': ['Safe Lifting Procedures', 'Personal Protective Equipment'],
    '7. Handling Materials - De-Icer': ['Personal Protective Equipment', 'Safe Lifting Procedures'],
    '8. Loading & Unloading Equipment': ['3-Point Contact', 'Barricades, Alarms, & Mirrors', 'Equipment Operating Procedures', 'Situational Awareness'],
    '9. Working Alone': ['Working Alone Procedures', 'Situational Awareness']
  },
  // The severity a hazard starts with when a crew picks it (they can change it).
  hs: { '1. Slip, Trips, & Falls': '1 Minor', '2. Extreme Weather': '2 Serious', '3. Traffic & Pedestrian Hazards': '2 Serious', '4. Pinch Points, Rotating, Flying Debris': '2 Serious',
    '5. Crushing & Entanglement': '3 Major', '6. Lifting and Repetitive Motion': '1 Minor', '7. Handling Materials - De-Icer': '1 Minor', '8. Loading & Unloading Equipment': '2 Serious', '9. Working Alone': '1 Minor' },
  // How likely, once that control is in place (used when the office hasn't set a hazard + control pair).
  hl: { '3-Point Contact': 'B Possible', 'Barricades, Alarms, & Mirrors': 'C Remote', 'Equipment Operating Procedures': 'C Remote', 'High Visibility Clothing': 'B Possible',
    'Personal Protective Equipment': 'B Possible', 'Safe Driving Management': 'C Remote', 'Safe Lifting Procedures': 'C Remote', 'Situational Awareness': 'B Possible', 'Working Alone Procedures': 'C Remote' },
  // hr: { hazard: { control: [severity, likelihood] } }: set by the office for each pair.
  hr: {},
  sev: ['1 Minor', '2 Serious', '3 Major'],
  like: ['A Likely', 'B Possible', 'C Remote'],
  ppe: ['Hi-vis vest / jacket', 'Safety boots', 'Gloves', 'Ice cleats', 'Safety glasses', 'Hearing protection'],
  defaults: {
    'Sidewalk Clear': [{ h: '1. Slip, Trips, & Falls', c: '3-Point Contact', s: '1 Minor', l: 'B Possible' }, { h: '4. Pinch Points, Rotating, Flying Debris', c: 'Equipment Operating Procedures', s: '2 Serious', l: 'C Remote' }, { h: '6. Lifting and Repetitive Motion', c: 'Safe Lifting Procedures', s: '1 Minor', l: 'C Remote' }],
    'Plowing': [{ h: '3. Traffic & Pedestrian Hazards', c: 'Situational Awareness', s: '2 Serious', l: 'B Possible' }, { h: '1. Slip, Trips, & Falls', c: '3-Point Contact', s: '1 Minor', l: 'B Possible' }, { h: '2. Extreme Weather', c: 'Safe Driving Management', s: '2 Serious', l: 'C Remote' }],
    'Sanding': [{ h: '7. Handling Materials - De-Icer', c: 'Personal Protective Equipment', s: '1 Minor', l: 'B Possible' }, { h: '8. Loading & Unloading Equipment', c: 'Equipment Operating Procedures', s: '2 Serious', l: 'C Remote' }, { h: '1. Slip, Trips, & Falls', c: '3-Point Contact', s: '1 Minor', l: 'B Possible' }],
    'Ice Melt Only': [{ h: '7. Handling Materials - De-Icer', c: 'Personal Protective Equipment', s: '1 Minor', l: 'B Possible' }, { h: '1. Slip, Trips, & Falls', c: '3-Point Contact', s: '1 Minor', l: 'B Possible' }, { h: '6. Lifting and Repetitive Motion', c: 'Safe Lifting Procedures', s: '1 Minor', l: 'C Remote' }],
    'Site Check': [{ h: '1. Slip, Trips, & Falls', c: '3-Point Contact', s: '1 Minor', l: 'B Possible' }, { h: '3. Traffic & Pedestrian Hazards', c: 'High Visibility Clothing', s: '2 Serious', l: 'C Remote' }, { h: '9. Working Alone', c: 'Working Alone Procedures', s: '1 Minor', l: 'C Remote' }]
  },
  general: { alone: 'No', ppe: ['Hi-vis vest / jacket', 'Safety boots', 'Gloves'], muster: 'Truck', erp: 'Yes' }
};
export const FLHA_MIN = 3;
export const flhaCfg = m => { const c = { ...FLHA_DEFAULT }; if (m) for (const k of Object.keys(FLHA_DEFAULT)) if (m[k] != null) c[k] = m[k]; return c; };
// The controls that go with a hazard (still on the controls list). None set, or a hazard the crew typed: the whole list.
export const flhaControlsFor = (cfg, h) => { const all = cfg.controls || [], m = ((cfg.hc || {})[h] || []).filter(x => all.includes(x)); return m.length ? m : all; };
// No hazard and no control twice on one FLHA. Returns what's repeated, or ''.
export const flhaDup = rows => { const seen = { h: new Set(), c: new Set() };
  for (const r of rows || []) for (const k of ['h', 'c']) { const v = String(r[k] || '').trim().toLowerCase(); if (!v) continue; if (seen[k].has(v)) return k === 'h' ? 'hazard' : 'control'; seen[k].add(v); }
  return ''; };
// Severity and likelihood for a hazard + control: the office's pair, else the hazard's severity and the control's likelihood.
export const flhaRate = (cfg, h, ctl) => { const p = ((cfg.hr || {})[h] || {})[ctl]; return p ? { s: p[0] || '', l: p[1] || '' } : { s: (cfg.hs || {})[h] || '', l: (cfg.hl || {})[ctl] || '' }; };
export const flhaRowOk = r => r && r.h && r.c && r.s && r.l;
// A visit's FLHA can hold several tasks (tasks: [...]); task is them joined, for display. ppeOk: crew confirmed all PPE with one tap.
// signed: ids of crew who signed; the pictures are in sigs/{sigFrom} (sigFrom = the visit where they signed; "no change" reuses it).
export const flhaOk = f => !!f && (f.rows || []).filter(flhaRowOk).length >= FLHA_MIN && !!f.alone && !!f.erp && !!String(f.muster || '').trim() && !!f.task && (f.ppeOk !== false);
// "1. Slip, Trips, & Falls" + "2 Serious" + "C Remote" -> rating "2C Remote"
export const flhaRating = r => !r || !r.s ? '' : `${String(r.s).split(' ')[0]}${String(r.l || '').split(' ')[0]} ${String(r.l || '').split(' ').slice(1).join(' ')}`.trim();
export const flhaTasks = f => f ? (f.tasks && f.tasks.length ? f.tasks : f.task ? [f.task] : []) : [];
export function flhaTask(cfg, r) { return (r && r.plan === 'quick' ? cfg.taskBySvc[r.svc] : cfg.taskByPlan[r && r.plan]) || cfg.tasks[0] || ''; }

/* Quick time entry: adds "−15 / +15 min" buttons and optional one-tap times under a time or date-and-time box. The box still
   takes typing, or the phone's own time spinner. picks: ['06:00', '07:00', ...]. now: show a "Now" button. */
export function timeHelp(input, { picks = [], now = false } = {}) {
  if (!input || input.dataset.th) return; input.dataset.th = '1'; input.step = input.step || '300';
  const dt = input.type === 'datetime-local', pad = n => String(n).padStart(2, '0');
  const read = () => { const v = input.value; if (!v) return null; if (dt) return new Date(v); const [h, m] = v.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); return d; };
  const write = d => { input.value = dt ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}` : `${pad(d.getHours())}:${pad(d.getMinutes())}`; input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); };
  const to12 = v => { const [h, m] = v.split(':').map(Number); return `${(h % 12) || 12}${m ? ':' + pad(m) : ''} ${h < 12 ? 'AM' : 'PM'}`; };
  const bar = document.createElement('div'); bar.className = 'thelp';
  const btn = (label, fn, title) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.textContent = label; if (title) b.title = title; b.onclick = fn; bar.appendChild(b); };
  btn('− 15 min', () => { const d = read() || new Date(); d.setMinutes(d.getMinutes() - 15); write(d); });
  btn('+ 15 min', () => { const d = read() || new Date(); d.setMinutes(d.getMinutes() + 15); write(d); });
  if (now) btn('Now', () => { const d = new Date(); d.setSeconds(0, 0); write(d); });
  picks.forEach(p => btn(to12(p), () => { const d = read() || new Date(); const [h, m] = p.split(':').map(Number); d.setHours(h, m, 0, 0); write(d); }, 'Set to ' + to12(p)));
  input.insertAdjacentElement('afterend', bar);
}

// Records retention (HSE Administration & Continuous Improvement policy). keepUntil(kind, date 'YYYY-MM-DD') gives the earliest date a record may be destroyed;
// retainNote() turns it into the warning shown before deleting. 'life' kinds (maintenance logs) are kept for the life of the unit + 2 years.
export const RETAIN = { incident: [10, 'Incident reports and investigations: 10 years'], drill: [3, 'Emergency drills: 3 years'], site: [3, 'Inspections: 3 years'], preuse: [3, 'Inspections: 3 years'],
  fha: [3, 'Hazard assessments: 3 years'], flha: [3, 'Hazard assessments: 3 years'], meeting: [3, 'Safety meeting / committee minutes: 3 years'], toolbox: [3, 'Safety meeting minutes: 3 years'], visitor: [3, 'Visitor records: 3 years'],
  orient: [2, 'Training records: employment + 2 years', 'emp'], cert: [2, 'Training records and certificates: employment + 2 years', 'emp'], audit: [5, 'Audit reports and action plans: 5 years'], wo: [0, 'Maintenance logs: life of the unit + 2 years', 'life'] };
export function retainNote(kind, date) {
  const r = RETAIN[kind]; if (!r) return '';
  if (r[2] === 'life') return `Records policy: ${r[1]}. Only delete it if it was entered by mistake.`;
  if (r[2] === 'emp') return `Records policy: ${r[1]}. Only delete it if it was entered by mistake.`;
  if (!date) return `Records policy: ${r[1]}.`;
  const d = new Date(String(date).slice(0, 10) + 'T12:00'); d.setFullYear(d.getFullYear() + r[0]); const k = d.toISOString().slice(0, 10);
  return k > new Date().toISOString().slice(0, 10) ? `Records policy: keep until ${d.toLocaleDateString('en-CA', { dateStyle: 'medium' })} (${r[1]}). Only delete it if it was entered by mistake.` : '';
}

// Phone numbers: dashes go in as you type (403-555-1234) in every phone box (type="tel"), in both apps.
export const fmtPhone = v => { const s = String(v || ''), d = s.replace(/\D/g, ''); if (!d || /[a-z]/i.test(s.replace(/ext\.?|x/gi, ''))) return s.trim();
  const one = d.length === 11 && d[0] === '1', n = one ? d.slice(1) : d.slice(0, 10), rest = one ? d.slice(11) : d.slice(10);
  const f = n.length > 6 ? `${n.slice(0, 3)}-${n.slice(3, 6)}-${n.slice(6)}` : n.length > 3 ? `${n.slice(0, 3)}-${n.slice(3)}` : n; return (one ? '1-' : '') + f + (rest ? ' x' + rest : ''); };
if (typeof document !== 'undefined') document.addEventListener('input', e => { const t = e.target; if (!t || t.tagName !== 'INPUT' || t.type !== 'tel' || (e.inputType || '').startsWith('delete')) return;
  const atEnd = t.selectionStart === t.value.length, nv = fmtPhone(t.value); if (nv !== t.value) { t.value = nv; if (atEnd) t.setSelectionRange(nv.length, nv.length); } }, true);

/* ---------- Reports and printouts on a phone ----------
   A new browser window has no way back on a phone (and none at all in the installed app), so on phones a printout opens inside
   the app instead, with ‹ Back, Print and Share PDF (email, text, save to Files). On a computer it still opens in a new tab.
   docWin() is a drop-in for window.open('', '_blank'): write into its document the same way. */
export const phoneDocs = () => { try { return (matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, screen.width) < 1000) || matchMedia('(display-mode: standalone)').matches; } catch (e) { return false; } };
const PDF_LIB = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
const noAutoPrint = h => String(h).replace(/<script>([\s\S]*?)<\/script>/gi, (m, js) => '<script>' + js.replace(/\b(window\.)?print\(\)/g, '0') + '</script>');
// Picture links (receipts, invoices kept as pictures): browsers won't open a picture's data in a new tab on its own,
// so tapping one shows it full size in a page instead (a new tab on a computer, a full-screen view with Share on a phone).
export function openImg(src, title = 'Photo') {
  const w = docWin(title); if (!w) return toast('Allow pop-ups for this page to see the picture', 'bad');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title></head><body style="margin:0;background:#fff"><img src="${src}" alt="" style="width:100%;display:block"></body></html>`); w.document.close();
}
if (typeof document !== 'undefined') document.addEventListener('click', e => { const a = e.target && e.target.closest && e.target.closest('a[data-img]'); if (!a) return; e.preventDefault(); openImg(a.getAttribute('href'), a.dataset.img || 'Photo'); });
export function docWin(title = '') {
  if (!phoneDocs()) return window.open('', '_blank');
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  // Opened from inside a pop-up (e.g. a route's Details & fixes)? Then it has to be a pop-up itself, or it shows up behind that one.
  const onTop = !!document.querySelector('dialog[open]'), ov = document.createElement(onTop ? 'dialog' : 'div'); ov.className = 'docov' + (onTop ? ' docdlg' : '');
  ov.innerHTML = `<div class="docbar"><button type="button" data-dx>‹ Back</button><b class="docttl"></b><button type="button" data-ds>📤 Share / Save</button>${ios ? '' : '<button type="button" data-dp>🖨 Print</button>'}</div>
    <div class="docname" hidden><label>File name <input type="text" data-dn autocomplete="off"></label><span>.pdf</span><button type="button" data-dgo>📤 Share</button></div>
    <div class="docmsg" hidden></div><div class="docwrap"><div class="docsz"><iframe title="Report" scrolling="no"></iframe></div></div>`;
  document.body.appendChild(ov); if (onTop) { ov.showModal(); ov.addEventListener('cancel', e => { e.preventDefault(); ov.querySelector('[data-dx]').click(); }); } const ovf = document.body.style.overflow; document.body.style.overflow = 'hidden';
  const fr = ov.querySelector('iframe'), sz = ov.querySelector('.docsz'), wrap = ov.querySelector('.docwrap'), msg = ov.querySelector('.docmsg'), w = fr.contentWindow, d = w.document, realPrint = w.print.bind(w), ow = d.write.bind(d);
  const PAGE = 816;   // the report is laid out at letter width (8.5 in) and shrunk to fit the phone, like looking at the page
  let shut = false, pdf = null, busy = false, gen = null, quiet = null, fitT = null;
  const say = t => { msg.hidden = !t; msg.textContent = t || ''; };
  const fit = () => { if (shut) return; try { const s = Math.min(1, wrap.clientWidth / PAGE), h = Math.max(d.documentElement.scrollHeight, d.body ? d.body.scrollHeight : 0, 200);
    fr.style.height = h + 'px'; fr.style.transform = `scale(${s})`; sz.style.height = Math.ceil(h * s) + 'px'; } catch (e) {} };
  const close = () => { if (shut) return; shut = true; clearInterval(fitT); ov.remove(); document.body.style.overflow = ovf; window.removeEventListener('popstate', onPop); window.removeEventListener('resize', fit); };
  const onPop = () => close();
  try { history.pushState({ docov: 1 }, ''); window.addEventListener('popstate', onPop); } catch (e) {}
  window.addEventListener('resize', fit); fitT = setInterval(fit, 700);
  w.print = () => { const r = ov.querySelector('.docname'), b = ov.querySelector('[data-ds]'); if (r && r.hidden && b) b.click(); };   // the page’s own “Print / Save as PDF” buttons make the PDF and open sharing
  w.close = () => { try { history.back(); } catch (e) { close(); } };
  // Any change to the page (photos arriving, a new write) means the PDF has to be made again; when it settles, make it ahead so Share is instant.
  let calm = 0, hooked = null;
  const changed = () => { if (busy || Date.now() < calm) return; pdf = null; gen = null; clearTimeout(quiet); quiet = setTimeout(() => { fit(); if (!busy && d.body && d.body.scrollHeight < 30000) prep().catch(() => {}); }, 2500); };
  const hook = () => { try { if (hooked === d.documentElement) return; hooked = d.documentElement; new MutationObserver(ms => { if (ms.every(m => [...m.addedNodes, ...m.removedNodes].every(n => n.nodeName === 'SCRIPT' || /html2pdf/.test(n.className || '')))) return; changed(); }).observe(d.documentElement, { childList: true, subtree: true, characterData: true }); } catch (e) {} };
  d.write = h => { ow(noAutoPrint(h)); setTimeout(() => { hook(); fit(); }, 0); changed(); }; d.writeln = h => d.write(h + '\n');
  // File name: starts as the report's title and today's date; you can change it before sharing.
  const clean = s => String(s || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  const defName = () => { const t = clean(d.title || title || 'Report').replace(/^Both, (on one page|separate pages)/, 'Field tickets and FLHAs').replace(/^Client copy \(no start times\)/, 'Field tickets'), n = new Date(), k = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; return /\d{4}-\d{2}-\d{2}/.test(t) ? t : `${t} ${k}`; };
  let custom = '';
  const name = () => (clean(custom) || defName()).replace(/\.pdf$/i, '') + '.pdf';
  const setT = () => { if (!shut) ov.querySelector('.docttl').textContent = d.title || title || ''; };
  setTimeout(setT, 300); setTimeout(setT, 1500);
  ov.querySelector('[data-dx]').onclick = () => { try { history.back(); } catch (e) { close(); } setTimeout(close, 300); };
  const pb = ov.querySelector('[data-dp]'); if (pb) pb.onclick = () => { try { realPrint(); } catch (e) { say('Printing isn’t available here: use Share / Save, then Print.'); } };
  const make = async () => { const doc = fr.contentDocument, cw = fr.contentWindow;
    if (!cw.html2pdf) await new Promise((res, rej) => { const s = doc.createElement('script'); s.src = PDF_LIB; s.onload = res; s.onerror = () => rej(new Error('Couldn’t load the PDF maker. Are you online?')); (doc.head || doc.documentElement).appendChild(s); });
    const land = /letter\s+landscape|size:\s*landscape/i.test(doc.documentElement.innerHTML);
    // Make the PDF look like the printout: switch on the page's print-only styles (no toolbar, no grey page edges) while it's drawn.
    let css = ''; for (const ss of doc.styleSheets) { try { for (const r of ss.cssRules) if (r.media && /print/i.test(r.media.mediaText)) css += [...r.cssRules].map(x => x.cssText).join('\n'); } catch (e) {} }
    const st = doc.createElement('style'); st.textContent = css + '\n.bar,.noprint{display:none!important}.pgw .sp{height:0!important}body{background:#fff!important}'; (doc.head || doc.documentElement).appendChild(st);
    try {
    // Options are rebuilt inside the report's own frame: the PDF maker checks “is this a list?” there, and a list made out here fails that check (“Invalid margin array”).
    return await cw.html2pdf().set(cw.JSON.parse(JSON.stringify({ margin: [0.4, 0.4, 0.5, 0.4], filename: name(), image: { type: 'jpeg', quality: 0.9 }, html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', windowWidth: land ? 1056 : PAGE },
      jsPDF: { unit: 'in', format: 'letter', orientation: land ? 'landscape' : 'portrait' }, pagebreak: { mode: ['css', 'legacy'], avoid: ['tr', 'img', '.poc', '.cksec', '.sig'] } }))).from(doc.body).outputPdf('blob');
    } finally { st.remove(); } };
  const prep = () => { if (pdf) return Promise.resolve(pdf); if (!gen) { busy = true; gen = make().then(b => { pdf = b; busy = false; calm = Date.now() + 1500; return b; }, e => { busy = false; gen = null; calm = Date.now() + 1500; throw e; }); } return gen; };
  const share = async () => { const f = new File([pdf], name(), { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: name().replace(/\.pdf$/, '') }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); };
  const sb = ov.querySelector('[data-ds]'), row = ov.querySelector('.docname'), ni = ov.querySelector('[data-dn]'), go = ov.querySelector('[data-dgo]');
  const asWeb = async () => { const f = new File(['<!doctype html>' + d.documentElement.outerHTML.replace(/<script[\s\S]*?<\/script>/gi, '')], name().replace(/\.pdf$/, '.html'), { type: 'text/html' });
    try { if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: name().replace(/\.pdf$/, '') }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); } say(''); } catch (er) { if (!(er && er.name === 'AbortError')) say('Couldn’t open sharing: ' + (er && er.message || er)); } };
  let failed = false;
  sb.onclick = () => { if (row.hidden) { row.hidden = false; if (!ni.value) ni.value = name().replace(/\.pdf$/, ''); say(''); if (!pdf && !failed) { say('Making the PDF… a few seconds for a long report.'); prep().then(() => say(''), e => { failed = true; say((e && e.message ? e.message : 'Couldn’t make the PDF') + ' Share will send it as a web page instead.'); }); } setTimeout(() => { try { ni.focus(); ni.select(); } catch (e) {} }, 50); } else row.hidden = true; };
  ni.oninput = () => { custom = ni.value; };
  ni.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ni.blur(); go.click(); } };
  go.onclick = async () => { custom = ni.value; if (failed) return asWeb();
    if (pdf) { say(ios ? 'In the share sheet: Mail, Messages, Save to Files or Print.' : ''); try { await share(); say(''); } catch (e) { if (!(e && e.name === 'AbortError')) say('Couldn’t open sharing: ' + (e && e.message || e)); } return; }
    go.disabled = true; say('Making the PDF… a few seconds for a long report.');
    try { await prep(); go.disabled = false; go.textContent = '📤 Ready: tap to share'; go.classList.add('ready');
      try { await share(); say(''); go.textContent = '📤 Share'; go.classList.remove('ready'); } catch (e) { if (e && e.name === 'AbortError') { say(''); return; } say('PDF ready. Tap “Ready: tap to share”.'); } }
    catch (e) { go.disabled = false; failed = true; say((e && e.message ? e.message : 'Couldn’t make the PDF') + ' Tap Share to send it as a web page instead.'); } };
  return w;
}

/* "Working…" indicator: every read or save that takes more than a moment shows a small spinner (bottom of the screen),
   so nobody taps again thinking nothing happened. Long ones (photos, big lists, slow signal) say so. */
export function busyWrap(be) {
  if (!be || be._busy) return be; be._busy = true;
  // What each pending call is waiting on, so a long wait can say what it is (and only mention photos when photos are going up).
  const NAMES = { visits: 'visits', events: 'snow events', routes: 'routes', sites: 'sites', people: 'people', punches: 'time clock', pos: 'purchase orders', workorders: 'work orders', assets: 'fleet',
    files: 'files', fileparts: 'files', sfiles: 'files', cardrcptimg: 'receipt photos', photos: 'photos', crews: 'crews', flhas: 'FLHAs', msgs: 'messages', tickets: 'tickets' };
  const pend = new Map(); let seq = 0;
  const what = (k, a) => { const path = k === 'batch' ? String(((a[0] || [])[0] || {}).path || '') : String(a[0] || ''); const col = path.split('/')[0];
    let big = false; if (['set', 'update', 'batch'].includes(k)) { try { big = JSON.stringify(a.slice(k === 'batch' ? 0 : 1)).length > 150000; } catch (e) {} }
    return { save: ['set', 'update', 'batch', 'del'].includes(k), big, col: NAMES[col] || '', path: k + ' ' + path.split('/').slice(0, 2).join('/'), t0: Date.now() }; };
  // Slow-call log (tap the pill to see it): anything over 15 s is kept on this computer (last 30) and, for office logins, in
  // meta/slow_<person> so a slow screen can be looked at later. A call stuck over 90 s stops holding the pill on.
  const SLOW_MS = 15000, STUCK_MS = 90000, slowLog = []; let slowT = null;
  const noteSlow = (x, ms, how) => { const r = { p: x.path, ms, how, at: Date.now(), tab: (() => { try { return localStorage.getItem('dr-admin-tab') || ''; } catch (e) { return ''; } })() };
    slowLog.unshift(r); slowLog.length = Math.min(slowLog.length, 30); try { localStorage.setItem('hl-slow', JSON.stringify(slowLog)); } catch (e) {}
    clearTimeout(slowT); slowT = setTimeout(() => { try { const me = be.me && be.me(); if (me && be.__slowPath) orig.set.call(be, be.__slowPath(me), { log: slowLog.slice(0, 30), ua: navigator.userAgent.slice(0, 120), at: Date.now() }).catch(() => {}); } catch (e) {} }, 3000); };
  const orig = { set: be.set };
  const label = () => { const l = [...pend.values()], save = l.some(x => x.save), big = l.some(x => x.big), cols = [...new Set(l.map(x => x.col).filter(Boolean))];
    if (big) return 'Still uploading photos… (slow signal, keep the app open)';
    return `Still ${save ? 'saving' : 'loading'}${cols.length === 1 ? ' ' + cols[0] : ''}… (slow signal${save ? ', keep the app open' : ''})`; };
  let n = 0, t = null, slow = null, el = null, lvl = 0;
  const show = on => { lvl = on;
    if (!el) { el = document.createElement('div'); el.id = 'busyPill'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
    el.innerHTML = `<span class="bspin" aria-hidden="true"></span><span>${on === 2 ? label() : 'Working…'}</span>`;
    el.classList.toggle('on', !!on);
    el.title = 'Tap to see what it’s waiting on'; el.onclick = () => { const now = Date.now(), cur = [...pend.values()].map(x => `${x.path} · ${Math.round((now - x.t0) / 1000)} s${x.stuck ? ' (stuck)' : ''}`);
      const old = slowLog.slice(0, 8).map(r => `${new Date(r.at).toLocaleTimeString()} ${r.p} · ${Math.round(r.ms / 1000)} s (${r.how})`);
      alert(`Waiting on now:\n${cur.join('\n') || 'nothing'}\n\nSlow before (over 15 s):\n${old.join('\n') || 'none'}`); };
    // In a popup the pill goes to the top, so it never sits over the popup's buttons.
    el.classList.toggle('top', !!document.querySelector('dialog[open]'));
    // Above any open dialog: popovers sit in the top layer, and showing it again puts it on top of a dialog opened since.
    if (el.showPopover) { el.popover = 'manual'; try { el.hidePopover(); } catch (e) {} if (on) try { el.showPopover(); } catch (e) {} }
  };
  const inc = () => { if (n++ === 0) { t = setTimeout(() => show(1), 350); slow = setTimeout(() => show(2), 8000); } };
  const stuck = () => { const now = Date.now(); for (const [id, x] of pend) if (!x.stuck && now - x.t0 > STUCK_MS) { x.stuck = true; noteSlow(x, now - x.t0, 'stuck'); dec(); } };
  setInterval(stuck, 15000);
  const dec = () => { if (--n <= 0) { n = 0; lvl = 0; clearTimeout(t); clearTimeout(slow); if (el) { el.classList.remove('on'); try { el.hidePopover && el.hidePopover(); } catch (e) {} } } else if (lvl === 2) show(2); };
  for (const k of ['get', 'list', 'set', 'update', 'del', 'batch', 'signIn']) {
    const orig = be[k]; if (typeof orig !== 'function') continue;
    be[k] = function (...a) { const p = orig.apply(this, a); if (!p || typeof p.then !== 'function') return p; const id = ++seq; pend.set(id, what(k, a)); inc();
      const done = () => { const x = pend.get(id); pend.delete(id); if (!x) return; const ms = Date.now() - x.t0; if (ms > SLOW_MS) noteSlow(x, ms, x.stuck ? 'stuck, then finished' : 'slow'); if (!x.stuck) dec(); }; return p.then(v => { done(); return v; }, e => { done(); throw e; }); };
  }
  return be;
}

/* ---------- Files (receipts, invoices, PDFs, photos) on a phone ----------
   window.open on a phone leaves you in a bare page with no way back (none at all in the installed app). On phones a file opens
   inside the app instead: ‹ Back, the picture or the PDF's pages, and Open / Save for the phone's own viewer. A computer still gets a new tab. */
let pdfLibP = null;
const pdfLib = () => pdfLibP || (pdfLibP = new Promise((res, rej) => { if (window.pdfjsLib) return res(window.pdfjsLib); const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; res(window.pdfjsLib); }; s.onerror = () => { pdfLibP = null; rej(new Error('Couldn’t load the PDF viewer. Are you online?')); }; document.head.appendChild(s); }));
export async function openFile(url, title = 'File') {
  if (!phoneDocs()) return window.open(url, '_blank') || toast('Allow pop-ups to open the file', 'bad');
  // Opened from inside a popup (a contract, a PO): the viewer has to be a dialog too, or it opens hidden behind the popup.
  const onTop = !!document.querySelector('dialog[open]'), ov = document.createElement(onTop ? 'dialog' : 'div'); ov.className = 'docov' + (onTop ? ' docdlg' : '');
  ov.innerHTML = `<div class="docbar"><button type="button" data-fx>‹ Back</button><b class="docttl">${esc(title)}</b>${navigator.share ? '<button type="button" data-fs hidden>📤 Share</button>' : ''}<a class="docopen" href="${esc(url)}" target="_blank" rel="noopener" download="${esc(title)}">Open / Save</a></div><div class="docwrap fileview"><p style="padding:20px">Opening…</p></div>`;
  document.body.appendChild(ov); if (onTop) { ov.showModal(); ov.addEventListener('cancel', e => { e.preventDefault(); ov.querySelector('[data-fx]').click(); }); } const ovf = document.body.style.overflow; document.body.style.overflow = 'hidden';
  let shut = false; const close = () => { if (shut) return; shut = true; ov.remove(); document.body.style.overflow = ovf; window.removeEventListener('popstate', close); };
  try { history.pushState({ fileov: 1 }, ''); window.addEventListener('popstate', close); } catch (e) {}
  ov.querySelector('[data-fx]').onclick = () => { try { history.back(); } catch (e) {} setTimeout(close, 300); };
  const box = ov.querySelector('.fileview');
  try {
    const blob = await (await fetch(url)).blob(), type = blob.type || '';
    // Share: the file itself goes to Messages, Mail, Save to Files…
    const sb = ov.querySelector('[data-fs]'); if (sb) { const ext = /pdf/.test(type) ? '.pdf' : /png/.test(type) ? '.png' : /jpe?g/.test(type) ? '.jpg' : '';
      const fname = String(title || 'File').replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'File', f = new File([blob], /\.[a-z0-9]{2,4}$/i.test(fname) ? fname : fname + ext, { type: type || 'application/octet-stream' });
      if (!navigator.canShare || navigator.canShare({ files: [f] })) { sb.hidden = false; sb.onclick = () => navigator.share({ files: [f], title: fname }).catch(e => { if (!(e && e.name === 'AbortError')) toast('Couldn’t open sharing: ' + errText(e), 'bad'); }); } }
    if (/^image\//.test(type)) { box.innerHTML = `<img src="${esc(url)}" alt="" style="width:100%;display:block">`; return; }
    if (!/pdf/.test(type)) { box.innerHTML = `<p style="padding:20px">This file can’t be shown here. Tap <b>Open / Save</b> above.</p>`; return; }
    const lib = await pdfLib(), pdf = await lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise; box.innerHTML = '';
    for (let n = 1; n <= pdf.numPages && !shut; n++) { const pg = await pdf.getPage(n), vw = pg.getViewport({ scale: 1 }), sc = Math.min(3, (box.clientWidth || 360) * (window.devicePixelRatio || 1) / vw.width), v = pg.getViewport({ scale: sc });
      const cv = document.createElement('canvas'); cv.width = v.width; cv.height = v.height; cv.style.cssText = 'width:100%;display:block;border-bottom:6px solid #e5e9ed';
      box.appendChild(cv); await pg.render({ canvasContext: cv.getContext('2d'), viewport: v }).promise; }
  } catch (e) { box.innerHTML = `<p style="padding:20px">Couldn’t show it here (${esc(errText(e))}). Tap <b>Open / Save</b> above.</p>`; }
}

// What a route's crew is there to do, in words (shown on Dispatch, the Live dashboard and the crew's route).
const SVC_WORD = { plow: 'plowing', sidewalk: 'sidewalks', sanding: 'sanding', melt: 'ice melt', checks: 'site check', other: 'other work', drivelanes: 'plowing (drive lanes)' };
const PLAN_SVC = { plow: ['plow'], drivelanes: ['drivelanes'], sidewalk: ['sidewalk'], day: ['plow', 'sidewalk'], sanding: ['sanding'], checks: ['checks'], touch: ['checks'], heavy: ['checks'] };
export const svcText = r => { if (!r) return ''; const k = r.plan === 'quick' ? (r.svcs && r.svcs.length ? r.svcs : r.svc ? [r.svc] : []) : PLAN_SVC[r.plan] || [];
  const w = k.map(x => SVC_WORD[x] || x); return w.length ? w.join(' + ').replace(/^./, c => c.toUpperCase()) : ''; };
export const planSvcText = pl => svcText({ plan: pl });

// Day crew routes did plowing + sidewalks + sanding until Dec 15, 2026; from Dec 16 they're plowing + sidewalks only (sanding goes out as its own job).
export const DAY_SAND_UNTIL = new Date('2026-12-16T00:00:00-06:00').getTime();
export const dayKinds = ms => (ms || Date.now()) < DAY_SAND_UNTIL ? ['plow', 'sidewalk', 'sanding'] : ['plow', 'sidewalk'];

/* ---------- Date & time picker with a Save button (office) ----------
   The browser's own calendar for date-and-time boxes has no Save button, so people think they have to press Enter.
   Clicking (or tapping) a date-and-time box opens this small pop-up instead: a calendar, hour / minute / AM-PM, and Save.
   Typing straight into the box still works, and the box gets the same value and change events as before. */
export function installDTPicker() {
  if (window.__dtpick) return; window.__dtpick = true;
  const pad = n => String(n).padStart(2, '0');
  const open = inp => {
    const now = new Date(), v = inp.value ? new Date(inp.value) : null, base = v && !isNaN(v) ? v : now;
    let h = base.getHours(), m = base.getMinutes();
    const host = [...document.querySelectorAll('dialog[open]')].pop() || document.body;
    const d = document.createElement('dialog'); d.className = 'dtpick';
    const hrs = Array.from({ length: 12 }, (_, i) => i + 1), mins = Array.from({ length: 60 }, (_, i) => i);
    d.innerHTML = `<div class="dh">${esc((inp.closest('label') && inp.closest('label').childNodes[0] && inp.closest('label').childNodes[0].textContent.trim()) || (inp.id && document.querySelector(`label[for="${CSS.escape(inp.id)}"]`) || {}).textContent || 'Pick a date and time')}<button type="button" class="dlgx" aria-label="Close" data-x>✕</button></div>
      <div class="db"><label class="f">Date<input type="date" data-d value="${base.getFullYear()}-${pad(base.getMonth() + 1)}-${pad(base.getDate())}"${inp.min ? ` min="${esc(inp.min.slice(0, 10))}"` : ''}${inp.max ? ` max="${esc(inp.max.slice(0, 10))}"` : ''}></label>
      <label class="f" style="margin-top:8px">Time</label>
      <div class="row dtrow"><select data-h aria-label="Hour">${hrs.map(x => `<option value="${x}" ${x === (h % 12 || 12) ? 'selected' : ''}>${x}</option>`).join('')}</select><b>:</b>
        <select data-m aria-label="Minute">${mins.map(x => `<option value="${x}" ${x === m ? 'selected' : ''}>${pad(x)}</option>`).join('')}</select>
        <div class="seg2 dtap"><button type="button" data-ap="AM" aria-pressed="${h < 12}">AM</button><button type="button" data-ap="PM" aria-pressed="${h >= 12}">PM</button></div></div>
      <div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap"><button type="button" class="btn sm" data-now>Now</button><button type="button" class="btn sm" data-q="-15">− 15 min</button><button type="button" class="btn sm" data-q="15">+ 15 min</button>${inp.value && !inp.required ? '<button type="button" class="btn sm" data-clr>Clear</button>' : ''}</div></div>
      <div class="df"><button type="button" class="btn" data-x>Cancel</button><button type="button" class="btn primary" data-ok>Save</button></div>`;
    host.appendChild(d); d.showModal();
    const $d = s => d.querySelector(s);
    let ap = h >= 12 ? 'PM' : 'AM';
    const setAll = dt => { $d('[data-d]').value = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`; $d('[data-h]').value = String(dt.getHours() % 12 || 12); $d('[data-m]').value = String(dt.getMinutes()); ap = dt.getHours() >= 12 ? 'PM' : 'AM'; paintAp(); };
    const paintAp = () => d.querySelectorAll('[data-ap]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ap === ap)));
    const cur = () => { const dv = $d('[data-d]').value; if (!dv) return null; const hh = (+$d('[data-h]').value % 12) + (ap === 'PM' ? 12 : 0); const [Y, M, D] = dv.split('-').map(Number); return new Date(Y, M - 1, D, hh, +$d('[data-m]').value); };
    d.querySelectorAll('[data-ap]').forEach(b => b.onclick = () => { ap = b.dataset.ap; paintAp(); });
    $d('[data-now]').onclick = () => setAll(new Date());
    d.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { const c = cur() || new Date(); setAll(new Date(c.getTime() + +b.dataset.q * 60e3)); });
    const close = () => { d.close(); d.remove(); };
    d.querySelectorAll('[data-x]').forEach(b => b.onclick = close);
    d.addEventListener('cancel', e => { e.preventDefault(); close(); });
    const put = val => { inp.value = val; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); close(); };
    if ($d('[data-clr]')) $d('[data-clr]').onclick = () => put('');
    $d('[data-ok]').onclick = () => { const c = cur(); if (!c) { toast('Pick a date', 'bad'); return; }
      put(`${c.getFullYear()}-${pad(c.getMonth() + 1)}-${pad(c.getDate())}T${pad(c.getHours())}:${pad(c.getMinutes())}`); };
  };
  // A click on the box (or its calendar icon) opens the pop-up; keyboard typing is left alone.
  document.addEventListener('click', e => {
    const inp = e.target.closest && e.target.closest('input[type="datetime-local"]');
    if (!inp || inp.disabled || inp.readOnly || inp.dataset.native != null) return;
    e.preventDefault(); open(inp);
  }, true);
  document.addEventListener('keydown', e => {
    const inp = e.target.closest && e.target.closest('input[type="datetime-local"]');
    if (inp && (e.key === ' ' || (e.altKey && e.key === 'ArrowDown'))) { e.preventDefault(); open(inp); }
  }, true);
}

/* ---------- Busy buttons: no double submits ----------
   1) A quick second tap on a submit-type button (primary / go / danger / full-width / pop-up footer) within 0.8 s is ignored.
      A two-tap button that's armed ("Tap again…") still takes its second tap.
   2) When a tap starts saving (any backend write within 12 s of it), that button greys out with "Saving…" and ignores taps
      until every save from it is done. After 6 s it says "Waiting for signal…". */
export function installBusyGuard(be) {
  if (!be || be.__busy) return; be.__busy = true;
  const SUBMIT = '.primary, .go, .danger, .btn.full, .df button, button[type=submit], [data-done], [data-start], [data-complete]';
  let last = null;
  document.addEventListener('click', e => {
    // A <label class="btn"> around a file input sends a second click to the input itself: never treat that (or labels) as a double tap.
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
    const b = e.target.closest && e.target.closest('button, .btn');
    if (!b || b.tagName === 'LABEL') return;
    if (b.classList.contains('busy')) { e.stopImmediatePropagation(); e.preventDefault(); return; }
    const now = Date.now();
    if (b.matches(SUBMIT) && !b.classList.contains('arm') && b._tapAt && now - b._tapAt < 800) { e.stopImmediatePropagation(); e.preventDefault(); return; }
    b._tapAt = now; last = { el: b, t: now };
  }, true);
  const track = (el, p) => {
    el._busyN = (el._busyN || 0) + 1; el.classList.add('busy'); el.setAttribute('aria-busy', 'true');
    clearTimeout(el._busySlow); el._busySlow = setTimeout(() => el.classList.add('slow'), 6000);
    const done = () => { el._busyN = Math.max(0, (el._busyN || 1) - 1); if (el._busyN) return;
      clearTimeout(el._busyOff); el._busyOff = setTimeout(() => { if (el._busyN) return; clearTimeout(el._busySlow); el.classList.remove('busy', 'slow'); el.removeAttribute('aria-busy'); }, 400); };
    Promise.resolve(p).then(done, done);
  };
  for (const m of ['set', 'update', 'batch', 'del']) {
    if (typeof be[m] !== 'function') continue;
    const orig = be[m].bind(be);
    be[m] = (...a) => { const p = orig(...a);
      try { const el = last && Date.now() - last.t < 12000 && last.el.isConnected ? last.el : null; if (el && el.matches(SUBMIT)) track(el, p); } catch (e) {}
      return p; };
  }
}

// Spell check in Canadian English on every typing box (red underline; right-click or tap the word for the fix). Codes, emails,
// phone numbers and number boxes are left alone. Long boxes also start sentences with a capital on phones.
export function installSpell() {
  try { document.documentElement.lang = 'en-CA'; } catch (e) {}
  document.addEventListener('focusin', e => { const el = e.target; if (!el || el.dataset.spellSet) return;
    const t = el.tagName === 'TEXTAREA' ? 'area' : el.tagName === 'INPUT' && (!el.getAttribute('type') || el.type === 'text') ? 'text' : ''; if (!t) return;
    el.dataset.spellSet = '1'; if (el.hasAttribute('spellcheck')) return;
    const id = (el.id || '') + ' ' + (el.name || '') + ' ' + (el.placeholder || '');
    if (/code|email|e-mail|phone|unit|plate|vin|serial|pin|po\b|po #|password|\b[A-Z]{3}-\d{4}\b/i.test(id) || getComputedStyle(el).textTransform === 'uppercase') { el.spellcheck = false; return; }
    el.spellcheck = true; el.lang = 'en-CA'; if (t === 'area') el.setAttribute('autocapitalize', 'sentences'); }, true);
}

// Sortable tables: tap a column heading of any list table (class "t") to sort by it; tap again to reverse.
// Numbers, money, dates and job codes (KEN-0013) sort properly. Tables with grouped or summary rows aren't touched,
// and a table or heading can opt out with data-nosort. The sort lasts until the page redraws.
export function installSortTables() {
  const val = td => { if (!td) return ''; if (td.dataset.sort != null) return td.dataset.sort; const f = td.querySelector('input:not([type=checkbox]):not([type=radio]), select, textarea');
    return (f ? (f.tagName === 'SELECT' ? (f.selectedOptions[0] || {}).textContent || '' : f.value) : td.innerText).trim(); };
  const num = v => { const m = v.replace(/[$,\s]/g, '').match(/^-?\d+(\.\d+)?%?$/); return m ? parseFloat(v.replace(/[$,\s%]/g, '')) : null; };
  const cmp = (a, b) => { if (!a && b) return 1; if (a && !b) return -1; const x = num(a), y = num(b); if (x != null && y != null) return x - y;
    const da = Date.parse(a), db = Date.parse(b); if (!isNaN(da) && !isNaN(db) && /\d{4}|[a-z]{3} \d/i.test(a)) return da - db;
    return a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' }); };
  document.addEventListener('click', e => {
    const th = e.target.closest && e.target.closest('table.t > thead th'); if (!th || e.target.closest('input, select, button, a, label')) return;
    const table = th.closest('table'); if (table.dataset.nosort != null || th.dataset.nosort != null || !th.textContent.trim()) return;
    const tb = table.tBodies[0]; if (!tb) return; const rows = [...tb.rows]; if (rows.length < 2) return;
    if (rows.some(r => [...r.cells].some(c => c.colSpan > 1 || c.rowSpan > 1))) return;   // grouped / summary rows: leave as is
    const i = [...th.parentNode.children].indexOf(th), dir = th.dataset.sortDir === 'asc' ? 'desc' : 'asc';
    th.parentNode.querySelectorAll('th').forEach(h => { delete h.dataset.sortDir; h.classList.remove('sorted'); });
    th.dataset.sortDir = dir; th.classList.add('sorted');
    rows.sort((a, b) => (dir === 'asc' ? 1 : -1) * cmp(val(a.cells[i]), val(b.cells[i]))).forEach(r => tb.appendChild(r));
  });
}

// Photo boxes that take several pictures (pre-use, report a problem, work orders, daily logs): newer Android phones (e.g. a Galaxy S26)
// skip the camera and open only the photo library when a box allows several pictures. So each such box gets its own
// "📷 Take a photo" button that opens the camera; each picture taken is added to the box (the box itself still picks from the library).
export function installCamFix() {
  const fix = inp => {
    if (inp.dataset.camFixed) return; inp.dataset.camFixed = '1'; inp.removeAttribute('capture');
    const cam = document.createElement('input'); cam.type = 'file'; cam.accept = 'image/*'; cam.setAttribute('capture', 'environment'); cam.hidden = true;
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn sm camfix'; btn.textContent = '📷 Take a photo';
    const note = document.createElement('div'); note.className = 'small muted camnote';
    const show = () => { const n = inp.files ? inp.files.length : 0; note.textContent = n ? `${n} photo${n === 1 ? '' : 's'} added` : 'Or choose from your photos below.'; };
    btn.onclick = () => cam.click();
    cam.onchange = () => { if (!cam.files || !cam.files.length) return;
      try { const dt = new DataTransfer(); [...(inp.files || [])].forEach(f => dt.items.add(f)); [...cam.files].forEach(f => dt.items.add(f)); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true })); }
      catch (e) { try { inp.files = cam.files; } catch (e2) {} }
      cam.value = ''; show(); };
    inp.addEventListener('change', show);
    const wrap = document.createElement('div'); wrap.className = 'row camrow'; wrap.style.cssText = 'gap:8px;align-items:center;flex-wrap:wrap;margin:4px 0';
    wrap.append(btn, note, cam); inp.parentNode.insertBefore(wrap, inp); show();
  };
  const scan = root => (root.querySelectorAll ? root.querySelectorAll('input[type=file][accept*="image"][multiple]') : []).forEach(i => { if (i.hasAttribute('capture') || i.dataset.cam === '1') fix(i); });
  scan(document);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches && n.matches('input[type=file]')) scan(n.parentNode || n); else scan(n); } }))).observe(document.body, { childList: true, subtree: true });
}
