// JW App FLHAs (the crews' phone app before Nektar, March to August 2026), brought in from its Word export.
// Each "SITE SPECIFIC HAZARD ASSESSMENT" table in the .docx becomes one record in nlog with kind 'jw', so it counts in COR stats
// (FLHAs → JW App) and prints in the HL report style with the logo. Hazards and controls were fixed in the JW App, so every form ticks the same ones.
import { $, esc, toast, errText } from './common.js';
import { header, printDoc } from './printkit.js';

/* ---------- Read a .docx in the browser (a zip of XML files) ---------- */
async function unzipEntry(buf, name, bin) {
  const v = new DataView(buf), u8 = new Uint8Array(buf);
  let e = -1; for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('That isn’t a Word (.docx) file.');
  let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true), dec = new TextDecoder();
  for (let k = 0; k < n; k++) {
    const meth = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
    const fn = dec.decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    if (fn !== name) continue;
    const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), data = u8.subarray(start, start + csize);
    if (meth === 0) return bin ? data.slice() : dec.decode(data);
    if (typeof DecompressionStream === 'undefined') throw new Error('This browser can’t open Word files. Try Chrome, Edge or Safari.');
    const s = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return bin ? new Uint8Array(await new Response(s).arrayBuffer()) : await new Response(s).text();
  }
  if (bin) return null;
  throw new Error('That Word file has no document in it.');
}
// Tables → rows → cells (each cell once): its text (paragraphs joined with new lines), and cell.img = pictures in it (signatures) as data URLs.
export async function docxTables(file) {
  const buf = await file.arrayBuffer(), xml = await unzipEntry(buf, 'word/document.xml');
  const rels = {}; try { const rx = await unzipEntry(buf, 'word/_rels/document.xml.rels'); for (const m of rx.matchAll(/<Relationship\b[^>]*>/g)) { const id = (m[0].match(/Id="([^"]+)"/) || [])[1], tg = (m[0].match(/Target="([^"]+)"/) || [])[1]; if (id && tg) rels[id] = tg; } } catch (e) {}
  const media = {}, pic = async id => { const tg = rels[id]; if (!tg || !/\.(png|jpe?g|gif)$/i.test(tg)) return null; if (!(id in media)) { const b = await unzipEntry(buf, 'word/' + tg.replace(/^\.?\//, ''), true); let bs = ''; if (b) for (let i = 0; i < b.length; i += 8192) bs += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); media[id] = b ? `data:image/${/png$/i.test(tg) ? 'png' : /gif$/i.test(tg) ? 'gif' : 'jpeg'};base64,${btoa(bs)}` : null; } return media[id]; };
  const doc = new DOMParser().parseFromString(xml, 'application/xml'), W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const kids = (el, tag) => [...el.childNodes].filter(x => x.namespaceURI === W && x.localName === tag);
  const txt = el => [...el.getElementsByTagNameNS(W, 'p')].map(p => [...p.getElementsByTagNameNS(W, '*')].map(x => x.localName === 't' ? x.textContent : x.localName === 'tab' ? ' ' : x.localName === 'br' ? '\n' : '').join('')).join('\n').trim();
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
  const out = [];
  for (const t of doc.getElementsByTagNameNS(W, 'tbl')) { const rows = [];
    for (const r of kids(t, 'tr')) { const cells = [];
      for (const c of kids(r, 'tc')) { const cell = new String(txt(c)); cell.img = [];
        for (const b of c.getElementsByTagNameNS(A, 'blip')) { const u = await pic(b.getAttributeNS(R, 'embed')); if (u) cell.img.push(u); }
        cells.push(cell); }
      rows.push(cells); }
    out.push(rows); }
  return out;
}

/* ---------- One JW App form ---------- */
const ticked = s => /^[☑☒✔✓■]/.test(s.trim()), clean = s => s.replace(/^[☑☒☐✔✓■□]\s*/, '').trim();
export function parseJW(tables) {
  const out = [];
  for (const t of tables) {
    const cells = t.flat(), all = cells.map(String).join('\n');
    if (!/SITE SPECIFIC HAZARD ASSESSMENT/i.test(all)) continue;
    const site = (all.match(/Job Site:\s*([^\n]+)/i) || [])[1] || '', day = (all.match(/Job date:\s*(\d{4}-\d{2}-\d{2})/i) || [])[1] || '';
    if (!day) continue;
    const lines = cells.flatMap(c => String(c).split('\n')).map(s => s.trim()).filter(Boolean);
    const tasks = lines.filter(l => ticked(l) && /Job Tasks:/i.test(l)).map(clean);
    const other = ((all.match(/Other Job Tasks:\s*([^\n]*)/i) || [])[1] || '').trim();
    const ppe = lines.filter(l => ticked(l) && /protection|vest|PPE/i.test(l)).map(clean).join('; ');
    const ppeOther = ((all.match(/^Other:[ \t]*([^\n]*)/im) || [])[1] || '').trim();
    // Hazard rows: [☑ hazard, control, (control again in a merged cell)]
    const hazards = []; t.forEach(r => { const h = String(r[0] || ''); if (ticked(h) && !/Job Tasks|protection/i.test(h) && !/Same as previous/i.test(h)) hazards.push({ h: clean(h), c: String(r.slice(1).find(x => String(x)) || '').trim() }); });
    const same = lines.some(l => ticked(l) && /Same as previous/i.test(l));
    const erp = ((all.match(/Emergency Response Plan:\s*([^\n]*)/i) || [])[1] || '').trim();
    const wc = cells.filter(c => /^\d\.\s*\S/.test(String(c)) && String(c).replace(/^\d\.\s*/, '').trim());
    const crew = wc.map(c => String(c).replace(/^\d\.\s*/, '').trim()), crewSig = wc.map(c => (c.img && c.img[0]) || '');
    const sc = cells.find(c => /^Sign:/i.test(String(c).trim())), supSig = (sc && sc.img && sc.img[0]) || '';
    const solo = !crew.length || crew.every(c => /^solo$/i.test(c));
    const supervisor = ((all.match(/Print:\s*([^\n]+)/i) || [])[1] || '').trim();
    out.push({ day, site: site.trim(), tasks, other, ppe: [ppe, ppeOther].filter(Boolean).join('; '), hazards, same, erp, crew: solo ? [] : crew, crewSig: solo ? [] : crewSig, supSig, solo, supervisor });
  }
  return out;
}
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) >>> 0; return h.toString(36); };
const noonOf = k => new Date(k + 'T12:00').getTime();
const dl = k => new Date(k + 'T12:00').toLocaleDateString('en-CA', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
const norm = s => String(s || '').toLowerCase().replace(/\b(calgary|alberta|ab|canada|ca|county|south(east|west)?|north(east|west)?|street|st|avenue|ave|drive|dr|trail|tr|road|rd)\b/g, '').replace(/[^a-z0-9]/g, '');
function siteFor(addr, sites) {
  const a = norm(addr.split(',').slice(0, 2).join(' ')), num = (addr.match(/\d+/) || [])[0];
  if (!a || !num) return null;
  return sites.find(s => (Array.isArray(s.addresses) ? s.addresses : String(s.addresses || '').split(/\n|;/)).concat([s.address || '']).some(x => { const b = norm(String(x).split(',').slice(0, 2).join(' ')); return b && (b === a || (b.startsWith(num) && (a.startsWith(b) || b.startsWith(a)))); })) || null;
}

/* ---------- Bring them in (owner, from COR stats) ---------- */
export function importJW(ctx, done) {
  const d = ctx.dialog('📥 JW App FLHAs', `<p class="small muted" style="margin-top:0">FLHAs the crews did in the JW App (before Nektar), from its Word export. Pick the .docx; you see every form before anything is saved. Bringing in the same file again doesn’t make doubles.</p>
    <label class="btn primary">📄 Pick the Word file(s)<input type="file" id="jwF" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" multiple hidden></label><div id="jwOut" style="margin-top:10px"></div>`, [{ label: 'Close' }]);
  const el = d.el || document;
  $('#jwF', el).onchange = async e => {
    const files = [...e.target.files]; e.target.value = ''; if (!files.length) return; const box = $('#jwOut', el); box.innerHTML = '⏳ Reading…';
    try {
      let forms = []; for (const f of files) forms = forms.concat(parseJW(await docxTables(f)).map(x => ({ ...x, file: f.name })));
      if (!forms.length) { box.innerHTML = '<div class="banner warn small">No JW App FLHAs found in that file (looking for “SITE SPECIFIC HAZARD ASSESSMENT” forms with a job date).</div>'; return; }
      const sites = Object.values(ctx.sites() || {}), seen = {};
      forms.forEach(x => { const base = 'jw-' + x.day + '-' + hash([x.site, x.supervisor, x.crew.join('|')].join('~')); seen[base] = (seen[base] || 0) + 1; x.id = base + (seen[base] > 1 ? '-' + seen[base] : ''); const s = siteFor(x.site, sites); x.siteId = s ? s.id : null; x.siteName = s ? s.name : ''; });
      forms.sort((a, b) => a.day.localeCompare(b.day));
      const have = new Set((await ctx.backend.list('nlog', [['day', '>=', forms[0].day], ['day', '<=', forms[forms.length - 1].day]])).filter(x => x.kind === 'jw').map(x => x.id));
      const byM = {}; forms.forEach(x => { const m = x.day.slice(0, 7); byM[m] = (byM[m] || 0) + 1; });
      const nNew = forms.filter(x => !have.has(x.id)).length, noSite = forms.filter(x => !x.siteId).length;
      box.innerHTML = `<p><b>${forms.length} FLHA${forms.length === 1 ? '' : 's'}</b> · ${Object.entries(byM).map(([m, n]) => `${new Date(m + '-15T12:00').toLocaleDateString('en-CA', { month: 'long', year: 'numeric' })}: ${n}`).join(' · ')}${have.size ? ` · <b>${forms.length - nNew}</b> already in the app (they’re updated, not doubled)` : ''}</p>
        ${noSite ? `<p class="small muted">${noSite} address${noSite === 1 ? '' : 'es'} didn’t match a site in the app: they’re kept with the address as written.</p>` : ''}
        <div class="tscroll" style="max-height:46vh"><table class="t small"><thead><tr><th>Date</th><th>Site</th><th>Supervisor</th><th>Workers</th><th>Hazards</th><th>Signed</th></tr></thead><tbody>${forms.map(x => `<tr${have.has(x.id) ? ' class="muted"' : ''}><td style="white-space:nowrap">${esc(x.day)}</td><td>${esc(x.siteName || x.site)}${x.siteName ? `<div class="muted">${esc(x.site)}</div>` : ''}</td><td>${esc(x.supervisor)}</td><td>${x.solo ? '<i>Solo</i>' : esc(x.crew.join(', '))}</td><td>${x.hazards.length}</td><td>${[x.supSig, ...x.crewSig].filter(Boolean).length} of ${1 + x.crew.length}</td></tr>`).join('')}</tbody></table></div>
        <button class="btn primary" type="button" id="jwSave" style="margin-top:10px">Save ${forms.length} JW App FLHA${forms.length === 1 ? '' : 's'}</button>`;
      $('#jwSave', el).onclick = async () => {
        const by = ctx.me ? ctx.me() : '', at = Date.now();
        const docs = forms.map(x => ['nlog/' + x.id, { kind: 'jw', src: 'JW App', day: x.day, at: noonOf(x.day), by: x.supervisor, job: x.siteName || x.site, site: x.site, siteId: x.siteId,
          d: { tasks: x.tasks, other: x.other, ppe: x.ppe, hazards: x.hazards, same: x.same, erp: x.erp, crew: x.crew, crewSig: x.crewSig, supSig: x.supSig, solo: x.solo, supervisor: x.supervisor }, imported: { from: x.file, by, at } }]);
        try { for (let i = 0; i < docs.length; i += 200) await ctx.backend.batch(docs.slice(i, i + 200).map(([path, data]) => ({ op: 'set', path, data })));
          toast(`✓ ${docs.length} JW App FLHA${docs.length === 1 ? '' : 's'} saved`); d.close(); done && done(); } catch (err) { toast('Couldn’t save: ' + errText(err), 'bad'); } };
    } catch (err) { box.innerHTML = `<div class="banner bad small">${esc(errText(err))}</div>`; }
  };
}

/* ---------- Print: one per page in the HL style, or a list ---------- */
function jwPage(x, co) {
  const d = x.d || {}, kv = rows => `<table><tbody>${rows.filter(r => r[1]).map(([k, v]) => `<tr><th style="width:26%">${esc(k)}</th><td>${v}</td></tr>`).join('')}</tbody></table>`;
  return `<section class="pg page">${header('FIELD LEVEL HAZARD ASSESSMENT', `${esc(x.job || x.site || '')} · ${esc(dl(x.day))}`, co)}
    ${kv([['Date', esc(dl(x.day))], ['Job site', esc(x.site || '') + (x.job && x.job !== x.site ? `<div class="muted">${esc(x.job)}</div>` : '')], ['Supervisor', esc(d.supervisor || x.by || '')], ['Workers', d.solo ? 'Supervisor working solo' : esc((d.crew || []).join(', '))]])}
    <h2>Job tasks</h2>${kv([['Tasks', esc((d.tasks || []).join('; '))], ['Other tasks', esc(d.other || '')], ['PPE', esc(d.ppe || '')]])}
    <h2>Hazards and controls</h2>${(d.hazards || []).length ? `<table><thead><tr><th style="width:40%">Hazard</th><th>Actions / controls</th></tr></thead><tbody>${d.hazards.map(h => `<tr><td>${esc(h.h)}</td><td>${esc(h.c || '')}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">None ticked.</p>'}
    ${d.erp ? `<h2>Emergency response plan</h2><p>${esc(d.erp)}</p>` : ''}
    <h2>Workers and supervisor</h2><table><thead><tr><th style="width:40%">Name</th><th>Signature</th></tr></thead><tbody>
      ${(d.crew || []).map((n, i) => `<tr><td>${esc(n)}</td><td>${(d.crewSig || [])[i] ? `<img src="${d.crewSig[i]}" alt="" style="max-height:44px;max-width:220px">` : ''}</td></tr>`).join('')}
      <tr><td><b>${esc(d.supervisor || x.by || '')}</b> <span class="muted">(supervisor${d.solo ? ', working solo' : ''})</span></td><td>${d.supSig ? `<img src="${d.supSig}" alt="" style="max-height:44px;max-width:220px">` : ''}</td></tr></tbody></table>
    <p class="foot">Done in the JW App (before the HL app and Nektar).</p></section>`;
}
export function printJW(list, asList, sub, co = {}) {
  if (!list.length) return; list = [...list].sort((a, b) => a.day.localeCompare(b.day) || String(a.job || '').localeCompare(String(b.job || '')));
  if (!asList) return printDoc(list.length === 1 ? `JW App FLHA ${list[0].day}` : `JW App FLHAs ${list[0].day} to ${list[list.length - 1].day}`, list.map(x => jwPage(x, co)).join(''));
  printDoc('JW App FLHA list', `<section class="pg">${header('FLHA RECORDS · JW APP', esc(sub || `${list.length} records`), co)}<table><thead><tr><th>Date</th><th>Job site</th><th>Supervisor</th><th>Workers</th><th>Hazards</th></tr></thead><tbody>${list.map(x => { const d = x.d || {}; return `<tr><td style="white-space:nowrap">${esc(dl(x.day))}</td><td>${esc(x.job || x.site || '')}</td><td>${esc(d.supervisor || x.by || '')}</td><td>${d.solo ? 'Solo' : esc((d.crew || []).join(', '))}</td><td>${esc((d.hazards || []).map(h => h.h).join('; '))}</td></tr>`; }).join('')}</tbody></table><p class="foot">Done in the JW App (before the HL app and Nektar).</p></section>`);
}
