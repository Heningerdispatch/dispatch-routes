// Christmas gift run: the starting routes. Once the office saves an edit, meta/giftrun replaces these.
// Nothing here touches dispatch, routes, visits, field tickets or billing.
export const GIFT_END = new Date('2027-01-01T00:00:00-06:00').getTime();
export const GIFT_SHOP = { a: '4605 1 Street SE, Calgary, AB', lat: 51.0045, lon: -114.06 };
export const GIFT_DEFAULT = {
"routes": [
{
"id": "r1",
"name": "Route 1 \u00b7 Downtown, North & NE",
"on": true,
"crew": [
"sally"
],
"stops": [
{
"id": "s1_0",
"n": "Youth Singers of Calgary",
"a": "1371 Hastings Crescent SE, Calgary, AB T2G 4C8",
"lat": 51.026,
"lon": -114.038,
"r": [
"Keith Heilman"
],
"b": 1
},
{
"id": "s1_1",
"n": "Earls Barlow",
"a": "3030 23 Street NE, Calgary, AB T2E 8R7",
"lat": 51.077,
"lon": -114.031,
"r": [
"Laura Bonyai"
],
"b": 1
},
{
"id": "s1_2",
"n": "Freestone Produce",
"a": "3065 29 Street NE, Calgary, AB T1Y 5J4",
"lat": 51.076,
"lon": -114.02,
"r": [
"Ali Soufan"
],
"b": 1
},
{
"id": "s1_3",
"n": "Wajax Equipment (CrossIron)",
"a": "291242 CrossIron Drive, Rocky View County, AB T4A 0T5",
"lat": 51.199,
"lon": -113.993,
"r": [
"Craig Gibson",
"Adam Pronk",
"Samantha Pfiefer"
],
"b": 3
},
{
"id": "s1_4",
"n": "TKD Investment Corp.",
"a": "7687 110 Avenue NW, Calgary, AB T3R 1R8",
"lat": 51.155,
"lon": -114.23,
"r": [
"Kari Meggs"
],
"b": 1
},
{
"id": "s1_5",
"n": "Earls Dalhousie",
"a": "5005 Dalhousie Drive NW, Calgary, AB T3A 5R8",
"lat": 51.104,
"lon": -114.161,
"r": [
"Victor Garcia"
],
"b": 1
},
{
"id": "s1_6",
"n": "Earls 16th Avenue",
"a": "1110 16 Avenue NW, Calgary, AB T2M 0K8",
"lat": 51.0675,
"lon": -114.088,
"r": [
"Virginia Cyr"
],
"b": 1
},
{
"id": "s1_7",
"n": "Spartacus Properties",
"a": "1417 Kensington Road NW, Calgary, AB T2N 3R1",
"lat": 51.053,
"lon": -114.096,
"r": [
"Heather Beach"
],
"b": 1
},
{
"id": "s1_8",
"n": "Earls Bankers Hall",
"a": "315 8 Avenue SW, Calgary, AB T2P 4K1",
"lat": 51.046,
"lon": -114.068,
"r": [
"Megan Kolmatiski"
],
"b": 1
}
]
},
{
"id": "r2",
"name": "Route 2 \u00b7 SE, South & Beltline",
"on": true,
"crew": [
"sally"
],
"stops": [
{
"id": "s2_0",
"n": "Earls Tin Palace",
"a": "2401 4 Street SW, Calgary, AB T2S 1X5",
"lat": 51.0305,
"lon": -114.069,
"r": [
"Diana Alvira",
"Sara Hubenig"
],
"b": 1
},
{
"id": "s2_1",
"n": "Riverpark Properties",
"a": "999 8 Street SW, Calgary, AB T2R 1J5",
"lat": 51.043,
"lon": -114.081,
"r": [
"Natalie Moore (Suite 445)"
],
"b": 1
},
{
"id": "s2_2",
"n": "Cadillac Fairview (Chinook)",
"a": "6455 Macleod Trail SW, Calgary, AB T2H 0K8",
"lat": 50.998,
"lon": -114.073,
"r": [
"Chris Smith (Suite B1)",
"CF Chinook Team"
],
"b": 2
},
{
"id": "s2_3",
"n": "Avenue Living",
"a": "1201 Glenmore Trail SW, Calgary, AB T2V 4Y8",
"lat": 50.984,
"lon": -114.08,
"r": [
"Darcie Smith (Suite 400)"
],
"b": 1
},
{
"id": "s2_4",
"n": "Earls Southcentre",
"a": "Southcentre Mall, 100 Anderson Road SE, Calgary, AB",
"lat": 50.9575,
"lon": -114.068,
"r": [
"Gareth Smith",
"Grant Rauser",
"Casey Simmons"
],
"b": 1
},
{
"id": "s2_5",
"n": "Big 5 Condo",
"a": "6 Shawbrooke Place SW, Calgary, AB T2Y 3B8",
"lat": 50.903,
"lon": -114.075,
"r": [
"Bernice Lesiuk"
],
"b": 1
},
{
"id": "s2_6",
"n": "Earls 130th Ave + CRAFT Shepard (2 deliveries)",
"a": "5155 130 Avenue SE, Calgary, AB T2Z 0N3",
"lat": 50.93,
"lon": -113.983,
"r": [
"Nicole Kirkwood (Earls, #200)",
"Sara Copeland (CRAFT, #100)"
],
"b": 2
},
{
"id": "s2_7",
"n": "Brunswick Lift Rentals",
"a": "10403 50 Street SE, Calgary, AB T2C 3E3",
"lat": 50.95,
"lon": -113.99,
"r": [
"Brad Turton"
],
"b": 1
},
{
"id": "s2_8",
"n": "All Floors",
"a": "4950 110 Avenue SE, Calgary, AB T2C 5H2",
"lat": 50.944,
"lon": -113.993,
"r": [
"Douglas Houssin"
],
"b": 1
},
{
"id": "s2_9",
"n": "EECOL Electric",
"a": "11004 48 Street SE, Calgary, AB T2C 3E1",
"lat": 50.943,
"lon": -113.996,
"r": [
"Daina Wasdal",
"Cliff & Team"
],
"b": 1
},
{
"id": "s2_10",
"n": "Wajax Power Systems",
"a": "4343 114 Avenue SE, Calgary, AB T2Z 3M5",
"lat": 50.94,
"lon": -114.003,
"r": [
"Tony Hodgins",
"Isabel Caldera Semprun",
"Steven Thomas",
"Kevin Wakeford"
],
"b": 1
},
{
"id": "s2_11",
"n": "Fleet Products Building",
"a": "3319 114 Avenue SE, Calgary, AB T2Z 3X2",
"lat": 50.94,
"lon": -114.018,
"r": [
"Ryan Miller"
],
"b": 1
},
{
"id": "s2_12",
"n": "Lehan Holdings",
"a": "9937 Fairmount Drive SE, Calgary, AB T2J 0S2",
"lat": 50.955,
"lon": -114.058,
"r": [
"Kathryn Edmunds"
],
"b": 1
},
{
"id": "s2_13",
"n": "Fidelity Manufacturing",
"a": "6620 36 Street SE, Calgary, AB T2C 2G4",
"lat": 50.987,
"lon": -114.013,
"r": [
"Michael Benzaquen"
],
"b": 1
}
]
}
]
};

// Shortest-ish loop from the shop: nearest neighbour, then 2-opt. Stops with no map point keep their place at the end.
export function giftBestOrder(stops) {
  const has = stops.filter(s => s.lat != null && s.lon != null), none = stops.filter(s => !(s.lat != null && s.lon != null));
  const P = [GIFT_SHOP, ...has], d = (a, b) => Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 70);
  const len = t => t.reduce((x, k, i) => i ? x + d(P[t[i - 1]], P[k]) : x, 0);
  let t = [0]; const left = new Set(has.map((_, i) => i + 1));
  while (left.size) { const last = P[t[t.length - 1]]; let best = null; for (const k of left) if (best == null || d(last, P[k]) < d(last, P[best])) best = k; t.push(best); left.delete(best); }
  t.push(0);
  for (let imp = true; imp;) { imp = false; for (let i = 1; i < t.length - 2; i++) for (let k = i + 1; k < t.length - 1; k++) { const nt = [...t.slice(0, i), ...t.slice(i, k + 1).reverse(), ...t.slice(k + 1)]; if (len(nt) < len(t) - 1e-9) { t = nt; imp = true; } } }
  return [...t.slice(1, -1).map(k => P[k]), ...none];
}
// Rough time: road km (straight line × 1.3) at 42 km/h, 6 min a stop, 1.5 min for each extra box.
export function giftEst(stops) {
  const pts = [GIFT_SHOP, ...stops.filter(s => s.lat != null && s.lon != null), GIFT_SHOP], d = (a, b) => Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 70);
  let km = 0; for (let i = 1; i < pts.length; i++) km += d(pts[i - 1], pts[i]); km *= 1.3;
  const min = km / 42 * 60 + stops.length * 6 + stops.reduce((a, s) => a + Math.max(0, (+s.b || 1) - 1), 0) * 1.5;
  return { km: Math.round(km), min: Math.round(min / 5) * 5 };
}
export const giftBoxes = stops => stops.reduce((a, s) => a + (+s.b || 1), 0);
export const giftFor = (doc, me) => { const on = ((doc || GIFT_DEFAULT).routes || []).filter(r => r.on && (r.stops || []).length); return me ? on.filter(r => !(r.crew || []).length || r.crew.includes(me)) : on; };
// Put one new stop in the spot that adds the least driving, without changing the order of the others.
export function giftInsert(stops, s) {
  if (s.lat == null || s.lon == null) return [...stops, s];
  const d = (a, b) => (a.lat == null || b.lat == null) ? 0 : Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 70);
  const P = [GIFT_SHOP, ...stops, GIFT_SHOP]; let best = 0, cost = Infinity;
  for (let i = 0; i < P.length - 1; i++) { const c = d(P[i], s) + d(s, P[i + 1]) - d(P[i], P[i + 1]); if (c < cost) { cost = c; best = i; } }
  return [...stops.slice(0, best), s, ...stops.slice(best)];
}
