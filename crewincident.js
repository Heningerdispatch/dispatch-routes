// Crew incident report on the HL crew app (⚠️ button). Mostly taps: what happened, when, where, who, injuries (mark them on a body drawing),
// vehicle damage (circle it on a truck or trailer drawing), conditions, photos, a few words, signature.
// It saves as an incident report (sforms, type 'incident', fromCrew: true) with the crew section filled in; the office finishes the rest
// (investigation, WCB, corrective actions) from Safety → Safety forms, where it shows as "New from crew".
import { $, $$, esc, toast, errText } from './common.js';
import { assetList, assetLabel } from './assets.js';

/* ---------- Drawings to mark on (simple line art, drawn for this app) ---------- */
const ST = 'fill="none" stroke="#333" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"';
const LB = t => `font-family="Arial" font-size="13" fill="#555" text-anchor="middle">${t}`;
export const SVG = {
  body: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 330"><rect width="360" height="330" fill="#fff"/>
    ${[90, 270].map((x, i) => `<g ${ST}><circle cx="${x}" cy="40" r="20"/><path d="M${x - 8} 60 v10 M${x + 8} 60 v10"/>
      <path d="M${x - 34} 74 q34 -10 68 0 l6 90 q-4 4 -10 2 l-8 -64 l-2 70 l6 120 q-8 6 -18 2 l-12 -110 l-12 110 q-10 4 -18 -2 l6 -120 l-2 -70 l-8 64 q-6 2 -10 -2 z"/>
      ${i ? `<path d="M${x - 14} 80 q14 30 28 0" stroke-dasharray="3 4"/>` : `<path d="M${x - 6} 46 q6 5 12 0"/><circle cx="${x - 7}" cy="36" r="1.6"/><circle cx="${x + 7}" cy="36" r="1.6"/>`}</g>
      <text x="${x}" y="322" ${LB(i ? 'BACK' : 'FRONT')}</text>`).join('')}
    <text x="20" y="160" ${LB('R')}</text><text x="160" y="160" ${LB('L')}</text><text x="200" y="160" ${LB('L')}</text><text x="340" y="160" ${LB('R')}</text></svg>`,
  truck: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 330"><rect width="420" height="330" fill="#fff"/>
    <g ${ST}><path d="M30 120 v-34 q0 -6 6 -6 h170 l40 -38 h70 q8 0 12 8 l26 36 h34 q10 0 12 10 v24 z"/><path d="M252 48 l-30 32 h106 l-24 -32 z"/><path d="M262 82 v38"/>
      <circle cx="88" cy="124" r="20"/><circle cx="88" cy="124" r="7"/><circle cx="318" cy="124" r="20"/><circle cx="318" cy="124" r="7"/><path d="M370 98 h18"/></g>
    <text x="210" y="160" ${LB('PASSENGER SIDE')}</text>
    <g ${ST}><rect x="30" y="185" width="360" height="100" rx="14"/><path d="M220 185 v100 M300 192 v86 M300 192 q40 0 70 20 v52 q-30 20 -70 22"/>
      <rect x="40" y="195" width="170" height="80" rx="4" stroke-dasharray="4 4"/><path d="M60 180 h40 M300 180 h40 M60 290 h40 M300 290 h40" stroke-width="6"/></g>
    <text x="20" y="240" ${LB('◀')}</text><text x="405" y="240" ${LB('▶')}</text><text x="210" y="312" ${LB('TOP VIEW: front at right, driver side at top')}</text></svg>`,
  trailer: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 330"><rect width="420" height="330" fill="#fff"/>
    <g ${ST}><path d="M40 70 h300 v50 h-300 z"/><path d="M340 100 l50 10 h10"/><circle cx="400" cy="110" r="5"/><path d="M40 70 l-20 50 h20"/>
      <circle cx="170" cy="126" r="18"/><circle cx="170" cy="126" r="6"/><circle cx="215" cy="126" r="18"/><circle cx="215" cy="126" r="6"/><path d="M60 70 v-10 h260 v10"/></g>
    <text x="210" y="165" ${LB('PASSENGER SIDE')}</text>
    <g ${ST}><rect x="40" y="190" width="300" height="90" rx="6"/><path d="M340 210 l50 25 l-50 25 M390 235 h12"/><circle cx="402" cy="235" r="5"/>
      <path d="M150 182 h45 M150 288 h45 M200 182 h40 M200 288 h40" stroke-width="7"/><path d="M40 200 l-18 0 v70 h18" stroke-dasharray="4 4"/></g>
    <text x="210" y="312" ${LB('TOP VIEW: hitch at right, driver side at top')}</text></svg>`,
};
const svgURL = k => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(SVG[k]);

// Canvas with the drawing behind; crews draw red circles/marks with a finger. Returns a PNG with the drawing and the marks.
function markPad(host, kind, prev) {
  host.innerHTML = `<canvas width="840" height="660" style="width:100%;aspect-ratio:840/660;border:1px solid var(--line);border-radius:8px;background:#fff;touch-action:none"></canvas>
    <div class="row" style="gap:8px;margin-top:4px"><span class="small muted" style="flex:1">Circle or mark with your finger.</span><button class="btn sm" type="button" data-mclr>Clear marks</button></div>`;
  const c = $('canvas', host), g = c.getContext('2d'), bg = new Image(); let marks = false;
  const base = () => { g.clearRect(0, 0, c.width, c.height); g.drawImage(bg, 0, 0, c.width, c.height); };
  bg.onload = () => { if (prev) { const im = new Image(); im.onload = () => { g.drawImage(im, 0, 0, c.width, c.height); marks = true; }; im.src = prev; } else base(); };
  bg.src = svgURL(kind);
  g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#d0021b';
  let on = false; const pt = e => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) * c.width / b.width, (e.clientY - b.top) * c.height / b.height]; };
  c.onpointerdown = e => { on = true; c.setPointerCapture(e.pointerId); const [x, y] = pt(e); g.beginPath(); g.moveTo(x, y); };
  c.onpointermove = e => { if (!on) return; const [x, y] = pt(e); g.lineTo(x, y); g.stroke(); marks = true; };
  c.onpointerup = c.onpointercancel = () => { on = false; };
  $('[data-mclr]', host).onclick = () => { marks = false; base(); };
  return { png: () => marks ? c.toDataURL('image/png') : '' };
}

/* ---------- The form ---------- */
const TYPES = [['injury', '🤕 Someone got hurt'], ['near', '⚠️ Near miss (nobody hurt, nothing damaged)'], ['vehicle', '🚚 Vehicle accident or damage'], ['equip', '🔧 Equipment or property damage'],
  ['spill', '🛢 Spill or chemical'], ['fire', '🔥 Fire'], ['harass', '🚫 Harassment or violence'], ['hazard', '🚧 A hazard I spotted (nothing happened yet)'], ['unsafe', '⛔ I refused unsafe work'], ['other', 'Something else']];
const HOW = ['Slip, trip or fall', 'Struck by or against something', 'Caught in or between', 'Lifting or overexertion', 'Hand tool or power tool', 'Vehicle or equipment', 'Chemical contact', 'Weather (cold, heat)', 'Other'];
const INJ = ['Cut or scrape', 'Bruise', 'Sprain or strain', 'Burn', 'Eye injury', 'Possible broken bone', 'Head injury', 'Back injury', 'Other'];
const TREAT = ['No treatment needed', 'First aid on site', 'Went to a clinic or doctor', 'Ambulance or hospital'];
const WEATHER = ['Clear', 'Snowing', 'Raining', 'Fog / poor visibility', 'Dark', 'Windy', 'Very cold', 'Hot'];
const GROUND = ['Dry', 'Wet', 'Icy', 'Snow-packed', 'Loose gravel / uneven'];
const CLS = { injury: 'Loss (injury, time, equipment or property)', vehicle: 'Loss (injury, time, equipment or property)', equip: 'Loss (injury, time, equipment or property)', near: 'Near Miss (no injury or damage but had potential)', harass: 'Harassment or violence', unsafe: 'Work refusals to unsafe work', hazard: 'Hazard report (unsafe condition or act)' };
const ITYPE = { vehicle: 'Vehicle accident', fire: 'Fire or evacuation', spill: 'Chemical or hazardous', equip: 'Equipment failure' };
const pad2 = n => String(n).padStart(2, '0');
const nowK = () => { const d = new Date(); return [`${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`, `${pad2(d.getHours())}:${pad2(d.getMinutes())}`]; };

export function crewIncident(ctx) {
  const me = ctx.people().find(p => p.id === ctx.me()) || {}, [dk, tk] = nowK();
  const F = { types: [], date: dk, time: tk, site: '', siteOther: '', who: [me.name].filter(Boolean), whoOther: '', hurt: '', how: [], inj: [], treat: '', unit: '', unit2: '', other: '', op: {}, weather: [], ground: [], ppe: '', ha: '', wit: [], witOther: '', desc: '', photos: [], sig: '' };
  const pads = {};
  const ov = document.createElement('div'); ov.className = 'pdfv'; document.body.appendChild(ov); document.body.style.overflow = 'hidden';
  const close = () => { ov.remove(); document.body.style.overflow = ''; };
  const sites = Object.values(ctx.sites() || {}).filter(s => s.name && !s.archived).sort((a, b) => a.name.localeCompare(b.name));
  const units = assetList().filter(a => a.unit && !/sold|retired/i.test(a.status || '')).sort((a, b) => String(a.unit).localeCompare(String(b.unit), undefined, { numeric: true }));
  const ppl = ctx.people().filter(p => p.active !== false).sort((a, b) => a.name.localeCompare(b.name));
  const chips = (key, opts, multi = true) => `<div class="chips">${opts.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o], on = multi ? F[key].includes(v) : F[key] === v; return `<button type="button" class="chip" data-ck="${key}" data-cv="${esc(v)}" data-multi="${multi ? 1 : ''}" aria-pressed="${on}">${esc(l)}</button>`; }).join('')}</div>`;
  const has = t => F.types.includes(t);
  function paint() {
    const y = $('.wrap', ov) ? $('.wrap', ov).scrollTop : 0;
    Object.entries(pads).forEach(([k, p]) => { const v = p.png(); if (v) F[k] = v; });
    ov.innerHTML = `<div class="pdfvh"><button class="btn sm" type="button" data-x>‹ Cancel</button><b class="pdfvt">⚠️ Report an incident or hazard</b></div>
    <div class="wrap ci" style="overflow:auto;flex:1;padding-bottom:110px">
      <p class="small muted" style="margin:10px 0 0">Tap what applies. The office follows up and finishes the report. If anyone is badly hurt, call 911 first.</p>
      <h3>What happened? <span class="req">*</span></h3>${chips('types', TYPES)}
      <h3>When? <span class="req">*</span></h3><div class="row" style="gap:8px"><input type="date" data-f="date" value="${esc(F.date)}" style="flex:1"><input type="time" data-f="time" value="${esc(F.time)}" style="flex:1"></div>
      <h3>Where? <span class="req">*</span></h3><select data-f="site"><option value="">Pick a site…</option><option ${F.site === 'Shop / yard' ? 'selected' : ''}>Shop / yard</option><option value="__other" ${F.site === '__other' ? 'selected' : ''}>Somewhere else (type it)</option>${sites.map(s => `<option ${F.site === s.name ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
        ${F.site === '__other' ? `<input data-f="siteOther" placeholder="Address or description" value="${esc(F.siteOther)}" style="margin-top:6px">` : ''}
      <h3>Who was involved?</h3>${chips('who', ppl.map(p => p.name))}<input data-f="whoOther" placeholder="Someone else (not an employee): name" value="${esc(F.whoOther)}" style="margin-top:6px">
      ${has('injury') ? `<div class="cisec"><h3>Injury</h3><p class="small muted" style="margin:0 0 4px">How did it happen?</p>${chips('how', HOW)}
        <p class="small muted" style="margin:10px 0 4px">What kind of injury?</p>${chips('inj', INJ)}
        <p class="small muted" style="margin:10px 0 4px">Where on the body? Circle it.</p><div id="padBody"></div>
        <p class="small muted" style="margin:10px 0 4px">Treatment</p>${chips('treat', TREAT, false)}</div>` : ''}
      ${has('vehicle') || has('equip') ? `<div class="cisec"><h3>${has('vehicle') ? 'Vehicle' : 'Equipment'}</h3><label class="f">Our unit</label><select data-f="unit"><option value="">Pick a unit…</option>${units.map(a => `<option value="${esc(a.unit)}" ${F.unit === a.unit ? 'selected' : ''}>${esc(a.unit)} · ${esc(assetLabel(a))}</option>`).join('')}</select>
        ${has('vehicle') ? `<label class="f">Trailer (if one)</label><select data-f="unit2"><option value="">No trailer</option>${units.filter(a => a.cat === 'Trailers').map(a => `<option value="${esc(a.unit)}" ${F.unit2 === a.unit ? 'selected' : ''}>${esc(a.unit)} · ${esc(assetLabel(a))}</option>`).join('')}</select>
          <p class="small muted" style="margin:10px 0 4px">Circle the damage on the truck</p><div id="padTruck"></div>
          ${F.unit2 ? '<p class="small muted" style="margin:10px 0 4px">Circle the damage on the trailer</p><div id="padTrailer"></div>' : ''}
          <p class="small muted" style="margin:10px 0 4px">Was another vehicle or person involved?</p>${chips('other', [['Yes', 'Yes'], ['No', 'No']], false)}
          ${F.other === 'Yes' ? `<div class="two"><div><label class="f">Their name</label><input data-op="name" value="${esc(F.op.name || '')}"></div><div><label class="f">Their phone</label><input data-op="phone" type="tel" value="${esc(F.op.phone || '')}"></div>
            <div><label class="f">Their licence plate</label><input data-op="plate" value="${esc(F.op.plate || '')}"></div><div><label class="f">Their insurance company</label><input data-op="ins" value="${esc(F.op.ins || '')}"></div></div>
            <p class="small muted">Tip: take photos of their licence, insurance card and plate below instead of typing.</p>` : ''}` : ''}</div>` : ''}
      <h3>Conditions</h3>${chips('weather', WEATHER)}<div style="height:6px"></div>${chips('ground', GROUND)}
      <div class="two" style="margin-top:6px"><div><h3>Wearing the right PPE?</h3>${chips('ppe', ['Yes', 'No'], false)}</div><div><h3>FLHA / hazard assessment done?</h3>${chips('ha', ['Yes', 'No'], false)}</div></div>
      <h3>Witnesses</h3>${chips('wit', ppl.filter(p => !F.who.includes(p.name)).map(p => p.name))}<input data-f="witOther" placeholder="Other witness: name and phone" value="${esc(F.witOther)}" style="margin-top:6px">
      <h3>Photos ${has('vehicle') || has('equip') ? '<span class="small muted">(damage, scene, other vehicle, their licence & insurance)</span>' : '<span class="small muted">(if any)</span>'}</h3>
        <div class="sfphotos">${F.photos.map((p, i) => `<figure><img src="${p}" alt="Photo ${i + 1}"><button class="link small" type="button" data-phx="${i}">Remove</button></figure>`).join('')}${F.photos.length < 6 ? '<label class="btn">📷 Add photos<input type="file" accept="image/*" multiple hidden data-ph></label>' : ''}</div>
      <h3>In a few words, what happened? <span class="req">*</span></h3><textarea data-f="desc" rows="3" placeholder="e.g. Backing out of the lot, the trailer clipped a light post. Tap the 🎤 on your keyboard to talk instead of typing.">${esc(F.desc)}</textarea>
      <h3>Your signature</h3><canvas id="ciSig" width="520" height="150" style="width:100%;aspect-ratio:520/150;border:1px solid var(--line);border-radius:8px;background:#fff;touch-action:none"></canvas><button class="link small" type="button" data-sclr>Clear</button>
    </div>
    <div class="pdfvf"><span class="small muted">The office finishes the rest.</span><button class="btn primary" type="button" data-send>Send to the office</button></div>`;
    $('.wrap', ov).scrollTop = y;
    for (const k of Object.keys(pads)) delete pads[k];
    if ($('#padBody', ov)) pads.bodyPng = markPad($('#padBody', ov), 'body', F.bodyPng);
    if ($('#padTruck', ov)) pads.truckPng = markPad($('#padTruck', ov), 'truck', F.truckPng);
    if ($('#padTrailer', ov)) pads.trailerPng = markPad($('#padTrailer', ov), 'trailer', F.trailerPng);
    // signature
    const c = $('#ciSig', ov), g = c.getContext('2d'); g.lineWidth = 2.4; g.lineCap = 'round'; g.strokeStyle = '#14202b';
    if (F.sig) { const im = new Image(); im.onload = () => g.drawImage(im, 0, 0); im.src = F.sig; }
    let on = false; const pt = e => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) * c.width / b.width, (e.clientY - b.top) * c.height / b.height]; };
    c.onpointerdown = e => { on = true; c.setPointerCapture(e.pointerId); const [x, yy] = pt(e); g.beginPath(); g.moveTo(x, yy); };
    c.onpointermove = e => { if (!on) return; const [x, yy] = pt(e); g.lineTo(x, yy); g.stroke(); F.sig = c.toDataURL('image/png'); };
    c.onpointerup = c.onpointercancel = () => { on = false; };
    $('[data-sclr]', ov).onclick = () => { g.clearRect(0, 0, c.width, c.height); F.sig = ''; };
  }
  ov.addEventListener('input', e => { const el = e.target; if (el.dataset.f) { F[el.dataset.f] = el.value; if (el.dataset.f === 'site' || el.dataset.f === 'unit2') paint(); } if (el.dataset.op) F.op[el.dataset.op] = el.value; });
  ov.addEventListener('change', e => { const el = e.target; if ('ph' in el.dataset) { const files = [...el.files].slice(0, 6 - F.photos.length);
    Promise.all(files.map(f => new Promise(res => { const img = new Image(), u = URL.createObjectURL(f); img.onload = () => { const s = Math.min(1, 1100 / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = img.width * s; cv.height = img.height * s; cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u); res(cv.toDataURL('image/jpeg', 0.6)); }; img.onerror = () => res(null); img.src = u; })))
      .then(ps => { F.photos.push(...ps.filter(Boolean)); paint(); }); } });
  ov.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if ('x' in b.dataset) { if (F.types.length || F.desc) { if (!confirm('Cancel this report? What you’ve entered will be lost.')) return; } return close(); }
    if (b.dataset.ck) { const k = b.dataset.ck, v = b.dataset.cv; if (b.dataset.multi) F[k] = F[k].includes(v) ? F[k].filter(x => x !== v) : [...F[k], v]; else F[k] = F[k] === v ? '' : v;
      if (['types', 'other'].includes(k)) paint(); else b.setAttribute('aria-pressed', b.dataset.multi ? F[k].includes(v) : F[k] === v); if (!b.dataset.multi) $$(`[data-ck="${k}"]`, ov).forEach(x => x.setAttribute('aria-pressed', F[k] === x.dataset.cv)); return; }
    if (b.dataset.phx != null) { F.photos.splice(+b.dataset.phx, 1); paint(); return; }
    if ('send' in b.dataset) {
      Object.entries(pads).forEach(([k, p]) => { F[k] = p.png(); });
      const where = F.site === '__other' ? F.siteOther.trim() : F.site;
      if (!F.types.length) return toast('Tap what happened', 'bad'); if (!where) return toast('Pick where it happened', 'bad'); if (!F.desc.trim()) return toast('Add a few words about what happened', 'bad');
      b.disabled = true; b.textContent = 'Sending…';
      const asset = units.find(a => a.unit === F.unit), tl = TYPES.filter(([k]) => F.types.includes(k)).map(([, l]) => l.replace(/^\S+\s/, ''));
      const cls = [...new Set(F.types.map(t => CLS[t]).filter(Boolean))], itype = [...new Set([...F.types.map(t => ITYPE[t]).filter(Boolean), ...(F.how.includes('Slip, trip or fall') ? ['Slip / Trip / Fall'] : []), ...(F.how.includes('Lifting or overexertion') ? ['Over exertion or repetitive strain'] : [])])];
      if (F.types.includes('other') || F.types.includes('spill') && !cls.length) cls.push('Other');
      const people = [...F.who, ...(F.whoOther.trim() ? [F.whoOther.trim()] : [])];
      const data = {
        fromCrew: true, crewTypes: tl, rep: me.name || '', drep: nowK()[0], date: F.date, itime: F.time, iloc: where, cond: [...F.weather, ...F.ground].join(', '), ppe: F.ppe, ha: F.ha,
        invl: people.map(n => ({ name: n })), cls, itype,
        ...(F.types.includes('injury') ? { injury: [F.inj.join(', '), F.how.length ? 'How: ' + F.how.join(', ') : ''].filter(Boolean).join('. '), injSketch: F.bodyPng || '',
          aid: { 'First aid': F.treat === 'First aid on site' ? 'Yes, first aid on site' : '', 'Family doctor or clinic': F.treat === 'Went to a clinic or doctor' ? 'Yes' : '', 'Ambulance or hospital': F.treat === 'Ambulance or hospital' ? 'Yes' : '' }, treat: F.treat } : {}),
        ...(F.types.includes('vehicle') ? { veh: 'Yes', cvDriver: me.name || '', cvUnit: F.unit, cvPlate: (asset && asset.plate) || '', cvMake: asset ? assetLabel(asset) : '', cvVin: (asset && asset.vin) || '', trailerUnit: F.unit2,
          truckPng: F.truckPng || '', trailerPng: F.trailerPng || '', opDriver: F.op.name || '', opPhone: F.op.phone || '', opPlate: F.op.plate || '', opIns: F.op.ins || '', otherInvolved: F.other } : { veh: 'No' }),
        ...(F.types.includes('equip') && F.unit ? { prop: `Unit ${F.unit}${asset ? ' (' + assetLabel(asset) + ')' : ''}` } : {}),
        wit: [...F.wit.map(n => ({ name: n, phone: '' })), ...(F.witOther.trim() ? [{ name: F.witOther.trim(), phone: '' }] : [])], desc: F.desc.trim(), photos: F.photos,
        attach: F.photos.length ? ['Photos'] : [], invSig: [{ name: me.name || '', sig: F.sig || '' }], prepSig: F.sig || '' };
      const title = [tl[0], where].filter(Boolean).join(' · ');
      if (JSON.stringify(data).length > 900000) { b.disabled = false; b.textContent = 'Send to the office'; return toast('Too big to send: remove a photo or two', 'bad'); }
      try { await ctx.backend.set('sforms/' + ctx.backend.newId('sforms'), { type: 'incident', data, title, by: ctx.me(), byName: me.name || '', at: Date.now(), upd: Date.now() });
        ov.innerHTML = `<div class="wrap" style="padding-top:30px"><div class="card" style="text-align:center"><div style="font-size:2.6rem">✅</div><h2>Sent to the office</h2><p>Thanks${me.name ? ', ' + esc(me.name.split(' ')[0]) : ''}. The office will follow up with you.${F.types.includes('injury') ? ' Get first aid or medical help if you need it.' : ''}</p><button class="btn primary" type="button" data-x>Done</button></div></div>`;
        $('[data-x]', ov).onclick = close;
      } catch (err) { toast(errText(err), 'bad'); b.disabled = false; b.textContent = 'Send to the office'; }
    }
  });
  paint();
}
