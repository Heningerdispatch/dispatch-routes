// Safety documents: the HSE manual, policies, procedures, SDS sheets. Office uploads them (Safety → Documents); crews read them on the HL crew app
// (📘 button), with a table of contents, search, and "read and sign" when the office asks for it.
// sdocs/{id} = { title, cat, fileId, parts, size, pages, ver, date, toc: [[page, title, section]], sign: 'none'|'all'|'crew', signAt, by, at }
// sdocsigs/{docId}_{ver}_{personId} = { docId, ver, pid, name, sig, at }
import { $, $$, esc, toast, errText, twoTap } from './common.js';
import { putFile, fileURL, delFile } from './filestore.js';

export const DOC_CATS = ['Safety manual', 'Policies', 'Safe operating procedures (SOPs)', 'Safe work practices (SWPs)', 'Hazard assessments', 'Emergency response', 'SDS sheets', 'Forms', 'Other'];
const DAYK = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dLong = k => k ? new Date(k + 'T12:00').toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' }) : '';

/* Contents of Heninger's HSE Manual 2026 (241 pages), read from the PDF. Used when a 241-page manual is uploaded; editable in the office. */
const S1 = '1. Policies', S2 = '2. Training & first aid', S3 = '3. Hazard assessments', S4 = '4. Safe operating procedures (SOPs)', S5 = '5. Safe work practices (SWPs)', S6 = '6. Emergency response & incidents', S7 = '7. Preventative maintenance', S8 = '8. Work site inspections', S9 = '9. Quiz', S10 = '10. Forms';
export const HSE_TOC = [
  [3, 'Message from the President', S1], [4, 'Health and Safety Policy', S1], [5, 'Safety Rules and General Safety Guidelines', S1], [6, 'Worker Safety Rights', S1], [7, 'Disciplinary Policy', S1],
  [9, 'Workplace Harassment and Violence Prevention Policy', S1], [12, 'Drug and Alcohol Policy', S1], [13, 'Visitors', S1], [14, 'Climate & Environmental Policy', S1],
  [16, 'Training & Communication Policy', S2], [18, 'Public Protection Policy & Procedure', S2], [19, 'Vehicle & Equipment Policy', S2], [20, 'First Aid Policy', S2], [22, 'WHMIS Awareness', S2],
  [24, 'Risk and Hazard Assessment Policy', S3], [27, 'Formal Hazard Assessment – Task Inventory', S3], [28, 'FHA: Equipment Maintenance', S3], [29, 'FHA: Landscape Construction – Laying Sod', S3], [32, 'FHA: Landscape Construction – Spreading Materials', S3],
  [35, 'FHA: Landscape Construction – Tree Planting', S3], [38, 'FHA: Landscape Construction – Tree Pruning & Removal', S3], [40, 'FHA: Office and Administration Tasks', S3], [42, 'FHA: Operating a Forklift', S3], [44, 'FHA: Operating a Loader', S3],
  [46, 'FHA: Operating a Skid Steer', S3], [48, 'FHA: Snow Removal Using Heavy Equipment', S3], [50, 'FHA: Snow Removal – Manual', S3], [52, 'FHA: Snow Removal Using Plow Truck', S3], [54, 'FHA: Snow Removal – Sanding Truck', S3],
  [56, 'FHA: Spring Clean Up', S3], [59, 'FHA: Summer Maintenance – Garden Beds', S3], [61, 'FHA: Summer Maintenance – Grass Cutting', S3], [63, 'FHA: Summer Maintenance – Watering Flowers', S3], [65, 'FHA: Visiting a Job Site', S3],
  [66, 'FHA: Working from Home', S3], [67, 'FHA: Working with Cement', S3],
  [68, 'SOP list', S4], [70, 'SOP 0001 Fueling Vehicles & Equipment', S4], [72, 'SOP 0002 Ground Disturbance', S4], [75, 'SOP 0003 Handling Cement', S4], [78, 'SOP 0004 Handling Chemicals and WHMIS', S4], [81, 'SOP 0005 Information Handling and Cybersecurity', S4],
  [83, 'SOP 0006 Loading and Unloading Equipment', S4], [86, 'SOP 0007 Lockout and Tagout (LOTO)', S4], [89, 'SOP 0008 Mixing Gas with 2-Stroke Oil', S4], [92, 'SOP 0009 Operating a Lawn Mower', S4], [95, 'SOP 0010 Operating a De-Thatcher', S4],
  [98, 'SOP 0011 Operating a Gravely Snow Sweeper', S4], [101, 'SOP 0012 Operating a Loader', S4], [104, 'SOP 0013 Operating a Sand Truck', S4], [107, 'SOP 0014 Operating a Skid Steer', S4], [110, 'SOP 0015 Operating a Snow Blower', S4],
  [113, 'SOP 0016 Operating a Snow Plow Truck', S4], [116, 'SOP 0017 Operating a Sod Cutter', S4], [119, 'SOP 0018 Operating a Water Truck', S4], [122, 'SOP 0019 Operating an Excavator', S4], [125, 'SOP 0020 Sharpening Lawnmower Blades', S4],
  [127, 'SOP 0021 Using Electrical Tools', S4], [130, 'SOP 0022 Using Garden Tools', S4], [134, 'SOP 0023 Using Snow Removal Tools', S4], [137, 'SOP 0024 Working Near Overhead Powerlines', S4], [140, 'SOP 0025 Working During a Pandemic Situation', S4],
  [143, 'SOP 0026 Operating a Vehicle', S4], [146, 'SOP 0027 Spotters & Flaggers', S4], [149, 'SOP 0028 Tree Maintenance – Planting, Removal, Trimming', S4],
  [152, 'SWP list', S5], [153, 'SWP 0001 3 Point Contact', S5], [155, 'SWP 0002 Avoiding Entrapment, Crushing, and Pinch Points', S5], [158, 'SWP 0003 Cargo Securement', S5], [161, 'SWP 0004 Defensive Driving & Traffic Management', S5],
  [164, 'SWP 0005 Fatigue Management', S5], [167, 'SWP 0006 Personal Protective Equipment', S5], [170, 'SWP 0007 Safe Lifting Techniques', S5], [172, 'SWP 0008 Situational Awareness', S5], [175, 'SWP 0009 Working Around Trenches and Excavations', S5],
  [178, 'SWP 0010 Working Alone', S5], [181, 'SWP 0011 Working in Extreme Temperatures', S5], [184, 'SWP 0012 Fire Extinguishers', S5], [186, 'SWP 0013 Biological Hazards', S5], [189, 'SWP 0014 Electrical Safety', S5],
  [192, 'Emergency Response Plan', S6], [195, 'Incident Investigation Policy & Procedure', S6], [197, 'Injury Case Management & Return to Work', S6],
  [199, 'Preventative Maintenance Policy & Procedure', S7], [202, 'Small Tool Maintenance Policy', S7], [204, 'Work Site Inspections Policy & Procedure', S8],
  [206, 'Health and Safety Training Quiz', S9],
  [216, 'Forms', S10], [217, 'Written Warning Report', S10], [218, 'Visitor Log', S10], [219, 'Formal Hazard Assessment Instructions', S10], [220, 'Hierarchy of Controls', S10], [221, 'Formal Hazard Assessment Form', S10],
  [222, 'Site Specific Hazard Assessment', S10], [223, 'Emergency Response Drill Record', S10], [224, 'Incident Report', S10], [227, 'Incident Investigation', S10], [230, 'Witness Statement', S10],
  [233, 'Vehicle Maintenance Inspection Checklist', S10], [235, 'Skid Steer / Loader Maintenance Inspection Checklist', S10], [237, 'Mower / Snow Blower Maintenance Inspection Checklist', S10],
  [238, 'Trimmer / Blower / Push Mower Maintenance Checklist', S10], [239, 'Pre-Use Inspection', S10], [240, 'Work Site Inspection Form', S10], [241, 'Worker Orientation Checklist', S10]];

const D = { list: [], sigs: [], ctx: null };
const isCrew = p => !!p && (['crew', 'shop'].includes(p.group) || (!p.group && p.role !== 'admin'));
const mustSign = (d, p) => !!p && p.active !== false && (d.sign === 'all' || (d.sign === 'crew' && isCrew(p)));
const signedBy = (d, pid) => D.sigs.find(s => s.docId === d.id && s.ver === (d.ver || 1) && s.pid === pid);
export const docTodo = (people) => D.list.filter(d => d.sign && d.sign !== 'none').flatMap(d => people.filter(p => mustSign(d, p) && !signedBy(d, p.id)).map(p => ({ d, p })));

/* ---------- Office ---------- */
export function initDocs(ctx) {
  D.ctx = ctx;
  ctx.unsubs.push(ctx.backend.watchList('sdocs', [], ds => { D.list = ds; if (['sdocs', 'sdash'].includes(ctx.tab())) ctx.draw(); }, () => {}));
  ctx.unsubs.push(ctx.backend.watchList('sdocsigs', [], ss => { D.sigs = ss; if (['sdocs', 'sdash'].includes(ctx.tab())) ctx.draw(); }, () => {}));
}
export function docsTab(p) {
  const X = D.ctx, ppl = X.people().filter(x => x.active !== false);
  const byCat = DOC_CATS.map(c => [c, D.list.filter(d => (d.cat || 'Other') === c).sort((a, b) => a.title.localeCompare(b.title))]).filter(([, l]) => l.length);
  p.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><h2 style="margin:0">Safety documents</h2><p class="small muted" style="margin:2px 0 0">Everything here is on the HL crew app too (📘 button). Files are kept in the company database, so only people signed in to the apps can open them.</p></div>
      <button class="btn primary" type="button" id="sdAdd">+ Add a document</button></div></div>
    ${byCat.length ? byCat.map(([c, l]) => `<div class="card"><h3 style="margin-top:0">${esc(c)}</h3><div class="tscroll"><table class="t"><thead><tr><th>Document</th><th>Version</th><th>Read & sign</th><th></th></tr></thead><tbody>
      ${l.map(d => { const need = ppl.filter(x => mustSign(d, x)), done = need.filter(x => signedBy(d, x.id));
        return `<tr><td><button class="link" type="button" data-sdopen="${d.id}"><b>${esc(d.title)}</b></button><div class="small muted">${d.pages ? d.pages + ' pages · ' : ''}${d.size ? (d.size / 1048576).toFixed(1) + ' MB' : ''}${(d.toc || []).length ? ` · ${d.toc.length} sections` : ''}</div></td>
          <td>${d.date ? esc(dLong(d.date)) : ''}${d.ver > 1 ? ` <span class="small muted">(v${d.ver})</span>` : ''}</td>
          <td>${d.sign && d.sign !== 'none' ? `<span class="tag ${done.length === need.length ? 'green' : 'amber'}">${done.length} of ${need.length} signed</span> <span class="small muted">${d.sign === 'crew' ? 'crew' : 'everyone'}</span>` : '<span class="small muted">Not required</span>'}</td>
          <td style="white-space:nowrap"><button class="btn sm" type="button" data-sdopen="${d.id}">Open</button> <button class="btn sm" type="button" data-sdedit="${d.id}">Edit</button></td></tr>`; }).join('')}</tbody></table></div></div>`).join('')
      : '<div class="card"><p class="muted" style="margin:0">No documents yet. Add the HSE manual first: it’s split into sections automatically so crews can jump straight to, say, “SOP 0014 Operating a Skid Steer”.</p></div>'}
    ${(() => { const todo = docTodo(ppl); return todo.length ? `<div class="card"><h3 style="margin-top:0">Haven’t read and signed yet (${todo.length})</h3><p class="small muted" style="margin-top:0">They see “📘 Read and sign” at the top of their HL crew app until they do.</p><ul class="tclist">${todo.map(({ d, p }) => `<li><b>${esc(p.name)}</b>: ${esc(d.title)}${d.signAt ? ` <span class="small muted">· asked ${esc(dLong(new Date(d.signAt).toISOString().slice(0, 10)))}</span>` : ''}</li>`).join('')}</ul></div>` : ''; })()}`;
  $('#sdAdd', p).onclick = () => docForm(null);
  $$('[data-sdopen]', p).forEach(b => b.onclick = () => openViewer(X.backend, D.list.find(d => d.id === b.dataset.sdopen)));
  $$('[data-sdedit]', p).forEach(b => b.onclick = () => docForm(D.list.find(d => d.id === b.dataset.sdedit)));
}
const tocText = toc => (toc || []).reduce((a, [pg, t, s], i, arr) => a + (s && (i === 0 || arr[i - 1][2] !== s) ? `# ${s}\n` : '') + `${pg} | ${t}\n`, '');
const tocParse = txt => { let sec = ''; return txt.split('\n').map(l => l.trim()).filter(Boolean).map(l => { if (l.startsWith('#')) { sec = l.replace(/^#+\s*/, ''); return null; } const m = l.match(/^(\d+)\s*[|:\-–]\s*(.+)$/); return m ? [+m[1], m[2].trim(), sec] : null; }).filter(Boolean); };
function docForm(d) {
  const X = D.ctx; let file = null;
  X.dialog(d ? 'Edit document' : 'Add a document', `
    <label class="f" for="sdT">Title</label><input id="sdT" value="${esc((d && d.title) || '')}" placeholder="e.g. HSE Manual 2026">
    <div class="two"><div><label class="f" for="sdC">Kind</label><select id="sdC">${DOC_CATS.map(c => `<option ${((d && d.cat) || 'Safety manual') === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
      <div><label class="f" for="sdD">Version date</label><input id="sdD" type="date" value="${esc((d && d.date) || DAYK())}"></div></div>
    <label class="f" for="sdF">${d ? 'Replace with a new version (PDF, optional)' : 'File (PDF)'}</label><input id="sdF" type="file" accept="application/pdf,.pdf">
    <label class="f" for="sdS">Read and sign</label><select id="sdS">${[['none', 'Not required'], ['all', 'Everyone must read and sign'], ['crew', 'Crew must read and sign']].map(([v, l]) => `<option value="${v}" ${((d && d.sign) || 'none') === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <p class="small muted" style="margin:2px 0 8px">Uploading a new version asks everyone to read and sign again.</p>
    <details ${d && (d.toc || []).length ? '' : 'open'}><summary class="small"><b>Table of contents</b> (page | title, “# Section” lines group them)</summary><textarea id="sdTOC" rows="10" style="width:100%;font-family:ui-monospace,monospace;font-size:.8rem" placeholder="# 1. Policies&#10;3 | Message from the President&#10;4 | Health and Safety Policy">${esc(tocText(d && d.toc))}</textarea>
      <p class="small muted" style="margin:2px 0 0">The 241-page HSE Manual 2026 fills this in by itself. For a short document, leave it empty.</p></details>
    <div id="sdProg" class="small muted"></div>`,
    [...(d && X.owner() ? [{ label: 'Delete', cls: 'danger', two: 'Tap again to delete', run: async dd => { try { await delFile(X.backend, d.fileId, d.parts); await X.backend.del('sdocs/' + d.id); dd.close(); toast('Deleted'); } catch (e) { toast(errText(e), 'bad'); } } }] : []),
     { label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async dd => {
      const title = $('#sdT').value.trim(); if (!title) return toast('Add a title', 'bad'); if (!d && !file) return toast('Pick the PDF file', 'bad');
      const btns = $$('#dlgF button'); btns.forEach(b => b.disabled = true);
      try {
        let toc = tocParse($('#sdTOC').value), extra = {};
        if (file) {
          const pr = $('#sdProg'), fid = X.backend.newId('sfiles'); pr.textContent = 'Reading the PDF…';
          let pages = 0; try { const lib = await loadPdfjs(); const pdf = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise; pages = pdf.numPages; } catch (e) {}
          if (!toc.length && pages === 241 && /hse|safety/i.test(title + file.name)) toc = HSE_TOC;
          const r = await putFile(X.backend, fid, file, f => { pr.textContent = `Uploading… ${Math.round(f * 100)}%`; });
          if (d && d.fileId) delFile(X.backend, d.fileId, d.parts).catch(() => {});
          extra = { fileId: fid, parts: r.parts, size: r.size, pages, ver: d ? (d.ver || 1) + 1 : 1, signAt: Date.now() };
        }
        const sign = $('#sdS').value, data = { title, cat: $('#sdC').value, date: $('#sdD').value, sign, toc, ...extra, upd: Date.now(), updBy: X.me(), ...(d ? {} : { by: X.me(), at: Date.now() }) };
        if (d && sign !== 'none' && (d.sign || 'none') === 'none') data.signAt = Date.now();
        await X.backend.set('sdocs/' + ((d && d.id) || X.backend.newId('sdocs')), data, { merge: true }); dd.close(); toast(file ? `Saved${toc.length ? ` with ${toc.length} sections` : ''}` : 'Saved');
      } catch (e) { toast(errText(e), 'bad'); btns.forEach(b => b.disabled = false); }
    } }]);
  $('#sdF').onchange = e => { file = e.target.files[0] || null; if (file && !$('#sdT').value.trim()) $('#sdT').value = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' '); };
}

/* ---------- PDF viewer (office and crew) ---------- */
let pdfjsP = null;
function loadPdfjs() {
  if (!pdfjsP) pdfjsP = new Promise((res, rej) => { if (window.pdfjsLib) return res(window.pdfjsLib); const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; res(window.pdfjsLib); }; s.onerror = () => { pdfjsP = null; rej(new Error('Couldn’t load the document viewer. Check the connection.')); }; document.head.appendChild(s); });
  return pdfjsP;
}
export async function openViewer(be, d, { page = 1, onSign = null } = {}) {
  if (!d) return;
  const ov = document.createElement('div'); ov.className = 'pdfv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', d.title);
  ov.innerHTML = `<div class="pdfvh"><button class="btn sm" type="button" data-pv="close">‹ Close</button><b class="pdfvt">${esc(d.title)}</b>
      <button class="btn sm" type="button" data-pv="toc">☰ Contents</button><span class="small pdfvn"></span><button class="btn sm" type="button" data-pv="out" aria-label="Smaller">−</button><button class="btn sm" type="button" data-pv="in" aria-label="Bigger">+</button></div>
    <div class="pdfvb"><aside class="pdfvs" hidden><input class="pdfvq" placeholder="Search the document" aria-label="Search the document"><div class="pdfvl"></div></aside><div class="pdfvp"><p class="muted pdfvmsg" style="padding:20px">Opening…</p></div></div>
    ${onSign ? '<div class="pdfvf"><span class="small">When you’ve read it:</span><button class="btn primary" type="button" data-pv="sign">✍️ I’ve read and understand it: sign</button></div>' : ''}`;
  document.body.appendChild(ov); document.body.style.overflow = 'hidden';
  const close = () => { obs && obs.disconnect(); ov.remove(); document.body.style.overflow = ''; };
  const pane = $('.pdfvp', ov), side = $('.pdfvs', ov), list = $('.pdfvl', ov), q = $('.pdfvq', ov), msg = $('.pdfvmsg', ov);
  let pdf = null, obs = null, zoom = 1; const texts = {}, rendered = new Map();
  ov.addEventListener('click', e => { const b = e.target.closest('[data-pv]'); if (!b) return; const a = b.dataset.pv;
    if (a === 'close') close(); if (a === 'toc') { side.hidden = !side.hidden; if (!side.hidden) { showToc(); } }
    if (a === 'in' || a === 'out') { zoom = Math.max(0.6, Math.min(3, zoom * (a === 'in' ? 1.25 : 0.8))); layout(cur()); }
    if (a === 'sign' && onSign) onSign(close); });
  try {
    const [lib, url] = await Promise.all([loadPdfjs(), fileURL(be, d.fileId, f => { msg.textContent = `Downloading… ${Math.round(f * 100)}%`; })]);
    pdf = await lib.getDocument(url).promise;
  } catch (e) { msg.textContent = 'Couldn’t open it: ' + errText(e); return; }
  const first = await pdf.getPage(1), vp1 = first.getViewport({ scale: 1 }), ratio = vp1.height / vp1.width;
  const cur = () => { const ps = $$('.pdfpg', pane), top = pane.scrollTop + 60; let n = 1; ps.forEach(el => { if (el.offsetTop <= top) n = +el.dataset.p; }); return n; };
  const W = () => Math.min(pane.clientWidth - 16, 900) * zoom;
  function layout(goto) {
    rendered.clear(); obs && obs.disconnect();
    pane.innerHTML = Array.from({ length: pdf.numPages }, (_, i) => `<div class="pdfpg" data-p="${i + 1}" style="width:${W()}px;height:${W() * ratio}px"><span class="pdfpgn">${i + 1}</span></div>`).join('');
    obs = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) draw(+en.target.dataset.p, en.target); }), { root: pane, rootMargin: '600px 0px' });
    $$('.pdfpg', pane).forEach(el => obs.observe(el)); go(goto || 1);
  }
  async function draw(n, el) {
    if (rendered.has(n)) return; rendered.set(n, true);
    const pg = await pdf.getPage(n), w = W(), vp = pg.getViewport({ scale: w / pg.getViewport({ scale: 1 }).width }), dpr = Math.min(2, window.devicePixelRatio || 1);
    const c = document.createElement('canvas'); c.width = vp.width * dpr; c.height = vp.height * dpr; c.style.width = vp.width + 'px'; c.style.height = vp.height + 'px';
    await pg.render({ canvasContext: c.getContext('2d'), viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null }).promise;
    el.querySelectorAll('canvas').forEach(x => x.remove()); el.appendChild(c);
    if (rendered.size > 14) { const far = [...rendered.keys()].filter(k => Math.abs(k - n) > 8); far.forEach(k => { rendered.delete(k); const x = $(`.pdfpg[data-p="${k}"] canvas`, pane); if (x) x.remove(); }); }
  }
  const go = n => { const el = $(`.pdfpg[data-p="${n}"]`, pane); if (el) pane.scrollTop = el.offsetTop - 8; };
  pane.addEventListener('scroll', () => { $('.pdfvn', ov).textContent = `Page ${cur()} of ${pdf.numPages}`; });
  const toc = d.toc || [];
  function showToc() {
    if (q.value.trim()) return;
    let sec = null; list.innerHTML = toc.length ? toc.map(([pg, t, s]) => { const h = s && s !== sec ? `<div class="pdfvsec">${esc(s)}</div>` : ''; sec = s; return h + `<button type="button" data-go="${pg}">${esc(t)}<span>${pg}</span></button>`; }).join('') : '<p class="small muted" style="padding:6px">No table of contents. Use search above.</p>';
  }
  list.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (!b) return; go(+b.dataset.go); if (innerWidth < 800) side.hidden = true; });
  let qt = null;
  q.addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(search, 350); });
  async function search() {
    const s = q.value.trim().toLowerCase(); if (!s) return showToc();
    const hitToc = toc.filter(([, t]) => t.toLowerCase().includes(s)), out = [];
    list.innerHTML = (hitToc.length ? hitToc.map(([pg, t]) => `<button type="button" data-go="${pg}"><b>${esc(t)}</b><span>${pg}</span></button>`).join('') : '') + '<p class="small muted" style="padding:6px" id="pvSearching">Searching the pages…</p>';
    for (let n = 1; n <= pdf.numPages; n++) {
      if (q.value.trim().toLowerCase() !== s) return;
      if (texts[n] == null) { try { const tc = await (await pdf.getPage(n)).getTextContent(); texts[n] = tc.items.map(i => i.str).join(' ').replace(/\s+/g, ' '); } catch (e) { texts[n] = ''; } }
      const i = texts[n].toLowerCase().indexOf(s); if (i >= 0) out.push([n, texts[n].slice(Math.max(0, i - 40), i + s.length + 60)]);
    }
    const sp = $('#pvSearching', list); if (sp) sp.outerHTML = out.length ? `<div class="pdfvsec">${out.length} page${out.length === 1 ? '' : 's'} mention “${esc(q.value.trim())}”</div>` + out.slice(0, 80).map(([n, t]) => `<button type="button" data-go="${n}"><span class="small">${esc(t)}…</span><span>${n}</span></button>`).join('') : '<p class="small muted" style="padding:6px">Not found.</p>';
  }
  if (toc.length && innerWidth >= 800 && page === 1) { side.hidden = false; showToc(); }
  layout(page);
}

/* ---------- Crew app: 📘 documents button and "read and sign" ---------- */
const C = { list: [], mine: {}, ctx: null };
export function startCrewDocs(ctx) {
  C.ctx = ctx; const host = document.getElementById('docbar'), btn = document.getElementById('docBtn');
  if (btn) btn.onclick = () => crewDocList();   // shown by the crew app when Safety is turned on for this person
  const u1 = ctx.backend.watchList('sdocs', [], ds => { C.list = ds; paint(); }, () => {});
  const u2 = ctx.backend.watchList('sdocsigs', [['pid', '==', ctx.me()]], ss => { C.mine = Object.fromEntries(ss.map(s => [s.docId + '_' + s.ver, s])); paint(); }, () => {});
  function paint() {
    if (!host) return; const me = ctx.people().find(p => p.id === ctx.me());
    const todo = C.list.filter(d => mustSign(d, me) && !C.mine[d.id + '_' + (d.ver || 1)]);
    host.innerHTML = todo.length ? `<div class="wrap">${todo.map(d => { const late = d.signAt && Date.now() - d.signAt > 7 * 864e5; return `<button type="button" class="banner ${late ? 'bad' : 'info'} signask" data-dsign="${d.id}">📘 <b>${late ? 'Overdue: read and sign' : 'Read and sign'}</b> ${esc(d.title)} <span class="small">Tap to open ›</span></button>`; }).join('')}</div>` : '';
    $$('[data-dsign]', host).forEach(b => b.onclick = () => crewRead(C.list.find(d => d.id === b.dataset.dsign), true));
  }
  return () => { u1(); u2(); if (host) host.innerHTML = ''; if (btn) btn.hidden = true; };
}
function crewDocList() {
  const byCat = DOC_CATS.map(c => [c, C.list.filter(d => (d.cat || 'Other') === c).sort((a, b) => a.title.localeCompare(b.title))]).filter(([, l]) => l.length);
  const ov = document.createElement('div'); ov.className = 'pdfv';
  ov.innerHTML = `<div class="pdfvh"><button class="btn sm" type="button" data-x>‹ Back</button><b class="pdfvt">📘 Safety documents</b></div><div class="wrap" style="overflow:auto;flex:1;padding-bottom:30px">
    ${byCat.length ? byCat.map(([c, l]) => `<h3 style="margin:14px 0 6px">${esc(c)}</h3>${l.map(d => `<button type="button" class="btn full" style="justify-content:flex-start;text-align:left;margin:4px 0" data-dopen="${d.id}">${esc(d.title)}${C.mine[d.id + '_' + (d.ver || 1)] ? ' <span class="tag green">signed</span>' : ''}</button>`).join('')}`).join('') : '<p class="muted" style="margin-top:20px">No documents yet.</p>'}
    ${(() => { const m = C.list.find(d => (d.toc || []).length); return m ? `<h3 style="margin:18px 0 6px">Quick links: ${esc(m.title)}</h3><input id="cdQ" placeholder="Find a policy, SOP or SWP (e.g. skid steer)" style="margin-bottom:6px"><div id="cdL">${quick(m, '')}</div>` : ''; })()}</div>`;
  document.body.appendChild(ov); document.body.style.overflow = 'hidden';
  const close = () => { ov.remove(); document.body.style.overflow = ''; };
  ov.addEventListener('click', e => { if (e.target.closest('[data-x]')) close(); const o = e.target.closest('[data-dopen]'); if (o) crewRead(C.list.find(d => d.id === o.dataset.dopen), false, +(o.dataset.pg || 1)); });
  const qi = $('#cdQ', ov); if (qi) qi.oninput = () => { const m = C.list.find(d => (d.toc || []).length); $('#cdL', ov).innerHTML = quick(m, qi.value.trim().toLowerCase()); };
}
const quick = (m, s) => (m.toc || []).filter(([, t, sec]) => s ? (t + ' ' + sec).toLowerCase().includes(s) : /^(SOP|SWP) \d/.test(t) === false && !/list$/.test(t)).slice(0, s ? 40 : 14)
  .map(([pg, t]) => `<button type="button" class="link" style="display:block;text-align:left;padding:6px 0" data-dopen="${m.id}" data-pg="${pg}">${esc(t)} <span class="small muted">p. ${pg}</span></button>`).join('') + (s ? '' : '<p class="small muted">Type above to find any SOP or SWP.</p>');
function crewRead(d, signNow, page = 1) {
  if (!d) return; const ctx = C.ctx, me = ctx.people().find(p => p.id === ctx.me());
  const need = mustSign(d, me) && !C.mine[d.id + '_' + (d.ver || 1)];
  openViewer(ctx.backend, d, { page, onSign: need ? closeV => signPad(d, me, closeV) : null });
  void signNow;
}
function signPad(d, me, closeV) {
  const ctx = C.ctx, ov = document.createElement('div'); ov.className = 'pdfv sig';
  ov.innerHTML = `<div class="wrap" style="padding-top:20px"><div class="card"><h2 style="margin-top:0">Sign: ${esc(d.title)}</h2><p>By signing, I confirm I have read and understand this document and will follow it. I’ll ask my supervisor if anything is unclear.</p>
    <canvas width="520" height="180" style="width:100%;aspect-ratio:520/180;border:1px solid var(--line);border-radius:8px;background:#fff;touch-action:none"></canvas>
    <div class="row" style="gap:8px;margin-top:8px"><button class="btn" type="button" data-a="back">Back</button><button class="btn" type="button" data-a="clr">Clear</button><button class="btn primary" type="button" data-a="ok">Sign</button></div></div></div>`;
  document.body.appendChild(ov);
  const c = $('canvas', ov), g = c.getContext('2d'); g.lineWidth = 2.4; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#14202b';
  let on = false; const pt = e => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) * c.width / b.width, (e.clientY - b.top) * c.height / b.height]; };
  c.onpointerdown = e => { on = true; c.setPointerCapture(e.pointerId); const [x, y] = pt(e); g.beginPath(); g.moveTo(x, y); };
  c.onpointermove = e => { if (!on) return; const [x, y] = pt(e); g.lineTo(x, y); g.stroke(); c.dataset.ink = '1'; };
  c.onpointerup = c.onpointercancel = () => { on = false; };
  ov.addEventListener('click', async e => { const a = e.target.closest('[data-a]'); if (!a) return;
    if (a.dataset.a === 'back') ov.remove(); if (a.dataset.a === 'clr') { g.clearRect(0, 0, c.width, c.height); c.dataset.ink = ''; }
    if (a.dataset.a === 'ok') { if (!c.dataset.ink) return toast('Sign in the box first', 'bad');
      try { const ver = d.ver || 1; await ctx.backend.set(`sdocsigs/${d.id}_${ver}_${ctx.me()}`, { docId: d.id, ver, pid: ctx.me(), name: (me && me.name) || '', sig: c.toDataURL('image/png'), at: Date.now() }); toast('✓ Signed. Thanks!'); ov.remove(); closeV(); }
      catch (err) { toast(errText(err), 'bad'); } } });
}
void twoTap;
