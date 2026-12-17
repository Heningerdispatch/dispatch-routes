// GPS Police → HL app: keeps each unit's km (and engine hours where we track them) current between real readings.
// Runs on GitHub every 15 minutes (.github/workflows/gps-sync.yml). Secrets: GPS_TOKEN (Application Key), GPS_EMAIL,
// GPS_PASSWORD (a GPS Police login), FIREBASE_SA (Firebase service account JSON). Nothing secret is ever printed.
//
// GPS Police counts distance from when its box was installed, not the dash odometer. So each unit keeps a starting point
// (gpsBase): a real reading from our app + the GPS count at that moment. km = real reading + GPS distance since then.
// When someone enters a new reading in the app (pre-use, shop), that becomes the new starting point. Only ever counts up.
// MODE=show (default): works everything out, changes nothing, saves the report to meta/gpssync.
// MODE=live: also updates the units. Before the first live run it saves every unit's km/hours to meta/gpsundo (for undo).
import fs from 'node:fs';
import admin from 'firebase-admin';

const BASE = 'https://locate.gpspolice.com/api/v1.3';
const APP_KEY = process.env.GPS_TOKEN || '', EMAIL = process.env.GPS_EMAIL || '', PASS = process.env.GPS_PASSWORD || '';
const MODE = (process.env.MODE || 'show').toLowerCase();
const DEV_FILE = '.gps-device';
const rep = { at: Date.now(), mode: MODE, ok: false, steps: [], units: [] };
const note = (k, v) => { rep.steps.push(v === undefined ? k : `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`); console.log(k, v === undefined ? '' : JSON.stringify(v)); };
const H = { Accept: 'application/json', 'Locate-Accept-Language': 'en' };
const listOf = b => Array.isArray(b) ? b : Array.isArray(b?.data) ? b.data : Array.isArray(b?.equipment) ? b.equipment : Array.isArray(b?.accounts) ? b.accounts : [];
const unitOf = name => { const m = String(name || '').match(/\(([A-Z]{1,4}-?\d{1,4}[A-Z]?)\)/i) || String(name || '').match(/\b([A-Z]{1,4}-\d{1,4}[A-Z]?)\b/); return m ? m[1].toUpperCase() : null; };
const num = v => v == null || v === '' || !isFinite(+v) ? null : +v;
const norm = u => String(u || '').toUpperCase().replace(/\s+/g, '');

async function jsonOf(r) { try { return await r.json(); } catch (e) { return null; } }
async function deviceToken() {
  try { const t = fs.readFileSync(DEV_FILE, 'utf8').trim(); if (t) return t; } catch (e) {}
  const r = await fetch(BASE + '/api_devices', { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'HL App sync (GitHub)', application_key: APP_KEY, detail: { app: 'HL app' } }) });
  const b = await jsonOf(r), t = b?.api_device?.token || ''; note('device registered', r.status); if (t) fs.writeFileSync(DEV_FILE, t); return t;
}
// Sign in (email + password + device) → user token → account list → the account's token is the X-Auth-Token.
async function gpsToken() {
  const dev = await deviceToken(); if (!dev) throw new Error('could not register the device');
  let r = await fetch(BASE + '/users/sign_in', { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: EMAIL, password: PASS, token: dev, mfa_supported: false }) });
  let b = await jsonOf(r);
  if (r.status === 401 && /device/i.test(JSON.stringify(b || ''))) { try { fs.unlinkSync(DEV_FILE); } catch (e) {} throw new Error('device token expired: will register a new one next run'); }
  if (r.status >= 300 || !b?.user?.token) throw new Error('GPS Police sign-in failed (' + r.status + '): ' + (b?.error || b?.message || ''));
  const ua = new URL(BASE + '/accounts'); ua.searchParams.set('token', b.user.token);
  r = await fetch(ua, { headers: H }); b = await jsonOf(r);
  const acc = listOf(b).find(a => a.default) || listOf(b)[0]; if (!acc?.token) throw new Error('no GPS Police account token (' + r.status + ')');
  return acc.token;
}
async function gpsUnits(tok) {
  const out = [];
  for (let page = 1; page <= 20; page++) {
    const u = new URL(BASE + '/equipment'); u.searchParams.set('page', page); u.searchParams.set('per_page', 100);
    const r = await fetch(u, { headers: { ...H, 'X-Auth-Token': tok } }); const b = await jsonOf(r);
    if (r.status !== 200) throw new Error('equipment list ' + r.status + ' ' + (b?.error || ''));
    const l = listOf(b); out.push(...l); if (l.length < 100) break;
  }
  return out.map(e => ({ gid: e.id, name: e.name, unit: unitOf(e.name), odoM: num(e.current_odometer), chronoS: num(e.current_chronometer) }));
}

async function main() {
  if (!APP_KEY || !EMAIL || !PASS) throw new Error('GPS secrets missing (GPS_TOKEN, GPS_EMAIL, GPS_PASSWORD)');
  if (!process.env.FIREBASE_SA) throw new Error('FIREBASE_SA secret missing');
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SA)) });
  const db = admin.firestore();
  const gps = await gpsUnits(await gpsToken());
  note('GPS units', gps.length);
  // Read only the units GPS Police has (by unit number, ~1 read each), not the whole fleet list: keeps well inside Firebase's free daily reads.
  const want = [...new Set(gps.map(g => g.unit).filter(Boolean))], assets = [];
  for (let i = 0; i < want.length; i += 10) { const q = await db.collection('assets').where('unit', 'in', want.slice(i, i + 10)).get(); assets.push(...q.docs.map(d => ({ id: d.id, ...d.data() }))); }
  note('units read', assets.length);
  const now = Date.now(), ops = [];
  if (MODE === 'live') {   // undo snapshot, once
    const un = await db.doc('meta/gpsundo').get();
    if (!un.exists) { await db.doc('meta/gpsundo').set({ at: now, units: Object.fromEntries(assets.map(a => [a.id, { unit: a.unit || '', odo: a.odo ?? null, hours: a.hours ?? null }])) }); note('undo snapshot saved', assets.length); }
  }
  for (const g of gps) {
    const a = g.unit && assets.find(x => norm(x.unit) === norm(g.unit));
    const row = { unit: g.unit, gpsName: g.name, matched: !!a };
    if (!a) { row.note = 'no unit with this number in Fleet & Shop'; rep.units.push(row); continue; }
    if (g.odoM == null) { row.note = 'GPS gave no distance'; rep.units.push(row); continue; }
    const odo = num(a.odo), hrs = num(a.hours), base = a.gpsBase;
    const human = !base || (a.gpsLastOdo != null && odo !== a.gpsLastOdo) || (base && g.odoM < base.odoM);   // a real reading entered since (or the GPS box was reset)
    let upd = { gps: { odoM: g.odoM, chronoS: g.chronoS, at: now, name: g.name } };
    row.nowKm = odo; row.nowHrs = hrs;
    if (human || odo == null) {
      upd.gpsBase = { odo, hours: hrs, odoM: g.odoM, chronoS: g.chronoS, at: now }; upd.gpsLastOdo = odo;
      row.action = odo == null ? 'no km on file yet: needs one real reading first' : `start point set at ${odo.toLocaleString('en-CA')} km`;
    } else {
      const estKm = Math.round(base.odo + (g.odoM - base.odoM) / 1000);
      const estHrs = base.hours > 0 && g.chronoS != null && base.chronoS != null ? Math.round((base.hours + (g.chronoS - base.chronoS) / 3600) * 10) / 10 : null;
      row.gpsKm = estKm; row.gpsHrs = estHrs;
      const ch = {};
      if (estKm > odo) ch.odo = estKm;
      if (estHrs != null && hrs != null && estHrs > hrs) ch.hours = estHrs;
      if (Object.keys(ch).length) {
        Object.assign(upd, ch); upd.gpsLastOdo = ch.odo ?? odo;
        // one history line per unit per day, updated as the day goes on
        const day = new Date(now).toLocaleDateString('en-CA', { timeZone: 'America/Edmonton' }), log = [...(a.log || [])], last = log[log.length - 1];
        const txt = `GPS: km ${ch.odo ? `${(odo).toLocaleString('en-CA')} → ${ch.odo.toLocaleString('en-CA')}` : 'no change'}${ch.hours ? ` · hours ${hrs} → ${ch.hours}` : ''}`;
        if (last && last.by === 'gps' && last.day === day) { const from = last.from ?? odo; log[log.length - 1] = { ...last, at: now, from, what: `GPS: km ${from.toLocaleString('en-CA')} → ${(ch.odo ?? odo).toLocaleString('en-CA')} today${ch.hours ? ` · hours to ${ch.hours}` : ''}` }; }
        else log.push({ by: 'gps', day, from: odo, at: now, what: txt });
        upd.log = log;
        row.action = `${ch.odo ? `km ${odo.toLocaleString('en-CA')} → ${ch.odo.toLocaleString('en-CA')}` : ''}${ch.hours ? ` hours ${hrs} → ${ch.hours}` : ''}`;
      } else { upd.gpsLastOdo = odo; row.action = 'no change'; }
    }
    rep.units.push(row);
    ops.push([a.id, upd]);
  }
  if (MODE === 'live') { for (const [id, upd] of ops) await db.doc('assets/' + id).set(upd, { merge: true }); note('units updated', ops.length); }
  else note('show mode: nothing changed');
  rep.ok = true;
  await db.doc('meta/gpssync').set(rep);
}
main().catch(async e => { note('error', String(e && e.message || e)); try { if (admin.apps.length) await admin.firestore().doc('meta/gpssync').set(rep); } catch (x) {} process.exitCode = 1; });
